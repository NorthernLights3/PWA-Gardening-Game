import { taskKey, type Task, type GardenSave } from './database'
import { useLayoutEffect, useMemo, useEffect, useEffectEvent, useRef, useState } from 'react'
import { Apple, FruitTask, TaskDialog } from './FruitTask'
import { plantGrowth, plantFlower, isTree, garden, createBoard, stages, tools, type Tool } from './garden'

const fruitLimit=5

const icons = {
  New:<><path fill="#65bd49" d="M20 34V21Q5 23 4 8Q20 7 20 21Q20 4 36 5Q36 21 20 21"/><path fill="#c88047" d="M5 35Q8 27 16 28Q22 22 28 29Q34 29 36 35Z"/></>,
  Grass:<path fill="#88d848" d="M7 34Q8 22 3 13Q12 16 16 25Q14 13 20 4Q25 13 24 25Q29 15 37 13Q32 22 33 34Z"/>,
  Path:<path fill="#edbb72" d="M14 5H26L28 11H12ZM11 15H29L32 22H8ZM7 26H33L37 35H3Z"/>,
  Pond:<><ellipse fill="#57d7eb" cx="20" cy="24" rx="17" ry="10"/><path fill="#8bd64c" d="M21 19L32 15C29 6 9 9 10 17Q11 25 31 21Z"/></>,
  Clear:<><path fill="#ce8546" d="M10 28L31 4L36 8L14 32Z"/><path fill="#bfced5" d="M4 36Q3 26 12 19L23 29Q15 38 4 36Z"/></>,
  Reset:<path d="M6 6V17H17M6 17A14 14 0 1 1 8 28"/>,
  Share:<g strokeWidth="3.5"><path d="M13 17.5L26 10.5M13 22.5L26 29.5"/><circle cx="8" cy="20" r="5.5"/><circle cx="31" cy="8" r="5.5"/><circle cx="31" cy="32" r="5.5"/></g>,
  Install:<path d="M20 4V25M11 16L20 25L29 16M5 27V35H35V27"/>,
  Rotate:<path d="M28 11C47 20 25 36 8 25M9 15L6 25L16 30M16 10L17 10M8 13L9 13"/>,
}
function Icon({name}:{name:keyof typeof icons}){
  return <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={tools.includes(name as Tool)?2.3:4} strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}
type InstallEvent = Event & { prompt(): Promise<unknown> }

function AppActions({tell}:{tell:(message:string)=>void}){
  const installPrompt=useRef<InstallEvent | null>(null)
  const instructions=useRef<HTMLDialogElement>(null)
  const link=useRef<HTMLDialogElement>(null)
  const [installed,setInstalled]=useState(()=>
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & {standalone?:boolean}).standalone===true
  )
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
  const [period]=useState(()=>far ? 185+Math.random()*110 : 100+Math.random()*55)
  return <i style={{animationDuration:period+'s'}}/>
}

function CountCloud({count,label}:{count:number,label:'tasks'|'trees'|'flowers'}){
  const text={
    tasks: 'fruits',
    trees: 'trees',
    flowers: 'flowers',
  }[label]
  // Vary local speed without letting the labels overtake each other.
  const [motion]=useState(()=>({
    animationDuration:(6+Math.random()*6)+'s',
    animationDelay:(-Math.random()*24)+'s',
  }))
  return <div className={'count-cloud '+label} role="status" style={motion}>
    {[0,1].map(copy=>
      <div key={copy} className="cloud-copy" aria-hidden={copy===1}>
        <i/>
        {count>1 && <strong>{count} {text}</strong>}
      </div>
    )}
  </div>
}

