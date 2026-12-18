import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const tools = ['New','Grass','Path','Pond','Flower','Fence','Fountain','Wind Gauge','Light post','Mail box','Clear'] as const
export type Tool = typeof tools[number]
export const stages = ['Seed','Sprout','Seedling','Bud','Sunflower']
export function isTree(kind:string){
  return ['tree','apple','pink','palm','pink-palm'].includes(kind)
}

const landFlowers=['Sunflower','Tulip','Daffodil','Rose','Daisy','Bluebonnet','Lily']
export const taskFlowers=['Sunflower','Tulip','Daffodil','Daisy','Poppy','Rose','Chives','Blue Bonnet']
// Dimensions are in the picker's 32-unit viewBox.
type PetalRing=[count:number,color:string,width:number,length:number,offset:number]
type BloomDesign={rings:PetalRing[],center?:[radius:number,color:string]}
export const bloomDesigns:Record<string,BloomDesign>={
  Sunflower:{rings:[[14,'#ffbf05',3,6,9]],center:[8,'#79391e']},
  Daisy:{rings:[[12,'white',2,7,8]],center:[5,'#ffb81c']},
  Lily:{rings:[[6,'white',6,7,8]],center:[5,'#ffb81c']},
  Daffodil:{rings:[[6,'#ffe844',5,8,7],[8,'#ffa51c',3,4,4]],center:[4,'#d9640b']},
  Poppy:{rings:[[4,'#e82c18',9,8,7],[4,'#ff5934',6,5,5]],center:[5,'#382538']},
  Rose:{rings:[[7,'#bd143b',7,7,8],[5,'#f53659',5,6,5]]},
  Chives:{rings:[[11,'#9041b5',3,5,10],[9,'#c182ed',3,5,6],[5,'#edd0ff',2,3,2]]},
  Lotus:{rings:[[9,'#ff74ad',4,8,7],[7,'#ffc2de',3,6,4]]},
}
export const bluebonnetColors=['#eef1ff','#97abff','#6178f7','#4052df','#3245ba']
export function flowerSpecies(name:string){
  return name==='Daffefil' ? 'Daffodil' : name==='Blue Bonnet' ? 'Bluebonnet' : name
}

export function plantFlower(tile:string,choice?:string){
  if(choice){
    const planted=tile.startsWith('flower:') ? tile.split(':')[1] : Date.now()
    const pond=tile==='pond' || tile.endsWith(':pond') || tile.endsWith(':Lotus')
    return 'flower:'+planted+':'+choice+(pond ? ':pond' : '')
  }
  const species=tile==='pond' ? 'Lotus' : landFlowers[Math.floor(Math.random()*landFlowers.length)]
  return 'flower:'+Date.now()+':'+species
}

export function matureFlower(tile:string){
  return tile.startsWith('flower:') ? tile.split(':').with(1,'mature').join(':') : tile
}

// Existing saplings finish their original growth cycle.
const growthSteps=8
export function plantGrowth(kind:string,now:number){
  const [type,time,species]=kind.split(':')
  if(type!=='sapling' && type!=='flower')return {tile:kind,next:Infinity}
  const tree=type==='sapling'
  const interval=(tree?3:1)*3600000
  const steps=tree?growthSteps:4
  const planted=Number(time)
  const step=!tree && time==='mature' ? steps : Math.min(steps,Math.max(0,Math.floor((now-planted)/interval)))
  return {
    tile:tree ? (step===steps?'tree':'sapling:'+step) : 'flower:'+species+':'+step+(kind.endsWith(':pond') ? ':pond' : ''),
    next:step===steps ? Infinity : planted+(step+1)*interval,
  }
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
const reedStem = new T.CylinderGeometry(1,1,1,6).toNonIndexed()
const cattailHead = new T.CapsuleGeometry(.028,.083,3,8).toNonIndexed()
const grassBlade = new T.OctahedronGeometry(1)
const leaves = new T.MeshStandardMaterial({
  vertexColors:true,transparent:true,opacity:.8,depthWrite:false,roughness:1,
})
// Two waves travel across the board. The same coefficients move fruit and foliage.
const wind=new T.Vector4()
const pondWave=new T.Vector4()
function updateWave(target:T.Vector4,t:number){
  target.set(Math.sin(t*2.15),Math.cos(t*2.15),Math.sin(t*3.7),Math.cos(t*3.7))
}
const treeSway=.135
for(const surface of [material,leaves]){
  surface.onBeforeCompile=shader=>{
    shader.uniforms.wind={value:wind}
    shader.uniforms.pondWave={value:pondWave}
    shader.vertexShader='uniform vec4 wind, pondWave; attribute float isRipple; attribute vec4 sway;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float bend = dot(mix(wind, pondWave, isRipple), sway);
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

function addFountainWater(tile:T.Mesh,id:number){
  const water=new T.MeshBasicMaterial()
  const streams=5, drops=12
  const spray=new T.InstancedMesh(sphere,water,1+streams*drops)
  const ring=new T.TorusGeometry(1,.055,5,32)
  const ripple=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xe5ffff,transparent:true}))
  ripple.rotation.x=-Math.PI/2
  tile.add(spray,ripple)
  tile.geometry.addEventListener('dispose',()=>{
    spray.dispose()
    water.dispose()
    ring.dispose()
    ripple.material.dispose()
  })

  const pose=new T.Object3D()
  const blue=new T.Color('#22bfff'),foam=new T.Color('#e0ffff')
  spray.setColorAt(0,blue)
  for(let i=1;i<=streams*drops;i++)spray.setColorAt(i,i%3 ? new T.Color('#63eaff') : foam)
  // Cover the full arc even when no droplet is at its peak.
  spray.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),.95)
  tile.userData.flow=(time:number)=>{
    const t=time+id*.37
    const height=.8+.09*Math.sin(t*4)
    pose.position.set(0,.68+height/2,0)
    pose.scale.set(.057,height/2+.04,.057)
    pose.updateMatrix()
    spray.setMatrixAt(0,pose.matrix)
    for(let arm=0;arm<streams;arm++){
      const angle=arm*2*Math.PI/streams
      for(let i=0;i<drops;i++){
        const phase=(t*.93+arm*.13+i/drops)%1
        // Constant horizontal speed and gravity spread the drops on descent.
        const radius=.35*phase
        const y=.68+4*height*phase*(1-phase)-.42*phase*phase
        pose.position.set(radius*Math.cos(angle),y,radius*Math.sin(angle))
        pose.scale.set(.035,.044+.065*Math.abs(1-2*phase),.035)
        pose.updateMatrix()
        spray.setMatrixAt(1+arm*drops+i,pose.matrix)
      }
    }
    spray.instanceMatrix.needsUpdate=true
    const progress=(t*2)%1
    const radius=.1+.27*progress
    ripple.scale.setScalar(radius)
    ripple.position.y=.226+.08*Math.sqrt(1-(radius/.39)**2)
    ripple.material.opacity=1-progress*progress
  }
  tile.userData.flow(0)
}

