'use strict';
const status=document.getElementById('status');
document.querySelector('#activate').addEventListener('click',()=>{
 const field=document.querySelector('#code'),code=field.value.trim();
 if(location.protocol!=='https:'||!/^wetter-warning-qa-iphone\.[a-z0-9-]+\.workers\.dev$/.test(location.hostname)){
  status.textContent='Auf dieser Adresse kann kein Testgerät vorbereitet werden.';return;
 }
 if(!(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches)){
  status.textContent='Öffne diese Seite in der installierten Test-Web-App vom Home-Bildschirm.';return;
 }
 if(!/^[A-Za-z0-9_-]{43}$/.test(code)){status.textContent='Ungültiger Gerätecode.';return;}
 try{
  localStorage.setItem('wetter.push.token.v2',code);field.value='';
  status.textContent='Bereit. Öffne die Test-App über den Link und aktiviere Push dort ausdrücklich.';
 }catch{status.textContent='Der Code konnte auf diesem Gerät nicht gespeichert werden.';}
});
const installed=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const qaHost=()=>location.protocol==='https:'&&/^wetter-warning-qa-iphone\.[a-z0-9-]+\.workers\.dev$/.test(location.hostname);
async function guided(method){
 if(!qaHost()||!installed()){status.textContent='Öffne diese Seite in der installierten Test-Web-App.';return;}
 const token=localStorage.getItem('wetter.push.token.v2');
 if(!/^[A-Za-z0-9_-]{43}$/.test(token||'')){status.textContent='Zuerst Gerätecode eingeben.';return;}
 try{
  const response=await fetch('/api/weather-push/guided',{method,cache:'no-store',headers:{Authorization:'Bearer '+token}});
  const r=await response.json();
  if(!response.ok){status.textContent=r.error||'Test nicht verfügbar.';return;}
  const reg=typeof r.registered==='boolean'?(r.registered?' Gerät registriert: '+r.placesCount+' Ort(e). Freilingen '+(r.freilingen?'enthalten.':'nicht enthalten.'):' Kein Testgerät registriert.'):'';
  status.textContent=(r.state==='done'?'Testablauf verarbeitet. Erwartet: Stufe 2 und 3 je einmal und keine dritte Meldung. Der Status allein bestätigt keine Zustellung.':
   r.state==='running'?'Test läuft. Bildschirm sperren. Stufe 2 nach etwa 35 Sekunden; die Erhöhung folgt ungefähr 55 Sekunden später.':'Noch kein Test gestartet.')+reg;
 }catch{status.textContent='Keine Verbindung zum Testdienst.';}
}
document.querySelector('#guided-start').addEventListener('click',()=>guided('POST'));
document.querySelector('#guided-status').addEventListener('click',()=>guided('GET'));
