'use strict';
self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  let data;try{data=event.data.json()}catch{return}
  if(!data||typeof data.title!=='string'||typeof data.body!=='string'||!Number.isFinite(data.expires)||data.expires<=Date.now())return;
  let url;try{url=new URL(data.url);if(url.origin!==self.location.origin)throw Error()}catch{url=new URL('./',self.registration.scope)}
  await self.registration.showNotification(data.title.slice(0,100),{body:data.body.slice(0,1000),tag:data.tag==='weather-push-test'?'weather-push-test':'weather-warning',renotify:true,icon:new URL('assets/app-icon.svg',self.registration.scope).href,data:{url:url.href}});
 })());
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const url=new URL(event.notification.data?.url||'./',self.registration.scope);if(url.origin!==self.location.origin)return;const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of clients)if(client.url.startsWith(self.registration.scope)){await client.focus();return}await self.clients.openWindow(url.href)})());
});
