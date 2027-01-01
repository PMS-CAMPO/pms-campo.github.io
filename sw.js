// Service worker del PMS Campo: la página y Leaflet quedan guardados; los datos (fichas, plan) se piden a la red y, sin red, se usa la copia
// guardada; las miniaturas y los mapas de fondo se guardan al verlos o al descargarlos con "Sin conexión" (tope de teselas para no llenar el celular).
// v651 (Erix, 10-dic-2026: la app iba lenta en el iPhone de Angie): Campo.html, las fichas y el plan se guardan POR VERSIÓN. Campo_version.json
// trae la huella de cada uno («cache»): si es la misma que la copia guardada, se usa la copia (no se baja nada); si cambió, se baja, se comprueba
// la huella y se reemplaza (la vieja se borra para no llenar el celular); sin red, la copia. Campo_version.json y Campo_extra.json.gz siguen
// pidiéndose siempre a la red (arreglo v551: lo decidido en el celular no vuelve).
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c)return c.focus();}return self.clients.openWindow('./Campo.html');}));});      // v257: tocar el aviso abre la app
const CACHE='pms-campo-v4'; const BASE=['./Campo.html','./manifest.json','./icono.svg','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'];
const CV='pms-campo-ver';      // v651: lo pesado, una copia por archivo y por versión
const PESADO=/\/(Campo\.html|datos\/Campo_fichas_[lp]?\d+\.json\.gz|datos\/Campo_plan\.json\.gz|datos\/Campo_pesos_f_\d+\.json\.gz|datos\/Campo_fijo_\d+\.json\.gz)$/;      // v657: + ligeras (l) y pesadas (p)
// v1175: al abrir en frío, Chrome pide Campo.html a la red a la vez que despierta este programa (ServiceWorkerAutoPreload) y esa copia (1,3 MB) se bota:
// aquí se respeta lo guardado, así que se le dice que no la pida. Con «fetch-event» la apertura sigue pasando por aquí, igual que antes.
self.addEventListener('install',e=>{try{if(e.addRoutes)Promise.resolve(e.addRoutes({condition:{requestMode:'navigate'},source:'fetch-event'})).catch(()=>{});}catch(x){}e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(BASE.map(async u=>{if(u==='./Campo.html'&&(await suyas(await caches.open(CV),'Campo.html')).length)return;return c.add(u);}))).then(()=>self.skipWaiting()));});
// v444: al publicar no se borra 'pms-campo-v3' (los mapas y fotos que se bajaron con «⬇ Sin conexión»)
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!=='pms-campo-v3'&&k!==CV).map(k=>caches.delete(k))))
 .then(()=>caches.open(CACHE)).then(c=>c.keys().then(rs=>Promise.all(rs.filter(r=>{const x=new URL(r.url);return x.search&&/\/datos\//.test(x.pathname);}).map(r=>c.delete(r))))).catch(()=>{})      // v551: limpia las copias con ?t= que se acumulaban
 .then(()=>{RECIEN=Date.now();return self.clients.claim();}));});      // v1460
// v1460 (1-ene-2027): recién instalado (celular nuevo o que borró lo guardado), le va diciendo a la app cuánto lleva bajado, para que la espera no parezca quieta
let RECIEN=0,KB=0,DICHO=0;
const contar=r=>{try{if(!r.ok||!r.body||Date.now()-RECIEN>900000)return r;return new Response(r.body.pipeThrough(new TransformStream({transform(b,c){KB+=b.byteLength/1024;c.enqueue(b);if(Date.now()-DICHO>400){DICHO=Date.now();self.clients.matchAll({type:'window'}).then(L=>L.forEach(w=>w.postMessage({v1460:KB}))).catch(()=>{});}}})),{status:r.status,statusText:r.statusText,headers:r.headers});}catch(x){return r;}};
let VER=null;      // v651: la última Campo_version.json vista {c: huellas por archivo, t: cuándo}
const anotarVer=j=>{if(j&&typeof j==='object')VER={c:j.cache||null,eh:j.extra_h||'',t:Date.now()};};
const conTope=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('tope')),ms))]);
async function verActual(edad,tope){if(VER&&Date.now()-VER.t<edad)return VER;
 try{const r=await conTope(fetch(new URL('datos/Campo_version.json?sw='+Date.now(),self.registration.scope).href,{cache:'no-store'}),tope);if(r.ok)anotarVer(await r.json());}catch(e){}
 return VER;}
