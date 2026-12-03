import {fileURLToPath} from 'node:url';

const origin='https://wetter-warning-preview.colinheinz07-f9f.workers.dev';
const routes={
 home:['/','GET'],
 config:['/api/weather-push/config','GET'],
 preflight:['/api/weather-push/subscription','OPTIONS'],
 serviceWorker:['/warning-sw.js','GET']
};

export async function checkExistingPushPreview(fetcher=globalThis.fetch){
 const result={};
 async function read(name,headers={}){
  const [path,method]=routes[name];
  const r=await fetcher(origin+path,{method,headers,redirect:'manual',signal:AbortSignal.timeout(10000)});
  result[name]=r.status;
  if(r.status>=300&&r.status<400)throw Error('Unexpected redirect: '+name);
  return r;
 }
 const home=await read('home');
 if(home.status!==200||!(/text\/html/i.test(home.headers.get('content-type')||'')))throw Error('Preview HTML not available');
 const config=await read('config',{Accept:'application/json',Origin:origin});
 if(config.status!==200||config.headers.get('access-control-allow-origin')!==origin||!(/application\/json/i.test(config.headers.get('content-type')||'')))throw Error('Push config or CORS not available');
 const d=await config.json();
 const key=typeof d.publicKey==='string'&&/^[a-zA-Z0-9_-]+={0,2}$/.test(d.publicKey)?Buffer.from(d.publicKey,'base64url'):null;
 if(d.enabled!==true||key?.length!==65||key[0]!==4)throw Error('Config did not advertise a valid browser push public key');
 const preflight=await read('preflight',{Origin:origin,'Access-Control-Request-Method':'PUT','Access-Control-Request-Headers':'authorization,content-type'});
 if(preflight.status!==204||preflight.headers.get('access-control-allow-origin')!==origin||!preflight.headers.get('access-control-allow-methods')?.split(',').some(method=>method.trim()==='PUT'))throw Error('Subscription preflight unavailable');
 const sw=await read('serviceWorker');
 if(sw.status!==200||!(/javascript|ecmascript/i.test(sw.headers.get('content-type')||''))||!(await sw.text()).includes('showNotification'))throw Error('Notification service worker not available');
 return result;
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 checkExistingPushPreview().then(result=>{
  console.log('PASS: existing preview HTTPS only '+JSON.stringify(result));
  console.log('No subscription, provider contact, or device delivery tested.');
 }).catch(e=>{console.error(e.message);process.exitCode=1});
}
