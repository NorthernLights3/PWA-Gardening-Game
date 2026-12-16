import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { FruitTask } from './FruitTask'
import { isTree, garden, createBoard, stages, tools, type Tool } from './garden'

const icons = {
  New:<><path fill="#65bd49" d="M20 34V21Q5 23 4 8Q20 7 20 21Q20 4 36 5Q36 21 20 21"/><path fill="#c88047" d="M5 35Q8 27 16 28Q22 22 28 29Q34 29 36 35Z"/></>,
  Water:<path fill="#57bcff" d="M20 3C16 11 7 18 7 25A13 13 0 0 0 33 25C33 18 24 11 20 3Z M13 25Q13 30 18 31" />,
  Tree:<><path fill="#bb7440" d="M17 22H23L24 36H16Z"/><path fill="#79ce48" d="M20 25C6 32 0 18 9 13C9 0 30 0 30 13C40 18 33 32 20 25Z"/></>,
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
const boardKey = 'garden-board-v2'

function readBoard(key:string):string[] | null {
  const saved = localStorage.getItem(key)
  if(!saved) return null
  try {
    const tiles = JSON.parse(saved)
    return Array.isArray(tiles) && tiles.length === 49 &&
      tiles.every(tile => typeof tile === 'string') ? tiles : null
  } catch {
    return null
  }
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

function Weekday(){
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
  return <span className="weekday">{weekday} {date}</span>
}

export default function App(){
  const [previousBoard]=useState(()=>readBoard('garden-board'))
  const [board,setBoard]=useState(()=>readBoard(boardKey) ?? createBoard())
  const [tool,setTool]=useState<Exclude<Tool,'New'> | null>(null)
  const [selected,setSelected]=useState<number | null>(null)
  const [counts,setCounts]=useState<Record<number,number>>(()=>
    JSON.parse(localStorage.getItem('fruit-counts') ?? '{}')
  )
  const trees=board.flatMap((kind,id)=>isTree(kind) ? [id] : [])
  const target=trees.length===1 ? trees[0] : selected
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
    for(const key of Object.keys(localStorage)){
      if(/^fruit-task-\d+(-\d+)?$/.test(key))localStorage.removeItem(key)
    }
    setCounts({})
    setSelected(null)
    setTool(null)
    setNotice('')
    // Remount tasks even if the new tree occupies a previously used tile.
    setGeneration(value=>value+1)
    setBoard(createBoard())
    resetDialog.current?.close()
  }
  function selectTree(id:number){
    setSelected(id)
    setTool(null)
    setNotice('')
  }
  function addFruit(){
    if(target===null)return
    setTool(null)
    setCounts(current=>({...current,[target]:(current[target] ?? 1)+1}))
    tell('Fruit added! Tap it to edit the task.')
  }
  useEffect(()=>{
    localStorage.setItem('fruit-counts',JSON.stringify(counts))
  },[counts])
  const act=useEffectEvent((id:number)=>{
    const kind=board[id]
    if(isTree(kind) && tool!=='Clear'){
      selectTree(id)
      return
    }
    let next:string
    if(tool==='Water'){
      if(!stages[Number(kind)])return tell('Water a planted seed or sprout')
      if(kind==='4')return tell('Already in bloom!')
      next=String(Number(kind)+1)
      tell(stages[Number(next)]+' · '+(Number(next)+1)+' of 5')
    }else if(tool==='Clear')next='grass'
    else if(kind!=='grass')return tell('Clear this block first')
    else if(tool==='Tree')next=['tree','apple','pink'][Math.floor(Math.random()*3)]
    else if(tool===null){
      next='0'
      tell('Seed planted! Use Water to grow it.')
    }else next=tool.toLowerCase()
    if(next!==kind){
      if(isTree(kind) || isTree(next))setSelected(null)
      setBoard(board.with(id,next))
    }
  })
  useEffect(()=>{
    const instance=garden(canvas.current!,id=>act(id))
    game.current=instance
    return ()=>{instance.dispose();clearTimeout(timer.current)}
  },[])
  useEffect(()=>{
    game.current?.update(board)
    localStorage.setItem(boardKey,JSON.stringify(board))
  },[board])
  return <main>
    <div className="sky" aria-hidden="true">
      <div className="clouds far"><i/><i/><i/></div>
      <div className="clouds near"><i/><i/><i/></div>
    </div>
    <header>
      <h1>
        <button type="button" title="Help" aria-label="Task Garden help" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>
          <Icon name="New"/><span>Task Garden</span>
        </button>
      </h1>
      <Weekday/>
      <button className="action reset" aria-label="Reset" title="Reset garden" aria-haspopup="dialog"
        onClick={()=>resetDialog.current?.showModal()}>
        <Icon name="Reset"/><span>Reset</span>
      </button>
      <AppActions tell={tell}/>
    </header>
    <canvas ref={canvas} aria-label="7 by 7 garden. Choose a tool and tap a block."/>
    {trees.map(id=>{
      const count=counts[id] ?? 1
      return <div key={generation+"-"+id} data-tree={id} data-count={count} className={selected===id ? 'canopy selected' : 'canopy'}>
        {Array.from({length:count},(_,index)=>
          <FruitTask key={index} id={id} index={index} onSelect={()=>selectTree(id)}/>
        )}
      </div>
    })}
    <footer>
      <output>{notice}</output>
      <button aria-label="Rotate left" onClick={()=>game.current?.rotate(-1)}><Icon name="Rotate"/></button>
      <nav aria-label="Garden tools">
        {tools.map(name=>name==='New' ?
          <button key={name} disabled={target===null} onClick={addFruit}
            title={target!==null ? 'Add a fruit' : trees.length ? 'Select a tree first' : 'Plant a tree first'}>
            <Icon name={name}/>{name}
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
      <p>Tap New to add a fruit. If you have several trees, tap a tree first. Tap an apple to edit its task, priority and color.</p>
      <p>Tap the active tool to deselect it. With no tool selected, tap grass to plant a seed, then water it four times to grow a sunflower.</p>
      <p>Add trees, paths and ponds, or use Clear to turn a block back into grass. Rotate the garden to reach hidden blocks.</p>
      <p>Your garden saves on this device.</p>
      {previousBoard && <p><button onClick={()=>{
        setSelected(null)
        setBoard(previousBoard)
        dialog.current?.close()
      }}>Restore previous garden</button></p>}
      <button onClick={()=>dialog.current?.close()}>Got it</button>
    </dialog>
  </main>
}
