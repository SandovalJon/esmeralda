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
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight)}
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
function draw(){
 if(!ready)return
 const ratio=innerWidth/innerHeight,hand=Math.abs(focus)===1,feet=focus===2,face=focus===3
 let height=hand?.245:feet?.532:face?.474:2.29
 if(!hand&&!feet&&!face&&innerWidth<550)height*=1.12; height*=max(1,(hand?1.4:feet?1.04:face?.84:mode===0?.89:.48)/ratio)/zoom
 if(innerHeight<600)height*=1.19
 if(innerWidth<580)height*=1.08
 Object.assign(cam,{left:-height*ratio/2,right:height*ratio/2,top:height/2,bottom:-height/2});cam.updateProjectionMatrix()
 if(hand)target.set(focus*.78,1.33,.013)
 else if(feet)target.set(0,.10,.09)
 else if(face)target.set(0,1.573,.056)
 else target.set(0,.867,0)
 cam.position.set(sin(yaw)*cos(pitch)*4,sin(pitch)*4,cos(yaw)*cos(pitch)*4).add(target);cam.lookAt(target)
 shadow.visible=!hand&&!feet&&!face&&pitch>0
 mix.setTime((mode===3?80.999:mode===2?frame:mode===1?17:1)/30)
 if(hand)for(let [o,b] of digits)o.quaternion.copy(b).multiply(rot.setFromAxisAngle(axis,-$('curl').value*(o.name.startsWith('Pulgar')?.0024:.0064)))
 if(feet)for(let [o,b] of tips)o.quaternion.copy(b).multiply(rot.setFromAxisAngle(axis,$('toes').value*.0039))
 for(let m of faces){m.morphTargetInfluences[0]=+$('smile').value/100;m.morphTargetInfluences[1]=+$('brow').value/100}
 renderer.render(scene,cam)
}
function ui(){
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',+b.dataset.view===focus))
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',+b.dataset.mode===mode))
 $('expr').hidden=focus!==3;$('spin').classList.toggle('active',spin);$('spin').textContent=spin?'Detener giro':'Giro automático';$('walk').hidden=mode!==2;$('hand').hidden=Math.abs(focus)!==1;$('foot').hidden=focus!==2
 $('modes').hidden=focus!==0&&focus!==4;$('play').textContent=playing?'Pausar':'Continuar'
 $('turn').textContent=focus===3?'Tres cuartos':Math.abs(focus)===1?'Voltear':focus===2?'Voltear':'Girar 180°'
 $('sand').textContent=shown?'Ocultar sandalias':'Mostrar sandalias'
}
function view(f){
 focus=f;zoom=1;yaw=f===4?PI:f===2?.37:0;pitch=f===3?.015:f===2?.57:Math.abs(f)===1?1.24:.038
 if(Math.abs(f)===1||f===2||f===3){mode=f===3?3:0;playing=false}
 ui();draw()
}
function tick(now){
 const dt=Math.min(.1,(now-last)*.001);last=now
 if(spin){yaw+=dt*.48;if(!playing)draw()}
 if(playing&&mode===2){frame=33+(frame-33+30*dt*Number($('tempo').value))%32;draw()}
 requestAnimationFrame(tick)
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(+b.dataset.view))
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;playing=mode===2;frame=33;ui();draw()})
$('play').onclick=()=>{playing=!playing;ui()}
$('tempo').oninput=()=>$('rate').textContent=(+$('tempo').value).toFixed(1).replace('.',',')+'×'
$('curl').oninput=$('toes').oninput=draw
function sandals(v){shown=v;shoes.forEach(o=>o.visible=v);ui();draw()}
$('sand').onclick=()=>sandals(!shown)
$('turn').onclick=()=>{if(focus===3)yaw=Math.abs(yaw)<.2?.69:0
 else if(Math.abs(focus)===1)pitch=pitch>0?-1.17:1.24
 else if(focus===2){pitch=pitch>0?-1.17:.57;if(pitch<0)sandals(false)}
 else yaw+=PI
 draw()}
$('bg').onclick=()=>document.body.classList.toggle('dark')
$('spin').onclick=()=>{spin=!spin;ui()}
$('smile').oninput=$('brow').oninput=draw
$('reset').onclick=()=>{spin=false;mode=3;$('smile').value=$('brow').value=0;playing=false;$('curl').value=$('toes').value=0;$('tempo').value=1;$('tempo').oninput();sandals(true);view(0)}
onresize=()=>{resize();draw()}
gpuCanvas.onpointerdown=e=>gpuCanvas.setPointerCapture(e.pointerId)
gpuCanvas.onpointermove=e=>{if(gpuCanvas.hasPointerCapture(e.pointerId)){yaw-=.009*e.movementX;pitch=clamp(pitch+.008*e.movementY,-1.565,1.565);draw()}}
gpuCanvas.onwheel=e=>{zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.4,5);draw()}
onkeydown=e=>{if(e.code==='Space'&&mode===2){e.preventDefault();$('play').click()}}

async function loadModel(){
 const res=await fetch('./esmeralda.bin')
 if(!res.ok)throw Error('HTTP '+res.status)
 const reader=res.body.getReader(),chunks=[]
 let size=0
 const total=Number(res.headers.get('content-length'))||32546076
 while(true){
   const {done,value}=await reader.read()
   if(done)break
   chunks.push(value);size+=value.byteLength
   $('wait').textContent='Cargando a Esmeralda · '+Math.min(100,Math.round(size*100/total))+' %'
 }
 $('wait').textContent='Preparando el modelo 3D…'
 const bytes=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
 const buffer=await new Response(bytes).arrayBuffer()
 const g=await new GLTFLoader().parseAsync(buffer,'')
 scene.add(g.scene)
 g.scene.traverse(o=>{if(o.morphTargetInfluences)faces.push(o);if(o.name.startsWith("Sandalia"))shoes.push(o);if(o.isBone&&o.name.startsWith("DedoPie"))tips.push([o,o.quaternion.clone()]);if(o.isBone&&/^(Pulgar|Indice|Medio|Anular|Menique)/.test(o.name))digits.push([o,o.quaternion.clone()]);if(o.isMesh)o.frustumCulled=false})
 mix=new T.AnimationMixer(g.scene);mix.clipAction(g.animations.sort((a,b)=>b.tracks.length-a.tracks.length)[0]).setLoop(T.LoopOnce,1).play()
 ready=true;$('wait').remove();ui();draw();requestAnimationFrame(tick)

}
loadModel().catch(e=>{console.error(e);$('wait').textContent='No se pudo cargar el modelo. Actualiza el navegador y vuelve a intentarlo.'})
