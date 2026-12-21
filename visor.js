import {MeshoptDecoder} from 'meshopt'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const $=id=>document.getElementById(id), {sin,cos,PI,sqrt,max,min}=Math, tau=2*PI, clamp=T.MathUtils.clamp, smooth=T.MathUtils.smoothstep
const gpuCanvas=document.createElement('canvas')
const ctx=gpuCanvas.getContext('webgl2',{powerPreference:'high-performance',failIfMajorPerformanceCaveat:true,antialias:true,alpha:true})
const dbg=ctx?.getExtension('WEBGL_debug_renderer_info')
const hw=dbg?ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL):''
console.log(hw)
if(!hw||/swiftshader|software|llvmpipe|basic render|warp/i.test(hw)){ $('wait').textContent='Activa la aceleración gráfica en Chrome o Edge y vuelve a abrir el simulador.';throw Error('GPU requerida') }
let scene=new T.Scene(),cam=new T.PerspectiveCamera(37,1,.04,100),renderer=new T.WebGLRenderer({canvas:gpuCanvas,context:ctx,antialias:true,alpha:true})
document.body.prepend(renderer.domElement)
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(min(max(1.25,devicePixelRatio),2));renderer.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
scene.fog=new T.FogExp2(0xfdebd7,.043)
scene.add(new T.HemisphereLight(0xfffaff,0xffe4dd,1.36))
function light(x,y,z,col,intensity){let l=new T.DirectionalLight(col,intensity);l.position.set(x,y,z);scene.add(l)}
light(4,6,4,0xffefda,1.78);light(-4,1,3,0xffecd8,.43);light(-3,3,-4,0xb5eeff,2.2)

scene.fog=null;cam=new T.OrthographicCamera(-1,1,1,-1,.01,40)

