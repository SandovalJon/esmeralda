import {setupAccess} from './access.js?v=48'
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
const shell=$('shell'),stageBox=$('stage'),vv=window.visualViewport
stageBox.append(renderer.domElement)
let exporting=false,compact=false,W=0,H=0
function resize(){
 const width=Math.floor(min(vv?.width||innerWidth,document.documentElement.clientWidth))
 const height=Math.floor(min(vv?.height||innerHeight,innerHeight))
 Object.assign(shell.style,{width:width+'px',height:height+'px',transform:'translate3d('+(vv?.pageLeft||0)+'px,'+(vv?.pageTop||0)+'px,0)'})
 Object.assign(document.getElementById("library").style,{position:'fixed',margin:'0',top:((vv?.offsetTop||0)+height/2)+'px',left:((vv?.offsetLeft||0)+width/2)+'px',transform:'translate(-50%,-50%)',maxWidth:(width-12)+'px',maxHeight:(height-12)+'px'})
 compact=width<860||height<620||matchMedia('(pointer: coarse)').matches&&width<1150
 shell.classList.toggle('compact',compact)
 shell.classList.toggle('land',compact&&width>height&&width>=550)
 shell.classList.toggle('narrow',width<320||height<415)
}
function sizeStage(){
 const w=max(1,stageBox.clientWidth),h=max(1,stageBox.clientHeight)
 if(w===W&&h===H)return
 W=w;H=h
 renderer.setPixelRatio(min(max(1.25,devicePixelRatio*(vv?.scale||1)),compact?2.25:2))
 renderer.setSize(W,H,false)
}
resize()
const viewMenu=$('viewMenu'),motion=$('motion')
for(const b of document.querySelectorAll('[data-view]'))viewMenu.add(new Option(b.textContent,b.dataset.view))
const placeholder=new Option('Elegir pose','');placeholder.disabled=true;motion.add(placeholder);for(const b of document.querySelectorAll('[data-mode]'))motion.add(new Option(b.textContent,b.dataset.mode))
const portraits=[
 ['Frente',0],['Perfil izq.',-PI/2],['Perfil der.',PI/2],['¾ izquierdo',-.72],['¾ derecho',.72]
]
const angleSteps=[-1,1].map(dir=>{
 const b=document.createElement('button')
 b.className='angleStep'
 b.id=dir<0?'anglePrev':'angleNext'
 b.hidden=true
 b.setAttribute('aria-label',dir<0?'Ángulo anterior':'Ángulo siguiente')
 b.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>'
 b.onclick=()=>step(dir)
 stageBox.append(b)
 return b
})
const portraitMenu=$('portraitMenu')
portraitMenu.title='Ángulo del rostro · Usa ← y → fuera del menú para cambiar de ángulo'
portraits.forEach(([label],i)=>{
 portraitMenu.add(new Option(label,String(i)))
 if(i)viewMenu.add(new Option(label,'face'+i),i+1)
})
function portrait(i){
 view(3,portraits[i][1])
}
portraitMenu.onchange=()=>portrait(+portraitMenu.value)
viewMenu.onchange=()=>viewMenu.value.startsWith('face')?portrait(+viewMenu.value.slice(4)):view(+viewMenu.value)
motion.onchange=()=>{
 const selected=motion.value;if(!whole())view(0)
 document.querySelector('[data-mode="'+selected+'"]').click()
}
function recenter(){
 if(focus!==3)return view(focus)
 panX=panY=0
 zoom=1.28
 draw()
}
$('fit').onclick=recenter
const toolsPanel=$('tools')
$('more').onclick=()=>{
 const actions=$('actions')
 actions.replaceChildren()
 for(const id of ['turn','track','png','linkPose','clean','reset']){
  const source=$(id),button=document.createElement('button')
  button.disabled=source.disabled
  button.classList.toggle('active',source.classList.contains('active'))
  const label={png:'Guardar PNG',clean:'Solo modelo',linkPose:'Copiar enlace',reset:'Restablecer',track:runway?'Quitar pista':'Mostrar pista'}[id]||source.title
  button.append(source.querySelector('svg').cloneNode(true),label)
  button.onclick=()=>{toolsPanel.close();source.click()}
  actions.append(button)
 }
 toolsPanel.showModal()
 toolsPanel.scrollTop=0
}
$('closeTools').onclick=()=>toolsPanel.close()
toolsPanel.onclick=e=>{
 const r=toolsPanel.getBoundingClientRect()
 if(e.target===toolsPanel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))toolsPanel.close()
}
function shortLabels(){
 const angle=focus===3&&!spin?portraits.findIndex(([,a])=>Math.abs(a-yaw)<.006):-1
 viewMenu.value=angle>0?'face'+angle:focus
 portraitMenu.value=String(angle)
 portraitMenu.hidden=focus!==3
 for(const b of angleSteps)b.hidden=focus!==3
 $('turn').hidden=focus===3&&!compact
 motion.value=whole()?(sequence?9:mode):''
 const labels={favorites:'Favoritas',spin:spin?'Detener':'Girar',linkPose:'Enlace',bg:lights[(lighting+1)%4][0],track:'Pista',turn:focus===3?'Ángulo':whole()?'180°':'Voltear',reset:'Inicio',png:'PNG',clean:'Ocultar'}
 for(const [id,label] of Object.entries(labels)){
  const b=$(id),n=b.lastChild
  if(!n||n.nodeType!==3)continue
  if(id==='turn'||!b.dataset.long||n.nodeValue!==b.dataset.short)b.dataset.long=n.nodeValue
  b.dataset.short=label
  b.title=b.ariaLabel=b.dataset.long
  n.nodeValue=compact?label:b.dataset.long
 }
 const name=playing?'Pausar':'Reproducir'
 $('play').ariaLabel=name
 $('play').textContent=compact?(playing?'Ⅱ':'▶'):name
 $('dock').hidden=compact&&whole()&&!ranges[mode]
}


scene.fog=new T.FogExp2(0xfdebd7,.043)
scene.add(new T.HemisphereLight(0xfffaff,0xffe4dd,1.36))
function light(x,y,z,col,intensity){let l=new T.DirectionalLight(col,intensity);l.position.set(x,y,z);scene.add(l)}
light(4,6,4,0xffefda,1.78);light(-4,1,3,0xffecd8,.43);light(-3,3,-4,0xb5eeff,2.2)

scene.fog=null

