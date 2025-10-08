import React, { useEffect, useRef, useState, Suspense } from 'react'

function drawBloch(canvas, vec){
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  ctx.clearRect(0,0,W,H)
  // simple animated sphere wireframe
  ctx.strokeStyle = '#334155'; ctx.lineWidth=1
  const cx=W/2, cy=H/2, r=Math.min(W,H)/2 - 10
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke()
  for(let i=-3;i<=3;i++){
    const y = cy + (i/6)*r*1.6
    ctx.beginPath(); ctx.ellipse(cx,y, r, r*0.15, 0, 0, Math.PI*2); ctx.stroke()
  }

// Discrete qubit Wigner function (2x2 phase space)
// Using phase-point operators approximation:
// W(q,p) = 1/4 * (1 + (-1)^q * rz + (-1)^p * rx + (-1)^(q+p) * ry)
// q,p ∈ {0,1}
function drawWignerDiscrete(canvas, vec){
  if(!canvas || !vec) return
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  const [rx, ry, rz] = vec

  // Compute four phase-space values
  const W00 = 0.25 * (1 + (+1)*rz + (+1)*rx + (+1)*ry)
  const W01 = 0.25 * (1 + (+1)*rz + (-1)*rx + (-1)*ry)
  const W10 = 0.25 * (1 + (-1)*rz + (+1)*rx + (-1)*ry)
  const W11 = 0.25 * (1 + (-1)*rz + (-1)*rx + (+1)*ry)
  const values = [W00, W01, W10, W11]

  // Diverging colormap for signed values: blue (neg) -> white (0) -> red (pos)
  const maxAbs = Math.max(0.25, ...values.map(v=>Math.abs(v)))
  const color = (v)=>{
    const t = Math.max(-maxAbs, Math.min(maxAbs, v)) / maxAbs // -1..1
    if(t >= 0){
      const r = Math.floor(255 * t + 255 * (1-t)) // from white to red
      const g = Math.floor(255 * (1-t))
      const b = Math.floor(255 * (1-t))
      return [r,g,b]
    }else{
      const tt = -t
      const r = Math.floor(255 * (1-tt))
      const g = Math.floor(255 * (1-tt))
      const b = Math.floor(255 * tt + 255 * (1-tt)) // white to blue
      return [r,g,b]
    }
  }

  // Clear
  ctx.clearRect(0,0,W,H)
  const pad = 8
  const cellW = (W - pad*3) / 2
  const cellH = (H - pad*3) / 2
  const cells = [
    {x: pad, y: pad, v: W00, label:'(q=0,p=0)'},
    {x: pad*2 + cellW, y: pad, v: W01, label:'(0,1)'},
    {x: pad, y: pad*2 + cellH, v: W10, label:'(1,0)'},
    {x: pad*2 + cellW, y: pad*2 + cellH, v: W11, label:'(1,1)'},
  ]
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 1
  ctx.font = '12px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  cells.forEach(c=>{
    const [r,g,b] = color(c.v)
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(c.x, c.y, cellW, cellH)
    ctx.strokeRect(c.x, c.y, cellW, cellH)
    ctx.fillStyle = '#0b1220a0'
    ctx.fillRect(c.x, c.y + cellH - 18, cellW, 18)
    ctx.fillStyle = '#e2e8f0'
    ctx.fillText(`${c.v.toFixed(3)} ${c.label}`, c.x + cellW/2, c.y + cellH - 9)
  })

  // Axes labels
  ctx.fillStyle = '#94a3b8'
  ctx.save()
  ctx.translate(W - 6, H/2)
  ctx.rotate(-Math.PI/2)
  ctx.fillText('q ∈ {0,1}', 0, 0)
  ctx.restore()
  ctx.fillText('p ∈ {0,1}', W/2, 10)

  return { values, maxAbs }
}

