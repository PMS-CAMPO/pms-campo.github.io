// Service worker del PMS Campo: la página y Leaflet quedan guardados; los datos (fichas, plan) se piden a la red y, sin red, se usa la copia
// guardada; las miniaturas y los mapas de fondo se guardan al verlos o al descargarlos con "Sin conexión" (tope de teselas para no llenar el celular).
// v651 (Erix, 10-dic-2026: la app iba lenta en el iPhone de Angie): Campo.html, las fichas y el plan se guardan POR VERSIÓN. Campo_version.json
// trae la huella de cada uno («cache»): si es la misma que la copia guardada, se usa la copia (no se baja nada); si cambió, se baja, se comprueba
// la huella y se reemplaza (la vieja se borra para no llenar el celular); sin red, la copia. Campo_version.json y Campo_extra.json.gz siguen
// pidiéndose siempre a la red (arreglo v551: lo decidido en el celular no vuelve).
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c)return c.focus();}return self.clients.openWindow('./Campo.html');}));});      // v257: tocar el aviso abre la app
const CACHE='pms-campo-v4'; const BASE=['./Campo.html','./manifest.json','./icono.svg','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'];
const CV='pms-campo-ver';      // v651: lo pesado, una copia por archivo y por versión
const PESADO=/\/(Campo\.html|datos\/Campo_fichas_[lp]?\d+\.json\.gz|datos\/Campo_plan\.json\.gz)$/;      // v657: + ligeras (l) y pesadas (p)
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(BASE.map(u=>c.add(u)))).then(()=>self.skipWaiting()));});
// v444: al publicar no se borra 'pms-campo-v3' (los mapas y fotos que se bajaron con «⬇ Sin conexión»)
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!=='pms-campo-v3'&&k!==CV).map(k=>caches.delete(k))))
 .then(()=>caches.open(CACHE)).then(c=>c.keys().then(rs=>Promise.all(rs.filter(r=>{const x=new URL(r.url);return x.search&&/\/datos\//.test(x.pathname);}).map(r=>c.delete(r))))).catch(()=>{})      // v551: limpia las copias con ?t= que se acumulaban
 .then(()=>self.clients.claim()));});
let VER=null;      // v651: la última Campo_version.json vista {c: huellas por archivo, t: cuándo}
const anotarVer=j=>{if(j&&typeof j==='object')VER={c:j.cache||null,t:Date.now()};};
const conTope=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('tope')),ms))]);
async function verActual(edad,tope){if(VER&&Date.now()-VER.t<edad)return VER;
 try{const r=await conTope(fetch(new URL('datos/Campo_version.json?sw='+Date.now(),self.registration.scope).href,{cache:'no-store'}),tope);if(r.ok)anotarVer(await r.json());}catch(e){}
 return VER;}
async function sha16(buf){const d=await crypto.subtle.digest('SHA-256',buf);return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);}
const llave=(n,h)=>new URL('__v651/'+n+'?h='+h,self.registration.scope).href;
async function suyas(c,n){const pre=new URL('__v651/'+n+'?h=',self.registration.scope).href;return (await c.keys()).filter(r=>r.url.startsWith(pre));}
async function guardar(n,h,r,u){try{const buf=await r.arrayBuffer();
  const hb=n==='Campo.html'?new TextEncoder().encode(new TextDecoder().decode(buf).replace(/\r\n/g,'\n')):buf;      // la huella de la página no depende del fin de línea
  if(await sha16(hb)!==h)return;      // lo que llegó no es esa versión (GitHub aún la está sirviendo): no se guarda, se vuelve a pedir la próxima vez
  const c=await caches.open(CV);for(const k of await suyas(c,n))await c.delete(k);
  await c.put(llave(n,h),new Response(buf,{headers:{'Content-Type':r.headers.get('Content-Type')||''}}));
  if(VER&&VER.c){for(const k of await c.keys()){const m=/\/__v651\/([^?]+)\?h=/.exec(k.url);if(m&&!(m[1] in VER.c))await c.delete(k);}}      // archivos que ya no existen (p. ej. una parte de fichas menos)
  const v=await caches.open(CACHE);await v.delete(n==='Campo.html'?new URL('Campo.html',self.registration.scope).href:(u.origin+u.pathname));      // la copia de antes (sin versión) ya no hace falta
 }catch(e){}}
async function pesado(e,u){const n=u.pathname.endsWith('Campo.html')?'Campo.html':u.pathname.split('/').pop();
 const v=await verActual(n==='Campo.html'?0:120000,3500);const h=v&&v.c&&v.c[n];const c=await caches.open(CV);
 if(h){const hit=await c.match(llave(n,h));if(hit)return hit;}
 try{const r=await fetch(e.request,{cache:'no-store'});
   if(r.ok){if(h)e.waitUntil(guardar(n,h,r.clone(),u));else{const cp=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(n==='Campo.html'?'./Campo.html':(u.origin+u.pathname),cp)).catch(()=>{}));}}
   return r;}
 catch(err){const s=await suyas(c,n);if(s.length)return c.match(s[s.length-1]);      // sin red: la copia guardada (de la versión que sea)
   const l=await caches.match(n==='Campo.html'?'./Campo.html':(u.origin+u.pathname),{ignoreSearch:true});if(l)return l;throw err;}}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.pathname.includes('/api/')||/open-meteo\.com$/.test(u.hostname))return;      // v316: el clima en tiempo real va siempre a la red
 if(u.origin===self.location.origin&&PESADO.test(u.pathname)){e.respondWith(pesado(e,u));return;}      // v651
 const esTile=/tile|arcgisonline|openstreetmap/.test(u.hostname+u.pathname); const esDato=/\/datos\/.+\.(json(\.gz)?|pdf)$/.test(u.pathname);   // v197e: también datos/video/…/v.json e indice.json (antes la tablet se quedaba con la copia vieja)
 const esPag=u.pathname.endsWith('/');      // v444: la raíz sin señal abre la app guardada
 if(esPag||esDato){   // red primero (datos nuevos), si no hay red la copia guardada
  // v551: se guarda con la dirección SIN parámetros (?t=, ?g=): una sola copia por archivo, siempre la última que llegó; sin red se busca ignorándolos
  const key=(u.origin+u.pathname);e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(key,cp));if(/\/Campo_version\.json$/.test(u.pathname))r.clone().json().then(anotarVer).catch(()=>{});}return r;})
   .catch(()=>caches.match(key,{ignoreSearch:true}).then(x=>x||(esPag?caches.open(CV).then(c=>suyas(c,'Campo.html').then(s=>s.length?c.match(s[s.length-1]):caches.match('./Campo.html'))):x))));return;}
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const cp=r.clone();caches.open(CACHE).then(c=>{if(!esTile)c.put(e.request,cp);else c.keys().then(ks=>{if(ks.length<60000)c.put(e.request,cp);});});}return r;}).catch(()=>hit)));});