let headBone,sequence=false,index=0
const reel=[[4,1],[2,3],[6,4],[7,1],[8,1],[10,2],[11,1],[12,1],[13,1],[14,1],[5,1],[1,1]]
let spin=false,faces=[],mode=3,focus=0,yaw=.04,pitch=.035,zoom=1,playing=false,frame=33,last=0,mix,tips=[],digits=[],shoes=[],shown=true,ready=false
const target=new T.Vector3(),rot=new T.Quaternion(),axis=new T.Vector3(1,0,0)
const disk=document.createElement('canvas');disk.width=disk.height=256;let c=disk.getContext('2d'),grad=c.createRadialGradient(128,128,0,128,128,128)
grad.addColorStop(0,'#142224bb');grad.addColorStop(.4,'#14222455');grad.addColorStop(1,'#14222400');c.fillStyle=grad;c.fillRect(0,0,256,256)
let shadow=new T.Mesh(new T.PlaneGeometry(1.24,.74),new T.MeshBasicMaterial({map:new T.CanvasTexture(disk),transparent:true,opacity:.42,depthWrite:false}))
shadow.rotation.x=-PI/2;shadow.position.set(0,-.002,.06);scene.add(shadow)
const ranges={1:[97,120],2:[33,32],4:[229,60],5:[301,96],6:[409,24],7:[445,72],8:[529,78],10:[619,96],11:[727,138],12:[877,108],13:[997,90],14:[1099,156]}
const whole=()=>focus===0||focus>=4
const actions=[],lids=[],contacts=[]
// Reference marks move opposite to the stride, using the same animation clock.
const track=new T.Mesh(new T.PlaneGeometry(3.8,6),new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{offset:{value:0},ink:{value:new T.Color(0x287263)}},
 vertexShader:`varying vec2 ground;
 void main(){ground=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 ground;uniform float offset;uniform vec3 ink;
 void main(){
 vec2 p=ground; vec2 v=vec2(p.x,p.y-offset);
 vec2 q=abs(fract(v*4.+.5)-.5)/max(fwidth(v*4.),vec2(.0001));
 float line=1.-smoothstep(.0,1.1,min(q.x,q.y));
 float edge=1.-smoothstep(.002,.006,abs(abs(p.x)-.50));
 float dash=(1.-smoothstep(.021,.025,abs(abs(p.x)-.46)))*(1.-smoothstep(.006,.014,abs(fract(v.y*2.+.5)-.5)));
 float fog=1.-smoothstep(.27,1.,length(p/vec2(1.8,2.75)));
 gl_FragColor=vec4(ink,(.20*line+.34*edge+.68*dash)*fog);
 #include <colorspace_fragment>
 }`
}))
track.rotation.x=-PI/2;track.position.y=-.004;track.visible=false;scene.add(track)
let panX=0,panY=0,frameCenter=0,frameRoom=1
let cycleIndex=0,runway=false,blend=null,travel=0
const bones=[],restores=[],reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
function beginBlend(){
 blend=ready&&whole()&&!reduceMotion.matches?{start:performance.now(),mode,from:bones.map(o=>[o.position.clone(),o.quaternion.clone()])}:null
}
function restore(){
 for(const [o,p,q] of restores){o.position.copy(p);o.quaternion.copy(q)}
 restores.length=0
}
function blendPose(){
 if(!blend)return
 const f=smooth(performance.now()-blend.start,0,270)
 if(f>=1){blend=null;return}
 for(let i=0;i<bones.length;i++){
  const o=bones[i],[p,q]=blend.from[i]
  restores.push([o,o.position.clone(),o.quaternion.clone()])
  o.position.lerp(p,1-f);o.quaternion.slerp(q,1-f)
 }
}
$('track').onclick=()=>{
 runway=!runway
 $('track').classList.toggle('active',runway)
 $('track').setAttribute('aria-pressed',String(runway))
 if(whole()&&focus!==7)pitch=runway?.205:.038
 draw()
}
function stage(){
 $('track').disabled=!whole()||focus===6;track.visible=runway&&focus!==6&&whole()&&pitch>.015
 track.material.uniforms.offset.value=travel
 track.material.uniforms.ink.value.set(document.body.classList.contains('dark')?0x9bdacd:0x287263)
}