// Draw colorbar for either mode
function drawColorbar(canvas, opts){
  if(!canvas || !opts) return
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  ctx.clearRect(0,0,W,H)

  if(opts.mode === 'husimi'){
    // 0..1 gradient using the same colormap as drawWigner
    for(let y=0; y<H; y++){
      const t = 1 - y/(H-1)
      // replicate colormap from drawWigner
      let r=0,g=0,b=0
      if(t < 1/3){
        const u = t*3; r=0; g=Math.floor(128+127*u); b=255
      }else if(t < 2/3){
        const u=(t-1/3)*3; r=Math.floor(255*u); g=255; b=Math.floor(255*(1-u))
      }else{
        const u=(t-2/3)*3; r=255; g=Math.floor(255*(1-u)); b=0
      }
      ctx.fillStyle = `rgb(${r},${g},${b})`
      ctx.fillRect(0, y, W, 1)
    }
    // ticks
    ctx.fillStyle = '#cbd5e1'
    ctx.font = '11px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    // major ticks
    ctx.fillText('1.00', 2, 8)
    ctx.fillText('0.50', 2, H/2)
    ctx.fillText('0.00', 2, H-8)
    // additional ticks at 0.75 and 0.25
    ctx.fillText('0.75', 2, Math.round(H * 0.25))
    ctx.fillText('0.25', 2, Math.round(H * 0.75))
  } else if(opts.mode === 'wigner'){
    // diverging: negative (blue) to positive (red), centered at 0
    const maxAbs = opts.maxAbs || 0.5
    for(let y=0; y<H; y++){
      const t = 1 - y/(H-1) // 0..1
      const v = (t-0.5)*2 * maxAbs // -maxAbs..maxAbs
      // diverging colormap, same as in drawWignerDiscrete
      let r,g,b
      if(v >= 0){
        const u = v/maxAbs
        r = Math.floor(255 * u + 255 * (1-u))
        g = Math.floor(255 * (1-u))
        b = Math.floor(255 * (1-u))
      }else{
        const u = (-v)/maxAbs
        r = Math.floor(255 * (1-u))
        g = Math.floor(255 * (1-u))
        b = Math.floor(255 * u + 255 * (1-u))
      }
      ctx.fillStyle = `rgb(${r},${g},${b})`
      ctx.fillRect(0, y, W, 1)
    }
    ctx.fillStyle = '#cbd5e1'
    ctx.font = '11px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText((+maxAbs).toFixed(2), 2, 8)
    ctx.fillText('0.00', 2, H/2)
    ctx.fillText((-maxAbs).toFixed(2), 2, H-8)
  }
}
  // vector
  if(vec){
    ctx.strokeStyle='#60a5fa'; ctx.fillStyle='#60a5fa'; ctx.lineWidth=2
    const [x,y,z] = vec
    const px = cx + r * x
    const py = cy - r * z
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(px,py); ctx.stroke()
    ctx.beginPath(); ctx.arc(px,py,4,0,Math.PI*2); ctx.fill()
  }
}

function drawHistogram(canvas, counts){
  if(!canvas) return
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  ctx.clearRect(0,0,W,H)
  const total = Math.max(1, counts[0] + counts[1])
  const probs = [counts[0]/total, counts[1]/total]
  const barW = (W-40)/2
  const baseY = H - 20
  const colors = ['#22c55e', '#ef4444']
  probs.forEach((p, i)=>{
    const x = 20 + i*(barW+20)
    const h = (H-40) * p
    ctx.fillStyle = colors[i]
    ctx.fillRect(x, baseY - h, barW, h)
    ctx.fillStyle = '#cbd5e1'
    ctx.fillText(i===0?'|0⟩':'|1⟩', x + barW/2 - 8, baseY + 12)
    ctx.fillText((p*100).toFixed(0)+'%', x + barW/2 - 12, baseY - h - 6)
  })
}

