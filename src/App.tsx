import { useState } from 'react'

const stages = ['Seed', 'Sprout', 'Seedling', 'Bud', 'In bloom']

function App() {
  const [stage, setStage] = useState(() => {
    const saved = Number(localStorage.getItem('garden-stage'))
    return stages[saved] ? saved : 0
  })
  const blooming = stage === stages.length - 1

  function tend() {
    const next = blooming ? 0 : stage + 1
    setStage(next)
    localStorage.setItem('garden-stage', String(next))
  }

  return (
    <main>
      <header><img src="/favicon.svg" width="36" alt="" /> Pocket Garden</header>
      <section>
        <svg viewBox="0 0 400 290" aria-hidden="true">
          <rect width="400" height="290" fill="#cbeae6"/>
          <circle cx="315" cy="61" r="32" fill="#ffcf58"/>
          <path fill="white" d="M38 69a16 16 0 0 1 17-17 24 24 0 0 1 47 0 18 18 0 0 1 21 17Z"/>
          <path fill="#94bf83" d="M0 168Q94 83 270 189H0Z"/>
          <path fill="#77aa78" d="M110 199Q310 96 400 151V210H110Z"/>
          <path fill="#c4db89" d="M0 177Q200 158 400 177V290H0Z"/>
          <ellipse cx="200" cy="252" rx="80" ry="10" fill="#a2c271"/>
          <path fill="#df774e" d="M144 184H256L242 246Q241 253 233 253H167Q159 253 158 246Z"/>
          <ellipse fill="#684131" cx="200" cy="180" rx="62" ry="13"/>
          {stage === 0 ? <ellipse fill="#efbc77" cx="200" cy="174" rx="9" ry="12"/> :
            <g transform={'translate(200 182) scale(' + (0.28 + stage * 0.18) + ')'}>
              <path stroke="#287147" strokeWidth="8" d="M0 0V-98"/>
              <path fill="#287147" d="M0-41Q-54-39-59-85Q-10-88 0-41"/>
              <path fill="#40975c" d="M0-60Q55-60 53-105Q7-105 0-60"/>
              {stage === 3 && <ellipse cy="-110" rx="17" ry="23" fill="#669d36"/>}
              {blooming && <g transform="translate(0 -115)">
                {Array.from({length: 12}, (_, i) =>
                  <ellipse key={i} transform={`rotate(${30*i})`} cy="-30" rx="12" ry="21" fill="#ffbd2e"/>)}
                <circle r="24" fill="#754630"/>
              </g>}
            </g>}
          <rect x="136" y="184" width="128" height="21" rx="6" fill="#ff9966"/>
          <path stroke="#633728" strokeWidth="5" strokeLinecap="round" fill="none" d="M181 220v3m38-3v3m-26 4q7 9 14 0"/>
        </svg>
        <div aria-live="polite">{stages[stage]} · {stage + 1} of {stages.length}</div>
        <h1>Sunflower</h1>
        <button onClick={tend}>{blooming ? 'Plant another seed' : 'Water sunflower'}</button>
      </section>
    </main>
  )
}

export default App
