const CACHE='foundry-hosted-v47';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','./engine/foundry-engine.js','./engine/foundry-modules.js','./engine/foundry-gameplay.js','./engine/project-schema.js','./engine/smoke-test.html','./engine/editor.html'];

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.all(ASSETS.map(async path=>{
      try{
        const response=await fetch(path,{cache:'reload'});
        if(response.ok)await cache.put(path,response);
      }catch(_){}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('foundry-hosted-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  const isPage=event.request.mode==='navigate'||url.pathname.endsWith('/index.html');
  if(isPage){
    event.respondWith((async()=>{
      try{
        const response=await fetch(event.request);
        if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());}
        return response;
      }catch(_){
        return (await caches.match(event.request))||(await caches.match('./index.html'))||Response.error();
      }
    })());
    return;
  }
  event.respondWith((async()=>{
    const cached=await caches.match(event.request);
    const update=fetch(event.request).then(async response=>{
      if(response.ok){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());}
      return response;
    });
    if(cached){event.waitUntil(update.catch(()=>{}));return cached;}
    try{return await update;}catch(_){return (await caches.match('./index.html'))||Response.error();}
  })());
});
