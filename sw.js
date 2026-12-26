// Bump this revision on each release. Only manage this app's caches on github.io.
const prefix='esmeralda-studio-', cacheName=prefix+'48'
const url=path=>new URL(path,self.registration.scope).href
const entry=url('index.html'),model=url('estudio28.bin'),modelCache=prefix+'model-28'
const cacheFor=key=>caches.open(key===model?modelCache:cacheName)
const files=['index.html','instalar.html','visor.js?v=48','access.js?v=48','app.js?v=48','manifest.webmanifest',
 'esmeralda-180.png','esmeralda-192.png','esmeralda-512.png',
 'vendor/meshopt.js','vendor/three.module.min.js','vendor/three.core.min.js',
 'vendor/GLTFLoader.js','vendor/BufferGeometryUtils.js','estudio28.bin'].map(url)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(cacheName)
 // Install the complete set atomically. Versioned models can be reused across releases.
 const assets=await cacheFor(model)
 if(!await assets.match(model))await assets.add(model)
 await store.addAll(files.filter(k=>k!==model).map(path=>new Request(path,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName&&k!==modelCache).map(k=>caches.delete(k)))
})()))
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||request.headers.has('range'))return
 const path=new URL(request.url)
 const home=request.mode==='navigate'&&[url('./'),entry].includes(path.origin+path.pathname)
 const key=home?entry:request.url
 if(!files.includes(key))return
 event.respondWith((async()=>{
  const store=await cacheFor(key)
  const cached=await store.match(key)
  if(cached)return cached
  const response=await fetch(request)
  if(response.ok)await store.put(key,response.clone()).catch(()=>{})
  return response
 })())
})
self.addEventListener('message',event=>{
 if(event.data!=='offline-status')return
 event.waitUntil((async()=>{
  const store=await caches.open(cacheName)
  const keys=new Set((await store.keys()).map(k=>k.url))
  if(await (await cacheFor(model)).match(model))keys.add(model)
  event.ports[0]?.postMessage({ready:files.every(k=>keys.has(k)),revision:cacheName})
 })())
})

self.addEventListener('notificationclick',event=>{
 if(event.notification.tag!=='esmeralda-release')return
 event.notification.close()
 event.waitUntil((async()=>{
  const tabs=await self.clients.matchAll({type:'window'})
  const tab=tabs.find(t=>t.url.startsWith(self.registration.scope))
  if(tab)return tab.focus()
  return self.clients.openWindow(self.registration.scope)
 })())
})
