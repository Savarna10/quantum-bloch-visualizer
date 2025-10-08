import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

// Types
export type BlochVec = [number, number, number]

interface ARBlochSphereProps {
  initialBloch?: BlochVec // unit vector for pure state
  initialLength?: number // 0..1 for mixedness (length<1)
  entangled?: boolean
}

// Utility: create a sprite label from text
function makeLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  canvas.width = 256; canvas.height = 128
  ctx.clearRect(0,0,canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = '32px system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width/2, canvas.height/2)
  const tex = new THREE.Texture(canvas)
  tex.needsUpdate = true
  const mat = new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(0.3, 0.15, 1)
  return sprite
}

function vecToSpherical([x,y,z]: BlochVec){
  const r = Math.sqrt(x*x+y*y+z*z) || 1
  const theta = Math.acos(Math.max(-1, Math.min(1, z/r))) // 0..pi
  const phi = Math.atan2(y, x) // -pi..pi
  return { r, theta, phi }
}

function sphericalToVec(theta: number, phi: number, r=1): BlochVec {
  const st = Math.sin(theta), ct = Math.cos(theta)
  const cp = Math.cos(phi), sp = Math.sin(phi)
  return [r*st*cp, r*st*sp, r*ct]
}

export default function ARBlochSphere({ initialBloch=[0,0,1], initialLength=1, entangled=false }: ARBlochSphereProps){
  const mountRef = useRef<HTMLDivElement>(null)
  const [xrSupported, setXrSupported] = useState<boolean>(false)
  const [inAR, setInAR] = useState<boolean>(false)
  const [vector, setVector] = useState<BlochVec>([...initialBloch])
  const [length, setLength] = useState<number>(initialLength)
  const [entView, setEntView] = useState<boolean>(!!entangled)
  const [explain, setExplain] = useState<string>('Your qubit is in |0⟩ (pointing to +Z).')

  // gesture state
  const dragging = useRef(false)
  const lastPos = useRef<{x:number, y:number} | null>(null)

  useEffect(()=>{
    // Feature detect WebXR AR
    const navAny = navigator as any
    if(navAny.xr && navAny.xr.isSessionSupported){
      navAny.xr.isSessionSupported('immersive-ar').then((ok: boolean)=> setXrSupported(!!ok)).catch(()=> setXrSupported(false))
    }
  }, [])

  useEffect(()=>{
    if(!mountRef.current) return

    // Scene setup
    const scene = new THREE.Scene()
    scene.background = null
    const camera = new THREE.PerspectiveCamera(70, 1, 0.01, 20)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight)
    renderer.xr.enabled = true

    mountRef.current.innerHTML = ''
    mountRef.current.appendChild(renderer.domElement)

    // Controls (for non‑AR fallback)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.8))
    const dir = new THREE.DirectionalLight(0xffffff, 0.6)
    dir.position.set(1,1,1)
    scene.add(dir)

    // Bloch sphere geometry (wireframe)
    const sphereRadius = 0.5
    const sphereGeo = new THREE.SphereGeometry(sphereRadius, 32, 32)
    const sphereMat = new THREE.MeshBasicMaterial({ color: 0x33507a, wireframe: true, transparent: true, opacity: 0.5 })
    const sphere = new THREE.Mesh(sphereGeo, sphereMat)

    // Axes
    const axes = new THREE.Group()
    const axisMatX = new THREE.LineBasicMaterial({ color: 0xff5555 })
    const axisMatY = new THREE.LineBasicMaterial({ color: 0x55ff55 })
    const axisMatZ = new THREE.LineBasicMaterial({ color: 0x5599ff })

    function axis(from: THREE.Vector3, to: THREE.Vector3, mat: THREE.LineBasicMaterial){
      const geo = new THREE.BufferGeometry().setFromPoints([from, to])
      return new THREE.Line(geo, mat)
    }
    axes.add(axis(new THREE.Vector3(-sphereRadius,0,0), new THREE.Vector3(sphereRadius,0,0), axisMatX))
    axes.add(axis(new THREE.Vector3(0,-sphereRadius,0), new THREE.Vector3(0,sphereRadius,0), axisMatY))
    axes.add(axis(new THREE.Vector3(0,0,-sphereRadius), new THREE.Vector3(0,0,sphereRadius), axisMatZ))

    // Axis labels
    const labelX = makeLabelSprite('X')
    const labelY = makeLabelSprite('Y')
    const labelZ = makeLabelSprite('Z')
    labelX.position.set(sphereRadius+0.1, 0, 0)
    labelY.position.set(0, sphereRadius+0.1, 0)
    labelZ.position.set(0, 0, sphereRadius+0.1)

    // State vector arrow
    const arrowGroup = new THREE.Group()
    const arrowDir = new THREE.Vector3(0,0,1)
    const arrow = new THREE.ArrowHelper(arrowDir, new THREE.Vector3(0,0,0), sphereRadius, 0xffcc00, 0.08, 0.04)
    arrowGroup.add(arrow)

    const root = new THREE.Group()
    root.add(sphere)
    root.add(axes)
    root.add(labelX, labelY, labelZ)
    root.add(arrowGroup)

    // Entangled view: second sphere and connection line
    const entRoot = new THREE.Group()
    const sphere2 = sphere.clone()
    const axes2 = axes.clone()
    const arrow2 = new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), sphereRadius, 0x66ddff, 0.08, 0.04)
    const arrowGroup2 = new THREE.Group(); arrowGroup2.add(arrow2)
    entRoot.add(sphere2, axes2, arrowGroup2)

    const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1,0,0)])
    const linkMat = new THREE.LineBasicMaterial({ color: 0x88e0ff, transparent: true, opacity: 0.6 })
    const link = new THREE.Line(linkGeo, linkMat)

    // Grouping
    const world = new THREE.Group()
    world.add(root)
    world.add(link)
    world.add(entRoot)
    scene.add(world)

    // Layout function (for single vs entangled view)
    function layout(){
      const gap = 1.1
      if(entView){
        root.position.set(-gap/2, 0, 0)
        entRoot.position.set(gap/2, 0, 0)
        ;(link.geometry as THREE.BufferGeometry).setFromPoints([
          new THREE.Vector3(-gap/2 + sphereRadius, 0, 0), new THREE.Vector3(gap/2 - sphereRadius, 0, 0)
        ])
        link.visible = true
      } else {
        root.position.set(0,0,0)
        entRoot.position.set(2,0,0) // move away
        link.visible = false
      }
    }

    // Camera initial
    camera.position.set(0, 0, 2)

    // Tooltip DOM overlay
    const tip = document.createElement('div')
    tip.style.position = 'absolute'
    tip.style.left = '12px'
    tip.style.top = '12px'
    tip.style.padding = '6px 8px'
    tip.style.fontSize = '12px'
    tip.style.background = 'rgba(15,23,42,0.85)'
    tip.style.color = '#e2e8f0'
    tip.style.border = '1px solid #334155'
    tip.style.borderRadius = '8px'
    tip.style.pointerEvents = 'none'
    tip.textContent = explain
    mountRef.current.appendChild(tip)

    // Update state vector arrow and tooltip
    function updateFromState(){
      const { theta, phi } = vecToSpherical(vector)
      const v = sphericalToVec(theta, phi, length)
      arrow.setDirection(new THREE.Vector3(v[0], v[1], v[2]).normalize())
      arrow.setLength(sphereRadius * Math.max(0.02, length), 0.08, 0.04)
      // entangled second arrow mirrors for demo
      arrow2.setDirection(new THREE.Vector3(-v[0], -v[1], v[2]).normalize())
      arrow2.setLength(sphereRadius * Math.max(0.02, length), 0.08, 0.04)

      const purity = length
      let txt = 'Your qubit is in superposition, like a spinning coin.'
      if(purity > 0.95){ txt = 'Pure state near the surface of the Bloch sphere.' }
      else if(purity < 0.4){ txt = 'Mixed state: the arrow is shorter due to noise/decoherence.' }
      tip.textContent = txt

      // Link opacity encodes "correlation strength"
      link.material.opacity = entView ? (0.2 + 0.8 * purity) : 0.0
      ;(link.material as THREE.Material).needsUpdate = true
    }

    // Touch/drag to rotate the state vector
    function onPointerDown(e: PointerEvent){ dragging.current = true; lastPos.current = { x: e.clientX, y: e.clientY } }
    function onPointerUp(){ dragging.current = false; lastPos.current = null }
    function onPointerMove(e: PointerEvent){
      if(!dragging.current || !lastPos.current) return
      const dx = (e.clientX - lastPos.current.x) / (mountRef.current?.clientWidth || 300)
      const dy = (e.clientY - lastPos.current.y) / (mountRef.current?.clientHeight || 300)
      lastPos.current = { x: e.clientX, y: e.clientY }
      const { theta, phi } = vecToSpherical(vector)
      let nt = theta + dy * Math.PI // vertical drags tilt up/down
      let np = phi + dx * Math.PI * 2 // horizontal drags spin around Z
      nt = Math.max(0.0001, Math.min(Math.PI-0.0001, nt))
      const v = sphericalToVec(nt, np, length)
      setVector(v)
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointermove', onPointerMove)

    // Resize
    function onResize(){
      if(!mountRef.current) return
      const w = mountRef.current.clientWidth
      const h = mountRef.current.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w/h
      camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', onResize)

    // AR Button (only shown if supported)
    if(xrSupported){
      const btn = ARButton.createButton(renderer, { requiredFeatures: ['hit-test'] })
      btn.style.position = 'absolute'
      btn.style.bottom = '12px'
      btn.style.right = '12px'
      btn.style.zIndex = '10'
      mountRef.current.appendChild(btn)
      renderer.xr.addEventListener('sessionstart', ()=> setInAR(true))
      renderer.xr.addEventListener('sessionend', ()=> setInAR(false))
    }

    // Animation loop
    const clock = new THREE.Clock()
    renderer.setAnimationLoop(()=>{
      const dt = clock.getDelta()
      controls.enabled = !renderer.xr.isPresenting
      controls.update()
      layout()
      updateFromState()
      renderer.render(scene, camera)
    })

    // Cleanup
    return ()=>{
      renderer.setAnimationLoop(null as any)
      renderer.dispose()
      controls.dispose()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      if(mountRef.current){ mountRef.current.innerHTML = '' }
    }
  }, [xrSupported, entView, length, vector, explain])

  // UI overlay controls
  return (
    <div className="relative w-full h-[420px] bg-slate-950 border border-slate-800 rounded-md overflow-hidden">
      <div ref={mountRef} className="absolute inset-0" />

      {/* Controls overlay */}
      <div className="absolute top-2 left-2 flex flex-col gap-2 bg-slate-900/75 border border-slate-700 rounded p-2 text-slate-200 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Noise / Decoherence</span>
          <input type="range" min={0} max={1} step={0.01} value={length}
            onChange={(e)=> setLength(parseFloat(e.target.value))} />
          <span className="text-xs">{length.toFixed(2)}</span>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={entView} onChange={(e)=> setEntView(e.target.checked)} />
          <span>Entangled View</span>
        </label>
        <div className="text-xs text-slate-400">
          {xrSupported ? (inAR ? 'AR session active' : 'WebXR available') : 'AR not supported; showing 3D fallback.'}
        </div>
      </div>
    </div>
  )
}