function Weekday({onChange}:{onChange:(ground:boolean)=>void}){
  const [ground,setGround]=useState(false)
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
  const {previousBoard}=initial
  const [savedBoard,setBoard]=useState(initial.board)
  const [slots,setSlots]=useState(initial.slots)
  const [tasks,setTasks]=useState(initial.tasks)
  const [saveFailed,setSaveFailed]=useState(false)
  const [retry,setRetry]=useState(0)
  useLayoutEffect(()=>{
    if(savedBoard===initial.board && slots===initial.slots && tasks===initial.tasks)return
    let current=true
    save({...initial,board:savedBoard,slots,tasks}).then(
      ()=>{if(current)setSaveFailed(false)},
      error=>{
        console.error(error)
        if(current)setSaveFailed(true)
      },
    )
    return ()=>{current=false}
  },[initial,save,savedBoard,slots,tasks,retry])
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
  const [tool,setTool]=useState<Exclude<Tool,'New'> | null>(null)
  const [selected,setSelected]=useState<number | null>(null)
  const trees=board.flatMap((kind,id)=>isTree(kind) ? [id] : [])
  const flowerCount=board.reduce((total,kind)=>{
    if(kind==='flowers')return total+3
    return kind.startsWith('flower:') || kind==='4' ? total+1 : total
  },0)
  const [cloudPeriod]=useState(()=>80+Math.random()*24)
  const taskCount=trees.reduce((sum,id)=>sum+(slots[id]?.length ?? 1),0)
  const target=trees.length===1 ? trees[0] : selected
  const full=target!==null && slots[target]?.length>=fruitLimit
  const [notice,setNotice]=useState('')
  const canvas=useRef<HTMLCanvasElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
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
    else if(kind!=='grass')return tell('Clear this block first')
    else if(tool===null && trees.length===0)next='tree'
    else if(tool===null){
      next='0'
      tell('Seed planted! Tap it to water it.')
    }else next=tool.toLowerCase()
    if(next!==kind){
      if(isTree(kind) || isTree(next))setSelected(null)
      setBoard(savedBoard.with(id,next))
    }
  })
  useEffect(()=>{
    const instance=garden(canvas.current!,id=>id===null ? setSelected(null) : act(id))
    game.current=instance
    return ()=>{instance.dispose();clearTimeout(timer.current)}
  },[])
  useEffect(()=>{
    game.current?.update(board)
  },[board])
  useEffect(()=>{game.current?.select(selected)},[selected,board])
  return <main onClick={event=>{if(event.target===event.currentTarget)setSelected(null)}}>
    <div className="sky">
      <div className="clouds far"><Cloud far/><Cloud far/><Cloud far/></div>
      <div className="clouds near">
        <Cloud/><Cloud/>
        <div className="counter-wind" style={{animationDuration:cloudPeriod+"s"}}>
          <CountCloud count={taskCount} label="tasks"/>
          <CountCloud count={trees.length} label="trees"/>
          {flowerCount>0 && <CountCloud count={flowerCount} label="flowers"/>}
        </div>
      </div>
    </div>
    <header>
      <h1>
        <button type="button" title="Help" aria-label="Task Garden help" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>
          <Icon name="New"/><span>Task Garden</span>
        </button>
      </h1>
      <Weekday onChange={ground=>game.current?.setGroundView(ground)}/>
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
      <output>{saveFailed ?
        <button className="retry" onClick={()=>setRetry(value=>value+1)}>Changes unsaved. Retry</button>
        : notice}</output>
      <button aria-label="Rotate left" onClick={()=>game.current?.rotate(-1)}><Icon name="Rotate"/></button>
      <nav aria-label="Garden tools">
        {tools.map(name=>name==='New' ?
          <button key={name} disabled={target===null || full} onClick={()=>setNewTaskTree(target)}
            title={full ? 'Tree full · Complete a task to add another fruit' : target!==null ? 'Add a fruit' : trees.length ? 'Select a tree first' : 'Plant a tree first'}>
            <Apple color="#ed3038"/>{name}
          </button> :
          <button key={name} aria-pressed={tool===name} onClick={()=>{setTool(tool===name ? null : name);setNotice('')}}>
            <Icon name={name}/>{name}
          </button>
        )}
      </nav>
      <button aria-label="Rotate right" onClick={()=>game.current?.rotate(1)}><Icon name="Rotate"/></button>
    </footer>
    <dialog ref={resetDialog} aria-labelledby="reset-title" aria-describedby="reset-description">
      <h2 id="reset-title">Reset and regenerate your garden?</h2>
      <p id="reset-description">This will erase your current garden and all saved fruit tasks on this device. You’ll start with one tree and one fruit.</p>
      <div className="reset-actions">
        <button onClick={()=>resetDialog.current?.close()}>Cancel</button>
        <button onClick={resetGarden}>Reset garden</button>
      </div>
    </dialog>
    <dialog ref={dialog}>
      <h2>Grow your garden</h2>
      <p>Tap New and save a task to add a fruit. Each tree holds up to five fruits. Its leaves turn pink when full. If you have several trees, tap a tree first. Tap an apple to edit its task. Choose Complete to drop the fruit 1–2 tiles away. Grass grows a random flower and water grows a lotus. Flowers grow every hour and bloom fully after four hours, even while you’re away.</p>
      <p>Tap the active tool to deselect it. With no tool selected, tap grass to plant a seed, then tap it four times to grow a sunflower.</p>
      <p>If no trees remain, tap grass with no tool selected to replace one. Use Grass to turn paths and empty ponds back into lawn. Use Clear to remove plants. Rotate the garden to reach hidden blocks.</p>
      <p>Your garden saves on this device.</p>
      {previousBoard && <p><button onClick={()=>{
        setSelected(null)
        setBoard(previousBoard)
        dialog.current?.close()
      }}>Sample Garden</button></p>}
      <div className="reset-actions">
        <button className="reset" aria-haspopup="dialog" onClick={()=>resetDialog.current?.showModal()}>
          <Icon name="Reset"/>Reset
        </button>
        <button onClick={()=>dialog.current?.close()}>Got it</button>
      </div>
    </dialog>
  </main>
}