let spin=false,faces=[],mode=3,focus=0,yaw=.04,pitch=.035,zoom=1,playing=false,frame=33,last=0,mix,tips=[],digits=[],shoes=[],shown=true,ready=false
const target=new T.Vector3(),rot=new T.Quaternion(),axis=new T.Vector3(1,0,0)
const disk=document.createElement('canvas');disk.width=disk.height=256;let c=disk.getContext('2d'),grad=c.createRadialGradient(128,128,0,128,128,128)
grad.addColorStop(0,'#142224bb');grad.addColorStop(.4,'#14222455');grad.addColorStop(1,'#14222400');c.fillStyle=grad;c.fillRect(0,0,256,256)
let shadow=new T.Mesh(new T.PlaneGeometry(1.24,.74),new T.MeshBasicMaterial({map:new T.CanvasTexture(disk),transparent:true,opacity:.42,depthWrite:false}))
shadow.rotation.x=-PI/2;shadow.position.set(0,-.002,.06);scene.add(shadow)
const ranges={1:[97,120],2:[33,32],4:[229,60],5:[301,96]}
const whole=()=>focus===0||focus===4
const actions=[],lids=[],contacts=[]
function samplePose(f){
 // Sample independently of previous playback, even after the last frame.
 const time=(Number.isFinite(f)?f:81)/30
 for(const action of actions){
  action.enabled=true
  action.paused=true
  action.time=clamp(time,0,action.getClip().duration)
 }
 mix.update(0)
}
function draw(){
 if(!ready)return
 const ratio=innerWidth/innerHeight,hand=Math.abs(focus)===1,feet=focus===2,face=focus===3
 const top=innerWidth<=760?$('views').getBoundingClientRect().bottom+9:16
 const base=$('dock').getBoundingClientRect().top-12
 const usable=max(120,base-top)
 let height=max((hand?.254:feet?.455:face?.48:1.86)*innerHeight/usable,(hand?.29:feet?.41:face?.39:mode===0?1.91*(innerWidth>760?innerWidth/(innerWidth-2*($('views').getBoundingClientRect().right+8)):1):mode===4?1.09:mode===5?1.16:.84)/ratio)/zoom
 const shift=((top+base)/innerHeight-1)*height/2
 Object.assign(cam,{left:-height*ratio/2,right:height*ratio/2,top:height/2+shift,bottom:-height/2+shift});cam.updateProjectionMatrix()
 if(hand)target.set(focus*.78,1.33,.013)
 else if(feet)target.set(0,.10,.09)
 else if(face)target.set(0,1.573,.056)
 else target.set(0,.867,0)
 cam.position.set(sin(yaw)*cos(pitch)*4,sin(pitch)*4,cos(yaw)*cos(pitch)*4).add(target);cam.lookAt(target)
 shadow.visible=!hand&&!feet&&!face&&pitch>0
 samplePose(face?81:hand||feet?1:mode===3?81:mode===0?1:frame)
 if(face)for(const m of lids)m.morphTargetInfluences[0]=Number($('blink').value)/100
 for(const [foot,patch] of contacts){
  patch.visible=shadow.visible
  if(!patch.visible)continue
  foot.getWorldPosition(patch.position)
  patch.material.opacity=clamp(.68-(patch.position.y-.105)*5,0,.7)
  patch.position.y=.001;patch.position.z+=.054
 }
 if(whole()&&ranges[mode])$('seek').value=1000*(frame-ranges[mode][0])/ranges[mode][1]
 if(hand)for(let [o,b] of digits)o.quaternion.copy(b).multiply(rot.setFromAxisAngle(axis,-$('curl').value*(o.name.startsWith('Pulgar')?.0024:.0064)))
 if(feet)for(let [o,b] of tips)o.quaternion.copy(b).multiply(rot.setFromAxisAngle(axis,$('toes').value*.0039))
 for(let m of faces){m.morphTargetInfluences[0]=max(+$('smile').value/100,whole()&&mode===4?.54*sin(PI*(frame-229)/60):0);m.morphTargetInfluences[1]=+$('brow').value/100}
 renderer.render(scene,cam)
}
function ui(){
 $('tip').hidden=!whole()
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',+b.dataset.view===focus))
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',+b.dataset.mode===mode))
 $('expr').hidden=focus!==3;$('spin').classList.toggle('active',spin);$('spin').textContent=spin?'Detener giro':'Giro automático';$('walk').hidden=!whole()||!ranges[mode];$('hand').hidden=Math.abs(focus)!==1;$('foot').hidden=focus!==2
 $('modes').hidden=focus!==0&&focus!==4;$('play').textContent=playing?'Pausar':'Reproducir'
 $('turn').textContent=focus===3?'Tres cuartos':Math.abs(focus)===1?'Voltear':focus===2?'Voltear':'Girar 180°'
 $('sand').textContent=shown?'Ocultar sandalias':'Mostrar sandalias'
}
function view(f){
 focus=f;zoom=1;yaw=f===4?PI:f===2?.37:0;pitch=f===3?.015:f===2?.57:Math.abs(f)===1?1.24:.038
 spin=false
 ui();draw()
}
function tick(now){
 const dt=Math.min(.1,(now-last)*.001);last=now
 if(spin)yaw+=dt*.48
 if(playing&&whole()){
 const [from,length]=ranges[mode]
 frame=from+T.MathUtils.euclideanModulo(frame-from+30*dt*Number($('tempo').value),length)
 }
 if(spin||playing&&whole())draw()
 requestAnimationFrame(tick)
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(+b.dataset.view))
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{b.blur();mode=+b.dataset.mode;playing=!!ranges[mode];frame=ranges[mode]?.[0]||1;ui();draw()})
$('play').onclick=()=>{playing=!playing;ui();draw()}
$('tempo').oninput=()=>$('rate').textContent=(+$('tempo').value).toFixed(1).replace('.',',')+'×'
$('curl').oninput=$('toes').oninput=draw
function sandals(v){shown=v;shoes.forEach(o=>o.visible=v);ui();draw()}
$('sand').onclick=()=>sandals(!shown)
$('turn').onclick=()=>{if(focus===3)yaw=Math.abs(yaw)<.2?.69:0
 else if(Math.abs(focus)===1)pitch=pitch>0?-1.17:1.24
 else if(focus===2){pitch=pitch>0?-1.17:.57;if(pitch<0)sandals(false)}
 else yaw+=PI
 draw()}
