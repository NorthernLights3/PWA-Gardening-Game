import { createSampleGarden } from './sampleGarden'
import { taskKey, type Task, type GardenSave } from './database'
import { useLayoutEffect, useMemo, useEffect, useEffectEvent, useRef, useState } from 'react'
import { Apple, FruitTask, TaskDialog } from './FruitTask'
import { plantGrowth, plantFlower, isTree, garden, createBoard, stages, tools, type Tool } from './garden'

const fruitLimit=5
const dailyFlowerLimit=3

function flowersLeft(record:GardenSave['manualFlowers'],day:string){
  return dailyFlowerLimit-(record?.day===day ? record.count : 0)
}

const icons = {
  Tree:<g strokeWidth={2.3}>
    <path fill="#bd7540" d="M17 20H23L25 37H15Z"/>
    <path fill="#80d94d" d="M11 27C1 27 0 13 10 12C11 0 29 0 30 12C40 13 39 27 29 27Q20 32 11 27Z"/>
  </g>,
  Decorations:<g fill="currentColor" stroke="none">
    {[6,20,34].map(x=><circle key={x} cx={x} cy="20" r="5.5"/>)}
  </g>,
  Flower:<g strokeWidth={2.3}>
    <path stroke="#44832e" strokeWidth="3.5" d="M19 24V38"/>
    <path fill="#88d848" d="M19 36Q21 26 34 27Q31 38 19 36Z"/>
    <g fill="#ffce32" strokeWidth="1.7">
      {Array.from({length:10},(_,i)=>
        <ellipse key={i} cx="19" cy="7.5" rx="3.7" ry="6" transform={`rotate(${i*36} 19 15)`}/>
      )}
    </g>
    <circle cx="19" cy="15" r="6.5" fill="#93502a"/>
  </g>,
  New:<><path fill="#65bd49" d="M20 34V21Q5 23 4 8Q20 7 20 21Q20 4 36 5Q36 21 20 21"/><path fill="#c88047" d="M5 35Q8 27 16 28Q22 22 28 29Q34 29 36 35Z"/></>,
  Grass:<path fill="#88d848" d="M7 34Q8 22 3 13Q12 16 16 25Q14 13 20 4Q25 13 24 25Q29 15 37 13Q32 22 33 34Z"/>,
  Path:<path fill="#edbb72" d="M14 5H26L28 11H12ZM11 15H29L32 22H8ZM7 26H33L37 35H3Z"/>,
  Pond:<><ellipse fill="#57d7eb" cx="20" cy="24" rx="17" ry="10"/><path fill="#8bd64c" d="M21 19L32 15C29 6 9 9 10 17Q11 25 31 21Z"/></>,
  Fence:<g fill="#ffe3ad"><path d="M3 15H37V29H3Z"/>{[5,17,29].map(x=><path key={x} transform={`translate(${x})`} d="M0 35V10L3 5L6 10V35Z"/>)}</g>,
  Fountain:<><path fill="#bbcddd" d="M5 24H35Q32 32 23 32L27 36H13L17 32Q8 32 5 24M11 14H29Q29 19 22 20V24H18V20Q11 19 11 14Z"/><path stroke="#26b7df" d="M20 13Q15 0 10 9M20 13Q25 0 30 9"/></>,
  'Wind Gauge':<><path d="M20 18V37M13 37H27"/>{[45,135,225,315].map(angle=>
    <path key={angle} transform={`rotate(${angle} 20 18)`} fill="#ef5640" d="M20 18V2H27V13Z"/>
  )}<circle cx="20" cy="18" r="4" fill="#ffc13d"/></>,
  'Light post':<><path d="M20 23V36M13 36H27"/><path fill="#ffdf56" d="M9 11H31L27 24H13Z"/><path fill="#52637a" d="M6 11L20 3L34 11Z"/></>,
  'Mail box':<><path fill="#c58752" d="M17 24H23V37H17Z"/><path fill="#ef6553" d="M4 26V16Q4 9 11 9H29Q36 9 36 16V26Z"/><path fill="#fff2cf" d="M4 26V16Q11 2 18 16V26Z"/><path d="M8 18H14M25 19V4H33V9H25"/></>,
  Clear:<><path fill="#ce8546" d="M10 28L31 4L36 8L14 32Z"/><path fill="#bfced5" d="M4 36Q3 26 12 19L23 29Q15 38 4 36Z"/></>,
  Reset:<path d="M6 6V17H17M6 17A14 14 0 1 1 8 28"/>,
  Share:<g strokeWidth="3.5"><path d="M13 17.5L26 10.5M13 22.5L26 29.5"/><circle cx="8" cy="20" r="5.5"/><circle cx="31" cy="8" r="5.5"/><circle cx="31" cy="32" r="5.5"/></g>,
  Install:<path d="M20 4V25M11 16L20 25L29 16M5 27V35H35V27"/>,
  Rotate:<path d="M8 27A14 14 0 1 0 7 15M6 5V16H17"/>,
}
function Icon({name}:{name:keyof typeof icons}){
  return <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={tools.includes(name as Tool)?2.3:4} strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}
