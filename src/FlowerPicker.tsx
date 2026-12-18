import { useEffect, useRef, useState } from 'react'
import { taskFlowers } from './garden'

function Bloom({name}:{name:string}){
  function petals(count:number,color:string,width:number,length:number,offset:number){
    return Array.from({length:count},(_,i)=>
      <ellipse key={i} cx="16" cy={16-offset} rx={width} ry={length}
        fill={color} transform={`rotate(${360*i/count} 16 16)`}/>
    )
  }
  function head(){
    switch(name){
      case 'Rose':return <>
        {petals(7,'#bd143b',7,7,8)}
        {petals(5,'#f53659',5,6,5)}
        <path d="M10 16q7-10 12-1t-8 4q-2-5 4-3" fill="none" stroke="#ff98a0" strokeWidth="2"/>
      </>
      case 'Tulip':return <>
        <path d="M16 30V18M16 30Q6 30 4 20Q14 21 16 30" stroke="#478b38" fill="#75b842" strokeWidth="2"/>
        <path d="M5 5L12 10L16 2L20 10L27 5Q28 23 16 23T5 5" fill="#f33260"/>
        <path d="M6 7Q19 11 17 22Q7 22 6 7" fill="#ff8196"/>
      </>
      case 'Daffefil':
      case 'Daffodil':return <>
        {petals(6,'#ffe844',5,8,7)}
        {petals(8,'#ffa51c',3,4,4)}
        <circle cx="16" cy="16" r="4" fill="#d9640b"/>
      </>
      case 'Poppy':return <>
        {petals(4,'#e82c18',9,8,7)}
        {petals(4,'#ff5934',6,5,5)}
        <circle cx="16" cy="16" r="5" fill="#382538"/>
      </>
      case 'Chives':return <>
        {petals(11,'#9041b5',3,5,10)}
        {petals(9,'#c182ed',3,5,6)}
        {petals(5,'#edd0ff',2,3,2)}
      </>
      case 'Bluebonnet':
      case 'Blue Bonnet':return <>
        <path d="M16 31V5" stroke="#468446" strokeWidth="2"/>
        {[0,1,2,3,4].map(i=><g key={i} transform={`translate(16 ${5+i*5}) scale(${.45+i*.14})`}
          fill={['#eef1ff','#97abff','#6178f7','#4052df','#3245ba'][i]}>
          <ellipse cx="-5" rx="7" ry="4" transform="rotate(20)"/>
          <ellipse cx="5" rx="7" ry="4" transform="rotate(-20)"/>
        </g>)}
      </>
      case 'Lotus':return <>{petals(9,'#ff74ad',4,8,7)}{petals(7,'#ffc2de',3,6,4)}</>
      case 'Lily':
      case 'Daisy':return <>
        {petals(name==='Lily'?6:12,'white',name==='Lily'?5:2.8,7,8)}
        <circle cx="16" cy="16" r="5" fill="#ffb81c"/>
      </>
      default:return <>
        {petals(14,'#ffbf05',3,6,9)}
        <circle cx="16" cy="16" r="8" fill="#79391e"/>
        {petals(8,'#a85722',1,1,5)}
      </>
    }
  }
  return <svg viewBox="0 0 32 32" aria-hidden="true">{head()}</svg>
}

export function FlowerPicker({initial,disabled}:{initial?:string,disabled?:boolean}){
  if(disabled)return <label className="preview-picker">Flower
    <button className="fixed-choice" type="button" disabled>
      {initial && <Bloom name={initial}/>}{initial}
    </button>
  </label>
  const options=initial && !taskFlowers.includes(initial) ? [initial,...taskFlowers] : taskFlowers
  return <PreviewPicker label="Flower" initial={initial ?? options[0]} options={options}
    preview={name=><Bloom name={name}/>}/>
}

export function PreviewPicker<T extends string>({label,initial,options,preview,onChange}:{
  label:string
  initial:T
  options:T[]
  preview:(name:T)=>React.ReactNode
  onChange?:(name:T)=>void
}){
  const [choice,setChoice]=useState(initial)
  const picker=useRef<HTMLDetailsElement>(null)
  function choose(name:T){
    setChoice(name)
    onChange?.(name)
  }
  function close(){
    const menu=picker.current!
    menu.open=false
    menu.querySelector('summary')?.focus()
  }
  useEffect(()=>{
    const menu=picker.current!
    function dismiss(event:Event){
      if(event.target instanceof HTMLDialogElement)return
      if(!menu.contains(event.target as Node))menu.open=false
    }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('focusin',dismiss)
    return ()=>{
      document.removeEventListener('pointerdown',dismiss)
      document.removeEventListener('focusin',dismiss)
    }
  },[])
  return <div className="preview-picker">
    {label}
    <details ref={picker} onKeyDown={event=>{
      if(event.key==='Escape' && picker.current?.open){
        event.preventDefault()
        close()
      }
    }}>
      <summary aria-label={label+': '+choice}>{preview(choice)}{choice}</summary>
      <div role="radiogroup" aria-label={label}>
        {options.map(name=><label key={name} onClick={event=>{
          if(event.target instanceof HTMLInputElement)return
          event.preventDefault()
          choose(name)
          close()
        }}>
          <input type="radio" name={label.toLowerCase()} value={name} checked={choice===name}
            onChange={()=>choose(name)} onClick={event=>{if(event.detail)close()}}
            onKeyDown={event=>{
              if(event.key==='Enter'){
                event.preventDefault()
                close()
              }
            }}/>
          {preview(name)}{name}
        </label>)}
      </div>
    </details>
  </div>
}
