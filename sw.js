// Caches only the app's own files so it opens fast. Data always comes from the server.
const CACHE='bb-v5';
const SHELL=['./','index.html','app.js?v=5','supabase.js?v=5','manifest.webmanifest','icons/icon-192.png','icons/favicon.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('bb-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  // network first, cache as fallback, so updates show at once
  // no-cache: always check with the server, so a new index.html never meets an old app.js
  e.respondWith(fetch(r.mode==='navigate'?r.url:r,{cache:'no-cache'}).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r).then(h=>h||caches.match('index.html'))));
});
