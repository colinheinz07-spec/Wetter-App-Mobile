// Explicit, manually authorized preview deployment. Never modifies an existing production worker.
import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync,mkdtempSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import webpush from 'web-push';

const dir=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../',import.meta.url));
const name='wetter-warning-preview',queue=name+'-jobs',dead=name+'-dead';
export function previewConfig(template,subdomain,dbId,contact){
 if(!/^[a-z0-9][a-z0-9-]{0,62}$/.test(subdomain)||! /^[a-f0-9-]{36}$/i.test(dbId)||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact))throw Error('Invalid preview configuration');
 const origin='https://'+name+'.'+subdomain+'.workers.dev';
 const cfg=structuredClone(template);
 cfg.name=name;cfg.workers_dev=true;cfg.preview_urls=false;
 cfg.vars={PUSH_AUTOMATIC_ENABLED:'false',APP_ORIGIN:origin,APP_URL:origin+'/',VAPID_SUBJECT:'mailto:'+contact};
 cfg.d1_databases[0]={binding:'PUSH_DB',database_name:name,database_id:dbId};
 cfg.queues.producers[0].queue=queue;cfg.queues.consumers[0].queue=queue;cfg.queues.consumers[0].dead_letter_queue=dead;
 cfg.ratelimits[0].namespace_id='17291130';
 cfg.assets={directory:'./preview-public',run_worker_first:['/api/*']};
 return cfg;
}
async function main(){
 const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN,contact=process.env.PUSH_CONTACT_EMAIL;
 if(!/^[a-f0-9]{32}$/i.test(account||'')||!token||!contact)throw Error('Missing account ID, API token or contact email');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact))throw Error('Invalid contact email');
 const base='https://api.cloudflare.com/client/v4/accounts/'+account;
 async function api(path,method='GET',body,allowMissing=false){
  const r=await fetch(base+path,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
  const j=await r.json();
  if(allowMissing&&r.status===404)return null;
  if(!r.ok||!j.success)throw Error('Cloudflare '+method+' '+path.split('?')[0]+' failed: HTTP '+r.status+' / '+(j.errors||[]).map(e=>e.code).join(','));
  return j.result;
 }
 const sub=(await api('/workers/subdomain')).subdomain;
 if(!sub)throw Error('Activate a workers.dev subdomain in Cloudflare first.');
 const dbs=await api('/d1/database?name='+name+'&per_page=100');
 let db=dbs.find(d=>d.name===name);
 if(!db)db=await api('/d1/database','POST',{name});
 const cfg=previewConfig(JSON.parse(readFileSync(join(dir,'wrangler.example.jsonc'),'utf8')),sub,db.uuid,contact);
 for(const q of [queue,dead]){
  const list=await api('/queues?name='+q+'&per_page=100');
  if(!list.some(v=>v.queue_name===q))await api('/queues','POST',{queue_name:q});
 }
 const secrets=await api('/workers/scripts/'+name+'/secrets','GET',undefined,true);
 const names=new Set((secrets||[]).map(s=>s.name));
 if(names.has('VAPID_PUBLIC_KEY')!==names.has('VAPID_PRIVATE_KEY'))throw Error('Existing preview has incomplete VAPID key pair; refusing to rotate automatically.');
 const configFile=join(dir,'wrangler.preview.generated.jsonc'),pub=join(dir,'preview-public'),temp=mkdtempSync(join(tmpdir(),'wetter-push-'));
 function wrangler(args){
  const r=spawnSync(join(dir,'node_modules','.bin','wrangler'),args,{cwd:dir,stdio:'inherit',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
  if(r.status!==0)throw Error('Wrangler command failed: '+args.slice(0,2).join(' '));
 }
 try{
  mkdirSync(pub,{recursive:true});
  for(const p of ['index.html','manifest.webmanifest','warning-sw.js','assets'])cpSync(join(root,p),join(pub,p),{recursive:true});
  writeFileSync(join(pub,'_headers'),'/*\n  X-Robots-Tag: noindex, nofollow\n');
  writeFileSync(configFile,JSON.stringify(cfg,null,2));
  wrangler(['d1','execute',name,'--remote','--file=schema.sql','--config',configFile]);
  const args=['deploy','--config',configFile];
  if(!names.has('VAPID_PUBLIC_KEY')){
   const keys=webpush.generateVAPIDKeys(),file=join(temp,'secrets.json');
   writeFileSync(file,JSON.stringify({VAPID_PUBLIC_KEY:keys.publicKey,VAPID_PRIVATE_KEY:keys.privateKey}),{mode:0o600});
   args.push('--secrets-file',file);
  }
  wrangler(args);
  const url=cfg.vars.APP_URL;
  let ready=false;
  for(let i=0;i<8;i++){
   try{
    const health=await fetch(url+'api/weather-push/config',{headers:{Accept:'application/json',Origin:cfg.vars.APP_ORIGIN},signal:AbortSignal.timeout(15000)});
    const type=health.headers.get('content-type')||'';
    console.log('Live push health attempt '+(i+1)+': HTTP '+health.status+' / '+type);
    if(health.ok&&type.includes('application/json')){
     const body=await health.json();
     if(body.enabled&&typeof body.publicKey==='string'&&Buffer.from(body.publicKey,'base64url').length===65){ready=true;break}
    }
   }catch{console.log('Live push health request failed')}
   if(i<7)await new Promise(r=>setTimeout(r,5000));
  }
  if(!ready)throw Error('Deployment completed but live push configuration or encryption is not ready.');
  console.log('Preview HTTPS address: '+url);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Wetter-App Testversion\n\n'+url+'\n\nPush-Konfiguration erreichbar; tatsächlichen Empfang auf dem iPhone testen.\n');
 }finally{rmSync(temp,{recursive:true,force:true});rmSync(pub,{recursive:true,force:true});rmSync(configFile,{force:true})}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main().catch(e=>{console.error(e.message);process.exitCode=1});