function samplePose(f){
 restore()
 stage()
 // Sample independently of previous playback, even after the last frame.
 const time=(Number.isFinite(f)?f:81)/30
 for(const action of actions){
  action.enabled=true
  action.paused=true
  action.time=clamp(time,0,action.getClip().duration)
 }
 mix.update(0);blendPose()
}
const fpsLabels=document.querySelectorAll('.fps')
let fpsStart=null,frameCount=0,rendered=false
function resetFPS(){
 fpsStart=null;frameCount=0;rendered=false
}
function sampleFPS(now){
 // Count at most one rendered frame per refresh, including input-driven draws.
 if(fpsStart===null)fpsStart=now
 else if(rendered)frameCount++
 rendered=false
 const elapsed=now-fpsStart
 if(elapsed<500)return
 const label=Math.round(frameCount*1000/elapsed)+' FPS'
 for(const node of fpsLabels)if(node.textContent!==label)node.textContent=label
 frameCount=0;fpsStart=now
}
let pendingDraw=false
function requestDraw(){pendingDraw=true}
function draw(){
 pendingDraw=false
 if(!ready)return
 sizeStage();const ratio=W/H,hand=Math.abs(focus)===1,feet=focus===2,face=focus===3
 const openStage=compact||shell.classList.contains('clean')||exporting
 const top=openStage?3:16
 const base=openStage?H-3:$('dock').getBoundingClientRect().top-shell.getBoundingClientRect().top-12
 const usable=max(1,base-top)
 const room=openStage?W:max(1,W-2*($('views').offsetLeft+$('views').offsetWidth+10))
 const span=m=>m===14?2.08:m===13?1.32:m===12?1.14:m===11?1.96:m===10?1.72:m===8?1.2:m===0?1.94:m===7?1.7:m===6?1.34:m===4?1.12:m===5?1.16:.91
 const weight=blend?smooth(performance.now()-blend.start,0,270):1
 const width=hand?.29:feet?.41:face?.395:focus===6?.92:T.MathUtils.lerp(span(blend?.mode??mode),span(mode),weight)
 const jump=whole()?T.MathUtils.lerp([7,11].includes(blend?.mode)?1:0,[7,11].includes(mode)?1:0,weight):0
 let height=max((hand?.254:feet?.455:face?.48:focus===6?.84:1.87+.39*jump)*H/usable,width*H/room)/zoom
 // Keep a square envelope for the overhead orbit, including outstretched arms.
 if(focus===7){
  const bounds=m=>m===14?2.08:m===3?.92:m===1?.94:m===0||m===11?1.99:m===4||m===8||m===13?1.6:m===7?2.09:m===10?1.82:m===6?1.41:1.27
  const box=T.MathUtils.lerp(bounds(blend?.mode??mode),bounds(mode),weight)
  const overhead=smooth(pitch,.72,1.39)
  const extent=max(box,1.87+.39*jump)
  height=max(T.MathUtils.lerp(extent,box,overhead)*H/usable,box*H/room)/zoom
 }
 // Zoom changes the lens, never the character or the orbit radius.
 const body=whole()&&focus!==6
 const distance=body?4.15:focus===6?2.8:feet?1.7:1.45
 const half=body?.87+.18*jump:0
 const depth=half*sin(pitch)/distance
 const center=half*cos(pitch)*depth/(1-depth*depth)-(body?.045:0)*cos(pitch)
 height*=body?1.075:1.065
 cam.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*distance)))
 // Center the projected body between the controls, including at oblique angles.
 const shift=(top+base-H)/2+H*center/height
 frameCenter=(top+base)/2;frameRoom=usable
 cam.setViewOffset(W,H,-panX*W,-shift-panY*usable,W,H)
 samplePose(face?81:hand||feet?1:mode===3?81:mode===0?1:frame)
 if(hand)target.set(focus*.78,1.33,.013)
 else if(feet)target.set(0,.10,.09)
 else if(face)target.set(0,1.573,.056-.025*sin(yaw)**2)
 else if(focus===6&&headBone){
  headBone.getWorldPosition(target)
  target.y-=.078;target.z+=.034
  const offset=m=>m===13?.14:m===8||m===4?.115:0
  target.x+=T.MathUtils.lerp(offset(blend?.mode??mode),offset(mode),weight)
 }
 else target.set(0,.867+.18*jump,0)
 cam.position.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(distance).add(target);cam.lookAt(target)
 shadow.visible=whole()&&focus!==6&&pitch>0
 let lid=0
 if(face)lid=Number($('blink').value)/100
 else if(whole()&&ranges[mode]){
  const beats=mode===14?[[1131,1134,1138],[1211,1214,1219]]:mode===13?[[1008,1011,1015]]:mode===12?[[888,891,895],[941,944,948]]:mode===11?[[775,781,811,804]]:mode===10?[[648,651,655]]:mode===7?[[482,485,489]]:mode===1?[[138,141,146],[208,211,215]]:mode===4?[[237,240,244]]:mode===5?[[326,332,365,357]]:mode===2&&cycleIndex%3===0?[[41,44,48]]:mode===6&&cycleIndex%4===2?[[416,419,422]]:[]
  for(const [a,b,c,d=b] of beats)lid=max(lid,smooth(frame,a,b)*(1-smooth(frame,d,c)))
 }
 const wink=face?Number($('wink').value)/100:whole()&&mode===8?smooth(frame,555,559)*(1-smooth(frame,567,572)):0
 for(const m of lids){
  m.morphTargetInfluences[0]=lid
  if(m.morphTargetInfluences.length>1)m.morphTargetInfluences[1]=wink*(1-lid)
 }
 for(const [foot,patch] of contacts){
  patch.visible=shadow.visible
  if(!patch.visible)continue
  foot.getWorldPosition(patch.position)
  patch.material.opacity=clamp(.68-(patch.position.y-.105)*5,0,.7)
  patch.position.y=.001;patch.position.z+=.0513
 }
 if(whole()&&ranges[mode])$('counter').textContent=Math.round(frame-ranges[mode][0])+' / '+ranges[mode][1]
 if(whole()&&ranges[mode])$('seek').value=1000*(frame-ranges[mode][0])/ranges[mode][1]
 if(hand)for(let [o,b] of digits){
  restores.push([o,o.position.clone(),o.quaternion.clone()])
  const thumb=o.name.startsWith('Pulgar'),side=o.name.endsWith('L')?1:-1
  const scale=thumb?.35:o.name.includes('2')?1.21:.93
  o.quaternion.copy(b).multiply(rot.setFromAxisAngle(axis,-$('curl').value*.009*scale))
  if(/1[LR]$/.test(o.name)){
   const a=['Indice','Medio','Anular','Menique','Pulgar'].findIndex(n=>o.name.startsWith(n))
   o.rotateZ(side*[.18,.055,-.058,-.215,.21][a]*$('spread').value/100)
  }
 }
 if(feet)for(let [o,b] of tips){
 restores.push([o,o.position.clone(),o.quaternion.clone()])
 // Use the same lateral axis for every toe, independent of each bone's roll.
 const hinge=axis.clone().applyQuaternion(o.parent.getWorldQuaternion(new T.Quaternion()).invert())
 o.quaternion.copy(b).premultiply(rot.setFromAxisAngle(hinge,-$('toes').value*.0032))
 }
 const smirk=max(+$('smirk').value/100,whole()&&mode===12?smooth(frame,887,913)*(1-smooth(frame,944,985)):0)
 for(let m of faces){m.morphTargetInfluences[0]=max(+$('smile').value/100,whole()&&mode===14?.34*sin(PI*(frame-1099)/156):whole()&&mode===13?.64*sin(PI*(frame-997)/90):whole()&&mode===11?.42*sin(PI*(frame-727)/138):whole()&&mode===10?.56+.12*sin(tau*(frame-619)/96):whole()&&mode===8?.86*sin(PI*(frame-529)/78):whole()&&mode===7?.56*sin(PI*(frame-445)/72):whole()&&mode===4?.54*sin(PI*(frame-229)/60):0);m.morphTargetInfluences[1]=+$('brow').value/100
  // Leave room for the raised corner when combining both smiles.
  m.morphTargetInfluences[0]*=1-.56*smirk
  m.morphTargetInfluences[1]*=1-.48*smirk
  m.morphTargetInfluences[2]=smirk
 }
 renderer.render(scene,cam)
 if(!exporting)rendered=true
}
function withIcons(){
 const paths=[
 'M12 3a2 2 0 1 1-.01 4A2 2 0 0 1 12 3M4 9l8 1 8-1M12 10v4m-4 7 4-7 4 7',
 'M4 9V5l4-1M16 4l4 1v4M4 15v4l4 1m8 0 4-1v-4M9 10h.1m6 0h.1M9 15q3 3 6 0',
 'M5 9a8 8 0 1 1 1 8M5 4v5h5M12 9v7',
 'M7 20l-4-8q0-3 3 0l1 2V6q1-3 3 0v5-8q2-2 3 0v8-6q2-2 3 0v7-4q2-2 3 0v7l-2 5Z',
 'M17 20l4-8q0-3-3 0l-1 2V6q-1-3-3 0v5-8q-2-2-3 0v8-6q-2-2-3 0v7-4q-2-2-3 0v7l2 5Z',
 'M5 12C2 7 6 1 9 4s0 6 0 8ZM5 15h4q0 6-4 2ZM15 16c-1-3-4-7 0-9s6 5 4 9ZM15 19h4q-1 5-4 2Z',
 'M8 6C-1 8 1 17 12 17s14-9 4-11M9 14l3 3-3 3M12 3v9',
 'M20 14A8.6 8.6 0 0 1 10 4 8.7 8.7 0 1 0 20 14Z',
 'M3 17 7 6h10l4 11H3M5 12h14M12 6v11',
 'M5 8H2l4-4m-4 4 4 4M2 8h13q7 0 7 5t-7 5H8',
 'M4 10a8 8 0 1 1 1 6M4 4v6h6',
 'M3 7h5l2-3h4l2 3h5v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0']
 paths.push("M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6")
 paths.push("M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2")
 paths.splice(6,0,'M4 20c4-3 3-5 3-7A7 7 0 1 1 19 9l2 4h-3v4h-5v3','M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14H4ZM8 19v-2a4 4 0 0 1 8 0v2M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0')
 paths.push('M12 2l3.1 6.4 7.1 1-5.1 5 1.2 7.1L12 18l-6.3 3.5 1.2-7.1-5.1-5 7.1-1Z')
 paths.splice(8,0,'M12 2v9m-4-4 4 4 4-4M3 16q9-8 18 0-9 9-18 0M14 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0')
 document.querySelectorAll('nav button,#light button:not(#fit):not(#more)').forEach((b,i)=>{
 if(!b.querySelector('svg'))b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>')
 })
}
const faceKeys=['smile','blink','wink','brow','smirk']
const looks=[[0,0,0,0,0],[86,0,0,32,0],[76,0,100,28,0],[18,0,0,20,92],[32,100,0,0,0]]
const lookButtons=[...$('looks').children]
function markLook(){
 lookButtons.forEach((b,i)=>{
  const match=faceKeys.every((k,j)=>+$(k).value===looks[i][j])
  b.classList.toggle('active',match)
  b.setAttribute('aria-pressed',String(match))
 })
}
lookButtons.forEach((b,i)=>b.onclick=()=>{
 faceKeys.forEach((k,j)=>$(k).value=looks[i][j])
 markLook();draw()
})
function ui(){
 $('looks').hidden=focus!==3
 if(focus===3)markLook()
 $('tip').hidden=!whole()
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',+b.dataset.view===focus))
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',+b.dataset.mode===(sequence?9:mode)))
 $('expr').hidden=focus!==3;$('spin').classList.toggle('active',spin);$('spin').textContent=spin?'Detener giro':'Giro automático';$('walk').hidden=!whole()||!ranges[mode];$('hand').hidden=Math.abs(focus)!==1;$('foot').hidden=focus!==2
 $('modes').hidden=!whole();$('play').textContent=playing?'Pausar':'Reproducir'
 $('turn').textContent=focus===3?'Cambiar ángulo':Math.abs(focus)===1?'Voltear':focus===2?'Voltear':'Girar 180°'
 $('sand').textContent=shown?'Ocultar sandalias':'Mostrar sandalias';withIcons();shortLabels()
}
function view(f,faceYaw=0){
 $('walk').classList.remove('adjusting')
 $('speed').setAttribute('aria-expanded','false')
 restoreShoes()
 if(f!==3||focus!==3){
  panX=panY=0
  zoom=f===3?1.28:1
 }
 blend=null;focus=f
 yaw=f===3?faceYaw:f===4?PI:f===5?PI/2:f===2?.37:0
 pitch=f===3?0:f===7?1.39:f===2?.57:Math.abs(f)===1?1.24:runway?.205:.038
 spin=false
 ui();draw()
}
document.addEventListener('visibilitychange',()=>{last=0;resetFPS();if(!document.hidden)draw()})
function startMode(next){
 beginBlend();cycleIndex=0;mode=next
 playing=!!ranges[mode];frame=ranges[mode]?.[0]||1
 ui();draw()
}
function tick(now){
 if(document.hidden||$('tools').open||library.open||$("appPanel").open||$('accessPanel').open){last=0;resetFPS();requestAnimationFrame(tick);return}
 sampleFPS(now)
 const dt=last?clamp((now-last)*.001,0,.1):0;last=now
 if(spin)yaw=(yaw+dt*.48)%tau
 if(playing&&whole()){
 const [from,length]=ranges[mode]
 if(mode===2||mode===6)travel=(travel-dt*Number($('tempo').value)*(mode===2?1.01625:1.98))%2
 if(frame-from+30*dt*Number($('tempo').value)>=length){
  cycleIndex++
  if(sequence&&cycleIndex>=reel[index][1]){
   index=(index+1)%reel.length
   startMode(reel[index][0])
   requestAnimationFrame(tick);return
  }
 }
 frame=from+T.MathUtils.euclideanModulo(frame-from+30*dt*Number($('tempo').value),length)
 }
 if(!document.hidden&&(pendingDraw||spin||blend||playing&&whole()))draw()
 requestAnimationFrame(tick)
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(+b.dataset.view))
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{b.blur();panX=panY=0;zoom=1;sequence=+b.dataset.mode===9;index=0;startMode(sequence?reel[0][0]:+b.dataset.mode)})
$('play').onclick=()=>{blend=null;playing=!playing;ui();draw()}
$('speed').onclick=()=>{
 const open=$('walk').classList.toggle('adjusting')
 $('speed').setAttribute('aria-expanded',String(open))
}
$('tempo').oninput=()=>$('speed').textContent=$('rate').textContent=(+$('tempo').value).toFixed(1).replace('.',',')+'×'
$('spread').oninput=$('curl').oninput=$('toes').oninput=draw
let hiddenForSole=false
function restoreShoes(){
 if(!hiddenForSole)return
 hiddenForSole=false;shown=true;shoes.forEach(o=>o.visible=!document.body.classList.contains('privateMode'))
}
function sandals(v){hiddenForSole=false;shown=v;shoes.forEach(o=>o.visible=v&&!document.body.classList.contains('privateMode'));ui();draw()}
$('sand').onclick=()=>sandals(!shown)
$('turn').onclick=()=>{if(focus===3)return step(1)
 else if(Math.abs(focus)===1)pitch=pitch>0?-1.17:1.24
 else if(focus===2){pitch=pitch>0?-1.17:.57;if(pitch<0&&shown){sandals(false);hiddenForSole=true}else if(pitch>0){restoreShoes();ui()}}
 else yaw+=PI
 draw()}