// Wigner/Husimi-like phase-space visualization for a single qubit
// We use a spin-1/2 Husimi Q function proxy: Q(θ,φ) ∝ (1 + r·n)/2 where
// r is the Bloch vector and n is the unit vector on the sphere at (θ,φ).
// We render a 2D heatmap over (θ in [0,π], φ in [0,2π)).
function drawWigner(canvas, vec){
  if(!canvas || !vec) return
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  const [rx, ry, rz] = vec
  const img = ctx.createImageData(W, H)

  // Simple perceptual-ish colormap: blue -> cyan -> yellow -> red
  const colormap = (t)=>{
    // clamp
    const x = Math.max(0, Math.min(1, t))
    // piecewise gradient
    // 0..0.33: blue->cyan, 0.33..0.66: cyan->yellow, 0.66..1: yellow->red
    let r=0, g=0, b=0
    if(x < 1/3){
      const u = x*3
      r = 0
      g = Math.floor(128 + 127*u)
      b = 255
    }else if(x < 2/3){
      const u = (x-1/3)*3
      r = Math.floor(255*u)
      g = 255
      b = Math.floor(255*(1-u))
    }else{
      const u = (x-2/3)*3
      r = 255
      g = Math.floor(255*(1-u))
      b = 0
    }
    return [r,g,b]
  }

  // For each pixel, map to (θ, φ) and compute Q
  // θ: vertical axis (0..π), φ: horizontal axis (0..2π)
  let ptr = 0
  for(let y=0; y<H; y++){
    const theta = (y + 0.5) / H * Math.PI
    const sinT = Math.sin(theta)
    const cosT = Math.cos(theta)
    for(let x=0; x<W; x++){
      const phi = (x + 0.5) / W * Math.PI * 2
      const nx = sinT * Math.cos(phi)
      const ny = sinT * Math.sin(phi)
      const nz = cosT
      const dot = rx*nx + ry*ny + rz*nz
      // Q proxy in [0,1]
      const Q = 0.5 * (1 + dot) // already between 0 and 1 for |r|<=1
      const [cr,cg,cb] = colormap(Q)
      img.data[ptr++] = cr
      img.data[ptr++] = cg
      img.data[ptr++] = cb
      img.data[ptr++] = 255
    }
  }

  ctx.putImageData(img, 0, 0)
  // Axes/labels
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 1
  // grid lines for φ at 0, π, 2π and θ at 0, π/2, π
  ctx.beginPath()
  const xs = [0, W/2, W]
  const ys = [0, H/2, H]
  xs.forEach(x=>{ ctx.moveTo(x,0); ctx.lineTo(x,H) })
  ys.forEach(y=>{ ctx.moveTo(0,y); ctx.lineTo(W,y) })
  ctx.stroke()
}

// Utilities for single-qubit state (real amplitudes for H and X)
const norm = ([a0,a1])=> {
  const n = Math.hypot(a0, a1) || 1
  return [a0/n, a1/n]
}
const applyH = ([a0,a1])=> {
  const s = Math.SQRT1_2
  return norm([ s*(a0 + a1), s*(a0 - a1) ])
}
const applyX = ([a0,a1])=> norm([ a1, a0 ])
const stateToBloch = ([a0,a1])=> {
  // With real amplitudes, y=0
  const x = 2 * (a0 * a1)
  const y = 0
  const z = (a0*a0) - (a1*a1)
  return [x,y,z]
}

