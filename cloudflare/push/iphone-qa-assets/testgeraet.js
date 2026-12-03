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
  status.textContent=r.state==='done'?'Testablauf abgeschlossen. Erwartet: Stufe 2, 3, 4 und 5 je einmal. Keine zweite Stufe 5. Bitte auf dem Gerät prüfen.':
   r.state==='running'?'Test läuft. Jetzt Bildschirm sperren. Erste Meldung nach etwa 25 Sekunden, danach weitere im Abstand von etwa 25 Sekunden.':'Noch kein Test gestartet.';
 }catch{status.textContent='Keine Verbindung zum Testdienst.';}
}
document.querySelector('#guided-start').addEventListener('click',()=>guided('POST'));
document.querySelector('#guided-status').addEventListener('click',()=>guided('GET'));
