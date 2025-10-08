import React from 'react'

export default function SocialPanel(){
  return (
    <div className="card mt-4">
      <h2 className="text-lg font-semibold mb-2">Social Learning</h2>
      <div className="text-sm text-slate-300">Share circuits, fork examples, and pair-learn (stubs ready for Firebase/WebRTC).</div>
      <div className="flex gap-2 mt-2">
        <button className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700">Share</button>
        <button className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700">Fork</button>
        <button className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700">Pair Mode</button>
      </div>
    </div>
  )
}