const lights=[
 ['Día',false,0xffefda,0xb5eeff,1.36,1.78,2.2],
 ['Noche',true,0xe4eeff,0x91e6ff,.92,1.65,3.9],
 ['Ocaso',false,0xffc386,0xff9455,1.17,2.1,3.6],
 ['Neón',true,0xd5ccff,0xff65bd,.95,1.89,4.7]
]
let lighting=0
function relight(id){
 lighting=id
 const [,dark,key,rim,sky,power,edge]=lights[id]
 document.body.classList.toggle('dark',dark)
 document.body.dataset.light=id
 const [ambient,main,fill,back]=scene.children
 ambient.intensity=sky
 main.color.set(key);main.intensity=power
 fill.color.set(id===3?0x55f9ff:0xffecd8);fill.intensity=id===3?1.17:.43
 back.color.set(rim);back.intensity=edge
 $('bg').textContent='Luz · '+lights[(id+1)%4][0]
 withIcons();shortLabels();draw()
}
$('bg').onclick=()=>relight((lighting+1)%4)
const sliders=['blink','wink','smile','brow','spread','curl','toes','tempo','smirk']
function snapshot(){
 const values=[focus,mode,frame,yaw%tau,pitch,zoom,lighting,+shown,+runway,cycleIndex%12,travel,...sliders.map(k=>+$(k).value),panX,panY,sister]
 return '#pose='+values.map(x=>+x.toFixed(4)).join(',')
}
function openPose(hash=location.hash){
 if(hash==='#desi'||hash==='#dise'){chooseSister(hash==='#desi'?1:0);return}
 if(!hash.startsWith('#pose='))return
 const data=hash.slice(6).split(',').map(Number)
 const [f,m,t,y,p,z,l,s,r,cycle,road,...controls]=data
 const character=controls.length===sliders.length+3?controls.pop():0
 if(controls.length===8)controls.push(0) // Links made in V14 and V15
 const offset=controls.length===sliders.length+2?controls.splice(-2):[0,0]
 if(controls.length!==sliders.length||!data.every(Number.isFinite)||
 ![-1,0,1,2,3,4,5,6,7].includes(f)||![0,1,2,3,4,5,6,7,8,10,11,12,13,14].includes(m)||
 ![0,1,2,3].includes(l))return
 chooseSister(character)
 sequence=playing=spin=false;cycleIndex=Math.floor(cycle)%12;travel=road%2;blend=null
 focus=f;mode=m;pitch=clamp(p,-1.565,1.565);yaw=y%tau;zoom=clamp(z,.4,5)
 panX=clamp(offset[0],-panLimit(),panLimit());panY=clamp(offset[1],-panLimit(),panLimit())
 const [start,len]=ranges[m]||[1,0]
 frame=clamp(t,start,start+len)
 sliders.forEach((k,i)=>$(k).value=controls[i]);$('tempo').oninput()
 runway=!!r;$('track').classList.toggle('active',runway);$('track').setAttribute('aria-pressed',String(runway))
 sandals(!!s);relight(l)
}
const library=$('library'),storageKey='esmeralda.favoritas.v1'
let favorites=[],undoEntry=null
function readFavorites(){
 try{
  const data=JSON.parse(localStorage.getItem(storageKey)||'[]')
  if(Array.isArray(data))favorites=data.filter(x=>x&&typeof x.name==='string'&&typeof x.pose==='string'&&x.pose.startsWith('#pose='))
 }catch{$('storageHint').textContent='El almacenamiento local no está disponible. Copia el enlace para conservar la pose.'}
}
function saveFavorites(){
 try{localStorage.setItem(storageKey,JSON.stringify(favorites))}
 catch{$('storageHint').textContent='Solo se guardó en esta pestaña. Copia el enlace antes de cerrarla.'}
 renderFavorites()
}
let favFilter=0
const favSearch=$('favSearch')
const searchText=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/¾/g,'3/4')
favSearch.oninput=()=>{
 renderFavorites()
 $('savedList').scrollTop=0
}
const filters=[...$('favFilters').children]
filters.forEach((button,i)=>button.onclick=()=>{
 favFilter=i
 renderFavorites()
 $('savedList').scrollTop=0
})
function renderFavorites(){
 const list=$('savedList')
 list.replaceChildren()
 const counts=[0,0,0]
 const words=searchText(favSearch.value).split(/\s+/).filter(Boolean)
 for(const item of favorites){
  const fields=item.pose.split(',')
  const id=fields.length===14+sliders.length&&fields.at(-1)==='1'?1:0
  const text=searchText(item.name+' '+sisterNames[id])
  if(!words.every(word=>text.includes(word)))continue
  counts[0]++
  counts[id+1]++
  if(favFilter&&favFilter!==id+1)continue
  const row=document.createElement('div'),load=document.createElement('button'),del=document.createElement('button')
  const who=sisterNames[id]
  load.textContent=item.name.startsWith(who+' · ')?item.name:item.name+' · '+who
  load.title='Abrir '+item.name
  load.onclick=()=>{library.close();openPose(item.pose)}
  del.textContent='Quitar'
  del.setAttribute('aria-label','Quitar '+item.name)
  del.onclick=()=>{
   undoEntry={item,index:favorites.indexOf(item)}
   favorites.splice(undoEntry.index,1)
   saveFavorites();$('favStatus').textContent='Pose retirada.'
  }
  row.append(load,del);list.append(row)
 }
 filters.forEach((button,i)=>{
  button.textContent=(i?sisterNames[i-1]:'Todas')+' ('+counts[i]+')'
  button.classList.toggle('active',i===favFilter)
  button.setAttribute('aria-pressed',String(i===favFilter))
 })
 if(!list.childElementCount)list.textContent=words.length?'Sin coincidencias. Prueba otro nombre o filtro.':favFilter?'Sin favoritas de '+sisterNames[favFilter-1]+'.':'Aún no tienes favoritas.'
 $('undoFav').hidden=!undoEntry
}
$('undoFav').onclick=()=>{
 if(!undoEntry)return
 favorites.splice(undoEntry.index,0,undoEntry.item);undoEntry=null;saveFavorites()
 $('favStatus').textContent='Pose recuperada.'
}
function captureTitle(){
 const parts=[sisterNames[sister]]
 if(focus===3){
  const angle=portraits.findIndex(([,a])=>Math.cos(a-yaw)>.99998&&Math.abs(pitch)<.03)
  parts.push(angle<0?'Rostro libre':portraits[angle][0])
  parts.push(lookButtons.find(b=>b.classList.contains('active'))?.textContent||'Personalizada')
 }else{
  parts.push(viewMenu.selectedOptions[0]?.text||'Vista')
  if(whole()){
   parts.push(document.querySelector('[data-mode="'+mode+'"]').textContent)
   if(ranges[mode])parts.push(Math.round(frame-ranges[mode][0]))
  }
 }
 return parts.join(' · ')
}
$('favorites').onclick=()=>{
 if(!ready)return
 blend=null;draw();readFavorites();renderFavorites()
 $('favName').placeholder=captureTitle()
 $('favName').value='';$('favStatus').textContent=''
 library.showModal()
}
$('closeFav').onclick=()=>library.close()
library.onclose=()=>{favSearch.value='';last=0}
$('saveForm').onsubmit=e=>{
 e.preventDefault()
 const name=$('favName').value.trim()||$('favName').placeholder
 const pose=snapshot()
 if(favorites.some(x=>x.pose===pose&&x.name===name)){
  $('favStatus').textContent='Ya está en tus favoritas.';return
 }
 favSearch.value=''
 if(favFilter)favFilter=sister+1
 favorites.unshift({name,pose});saveFavorites();$('savedList').scrollTop=0
 $('favStatus').textContent='Pose guardada.'
}
window.addEventListener('storage',e=>{
 if(e.key===storageKey&&library.open){readFavorites();renderFavorites()}
})

