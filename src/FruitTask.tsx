import { useRef, useState } from 'react'

const initialTask = {
  title: 'Your first task',
  body: 'Add more tasks. Grow your gartden by ompleting tasks. Be sure to keep your garden looking beautiful. Enjoy!',
  priority: 'Medium',
  color: '#ed3038',
}

function Apple({color}:{color:string}){
  return <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 19Q25 10 19 5" fill="none" stroke="#68391f" strokeWidth="4" strokeLinecap="round"/>
    <path d="M24 14Q24 3 39 3Q37 15 24 14" fill="#b8ef47" stroke="#367030" strokeWidth="2"/>
    <path d="M24 16C8 7 -1 25 10 40Q15 47 24 44Q33 47 38 40C49 25 40 7 24 16Z" fill={color} stroke="#531e24" strokeWidth="2"/>
    <path d="M7 29Q24 47 41 25Q38 46 24 43Q10 46 7 29" fill="#36072b" opacity=".18"/>
    <path d="M12 26Q13 20 18 20" stroke="white" strokeWidth="4" opacity=".85" fill="none" strokeLinecap="round"/>
  </svg>
}

export function FruitTask({id,index,onSelect,onComplete}:{
  id:number
  index:number
  onSelect:()=>void
  onComplete:(button:HTMLButtonElement)=>boolean
}){
  const key = 'fruit-task-' + id + (index ? '-'+index : '')
  const [task,setTask] = useState<typeof initialTask>(() => {
    const saved = localStorage.getItem(key)
    if(saved) return JSON.parse(saved)
    return index ? {...initialTask,title:'New task '+(index+1),body:''} : initialTask
  })
  const [draft,setDraft] = useState(task)
  const fruit = useRef<HTMLButtonElement>(null)
  const [blocked,setBlocked] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button ref={fruit} className="fruit" data-index={index} data-color={task.color} aria-label={'Open task: '+task.title}
      title={task.title} onClick={()=>{
        setBlocked(false)
        onSelect()
        setDraft(task)
        dialog.current?.showModal()
      }}/>
    <dialog ref={dialog} className="task" aria-label="Fruit task"
      onClick={event=>{
        if(event.target !== event.currentTarget) return
        const {left,right,top,bottom} = event.currentTarget.getBoundingClientRect()
        const {clientX:x,clientY:y} = event
        if(x < left || x > right || y < top || y > bottom) event.currentTarget.close()
      }}>
      <form onSubmit={event=>{
        event.preventDefault()
        const next = {...draft,title:draft.title.trim()}
        localStorage.setItem(key,JSON.stringify(next))
        setTask(next)
        dialog.current?.close()
      }}>
        <h2><Apple color={draft.color}/>Fruit task</h2>
        <label>Title
          <input required pattern=".*\S.*" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/>
        </label>
        <label>Body
          <textarea rows={4} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/>
        </label>
        <div>
          <label>Priority
            <select value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value})}>
              {['Low','Medium','High','Critical'].map(level=><option key={level}>{level}</option>)}
            </select>
          </label>
          <label>Color
            <input type="color" value={draft.color} onChange={e=>setDraft({...draft,color:e.target.value})}/>
          </label>
        </div>
        <div>
          <button type="button" onClick={()=>dialog.current?.close()}>Cancel</button>
          <button type="submit">Save task</button>
        </div>
        {blocked && <small role="alert">Clear a tile 1–2 tiles from the tree, then complete this task.</small>}
        <button type="button" className="complete" onClick={()=>{
          if(!onComplete(fruit.current!)){
            setBlocked(true)
            return
          }
          localStorage.removeItem(key)
          dialog.current?.close()
        }}>Complete</button>
      </form>
    </dialog>
  </>
}