// v724 (Erix, 17-dic-2026): datos cifrados. Lo de /datos/ llega cifrado de GitHub (cifrado_datos.py del PC); aquí se abre con la llave
// que la app guardó (IndexedDB pms_cifra, llave no exportable que entrega la nube solo con pase). Lo guardado en el celular queda cifrado.
// Sin llave responde 401 «sin_llave» y la app muestra la entrada. Lo que no viene cifrado (el PC, las pruebas) pasa igual que antes.
const MAGIA724=[80,77,83,67,49];let LLAVES724=null;
const idb724=()=>new Promise((ok,no)=>{const r=indexedDB.open('pms_cifra',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
async function llaves724(){if(LLAVES724)return LLAVES724;try{const db=await idb724();LLAVES724=await new Promise(ok=>{const g=db.transaction('k').objectStore('k').get('llaves');g.onsuccess=()=>ok(g.result||{});g.onerror=()=>ok({});});}catch(e){return {};}return LLAVES724;}
self.addEventListener('message',e=>{const d=e.data||{};if(d.v724==='llaves')LLAVES724=null;if(d.v724==='hola'&&e.ports&&e.ports[0])e.ports[0].postMessage({v724:'sw'});});
const esCif724=b=>b.byteLength>=34&&MAGIA724.every((x,i)=>b[i]===x);
async function abrir724(buf){const b=new Uint8Array(buf);if(!esCif724(b))return {buf,abierto:false};const L=await llaves724();const k=L[b[5]];if(!k)throw new Error('sin_llave');
 return {buf:await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(6,18),additionalData:b.slice(0,6)},k,b.slice(18)),abierto:true};}
async function abrirResp724(r){if(!r||!r.ok||r.type==='opaque'||r.status===206)return r;
 // v727 mira solo el primer trozo: si no empieza por PMSC1 se devuelve tal cual, sin leerla entera
 try{const rd=r.clone().body.getReader();let p=new Uint8Array(0);while(p.length<5){const c=await rd.read();if(c.done)break;const q=new Uint8Array(p.length+c.value.length);q.set(p);q.set(c.value,p.length);p=q;}rd.cancel().catch(()=>{});
  if(!(p.length>=5&&MAGIA724.every((x,i)=>p[i]===x)))return r;}catch(e){}
 try{const x=await abrir724(await r.clone().arrayBuffer());if(!x.abierto)return r;const h=new Headers(r.headers);h.delete('Content-Length');h.delete('Content-Encoding');h.set('X-PMS-Abierto','1');
  return new Response(x.buf,{status:r.status,statusText:r.statusText,headers:h});}
 catch(e){LLAVES724=null;return new Response('sin_llave',{status:401,statusText:'sin llave',headers:{'Content-Type':'text/plain','X-PMS':'sin_llave'}});}}
const esDato724=u=>u.origin===self.location.origin&&/\/datos\//.test(u.pathname)&&!/\/datos\/Campo_version\.json$/.test(u.pathname);
async function sha16(buf){const d=await crypto.subtle.digest('SHA-256',buf);return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);}
const llave=(n,h)=>new URL('__v651/'+n+'?h='+h,self.registration.scope).href;
async function suyas(c,n){const pre=new URL('__v651/'+n+'?h=',self.registration.scope).href;return (await c.keys()).filter(r=>r.url.startsWith(pre));}
async function guardar(n,h,r,u){try{const buf=await r.arrayBuffer();
  let hb=buf;if(n==='Campo.html')hb=new TextEncoder().encode(new TextDecoder().decode(buf).replace(/\r\n/g,'\n'));else{try{hb=(await abrir724(buf)).buf;}catch(e){return;}}      // v724: huella del archivo abierto      // la huella de la página no depende del fin de línea
  if(await sha16(hb)!==h)return;      // lo que llegó no es esa versión (GitHub aún la está sirviendo): no se guarda, se vuelve a pedir la próxima vez
  const c=await caches.open(CV);for(const k of await suyas(c,n))await c.delete(k);
  await c.put(llave(n,h),new Response(buf,{headers:{'Content-Type':r.headers.get('Content-Type')||''}}));
  if(VER&&VER.c){for(const k of await c.keys()){const m=/\/__v651\/([^?]+)\?h=/.exec(k.url);if(m&&!(m[1] in VER.c))await c.delete(k);}}      // archivos que ya no existen (p. ej. una parte de fichas menos)
  if(n==='Campo.html')await guardarLista(h);      // v1180
  const v=await caches.open(CACHE);await v.delete(n==='Campo.html'?new URL('Campo.html',self.registration.scope).href:(u.origin+u.pathname));      // la copia de antes (sin versión) ya no hace falta
 }catch(e){}}
