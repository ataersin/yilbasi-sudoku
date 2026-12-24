// Önce ağ, olmazsa önbellek: güncellemeler hemen gelir.
const V='ys8';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(['./','style.css','sudoku.js','net.js','stickers.js','app.js','manifest.webmanifest','icon-192.png'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(u.pathname,c))}return r}).catch(()=>caches.match(u.pathname).then(r=>r||caches.match('./'))))});
