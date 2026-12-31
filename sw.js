const C="forms-v104";
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin||new URL(r.url).pathname.endsWith("/sw.js"))return;
/* imagens e a biblioteca (nome com versão) saem do cache na hora; o resto busca a versão nova primeiro */
if(/\.(png|jpe?g|svg|webp)$|\/vendor\//.test(new URL(r.url).pathname)){e.respondWith(caches.open(C).then(c=>c.match(r).then(m=>m||fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x}))));return}
e.respondWith(fetch(r.mode==="navigate"?r.url:r,{cache:"no-cache"}).then(x=>{if(x.redirected)return Response.redirect(x.url,302);/* navegação não aceita resposta redirecionada (ex.: /culto → /culto/) */const k=x.clone();caches.open(C).then(c=>c.put(r,k));return x}).catch(()=>caches.match(r)))});
self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(_){}
e.waitUntil(self.registration.showNotification(d.title||"Novo preenchimento",{body:d.body||"Nova resposta recebida. Toque para ver.",icon:"icone-192.png",badge:"badge-96.png",lang:"pt-BR",vibrate:[120,60,120],tag:d.tag,data:{url:d.url||"admin.html#caixa"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=new URL(e.notification.data.url,self.registration.scope).href,base=u.split("#")[0];
e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.split("#")[0]===base&&"focus" in c){c.postMessage({abrir:u.split("#")[1]||"inicio"});return c.focus()}}return clients.openWindow(u)}))});