let messageTimer
$('linkPose').onclick=async()=>{
 if(!ready)return
 const url=new URL(location.protocol==='file:'?'https://sandovaljon.github.io/esmeralda/?v=48':location.href)
 url.hash=snapshot()
 try{
  await navigator.clipboard.writeText(url.href)
  $('notice').hidden=false
  clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('notice').hidden=true,2300)
 }catch{window.prompt('Copia el enlace de esta pose',url.href)}
}
window.addEventListener('hashchange',()=>{if(ready)openPose()})

$('seek').oninput=()=>{blend=null;playing=false;const [a,b]=ranges[mode];frame=a+($('seek').value/1000)*b;ui();draw()}
$('spin').onclick=()=>{spin=!spin;ui()}
$('smirk').oninput=$('wink').oninput=$('blink').oninput=$('smile').oninput=$('brow').oninput=()=>{markLook();requestDraw()}
$('reset').onclick=()=>{relight(0);blend=null;runway=false;$('track').classList.remove('active');$('track').setAttribute('aria-pressed','false');travel=0;spin=false;mode=3;sequence=false;$('smirk').value=$('wink').value=0;$('spread').value=0;$('blink').value=$('smile').value=$('brow').value=0;playing=false;$('curl').value=$('toes').value=0;$('tempo').value=1;$('tempo').oninput();sandals(true);view(0)}
function reframe(){
 resize()
 if(ready){ui();draw()}
}
onresize=reframe
vv?.addEventListener('resize',reframe)
vv?.addEventListener('scroll',reframe)
new ResizeObserver(()=>draw()).observe(stageBox)
window.addEventListener('pageshow',reframe)

const pts=new Map()
function pair(){
 const [a,b]=pts.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
function panLimit(){return .34+.51*max(0,zoom-1)}
function adjustFrame(from,to,ratio){
 const rect=gpuCanvas.getBoundingClientRect()
 const x=rect.left+W/2,y=rect.top+frameCenter
 const scale=clamp(zoom*ratio,.4,5)/zoom
 zoom*=scale
 const bound=panLimit()
 panX=clamp(panX*scale+((to.x-x)-(from.x-x)*scale)/W,-bound,bound)
 panY=clamp(panY*scale+((to.y-y)-(from.y-y)*scale)/frameRoom,-bound,bound)
}
gpuCanvas.oncontextmenu=e=>e.preventDefault()
let tap=null
gpuCanvas.onpointerdown=e=>{
 tap=pts.size===0&&shell.classList.contains('clean')?e:null
 if(pts.size>=2)return
 gpuCanvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,e)
}
gpuCanvas.onpointerup=e=>{
 if(focus===3)shortLabels()
 pts.delete(e.pointerId)
 if(tap?.pointerId===e.pointerId&&e.timeStamp-tap.timeStamp<380&&Math.hypot(e.x-tap.x,e.y-tap.y)<7&&whole()&&ranges[mode])$('play').click()
 tap=null
}
gpuCanvas.onpointercancel=gpuCanvas.onlostpointercapture=e=>pts.delete(e.pointerId)
window.addEventListener('blur',()=>pts.clear())
gpuCanvas.onpointermove=e=>{
 const p=pts.get(e.pointerId);if(!p)return
 if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)>=7)tap=null
 const prev=pts.size===2?pair():null
 pts.set(e.pointerId,e)
 if(prev){
  const now=pair()
  adjustFrame(prev,now,now.d/prev.d)
 }else if(e.shiftKey||(e.buttons&2))adjustFrame(p,e,1)
 else{yaw-=.009*(e.x-p.x);pitch=clamp(pitch+.008*(e.y-p.y),-1.565,1.565)}
 requestDraw()
}
gpuCanvas.ondblclick=recenter
gpuCanvas.onwheel=e=>{
 e.preventDefault()
 adjustFrame(e,e,Math.exp(-e.deltaY*(e.deltaMode===1?.035:.001)))
 requestDraw()
}


