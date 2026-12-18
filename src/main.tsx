import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { openGarden } from './database'

const root=createRoot(document.getElementById('root')!)
async function start(){
  try{
    const database=await openGarden()
    root.render(<StrictMode><App {...database}/></StrictMode>)
  }catch(error){
    console.error(error)
    document.getElementById('garden-loading')?.remove()
    root.render(<main><dialog open>
      <h2>Couldn’t open your garden</h2>
      <p>Check that your browser allows site storage, then try again.</p>
      <button onClick={()=>location.reload()}>Retry</button>
    </dialog></main>)
  }
}
void start()
