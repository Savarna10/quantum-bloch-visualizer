// Phase-space (Husimi / Discrete Wigner) and AR Bloch Sphere integration for Flask UI
// This file is standalone, imported as a module from templates/index.html

// =============== Phase-Space Rendering (Canvas 2D) ===============
const heatmap = document.getElementById('phaseHeatmap')
const colorbar = document.getElementById('phaseColorbar')
const modeSel = document.getElementById('phaseMode')
const tipEl = document.getElementById('phaseTip')

// Fallback if elements missing (older templates)
if (heatmap && colorbar && modeSel) {
  const ctx = heatmap.getContext('2d')
  const cctx = colorbar.getContext('2d')

  // Current Bloch vector comes from the right pane primary qubit if available.
  // If your app exposes a global state, wire it here. For now, default to +Z.
  let bloch = [0, 0, 1]
  const getBloch = ()=> bloch
  // Optional: replace with results from /simulate if your app exposes it globally:
  // e.g., window.lastResults && window.lastResults.qubits[0].bloch -> {x,y,z}
  const updateBlochFromApp = ()=>{
    try{
      const r = window.lastResults
      if(r && r.qubits && r.qubits[0] && r.qubits[0].bloch){
        const b = r.qubits[0].bloch
        bloch = [Number(b.x)||0, Number(b.y)||0, Number(b.z)||0]
      }
    }catch{}
  }

  function drawHusimi() {
    const [rx, ry, rz] = getBloch()
    const W = heatmap.width, H = heatmap.height
    const img = ctx.createImageData(W, H)
    const colormap = (t)=>{
      const x = Math.max(0, Math.min(1, t))
      let r=0,g=0,b=0
      if(x < 1/3){ const u = x*3; r=0; g=(128+127*u)|0; b=255 }
      else if(x < 2/3){ const u=(x-1/3)*3; r=(255*u)|0; g=255; b=(255*(1-u))|0 }
      else { const u=(x-2/3)*3; r=255; g=(255*(1-u))|0; b=0 }
      return [r,g,b]
    }
    let p=0
    for(let y=0;y<H;y++){
      const theta = (y+0.5)/H * Math.PI
      const sinT = Math.sin(theta), cosT = Math.cos(theta)
      for(let x=0;x<W;x++){
        const phi = (x+0.5)/W * Math.PI * 2
        const nx = sinT*Math.cos(phi), ny=sinT*Math.sin(phi), nz=cosT
        const Q = 0.5 * (1 + (rx*nx + ry*ny + rz*nz))
        const [cr,cg,cb] = colormap(Q)
        img.data[p++] = cr; img.data[p++] = cg; img.data[p++] = cb; img.data[p++] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    // grid
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1
    ctx.beginPath()
    ;[0, W/2, W].forEach(x=>{ ctx.moveTo(x,0); ctx.lineTo(x,H) })
    ;[0, H/2, H].forEach(y=>{ ctx.moveTo(0,y); ctx.lineTo(W,y) })
    ctx.stroke()
    drawColorbarHusimi()
  }

  function drawColorbarHusimi(){
    const W = colorbar.width, H = colorbar.height
    for(let y=0;y<H;y++){
      const t = 1 - y/(H-1)
      let r=0,g=0,b=0
      if(t < 1/3){ const u=t*3; r=0; g=(128+127*u)|0; b=255 }
      else if(t < 2/3){ const u=(t-1/3)*3; r=(255*u)|0; g=255; b=(255*(1-u))|0 }
      else { const u=(t-2/3)*3; r=255; g=(255*(1-u))|0; b=0 }
      cctx.fillStyle = `rgb(${r},${g},${b})`
      cctx.fillRect(0,y,W,1)
    }
    cctx.fillStyle = '#cbd5e1'
    cctx.font = '11px system-ui, sans-serif'
    cctx.textAlign = 'left'
    cctx.textBaseline = 'middle'
    cctx.fillText('1.00', 2, 8)
    cctx.fillText('0.75', 2, Math.round(H*0.25))
    cctx.fillText('0.50', 2, H/2)
    cctx.fillText('0.25', 2, Math.round(H*0.75))
    cctx.fillText('0.00', 2, H-8)
  }

  function drawWignerDiscrete(){
    const [rx, ry, rz] = getBloch()
    const W = heatmap.width, H = heatmap.height
    // clear
    ctx.clearRect(0,0,W,H)
    const pad = 8
    const cellW = (W - pad*3)/2
    const cellH = (H - pad*3)/2

    const W00 = 0.25*(1 + (+1)*rz + (+1)*rx + (+1)*ry)
    const W01 = 0.25*(1 + (+1)*rz + (-1)*rx + (-1)*ry)
    const W10 = 0.25*(1 + (-1)*rz + (+1)*rx + (-1)*ry)
    const W11 = 0.25*(1 + (-1)*rz + (-1)*rx + (+1)*ry)
    const values = [W00, W01, W10, W11]
    const maxAbs = Math.max(0.25, ...values.map(v=>Math.abs(v)))
    const color = (v)=>{
      const t = Math.max(-maxAbs, Math.min(maxAbs, v)) / maxAbs
      if(t >= 0){
        const r = (255 * t + 255 * (1-t))|0
        const g = (255 * (1-t))|0
        const b = (255 * (1-t))|0
        return `rgb(${r},${g},${b})`
      }else{
        const u = -t
        const r = (255 * (1-u))|0
        const g = (255 * (1-u))|0
        const b = (255 * u + 255 * (1-u))|0
        return `rgb(${r},${g},${b})`
      }
    }
    const cells = [
      {x: pad, y: pad, v: W00, label:'(0,0)'},
      {x: pad*2 + cellW, y: pad, v: W01, label:'(0,1)'},
      {x: pad, y: pad*2 + cellH, v: W10, label:'(1,0)'},
      {x: pad*2 + cellW, y: pad*2 + cellH, v: W11, label:'(1,1)'}
    ]
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1
    ctx.font = '12px ui-monospace, monospace'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    cells.forEach(c=>{
      ctx.fillStyle = color(c.v)
      ctx.fillRect(c.x, c.y, cellW, cellH)
      ctx.strokeRect(c.x, c.y, cellW, cellH)
      ctx.fillStyle = '#0b1220a0'
      ctx.fillRect(c.x, c.y + cellH - 18, cellW, 18)
      ctx.fillStyle = '#e2e8f0'
      ctx.fillText(`${c.v.toFixed(3)} ${c.label}`, c.x + cellW/2, c.y + cellH - 9)
    })
    drawColorbarWigner(maxAbs)
  }

  function drawColorbarWigner(maxAbs){
    const W = colorbar.width, H = colorbar.height
    for(let y=0;y<H;y++){
      const t = 1 - y/(H-1)
      const v = (t-0.5)*2 * maxAbs
      let r,g,b
      if(v >= 0){ const u=v/maxAbs; r=(255*u + 255*(1-u))|0; g=(255*(1-u))|0; b=(255*(1-u))|0 }
      else { const u=(-v)/maxAbs; r=(255*(1-u))|0; g=(255*(1-u))|0; b=(255*u + 255*(1-u))|0 }
      cctx.fillStyle = `rgb(${r},${g},${b})`
      cctx.fillRect(0,y,W,1)
    }
    cctx.fillStyle = '#cbd5e1'
    cctx.font = '11px system-ui, sans-serif'
    cctx.textAlign = 'left'
    cctx.textBaseline = 'middle'
    cctx.fillText(`${maxAbs.toFixed(2)}`, 2, 8)
    cctx.fillText('0.00', 2, H/2)
    cctx.fillText(`${(-maxAbs).toFixed(2)}`, 2, H-8)
  }

  function renderPhase(){
    updateBlochFromApp()
    if(modeSel.value === 'husimi') drawHusimi(); else drawWignerDiscrete()
  }

  // Tooltip for Husimi
  heatmap?.addEventListener('mousemove', (e)=>{
    if(modeSel.value !== 'husimi' || !tipEl) { if(tipEl) tipEl.style.display='none'; return }
    const rect = heatmap.getBoundingClientRect()
    const cx = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
    const cy = Math.max(0, Math.min(rect.height, e.clientY - rect.top))
    const W = heatmap.width, H = heatmap.height
    const px = Math.round(cx / rect.width * (W-1))
    const py = Math.round(cy / rect.height * (H-1))
    const theta = (py + 0.5) / H * Math.PI
    const phi = (px + 0.5) / W * Math.PI * 2
    const b = getBloch()
    const nx = Math.sin(theta)*Math.cos(phi)
    const ny = Math.sin(theta)*Math.sin(phi)
    const nz = Math.cos(theta)
    const Q = 0.5 * (1 + (b[0]*nx + b[1]*ny + b[2]*nz))
    tipEl.style.display = 'block'
    tipEl.style.left = (e.clientX + 12) + 'px'
    tipEl.style.top = (e.clientY + 12) + 'px'
    tipEl.innerText = `θ=${theta.toFixed(2)} rad\nφ=${phi.toFixed(2)} rad\nQ=${Q.toFixed(3)}`
  })
  heatmap?.addEventListener('mouseleave', ()=>{ if(tipEl) tipEl.style.display='none' })

  modeSel?.addEventListener('change', renderPhase)
  window.addEventListener('resize', renderPhase)
  setInterval(renderPhase, 800) // refresh periodically to track latest results
  renderPhase()
}

// =============== AR BLOCH SPHERE (Three.js + WebXR) ===============
const arBtn = document.getElementById('viewARBtn')
const arOverlay = document.getElementById('arOverlay')
const arClose = document.getElementById('arClose')
const arMount = document.getElementById('arMount')
const arNoise = document.getElementById('arNoise')
const arEntangled = document.getElementById('arEntangled')
const arStatus = document.getElementById('arStatus')

let arCleanup = null

async function startAR(){
  // Prefer local vendor ESM, then fall back to CDN (jsDelivr → unpkg)
  if(arStatus) arStatus.textContent = 'Loading renderer…'
  let THREE, ARButton, OrbitControls
  try{
    THREE = await import('/static/vendor/three/build/three.module.js')
    ;({ ARButton } = await import('/static/vendor/three/examples/jsm/webxr/ARButton.js'))
    ;({ OrbitControls } = await import('/static/vendor/three/examples/jsm/controls/OrbitControls.js'))
  }catch(errLocal){
    try{
      THREE = await import('https://cdn.jsdelivr.net/npm/three@0.168.0/build/three.module.js')
      ;({ ARButton } = await import('https://cdn.jsdelivr.net/npm/three@0.168.0/examples/jsm/webxr/ARButton.js'))
      ;({ OrbitControls } = await import('https://cdn.jsdelivr.net/npm/three@0.168.0/examples/jsm/controls/OrbitControls.js'))
    }catch(errCdn1){
      try{
        THREE = await import('https://unpkg.com/three@0.168.0/build/three.module.js')
        ;({ ARButton } = await import('https://unpkg.com/three@0.168.0/examples/jsm/webxr/ARButton.js'))
        ;({ OrbitControls } = await import('https://unpkg.com/three@0.168.0/examples/jsm/controls/OrbitControls.js'))
      }catch(errCdn2){
        console.error('Failed to load Three.js modules', errLocal, errCdn1, errCdn2)
        if(arStatus) arStatus.textContent = 'Failed to load renderer. Check internet/CDN access.'
        const msg = document.createElement('div')
        msg.textContent = 'Could not load Three.js modules. Please check connectivity or add local vendor files under /static/vendor/three.'
        msg.style.position='absolute'; msg.style.left='12px'; msg.style.top='54px'
        msg.style.color='#e2e8f0'; msg.style.fontSize='13px'
        arOverlay?.appendChild(msg)
        return
      }
    }
  }

  const mount = arMount
  mount.innerHTML = ''

  const scene = new THREE.Scene()
  scene.background = null
  const camera = new THREE.PerspectiveCamera(70, 1, 0.01, 20)
  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(mount.clientWidth, mount.clientHeight)
  renderer.xr.enabled = true
  mount.appendChild(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true

  scene.add(new THREE.AmbientLight(0xffffff, 0.8))
  const dir = new THREE.DirectionalLight(0xffffff, 0.6); dir.position.set(1,1,1); scene.add(dir)

  const sphereRadius = 0.5
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(sphereRadius, 32, 32), new THREE.MeshBasicMaterial({ color:0x33507a, wireframe:true, transparent:true, opacity:0.5 }))

  const axes = new THREE.Group()
  const axis = (a,b,color)=> new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]), new THREE.LineBasicMaterial({ color }))
  axes.add(axis(new THREE.Vector3(-sphereRadius,0,0), new THREE.Vector3(sphereRadius,0,0), 0xff5555))
  axes.add(axis(new THREE.Vector3(0,-sphereRadius,0), new THREE.Vector3(0,sphereRadius,0), 0x55ff55))
  axes.add(axis(new THREE.Vector3(0,0,-sphereRadius), new THREE.Vector3(0,0,sphereRadius), 0x5599ff))

  const arrow = new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), sphereRadius, 0xffcc00, 0.08, 0.04)

  const root = new THREE.Group(); root.add(sphere, axes, arrow)
  const entRoot = new THREE.Group()
  const sphere2 = sphere.clone(); const axes2 = axes.clone(); const arrow2 = new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), sphereRadius, 0x66ddff, 0.08, 0.04)
  entRoot.add(sphere2, axes2, arrow2)
  const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1,0,0)]), new THREE.LineBasicMaterial({ color:0x88e0ff, transparent:true, opacity:0.6 }))

  const world = new THREE.Group(); world.add(root, entRoot, link); scene.add(world)

  function layout(){
    const gap = 1.1
    if(arEntangled.checked){
      root.position.set(-gap/2,0,0); entRoot.position.set(gap/2,0,0)
      link.visible = true
      link.geometry.setFromPoints([new THREE.Vector3(-gap/2 + sphereRadius, 0, 0), new THREE.Vector3(gap/2 - sphereRadius, 0, 0)])
    } else { root.position.set(0,0,0); entRoot.position.set(2,0,0); link.visible=false }
  }

  function blochVec(){
    // Pull from global lastResults if available; else default +Z
    try{ const r=window.lastResults; if(r && r.qubits && r.qubits[0]?.bloch){ const b=r.qubits[0].bloch; return [b.x||0,b.y||0,b.z||1] } }catch{}
    return [0,0,1]
  }

  function updateState(){
    const b = blochVec()
    const len = Math.max(0, Math.min(1, parseFloat(arNoise.value)))
    const n = Math.hypot(b[0], b[1], b[2]) || 1
    const v = new THREE.Vector3(b[0]/n, b[1]/n, b[2]/n)
    arrow.setDirection(v)
    arrow.setLength(sphereRadius * Math.max(0.02, len), 0.08, 0.04)
    arrow2.setDirection(new THREE.Vector3(-v.x, -v.y, v.z))
    arrow2.setLength(sphereRadius * Math.max(0.02, len), 0.08, 0.04)
    link.material.opacity = arEntangled.checked ? (0.2 + 0.8 * len) : 0.0
  }

  function onResize(){
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    camera.aspect = mount.clientWidth / mount.clientHeight
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', onResize)

  // Pointer gesture: rotate vector
  let dragging=false, last=null
  function onDown(e){ dragging=true; last={x:e.clientX,y:e.clientY} }
  function onUp(){ dragging=false; last=null }
  function onMove(e){ if(!dragging||!last) return; const dx=(e.clientX-last.x)/(mount.clientWidth||300); const dy=(e.clientY-last.y)/(mount.clientHeight||300); last={x:e.clientX,y:e.clientY};
    // Adjust the displayed vector relative to current
    const b = blochVec(); let theta = Math.acos(Math.max(-1, Math.min(1, b[2]/(Math.hypot(b[0],b[1],b[2])||1))))
    let phi = Math.atan2(b[1], b[0]); theta = Math.max(0.0001, Math.min(Math.PI-0.0001, theta + dy*Math.PI)); phi += dx*Math.PI*2
    const st=Math.sin(theta), ct=Math.cos(theta), cp=Math.cos(phi), sp=Math.sin(phi)
    const len = Math.max(0, Math.min(1, parseFloat(arNoise.value)))
    const nv = new THREE.Vector3(len*st*cp, len*st*sp, len*ct).normalize()
    arrow.setDirection(nv); arrow2.setDirection(new THREE.Vector3(-nv.x,-nv.y,nv.z))
  }
  renderer.domElement.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointermove', onMove)

  camera.position.set(0,0,2)

  // AR button if supported
  let xrSupported=false
  try{ const nav = navigator; if('xr' in nav && nav.xr.isSessionSupported){ xrSupported = await nav.xr.isSessionSupported('immersive-ar') } }catch{}
  if(arStatus){ arStatus.textContent = xrSupported ? 'WebXR available' : 'AR not supported; showing 3D fallback.' }
  if(xrSupported){
    const btn = ARButton.createButton(renderer, { requiredFeatures: ['hit-test'] })
    btn.style.position='absolute'; btn.style.bottom='12px'; btn.style.right='12px'; btn.style.zIndex='10'
    mount.appendChild(btn)
  }

  const clock = new THREE.Clock()
  renderer.setAnimationLoop(()=>{
    controls.enabled = !renderer.xr.isPresenting
    controls.update()
    layout(); updateState()
    renderer.render(scene, camera)
  })

  arCleanup = ()=>{
    renderer.setAnimationLoop(null)
    renderer.dispose()
    controls.dispose()
    window.removeEventListener('resize', onResize)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    mount.innerHTML = ''
  }
}

function openAR(){ arOverlay.style.display='flex'; startAR() }
function closeAR(){ arOverlay.style.display='none'; if(arCleanup) arCleanup() }

arBtn?.addEventListener('click', openAR)
arClose?.addEventListener('click', closeAR)
