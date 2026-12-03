import {readFile,stat,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../cloudflare/push/',import.meta.url));
const [config,pack,db,ns,origin,expiry,contact]=process.argv.slice(2);
if(!config||resolve(dirname(config))!==resolve(root))throw Error('Use an explicit new config path in cloudflare/push.');
const u=new URL(origin);
if(u.origin!==origin||u.protocol!=='https:'||!/^wetter-warning-qa-iphone\.[a-z0-9-]+\.workers\.dev$/.test(u.hostname))
 throw Error('Not the exact isolated QA host.');
const remaining=Date.parse(expiry)-Date.now();
if(!(remaining>=300000&&remaining<=86400000))throw Error('Give an ISO expiry between 5 minutes and 24 hours from now.');
if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(db)||!/^[1-9][0-9]{4,10}$/.test(ns)||!/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact))
 throw Error('Invalid database ID, rate-limit namespace, or VAPID contact.');
if(!(await stat(resolve(pack,'iphone-checkliste.html'))).isFile())throw Error('Not a staged QA assets directory.');
const a=JSON.parse(await readFile(resolve(root,'wrangler.iphone-qa.example.jsonc'),'utf8'));
a.assets.directory=resolve(pack);
a.d1_databases[0].database_id=db;
a.ratelimits[0].namespace_id=ns;
Object.assign(a.vars,{APP_ORIGIN:origin,APP_URL:origin+'/',QA_TEST_EXPIRES_AT:expiry,VAPID_SUBJECT:contact,QA_GUIDED_ENABLED:'true'});
a.queues.consumers=[{queue:'wetter-warning-qa-iphone-jobs',max_batch_size:1,max_batch_timeout:1,max_retries:2,max_concurrency:1}];
await writeFile(resolve(config),JSON.stringify(a,null,2)+'\n',{flag:'wx',mode:0o600});
