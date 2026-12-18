import { useEffect, useRef, useState } from 'react'
import { bloomDesigns, bluebonnetColors, flowerSpecies, taskFlowers } from './garden'

function Bloom({name}:{name:string}){
  const species=flowerSpecies(name)
  function head(){
    if(species==='Tulip')return <>
      <path d="M16 30V18M16 30Q6 30 4 20Q14 21 16 30" stroke="#478b38" fill="#75b842" strokeWidth="2"/>
      <path d="M5 5L12 10L16 2L20 10L27 5Q28 23 16 23T5 5" fill="#f33260"/>
      <path d="M6 7Q19 11 17 22Q7 22 6 7" fill="#ff8196"/>
    </>
    if(species==='Bluebonnet')return <>
      <path d="M16 31V5" stroke="#468446" strokeWidth="2"/>
      {bluebonnetColors.map((color,i)=><g key={i} transform={`translate(16 ${5+i*5}) scale(${.45+i*.14})`}
        fill={color}>
        <ellipse cx="-5" rx="7" ry="4" transform="rotate(20)"/>
        <ellipse cx="5" rx="7" ry="4" transform="rotate(-20)"/>
      </g>)}
    </>
    const {rings,center}=bloomDesigns[species] ?? bloomDesigns.Sunflower
    return <>
      {rings.map(([count,color,width,length,offset])=><g key={color} fill={color}>
        {Array.from({length:count},(_,i)=>
          <ellipse key={i} cx="16" cy={16-offset} rx={width} ry={length}
            transform={`rotate(${360*i/count} 16 16)`}/>
        )}
      </g>)}
      {center && <circle cx="16" cy="16" r={center[0]} fill={center[1]}/>}
      {species==='Rose' && <path d="M10 16q7-10 12-1t-8 4q-2-5 4-3" fill="none" stroke="#ff98a0" strokeWidth="2"/>}
    </>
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
