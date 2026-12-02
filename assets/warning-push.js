(()=>{
'use strict';
const tokenKey='wetter.push.token.v2';
const status=s=>{const n=document.getElementById('push-status');if(n)n.textContent=s};
const api=()=>new URL(document.querySelector('meta[name="weather-push-api"]')?.content||'/api/weather-push/',location.href);
const supported=()=>location.protocol==='https:'&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const b64url=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let queue=Promise.resolve(),lastSync='',latestPrefs=null;
function token(create=false){let t=localStorage.getItem(tokenKey);if(!t&&create){t=b64url(crypto.getRandomValues(new Uint8Array(32)));localStorage.setItem(tokenKey,t)}return t}
async function request(path,options={}){
 const base=api(),url=new URL(path,base);if(url.protocol!=='https:'||url.origin!==base.origin)throw Error('Ungültiger Push-Dienst');
 const r=await fetch(url,{...options,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(path==='test'?25000:12000)});
 const phase=({config:'Konfiguration',subscription:options.method==='DELETE'?'Abmeldung':'Registrierung',test:'Testzustellung'})[path]||path;
 let body;try{body=await r.json()}catch{throw Error(phase+' – Server liefert keine gültigen Daten (HTTP '+r.status+').')}
 if(!r.ok){
  const messages={encryption_failed:'Verschlüsselung im Zustelldienst fehlgeschlagen',provider_unreachable:'Push-Anbieter nicht erreichbar',provider_rejected:'Push-Anbieter hat die Nachricht abgelehnt',invalid_push_subscription:'Browser-Abonnement ungültig oder nicht unterstützt','No registered subscription':'Dieses Gerät ist noch nicht serverseitig registriert','Subscription expired':'Browser-Abonnement abgelaufen','Test already requested; retry after one minute':'Test bereits angefordert; frühestens nach einer Minute erneut','Invalid subscription or warning preferences':'Warnorte oder Einstellungen ungültig','Push service not configured':'Server-Konfiguration unvollständig','Origin required':'Anfrage ohne erlaubten Origin','Origin not allowed':'App-Adresse nicht zugelassen'};
  const detail={invalid_receiver:'Laufzeitbindung',timeout:'Zeitüberschreitung',redirect:'Weiterleitung',request_format:'Anfrageformat',dns:'DNS',tls:'TLS',network:'Netzwerk'}[body.transport];
  throw Error(phase+' – '+(messages[body.error]||'Serveranfrage fehlgeschlagen')+' (HTTP '+r.status+(Number.isInteger(body.providerStatus)?', Anbieter '+body.providerStatus:'')+(detail?', '+detail:'')+').');
 }
 return body;
}
async function registration(){return navigator.serviceWorker.register(new URL('warning-sw.js',document.baseURI),{scope:'./'}).then(()=>navigator.serviceWorker.ready)}
async function enable(prefs,interactive=false){
 if(!supported())throw Error('HTTPS und Web Push erforderlich; auf iOS die App zum Home-Bildschirm hinzufügen.');
 let permission=Notification.permission;
 if(permission==='default'&&interactive)permission=await Notification.requestPermission();
 if(permission!=='granted')throw Error('Mitteilungsfreigabe fehlt.');
 if(!interactive&&!token())throw Error('Bitte Push einmal ausdrücklich aktivieren.');
 const places=prefs.places.map(p=>({name:p.name,lon:Math.round(p.lon*50)/50,lat:Math.round(p.lat*50)/50}));
 if(!places.length||places.length>20){if(token())await disable();throw Error('Bitte 1 bis 20 Orte in Deutschland auswählen.');}
 const config=await request('config');if(!config.enabled||!config.publicKey)throw Error('Push-Dienst noch nicht eingerichtet.');
 const reg=await registration(),key=bytes(config.publicKey);
 let sub=await reg.pushManager.getSubscription();
 if(sub&&sub.options.applicationServerKey&&b64url(new Uint8Array(sub.options.applicationServerKey))!==b64url(key)){await sub.unsubscribe();sub=null}
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 const auth=token(true),data=JSON.stringify({subscription:sub.toJSON(),places,minLevel:Math.max(2,prefs.minLevel)});
 if(data!==lastSync){const result=await request('subscription',{method:'PUT',headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},body:data});if(!result.enabled)throw Error('Registrierung nicht bestätigt.');lastSync=data}
 status('Push registriert · ab Level '+Math.max(2,prefs.minLevel)+' · '+places.length+' Ort(e). Zustellung nicht garantiert.');
 return true;
}
async function disable(){
 const t=token();let deleted=!t,revoked=true;
 if(t)try{await request('subscription',{method:'DELETE',headers:{Authorization:'Bearer '+t}});deleted=true}catch{}
 if(supported())try{const reg=await navigator.serviceWorker.getRegistration(new URL('./',document.baseURI));const sub=await reg?.pushManager.getSubscription();if(sub)revoked=await sub.unsubscribe()}catch{revoked=false}
 lastSync='';if(deleted)localStorage.removeItem(tokenKey);
 status(deleted&&revoked?'Push deaktiviert.':'Push-Abmeldung nicht vollständig bestätigt; beim nächsten Öffnen erneut versuchen.');
 return deleted&&revoked;
}
window.WeatherPush=Object.freeze({
 set(prefs,interactive=false){
  latestPrefs=prefs;
  // Request browser permission while the user gesture is still active.
  const permission=interactive&&prefs.enabled&&supported()&&Notification.permission==='default'?Notification.requestPermission():null;
  const work=async()=>{try{if(permission)await permission;return prefs.enabled?await enable(prefs,interactive):await disable()}catch(e){status(String(e.message||e));return false}};
  const task=queue.then(work,work);queue=task.catch(()=>{});return task;
 },
 async test(){
  try{await queue;if(!latestPrefs?.enabled)throw Error('Bitte Push zuerst aktivieren.');lastSync='';await enable(latestPrefs,true);const t=token();if(!t)throw Error('Bitte Push zuerst aktivieren.');const result=await request('test',{method:'POST',headers:{Authorization:'Bearer '+t}});if(!result.accepted)throw Error('Zustelltest nicht angenommen.');status('Level-5-Gewittertest mit Beispielzeit und Begleitgefahren vom Push-Anbieter angenommen. Keine echte Warnung. Prüfe die Mitteilungen auf diesem Gerät.');return true}catch(e){status(String(e.message||e));return false}
 },
 hasRegistration(){try{return !!token()}catch{return false}}
});
})();