$('bg').onclick=()=>{let dark=document.body.classList.toggle('dark');$('bg').textContent=dark?'Luz de día':'Luz nocturna';scene.children[0].intensity=dark?.92:1.36;scene.children[3].intensity=dark?3.9:2.2;draw()}
$('seek').oninput=()=>{playing=false;const [a,b]=ranges[mode];frame=a+($('seek').value/1000)*b;ui();draw()}
$('spin').onclick=()=>{spin=!spin;ui()}
$('blink').oninput=$('smile').oninput=$('brow').oninput=draw
$('reset').onclick=()=>{if(document.body.classList.contains('dark'))$('bg').click();spin=false;mode=3;$('blink').value=$('smile').value=$('brow').value=0;playing=false;$('curl').value=$('toes').value=0;$('tempo').value=1;$('tempo').oninput();sandals(true);view(0)}
onresize=()=>{resize();draw()}
const pts=new Map()
function distance(){let [a,b]=pts.values();return max(1,Math.hypot(a.x-b.x,a.y-b.y))}
gpuCanvas.onpointerdown=e=>{gpuCanvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,e)}
gpuCanvas.onpointerup=gpuCanvas.onpointercancel=gpuCanvas.onlostpointercapture=e=>pts.delete(e.pointerId)
gpuCanvas.onpointermove=e=>{
 const p=pts.get(e.pointerId);if(!p)return
 const d=pts.size===2?distance():0;pts.set(e.pointerId,e)
 if(d)zoom=clamp(zoom*distance()/d,.4,5)
 else{yaw-=.009*(e.x-p.x);pitch=clamp(pitch+.008*(e.y-p.y),-1.565,1.565)}
 draw()
}
gpuCanvas.ondblclick=()=>view(focus)
gpuCanvas.onwheel=e=>{zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.4,5);draw()}
function step(dir){
 if(!whole()||!ranges[mode])return
 playing=false
 const [a,b]=ranges[mode];frame=a+T.MathUtils.euclideanModulo(Math.round(frame-a)+dir,b)
 ui();draw()
}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
$('png').onclick=()=>{
 draw()
 shadow.visible=false
 for(const [,patch] of contacts)patch.visible=false
 renderer.render(scene,cam)
 gpuCanvas.toBlob(blob=>{
 if(!blob)return
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download='Esmeralda-V9.png';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 },'image/png')
 draw()
}
onkeydown=e=>{
 if(e.target.tagName!=='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.code))step(e.code==='ArrowLeft'?-1:1)
 if(e.code==='Space'&&whole()&&ranges[mode]&&e.target.tagName!=='BUTTON'){e.preventDefault();$('play').click()}}

async function loadModel(){
 const res=await fetch('./estudio9.bin')
 if(!res.ok)throw Error('HTTP '+res.status)
 const reader=res.body.getReader(),chunks=[]
 let size=0
 const total=Number(res.headers.get('content-length'))||14089390
 while(true){
   const {done,value}=await reader.read()
   if(done)break
   chunks.push(value);size+=value.byteLength
   $('wait').textContent='Cargando a Esmeralda · '+Math.min(100,Math.round(size*100/total))+' %'
 }
 $('wait').textContent='Preparando el modelo 3D…'
 const bytes=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
 const buffer=await new Response(bytes).arrayBuffer()
 const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer,'')
 scene.add(g.scene)
 g.scene.traverse(o=>{if(o.morphTargetInfluences)(o.morphTargetDictionary.Parpadeo!==undefined?lids:faces).push(o)
 if(o.isBone&&/^Pie[LR]$/.test(o.name)){
  const patch=shadow.clone();patch.material=shadow.material.clone();patch.scale.set(.165,.57,1)
  contacts.push([o,patch]);scene.add(patch)
 }
 if(o.name.startsWith("Sandalia"))shoes.push(o);if(o.isBone&&o.name.startsWith("DedoPie"))tips.push([o,o.quaternion.clone()]);if(o.isBone&&/^(Pulgar|Indice|Medio|Anular|Menique)/.test(o.name))digits.push([o,o.quaternion.clone()]);if(o.isMesh)o.frustumCulled=false})
 mix=new T.AnimationMixer(g.scene);for(const clip of g.animations){
  const action=mix.clipAction(clip).play()
  action.paused=true;actions.push(action)
 }
 ready=true;$('wait').remove();ui();draw();requestAnimationFrame(tick)

}
loadModel().catch(e=>{console.error(e);$('wait').textContent='No se pudo cargar el modelo. Actualiza el navegador y vuelve a intentarlo.'})