// v1160 (24-dic-2026: con señal mala la app tardó hasta 53 s en abrir teniendo todo guardado): si la red no alcanza a decir cuál es la última
// versión, se abre lo guardado en este equipo. La página se pone al día por detrás y, si había una nueva, le avisa a la app para que ofrezca «Actualizar».
// LENTO: cuándo se respondió con la copia. Campo_version.json y Campo_extra van siempre del mismo lado: con la versión vieja, la app nota sola el cambio.
let LENTO=0,NAV=0;
async function alDia(e,u,tengo){try{const t0=Date.now(),v=await verActual(0,120000),h=v&&v.t>=t0&&v.c&&v.c['Campo.html'];if(!h||tengo===llave('Campo.html',h))return;
  await bajar('Campo.html',h,u);if(!await (await caches.open(CV)).match(llave('Campo.html',h)))return;
  const w=e.resultingClientId&&await self.clients.get(e.resultingClientId);if(w)w.postMessage({v1160:'nueva'});}catch(x){}}
// v1170 (25-dic-2026: con todo guardado y señal lenta, el celular duró de 12 a 28 s bajando la página o los datos nuevos antes de mostrar algo): al abrir,
// bajar lo nuevo también tiene tope (TOPE). Si no alcanza, se abre lo guardado, la descarga sigue por detrás y la app avisa cuando ya está. Campo_version.json
// solo se entrega y se guarda cuando ya llegó el Campo_extra que le corresponde: así lo guardado siempre es del mismo momento.
const TOPE=5000,BAJA={};let EXTRA=null,PEND=null;      // BAJA: descargas en curso · EXTRA: {h,t} el que ya se bajó en esta apertura · PEND: versión que espera a su extra
const abriendo=()=>Date.now()-NAV<60000,lento=()=>LENTO>=NAV&&LENTO>0,dir=n=>new URL('datos/'+n,self.registration.scope).href;
const una=(k,f)=>BAJA[k]||(BAJA[k]=f().finally(()=>{delete BAJA[k];}));
const avisar=async id=>{try{const w=id&&await self.clients.get(id);if(w)w.postMessage({v1160:'nueva'});}catch(x){}};
// v1180 (25-dic-2026): una versión nueva ya no obliga a bajar la página completa. El PC la publica también en trozos (pagina_trozos.py): se compara la lista
// nueva con la de la página guardada, se bajan solo los trozos que faltan y se arma. Se usa ÚNICAMENTE si la huella de lo armado es la de la versión
// publicada; ante cualquier duda (falta un trozo, no hay lista, cambió casi todo) devuelve null y se baja completa, como siempre.
const LISTA=()=>new URL('__v1180/lista',self.registration.scope).href,limpia=b=>new TextEncoder().encode(new TextDecoder('utf-8',{ignoreBOM:true}).decode(b).replace(/\r\n/g,'\n'));
async function lista(h){const r=await fetch(new URL('trozos/lista.json?h='+h,self.registration.scope).href,{cache:'no-store'});if(!r.ok)return null;const j=await r.json();return j&&j.h===h&&Array.isArray(j.t)?j:null;}
async function porTrozos(h){try{if(typeof DecompressionStream==='undefined')return null;const g=await (await caches.open(CACHE)).match(LISTA());if(!g)return null;const a=await g.json(),p=await (await caches.open(CV)).match(llave('Campo.html',a.h));if(!p)return null;
 const b=await lista(h);if(!b)return null;const v=limpia(await p.arrayBuffer()),T={};let i=0;for(const [s,n] of a.t){T[s]=v.subarray(i,i+n);i+=n;}if(i!==v.length)return null;
 const falta=new Map(b.t.filter(x=>!T[x[0]])),tot=b.t.reduce((s,x)=>s+x[1],0);let kb=0;falta.forEach(n=>kb+=n);if(kb>tot*.6)return null;
 await Promise.all([...falta.keys()].map(async s=>{const r=await fetch(new URL('trozos/'+s+'.gz',self.registration.scope).href);if(!r.ok)throw new Error('trozo '+r.status);T[s]=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());}));
 const o=new Uint8Array(tot);i=0;for(const [s,n] of b.t){if(T[s].length!==n)return null;o.set(T[s],i);i+=n;}
 return await sha16(o)===h?new Response(o.buffer,{headers:{'Content-Type':'text/html; charset=utf-8'}}):null;}catch(x){return null;}}
