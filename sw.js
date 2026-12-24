// Con conexión se usa siempre la última versión; sin conexión, la copia guardada.
const N='presupuestos-1',F=['./','index.html','config.js','datos.js','manifest.webmanifest','jspdf.umd.min.js','supabase.js','pdf.min.js','pdf.worker.min.js','icono-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('presupuestos-')&&x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith((async()=>{const c=await caches.open(N),old=await c.match(r,{ignoreSearch:true}),net=fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x});if(!old)return net;net.catch(()=>{});return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),3000))])})())});
