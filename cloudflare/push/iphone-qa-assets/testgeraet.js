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