function step(dir){
 if(focus===3){
  const order=[1,3,0,4,2]
  const nearest=order.reduce((a,b)=>Math.cos(yaw-portraits[b][1])>Math.cos(yaw-portraits[a][1])?b:a)
  return portrait(order[(order.indexOf(nearest)+dir+order.length)%order.length])
 }
 if(!whole()||!ranges[mode])return
 blend=null;playing=false
 const [a,b]=ranges[mode];frame=a+T.MathUtils.euclideanModulo(Math.round(frame-a)+dir,b)
 ui();draw()
}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
function cleanView(active){
 shell.classList.toggle('clean',active)
 ;(active?$('backUI'):compact?$('more'):$('clean')).focus({preventScroll:true})
 draw()
}
$('clean').onclick=()=>cleanView(true)
$('backUI').onclick=()=>cleanView(false)
$('png').onclick=()=>{
 if(!ready)return
 const ratio=renderer.getPixelRatio()
 try{
 exporting=true
 renderer.setPixelRatio(min(2560,ctx.getParameter(ctx.MAX_RENDERBUFFER_SIZE))/max(W,H))
 draw()
 shadow.visible=false;track.visible=false
 for(const [,patch] of contacts)patch.visible=false
 renderer.render(scene,cam)
 const fileName=captureTitle().replace('¾','3-4').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/-$/,'')+'-V48.png'
 gpuCanvas.toBlob(blob=>{
 if(!blob)return
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=fileName;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 },'image/png')
 }finally{
 exporting=false
 renderer.setPixelRatio(ratio)
 draw()
 }
}
onkeydown=e=>{
 if($('tools').open||library.open||$("appPanel").open||$('accessPanel').open||e.target.matches("select,input,textarea")||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.code==='Escape'&&shell.classList.contains('clean'))cleanView(false)
 if(e.target.tagName!=='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.code))step(e.code==='ArrowLeft'?-1:1)
 if(e.code==='Space'&&whole()&&ranges[mode]&&(e.target.tagName!=='BUTTON'||e.target===$('backUI'))){e.preventDefault();$('play').click()}}

const sisterNames=['Dise','Desi']
let sister=0,models=[]
const sisterButtons=document.querySelectorAll('[data-sister]')
function chooseSister(value){
 sister=value===1?1:0
 models.forEach((model,i)=>model.visible=i===sister)
 for(const b of sisterButtons)b.setAttribute('aria-pressed',String(+b.dataset.sister===sister))
 document.body.classList.toggle('desi',sister===1)
 document.title=sisterNames[sister]+' · Dise y Desi · V48'
 try{localStorage.setItem('esmeralda.sister',String(sister))}catch{}
 if(ready)requestDraw()
}
for(const b of sisterButtons)b.onclick=()=>{
 chooseSister(+b.dataset.sister)
 if(location.hash)history.replaceState(null,'',location.pathname+location.search)
}

// Separate mesh instances, sharing immutable geometry, textures and the animated skeleton.
function makeDesi(original){
 const copy=original.clone(true),source=[],materials=new Map()
 original.traverse(o=>source.push(o))
 let index=0
 copy.traverse(o=>{
  const base=source[index++]
  if(!o.isMesh)return
  if(base.isSkinnedMesh)o.skeleton=base.skeleton
  if(base.morphTargetInfluences)o.morphTargetInfluences=base.morphTargetInfluences
  if(!materials.has(base.material))materials.set(base.material,desiMaterial(base.material))
  o.material=materials.get(base.material)
  if(o.name.startsWith('Sandalia'))shoes.push(o)
 })
 return copy
}
function desiMaterial(base){
 const m=base.clone(),name=base.name
 const palette={
  'Bosque 0':0x832d54,'Bosque 1':0xd06a9a,'Bosque 2':0xf398bd,'Bosque 3':0xac4578,'Bosque 4':0xffadd2,'Bosque 5':0xc46190,
  'Seda de pino':0xffb7ce,'Verde helecho':0xffafc8,'Verde reflejo':0xff9bc5,'Malaquita oscura':0xe880ae,
  'Musgo 0':0xcdbfe0,'Musgo 1':0xe6daf7,'Musgo 2':0xbbaaca,'Musgo 3':0xdac8ed,'Musgo 4':0xf4e4ff,'Musgo 5':0xa592bd,
  'Hilo de oliva':0xebe1ff,'Hilo de lino':0xf1e7ff,'Pespunte oscuro':0x89769f,'Seda de trigo':0xf9ecff,
  'Cazadora':0xd6c6ea,'Cuero':0xefece7,'Cuero posterior':0xf9f5f2,'Suela':0xbcb5bb,'Costura':0xd6ced0,
  'Canto de cuero':0xddd7d9,'Pespunte gris':0xffffff,'Costura gris cálido':0xfbf7f0,'Hilo de grafito':0xfaf4f0,
  'Malva':0x466da7,'Vino':0x244575,'Ribete':0x34598d,'Hilo burdeos':0x618ac0,
  'Jade':0xe73288,'Esmalte ciruela':0xf07e59,'Laca berenjena':0xf58061,'Cejas':0x993b6b,'Comisura':0x49520d,'Kohl':0x223014
 }
 if(name in palette)m.color.setHex(palette[name])
 if(/Cuero|Suela|Vestuario/.test(name)){m.roughness=.65;m.metalness=.02}
 // Re-map only the painted pigment, retaining skin, pupils and local shading.
 let tint=''
 if(name==='Vestuario')tint='diffuseColor.rgb=vec3(.99,.985,1.)*clamp(.605+1.36*sqrt(lum),.58,1.04);'
 if(name==='Ciruela')tint='diffuseColor.rgb=vec3(.47,.655,.052)*clamp(2.7*sqrt(lum),.13,1.1);'
 if(name.endsWith('mbar'))tint='diffuseColor.rgb=mix(c,vec3(.012,.61,1.)*min(1.4,1.95*lum),smoothstep(.012,.05,c.r-c.b)*(1.-smoothstep(.27,.65,c.b/max(.001,c.r))));'
 if(name==='Retrato')tint='diffuseColor.rgb=mix(vec3(.73,.72,.76)-.85*c,c,max(smoothstep(.065,.30,c.r),.85*smoothstep(.055,.16,c.r-c.b)));'
 if(name==='Sombra amatista'||name==='Retrato nuevo')tint='diffuseColor.rgb=mix(c,vec3(.44,.8,.075)*min(1.2,2.1*lum),smoothstep(.005,.08,c.b-c.g)*smoothstep(-.14,-.015,c.b-c.r));'
 if(tint){
  m.customProgramCacheKey=()=>name+'-desi'
  m.onBeforeCompile=shader=>{
   if(name==='Retrato nuevo')base.onBeforeCompile(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{vec3 c=diffuseColor.rgb;float lum=dot(c,vec3(.299,.587,.114));'+tint+'}')
  }
 }
 return m
}

// Shared rest-space adjustment in metres. Apply before cloning Desi.
function shapeProfile(root){
 const seen=new Set(),normal=new T.Vector3()
 const bell=(y,center,width)=>Math.exp(-(((y-center)/width)**2))
 const bandWeight=y=>smooth(y,.713,.758)*(1-smooth(y,.925,.949))
 const foldHeight=u=>.767+.064*Math.exp(-u/.026)
 function offset(x,y,z){
  const band=bandWeight(y)
  const profile=.0185*bell(y,.793,.039)-.0018*bell(y,.866,.039)+.001*bell(y,.918,.033)
  const u=Math.abs(x)
  const arch=foldHeight(u)
  const fold=bell(y,arch,.016)*.005
  const fullness=.013*bell(u,.054,.061)*bell(y,.812,.068)*smooth(u,0,.041) + .005*bell(u,.073,.037)*bell(y,.785,.026)
  const center=.007*bell(u,0,.014)*bell(y,.847,.055)
  const rear=smooth(-z,.012,.078)*(1-smooth(u,.066,.12))
  // Fill the inner arc seen from above, leaving the outer hip and waistband fixed.
  const depth=-z+band*((fullness-fold-center)*rear+profile*smooth(-z,.038,.116))
  const limit=.184-.023*Math.exp(-u/.024)-4.6*(y-.879)**2
  const gap=limit-depth
  const lift=.5*(gap+Math.sqrt(gap*gap+.000036))
  const weight=.94*smooth(-z,.035,.089)*(1-smooth(u,.054,.095))*smooth(y,.768,.851)*(1-smooth(y,.895,.962))
  return -(depth+z+weight*lift)
 }
 root.traverse(o=>{
  if(!o.isMesh||!/^(Pernera|Recorte|Pespunte|Costura|Borde|Ligas|Hilo_de_liga)/.test(o.name))return
  const geo=o.geometry,{position:p,normal:n}=geo.attributes
  if(seen.has(p))return
  seen.add(p)
  const h=.0001
  const fabric=o.name.startsWith("Pernera")
  if(fabric&&!geo.attributes.color){
   geo.setAttribute("color",new T.BufferAttribute(new Float32Array(p.count*3).fill(1),3))
   o.material.vertexColors=true
  }
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(y<=.713||y>=.962||z>=-.012)continue
   const dx=(offset(x+h,y,z)-offset(x-h,y,z))/(2*h)
   const dy=(offset(x,y+h,z)-offset(x,y-h,z))/(2*h)
   const dz=(offset(x,y,z+h)-offset(x,y,z-h))/(2*h)
   const stitch=o.name==='Costura_central'?.0011*bandWeight(y)*smooth(-z,.045,.09):0
   p.setZ(i,z+offset(x,y,z)-stitch)
   if(fabric){
    const u=Math.abs(x),c=geo.attributes.color
    const line=foldHeight(u)
    const seam=.53*bell(u,0,.008)*bell(y,.849,.057)
    const shade=.55*bell(y,line,.010)*(1-smooth(u,.057,.107))
    const light=1-min(.78,seam+shade)*smooth(-z,.009,.062)*bandWeight(y)
    c.setXYZ(i,c.getX(i)*light,c.getY(i)*light,c.getZ(i)*light)
   }
   // Inverse transpose preserves smooth shading along split UV seams.
   normal.fromBufferAttribute(n,i)
   normal.z/=1+dz
   normal.x-=dx*normal.z
   normal.y-=dy*normal.z
   if(fabric){
    const u=Math.abs(x)
    const blend=.58*bell(u,.072,.035)*bell(y,.8,.022)*smooth(-z,.08,.122)
    normal.y=T.MathUtils.lerp(normal.y,-.32,blend)
   }
   normal.normalize()
   n.setXYZ(i,normal.x,normal.y,normal.z)
  }
  p.needsUpdate=n.needsUpdate=true
  geo.computeBoundingBox();geo.computeBoundingSphere()
 })
}

// Common rest-space contour for both sisters, in metres. Relative expression
// targets retain their displacements, including the eyelids and lip corners.
function refineSilhouette(root){
 const bell=(d,r)=>Math.exp(-((d/r)**2))
 const normal=new T.Vector3(),seen=new Set()
 function faceDepth(x,y,z){
  const u=Math.abs(x)
  const brow=2.5*bell(y-1595,15)-4.7*bell(y-1571,14)
  // Narrow bridge, gently raised tip and a softer transition into the upper lip.
  const nose=.7*bell(y-1547,10)+2.25*bell(y-1537,6)-3.45*bell(y-1527,5.4)
  const lips=-1.7*bell(y-1513,6)-3.6*bell(y-1506,6.3)+2.55*bell(y-1495,6)
  const chin=-1.9*bell(y-1486,9)+1.35*bell(y-1473,8)
  const cheek=2.7*bell(u-39,21)*bell(y-1546,17)-1.5*bell(u-54,17)*bell(y-1516,17)
  return smooth(z,38,83)*(brow*bell(u,15)+nose*bell(u,9)+lips*bell(u,20)+chin*bell(u,27)+cheek)
 }
 function hairDepth(x,y,z){
  return -smooth(z,0,81)*(39*bell(y-1458,72)+8*bell(y-1570,33)*smooth(Math.abs(x),45,72))
 }
 root.traverse(o=>{
  if(!o.isMesh)return
  const hair=/^(Hebras|Luces|Mecha_larga|Mechones|Ondas|Patillas|Reflejos(?!_de_luz)|Rizos|Finos|Brillo_de_sien|Veta_de_cabello)/.test(o.name)
  const fringe=/^(Patilla_de_seda|Destello|Seda|Cabellos_finos|Mecha_de_sien)/.test(o.name)
  const swept=/^(Melena|Nuca|Capas|Filamentos|Flequillo|Hebras_suaves|Ondas|Rizos|Mechones|Puntas)/.test(o.name)
  if(/^(Orejas|Argolla|Pendientes|Casquillo|Joya)/.test(o.name)){
   const pos=o.geometry.attributes.position
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)
    if(pos.getY(i)<1.49)continue
    const y=pos.getY(i)*1000,z=pos.getZ(i)*1000
    const ear=o.name.startsWith('Orejas')
    const bowl=bell(y-1553,11)*bell(z-2,7)
    const outward=ear?10-10*bowl+2*bell(y-1537,6):12
    pos.setX(i,x+.001*outward*Math.sign(x)*smooth(Math.abs(x),.068,.085))
    pos.setZ(i,.001*(z+11+(ear ? .14*z : 0)))
   }
   pos.needsUpdate=true
   if(o.name.startsWith('Orejas')){
    o.geometry.computeVertexNormals()
    o.material=o.material.clone()
    const colors=[]
    for(let i=0;i<pos.count;i++){
     const u=(pos.getZ(i)*1000-11)/16,v=(pos.getY(i)*1000-1553)/23
     const r=Math.hypot(u+.12*v,v)
     const cavity=bell(u-.15,.42)*bell(v+.02,.55)
     const fold=bell(r-.66,.14)*smooth(v,-.8,-.24)
     const shade=.52*cavity+.32*fold+.13*bell(v+.72,.4)
     colors.push(1-shade,1-1.26*shade,1-1.16*shade)
    }
    o.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    o.material.vertexColors=true
   }
   return
  }
  if(!swept&&!fringe&&!hair&&!/^(Rostro|Labios|Sonrisa|Cejas|Detalle_de_ceja|Ojo|Delineado|Pliegue|Borde_inferior|Pestañas|Párpados|Reflejos_de_luz|Piercing)/.test(o.name))return
  const g=o.geometry,{position:p,normal:n}=g.attributes
  if(seen.has(p))return
  seen.add(p)
  const skin=o.name==='Rostro'
  const mouth=/^(Labios|Sonrisa)/.test(o.name)
  const brow=/^(Cejas|Detalle_de_ceja)/.test(o.name)
  if(o.name.startsWith('Ojo')){
   o.material.color.setRGB(1.19,1.24,1.26)
   o.material.roughness=.34
  }
  if(o.name==='Labios'){
   o.material.roughness=.27
   o.material.color.setRGB(1.24,1.08,1.21)
  }
  if(skin){
   // Blend out stretched hair pixels from the frontal projection on the jaw.
   const shade=shader=>{
    shader.vertexShader='varying vec3 vCheek;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCheek=position;')
    shader.fragmentShader='varying vec3 vCheek;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     {
      float side=1.-smoothstep(.058,.09,vCheek.z);
      float lower=1.-smoothstep(1.55,1.57,vCheek.y);
      float blush=exp(-pow(abs(vCheek.y-1.546)/.019,2.));
      vec3 skinTone=mix(vec3(.61,.25,.162),vec3(.79,.30,.264),blush);
      diffuseColor.rgb=mix(diffuseColor.rgb,skinTone,side*lower);
      float temple=smoothstep(.042,.062,abs(vCheek.x))*(1.-smoothstep(1.557,1.572,vCheek.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,skinTone,temple);
      vec2 d=(vec2(abs(vCheek.x),vCheek.y)-vec2(.052,1.553))/vec2(.025,.011);
      float cheekLight=exp(-dot(d,d));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.415,.285),.10*smoothstep(1.50,1.555,vCheek.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.355,.29),.55*cheekLight);
      diffuseColor.rgb+=vec3(.028,.017,.011)*smoothstep(1.49,1.54,vCheek.y);
     }`)
   }
   o.material.onBeforeCompile=shade
   o.material.customProgramCacheKey=()=>'cheek-dise'

  }
  const depth=fringe?(x,y,z)=>(-14*bell(y-1564,31)+9*bell(y-1503,16))*smooth(z,8,78):hair?hairDepth:faceDepth,h=.05
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000
   const u=Math.abs(x),sign=Math.sign(x)
   if(swept&&!hair)continue
   if(z<=0||y<1300)continue
   const dx=(depth(x+h,y,z)-depth(x-h,y,z))/(2*h)
   const dy=(depth(x,y+h,z)-depth(x,y-h,z))/(2*h)
   const dz=(depth(x,y,z+h)-depth(x,y,z-h))/(2*h)
   if(hair&&!swept)p.setX(i,(p.getX(i)*1000-sign*(6*bell(y-1497,48)*smooth(z,32,85)+12*bell(y-1541,37)*bell(z-51,27)))*.001)
   if(mouth||skin){
    const smile=bell(y-1509,14)*bell(u,34)*smooth(z,57,88)
    const jaw=bell(y-1500,27)*smooth(u,12,46)*smooth(z,15,70)
    p.setX(i,(x* (1+.071*smile)+sign*3.2*jaw)*.001)
   }
   if(brow)p.setY(i,(y+2.1*bell(u-34,15)-1.1*bell(u-16,6))*.001)
   if(fringe){
    p.setX(i,(x+sign*(6*bell(y-1567,27)-5*bell(y-1520,19))*smooth(z,8,78))*.001)
    p.setY(i,(y+6*bell(y-1506,26))*.001)
   }
   if(skin){
    const edge=1-smooth(z,36,96)
    const lift=7*edge*(1-smooth(y,1467,1525))+3*(1-smooth(y,1467,1497))
    const slope=-7*edge*6*clamp((y-1467)/58,0,1)*(1-clamp((y-1467)/58,0,1))/58
    const v=clamp((y-1467)/30,0,1)
    const t=clamp((z-36)/60,0,1)
    const tilt=-7*6*t*(1-t)/60*(1-smooth(y,1467,1525))
    p.setY(i,(y+lift)*.001)
    normal.fromBufferAttribute(n,i)
    normal.y/=1+slope-.6*v*(1-v)
    normal.z-=tilt*normal.y
    normal.normalize()
    n.setXYZ(i,normal.x,normal.y,normal.z)
   }
   p.setZ(i,p.getZ(i)+depth(x,y,z)*.001)
   normal.fromBufferAttribute(n,i)
   normal.z/=1+dz
   normal.x-=normal.z*dx;normal.y-=normal.z*dy
   normal.normalize()
   n.setXYZ(i,normal.x,normal.y,normal.z)
  }
  if(swept||hair||fringe){
   for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000
    const w=bell(y-1539,35)*smooth(Math.abs(x),58,85)
    const tuck=w*bell(z-14,37)
    const back=1-smooth(z,20,45)
    const pull=1.02*max(0,Math.abs(x)-75)*tuck+17*bell(y-1517,16)*bell(z-24,24)*smooth(Math.abs(x),69,98)
    p.setXYZ(i,(x-Math.sign(x)*pull)*.001,(y+8*tuck*back)*.001,(z+tuck*(13-26*back))*.001)
   }
  }
  p.needsUpdate=n.needsUpdate=true
  g.computeBoundingBox();g.computeBoundingSphere()
 })
}

async function loadModel(){
 const res=await fetch('./estudio28.bin')
 if(!res.ok)throw Error('HTTP '+res.status)
 // Share the first download with the offline installer.
 let saved=Promise.resolve()
 if(window.isSecureContext&&'serviceWorker' in navigator&&!navigator.serviceWorker.controller&&'caches' in window){
  const copy=res.clone()
  saved=caches.open('esmeralda-studio-model-28').then(cache=>cache.put('./estudio28.bin',copy)).catch(()=>{})
 }
 const reader=res.body.getReader()
 let size=0
 const total=Number(res.headers.get('content-length'))||13272789
 const compressed=new ReadableStream({
  async pull(controller){
   const {done,value}=await reader.read()
   if(done){controller.close();saved.then(()=>window.dispatchEvent(new Event('model-downloaded')));$('wait').textContent='Preparando el modelo 3D…';return}
   size+=value.byteLength;controller.enqueue(value)
   $('wait').textContent='Cargando a Dise y Desi · '+min(100,Math.round(size*100/total))+' %'
  }
 })
 const bytes=compressed.pipeThrough(new DecompressionStream('gzip'))
 const buffer=await new Response(bytes).arrayBuffer()
 const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer,'')
 shapeProfile(g.scene)
 refineSilhouette(g.scene)
 scene.add(g.scene)
 g.scene.traverse(o=>{if(o.morphTargetInfluences)(o.morphTargetDictionary.Parpadeo!==undefined?lids:faces).push(o)
 if(o.isBone&&o.name==='Cabeza')headBone=o;if(o.isBone)bones.push(o);if(o.isBone&&/^Pie[LR]$/.test(o.name)){
  const patch=shadow.clone();patch.material=shadow.material.clone();patch.scale.set(.1464,.5415,1)
  contacts.push([o,patch]);scene.add(patch)
 }
 if(o.name.startsWith("Sandalia"))shoes.push(o);if(o.isBone&&o.name.startsWith("DedoPie"))tips.push([o,o.quaternion.clone()]);if(o.isBone&&/^(Pulgar|Indice|Medio|Anular|Menique)/.test(o.name))digits.push([o,o.quaternion.clone()]);if(o.isMesh)o.frustumCulled=false})
 models=[g.scene,makeDesi(g.scene)]
 scene.add(models[1])
 setupAccess(models,()=>{
  shoes.forEach(o=>o.visible=shown&&!document.body.classList.contains('privateMode'))
  draw()
 })
 let preference=0
 try{preference=Number(localStorage.getItem('esmeralda.sister'))}catch{}
 chooseSister(preference)
 mix=new T.AnimationMixer(g.scene);for(const clip of g.animations){
  const action=mix.clipAction(clip).play()
  action.paused=true;actions.push(action)
 }
 ready=true;$('wait').remove();ui();openPose();draw();requestAnimationFrame(tick);window.dispatchEvent(new Event('viewer-ready'))

}
loadModel().catch(e=>{console.error(e);$('wait').textContent='No se pudo cargar el modelo. Actualiza el navegador y vuelve a intentarlo.'})
