(()=>{
 const $=id=>document.getElementById(id)
 const panel=$('appPanel'),action=$('appAction'),status=$('appStatus'),sw=navigator.serviceWorker
 const standalone=matchMedia('(display-mode: standalone)')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 let promptEvent,installed=false,registration,failed=false,update=false
 function sync(){
  const active=installed||standalone.matches||navigator.standalone
  $('appTitle').textContent=active?'Esmeralda 3D':'Instalar Esmeralda'
  $('appHint').textContent=active?'La aplicación funciona en su propia ventana. Tus poses se guardan en este dispositivo.':
   promptEvent?'Abre el visor desde la pantalla de inicio o el escritorio.':
   ios?'En Safari, toca Compartir y luego «Añadir a pantalla de inicio». Confirma con «Añadir».':
   'En el menú del navegador, elige «Instalar aplicación» o «Añadir a pantalla de inicio» si aparece.'
  action.hidden=!(failed||update||(!active&&promptEvent))
  action.textContent=failed?'Reintentar':update?'Abrir nueva versión':'Instalar'
  for(const id of ['appMobile','appDesktop']){
   $(id).title=$(id).ariaLabel=active?'Estado de la aplicación':'Instalar Esmeralda y consultar el acceso sin conexión'
  }
  $('appLabel').textContent=active?'Mi app':'Instalar'
 }
 function show(){
  sync();check();panel.showModal()
 }
 $('appDesktop').onclick=$('appMobile').onclick=show
 $('appClose').onclick=()=>panel.close()
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;sync()})
 window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;sync()})
 standalone.addEventListener?.('change',sync)
 action.onclick=async()=>{
  if(update||failed){location.reload();return}
  const e=promptEvent
  if(!e)return
  promptEvent=null
  try{await e.prompt();installed=(await e.userChoice).outcome==='accepted'}finally{sync()}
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
