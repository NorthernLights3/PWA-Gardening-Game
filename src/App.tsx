import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { garden, initial, stages, tools, type Tool } from './garden'

const icons = {
  Plant:<><path fill="#65bd49" d="M20 34V21Q5 23 4 8Q20 7 20 21Q20 4 36 5Q36 21 20 21"/><path fill="#c88047" d="M5 35Q8 27 16 28Q22 22 28 29Q34 29 36 35Z"/></>,
  Water:<path fill="#57bcff" d="M20 3C16 11 7 18 7 25A13 13 0 0 0 33 25C33 18 24 11 20 3Z M13 25Q13 30 18 31" />,
  Tree:<><path fill="#bb7440" d="M17 22H23L24 36H16Z"/><path fill="#79ce48" d="M20 25C6 32 0 18 9 13C9 0 30 0 30 13C40 18 33 32 20 25Z"/></>,
  Path:<path fill="#edbb72" d="M14 5H26L28 11H12ZM11 15H29L32 22H8ZM7 26H33L37 35H3Z"/>,
  Pond:<><ellipse fill="#57d7eb" cx="20" cy="24" rx="17" ry="10"/><path fill="#8bd64c" d="M21 19L32 15C29 6 9 9 10 17Q11 25 31 21Z"/></>,
  Clear:<><path fill="#ce8546" d="M10 28L31 4L36 8L14 32Z"/><path fill="#bfced5" d="M4 36Q3 26 12 19L23 29Q15 38 4 36Z"/></>,
  Undo:<path d="M5 18L15 8M5 18L15 28M6 18H24Q35 18 34 31"/>,
  Help:<path d="M12 14C12 2 34 5 27 17Q20 21 20 24M20 32V31"/>,
  Rotate:<path d="M28 11C47 20 25 36 8 25M9 15L6 25L16 30M16 10L17 10M8 13L9 13"/>,
}
function Icon({name}:{name:keyof typeof icons}){
  return <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={tools.includes(name as Tool)?2.3:4} strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}
function savedBoard(){
  const saved=localStorage.getItem('garden-board')
  if(saved)return JSON.parse(saved) as string[]
  const board=initial.slice()
  const old=localStorage.getItem('garden-stage')
  if(old && stages[Number(old)])board[31]=old
  return board
}

export default function App(){
  const [history,setHistory]=useState(()=>[savedBoard()])
  const board=history[history.length-1]
  const [tool,setTool]=useState<Tool>('Plant')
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
  const act=useEffectEvent((id:number)=>{
    const kind=board[id]
    let next:string
    if(tool==='Water'){
      if(!stages[Number(kind)])return tell('Water a planted seed or sprout')
      if(kind==='4')return tell('Already in bloom!')
      next=String(Number(kind)+1)
      tell(stages[Number(next)]+' · '+(Number(next)+1)+' of 5')
    }else if(tool==='Clear')next='grass'
    else if(kind!=='grass')return tell('Clear this block first')
    else if(tool==='Tree')next=['tree','apple','pink'][Math.floor(Math.random()*3)]
    else if(tool==='Plant'){
      next='0'
      tell('Seed planted! Use Water to grow it.')
    }else next=tool.toLowerCase()
    if(next!==kind)setHistory([...history.slice(-49),board.with(id,next)])
  })
  useEffect(()=>{
    const instance=garden(canvas.current!,id=>act(id))
    game.current=instance
    return ()=>{instance.dispose();clearTimeout(timer.current)}
  },[])
  useEffect(()=>{
    game.current?.update(board)
    localStorage.setItem('garden-board',JSON.stringify(board))
  },[board])
  return <main>
    <div className="sky">{Array.from({length:6},(_,i)=><i key={i}/>)}</div>
    <header>
      <h1><Icon name="Plant"/>Pocket Garden</h1>
      <button aria-label="Undo" title="Undo" disabled={history.length===1} onClick={()=>{setHistory(history.slice(0,-1));setNotice('')}}><Icon name="Undo"/></button>
      <button aria-label="Help" onClick={()=>dialog.current?.showModal()}><Icon name="Help"/></button>
    </header>
    <canvas ref={canvas} aria-label="7 by 7 garden. Choose a tool and tap a block."/>
    <footer>
      <output>{notice}</output>
      <button aria-label="Rotate left" onClick={()=>game.current?.rotate(-1)}><Icon name="Rotate"/></button>
      <nav aria-label="Garden tools">{tools.map(name=><button key={name} aria-pressed={tool===name} onClick={()=>{setTool(name);setNotice('')}}><Icon name={name}/>{name}</button>)}</nav>
      <button aria-label="Rotate right" onClick={()=>game.current?.rotate(1)}><Icon name="Rotate"/></button>
    </footer>
    <dialog ref={dialog}>
      <h2>Grow your garden</h2>
      <p>Pick a tool, then tap a grass block. Plant a seed and water it four times to grow a sunflower.</p>
      <p>Add trees, paths and ponds, or use Clear to turn a block back into grass. Rotate the garden to reach hidden blocks.</p>
      <p>Your garden saves on this device. Undo steps back through this session’s changes.</p>
      <button onClick={()=>dialog.current?.close()}>Got it</button>
    </dialog>
  </main>
}
