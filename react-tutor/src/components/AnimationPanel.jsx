import React, { useEffect, useMemo, useRef, useState } from 'react'

// Simple, self-contained animations to visualize key quantum concepts without external videos.
// Supported IDs: 'wavefunction-collapse', 'grovers-demo', 'dual-bloch-spheres'

function WavefunctionCollapse(){
  // Pulsing superposition blob that collapses into 0 or 1 indicator on click
  const [collapsed, setCollapsed] = useState(null) // null | 0 | 1
  const [pulse, setPulse] = useState(0)
  useEffect(()=>{
    if(collapsed!=null) return
    const id = setInterval(()=> setPulse(p=> (p+1)%100), 60)
    return ()=> clearInterval(id)
  }, [collapsed])
  const radius = 40 + 6*Math.sin(pulse/100*Math.PI*2)
  return (
    <div className="flex flex-col items-center gap-3">
      <svg width="280" height="140" viewBox="0 0 280 140">
        <defs>
          <radialGradient id="wfPulse" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.9"/>
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2"/>
          </radialGradient>
        </defs>
        {/* 0 and 1 poles */}
        <circle cx="60" cy="70" r="10" fill="#0ea5e9"/>
        <text x="60" y="75" textAnchor="middle" fill="#e2e8f0" fontSize="10">|0⟩</text>
        <circle cx="220" cy="70" r="10" fill="#22c55e"/>
        <text x="220" y="75" textAnchor="middle" fill="#e2e8f0" fontSize="10">|1⟩</text>

        {/* superposition cloud */}
        {collapsed==null && (
          <g>
            <circle cx="140" cy="70" r={radius} fill="url(#wfPulse)" />
            <text x="140" y="74" textAnchor="middle" fill="#bfdbfe" fontSize="12">superposition</text>
          </g>
        )}

        {/* collapsed indicator */}
        {collapsed!=null && (
          <g>
            <line x1="60" y1="70" x2="220" y2="70" stroke="#64748b" strokeDasharray="4 4" />
            <circle cx={collapsed===0?60:220} cy="70" r="22" fill={collapsed===0?'#0284c7':'#16a34a'} />
            <text x={collapsed===0?60:220} y="75" textAnchor="middle" fill="#e2e8f0" fontSize="12">{collapsed===0?'0':'1'}</text>
          </g>
        )}
      </svg>
      <div className="text-sm text-slate-300">
        {collapsed==null ? 'Click Measure to collapse the state.' : `Collapsed to ${collapsed}. Click Reset to try again.`}
      </div>
      <div className="flex gap-2">
        <button className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500" onClick={()=> setCollapsed(Math.random()<0.5?0:1)}>Measure</button>
        <button className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600" onClick={()=> setCollapsed(null)}>Reset</button>
      </div>
    </div>
  )
}

function GroversDemo(){
  // Simple amplitude amplification bars
  const [iter, setIter] = useState(0)
  const N = 8
  const markedIndex = 3
  const amplitudes = useMemo(()=>{
    // not exact math; illustrative growth of target probability over iterations
    const base = Array(N).fill(1/N)
    for(let k=0;k<iter;k++){
      base[markedIndex] = Math.min(1, base[markedIndex] * 1.8)
      const rest = (1 - base[markedIndex]) / (N-1)
      for(let i=0;i<N;i++) if(i!==markedIndex) base[i] = rest
    }
    return base
  }, [iter])
  return (
    <div>
      <div className="flex gap-1 items-end h-40 p-2 bg-slate-900 rounded border border-slate-800">
        {amplitudes.map((p,i)=> (
          <div key={i} className="flex flex-col items-center" style={{ width: 100/N }}>
            <div style={{ height: `${p*100}%`, width: '20px', background: i===markedIndex?'#22c55e':'#64748b', borderRadius: 4 }} />
            <div className="text-[10px] text-slate-400 mt-1">{i}</div>
          </div>
        ))}
      </div>
      <div className="text-sm text-slate-300 mt-2">Iteration: {iter}</div>
      <div className="flex gap-2 mt-2">
        <button className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500" onClick={()=> setIter(i=>Math.min(i+1,5))}>Amplify</button>
        <button className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600" onClick={()=> setIter(0)}>Reset</button>
      </div>
    </div>
  )
}

function DualBlochSpheres(){
  // Simplified linked indicators to suggest entanglement correlation (not full Bloch rendering)
  const [angle, setAngle] = useState(0)
  const [linked, setLinked] = useState(true)
  useEffect(()=>{
    const id = setInterval(()=> setAngle(a=> (a+4)%360), 80)
    return ()=> clearInterval(id)
  }, [])
  const pos = (cx, cy, r, deg)=>{
    const rad = deg*Math.PI/180
    return { x: cx + r*Math.cos(rad), y: cy + r*Math.sin(rad) }
  }
  const p0 = pos(60,60,36, angle)
  const p1 = pos(220,60,36, linked?angle:360-angle)
  return (
    <svg width="280" height="120" viewBox="0 0 280 120">
      <defs>
        <linearGradient id="ring" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#3b82f6"/>
          <stop offset="100%" stopColor="#22c55e"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="40" fill="none" stroke="url(#ring)" strokeWidth="2"/>
      <circle cx="220" cy="60" r="40" fill="none" stroke="url(#ring)" strokeWidth="2"/>
      <circle cx={p0.x} cy={p0.y} r="6" fill="#60a5fa" />
      <circle cx={p1.x} cy={p1.y} r="6" fill="#4ade80" />
      {linked && <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#94a3b8" strokeDasharray="4 4" />}
      <text x="60" y="110" textAnchor="middle" fontSize="10" fill="#cbd5e1">q0</text>
      <text x="220" y="110" textAnchor="middle" fontSize="10" fill="#cbd5e1">q1</text>
      <foreignObject x="100" y="80" width="80" height="30">
        <div xmlns="http://www.w3.org/1999/xhtml" style={{ display:'flex', gap:'6px', alignItems:'center', justifyContent:'center' }}>
          <label style={{ fontSize:12, color:'#cbd5e1' }}>
            <input type="checkbox" checked={linked} onChange={e=> setLinked(e.target.checked)} /> linked
          </label>
        </div>
      </foreignObject>
    </svg>
  )
}

export default function AnimationPanel({ id }){
  const key = String(id||'').replace(/^#/,'')
  return (
    <div className="mt-3 p-3 rounded bg-slate-900 border border-slate-800">
      {key==='wavefunction-collapse' && <WavefunctionCollapse />}
      {key==='grovers-demo' && <GroversDemo />}
      {key==='dual-bloch-spheres' && <DualBlochSpheres />}
      {(!key || (key!=='wavefunction-collapse' && key!=='grovers-demo' && key!=='dual-bloch-spheres')) && (
        <div className="text-sm text-slate-400">No animation available for: <span className="font-mono">{key||'(none)'}</span></div>
      )}
    </div>
  )
}
