import type { Fruit } from './fruits'
import { createBoard } from './garden'

export type Task = {title:string, body:string, priority:string, color:string}
export type GardenSave = {
  flowerNames?:Record<number,string>
  treeFruits?:Record<number,Fruit>
  groupNames?:Record<number,string>
  manualFlowers?:{day:string,count:number}
  board:string[]
  previousBoard:string[] | null
  slots:Record<number,number[]>
  tasks:Record<string,Task>
  legacyStage:string | null
}

export function taskKey(id:number,index:number){
  return 'fruit-task-'+id+(index ? '-'+index : '')
}

const storeName='gardens'
const saveKey='current'
const legacyKeys=['garden-board-v2','garden-board','garden-stage','fruit-slots','fruit-counts']
const taskPattern=/^fruit-task-\d+(-\d+)?$/

function importLegacy(entries:Map<string,string>):GardenSave{
  function board(key:string){
    const value=entries.get(key)
    if(!value)return null
    const tiles=JSON.parse(value)
    if(!Array.isArray(tiles)||tiles.length!==49||!tiles.every(tile=>typeof tile==='string')){
      throw new Error('Invalid saved garden')
    }
    return tiles
  }
  const counts:Record<string,number>=JSON.parse(entries.get('fruit-counts') ?? '{}')
  const slots=entries.has('fruit-slots') ? JSON.parse(entries.get('fruit-slots')!) :
    Object.fromEntries(Object.entries(counts).map(([id,length])=>
      [id,Array.from({length},(_,i)=>i)]))
  const tasks:GardenSave['tasks']={}
  for(const [key,value] of entries){
    if(taskPattern.test(key))tasks[key]=JSON.parse(value)
  }
  return {
    board:board('garden-board-v2') ?? createBoard(),
    previousBoard:board('garden-board'),
    legacyStage:entries.get('garden-stage') ?? null,
    slots,tasks,
  }
}

function committed(transaction:IDBTransaction){
  return new Promise<void>((resolve,reject)=>{
    transaction.oncomplete=()=>resolve()
    transaction.onabort=()=>reject(transaction.error ?? new Error('Database transaction cancelled'))
  })
}

export async function openGarden(){
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('Task Garden',1)
    request.onupgradeneeded=()=>request.result.createObjectStore(storeName)
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>resolve(request.result)
  })
  db.onversionchange=()=>db.close()

  // Serialize first launch across tabs. Only the first reader imports the legacy save.
  const tx=db.transaction(storeName,'readwrite')
  const store=tx.objectStore(storeName)
  const request=store.get(saveKey)
  const legacy=new Map<string,string>()
  let initial:GardenSave
  request.onsuccess=()=>{
    initial=request.result
    if(initial)return
    try{
      for(const key of Object.keys(localStorage)){
        if(legacyKeys.includes(key)||taskPattern.test(key)){
          const value=localStorage.getItem(key)
          if(value!==null)legacy.set(key,value)
        }
      }
      initial=importLegacy(legacy)
      store.add(initial,saveKey)
    }catch(error){
      console.error(error)
      tx.abort()
    }
  }
  await committed(tx)
  // Never delete the old copy until IndexedDB confirms the whole save committed.
  for(const [key,value] of legacy){
    if(localStorage.getItem(key)===value)localStorage.removeItem(key)
  }

  async function save(data:GardenSave){
    // A single snapshot keeps task completion, fruit removal and planting atomic.
    const write=db.transaction(storeName,'readwrite')
    write.objectStore(storeName).put(data,saveKey)
    write.commit?.()
    await committed(write)
  }
  return {initial:initial!,save}
}
