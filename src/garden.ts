import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const tools = ['New','Tree','Water','Path','Pond','Clear'] as const
export type Tool = typeof tools[number]
export const stages = ['Seed','Sprout','Seedling','Bud','Sunflower']
export function isTree(kind:string){
  return ['tree','apple','pink'].includes(kind)
}

export function createBoard(){
  const board = Array<string>(49).fill('grass')
  const centerRow = 2 + Math.floor(Math.random() * 3)
  const centerColumn = 2 + Math.floor(Math.random() * 3)
  board[centerRow * 7 + centerColumn] = 'tree'

  const available = board.flatMap((tile,id) => tile === 'grass' ? [id] : [])
  for(const kind of ['pond','path','path','path']){
    const index = Math.floor(Math.random() * available.length)
    const [id] = available.splice(index,1)
    board[id] = kind
  }
  return board
}

const material = new T.MeshStandardMaterial({vertexColors:true,roughness:1})
const sphere = new T.SphereGeometry(1,10,8).toNonIndexed()
const leaves = new T.MeshStandardMaterial({
  vertexColors:true,transparent:true,opacity:.8,depthWrite:false,roughness:1,
})
// Two waves travel across the board. The same coefficients move fruit and foliage.
const wind=new T.Vector4()
const treeSway=.135
for(const surface of [material,leaves]){
  surface.onBeforeCompile=shader=>{
    shader.uniforms.wind={value:wind}
    shader.vertexShader='uniform vec4 wind; attribute vec4 sway;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float bend = dot(wind, sway);
       transformed.x += bend;
       transformed.z += bend * 0.38;`
    )
  }
}

function waveAt(x:number,z:number){
  const phase=x*.91+z*.64
  return new T.Vector4(.72*Math.cos(phase),-.72*Math.sin(phase),
    .28*Math.cos(phase*1.8),-.28*Math.sin(phase*1.8))
}

const puff = new T.DodecahedronGeometry(1,1)
const boxes = new Map<string,T.BufferGeometry>()

function block(kind:string,id:number) {
  const parts:T.BufferGeometry[]=[]
  let foliageStart=0
  function shape(base:T.BufferGeometry,color:string,x:number,y:number,z:number,w=1,h=1,d=1,angle=0) {
    const g=base.clone().scale(w,h,d).rotateZ(angle).translate(x,y,z)
    const rgb=new T.Color(color)
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g)
    return g
  }
  function box(c:string,x:number,y:number,z:number,w:number,h:number,d:number,r=.04){
    const key=[w,h,d,r].join()
    if(!boxes.has(key)) boxes.set(key,new RoundedBoxGeometry(w,h,d,1,r))
    return shape(boxes.get(key)!,c,x,y,z)
  }
  function ball(c:string,x:number,y:number,z:number,w:number,h=w,d=w,a=0){
    return shape(sphere,c,x,y,z,w,h,d,a)
  }
  const wet=kind==='pond'
  box('#b97143',0,-.38,0,.995,.53,.995,.07)
  for(let i=0;i<3;i++){
    const x=((id*13+i*7)%17-8)*.048
    const y=-.32-(id+i*3)%5*.055
    box('#df9960',x,y,.49,.105,.065,.025,.012)
    box('#995437',.49,y,x,.025,.065,.105,.012)
  }
  box(wet?'#39c6ec':kind==='path'?'#ffda8a':['#9ad953','#8ed34b','#a5dc55'][(id*5+Math.floor(id/7))%3],0,-.105,0,.997,.21,.997,.055)
  const surfaceEnd=parts.length
  if(wet){
    for(const s of [-1,1]) box('#b6ffff',s*.17,.009,s*.29,.24,.018,.05)
    if(id%2){
      ball('#56ad54',-.08,.025,0,.26,.035,.21)
      for(let i=-1;i<=1;i++) ball('#ff90bf',i*.064,.105,0,.05,.1,.065,-i*.65)
    }
  }else if(kind==='path'){
    for(let i=0;i<4;i++) ball(i%2?'#edbc72':'#ffeba7',i*.2-.31,.004,Math.sin(id+i*4)*.32,.08,.012,.045)
    for(const j of [-1,0,1]) ball('#8ebd43',.26+j*.05,.072,-.34,.029,.098,.029,-j*.5)
  }else if(kind!=='grass'){
    for(const s of [-1,1]){
      const z=Math.sin(id+s)*.34
      for(let j=-1;j<=1;j++) ball(j?'#65b53d':'#cbed65',s*.27+j*.056,.075,z,.032,.084+(id%3)*.018,.032,-j*.45)
    }
  }
  const groundEnd=parts.length
  if(isTree(kind)){
    const pink=kind==='pink'
    box('#97522e',0,.51,0,.27,1.02,.27)
    foliageStart=parts.length
    const palette=pink?['#ff84a6','#ffabc3','#ffbfd0']:kind==='apple'?['#439941','#65bf42','#91d442']:['#21945b','#39b461','#69cd62']
    for(let i=0;i<5;i++) shape(puff,palette[i%2],Math.cos(i*1.257)*.35,1.02+i*.034,Math.sin(i*1.257)*.35,.48,.51,.48)
    shape(puff,palette[2],0,1.55,0,.64,.63,.64)
  }
  if(kind==='fence'){
    const start=parts.length
    for(const y of [.16,.41]) box('#edbb80',0,y,-.35,1,.095,.08)
    for(const x of [-.33,0,.33]) box('#fff2cc',x,.29,-.29,.2,.58,.09)
    if(id%7===6) parts.slice(start).forEach(g=>g.rotateY(-Math.PI/2))
  }
  if(kind==='mushroom'){
    for(const s of [-1,1]){
      const h=s===1?.25:.4
      ball('#fff3d3',s*.18,h/2,0,.11,h/2,.11)
      ball('#ff4832',s*.18,h,0,h*.69,h*.48,h*.69)
      for(const j of [-1,1]) ball('#fff9de',s*.18+j*h*.32,h*1.35,h*.22,.045)
    }
  }
  function flower(x:number,z:number,h:number,c:string,stage=4){
    ball('#409336',x,h/2,z,.036,h/2,.036)
    for(const s of [-1,1]) ball('#47ad38',x+s*.09,h*.45,z,.07,.16,.07,-s*.96)
    if(stage<4){
      if(stage===3) ball('#ffb928',x,h,z,.1,.14,.1)
      return
    }
    const start=parts.length
    const r=h*.23
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      ball(c,Math.sin(a)*r,Math.cos(a)*r,0,r*.47,r*.81,r*.39,-a)
    }
    ball(h>.6?'#864524':'#ffad13',0,0,.02,r*.79,r*.79,r*.55)
    parts.slice(start).forEach(g=>g.rotateX(-.64).rotateY(Math.PI/4).translate(x,h,z))
  }
  if(kind==='flowers') for(let i=0;i<3;i++) flower(i*.26-.26,i===1?-.19:.14,i===1?.48:.34,['#fffdf2','#ff6686','#ffdf3b'][(id+i)%3])
  if(stages[Number(kind)]){
    ball('#935732',0,.016,0,.39,.075,.36)
    if(kind==='0') ball('#ffdb92',0,.12,0,.08,.095,.08)
    else flower(0,0,.13+Number(kind)*.19,'#ffbe00',Number(kind))
  }
  const wave=waveAt(id%7-3,Math.floor(id/7)-3)
  const geometry=mergeGeometries(parts)
  const sway=new Float32Array(geometry.attributes.position.count*4)
  const weighted=new T.Vector4()
  let vertex=0
  if(kind!=='grass') parts.forEach((part,index)=>{
    const pos=part.attributes.position
    // Offset ground details so the wave reaches each tuft and ripple in turn.
    const localWave=index>=surfaceEnd && index<groundEnd && (!wet || index<surfaceEnd+2)
      ? waveAt(id%7-3+pos.getX(0),Math.floor(id/7)-3+pos.getZ(0))
      : wave
    for(let i=0;i<pos.count;i++,vertex++){
      if(index<surfaceEnd)continue
      const h=Math.max(0,pos.getY(i))
      let strength=0
      if(wet) strength=index<surfaceEnd+2 ? .17 : .075
      else if(index<groundEnd) strength=kind==='path' && index<surfaceEnd+4 ? 0 : h*.9
      else if(foliageStart) strength=treeSway*Math.min(1,h)
      else if(kind==='flowers'||Number(kind)>0) strength=h*.24
      if(strength) weighted.copy(localWave).multiplyScalar(strength).toArray(sway,vertex*4)
    }
  })
  geometry.setAttribute('sway',new T.BufferAttribute(sway,4))
  if(foliageStart){
    const firstLeaf=parts.slice(0,foliageStart).reduce((sum,g)=>sum+g.attributes.position.count,0)
    geometry.addGroup(0,firstLeaf,0)
    geometry.addGroup(firstLeaf,geometry.attributes.position.count-firstLeaf,1)
  }
  const mesh=new T.Mesh(geometry,foliageStart ? [material,leaves] : material)
  mesh.position.set(id%7-3,0,Math.floor(id/7)-3)
  mesh.castShadow=mesh.receiveShadow=true
  if(foliageStart){
    // Keep the ground fixed. The upper trunk and crown share the fruit transform.
    const first=parts.slice(0,groundEnd).reduce((n,g)=>n+g.attributes.position.count,0)
    const positions=geometry.attributes.position
    const rest=positions.array.slice(first*3)
    const point=new T.Vector3()
    const crown=new T.Matrix4()
    mesh.userData.crown=crown
    mesh.userData.bend=(lag:number)=>{
      const {x,z}=mesh.position
      const lean=lag/Math.sqrt(1+x*x+z*z)
      crown.makeRotationY(lag).setPosition(z*lean,0,-x*lean)
      for(let i=first;i<positions.count;i++){
        const offset=(i-first)*3
        point.fromArray(rest,offset)
        const weight=Math.min(1,Math.max(0,point.y))
        point.applyMatrix4(crown)
        positions.setXYZ(i,T.MathUtils.lerp(rest[offset],point.x,weight),point.y,
          T.MathUtils.lerp(rest[offset+2],point.z,weight))
      }
      positions.needsUpdate=true
      geometry.computeBoundingSphere()
    }
  }
  mesh.userData.wave=wave
  mesh.userData.id=id
  return mesh
}

export function garden(canvas:HTMLCanvasElement,act:(id:number)=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.shadowMap.enabled=true
  // Only edits change the geometry seen by the fixed sunlight.
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera()
  const sun=new T.DirectionalLight(0xfff2dc,2.05)
  sun.position.set(4,9,2)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6})
  sun.shadow.normalBias=.018
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xffdbdc,1.69))
  const highlight=new T.Mesh(new RoundedBoxGeometry(1,.04,1,1,.02),new T.MeshBasicMaterial({color:0xffffa1,transparent:true,opacity:.52}))
  highlight.visible=false
  scene.add(highlight)
  const tiles:T.Mesh[]=[]
  const fruitMeshes=new Map<HTMLButtonElement,T.Mesh<typeof sphere,T.MeshStandardMaterial>>()
  function syncFruits(){
    const buttons=canvas.parentElement!.querySelectorAll<HTMLButtonElement>('.fruit')
    for(const [button,mesh] of fruitMeshes){
      if(button.isConnected)continue
      scene.remove(mesh)
      mesh.material.dispose()
      fruitMeshes.delete(button)
    }
    buttons.forEach(button=>{
      let mesh=fruitMeshes.get(button)
      if(!mesh){
        mesh=new T.Mesh(sphere,new T.MeshStandardMaterial({roughness:.55,transparent:true,opacity:.94}))
        // Draw after translucent leaves so even the far side stays readable.
        mesh.renderOrder=2
        fruitMeshes.set(button,mesh)
        scene.add(mesh)
      }
      mesh.material.color.set(button.dataset.color!)
      const canopy=button.parentElement!
      const tree=tiles[Number(canopy.dataset.tree)]
      if(!tree)return
      // A stable spiral around the crown keeps existing fruit in place as new tasks arrive.
      const index=Number(button.dataset.index)
      const azimuth=Math.PI/4+index*Math.PI*(3-Math.sqrt(5))
      const height=1.14+((index*3+2)%7)*.122
      const distance=height<1.5 ? .73 : Math.sqrt(.66**2-(height-1.55)**2)
      mesh.position.set(Math.sin(azimuth)*distance,height,Math.cos(azimuth)*distance).add(tree.position)
      mesh.userData.anchor=mesh.position.clone()
      mesh.scale.setScalar(Math.min(.105,.35/Math.sqrt(Number(canopy.dataset.count))))
    })
    draw()
  }
  const fruitObserver=new MutationObserver(syncFruits)
  fruitObserver.observe(canvas.parentElement!,{subtree:true,childList:true,attributeFilter:['data-color']})
  let previous:string[]=[]
  let angle=Math.PI/4,target=angle,frame=0
  function draw(){
    camera.position.set(Math.sin(angle)*10,7.07,Math.cos(angle)*10)
    camera.lookAt(0,.25,0)
    // Leave headroom when a tall tree rotates into the far corner.
    let height=3.875
    previous.forEach((kind,id)=>{
      if(!isTree(kind))return
      const {x,z}=tiles[id].position
      const depth=-x*Math.sin(angle)-z*Math.cos(angle)
      height=Math.max(height,depth*.577+1.79)
    })
    camera.zoom=3.875/height
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const {clientWidth,clientHeight,offsetLeft,offsetTop} = canvas
    const unit = clientWidth * camera.zoom / (camera.right - camera.left)
    // Only the touch targets follow the camera projection.
    fruitMeshes.forEach((mesh,button)=>{
      const canopy=button.parentElement!
      const tile=tiles[Number(canopy.dataset.tree)]
      if(!tile)return
      const center=tile.position.clone()
      const bend=tile.userData.wave.dot(wind)*treeSway
      center.set(0,1.32,0).applyMatrix4(tile.userData.crown).add(tile.position)
      center.x+=bend
      center.z+=bend*.38
      mesh.position.copy(mesh.userData.anchor).sub(tile.position)
        .applyMatrix4(tile.userData.crown).add(tile.position)
      mesh.position.x+=bend
      mesh.position.z+=bend*.38
      center.project(camera)
      const point=mesh.position.clone().project(camera)
      button.style.left=(point.x-center.x)*clientWidth/2+'px'
      button.style.top=(center.y-point.y)*clientHeight/2+'px'
      if(button.dataset.index==='0'){
        const count=Number(canopy.dataset.count)
        const radius=mesh.scale.x
        const left=offsetLeft+(1+center.x)*clientWidth/2
        const top=offsetTop+(1-center.y)*clientHeight/2
        canopy.style.transform=`translate3d(${left}px,${top}px,0)`
        canopy.style.setProperty('--size',Math.max(28,unit*.65)+'px')
        canopy.style.setProperty('--hit',Math.max(2*radius*unit,Math.min(32,unit*.86/Math.sqrt(count)))+'px')
      }
    })
    renderer.render(scene,camera)
  }
  const observer=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    const unit=Math.min(w/10.45,h/7.75)
    if(!unit)return
    renderer.setSize(w,h,false)
    Object.assign(camera,{left:-w/unit/2,right:w/unit/2,top:h/unit/2,bottom:-h/unit/2})
    camera.updateProjectionMatrix()
    draw()
  })
  observer.observe(canvas)
  const ray=new T.Raycaster()
  function pick(e:MouseEvent){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera)
    return ray.intersectObjects(tiles,false)[0]?.object
  }
  function hover(tile?:T.Object3D){
    if(highlight.visible===!!tile && (!tile || highlight.position.equals(tile.position)))return
    if(tile)highlight.position.copy(tile.position)
    highlight.visible=!!tile
    draw()
  }
  canvas.onpointermove=e=>{if(e.pointerType==='mouse') hover(pick(e))}
  canvas.onpointerleave=()=>hover()
  canvas.onclick=e=>{
    const tile=pick(e)
    if(tile)act(tile.userData.id)
  }
  let lag=0, springSpeed=0, turnSpeed=0
  function bendTrees(){
    tiles.forEach(tile=>tile.userData.bend?.(lag))
  }
  function settle(){
    lag=springSpeed=turnSpeed=0
    bendTrees()
  }
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  let breezeFrame=0, lastBreeze=0
  function breeze(time:number){
    breezeFrame=requestAnimationFrame(breeze)
    if(time-lastBreeze<32)return
    lastBreeze=time
    const t=time*.001
    wind.set(Math.sin(t*2.15),Math.cos(t*2.15),Math.sin(t*3.7),Math.cos(t*3.7))
    if(!frame)draw()
  }
  function toggleBreeze(){
    cancelAnimationFrame(breezeFrame)
    if(reduced.matches){
      cancelAnimationFrame(frame)
      frame=0
      angle=target
      settle()
      wind.set(0,0,0,0)
      draw()
    }else breezeFrame=requestAnimationFrame(breeze)
  }
  reduced.addEventListener('change',toggleBreeze)
  toggleBreeze()
  let startAngle=angle, elapsed=0, lastTime=0
  function animate(time:number){
    // Limit skipped frames so a slow render cannot jump across the turn.
    const dt=Math.min(1/30,Math.max(0,time-lastTime)/1000)
    const previousAngle=angle
    elapsed+=dt*1000
    lastTime=time
    const t=Math.min(1,elapsed/736)
    // Spend most of the turn moving, then ease through two smaller rebounds.
    const overshoot=Math.sign(target-startAngle)*.12
    const rebound=overshoot*.09
    const {lerp,smoothstep}=T.MathUtils
    if(t<.65) angle=lerp(startAngle,target+overshoot,smoothstep(t,0,.65))
    else if(t<.88) angle=lerp(target+overshoot,target-rebound,smoothstep(t,.65,.88))
    else angle=lerp(target-rebound,target,smoothstep(t,.88,1))
    // Camera rotation is opposite to ground rotation. Changes in angular
    // velocity impart momentum to the canopy, including on a mid-turn reversal.
    if(dt>0){
      const speed=(angle-previousAngle)/dt
      springSpeed+=T.MathUtils.clamp(speed-turnSpeed,-6,6)*.85
      turnSpeed=speed
      const steps=Math.ceil(dt*120)
      const step=dt/steps
      for(let i=0;i<steps;i++){
        springSpeed-=(225*lag+9*springSpeed)*step
        lag+=springSpeed*step
        if(Math.abs(lag)>.32){
          lag=Math.sign(lag)*.32
          springSpeed=0
        }
      }
    }
    if(t<1 || Math.abs(lag)>.001 || Math.abs(springSpeed)>.01 || turnSpeed!==0){
      bendTrees()
      frame=requestAnimationFrame(animate)
    }else{
      frame=0
      settle()
    }
    draw()
  }
  return {
    rotate(dir:number){
      target+=dir*Math.PI/2
      cancelAnimationFrame(frame)
      if(reduced.matches){
        frame=0
        angle=target
        draw()
      }else{
        startAngle=angle
        elapsed=0
        lastTime=performance.now()
        frame=requestAnimationFrame(animate)
      }
    },
    update(board:string[]){
      board.forEach((kind,id)=>{
        if(previous[id]===kind)return
        if(tiles[id]){
          scene.remove(tiles[id])
          tiles[id].geometry.dispose()
        }
        tiles[id]=block(kind,id)
        scene.add(tiles[id])
      })
      scene.updateMatrixWorld()
      renderer.shadowMap.needsUpdate=true
      previous=board
      syncFruits()
    },
    dispose(){
      reduced.removeEventListener('change',toggleBreeze)
      cancelAnimationFrame(breezeFrame)
      observer.disconnect()
      fruitObserver.disconnect()
      fruitMeshes.forEach(mesh=>mesh.material.dispose())
      cancelAnimationFrame(frame)
      canvas.onpointermove=canvas.onpointerleave=canvas.onclick=null
      tiles.forEach(tile=>tile.geometry.dispose())
      highlight.geometry.dispose()
      highlight.material.dispose()
      sun.shadow.dispose()
      leaves.dispose()
      material.dispose()
      renderer.dispose()
    }
  }
}
