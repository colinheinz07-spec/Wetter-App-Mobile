import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
import {resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=fileURLToPath(new URL('../',import.meta.url));
if(!process.argv[2])throw Error('Provide an empty staging directory outside the source checkout');
const dest=resolve(process.argv[2]),rel=relative(source,dest);
if(rel===''||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('QA assets may not overlay the source checkout');
await mkdir(dest,{recursive:false});
for(const p of ['assets','manifest.webmanifest','warning-sw.js'])await cp(resolve(source,p),resolve(dest,p),{recursive:true,errorOnExist:true,force:false});
let index=await readFile(resolve(source,'index.html'),'utf8');
if(!/<\/head\s*>/i.test(index)||!/<body[^>]*>/i.test(index))throw Error('App HTML missing head or body');
if(/name\s*=\s*["']weather-push-api["']/i.test(index))throw Error('Unexpected push API override; isolated origin required');
index=index.replace(/<\/head\s*>/i,'<meta name="weather-push-api" content="/api/weather-push/"><meta name="robots" content="noindex,nofollow"></head>')
 .replace(/<body[^>]*>/i,'$&<aside style="padding:0.6em;background:#8c3600;color:white">ISOLIERTE TEST-APP · <a style="color:white" href="/testgeraet.html">Testgerät vorbereiten</a> · <a style="color:white" href="/iphone-checkliste.html">Checkliste</a></aside>');
const pushAsset=/assets\/warning-push\.js\?v=[^"']+/;
if(!pushAsset.test(index))throw Error('Missing push asset version');
index=index.replace(pushAsset,'assets/warning-push.js?v=20261203-qa-enrollment');
await writeFile(resolve(dest,'index.html'),index);
// Enrollment belongs to this QA installation, not to the toggle state.
const pushPath=resolve(dest,'assets/warning-push.js'),push=await readFile(pushPath,'utf8');
const override=[
 [/(^function token\([^\n]+\n)/m,"function token(){return localStorage.getItem(tokenKey)}\n"],
 [" const auth=token(true),data="," const auth=token(),data="],
 [" if(!interactive&&!token())throw Error('Bitte Push einmal ausdrücklich aktivieren.');"," if(!/^[A-Za-z0-9_-]{43}$/.test(token()||''))throw Error('Bitte zuerst den Gerätecode unter Testgerät vorbereiten speichern.');"],
 [" lastSync='';if(deleted)localStorage.removeItem(tokenKey);"," lastSync='';"],
 ["  latestPrefs=prefs;","  latestPrefs=prefs;\n  if(!prefs.enabled&&!interactive)return Promise.resolve(true);"]
];
let qaPush=push;
for(const [before,after] of override){
 if(typeof before==='string'?!qaPush.includes(before):!before.test(qaPush))throw Error('Isolated push adapter source changed');
 qaPush=qaPush.replace(before,after);
}
await writeFile(pushPath,qaPush);

// Preserve all four TEST notifications in the lock-screen stack. The live
// service worker intentionally keeps its normal coalescing behavior.
const swPath=resolve(dest,'warning-sw.js'),sw=await readFile(swPath,'utf8');
const grouping="data.tag==='weather-push-test'?'weather-push-test':'weather-warning'";
if(!sw.includes(grouping))throw Error('Missing notification grouping');
await writeFile(swPath,sw.replace(grouping,"/^wetternah-qa-level-[2-5]$/.test(data.tag)&&data.title.startsWith('TEST · ')?data.tag:("+grouping+")"));

for(const p of ['testgeraet.html','testgeraet.js','iphone-checkliste.html'])await cp(resolve(source,'cloudflare/push/iphone-qa-assets',p),resolve(dest,p),{errorOnExist:true,force:false});
const manifest=JSON.parse(await readFile(resolve(dest,'manifest.webmanifest'),'utf8'));
await writeFile(resolve(dest,'manifest.webmanifest'),JSON.stringify({...manifest,name:'WetterNah iPhone-TEST',short_name:'WetterNah TEST',start_url:'/'},null,2));
