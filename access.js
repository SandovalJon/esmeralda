import * as T from 'three'

const clientId='317348176324-nvhe8ego7itctglbdbjmq01n93vc7n7j.apps.googleusercontent.com'
const ownerHash='9f8e12bae9a585fa6e11c610376b9609ae459e145ba1ded8ff789ff0901e437b'
const meshHash='578a839e82540adafd2173639cca79fbf8a0fc358a7d8a7eade8b31b2a70e9c0'
const scope='openid email https://www.googleapis.com/auth/drive.appdata'
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')

// Drive authorizes reads of the account's own app data. No credentials are persisted.
async function loadAsset(access,signal){
 const get=async url=>{
  const r=await fetch(url,{headers:{Authorization:'Bearer '+access},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal})
  if(!r.ok)throw Error('drive')
  return r
 }
 const user=await (await get('https://www.googleapis.com/oauth2/v3/userinfo')).json()
 if(user.email_verified!==true||await sha(new TextEncoder().encode(user.sub+'|'+user.email.toLowerCase()))!==ownerHash)throw Error('account')
 const api='https://www.googleapis.com/drive/v3/files'
 const query=new URLSearchParams({spaces:'appDataFolder',q:"name='estudio-base-48.bin' and trashed=false",fields:'files(id)',pageSize:'1'})
 const list=await (await get(api+'?'+query)).json()
 const id=list.files?.[0]?.id
 if(!id)throw Error('missing')
 const data=await (await get(api+'/'+encodeURIComponent(id)+'?alt=media')).arrayBuffer()
 if(await sha(data)!==meshHash)throw Error('integrity')
 return data
}

function mount(data,models){
 const [n,f]=new Uint32Array(data,0,2)
 const geometry=new T.BufferGeometry()
 let offset=8
 for(const [key,Type,size] of [['position',Float32Array,3],['normal',Float32Array,3],['skinIndex',Uint16Array,4],['skinWeight',Float32Array,4]]){
  const buf=new Type(data,offset,n*size)
  geometry.setAttribute(key,new T.BufferAttribute(buf,size))
  offset+=buf.byteLength
 }
 geometry.setIndex(new T.BufferAttribute(new Uint32Array(data,offset,f*3),1))
 const body=new T.MeshStandardMaterial({color:0xe39779,roughness:.65,side:T.DoubleSide})
 const changes=[],added=[]
 function restore(){
  for(const [o,material,visible] of changes){o.material=material;o.visible=visible}
  for(const mesh of added)mesh.removeFromParent()
  geometry.dispose()
  body.dispose()
 }
 try{
  for(const root of models){
   let src
   root.traverse(o=>{
    if(!o.isMesh)return
    const n=o.name
    if(/^Brazo/.test(n))src=o
    if(/^(Hebras|Luces|Patillas|Mecha_larga|Mechones|Ondas|Reflejos|Rizos|Finos|Brillo_de_sien|Veta_de_cabello|Anular|Medio|Menique|Indice|Pulgar|Pedicura|Media_luna)/.test(n))return
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    if(o.geometry.boundingBox.min.y>=1.35&&!/^(Grano|Roseta|Tachuela|Jade)$/.test(n))return
    changes.push([o,o.material,o.visible])
    if(/^(Mano|Pie[LR])/.test(n))o.material=body
    else o.visible=false
   })
   const mesh=new T.SkinnedMesh(geometry,body)
   mesh.frustumCulled=false
   mesh.bind(src.skeleton,src.bindMatrix)
   src.parent.add(mesh)
   added.push(mesh)
  }
 }catch(err){restore();throw err}
 return restore
}

export function setupAccess(models,redraw){
 const $=id=>document.getElementById(id)
 const panel=$('accessPanel'),button=$('accessButton'),login=$('googleLogin'),status=$('accessStatus')
 let restore=null,client,loading=false,expires=0,request,timer
 const fail=message=>{status.textContent=message;login.disabled=false}
 const leave=()=>{
  clearTimeout(timer)
  restore?.()
  restore=null
  document.body.classList.remove('privateMode')
  button.querySelector('span').textContent='Acceder'
  button.title='Acceder con Google'
  button.setAttribute('aria-label',button.title)
  redraw()
 }
 const expired=()=>{if(restore&&Date.now()>=expires)leave()}
 document.addEventListener('visibilitychange',expired)
 window.addEventListener('pageshow',expired)
 window.addEventListener('pagehide',()=>{request?.abort();if(restore)leave()})
 panel.onclose=()=>request?.abort()
 $('accessClose').onclick=()=>panel.close()
 function prepare(){
  if(!window.google?.accounts?.oauth2){
   if(loading)return
   loading=true
   const script=document.createElement('script')
   script.src='https://accounts.google.com/gsi/client'
   script.onload=()=>{loading=false;if(window.google?.accounts?.oauth2)prepare();else fail('No se pudo cargar Google. Vuelve a intentarlo.')}
   script.onerror=()=>{loading=false;script.remove();fail('No se pudo cargar Google. Comprueba tu conexión.')}
   document.head.append(script);return
  }
  login.disabled=false
  status.textContent=''
 }
 button.onclick=()=>{
  if(restore){leave();return}
  panel.showModal()
  login.disabled=true;status.textContent='Conectando con Google…'
  prepare()
 }
 login.onclick=()=>{
  if(!window.google?.accounts?.oauth2){prepare();return}
  request?.abort()
  request=new AbortController()
  const {signal}=request
  login.disabled=true;status.textContent='Elige tu cuenta en Google.'
  client=google.accounts.oauth2.initTokenClient({client_id:clientId,scope,include_granted_scopes:false,
   error_callback:()=>{if(!signal.aborted)fail('No se completó el acceso. Permite la ventana de Google y vuelve a intentarlo.')},
   callback:async response=>{
    if(signal.aborted)return
    if(!response.access_token)return fail('Google no autorizó el acceso.')
    status.textContent='Comprobando la cuenta y cargando el modelo…'
    try{
     const data=await loadAsset(response.access_token,signal)
     if(signal.aborted||!panel.open)return
     restore=mount(data,models)
     document.body.classList.add('privateMode')
     button.querySelector('span').textContent='Salir'
     button.title='Cerrar la versión privada'
     button.setAttribute('aria-label',button.title)
     expires=Date.now()+1800000
     timer=setTimeout(leave,1800000)
     redraw();panel.close()
    }catch(e){
     if(restore)leave()
     if(!signal.aborted)fail(e.message==='account'?'Esta cuenta no tiene acceso.':e.message==='missing'?'La malla privada no está disponible.':'No se pudo abrir la versión privada. Vuelve a intentarlo.')
    }
   }
  })
  client.requestAccessToken({prompt:'select_account'})
 }
}