const directions=[
  {dx:-1,dz:0,bit:1},
  {dx:1,dz:0,bit:2},
  {dx:0,dz:-1,bit:4},
  {dx:0,dz:1,bit:8},
]

function isPond(kind:string|undefined){
  return kind==='pond'||kind?.startsWith('flower:Lotus:')||kind?.endsWith(':pond')
}

function tileLinks(board:string[],id:number){
  const kind=board[id]
  const wet=isPond(kind)
  if(!wet && kind!=='fence' && kind!=='path')return 0
  let links=0
  for(const {dx,dz,bit} of directions){
    const column=id%7+dx
    if(column<0 || column>=7)continue
    const neighbor=board[id+dx+7*dz]
    if(wet ? isPond(neighbor) : neighbor===kind)links|=bit
  }
  return links
}

// Shape a folded, notched blade along a parabolic arch.
function palmFrond(length:number,rise:number,drop:number){
  const blade=new T.SphereGeometry(1,8,24)
  const pos=blade.attributes.position
  for(let i=0;i<pos.count;i++){
    const t=(1-pos.getY(i))/2
    const notch=Math.floor(i/9)%3===1 && t>.22 ? .46 : 1
    const width=pos.getX(i)*notch
    const y=rise*t-drop*t*t-.095*Math.abs(width)+.034*pos.getZ(i)
    pos.setXYZ(i,width*.18,y,length*t+.09*Math.abs(width))
  }
  blade.computeVertexNormals()
  return blade.toNonIndexed()
}
const lowerFrond=palmFrond(1.04,1.16,1.56)
const upperFrond=palmFrond(.78,1.45,1.25)
const trunkRing=new T.CylinderGeometry(.84,1,.17,9).toNonIndexed()
const palmHeight=1.68

function pondSurface(links:number){
  const outline=new T.Shape()
  // Trace the shoreline, extending connected sides to the tile boundary.
  const left=links&1 ? -.5 : -.395
  const right=links&2 ? .5 : .395
  const top=links&4 ? .5 : .395
  const bottom=links&8 ? -.5 : -.395
  const radius=.32
  const nw=links&5 ? 0 : radius
  const ne=links&6 ? 0 : radius
  const se=links&10 ? 0 : radius
  const sw=links&9 ? 0 : radius
  outline.moveTo(left+nw,top)
  outline.lineTo(right-ne,top)
  if(ne)outline.quadraticCurveTo(right,top,right,top-ne)
  outline.lineTo(right,bottom+se)
  if(se)outline.quadraticCurveTo(right,bottom,right-se,bottom)
  outline.lineTo(left+sw,bottom)
  if(sw)outline.quadraticCurveTo(left,bottom,left,bottom+sw)
  outline.lineTo(left,top-nw)
  if(nw)outline.quadraticCurveTo(left,top,left+nw,top)
  return new T.ExtrudeGeometry(outline,{depth:.06,bevelEnabled:false,curveSegments:10})
    .rotateX(-Math.PI/2)
}

