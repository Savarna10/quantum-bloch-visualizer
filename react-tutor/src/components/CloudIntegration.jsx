import React, { useState } from 'react'
import ibmq from '../utils/ibmq.js'

export default function CloudIntegration(){
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  const runOnCloud = async()=>{
    setLoading(true)
    try{
      const res = await ibmq.runExample()
      setResult(res)
    }catch(e){
      setResult({ ok:false, error:String(e) })
    }finally{ setLoading(false) }
  }

  return (
    <div className="card mt-4">
      <h2 className="text-lg font-semibold mb-2">Cloud Integration</h2>
      <button className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500" onClick={runOnCloud} disabled={loading}>
        {loading? 'Running...' : 'Run on IBM Quantum (demo)'}
      </button>
      {result && (
        <pre className="mt-3 text-xs text-slate-300 overflow-auto max-h-56">
{JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  )
}