async function guardarLista(h){try{const c=await caches.open(CACHE),g=await c.match(LISTA());if(g&&(await g.json()).h===h)return;const j=await lista(h);if(j)await c.put(LISTA(),new Response(JSON.stringify(j),{headers:{'Content-Type':'application/json'}}));}catch(x){}}
const bajar=(n,h,u)=>una(n+h,async()=>{const r=(n==='Campo.html'&&await porTrozos(h))||contar(await fetch(u.href,{cache:'no-store'}));if(!r.ok)throw new Error(n+' '+r.status);const H={'Content-Type':r.headers.get('Content-Type')||''},buf=await r.arrayBuffer();
 await guardar(n,h,new Response(buf.slice(0),{headers:H}),u);return {buf,H};}).then(x=>new Response(x.buf.slice(0),{headers:x.H}));
async function guardarExtra(n,buf,H,h){const c=await caches.open(CACHE);await c.put(dir(n),new Response(buf,{headers:Object.assign({'X-PMS-H':h||''},H)}));
 if(PEND&&PEND.n===n&&PEND.h===h){const p=PEND;PEND=null;await dejar(c,p.key,p.txt,p.v);}}
const traer=(n,h)=>una(n+h,async()=>{const r=await fetch(dir(n)+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error(n+' '+r.status);await guardarExtra(n,await r.arrayBuffer(),{'Content-Type':r.headers.get('Content-Type')||''},h);});
// v1175 (25-dic-2026): la app nueva usa el extra liviano (extra2_gz) y lo que casi no cambia en Campo_fijo_N, que se guarda por huella como las fichas.
// La versión se guarda solo cuando de cada fijo hay al menos una copia: sin señal, la app siempre encuentra todo lo suyo.
const exDe=v=>v.extra3_gz||v.extra2_gz||v.extra_gz;      // v1210: extra3 = el liviano con solo los registros recibidos nuevos
async function fijos(v){if(!v.extra2_gz||!v.cache)return;const c=await caches.open(CV);await Promise.all(Object.keys(v.cache).filter(n=>/^Campo_fijo_/.test(n)&&n!=='Campo_fijo_3.json.gz').map(async n=>{if(!(await suyas(c,n)).length)await bajar(n,v.cache[n],new URL(dir(n)));}));}
const dejar=(c,key,txt,v)=>fijos(v).then(()=>c.put(key,new Response(txt,{headers:{'Content-Type':'application/json'}}))).catch(()=>{});
// lo que esta versión necesita antes de poderse usar: su extra y los pesos que este equipo ya usa
async function conExtra(v){if(EXTRA&&EXTRA.h===v.extra_h&&EXTRA.t>=NAV)return;const c=await caches.open(CACHE),N=[exDe(v)];
 if(v.pesos)for(const k of await c.keys()){const m=/\/datos\/(Campo_pesos_x_\d+\.json\.gz)$/.exec(new URL(k.url).pathname);if(m)N.push(m[1]);}
 // si lo guardado ya es de esta versión se usa de una vez y se vuelve a bajar por detrás, por si acaso; si no, se espera
 await Promise.all(N.map(async n=>{const g=await c.match(dir(n),{ignoreSearch:true}),p=traer(n,v.extra_h).catch(x=>{if(n===exDe(v))throw x;});p.catch(()=>{});if(!g||g.headers.get('X-PMS-H')!==v.extra_h)await p;}).concat(fijos(v)));EXTRA={h:v.extra_h,t:Date.now()};}
// Solo al abrir (primer minuto) se responde con la copia; después, como siempre: la red, y la copia si no hay red.
async function version1160(u,key){const abre=abriendo(),c=await caches.open(CACHE),hit=await c.match(key,{ignoreSearch:true}),guardado=hit&&(await c.match(dir('Campo_extra3.json.gz'),{ignoreSearch:true})||await c.match(dir('Campo_extra2.json.gz'),{ignoreSearch:true})||await c.match(dir('Campo_extra.json.gz'),{ignoreSearch:true}));
 const p=(async()=>{const r=await fetch(u.href,{cache:'no-store'});if(!r.ok)return r;const txt=await r.text();let v=null;try{v=JSON.parse(txt);}catch(x){}
  const R=()=>new Response(txt,{headers:{'Content-Type':'application/json'}});if(!v)return R();anotarVer(v);
  const ex=await c.match(dir(exDe(v)||'_'),{ignoreSearch:true});if(!v.extra_gz||!v.extra_h||(ex&&ex.headers.get('X-PMS-H')===v.extra_h))dejar(c,key,txt,v);else PEND={h:v.extra_h,txt,key,v,n:exDe(v)};
  if(abre&&guardado&&v.extra_gz&&v.extra_h)await conExtra(v);return R();})();
 p.catch(()=>{});let r;try{r=await (hit&&abre?conTope(p,lento()?1000:TOPE):p);}catch(x){if(!hit)throw x;if(abre)LENTO=Date.now();return hit;}
 if(r.ok)LENTO=0;return r;}
async function extra1170(e,u,n){const c=await caches.open(CACHE),hit=await c.match(dir(n),{ignoreSearch:true}),h=PEND?PEND.h:VER&&VER.eh;
 if(hit&&((lento()&&abriendo())||(EXTRA&&EXTRA.h===h&&EXTRA.t>=NAV&&hit.headers.get('X-PMS-H')===h)))return hit;
 try{const r=contar(await fetch(u.href,{cache:'no-store'}));if(r.ok){const cp=r.clone();e.waitUntil(cp.arrayBuffer().then(b=>guardarExtra(n,b,{'Content-Type':r.headers.get('Content-Type')||''},h)).catch(()=>{}));}return r;}catch(x){if(hit)return hit;throw x;}}
async function pesado(e,u){const n=u.pathname.endsWith('Campo.html')?'Campo.html':u.pathname.split('/').pop();
 const pag=n==='Campo.html',nav=e.request.mode==='navigate',t0=Date.now();if(pag&&nav)NAV=t0;const v=await verActual(pag?0:120000,!pag&&lento()?300:3500);const h=v&&v.c&&v.c[n];const c=await caches.open(CV);
 const s=await suyas(c,n),vieja=s.length?await c.match(s[s.length-1]):null;
 if((!v||v.t<t0-(pag?0:120000))&&vieja){if(pag){LENTO=Date.now();if(nav)e.waitUntil(alDia(e,u,s[s.length-1].url));}return vieja;}      // v1160
 if(h){const hit=await c.match(llave(n,h));if(hit)return hit;}
 if(h&&pag&&!vieja){try{const l=await (await caches.open(CACHE)).match('./Campo.html'),b=l&&await l.arrayBuffer();      // v1270: la que se guardó al instalar este programa: si ya es la última, no se baja otra vez
  if(b&&await sha16(limpia(b))===h){const R=()=>new Response(b.slice(0),{headers:{'Content-Type':'text/html; charset=utf-8'}});e.waitUntil(guardar(n,h,R(),u));return R();}}catch(x){}}
 if(h&&vieja&&(pag?nav:abriendo())){const id=pag?e.resultingClientId:e.clientId,p=bajar(n,h,u);      // v1170: hay una nueva y también una guardada
  try{return await conTope(p,!pag&&lento()?50:Math.max(1000,TOPE-(Date.now()-t0)));}catch(x){LENTO=Date.now();e.waitUntil(p.then(()=>{if(!/^Campo_fijo/.test(n))return avisar(id);}).catch(()=>{}));return vieja;}}
 try{if(h&&/^Campo_fijo/.test(n))return await bajar(n,h,u);      // v1175: una sola descarga aunque se pida dos veces
  const r=contar(await fetch(e.request.url,{cache:'no-store'}));      // v1040: por dirección, no con e.request: al restaurar la app, Chrome respondía con su copia vieja aunque se pidiera «no-store»
   if(r.ok){if(h)e.waitUntil(guardar(n,h,r.clone(),u));else{const cp=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(n==='Campo.html'?'./Campo.html':(u.origin+u.pathname),cp)).catch(()=>{}));}}
   return r;}
 catch(err){if(vieja)return vieja;      // sin red: la copia guardada (de la versión que sea)
   const l=await caches.match(n==='Campo.html'?'./Campo.html':(u.origin+u.pathname),{ignoreSearch:true});if(l)return l;throw err;}}
