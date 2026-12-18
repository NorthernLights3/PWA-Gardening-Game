import { fruitColors, type Fruit } from './fruits'
import { FlowerPicker } from './FlowerPicker'
import type { Task } from './database'
import { useLayoutEffect, useRef, useState } from 'react'
import { initialTask, fruitTaskDetails } from './taskDefaults'

export function Apple({color}:{color:string}){
  return <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 19Q25 10 19 5" fill="none" stroke="#68391f" strokeWidth="4" strokeLinecap="round"/>
    <path d="M24 14Q24 3 39 3Q37 15 24 14" fill="#b8ef47" stroke="#367030" strokeWidth="2"/>
    <path d="M24 16C8 7 -1 25 10 40Q15 47 24 44Q33 47 38 40C49 25 40 7 24 16Z" fill={color} stroke="#531e24" strokeWidth="2"/>
    <path d="M7 29Q24 47 41 25Q38 46 24 43Q10 46 7 29" fill="#36072b" opacity=".18"/>
    <path d="M12 26Q13 20 18 20" stroke="white" strokeWidth="4" opacity=".85" fill="none" strokeLinecap="round"/>
  </svg>
}

export function FruitIcon({name,color=fruitColors[name]}:{name:Fruit,color?:string}){
  if(name==='Apple')return <Apple color={color}/>
  return <svg viewBox="0 0 48 48" aria-hidden="true" stroke="#674029" strokeWidth="2" strokeLinejoin="round">
    {name!=='Coconut' && <>
      <path d="M23 15Q25 8 21 3" fill="none" strokeWidth="3"/>
      <path d="M24 11Q26 1 38 4Q36 13 24 11Z" fill="#94cf42" stroke="#397238"/>
    </>}
    {name==='Orange' && <circle cx="24" cy="28" r="17" fill={color}/>}
    {name==='Lemon' && <path d="M4 27Q10 23 11 20Q19 9 33 16L42 17L44 23Q40 25 39 31Q30 44 15 38L6 36Z" fill={color}/>}
    {name==='Pear' && <path d="M24 10C14 10 19 19 11 26C1 39 14 45 24 45S47 39 37 26C29 19 34 10 24 10Z" fill={color}/>}
    {name==='Coconut' && <>
      <ellipse cx="24" cy="25" rx="18" ry="20" fill={color}/>
      <path d="M19 6Q4 28 21 44M30 7Q44 29 28 44" fill="none" stroke="#64341f" opacity=".5"/>
      <g fill="#492814"><circle cx="21" cy="14" r="2"/><circle cx="28" cy="14" r="2"/><circle cx="24" cy="20" r="2"/></g>
    </>}
    <path d="M13 31Q14 27 17 25" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" opacity=".65"/>
  </svg>
}

export function FruitTask({fruitType="Apple",saved,index,onSave,onSelect,onComplete}:{
  fruitType?:Fruit
  saved?:Task
  onSave:(task:Task)=>void
  index:number
  onSelect:()=>void
  onComplete:(button:HTMLButtonElement)=>boolean
}){
  const task=fruitTaskDetails(saved,index)
  const [editing,setEditing]=useState(false)
  const fruit=useRef<HTMLButtonElement>(null)
  return <>
    <button ref={fruit} className="fruit" data-fruit={fruitType} data-index={index} data-color={task.color} aria-label={'Open task: '+task.title}
      title={task.title} onClick={()=>{
        onSelect()
        setEditing(true)
      }}/>
    {editing && <TaskDialog fruitType={fruitType} task={task} onSave={onSave} onClose={()=>setEditing(false)}
      onComplete={()=>onComplete(fruit.current!)}/>}
  </>
}

export function TaskDialog({fruitType="Apple",basic,flower,task,onSave,onClose,onComplete}:{
  fruitType?:Fruit
  basic?:boolean
  flower?:string
  task?:Task
  onSave:(task:Task,flower?:string)=>void
  onClose:()=>void
  onComplete?:()=>boolean
}){
  const [draft,setDraft]=useState(task ?? {...initialTask,color:fruitColors[fruitType],title:'',body:''})
  const [blocked,setBlocked]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const heading=basic ? 'Flower (simple task)' : task ? 'Fruit task' : 'New Fruit (grouped task)'
  useLayoutEffect(()=>{dialog.current?.showModal()},[])
  return <dialog ref={dialog} className="task" aria-label={heading} onClose={onClose}
      onClick={event=>{
        if(event.target !== event.currentTarget) return
        const {left,right,top,bottom} = event.currentTarget.getBoundingClientRect()
        const {clientX:x,clientY:y} = event
        if(x < left || x > right || y < top || y > bottom) event.currentTarget.close()
      }}>
      <form onSubmit={event=>{
        event.preventDefault()
        const next = {...draft,title:draft.title.trim()}
        const choice=new FormData(event.currentTarget).get('flower')
        onSave(next,typeof choice==='string' ? choice : undefined)
        dialog.current?.close()
      }}>
        <h2>{!basic && <FruitIcon name={fruitType} color={draft.color}/>}{heading}</h2>
        <label>Title
          <input required pattern=".*\S.*" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/>
        </label>
        <label>Body
          <textarea rows={4} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/>
        </label>
        {basic ? <FlowerPicker initial={flower} disabled={!!task}/> : task && <div>
          <label>Priority
            <select value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value})}>
              {['Low','Medium','High','Critical'].map(level=><option key={level}>{level}</option>)}
            </select>
          </label>
          <label>Color
            <input type="color" value={draft.color} onChange={e=>setDraft({...draft,color:e.target.value})}/>
          </label>
        </div>}
        <div>
          <button type="button" onClick={()=>dialog.current?.close()}>Cancel</button>
          <button type="submit">Save task</button>
        </div>
        {blocked && <small role="alert">Clear a tile 1–2 tiles from the tree, then complete this task.</small>}
        {onComplete && <button type="button" className="complete" onClick={()=>{
          if(!onComplete()){
            setBlocked(true)
            return
          }
          dialog.current?.close()
        }}>Complete</button>}
      </form>
    </dialog>
}
