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
  'Si solo ofrece un acceso directo, abre esta página en Chrome fuera del modo incógnito. Comprueba también si ya tienes Esmeralda instalada.'
 ]:[
  'Abre esta página en Chrome o Edge en una ventana normal.',
  'Busca el icono de instalación en la barra de direcciones o la opción de instalar este sitio en el menú del navegador.',
  'Confirma con «Instalar». Si ya tienes Esmeralda, ábrela desde tus aplicaciones.'
 ]
 for(const text of instructions){
  const item=document.createElement('li');item.textContent=text;steps.append(item)
 }
 let guiding=false,busy=false
 let promptEvent,installed=false,registration,failed=false,update=false
 function sync(){
  const active=installed||standalone.matches||navigator.standalone
  $('appTitle').textContent=active?'Esmeralda 3D':'Instalar Esmeralda'
  if(active)guiding=false
  steps.hidden=!guiding
  $('appHint').textContent=active?'Esmeralda está instalada. Tus poses se guardan en este dispositivo.':
   guiding?'Sigue estos pasos en el navegador.':
   promptEvent?'Abre el visor desde la pantalla de inicio o el escritorio.':
   ios?'Puedes añadir Esmeralda desde el menú Compartir de Safari.':
   'Si el navegador no ofrece la instalación directa, usa su menú para añadir Esmeralda.'
  action.hidden=!!active
  action.disabled=busy
  action.textContent=busy?'Abriendo…':promptEvent?'Instalar':guiding?'Entendido':'Instalar paso a paso'
  $('appRetry').hidden=!failed&&!update
  $('appRetry').textContent=update?'Abrir nueva versión':'Reintentar descarga'
  for(const id of ['appMobile','appDesktop']){
   $(id).title=$(id).ariaLabel=active?'Estado de la aplicación':'Instalar Esmeralda y consultar el acceso sin conexión'
  }
  $('appLabel').textContent=active?'Mi app':'Instalar'
 }
 function show(){
  guiding=false;sync();check();panel.showModal();panel.scrollTop=0
 }
 $('appDesktop').onclick=$('appMobile').onclick=show
 $('appClose').onclick=()=>panel.close()
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;sync()})
 window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;sync()})
 standalone.addEventListener?.('change',sync)
 $('appRetry').onclick=()=>location.reload()
 action.onclick=async()=>{
  if(busy)return
  const e=promptEvent
  if(!e){
   if(guiding){panel.close();return}
   guiding=true;sync();panel.scrollTop=0;return
  }
  busy=true;promptEvent=null;sync()
  try{
   await e.prompt()
   const choice=await e.userChoice
   if(choice.outcome!=='accepted')guiding=true
  }catch{guiding=true}
  finally{busy=false;sync()}
 }
 if(new URLSearchParams(location.search).has('instalar')){
  window.addEventListener('viewer-ready',show,{once:true})
 }
 function unavailable(){
  failed=true;status.textContent='No se pudo guardar el visor. Comprueba tu conexión y el espacio disponible.'
  status.dataset.ready='false';sync()
 }
 function check(){
  const worker=registration?.active
  if(!worker||worker.state!=='activated')return
  const channel=new MessageChannel()
  channel.port1.onmessage=({data})=>{
   channel.port1.close()
   if(!data.ready){unavailable();return}
   failed=false;status.dataset.ready='true'
   panel.querySelector('small').textContent='El visor y el modelo están guardados en este dispositivo. Si borras los datos del sitio, tendrás que descargarlos otra vez.'
   status.textContent=update?'Actualización lista. Vuelve a abrir el visor para aplicarla.':'Listo para usar sin conexión'
   sync()
  }
  worker.postMessage('offline-status',[channel.port2])
 }
 sync()
 if(!sw||!window.isSecureContext){
  status.textContent='Para guardar la app sin conexión, abre el sitio con HTTPS en un navegador compatible.'
  return
 }
 const hadController=!!sw.controller
 sw.addEventListener('controllerchange',()=>{update=hadController;check()})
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
