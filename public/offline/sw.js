// Scope /offline/ only. Never intercept SDK, auth, catalogue or normal routes.
const CACHE="grensekurven-offline-guest-v1";
const files=["index.html","checklist.css","checklist.js"].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(files.map(url=>new Request(url,{cache:"reload",credentials:"omit"})));
 await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith("grensekurven-offline-guest-")&&name!==CACHE)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||!files.includes(event.request.url))return;
 event.respondWith((async()=>{
 const cache=await caches.open(CACHE);
 const cached=await cache.match(event.request.url);
 return cached||fetch(event.request);
 })());
});