self.addEventListener('fetch',e0=>{const u=new URL(e0.request.url);const e=esDato724(u)?{request:e0.request,waitUntil:p=>e0.waitUntil(p),respondWith:p=>e0.respondWith(Promise.resolve(p).then(abrirResp724))}:e0;      // v724
 if(e.request.method!=='GET'||u.pathname.includes('/api/')||/open-meteo\.com$/.test(u.hostname))return;      // v316: el clima en tiempo real va siempre a la red
 if(u.origin===self.location.origin&&PESADO.test(u.pathname)){e.respondWith(pesado(e,u));return;}      // v651
 const esTile=/tile|arcgisonline|openstreetmap/.test(u.hostname+u.pathname); const esDato=/\/datos\/.+\.(json(\.gz)?|pdf)$/.test(u.pathname);   // v197e: también datos/video/…/v.json e indice.json (antes la tablet se quedaba con la copia vieja)
 const esPag=u.pathname.endsWith('/');      // v444: la raíz sin señal abre la app guardada
 if(esPag||esDato){   // red primero (datos nuevos), si no hay red la copia guardada
  // v551: se guarda con la dirección SIN parámetros (?t=, ?g=): una sola copia por archivo, siempre la última que llegó; sin red se busca ignorándolos
  const key=(u.origin+u.pathname);
  if(/\/Campo_version\.json$/.test(u.pathname)){e.respondWith(version1160(u,key));return;}      // v1160
  if(/\/Campo_(extra[23]?|pesos_x_\d+)\.json\.gz$/.test(u.pathname)){e.respondWith(extra1170(e,u,u.pathname.split('/').pop()));return;}      // v1170
  e.respondWith(fetch(e.request.url,{cache:'no-store'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(key,cp));if(/\/Campo_version\.json$/.test(u.pathname))r.clone().json().then(anotarVer).catch(()=>{});}return r;})
   .catch(()=>caches.match(key,{ignoreSearch:true}).then(x=>x||(esPag?caches.open(CV).then(c=>suyas(c,'Campo.html').then(s=>s.length?c.match(s[s.length-1]):caches.match('./Campo.html'))):x))));return;}
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const cp=r.clone();caches.open(CACHE).then(c=>{if(!esTile)c.put(e.request,cp);else c.keys().then(ks=>{if(ks.length<60000)c.put(e.request,cp);});});}return r;}).catch(()=>hit)));});