type InstallEvent = Event & { prompt(): Promise<unknown> }

function isStandalone(){
  return matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & {standalone?:boolean}).standalone===true
}

const installKey='task-garden-installed-at'
const twoWeeks=14*24*60*60*1000

function useMailboxHint(){
  const [hint,setHint]=useState<string>()
  useLayoutEffect(()=>{
    let timer:number
    function refresh(){
      clearTimeout(timer)
      const installedAt=Number(localStorage.getItem(installKey))
      if(!installedAt){
        setHint('Install Task Garden and open it from your home screen to start the 14-day wait.')
        return
      }
      const remaining=installedAt+twoWeeks+1-Date.now()
      if(remaining<=0){
        setHint(undefined)
        return
      }
      setHint('Mail box unlocks after '+new Date(installedAt+twoWeeks).toLocaleString()+'.')
      timer=window.setTimeout(refresh,Math.min(remaining,twoWeeks))
    }
    function recordInstall(){
      if(!localStorage.getItem(installKey))localStorage.setItem(installKey,String(Date.now()))
      refresh()
    }
    if(isStandalone())recordInstall()
    else refresh()
    window.addEventListener('appinstalled',recordInstall)
    window.addEventListener('storage',refresh)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      clearTimeout(timer)
      window.removeEventListener('appinstalled',recordInstall)
      window.removeEventListener('storage',refresh)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[])
  return hint
}

function AppActions({tell}:{tell:(message:string)=>void}){
  const installPrompt=useRef<InstallEvent | null>(null)
  const instructions=useRef<HTMLDialogElement>(null)
  const link=useRef<HTMLDialogElement>(null)
  const [installed,setInstalled]=useState(isStandalone)
  const url=new URL('.',location.href).href

  useEffect(()=>{
    function ready(event:Event){
      event.preventDefault()
      installPrompt.current=event as InstallEvent
      setInstalled(false)
    }
    function complete(){
      installPrompt.current=null
      instructions.current?.close()
      setInstalled(true)
    }
    window.addEventListener('beforeinstallprompt',ready)
    window.addEventListener('appinstalled',complete)
    return ()=>{
      window.removeEventListener('beforeinstallprompt',ready)
      window.removeEventListener('appinstalled',complete)
    }
  },[])

  async function install(){
    const event=installPrompt.current
    if(event){
      installPrompt.current=null
      try{
        await event.prompt()
        return
      }catch{
        // The browser may have withdrawn the prompt.
      }
    }
    instructions.current?.showModal()
  }

  async function share(){
    if(navigator.share){
      try{
        await navigator.share({title:document.title,url})
        return
      }catch(error){
        if(error instanceof DOMException && error.name==='AbortError')return
      }
    }
    try{
      await navigator.clipboard.writeText(url)
      tell('Game link copied!')
    }catch{
      link.current?.showModal()
    }
  }

  return <>
    <button className="action" aria-label="Share" title="Share Task Garden" onClick={share}>
      <Icon name="Share"/><span>Share</span>
    </button>
    {!installed && <button className="action install" aria-label="Install" title="Install Task Garden" onClick={install}>
      <Icon name="Install"/><span>Install</span>
    </button>}
    <dialog ref={instructions} aria-labelledby="install-heading">
      <h2 id="install-heading">Install Task Garden</h2>
      <p>On iPhone or iPad, open this page in Safari, tap Share, then choose Add to Home Screen.</p>
      <p>On other devices, look for Install app or Add to Home screen in your browser menu.</p>
      <p>If neither appears, check whether Task Garden is already installed or try a different browser.</p>
      <button onClick={()=>instructions.current?.close()}>Got it</button>
    </dialog>
    <dialog ref={link} aria-labelledby="share-heading">
      <h2 id="share-heading">Share Task Garden</h2>
      <p>Copy this link to share the game. Your garden stays on this device.</p>
      <input aria-label="Game link" readOnly value={url} onFocus={e=>e.target.select()}/>
      <button onClick={()=>link.current?.close()}>Done</button>
    </dialog>
  </>
}

function Cloud({far=false}:{far?:boolean}){
  const [style]=useState(()=>{
    const period=far ? 185+Math.random()*110 : 100+Math.random()*55
    return {
      top:(5+Math.random()*95)+'%',
      animationDuration:period+'s',
      animationDelay:(-Math.random()*period)+'s',
    }
  })
  return <i style={style}/>
}

function FlowerCloud({count}:{count:number}){
  const [motion]=useState(()=>({
    top:(41+Math.random()*18)+"%",
    animationDuration:(6+Math.random()*6)+'s',
    animationDelay:(-Math.random()*24)+'s',
  }))
  return <div className="count-cloud flowers" role="status" style={motion}>
    {[0,1].map(copy=>
      <div key={copy} className="cloud-copy" aria-hidden={copy===1}>
        <i/>
        {count>1 && <strong>{count} flowers</strong>}
      </div>
    )}
  </div>
}

// Pointer events drive the camera on touchscreens. Cancel the browser's
// separate pinch gestures before they can magnify the entire page.
function bindGardenPinch(root:HTMLElement,zoomBy:(factor:number)=>void){
  const controller=new AbortController()
  const options={capture:true,passive:false,signal:controller.signal}
  let touches=0
  function trackTouches(event:TouchEvent){
    touches=event.touches.length
    if(touches>1 && event.cancelable)event.preventDefault()
  }
  root.addEventListener('touchstart',trackTouches,options)
  root.addEventListener('touchmove',trackTouches,options)
  root.addEventListener('touchend',trackTouches,options)
  root.addEventListener('touchcancel',trackTouches,options)

  // Safari also emits gesture events. Only apply their scale for trackpads.
  let lastScale=1
  function gesture(event:Event){
    if(event.cancelable)event.preventDefault()
    const scale=(event as Event & {scale:number}).scale
    if(event.type==='gesturechange' && !touches && scale>0)zoomBy(scale/lastScale)
    lastScale=scale>0 ? scale : 1
  }
  root.addEventListener('gesturestart',gesture,options)
  root.addEventListener('gesturechange',gesture,options)
  root.addEventListener('gestureend',gesture,options)
  root.addEventListener('wheel',event=>{
    if(!event.ctrlKey)return
    event.preventDefault()
    zoomBy(Math.exp(-event.deltaY*.01))
  },options)
  return ()=>controller.abort()
}

function useLocalDay(){
  const [day,setDay]=useState(()=>new Date())
  useEffect(()=>{
    let timer:number
    function refresh(){
      clearTimeout(timer)
      const now=new Date()
      setDay(now)
      const midnight=new Date(now)
      midnight.setHours(24,0,0,0)
      timer=window.setTimeout(refresh,midnight.getTime()-now.getTime())
    }
    refresh()
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      clearTimeout(timer)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[])
  return day
}

function Weekday({day,onChange}:{day:Date,onChange:(ground:boolean)=>void}){
  const [ground,setGround]=useState(false)
  const weekday=day.toLocaleDateString('en',{weekday:'long'})
  const date=day.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit'})
  return <div className="weekday">
    <button aria-pressed={ground} title={ground?'Return to isometric view':'View from ground level'}
      onClick={()=>{
        setGround(!ground)
        onChange(!ground)
      }}>{weekday} {date}</button>
  </div>
}

export default function App({initial,save}:{initial:GardenSave,save:(data:GardenSave)=>Promise<void>}){
  const [personal,setPersonal]=useState(initial)
  const [sample,setSample]=useState<GardenSave|null>(null)
  if(sample)return <GardenView key="sample" initial={sample} onSwitch={()=>setSample(null)}/>
  return <GardenView key="personal" initial={personal} save={save} onSwitch={snapshot=>{
    setPersonal(snapshot)
    setSample(createSampleGarden())
  }}/>
}

function GardenView({initial,save,onSwitch}:{
  initial:GardenSave
  save?:(data:GardenSave)=>Promise<void>
  onSwitch:(snapshot:GardenSave)=>void
}){
  const [helpTab,setHelpTab]=useState(0)
  const [switching,setSwitching]=useState(false)
  const [savedBoard,setBoard]=useState(initial.board)
  const [slots,setSlots]=useState(initial.slots)
  const [tasks,setTasks]=useState(initial.tasks)
  const [manualFlowers,setManualFlowers]=useState(initial.manualFlowers)
  const localDay=useLocalDay()
  const seeds=flowersLeft(manualFlowers,localDay.toDateString())
  const snapshot=useMemo(()=>{
    if(savedBoard===initial.board && slots===initial.slots && tasks===initial.tasks && manualFlowers===initial.manualFlowers)return initial
    return {...initial,board:savedBoard,slots,tasks,manualFlowers}
  },
    [initial,savedBoard,slots,tasks,manualFlowers])
  const [saveFailed,setSaveFailed]=useState(false)
  const [retry,setRetry]=useState(0)
  useLayoutEffect(()=>{
    if(!save || snapshot===initial)return
    let current=true
    save(snapshot).then(
      ()=>{if(current)setSaveFailed(false)},
      error=>{
        console.error(error)
        if(current)setSaveFailed(true)
      },
    )
    return ()=>{current=false}
  },[initial,save,snapshot,retry])
  const [now,setNow]=useState(Date.now)
  // Store planting times, deriving size only when a growth boundary is reached.
  const board=useMemo(()=>savedBoard.map((kind,id)=>{
    const tile=plantGrowth(kind,now).tile
    return isTree(tile) && slots[id]?.length>=fruitLimit ? 'pink' : tile
  }),[savedBoard,now,slots])
  useEffect(()=>{
    const next=Math.min(...savedBoard.map(kind=>plantGrowth(kind,now).next))
    if(!Number.isFinite(next))return
    const refresh=()=>setNow(Date.now())
    const timer=window.setTimeout(refresh,Math.max(0,next-Date.now()))
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      clearTimeout(timer)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[savedBoard,now])
  const [tool,setTool]=useState<Exclude<Tool,'New'> | 'Tree' | null>(null)
  const [decorationsOpen,setDecorationsOpen]=useState(false)
  const decorationSelected=tool!==null && tool!=='Tree'
  const decorations=useRef<HTMLDivElement>(null)
  const decorationsButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!decorationsOpen)return
    function dismiss(event:Event){
      if(!decorations.current?.contains(event.target as Node))setDecorationsOpen(false)
    }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('focusin',dismiss)
    return ()=>{
      document.removeEventListener('pointerdown',dismiss)
      document.removeEventListener('focusin',dismiss)
    }
  },[decorationsOpen])
  function closeDecorations(){
    setDecorationsOpen(false)
    setNotice('')
    decorationsButton.current?.focus()
  }
  const [selected,setSelected]=useState<number | null>(null)
  const trees=board.flatMap((kind,id)=>isTree(kind) ? [id] : [])
  const flowerCount=board.reduce((total,kind)=>{
    if(kind==='flowers')return total+3
    return kind.startsWith('flower:') || kind==='4' ? total+1 : total
  },0)
  const [cloudPeriod]=useState(()=>80+Math.random()*24)
  const unlockHints:Partial<Record<Tool,string>>={'Mail box':useMailboxHint()}
  if(trees.length<2)unlockHints.Fountain='Grow at least 2 trees to unlock Fountain.'
  if(trees.length<3)unlockHints['Light post']='Grow at least 3 trees to unlock the Light post.'
  if(flowerCount<2)unlockHints['Wind Gauge']='Grow at least 2 flowers to unlock the Wind Gauge.'
  if(seeds<=0)unlockHints.Flower='Out of seeds. Come back tomorrow for more.'
  const taskCount=trees.reduce((sum,id)=>sum+(slots[id]?.length ?? 1),0)
  const target=trees.length===1 ? trees[0] : selected
  const full=target!==null && slots[target]?.length>=fruitLimit
  const [notice,setNotice]=useState('')
  const canvas=useRef<HTMLCanvasElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const pointers=useRef(new Map<number,{x:number,y:number,touch:boolean}>())
  const tapStart=useRef<{id:number,x:number,y:number}|null>(null)
  const suppressTap=useRef(false)
  const game=useRef<ReturnType<typeof garden>|null>(null)
  const timer=useRef(0)
  function tell(message:string){
    clearTimeout(timer.current)
    setNotice(message)
    timer.current=window.setTimeout(()=>setNotice(''),1800)
  }
  const resetDialog=useRef<HTMLDialogElement>(null)
  const [generation,setGeneration]=useState(0)
  function resetGarden(){
    setTasks({})
    setSlots({})
    game.current?.cancelGrowth()
    setSelected(null)
    setTool(null)
    setNotice('')
    // Remount tasks even if the new tree occupies a previously used tile.
    setGeneration(value=>value+1)
    setBoard(createBoard())
    resetDialog.current?.close()
    dialog.current?.close()
  }
  function selectTree(id:number){
    setSelected(id)
    setTool(null)
    setNotice('')
  }
  const [newTaskTree,setNewTaskTree]=useState<number|null>(null)
  function addFruit(target:number,task:Task){
    const current=slots[target] ?? [0]
    if(current.length>=fruitLimit)return
    setTool(null)
    let index=0
    while(current.includes(index))index++
    setSlots({...slots,[target]:[...current,index]})
    setTasks({...tasks,[taskKey(target,index)]:task})
    tell('Fruit added!')
  }
  function completeFruit(id:number,index:number,button:HTMLButtonElement){
    const landing=game.current?.dropFruit(button)
    if(landing==null)return false
    setSlots({...slots,[id]:(slots[id] ?? [0]).filter(slot=>slot!==index)})
    const remaining={...tasks}
    delete remaining[taskKey(id,index)]
    setTasks(remaining)
    setBoard(savedBoard.with(landing,plantFlower(board[landing])))
    setNotice('')
    return true
  }
  const act=useEffectEvent((id:number)=>{
    const kind=board[id]
    if(isTree(kind) && tool!=='Clear'){
      selectTree(id)
      return
    }
    if((kind.startsWith('sapling:') || kind.startsWith('flower:')) && tool!=='Clear'){
      const name=kind.startsWith('flower:') ? kind.split(':')[1] : 'Sapling'
      const next=plantGrowth(savedBoard[id],Date.now()).next
      if(next===Infinity)return tell(name+' · Fully grown')
      const minutes=Math.max(1,Math.ceil((next-Date.now())/60000))
      return tell(name+' · Next growth in '+minutes+' min')
    }
    let next:string
    if(tool===null && stages[Number(kind)]){
      if(kind==='4')return tell('Already in bloom!')
      next=String(Number(kind)+1)
      tell(stages[Number(next)]+' · '+(Number(next)+1)+' of 5')
    }else if(tool==='Clear')next=kind.startsWith('flower:Lotus:')?'pond':'grass'
    else if(tool==='Grass' && (kind==='path'||kind==='pond'))next='grass'
    else if(tool==='Flower'){
      const day=new Date().toDateString()
      const left=flowersLeft(manualFlowers,day)
      if(left<=0)return tell('Daily flower limit reached. Try again tomorrow.')
      if(kind!=='grass' && kind!=='pond')return tell('Choose grass or an empty pond')
      next=plantFlower(kind)
      setManualFlowers({day,count:dailyFlowerLimit-left+1})
      if(left===1){
        setTool(null)
        setDecorationsOpen(true)
      }
      tell('Planted '+next.split(':')[2]+' · '+(left===1 ? 'More seeds tomorrow' : (left-1)+' left today'))
    }
    else if(kind!=='grass')return tell('Clear this block first')
    else if(tool==='Tree'){
      // Restore any tasks belonging to a previously cleared tree on this tile.
      if(!slots[id])setSlots({...slots,[id]:[]})
      setBoard(savedBoard.with(id,'tree'))
      selectTree(id)
      tell('Tree planted!')
      return
    }
    else if(tool===null && trees.length===0)next='tree'
    else if(tool===null)return
    else if(unlockHints[tool])return tell(unlockHints[tool])
    else next=tool.toLowerCase()
    if(next!==kind){
      if(isTree(kind) || isTree(next))setSelected(null)
      setBoard(savedBoard.with(id,next))
    }
  })
  useEffect(()=>{
    const instance=garden(canvas.current!,id=>id===null ? setSelected(null) : act(id))
    game.current=instance
    const unbind=bindGardenPinch(canvas.current!.parentElement!,instance.transformView)
    return ()=>{unbind();instance.dispose();clearTimeout(timer.current)}
  },[])
  useEffect(()=>{
    game.current?.update(board)
  },[board])
  useEffect(()=>{game.current?.select(selected)},[selected,board])
  return <main
    onPointerDown={event=>{
      const active=pointers.current
      if(!active.size)suppressTap.current=false
      const target=event.target as Element
      if(event.button!==0 || (target!==canvas.current && target!==event.currentTarget && !target.matches('button.fruit')))return
      target.setPointerCapture(event.pointerId)
      const point={x:event.clientX,y:event.clientY,touch:event.pointerType==='touch'}
      active.set(event.pointerId,point)
      if(active.size===1 && event.isPrimary){
        tapStart.current={id:event.pointerId,...point}
      }else{
        // Neither finger should rotate the garden or tap a tile after a pinch.
        tapStart.current=null
        suppressTap.current=true
      }
    }}
    onPointerMove={event=>{
      const active=pointers.current
      const point=active.get(event.pointerId)
      if(!point)return
      const start=tapStart.current
      if(start && Math.hypot(event.clientX-start.x,event.clientY-start.y)>12){
        suppressTap.current=true
      }
      if(active.size===2 && point.touch){
        const [a,b]=active.values()
        const other=point===a ? b : a
        if(other.touch){
          const before=Math.hypot(point.x-other.x,point.y-other.y)
          const after=Math.hypot(event.clientX-other.x,event.clientY-other.y)
          // Each pointer contributes half its movement to the midpoint.
          const scale=before>1 && after>1 ? after/before : 1
          game.current?.transformView(scale,(event.clientX-point.x)/2,(event.clientY-point.y)/2)
        }
      }
      point.x=event.clientX
      point.y=event.clientY
    }}
    onLostPointerCapture={event=>{
      pointers.current.delete(event.pointerId)
      if(tapStart.current?.id===event.pointerId)tapStart.current=null
    }}
    onPointerUp={event=>{
      pointers.current.delete(event.pointerId)
      const start=tapStart.current
      if(start?.id!==event.pointerId)return
      tapStart.current=null
      const dx=event.clientX-start.x
      const dy=event.clientY-start.y
      suppressTap.current ||= Math.hypot(dx,dy)>12
    }}
    onClickCapture={event=>{
      if(suppressTap.current && event.detail>0){
        event.stopPropagation()
        suppressTap.current=false
      }
    }}
    onClick={event=>{
      if(event.target===event.currentTarget || event.target===canvas.current){
        game.current?.screenTap(event.nativeEvent)
      }
    }}>
    <div className="sky">
      <div className="clouds far"><Cloud far/><Cloud far/><Cloud far/></div>
      <div className="clouds near">
        <Cloud/><Cloud/>
        <div className="counter-wind" style={{animationDuration:cloudPeriod+"s"}}>
          {flowerCount>0 && <FlowerCloud count={flowerCount}/>}
        </div>
      </div>
    </div>
    <header>
      <h1>
        <button type="button" title="Help" aria-label="Task Garden help" aria-haspopup="dialog" onClick={()=>{
          const help=dialog.current
          if(!help)return
          help.showModal()
          help.scrollTop=0
        }}>
          <Icon name="New"/><span>Task Garden</span>
        </button>
      </h1>
      <div className="garden-counts" role="status">
        <span>{taskCount} {taskCount===1 ? 'fruit' : 'fruits'}</span>
        <span>{trees.length} {trees.length===1 ? 'tree' : 'trees'}</span>
      </div>
      <Weekday day={localDay} onChange={ground=>game.current?.setGroundView(ground)}/>
      <AppActions tell={tell}/>
    </header>
    <canvas ref={canvas} aria-label="7 by 7 garden. Choose a tool and tap a block."/>
    {trees.map(id=>{
      const fruit=slots[id] ?? [0]
      return <div key={generation+"-"+id} data-tree={id} data-count={fruit.length} className="canopy">
        {fruit.map(index=>
          <FruitTask key={index} index={index} saved={tasks[taskKey(id,index)]}
            onSave={task=>setTasks({...tasks,[taskKey(id,index)]:task})}
            onComplete={button=>completeFruit(id,index,button)} onSelect={()=>selectTree(id)}/>
        )}
      </div>
    })}
    {newTaskTree!==null && <TaskDialog onClose={()=>setNewTaskTree(null)}
      onSave={task=>addFruit(newTaskTree,task)}/>}
    <footer>
      <output>{notice || (saveFailed ?
        <button className="retry" onClick={()=>setRetry(value=>value+1)}>Changes unsaved. Retry</button>
        : null)}</output>
      <button aria-label="Rotate left" onClick={()=>game.current?.rotate(-1)}><Icon name="Rotate"/></button>
      <nav aria-label="Garden tools">
          <button disabled={target===null || full} onClick={()=>setNewTaskTree(target)}
            title={full ? 'Tree full · Complete a task to add another fruit' : target!==null ? 'Add a fruit' : trees.length ? 'Select a tree first' : 'Plant a tree first'}>
            <Apple color="#ed3038"/>New
          </button>
          {board.includes('pink') && <button aria-pressed={tool==='Tree'} onClick={()=>{
            setDecorationsOpen(false)
            setTool(tool==='Tree' ? null : 'Tree')
            if(tool==='Tree')setNotice('')
            else tell('Tap grass to plant a tree')
          }}>
            <Icon name="Tree"/>Tree
          </button>}
          <div ref={decorations} onKeyDown={event=>{
            if(event.key==='Escape' && decorationsOpen)closeDecorations()
          }}>
            <button className="decorations" ref={decorationsButton} aria-expanded={decorationsOpen}
              aria-controls="decoration-tools" data-active={decorationSelected}
              title={decorationSelected ? 'Selected: '+tool : 'Decorations'}
              onClick={()=>{
                if(decorationsOpen)return closeDecorations()
                setTool(null)
                setNotice('')
                setDecorationsOpen(!decorationSelected)
              }}>
              <Icon name={decorationSelected ? tool : 'Decorations'}/>Decorations
            </button>
            <div id="decoration-tools" role="group" aria-label="Decorations" hidden={!decorationsOpen}>
              {tools.filter(name=>name!=='New').map(name=>
                <button key={name} aria-disabled={!!unlockHints[name]} aria-pressed={tool===name} onClick={()=>{
                  const hint=unlockHints[name]
                  if(hint)return tell(hint)
                  closeDecorations()
                  setTool(tool===name ? null : name)
                  if(name==='Flower' && tool!==name){
                    tell('Tap grass or a pond · '+seeds+' left today')
                  }
                }}>
                  <Icon name={name}/>{name}
                  {name==='Flower' && seeds>0 && <span className="seed-count" aria-label={seeds===1 ? '1 seed' : seeds+' seeds'}>{seeds}</span>}
                </button>
              )}
            </div>
          </div>
      </nav>
      <button aria-label="Rotate right" onClick={()=>game.current?.rotate(1)}><Icon name="Rotate"/></button>
    </footer>
    <dialog ref={resetDialog} aria-labelledby="reset-title" aria-describedby="reset-description">
      <h2 id="reset-title">Reset and regenerate your garden?</h2>
      <p id="reset-description">{save ? 'This will erase your current garden and all saved fruit tasks on this device.' : 'This will reset only the temporary sample.'} You’ll start with one tree and one fruit.</p>
      <div className="reset-actions">
        <button onClick={()=>resetDialog.current?.close()}>Cancel</button>
        <button onClick={resetGarden}>Reset garden</button>
      </div>
    </dialog>
    <dialog ref={dialog} aria-labelledby="help-title" onClose={()=>setHelpTab(0)} onCancel={event=>{if(switching)event.preventDefault()}}
      onClick={event=>{
        const help=event.currentTarget
        if(switching || event.target!==help)return
        const {left,right,top,bottom}=help.getBoundingClientRect()
        const {clientX:x,clientY:y}=event
        if(x<left || x>=right || y<top || y>=bottom)help.close()
      }}>
      <h2 id="help-title" tabIndex={-1}>{save ? 'Grow your garden' : 'Sample Garden'}</h2>
      <div className="help-tabs" role="tablist" aria-label="Garden help">
        {['Overview','How to use'].map((label,index)=>
          <button key={label} role="tab" id={`help-tab-${index}`} aria-controls={`help-panel-${index}`}
            aria-selected={helpTab===index} tabIndex={helpTab===index ? 0 : -1}
            onClick={()=>setHelpTab(index)}
            onKeyDown={event=>{
              if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
              event.preventDefault()
              const next=event.key==='Home' ? 0 : event.key==='End' ? 1 : 1-index
              setHelpTab(next)
              dialog.current?.querySelector<HTMLButtonElement>(`#help-tab-${next}`)?.focus()
            }}>{label}</button>
        )}
      </div>
      <div role="tabpanel" id="help-panel-0" aria-labelledby="help-tab-0" hidden={helpTab!==0} tabIndex={0}>
        <p>I hope you enjoy a new way to track your tasks/notes while tending to your virtual garden!</p>
        <p>{save ? 'Note that your garden saves on this device.' : 'Your garden is saved. Changes to this sample are temporary.'}</p>
      </div>
      <div role="tabpanel" id="help-panel-1" aria-labelledby="help-tab-1" hidden={helpTab!==1} tabIndex={0}>
        <ul>
          <li>A flower represents a standalone task.</li>
          <li>A fruit represents a grouped task.</li>
          <li>A tree represents a group of tasks.</li>
        </ul>
      </div>
      <p><button disabled={switching} onClick={async()=>{
        if(save){
          setSwitching(true)
          try{
            await save(snapshot)
          }catch(error){
            console.error(error)
            setSwitching(false)
            setSaveFailed(true)
            return
          }
        }
        onSwitch(snapshot)
      }}>{switching ? 'Saving…' : save ? 'Sample Garden' : 'Back to my garden'}</button></p>
      {saveFailed && <p role="alert">Couldn’t save your garden. Please try again.</p>}
      <div className="reset-actions">
        <button disabled={switching} className="reset" aria-haspopup="dialog" onClick={()=>resetDialog.current?.showModal()}>
          <Icon name="Reset"/>Reset
        </button>
        <button disabled={switching} onClick={()=>dialog.current?.close()}>Got it</button>
      </div>
    </dialog>
  </main>
}