function block(kind:string,id:number,links:number) {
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
  const bloom=kind.startsWith('flower:')
  const name=bloom ? kind.split(':')[1] : ''
  const species=flowerSpecies(name)
  const wet=isPond(kind)
  box('#b97143',0,-.38,0,.995,.53,.995,.07)
  for(let i=0;i<3;i++){
    const x=((id*13+i*7)%17-8)*.048
    const y=-.32-(id+i*3)%5*.055
    box('#df9960',x,y,.49,.105,.065,.025,.012)
    box('#995437',.49,y,x,.025,.065,.105,.012)
  }
  const grassColor=['#9ad953','#8ed34b','#a5dc55'][(id*5+Math.floor(id/7))%3]
  if(wet){
    box(grassColor,0,-.12,0,.997,.18,.997,.055)
    shape(pondSurface(links),'#39c6ec',0,-.06,0)
  }else box(grassColor,0,-.105,0,.997,.21,.997,.055)
  if(kind==='path'){
    // Trim only the outer bricks so the mortar joints stay aligned across tiles.
    const inset=.1
    const west=links&1 ? 0 : inset
    const east=links&2 ? 0 : inset
    const north=links&4 ? 0 : inset
    const south=links&8 ? 0 : inset
    box('#989ca2',(west-east)/2,-.014,(north-south)/2,.997-west-east,.04,.997-north-south,.014)
    const stones=['#d9dbde','#eceef0','#bec1c6','#e2e4e7','#cdd0d4']
    for(let row=0;row<4;row++){
      // Half bricks at the edges offset the joints on alternate courses.
      const widths=row%2 ? [.25,.5,.25] : [.5,.5]
      const back=row===0 ? north : 0
      const front=row===3 ? south : 0
      let left=-.5
      for(const width of widths){
        const tone=(id*3+row*2+(left+.5)*4)%stones.length
        const start=left===-.5 ? left+west : left
        const end=left+width===.5 ? .5-east : left+width
        box(stones[tone],(start+end)/2,.009,row*.25-.375+(back-front)/2,end-start-.018,.064,.232-back-front,.022)
        left+=width
      }
    }
  }
  // Keep grass and path details stable across reloads.
  let seed=(id+1)*7919
  function random(){
    seed=seed*16807%2147483647
    return seed/2147483647
  }
  const surfaceEnd=parts.length
  let rippleEnd=surfaceEnd
  if(wet){
    const direction=id%2 ? 1 : -1
    for(const s of [-1,1]){
      box('#b6ffff',direction*s*.13,.009,s*.22,.19,.018,.05)
      box('#92efff',direction*s*.05,.009,s*.305,.11,.018,.035)
      box('#92efff',-direction*s*.24,.009,s*.17,.12,.018,.04)
    }
    rippleEnd=parts.length
    for(const {dx,dz,bit} of directions){
      // Keep each clump in place when a different shore becomes connected.
      const along=(random()-.5)*.46
      const height=.32+random()*.12
      if(links&bit)continue
      const x=dx*.415+dz*along
      const z=dz*.415-dx*along
      const angle=dx ? Math.PI/2 : 0
      for(const side of [-1,1]){
        const h=height*(side===1 ? 1 : .73)
        const sx=x+dz*side*.048,sz=z-dx*side*.048
        shape(reedStem,'#688c32',sx,(h-.03)/2,sz,.011,h+.03,.011)
        shape(cattailHead,'#924822',sx,h,sz)
      }
      for(let j=-2;j<=2;j++){
        const h=.15-.022*Math.abs(j)
        shape(grassBlade,j%2?'#579934':'#91c841',0,h*.84,0,.026,h,.018,-j*.29)
          .translate(j*.047,0,0).rotateY(angle).translate(x,0,z)
      }
    }
    if(!bloom && id%2){
      ball('#56ad54',-.08,.025,0,.26,.035,.21)
      for(let i=-1;i<=1;i++) ball('#ff90bf',i*.064,.105,0,.05,.1,.065,-i*.65)
    }
  }else if(kind==='path'){
    const count=1+Math.floor(random()*3)
    const gaps=[-.25,0,.25]
    for(let i=0;i<count;i++){
      const [z]=gaps.splice(Math.floor(random()*gaps.length),1)
      const x=(random()-.5)*.76
      for(const side of [-1,0,1]){
        const length=.05+random()*.035
        ball(side?'#72b641':'#a9db52',x+side*.04,.027+length*.7,z,.02,length,.014,-side*.52)
      }
    }
  }else if(!bloom){
    const scatter=kind==='grass'
    let firstX=0,firstZ=0
    for(const s of [-1,1]){
      let x=s*.27,z=Math.sin(id+s)*.34
      if(scatter){
        do{
          x=(random()-.5)*.64
          z=(random()-.5)*.64
        }while(s===1 && Math.hypot(x-firstX,z-firstZ)<.24)
        if(s===-1){firstX=x;firstZ=z}
      }
      const angle=scatter ? random()*Math.PI : 0
      if(scatter && random()>=.25)continue
      for(let j=-1;j<=1;j++){
        ball(j?'#65b53d':'#cbed65',j*.056,.075,0,.032,.084+(id%3)*.018,.032,-j*.45)
          .rotateY(angle).translate(x,0,z)
      }
    }
  }
  if(wet || kind==='path'){
    const baseY=wet ? -.03 : 0
    for(const {dx,dz,bit} of directions){
      if(links&bit)continue
      seed=(id+1)*7919+bit*101
      for(let i=0;i<5;i++){
        const along=(i-2)*.18+(random()-.5)*.04
        const height=.13+random()*.07
        for(const side of [-1,0,1]){
          const t=along+side*.025
          const h=height*(side ? .38 : .5)
          const blade=shape(grassBlade,side?'#4b9e30':'#bcf34e',0,0,0,.032,h,.025,-side*.46)
          blade.rotateY(dx ? -Math.PI/2 : 0).translate(dx*.45+Math.abs(dz)*t,h*.85+baseY,dz*.45+Math.abs(dx)*t)
        }
      }
    }
  }
  const groundEnd=parts.length
  if(bloom){
    const step=Number(kind.split(':')[2])
    const h=wet?.15:species==='Sunflower'?.95:species==='Daisy'?.52:.7
    if(wet){
      ball('#408e48',0,.028,0,.41,.04,.35)
      ball('#73c958',-.07,.052,0,.32,.027,.3)
    }else{
      ball('#995832',0,.01,0,.29,.055,.26)
      ball('#35843d',0,h/2,0,.034,h/2,.034)
      for(const side of [-1,1]){
        ball(side>0?'#54bb41':'#339844',side*.12,h*.42,0,.08,.225,.078,-side*.84)
      }
    }
    const head=parts.length
    // Petals start at the flower center, then fan out around the stem.
    function petals(n:number,c:string,r:number,w:number,length:number,tilt:number,y=0,phase=0){
      for(let i=0;i<n;i++){
        ball(c,r,y,0,w,length,w*.88,-tilt).rotateY(i*2*Math.PI/n+phase)
      }
    }
    if(step<2){
      const color=species==='Tulip' ? '#f33260' : species==='Bluebonnet' ? bluebonnetColors[3]
        : (bloomDesigns[species] ?? bloomDesigns.Sunflower).rings[0][1]
      // Cup the young petals in green sepals until the bloom opens.
      petals(5,'#61ad38',.065,.052,.096,.45,-.048)
      petals(5,color,step===0?.058:.09,.078,.14,step===0?.08:.38,.06,.3)
      ball(color,0,.1,0,.08,.123,.08)
    }else if(species==='Tulip'){
      // Taper the tips and flare them away from the rounded cup.
      ball('#f33260',0,0,0,.19,.17,.19)
      for(let i=0;i<6;i++){
        const petal=ball(i%2?'#ff8196':'#f33260',0,0,0,.07,.22,.15)
        const pos=petal.attributes.position
        for(let v=0;v<pos.count;v++){
          const t=pos.getY(v)/.22
          pos.setX(v,pos.getX(v)+.145+.065*t)
          pos.setZ(v,pos.getZ(v)*(1-.75*t))
        }
        petal.computeVertexNormals()
        petal.rotateY(i*Math.PI/3)
      }
    }else if(species==='Bluebonnet'){
      ball('#468446',0,.18,0,.023,.24,.023)
      bluebonnetColors.forEach((color,i)=>{
        const scale=.45+i*.14
        for(const side of [-1,1]){
          ball(color,side*.094*scale,.39-i*.095,0,.13*scale,.064*scale,.095*scale,side*.35)
            .rotateY(Math.PI/4)
        }
      })
    }else{
      const {rings,center}=bloomDesigns[species] ?? bloomDesigns.Sunflower
      const unit=species==='Sunflower' ? .026 : wet ? .024 : .021
      const rise=species==='Daffodil' ? .092 : species==='Rose' ? .074 : .05
      rings.forEach(([count,color,width,length,offset],layer)=>{
        const cup=(species==='Rose'||species==='Lotus' ? .38 : .13)+layer*.23
        for(let i=0;i<count;i++){
          // Thin petals curve upward from the disk, with staggered inner tiers.
          ball(color,offset*unit,layer*rise,0,.035,length*unit,width*unit,cup-Math.PI/2)
            .rotateY(Math.PI/4+(i+layer*.5)*2*Math.PI/count)
        }
      })
      if(center){
        const [radius,color]=center
        const r=radius*unit
        ball(color,0,(rings.length-1)*rise+.035,0,r,.06,r)
      }else if(species==='Rose'){
        for(let i=0;i<3;i++){
          ball('#ff98a0',.041,.135,.015,.028,.045,.067,.32).rotateY(i*2*Math.PI/3)
        }
      }
    }
    const opening=[.84,.9,.76,.88,1][step]
    for(const petal of parts.slice(head)){
      petal.scale(opening,opening,opening)
      if(!wet && species!=='Bluebonnet')petal.rotateX(species==='Tulip' ? .13 : .68).rotateY(Math.PI/4)
      petal.translate(0,h,0)
    }
    const size=.56+.11*step
    for(const part of parts.slice(groundEnd))part.scale(size,size,size)
  }
  const sapling=kind.startsWith('sapling:')
  const palm=kind==='palm' || kind==='pink-palm'
  if(palm){
    // Overlapping rings taper along a bowed trunk, returning to the tile center at the crown.
    for(let i=0;i<12;i++){
      const t=(i+.5)/12
      const radius=.164-.067*t
      const x=-.21*Math.sin(Math.PI*t)
      const lean=.37*Math.cos(Math.PI*t)
      shape(trunkRing,i%2 ? '#bd7740' : '#d39151',x,palmHeight*t,0,radius,1,radius,lean)
    }
    foliageStart=parts.length
    const colors=kind==='pink-palm' ? ['#e65893','#ff85ac','#ffa8c9','#ffcedc']
      : ['#168650','#2eac56','#65c638','#9cda43']
    for(let i=0;i<7;i++){
      const angle=i*2*Math.PI/7+id*.71
      shape(lowerFrond,colors[i%2],0,palmHeight,0).rotateY(angle)
      shape(upperFrond,colors[2+i%2],0,palmHeight,0).rotateY(angle+Math.PI/7)
    }
    ball(colors[1],0,palmHeight,0,.2,.14,.2)
  }else if(isTree(kind) || sapling){
    const pink=kind==='pink'
    box('#97522e',0,.51,0,.27,1.02,.27)
    foliageStart=parts.length
    const palette=pink?['#ff84a6','#ffabc3','#ffbfd0']:kind==='apple'?['#439941','#65bf42','#91d442']:['#21945b','#39b461','#69cd62']
    for(let i=0;i<5;i++) shape(puff,palette[i%2],Math.cos(i*1.257)*.35,1.02+i*.034,Math.sin(i*1.257)*.35,.48,.51,.48)
    shape(puff,palette[2],0,1.55,0,.64,.63,.64)
    if(sapling){
      const step=Number(kind.split(':')[1])
      const size=.22+.78*step/growthSteps
      for(const part of parts.slice(groundEnd))part.scale(size,size,size)
    }
  }
  if(kind==='fence'){
    // Meet at a shared post so bends and junctions need no special models.
    box('#fff2cc',0,.31,0,.18,.62,.18)
    const horizontal=1|2, vertical=4|8
    const axis=links & vertical ? vertical : horizontal
    const arms=links & horizontal && links & vertical ? links : axis
    for(const {dx,dz,bit} of directions){
      if(!(arms & bit))continue
      // End unconnected rails inside the last picket.
      const length=links & bit ? .51 : .34
      for(const y of [.16,.41]){
        box('#edbb80',dx*length/2,y,dz*length/2,dx?length:.08,.095,dz?length:.08,.01)
      }
      box('#fff2cc',dx/3,.29,dz/3,dx?.18:.1,.58,dz?.18:.1)
    }
  }
  if(kind==='fountain'){
    ball('#bccadd',0,.13,0,.46,.16,.46)
    ball('#47d7ed',0,.22,0,.39,.08,.39)
    box('#e1ebf2',0,.4,0,.14,.4,.14)
    ball('#bccadd',0,.57,0,.26,.11,.26)
    ball('#24c9f5',0,.64,0,.215,.065,.215)
  }
  let rotor:T.Mesh | undefined
  if(kind==='wind gauge'){
    const iron='#47566a'
    box(iron,0,.07,0,.3,.14,.3)
    box('#eac18a',0,.51,0,.12,.94,.12)
    box(iron,0,.96,.04,.16,.16,.24)
    // Build around the axle so the sails turn independently of the post.
    const start=parts.length
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2
      box(iron,0,.21,0,.04,.42,.04).rotateZ(angle)
      box('#ef5640',.047,.29,0,.14,.29,.055,.015).rotateZ(angle)
      box('#fff1cf',.047,.35,0,.142,.055,.058,.008).rotateZ(angle)
    }
    ball('#ffc13d',0,0,.035,.09,.09,.07)
    const blades=mergeGeometries(parts.splice(start))
    blades.setAttribute('sway',new T.BufferAttribute(new Float32Array(blades.attributes.position.count*4),4))
    blades.setAttribute('isRipple',new T.BufferAttribute(new Uint8Array(blades.attributes.position.count),1))
    rotor=new T.Mesh(blades,material)
    rotor.position.set(0,.96,.16)
    rotor.rotation.z=Math.PI/4
    rotor.castShadow=rotor.receiveShadow=true
  }
  if(kind==='light post'){
    const iron='#374d59'
    box(iron,0,.09,0,.26,.18,.26)
    box(iron,0,.59,0,.09,1,.09)
    box('#ffea84',0,1.1,0,.29,.36,.29)
    for(const y of [.92,1.29])box(iron,0,y,0,.39,.08,.39)
    ball(iron,0,1.33,0,.14,.11,.14)
  }
  if(kind==='mail box'){
    box('#ad6939',0,.32,0,.13,.64,.13)
    box('#df4740',0,.74,0,.42,.39,.57,.11)
    box('#fff1cd',0,.73,.28,.35,.32,.04)
    box('#593d39',0,.79,.31,.22,.045,.03)
    box('#ffbd32',.23,.9,0,.045,.4,.05)
    box('#ffbd32',.23,1.07,.07,.05,.12,.18)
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
  const isRipple=new Uint8Array(geometry.attributes.position.count)
  const weighted=new T.Vector4()
  let vertex=0
  parts.forEach((part,index)=>{
    const pos=part.attributes.position
    if(index>=surfaceEnd && index<rippleEnd)isRipple.fill(1,vertex,vertex+pos.count)
    // Offset ground details so the wave reaches each tuft and ripple in turn.
    const localWave=index>=surfaceEnd && index<groundEnd && (!wet || index<rippleEnd)
      ? waveAt(id%7-3+pos.getX(0),Math.floor(id/7)-3+pos.getZ(0))
      : wave
    for(let i=0;i<pos.count;i++,vertex++){
      if(index<surfaceEnd)continue
      const h=Math.max(0,pos.getY(i))
      let strength=0
      if(wet) strength=index<rippleEnd ? .17 : .03
      else if(index<groundEnd) strength=h*.28
      else if(foliageStart) strength=treeSway*Math.min(1,h)
      else if(bloom||kind==='flowers'||Number(kind)>0) strength=h*.1
      if(strength) weighted.copy(localWave).multiplyScalar(strength).toArray(sway,vertex*4)
    }
  })
  geometry.setAttribute('isRipple',new T.BufferAttribute(isRipple,1))
  geometry.setAttribute('sway',new T.BufferAttribute(sway,4))
  const plant=foliageStart || bloom || kind==='flowers' || kind==='4'
  const first=plant ? parts.slice(0,groundEnd).reduce((n,g)=>n+g.attributes.position.count,0) : 0
  if(foliageStart){
    const firstLeaf=parts.slice(0,foliageStart).reduce((sum,g)=>sum+g.attributes.position.count,0)
    geometry.addGroup(0,first,0)
    geometry.addGroup(first,firstLeaf-first,2)
    geometry.addGroup(firstLeaf,geometry.attributes.position.count-firstLeaf,1)
  }
  const mesh=new T.Mesh(geometry,foliageStart ? [material,leaves,material] : material)
  if(kind==='fountain')addFountainWater(mesh,id)
  if(rotor){
    const blades=rotor.geometry
    geometry.addEventListener('dispose',()=>blades.dispose())
    mesh.add(rotor)
    mesh.userData.rotor=rotor
  }
  mesh.position.set(id%7-3,0,Math.floor(id/7)-3)
  mesh.castShadow=mesh.receiveShadow=true
  if(foliageStart){
    // Keep the ground fixed. The upper trunk and crown share the fruit transform.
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
  if(plant)mesh.userData.plantStart=first
  mesh.userData.wave=wave
  mesh.userData.id=id
  return mesh
}

export function garden(canvas:HTMLCanvasElement,act:(id:number|null)=>void){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,stencil:true})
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
  // Stencil the trunk and foliage as one silhouette, excluding the ground group.
  const skip=new T.MeshBasicMaterial({visible:false})
  const mask=new T.MeshBasicMaterial({
    transparent:true,colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp,
  })
  const gold=new T.MeshBasicMaterial({
    color:0xffd447,transparent:true,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,
  })
  mask.onBeforeCompile=gold.onBeforeCompile=material.onBeforeCompile
  let silhouette:T.Mesh | undefined
  let border:T.InstancedMesh | undefined
  function clearSelection(){
    silhouette?.removeFromParent()
    border?.removeFromParent()
    border?.dispose()
    silhouette=border=undefined
  }
  function select(id:number|null){
    clearSelection()
    const tree=id===null ? null : tiles[id]
    if(tree?.userData.crown){
      silhouette=new T.Mesh(tree.geometry,[skip,mask,mask])
      border=new T.InstancedMesh(tree.geometry,[skip,gold,gold],12)
      silhouette.renderOrder=3
      border.renderOrder=4
      tree.add(silhouette,border)
    }
    draw()
  }
  const pear=sphere.clone()
  const points=pear.attributes.position
  for(let i=0;i<points.count;i++){
    const width=.86-.36*points.getY(i)
    points.setXYZ(i,points.getX(i)*width,points.getY(i)*1.25,points.getZ(i)*width)
  }
  pear.computeVertexNormals()
  const lemon=sphere.clone().scale(1.32,.82,.85).rotateZ(.35)
  const coconut=sphere.clone().scale(.94,1.14,.94)
  const stemMaterial=new T.MeshStandardMaterial({color:0x779338})
  const fruitMeshes=new Map<HTMLButtonElement,T.Mesh<typeof sphere,T.MeshStandardMaterial>>()
  let labels:NodeListOf<HTMLElement>
  function syncFruits(){
    labels=canvas.parentElement!.querySelectorAll<HTMLElement>('.plant-label')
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
        const type=button.dataset.fruit
        const shape=type==='Pear' ? pear : type==='Lemon' ? lemon : type==='Coconut' ? coconut : sphere
        mesh=new T.Mesh(shape,new T.MeshStandardMaterial({roughness:.55,transparent:true,opacity:.94}))
        // Draw after translucent leaves so even the far side stays readable.
        if(type==='Coconut')mesh.add(new T.Mesh(sphere,stemMaterial))
        mesh.renderOrder=5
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
      const palm=button.dataset.fruit==='Coconut'
      const height=palm ? palmHeight-.12-(index%3)*.18 : 1.14+((index*3+2)%7)*.122
      const distance=palm ? .32+(index%3)*.08 : height<1.5 ? .73 : Math.sqrt(.66**2-(height-1.55)**2)
      mesh.position.set(Math.sin(azimuth)*distance,height,Math.cos(azimuth)*distance)
      mesh.userData.anchor=mesh.position.clone()
      const radius=Math.min(.105,.35/Math.sqrt(Number(canopy.dataset.count)))
      mesh.scale.setScalar(radius)
      if(palm){
        // The stalk is local to the fruit, pointing back to the base of the fronds.
        const stem=mesh.children[0]
        const direction=new T.Vector3(0,palmHeight,0).sub(mesh.position)
        stem.position.copy(direction).multiplyScalar(.5/radius)
        stem.scale.set(.24,direction.length()*.55/radius,.24)
        stem.quaternion.setFromUnitVectors(stem.up,direction.normalize())
      }
    })
    draw()
  }
  const fruitObserver=new MutationObserver(syncFruits)
  fruitObserver.observe(canvas.parentElement!,{subtree:true,childList:true,attributeFilter:['data-color']})
  let previous:string[]=[]
  let angle=Math.PI/4,target=angle,frame=0
  // Persist the sprout immediately, then reveal its geometry as the fruit lands.
  const drops=new Map<number,{fruit:T.Mesh<typeof sphere,T.MeshStandardMaterial>,
    start:T.Vector3,finish:T.Vector3,time:number,rest?:Float32Array}>()
  function dropFruit(button:HTMLButtonElement){
    const fruit=fruitMeshes.get(button)
    if(!fruit)return
    const tree=tiles[Number(button.parentElement!.dataset.tree)]
    const candidates:number[]=[]
    tiles.forEach((tile,id)=>{
      if(!['grass','pond'].includes(previous[id])||drops.has(id))return
      const distanceSquared=tile.position.distanceToSquared(tree.position)
      if(distanceSquared>=1 && distanceSquared<=4)candidates.push(id)
    })
    if(!candidates.length)return
    const landing=candidates[Math.floor(Math.random()*candidates.length)]
    fruitMeshes.delete(button)
    fruit.clear()
    const finish=tiles[landing].position.clone()
    finish.y=.08
    drops.set(landing,{fruit,start:fruit.position.clone(),finish,time:performance.now()})
    return landing
  }
  function finishDrop(id:number){
    const drop=drops.get(id)
    if(!drop)return
    const tile=tiles[id]
    if(drop.rest){
      const pos=tile.geometry.attributes.position
      pos.array.set(drop.rest,tile.userData.plantStart*3)
      pos.needsUpdate=true
    }
    scene.remove(drop.fruit)
    drop.fruit.material.dispose()
    drops.delete(id)
    renderer.shadowMap.needsUpdate=true
  }
  function cancelGrowth(){
    for(const id of drops.keys())finishDrop(id)
  }
  function animateGrowth(){
    const now=performance.now()
    drops.forEach((drop,id)=>{
      if(!previous[id].startsWith('flower:'))return
      const age=now-drop.time
      if(reduced.matches || age>=1750)return finishDrop(id)
      const t=Math.min(1,age/850)
      drop.fruit.position.lerpVectors(drop.start,drop.finish,t)
      drop.fruit.position.y+=4.8*t*(1-t)
      drop.fruit.visible=t<1
      const tile=tiles[id]
      const pos=tile.geometry.attributes.position
      const first=tile.userData.plantStart
      drop.rest ??= new Float32Array(pos.array.slice(first*3))
      const growth=T.MathUtils.smoothstep(age,850,1750)
      for(let i=first;i<pos.count;i++){
        const j=(i-first)*3
        pos.setXYZ(i,drop.rest[j]*Math.sqrt(growth),drop.rest[j+1]*growth,drop.rest[j+2]*Math.sqrt(growth))
      }
      pos.needsUpdate=true
    })
  }
  let zoom=1, horizontalOffset=0, verticalOffset=0
  let resetFrame=0
  function resetView(){
    cancelAnimationFrame(resetFrame)
    const start=performance.now()
    const fromZoom=zoom, fromX=horizontalOffset, fromY=verticalOffset
    function transition(time:number){
      const progress=reduced.matches ? 1 : T.MathUtils.smoothstep(time-start,0,533)
      zoom=T.MathUtils.lerp(fromZoom,1,progress)
      horizontalOffset=fromX*(1-progress)
      verticalOffset=fromY*(1-progress)
      resetFrame=progress<1 ? requestAnimationFrame(transition) : 0
      draw()
    }
    transition(start)
  }
  let view=0, viewFrame=0
  function setGroundView(ground:boolean){
    cancelAnimationFrame(viewFrame)
    const start=performance.now()
    const from=view, to=ground?1:0
    function transition(time:number){
      const progress=reduced.matches ? 1 : T.MathUtils.smoothstep(time-start,0,533)
      view=T.MathUtils.lerp(from,to,progress)
      viewFrame=progress<1 ? requestAnimationFrame(transition) : 0
      draw()
    }
    transition(start)
  }
  const projection=new T.Matrix4()
  function positionLabels(width:number,height:number){
    if(!labels?.length)return
    // Project the plant silhouette, excluding the ground, with the same wind as the shader.
    const m=projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
    labels.forEach(label=>{
      const tile=tiles[Number(label.dataset.plant)]
      if(!tile || tile.userData.plantStart===undefined)return
      const {position,sway}=tile.geometry.attributes
      let left=Infinity,right=-Infinity,top=-Infinity
      for(let i=tile.userData.plantStart;i<position.count;i++){
        const bend=wind.x*sway.getX(i)+wind.y*sway.getY(i)+wind.z*sway.getZ(i)+wind.w*sway.getW(i)
        const x=position.getX(i)+bend, y=position.getY(i), z=position.getZ(i)+bend*.38
        const px=m[0]*x+m[4]*y+m[8]*z
        left=Math.min(left,px)
        right=Math.max(right,px)
        top=Math.max(top,m[1]*x+m[5]*y+m[9]*z)
      }
      const origin=tile.position.clone().applyMatrix4(projection)
      const x=(1+origin.x+(left+right)/2)*width/2
      const y=(1-origin.y-top)*height/2
      label.style.transform=`translate3d(${x}px,${y}px,0)`
    })
  }
  function draw(){
    animateGrowth()
    const focus=T.MathUtils.lerp(.25,.78,view)
    camera.position.set(Math.sin(angle)*10,focus+6.82*(1-view),Math.cos(angle)*10)
    camera.lookAt(0,focus,0)
    // Leave headroom when a tall tree rotates into the far corner.
    let height=3.875
    previous.forEach((kind,id)=>{
      if(!isTree(kind))return
      const {x,z}=tiles[id].position
      const depth=-x*Math.sin(angle)-z*Math.cos(angle)
      height=Math.max(height,depth*.577+1.79)
    })
    const groundZoom=Math.min((camera.right-camera.left)/10.45,(camera.top-camera.bottom)/3.6)
    camera.zoom=zoom*T.MathUtils.lerp(3.875/height,groundZoom,view)
    // Pan along screen axes so fruit targets and tile picking share the same projection.
    camera.translateX(-horizontalOffset*(camera.right-camera.left)/camera.zoom)
    camera.translateY(verticalOffset*(camera.top-camera.bottom)/camera.zoom)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const {clientWidth,clientHeight,offsetLeft,offsetTop} = canvas
    positionLabels(clientWidth,clientHeight)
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
      if(mesh.children.length)mesh.setRotationFromMatrix(tile.userData.crown)
      mesh.position.copy(mesh.userData.anchor)
        .applyMatrix4(tile.userData.crown).add(tile.position)
      mesh.position.x+=bend
      mesh.position.z+=bend*.38
      center.project(camera)
      const point=mesh.position.clone().project(camera)
      button.style.left=(point.x-center.x)*clientWidth/2+'px'
      button.style.top=(center.y-point.y)*clientHeight/2+'px'
      if(button===canopy.firstElementChild){
        const count=Number(canopy.dataset.count)
        const radius=mesh.scale.x
        const left=offsetLeft+(1+center.x)*clientWidth/2
        const top=offsetTop+(1-center.y)*clientHeight/2
        canopy.style.transform=`translate3d(${left}px,${top}px,0)`
        canopy.style.setProperty('--hit',Math.max(2*radius*unit,Math.min(32,unit*.86/Math.sqrt(count)))+'px')
      }
    })
    if(border && unit>0){
      // Offset copies in screen space to maintain a three-pixel outer edge.
      const matrix=new T.Matrix4()
      const offset=new T.Vector3()
      for(let i=0;i<border.count;i++){
        const a=i*2*Math.PI/border.count
        offset.set(Math.cos(a),Math.sin(a),0).applyQuaternion(camera.quaternion).multiplyScalar(3/unit)
        border.setMatrixAt(i,matrix.makeTranslation(offset))
      }
      border.instanceMatrix.needsUpdate=true
    }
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
    // The initial board is built synchronously before the first resize callback.
    document.getElementById('garden-loading')?.remove()
  })
  observer.observe(canvas)
  const ray=new T.Raycaster()
  function pick(e:MouseEvent){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera)
    const hit=ray.intersectObjects(tiles,true)[0]?.object
    return hit?.parent?.userData.id!==undefined ? hit.parent : hit
  }
  function hover(tile?:T.Object3D){
    if(highlight.visible===!!tile && (!tile || highlight.position.equals(tile.position)))return
    if(tile)highlight.position.copy(tile.position)
    highlight.visible=!!tile
    draw()
  }
  canvas.onpointermove=e=>{if(e.pointerType==='mouse') hover(pick(e))}
  canvas.onpointerleave=()=>hover()
  // Only delay tile actions when there is a view change to reset.
  const doubleTapMs=320
  let pendingTap:{x:number,y:number,id:number|null,timer:number}|null=null
  function commitTap(){
    if(!pendingTap)return
    const {timer,id}=pendingTap
    clearTimeout(timer)
    pendingTap=null
    act(id)
  }
  function beforePress(e:PointerEvent){
    if(e.target!==canvas && e.target!==canvas.parentElement)commitTap()
  }
  document.addEventListener('pointerdown',beforePress,true)
  function screenTap(e:MouseEvent){
    const {clientX:x,clientY:y}=e
    if(pendingTap && Math.hypot(x-pendingTap.x,y-pendingTap.y)<=24){
      clearTimeout(pendingTap.timer)
      pendingTap=null
      highlight.visible=false
      resetView()
      return
    }
    commitTap()
    const id=e.target===canvas ? pick(e)?.userData.id ?? null : null
    if(zoom===1 && horizontalOffset===0 && verticalOffset===0)return act(id)
    pendingTap={x,y,id,timer:window.setTimeout(commitTap,doubleTapMs)}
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
    updateWave(wind,t)
    updateWave(pondWave,t*.3)
    tiles.forEach(({userData},id)=>{
      userData.flow?.(t)
      if(userData.rotor)userData.rotor.rotation.z=id-t*2.4-.3*Math.sin(t*2.15)
    })
    if(!frame && !viewFrame)draw()
  }
  function toggleBreeze(){
    cancelAnimationFrame(breezeFrame)
    if(reduced.matches){
      cancelAnimationFrame(frame)
      frame=0
      angle=target
      settle()
      wind.set(0,0,0,0)
      pondWave.set(0,0,0,0)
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
    select,
    setGroundView,
    screenTap,
    dropFruit,
    cancelGrowth,
    transformView(factor:number,dx=0,dy=0){
      if(!canvas.clientWidth || !canvas.clientHeight)return
      cancelAnimationFrame(resetFrame)
      horizontalOffset=T.MathUtils.clamp(horizontalOffset+dx/canvas.clientWidth,-.4,.4)
      verticalOffset=T.MathUtils.clamp(verticalOffset+dy/canvas.clientHeight,-.4,.4)
      zoom=T.MathUtils.clamp(zoom*factor,.65,2.5)
      draw()
    },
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
        const links=tileLinks(board,id)
        if(previous[id]===kind && links===tileLinks(previous,id))return
        if(drops.get(id)?.rest)finishDrop(id)
        if(tiles[id]){
          scene.remove(tiles[id])
          tiles[id].geometry.dispose()
        }
        tiles[id]=block(kind,id,links)
        scene.add(tiles[id])
      })
      scene.updateMatrixWorld()
      renderer.shadowMap.needsUpdate=true
      previous=board
      syncFruits()
    },
    dispose(){
      cancelAnimationFrame(resetFrame)
      cancelAnimationFrame(viewFrame)
      reduced.removeEventListener('change',toggleBreeze)
      cancelAnimationFrame(breezeFrame)
      observer.disconnect()
      cancelGrowth()
      fruitObserver.disconnect()
      pear.dispose()
      lemon.dispose()
      coconut.dispose()
      stemMaterial.dispose()
      fruitMeshes.forEach(mesh=>mesh.material.dispose())
      cancelAnimationFrame(frame)
      document.removeEventListener('pointerdown',beforePress,true)
      if(pendingTap)clearTimeout(pendingTap.timer)
      canvas.onpointermove=canvas.onpointerleave=null
      clearSelection()
      skip.dispose()
      mask.dispose()
      gold.dispose()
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