export default function Visualizer(){
  const canvasRef = useRef(null)
  const dualLeftRef = useRef(null)
  const dualRightRef = useRef(null)
  const histRef = useRef(null)
  const wignerRef = useRef(null)
  const colorbarRef = useRef(null)
  const [stateVec, setStateVec] = useState([1,0]) // |0⟩
  const [bloch, setBloch] = useState([0,0,1])
  const [mode, setMode] = useState('husimi') // 'husimi' | 'wigner'
  const [tip, setTip] = useState({ show:false, x:0, y:0, theta:0, phi:0, val:0 })
  const [showAR, setShowAR] = useState(false)
  const ARBlochSphere = React.useMemo(()=> React.lazy(()=> import('./ARBlochSphere')), [])
  const emit = (name, detail)=> window.dispatchEvent(new CustomEvent(name, { detail }))
  const placeGate = (type)=>{
    // apply local simulation
    setStateVec(prev=>{
      let next = prev
      if(type==='H') next = applyH(prev)
      if(type==='X') next = applyX(prev)
      // CNOT not simulated in single-qubit mode yet
      return next
    })
    emit('tutor:gatePlaced', { type })
  }
  const run = ()=> emit('tutor:run', {})

  useEffect(()=>{ 
    // Update Bloch from state
    setBloch(stateToBloch(stateVec))
    if(canvasRef.current) drawBloch(canvasRef.current, bloch)
    if(dualLeftRef.current) drawBloch(dualLeftRef.current, [bloch[0], bloch[1], bloch[2]])
    if(dualRightRef.current) drawBloch(dualRightRef.current, [-bloch[0], -bloch[1], bloch[2]])
    if(wignerRef.current){
      if(mode === 'husimi'){
        drawWigner(wignerRef.current, bloch)
        if(colorbarRef.current) drawColorbar(colorbarRef.current, { mode: 'husimi' })
      }else{
        const res = drawWignerDiscrete(wignerRef.current, bloch)
        if(colorbarRef.current) drawColorbar(colorbarRef.current, { mode: 'wigner', maxAbs: res && res.maxAbs })
      }
    }
  }, [stateVec, bloch, mode])

  // simple histogram state
  const [counts, setCounts] = useState([0,0])
  useEffect(()=>{ if(histRef.current) drawHistogram(histRef.current, counts) }, [counts])
  useEffect(()=>{
    function onRun(){
      // sample from current state
      const a0 = stateVec[0]
      const p0 = Math.max(0, Math.min(1, a0*a0))
      const outcome = Math.random() < p0 ? 0 : 1
      setCounts(([c0,c1])=> outcome===0 ? [c0+1,c1] : [c0,c1+1])
    }
    window.addEventListener('tutor:run', onRun)
    return ()=> window.removeEventListener('tutor:run', onRun)
  }, [])

  return (
    <div className="card">
      <h2 className="text-lg font-semibold mb-2">Visualizer</h2>
      <div className="grid md:grid-cols-2 gap-4">
        {/* Left: Animated Bloch */}
        <div>
          <canvas id="bloch-sphere" ref={canvasRef} width="320" height="240" className="bg-slate-950 border border-slate-800" />
          <div className="mt-3">
            <button id="runBtn" onClick={run} className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500">Run</button>
            <button onClick={()=> setShowAR(true)} className="ml-2 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500">View in AR</button>
          </div>
        </div>
        {/* Right: Palette + Histogram placeholder */}
        <div>
          <h3 className="font-medium mb-2">Gate Palette</h3>
          <div id="palette" className="flex gap-2 flex-wrap">
            {['H','X','CNOT'].map(g=> (
              <button key={g} className="gate px-3 py-1 rounded bg-slate-800 hover:bg-slate-700" data-gate={g} onClick={()=>placeGate(g)}>{g}</button>
            ))}
          </div>
          <h3 className="font-medium mt-6 mb-2">Live Histogram</h3>
          <canvas id="probability-chart" ref={histRef} width="320" height="160" className="bg-slate-950 border border-slate-800" />
        </div>
      </div>

      {/* Dual Bloch Spheres for entanglement visuals (placeholder but real canvases) */}
      <div className="mt-6">
        <h3 className="font-medium mb-2">Dual Bloch Spheres</h3>
        <div id="dual-bloch-spheres" className="flex gap-4">
          <canvas ref={dualLeftRef} width="200" height="150" className="bg-slate-950 border border-slate-800" />
          <canvas ref={dualRightRef} width="200" height="150" className="bg-slate-950 border border-slate-800" />
        </div>
      </div>

      {/* Phase-space heatmap (Husimi/Wigner) with controls and colorbar */}
      <div className="mt-6">
        <h3 className="font-medium mb-2">Phase-Space (Wigner/Husimi) Heatmap</h3>
        <div className="flex items-center gap-3 mb-2">
          <label className="text-xs text-slate-400">Mode</label>
          <select value={mode} onChange={e=>setMode(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-200 text-sm rounded px-2 py-1">
            <option value="husimi">Husimi Q-like (continuous)</option>
            <option value="wigner">Discrete Wigner (signed)</option>
          </select>
          <div className="text-xs text-slate-400">
            {mode==='husimi' ? 'θ vertical (0→π), φ horizontal (0→2π), Q ∝ (1 + r·n)/2.' : '2×2 discrete phase space with signed values'}
          </div>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <canvas
              ref={wignerRef}
              width="384"
              height="192"
              className="bg-slate-950 border border-slate-800"
              onMouseMove={(e)=>{
                if(mode !== 'husimi' || !wignerRef.current) { if(tip.show) setTip(t=>({ ...t, show:false })); return }
                const rect = wignerRef.current.getBoundingClientRect()
                const cx = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
                const cy = Math.max(0, Math.min(rect.height, e.clientY - rect.top))
                const W = wignerRef.current.width
                const H = wignerRef.current.height
                // map to pixel grid coordinates
                const px = Math.round(cx / rect.width * (W-1))
                const py = Math.round(cy / rect.height * (H-1))
                const theta = (py + 0.5) / H * Math.PI
                const phi = (px + 0.5) / W * Math.PI * 2
                const nx = Math.sin(theta) * Math.cos(phi)
                const ny = Math.sin(theta) * Math.sin(phi)
                const nz = Math.cos(theta)
                const val = 0.5 * (1 + (bloch[0]*nx + bloch[1]*ny + bloch[2]*nz))
                setTip({ show:true, x: cx + 10, y: cy + 10, theta, phi, val })
              }}
              onMouseLeave={()=> setTip(t=> ({ ...t, show:false }))}
            />
            {tip.show && (
              <div
                style={{ left: tip.x, top: tip.y }}
                className="pointer-events-none absolute z-10 rounded bg-slate-900/95 border border-slate-700 px-2 py-1 text-[11px] text-slate-200 shadow-lg"
              >
                <div>θ: {(tip.theta).toFixed(2)} rad</div>
                <div>φ: {(tip.phi).toFixed(2)} rad</div>
                <div>Q: {tip.val.toFixed(3)}</div>
              </div>
            )}
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 mb-1">Scale</span>
            <canvas ref={colorbarRef} width="56" height="192" className="bg-slate-950 border border-slate-800" />
          </div>
        </div>
      </div>

      {/* Placeholders for tutorial targets: demo and animation sections */}
      <div className="mt-6 grid md:grid-cols-2 gap-4">
        <div id="wavefunction-collapse" className="p-3 rounded bg-slate-900 border border-slate-800 text-sm text-slate-300">
          Wavefunction collapse visualization (placeholder). Perform a measurement to see probabilities realized.
        </div>
        <div id="grovers-demo" className="p-3 rounded bg-slate-900 border border-slate-800 text-sm text-slate-300">
          Grover's algorithm demo (placeholder). We'll plug in a proper animation later.
        </div>
      </div>
    </div>
    {showAR && (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="relative w-full max-w-3xl">
          <button onClick={()=> setShowAR(false)} className="absolute -top-2 -right-2 bg-slate-900 border border-slate-700 text-slate-200 rounded-full px-3 py-1 text-sm">Close</button>
          <Suspense fallback={<div className="p-6 bg-slate-900 border border-slate-800 rounded text-slate-200">Loading AR...</div>}>
            <ARBlochSphere initialBloch={[bloch[0], bloch[1], bloch[2]]} initialLength={Math.max(0, Math.min(1, Math.hypot(bloch[0], bloch[1], bloch[2])))} entangled={false} />
          </Suspense>
        </div>
      </div>
    )}
  )
}

