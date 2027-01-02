/* Drug cards on weak signal. Pages and card data: newest first, the saved copy if the network takes over 3 seconds or fails.
   Files with ?v= never change under the same address (scripts/stamp-drug-cards.cjs), so the saved one is used at once.
   The locked cards are saved only as they arrive: encrypted. */
const C='drug-cards-1',BASE='/drug-cards/',ALSO=['geist.woff2','all/','all/key.json','all/cards.json'];
const abs=u=>new URL(u,location).href,parts=html=>[...html.matchAll(/(?:src|href)="([\w.]+\?v=\w+)"/g)].map(m=>abs(BASE+m[1]));
const grab=async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error(u);return r};
/* the open page is saved only together with every file it needs; files used by neither this page nor the one before it are dropped */
async function keepPage(res){const c=await caches.open(C),need=parts(await res.clone().text()),old=await c.match(abs(BASE)),was=old?parts(await old.text()):[];
  await Promise.all(need.map(async u=>{if(!await c.match(u))await c.put(u,await grab(u))}));await c.put(abs(BASE),res);
  for(const k of await c.keys())if(k.url.includes('?v=')&&!need.includes(k.url)&&!was.includes(k.url))await c.delete(k)}
const keep=async(url,res)=>{if(res.ok)return url===abs(BASE)?keepPage(res):(await caches.open(C)).put(url,res)};
async function saved(url){const r=await(await caches.open(C)).match(url);if(!r)return;const h=new Headers(r.headers);h.set('x-saved-copy','1');
  if(url!==abs(BASE))return new Response(r.body,{headers:h});
  return new Response((await r.text()).replace('</head>','<script>window.DC_SAVED=1</script></head>'),{headers:h})}
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil((async()=>{await keepPage(await grab(BASE));await Promise.all(ALSO.map(async f=>keep(abs(BASE+f),await grab(BASE+f))))})())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('drug-cards-')&&k!==C)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),url=u.origin+u.pathname;if(r.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(BASE)||u.pathname===BASE+'sw.js')return;
  if(u.searchParams.has('v')||u.pathname.endsWith('.woff2')){e.respondWith(caches.match(r.url).then(hit=>hit||fetch(r)));return}
  const net=fetch(r),copy=net.then(n=>n.clone());e.waitUntil(copy.then(n=>keep(url,n)).catch(()=>{}));
  e.respondWith((async()=>{const old=await saved(url);if(!old)return net;
    return Promise.race([net.then(n=>n.ok?n:old,()=>old),new Promise(ok=>setTimeout(ok,3000,old))])})())});
