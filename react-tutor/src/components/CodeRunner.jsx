import React, { useEffect, useRef, useState } from 'react'

export default function CodeRunner({ initialCode='' }){
  const [ready, setReady] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('Loading Python runtime...')
  const [code, setCode] = useState(initialCode)
  const [output, setOutput] = useState('')
  const [running, setRunning] = useState(false)
  const pyodideRef = useRef(null)

  // Load Pyodide once
  useEffect(()=>{
    let cancelled = false
    async function load(){
      try{
        // Inject script if not present
        if(!window.loadPyodide){
          await new Promise((resolve, reject)=>{
            const s = document.createElement('script')
            s.src = 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/pyodide.js'
            s.async = true
            s.onload = resolve
            s.onerror = reject
            document.head.appendChild(s)
          })
        }
        setLoadingMsg('Initializing...')
        const py = await window.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/'
        })
        if(cancelled) return
        pyodideRef.current = py
        setReady(true)
      }catch(err){
        if(cancelled) return
        setLoadingMsg('Failed to load Python runtime.')
        console.error('Pyodide load error', err)
      }
    }
    load()
    return ()=>{ cancelled = true }
  }, [])

  const run = async ()=>{
    if(!pyodideRef.current || running) return
    setRunning(true)
    setOutput('')
    try{
      const py = pyodideRef.current
      // provide the code string to Python globals as 'code'
      py.globals.set('code', code)
      const script = `
import sys, io, traceback
__out = io.StringIO()
__err = io.StringIO()
__old_out, __old_err = sys.stdout, sys.stderr
sys.stdout, sys.stderr = __out, __err
try:
    exec(code, globals())
except Exception:
    traceback.print_exc()
finally:
    sys.stdout, sys.stderr = __old_out, __old_err
__OUT = __out.getvalue()
__ERR = __err.getvalue()
`
      await py.runPythonAsync(script)
      const OUT = py.globals.get('__OUT')
      const ERR = py.globals.get('__ERR')
      const outStr = (OUT==null?'':String(OUT))
      const errStr = (ERR==null?'':String(ERR))
      setOutput((outStr + (errStr? (outStr? '\n' : '') + errStr : '')) || '(no output)')
    }catch(e){
      console.error(e)
      setOutput(String(e?.message || e || 'Error'))
    }finally{
      setRunning(false)
    }
  }

  const warns = []
  if(/\bqiskit\b/.test(code)){
    warns.push('This in-browser runner does not support Qiskit packages. Copy the snippet and run locally for Qiskit examples.')
  }
  if(/\bcirq\b/.test(code)){
    warns.push('This runner does not support Cirq. Use local Python for Cirq examples.')
  }

  return (
    <div className="mt-3 p-3 rounded border border-slate-700 bg-slate-900">
      <div className="flex items-center justify-between mb-2">
        <div className="font-medium">Try it in your browser</div>
        {!ready && <div className="text-xs text-slate-400">{loadingMsg}</div>}
      </div>
      {warns.length>0 && (
        <div className="mb-2 text-xs text-amber-300">
          {warns.map((w,i)=> <div key={i}>• {w}</div>)}
        </div>
      )}
      <textarea
        className="w-full h-40 p-2 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200"
        value={code}
        onChange={e=> setCode(e.target.value)}
        spellCheck={false}
      />
      <div className="flex gap-2 mt-2">
        <button
          className={`px-3 py-1 rounded ${ready && !running ? 'bg-blue-600 hover:bg-blue-500' : 'bg-slate-700 cursor-not-allowed'}`}
          onClick={run}
          disabled={!ready || running}
        >{running? 'Running…':'Run'}</button>
        <button
          className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600"
          onClick={()=> setOutput('')}
        >Clear Output</button>
      </div>
      <div className="mt-2 p-2 rounded bg-black/60 border border-slate-800 text-xs whitespace-pre-wrap text-slate-200" style={{minHeight: '80px'}}>
        {output || ''}
      </div>
    </div>
  )
}
