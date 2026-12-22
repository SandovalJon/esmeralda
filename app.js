(()=>{
 const $=id=>document.getElementById(id)
 const panel=$('appPanel'),action=$('appAction'),status=$('appStatus'),sw=navigator.serviceWorker
 const standalone=matchMedia('(display-mode: standalone)')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const android=/Android/i.test(navigator.userAgent)
 const steps=$('appSteps')
 const instructions=ios?[
  'Abre esta página en Safari y toca Compartir (cuadrado con flecha hacia arriba).',
  'Elige «Añadir a pantalla de inicio». Si aparece «Abrir como app web», actívalo.',
  'Toca «Añadir» para confirmar.'
 ]:android?[
  'En el navegador, toca el menú de tres puntos (⋮). Puede estar arriba o abajo.',
  'Elige «Instalar aplicación» o «Añadir a pantalla de inicio» y después «Instalar» si aparece.',
  'Si solo ofrece un acceso directo, abre esta página en Chrome fuera del modo incógnito. Comprueba también si ya tienes la app instalada.'
 ]:[
  'Abre esta página en Chrome o Edge en una ventana normal.',
  'Busca el icono de instalación en la barra de direcciones o la opción de instalar este sitio en el menú del navegador.',
  'Confirma con «Instalar». Si ya tienes Dise y Desi, ábrela desde tus aplicaciones.'
 ]
 for(const text of instructions){
  const item=document.createElement('li');item.textContent=text;steps.append(item)
 }
 const checkNow=$('checkNow'),result=$('updateResult')
 const version=$('version').firstChild.textContent
 let checking=false,updatesOnly=false
 let guiding=false,busy=false
 let promptEvent,installed=false,registration,failed=false,update=false
 let brave=false
 if(android&&typeof navigator.brave?.isBrave==='function'){
  navigator.brave.isBrave().then(value=>{brave=value;sync()}).catch(()=>{})
 }
 let apiFailed=false
 const direct=()=>promptEvent||(!apiFailed&&typeof navigator.install==='function')
 function sync(){
  const active=installed||standalone.matches||navigator.standalone
  $('appTitle').textContent=updatesOnly?'Dise y Desi · '+version:active?'Dise y Desi 3D':'Instalar Dise y Desi'
  if(active||direct())guiding=false
  const offerChrome=brave&&!active&&!direct()&&!busy
  $('openChrome').hidden=!offerChrome
  steps.hidden=!guiding
  $('appHint').textContent=active?'La app está instalada. Tus poses se guardan en este dispositivo.':
   guiding?'Sigue estos pasos en el navegador.':
   direct()?'Confirma la instalación en el aviso del navegador.':
   offerChrome?'Brave aún no ofrece el aviso de instalación. Abre Dise y Desi en Chrome y toca «Instalar» allí, o sigue los pasos para usar Brave.':
   ios?'Puedes añadir Dise y Desi desde el menú Compartir de Safari.':
   'Si el navegador no ofrece la instalación directa, usa su menú para añadir Dise y Desi.'
  action.hidden=!!active
  action.disabled=busy
  action.textContent=busy?'Abriendo…':direct()?'Instalar':guiding?'Entendido':offerChrome?'Ver pasos para Brave':'Instalar paso a paso'
  $('appRetry').hidden=!failed&&!update
  $('appRetry').textContent=update?'Abrir nueva versión':'Reintentar descarga'
  for(const id of ['appMobile','appDesktop']){
   $(id).disabled=busy
   $(id).title=$(id).ariaLabel=active?'Estado de la aplicación':'Instalar la app y consultar el acceso sin conexión'
  }
  $('appMobile').textContent=$('appLabel').textContent=active?'Mi app':'Instalar'
 }
 function show(only=false){
  updatesOnly=only===true
  panel.classList.toggle('updates',updatesOnly)
  result.hidden=!updatesOnly&&!checking&&!update
  guiding=false;sync();check();panel.showModal();panel.scrollTop=0
 }
 $('appDesktop').onclick=$('appMobile').onclick=()=>{
  if(!action.hidden&&direct())return install()
  show()
 }
 $('appClose').onclick=()=>panel.close()
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;sync()})
 window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;sync()})
 standalone.addEventListener?.('change',sync)
 $('appRetry').onclick=()=>location.reload()
 action.onclick=install
 async function install(){
  if(busy||action.hidden)return
  if(!direct()){
   if(guiding){panel.close();return}
   guiding=true;sync();panel.scrollTop=0;return
  }
  const e=promptEvent
  busy=true;promptEvent=null;sync()
  try{
   // Invoke the native prompt within the original tap, before any async work.
   if(e){
    const result=await e.prompt()
    const choice=result||await e.userChoice
    if(choice?.outcome!=='accepted')return
   }else{
    await navigator.install()
   }
   if(panel.open)panel.close()
  }catch(error){
   if(error.name==='AbortError')return
   apiFailed=true
   if(!panel.open)show()
   guiding=true
  }finally{busy=false;sync()}
 }
 if(new URLSearchParams(location.search).has('instalar')){
  window.addEventListener('viewer-ready',show,{once:true})
 }
 function report(message){
  result.hidden=false;result.textContent=message
 }
 function waitForActivation(worker){
  return new Promise((resolve,reject)=>{
   function changed(){
    if(!['activated','redundant'].includes(worker.state))return
    worker.removeEventListener('statechange',changed)
    if(worker.state==='activated')resolve()
    else reject(Error('installation failed'))
   }
   worker.addEventListener('statechange',changed);changed()
  })
 }
 async function search(){
  if(checking)return
  if(update){report('Nueva versión lista. Puedes abrirla cuando quieras.');return}
  if(!navigator.onLine){report('Sin conexión. Vuelve a intentarlo cuando tengas internet.');return}
  if(!sw||!window.isSecureContext){report('Este navegador no permite buscar actualizaciones.');return}
  checking=true;checkNow.disabled=true
  report('Buscando actualizaciones…')
  let timer
  try{
   const task=async()=>{
    const reg=registration||await sw.register('./sw.js',{scope:'./',updateViaCache:'none'})
    registration=reg
    if(!reg.installing&&!reg.waiting)await reg.update()
    const worker=reg.installing||reg.waiting||reg.active
    if(!worker)throw Error('missing worker')
    if(worker.state!=='activated')await waitForActivation(worker)
    const data=await offlineState(reg.active)
    if(!data.ready)throw Error('missing assets')
    return data
   }
   const data=await Promise.race([task(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),30000)})])
   readState(data)
   if(!update)report('Estás al día. Tienes la última versión.')
  }catch{
   if(!update)report('No se pudo comprobar la versión. Revisa tu conexión y vuelve a intentarlo.')
  }finally{
   clearTimeout(timer);checking=false;checkNow.disabled=false
  }
 }
 checkNow.onclick=search
 for(const button of document.querySelectorAll('.checkVersion')){
  button.onclick=()=>{show(true);search()}
 }
 function unavailable(){
  failed=true;status.textContent='No se pudo guardar el visor. Comprueba tu conexión y el espacio disponible.'
  status.dataset.ready='false';sync()
 }
 function offlineState(worker){
  return new Promise((resolve,reject)=>{
   const channel=new MessageChannel()
   const timer=setTimeout(()=>{channel.port1.close();reject(Error('no response'))},5000)
   channel.port1.onmessage=({data})=>{
    clearTimeout(timer);channel.port1.close();resolve(data)
   }
   worker.postMessage('offline-status',[channel.port2])
  })
 }
 async function check(){
  const worker=registration?.active
  if(!worker||worker.state!=='activated')return
  try{
   const data=await offlineState(worker)
   if(worker===registration.active)readState(data)
  }catch{if(worker===registration.active)unavailable()}
 }
 function readState(data){
   if(!data.ready){unavailable();return}
   const latest=data.revision.replace('esmeralda-studio-','')
   update='V'+latest!==version
   checkNow.hidden=update
   if(update)report('La versión V'+latest+' está lista. Abre la nueva versión para usarla.')
   failed=false;status.dataset.ready='true'
   panel.querySelector('small').textContent='El visor y el modelo están guardados en este dispositivo. Si borras los datos del sitio, tendrás que descargarlos otra vez.'
   status.textContent='Listo para usar sin conexión'
   sync()
 }
 sync()
 if(!sw||!window.isSecureContext){
  status.textContent='Para guardar la app sin conexión, abre el sitio con HTTPS en un navegador compatible.'
  return
 }
 const hadController=!!sw.controller
 sw.addEventListener('controllerchange',()=>{check()})
 async function register(){
  try{
   registration=await sw.register('./sw.js',{scope:'./',updateViaCache:'none'})
   const track=()=>{
    const worker=registration.installing
    if(!worker)return
    worker.addEventListener('statechange',()=>{
     if(worker.state==='redundant'&&!registration.active)unavailable()
     if(worker.state==='activated')check()
    })
   }
   registration.onupdatefound=track;track()
   await sw.ready;check()
  }catch{unavailable()}
 }
 if(hadController)register()
 else window.addEventListener('model-downloaded',register,{once:true})
})()
