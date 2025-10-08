import React, { useEffect, useMemo, useState } from 'react'
import { useTutorial } from '../context/TutorialContext.jsx'
import adaptiveTutor from '../utils/adaptiveTutor.js'
import AnimationPanel from './AnimationPanel.jsx'

export default function TutorialManager(){
  const { state, dispatch } = useTutorial()
  const lessons = state.lessons
  const current = lessons.find(l=>l.id===state.currentLessonId)

  const progressKey = '__qt_progress'
  const loadProgress = ()=>{
    try { return JSON.parse(localStorage.getItem(progressKey) || '{}') } catch { return {} }
  }
  const saveProgress = (obj)=>{
    try { localStorage.setItem(progressKey, JSON.stringify(obj)) } catch {}
  }
  const markStepCompleted = (lessonId, stepIndex)=>{
    if(!lessonId || stepIndex==null) return
    const prog = loadProgress()
    const entry = prog[lessonId] || { completed: [], lastStep: 0 }
    if(!entry.completed.includes(stepIndex)) entry.completed.push(stepIndex)
    entry.lastStep = Math.max(entry.lastStep, stepIndex+1)
    prog[lessonId] = entry
    prog.__lastLessonId = lessonId
    saveProgress(prog)
  }

  const start = (id)=> {
    const prog = loadProgress()
    prog.__lastLessonId = id
    saveProgress(prog)
    dispatch({ type:'START_LESSON', id })
  }
  const next = ()=>{
    if(current){
      const idx = state.currentStep
      markStepCompleted(current.id, idx)
    }
    dispatch({ type:'NEXT_STEP' })
  }

  const hint = current ? adaptiveTutor.hint(current, state) : null

  // Clamp step index if data changed
  const safeStepIndex = Math.min(state.currentStep, Math.max(0, (current?.steps?.length||1)-1))

  // Quiz local state for immediate feedback
  const [quizState, setQuizState] = useState({})
  const currentStep = current?.steps?.[safeStepIndex]
  const isQuiz = currentStep?.action === 'quiz' && Array.isArray(currentStep?.quiz)
  useEffect(()=>{
    // Reset quiz state when lesson/step changes
    setQuizState({})
  }, [current?.id, safeStepIndex])

  // Auto-advance on user actions that satisfy step requirements
  useEffect(()=>{
    if(!current) return
    const step = current.steps?.[state.currentStep]
    if(!step) return

    function onGatePlaced(e){
      if(step.action==='requireGate'){
        const needed = String(step.target || '').toUpperCase()
        const got = String(e.detail?.type || '').toUpperCase()
        if(needed && got === needed){ next() }
      }
    }
    function onRun(){
      // Advance if the step highlights the Run button or explicitly expects a run
      if(step.action==='highlightElement' && step.target==='#runBtn') next()
      if(step.action==='requireRun') next()
    }
    window.addEventListener('tutor:gatePlaced', onGatePlaced)
    window.addEventListener('tutor:run', onRun)
    return ()=>{
      window.removeEventListener('tutor:gatePlaced', onGatePlaced)
      window.removeEventListener('tutor:run', onRun)
    }
  }, [current, state.currentStep])

  // --- New: Step instruction rendering, element highlighting, and advanced action stubs ---
  useEffect(()=>{
    if(!current) return
    const step = current.steps?.[safeStepIndex]
    // Clear previous highlight
    document.querySelectorAll('[data-tutor-highlighted="true"]').forEach(el=>{
      el.removeAttribute('data-tutor-highlighted')
      el.style.boxShadow = ''
    })
    if(!step) return
    // Highlight targets for steps like highlightElement/showInfo/showAnimation/showDemo
    const actionable = ['highlightElement','showInfo','showAnimation','showDemo']
    if(step.target && actionable.includes(step.action)){
      try{
        const el = document.querySelector(step.target.startsWith('#')||step.target.startsWith('.')? step.target : `#${step.target}`)
        if(el){
          el.setAttribute('data-tutor-highlighted','true')
          el.scrollIntoView({ behavior:'smooth', block:'center' })
          el.style.boxShadow = '0 0 0 3px #3b82f6 inset'
        }
      }catch(e){ /* ignore selector errors */ }
    }
  }, [current, safeStepIndex])

  // Track placed gates to support requireGateSequence/requireCircuit
  const placedKey = '__qt_recent_gates'
  useEffect(()=>{
    function onGatePlaced(e){
      const t = String(e.detail?.type || '').toUpperCase()
      if(!t) return
      const arr = JSON.parse(sessionStorage.getItem(placedKey) || '[]')
      arr.push(t)
      // keep last 10
      sessionStorage.setItem(placedKey, JSON.stringify(arr.slice(-10)))
    }
    window.addEventListener('tutor:gatePlaced', onGatePlaced)
    return ()=> window.removeEventListener('tutor:gatePlaced', onGatePlaced)
  }, [])

  // Evaluate advanced step requirements
  useEffect(()=>{
    if(!current) return
    const step = current.steps?.[safeStepIndex]
    if(!step) return
    if(step.action==='requireGateSequence' && Array.isArray(step.sequence)){
      const arr = JSON.parse(sessionStorage.getItem(placedKey) || '[]')
      const seq = step.sequence.map(s=>String(s).toUpperCase())
      const tail = arr.slice(-seq.length)
      const match = seq.every((g,i)=> g === tail[i])
      if(match) next()
    }
    if(step.action==='requireCircuit' && Array.isArray(step.gates)){
      const arr = JSON.parse(sessionStorage.getItem(placedKey) || '[]')
      const needed = [...new Set(step.gates.map(g=>String(g.type||'').toUpperCase()))]
      const ok = needed.every(t=> arr.includes(t))
      if(ok) next()
    }
  }, [current, safeStepIndex])

  // Utility to compute video embed URL
  const getEmbedUrl = (video)=>{
    if(!video) return null
    if(video.youtubeId) return `https://www.youtube.com/embed/${video.youtubeId}?rel=0`
    if(video.vimeoId) return `https://player.vimeo.com/video/${video.vimeoId}`
    if(video.url) return video.url // for HTML5 <video>
    return null
  }

  // Tab state for module template view
  const tabs = [
    {k:'Objectives', label:'Learning Objectives'},
    {k:'Concept', label:'Concept Explanation'},
    {k:'Visualization', label:'Interactive Visualization'},
    {k:'Quiz', label:'Practice Quiz'},
  ]
  const [activeTab, setActiveTab] = useState('Objectives')
  const [showMath, setShowMath] = useState(false)
  useEffect(()=>{
    // reset tab when switching lessons
    setActiveTab('Objectives')
    setShowMath(false)
  }, [current?.id])

  // Init hook: if a QASM payload is staged in sessionStorage, switch to Visualization tab
  useEffect(()=>{
    try{
      const qasm = sessionStorage.getItem('__qt_qasm')
      if(qasm){
        setActiveTab('Visualization')
        // do not remove here so the external visualizer can still read it
      }
    }catch{}
  }, [])

  // helpers to select steps by type
  const findFirst = (pred)=> (current?.steps||[]).find(pred)
  const vizStep = findFirst(s=> ['showAnimation','showDemo','highlightElement','requireGate','requireGateSequence','requireCircuit','requireRun','loadCircuit'].includes(s.action))
  const quizStep = findFirst(s=> s.action==='quiz' && Array.isArray(s.quiz))

  // Fallback visualization mapping by lesson id -> AnimationPanel id
  const fallbackVizId = useMemo(()=>{
    const id = current?.id || ''
    const map = {
      'primer-classical-vs-quantum': 'wavefunction-collapse',
      'qubit-basics': 'wavefunction-collapse',
      'superposition-basics': 'wavefunction-collapse',
      'superposition-beginners': 'wavefunction-collapse',
      'measurement-collapse': 'wavefunction-collapse',
      'entanglement-intro': 'dual-bloch-spheres',
      'algorithms-grover': 'grovers-demo',
    }
    return map[id]
  }, [current?.id])

  return (
    <div className="card">
      <h2 className="text-lg font-semibold mb-2">Learning Dashboard</h2>
      {current ? (
        <div>
          {/* Module Header with inline Back button */}
          <div className="flex items-center gap-3 mb-1">
            <button
              className="px-3 py-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-sm"
              onClick={()=>{
                sessionStorage.removeItem(placedKey);
                dispatch({ type:'START_LESSON', id: null })
              }}
            >
              ← Back
            </button>
            <div className="text-2xl md:text-3xl font-bold">{current.title}</div>
          </div>
          {current.description && (
            <div className="text-slate-300 mb-3">{current.description}</div>
          )}
          {/* Progress Bar (5 options) */}
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Module Progress</span>
              <span>{tabs.findIndex(t=>t.k===activeTab)+1} of {tabs.length}</span>
            </div>
            <div className="h-2 rounded bg-slate-800 overflow-hidden">
              <div className="h-full bg-indigo-500 transition-all" style={{ width: `${((tabs.findIndex(t=>t.k===activeTab)+1)/tabs.length)*100}%` }} />
            </div>
          </div>

          {/* Tabs (template style) */}
          <div className="flex flex-wrap gap-2 mb-4">
            {tabs.map(({k,label})=> (
              <button key={k}
                onClick={()=> setActiveTab(k)}
                className={`px-3 py-1 rounded-lg border text-sm ${activeTab===k?'bg-purple-600 text-white border-purple-500':'bg-slate-800 border-slate-700 text-slate-200'}`}>
                {label}
              </button>
            ))}
          </div>

          {/* Section Panels based on activeTab */}
          {activeTab==='Objectives' && (
            <div className="mb-4 p-4 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-lg font-semibold mb-2">Learning Objectives</div>
              <div className="text-sm text-slate-300">{current.objectivesIntro || 'By the end of this module, you will be able to:'}</div>
              <ol className="mt-3 space-y-2 list-decimal list-inside text-slate-200">
                {(current.objectives||['Understand the core idea','Connect visuals to math','Practice with a short quiz','Try a tiny coding task']).map((item,i)=> (
                  <li key={i} className="bg-slate-800/60 rounded px-3 py-2">{item}</li>
                ))}
              </ol>
            </div>
          )}

          {activeTab==='Concept' && (
            <div className="mb-4 space-y-3">
              <div className="p-4 rounded-lg border border-slate-800 bg-slate-900">
                <div className="font-medium mb-1">Think of it this way…</div>
                <div className="text-sm text-slate-300 whitespace-pre-line">{current.concept?.analogy || 'An everyday analogy to build intuition.'}</div>
              </div>
              <div className="p-4 rounded-lg border border-slate-800 bg-slate-900/70">
                <div className="font-medium mb-1">The Science Behind It</div>
                <div className="text-sm text-slate-300 whitespace-pre-line">{current.concept?.science || 'A concise explanation connecting intuition to correct quantum principles.'}</div>
              </div>
              {current.concept?.more && (
                <div className="p-4 rounded-lg border border-slate-800 bg-slate-900/60">
                  <div className="font-medium mb-1">Dive Deeper</div>
                  <div className="text-sm text-slate-300 whitespace-pre-line">{current.concept.more}</div>
                </div>
              )}
              {(current.concept?.math) && (
                <div className="p-4 rounded-lg border border-slate-800 bg-slate-900/60">
                  <div className="flex items-center justify-between">
                    <div className="font-medium">Math Details (optional)</div>
                    <button
                      className={`px-2 py-1 rounded text-xs border ${showMath? 'bg-slate-700 border-slate-600':'bg-slate-800 border-slate-700'}`}
                      onClick={()=> setShowMath(s=>!s)}
                    >{showMath? 'Hide Math':'Show Math'}</button>
                  </div>
                  {showMath && (
                    <div className="mt-2 text-sm text-slate-300 whitespace-pre-line">{current.concept.math}</div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab==='Visualization' && (
            <div className="mb-4 p-3 rounded bg-slate-900 border border-slate-800">
              <div className="font-medium mb-2">Interactive Visualization</div>
              {vizStep ? (
                <>
                  {vizStep.content && <div className="text-sm text-slate-300 mb-2">{vizStep.content}</div>}
                  {(vizStep.action==='showAnimation' || vizStep.action==='showDemo') && <AnimationPanel id={vizStep.target} />}
                  {/* If non-animation actions are present, still provide a helpful fallback demo */}
                  {!(vizStep.action==='showAnimation' || vizStep.action==='showDemo') && (
                    fallbackVizId ? (
                      <AnimationPanel id={fallbackVizId} />
                    ) : (
                      <div className="text-sm text-slate-400">Try the Quiz or Coding tabs for interaction.</div>
                    )
                  )}
                </>
              ) : (
                fallbackVizId ? (
                  <AnimationPanel id={fallbackVizId} />
                ) : (
                  <div className="text-sm text-slate-400">No visualization available</div>
                )
              )}
            </div>
          )}

          {activeTab==='Quiz' && (
            <div className="mb-4">
              {(quizStep || (current?.objectives && current?.objectives.length>0)) ? (
                <div className="mt-3 flex flex-col gap-3">
                  {(quizStep ? quizStep.quiz : [
                    { q: 'This module is about the concept above. Ready to proceed?', choices: ['No','Yes'], answer: 1 },
                  ]).map((q, qi)=>{
                    const selected = quizState[qi]?.selected
                    const revealed = quizState[qi]?.revealed
                    const isCorrect = revealed && selected === q.answer
                    return (
                      <div key={qi} className="p-3 rounded bg-slate-800 border border-slate-700">
                        <div className="text-sm font-medium mb-2">Q{qi+1}. {q.q}</div>
                        <div className="flex flex-col gap-2">
                          {q.choices.map((c, ci)=>{
                            const chosen = selected === ci
                            const correct = revealed && ci === q.answer
                            const wrong = revealed && chosen && ci !== q.answer
                            return (
                              <button key={ci}
                                className={`text-left px-3 py-2 rounded border ${chosen? 'border-blue-500 bg-slate-700':'border-slate-600 bg-slate-800'} ${correct? 'border-green-500 bg-green-900/30':''} ${wrong? 'border-red-500 bg-red-900/30':''}`}
                                onClick={()=> setQuizState(s=> ({...s, [qi]: { selected: ci, revealed: false }}))}
                              >
                                <span className="text-sm">{c}</span>
                              </button>
                            )
                          })}
                        </div>
                        <div className="flex gap-2 mt-2">
                          <button className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500" onClick={()=> setQuizState(s=> ({...s, [qi]: { ...(s[qi]||{}), revealed: true }}))}>Check</button>
                          <button className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600" onClick={()=> setQuizState(s=> ({...s, [qi]: { selected: undefined, revealed: false }}))}>Reset</button>
                        </div>
                        {revealed && (
                          <div className={`text-sm mt-2 ${isCorrect?'text-green-400':'text-red-400'}`}>{isCorrect? 'Correct!':'Try again.'}</div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-sm text-slate-400">No quiz available</div>
              )}
            </div>
          )}

          {/* Hands-on Coding tab removed per request */}
          {/* Tab navigation */}
          <div className="flex items-center justify-between mt-4">
            <button
              className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600"
              onClick={()=>{
                const idx = tabs.findIndex(t=>t.k===activeTab)
                if(idx>0) setActiveTab(tabs[idx-1].k)
              }}
            >
              ← Previous
            </button>
            <button
              className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500"
              onClick={()=>{
                const idx = tabs.findIndex(t=>t.k===activeTab)
                if(idx<tabs.length-1) setActiveTab(tabs[idx+1].k)
              }}
            >
              Next →
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* Metadata for duration and XP */}
          {(()=>{
            const meta = {
              // Stage 1
              'primer-classical-vs-quantum': { duration: 20, xp: 100 },
              'math-linear-algebra-lite': { duration: 20, xp: 100 },
              'qubit-basics': { duration: 20, xp: 100 },
              'superposition-beginners': { duration: 25, xp: 120 },
              'superposition-basics': { duration: 25, xp: 120 },
              'measurement-collapse': { duration: 30, xp: 150 },
              'entanglement-intro': { duration: 35, xp: 170 },

              // Stage 2
              'circuits-gates-fundamentals': { duration: 40, xp: 200 },
              'circuits-building': { duration: 45, xp: 250 },
              'circuits-analysis-debugging': { duration: 50, xp: 300 },

              // Stage 3
              'algorithms-deutsch': { duration: 60, xp: 400 },
              'algorithms-grover': { duration: 90, xp: 500 },
              'algorithms-shor': { duration: 120, xp: 750 },

              // Stage 4
              'programming-qiskit-intro': { duration: 75, xp: 400 },
              'programming-cirq-fundamentals': { duration: 75, xp: 400 },
              'programming-quantum-ml': { duration: 120, xp: 600 },

              // Stage 5
              'advanced-error-correction': { duration: 150, xp: 800 },
              'advanced-quantum-cryptography': { duration: 120, xp: 700 },
              'advanced-quantum-optimization': { duration: 180, xp: 900 },
            }

            const byId = Object.fromEntries(lessons.map(l=>[l.id,l]))

            const foundationsIds = [
              'primer-classical-vs-quantum',
              'superposition-beginners',
              'measurement-collapse',
              'entanglement-intro'
            ].filter(id=> byId[id])
            // fallback include basics if present
            if(byId['qubit-basics'] && !foundationsIds.includes('qubit-basics')) foundationsIds.unshift('qubit-basics')

            const circuitsIds = [
              'circuits-gates-fundamentals',
              'circuits-building',
              'circuits-analysis-debugging'
            ].filter(id=> byId[id])

            const algorithmsIds = [
              'algorithms-deutsch',
              'algorithms-grover',
              'algorithms-shor'
            ].filter(id=> byId[id])

            const programmingIds = [
              'programming-qiskit-intro',
              'programming-cirq-fundamentals',
              'programming-quantum-ml'
            ].filter(id=> byId[id])

            const advancedIds = [
              'advanced-error-correction',
              'advanced-quantum-cryptography',
              'advanced-quantum-optimization'
            ].filter(id=> byId[id])

            const prog = loadProgress()
            const last = prog?.__lastLessonId
            const completed = (id)=>{
              const entry = prog?.[id]
              const total = byId[id]?.steps?.length || 0
              const done = entry?.completed?.length || 0
              return total>0 && done>=total
            }

            const LessonCard = ({id})=>{
              const l = byId[id]
              const m = meta[id] || { duration: 20, xp: 100 }
              const isDone = completed(id)
              return (
                <button onClick={()=>{ sessionStorage.removeItem(placedKey); start(id) }}
                        className={`w-full text-left p-4 rounded-xl border transition-colors ${isDone?'border-green-500/60 bg-green-500/5':'border-slate-700 bg-slate-800 hover:bg-slate-700'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium">{l.title}</div>
                      <div className="text-sm text-slate-300 mt-1">{l.description || l.content || 'Discover the concept through visuals and hands-on tasks.'}</div>
                      <div className="text-xs text-slate-400 mt-2 flex items-center gap-3">
                        <span>{m.duration} min</span>
                        <span>☆ {String(l.level||'beginner').charAt(0).toUpperCase()+String(l.level||'beginner').slice(1)}</span>
                        <span className="text-purple-300">+{m.xp} XP</span>
                      </div>
                    </div>
                    <div className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center ${isDone?'border-green-400 text-green-400':'border-slate-500 text-slate-500'}`}>
                      {isDone ? '✓' : ''}
                    </div>
                  </div>
                </button>
              )
            }

            return (
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
                <div>
                  {/* Continue button */}
                  {last && byId[last] && (
                    <div className="mb-4">
                      <button className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500" onClick={()=> start(last)}>
                        Continue: {byId[last].title}
                      </button>
                    </div>
                  )}

                  {/* Stage 1 */}
                  <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-8 rounded-full bg-green-600 text-white flex items-center justify-center text-sm">1</div>
                      <div>
                        <div className="font-semibold">Quantum Foundations</div>
                        <div className="text-sm text-slate-300">Start your quantum journey with intuitive concepts and visual explanations</div>
                      </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-3">
                      {foundationsIds.map(id=> <LessonCard key={id} id={id} />)}
                    </div>
                  </div>

                  {/* Stage 2 (Circuits) */}
                  {circuitsIds.length>0 && (
                    <div className="mb-6">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-purple-600 text-white flex items-center justify-center text-sm">2</div>
                        <div>
                          <div className="font-semibold">Quantum Circuits</div>
                          <div className="text-sm text-slate-300">Learn to build and manipulate quantum circuits</div>
                        </div>
                      </div>
                      <div className="grid md:grid-cols-2 gap-3">
                        {circuitsIds.map(id=> <LessonCard key={id} id={id} />)}
                      </div>
                    </div>
                  )}

                  {/* Stage 3 (Algorithms) */}
                  {algorithmsIds.length>0 && (
                    <div className="mb-6">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm">3</div>
                        <div>
                          <div className="font-semibold">Quantum Algorithms</div>
                          <div className="text-sm text-slate-300">Implement famous quantum algorithms and understand their power</div>
                        </div>
                      </div>
                      <div className="grid md:grid-cols-2 gap-3">
                        {algorithmsIds.map(id=> <LessonCard key={id} id={id} />)}
                      </div>
                    </div>
                  )}

                  {/* Stage 4 (Programming) */}
                  {programmingIds.length>0 && (
                    <div className="mb-6">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-orange-600 text-white flex items-center justify-center text-sm">4</div>
                        <div>
                          <div className="font-semibold">Quantum Programming</div>
                          <div className="text-sm text-slate-300">Code quantum algorithms using real frameworks</div>
                        </div>
                      </div>
                      <div className="grid md:grid-cols-2 gap-3">
                        {programmingIds.map(id=> <LessonCard key={id} id={id} />)}
                      </div>
                    </div>
                  )}

                  {/* Stage 5 (Advanced Topics) */}
                  {advancedIds.length>0 && (
                    <div className="mb-6">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center text-sm">5</div>
                        <div>
                          <div className="font-semibold">Advanced Topics</div>
                          <div className="text-sm text-slate-300">Dive into cutting-edge research and applications</div>
                        </div>
                      </div>
                      <div className="grid md:grid-cols-2 gap-3">
                        {advancedIds.map(id=> <LessonCard key={id} id={id} />)}
                      </div>
                    </div>
                  )}
                </div>

                {/* Achievements sidebar */}
                <div className="hidden lg:block">
                  <div className="p-4 rounded-xl border border-slate-700 bg-slate-800/60 sticky top-4">
                    <div className="font-semibold mb-3">Achievements</div>
                    <div className="space-y-2">
                      <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40">
                        <div className="text-sm font-medium">First Steps</div>
                        <div className="text-xs text-slate-300">Complete your first quantum module</div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-900 border border-slate-700 text-slate-400">
                        <div className="text-sm font-medium">Superposition Master</div>
                        <div className="text-xs">Master the concept of quantum superposition</div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-900 border border-slate-700 text-slate-400">
                        <div className="text-sm font-medium">Circuit Builder</div>
                        <div className="text-xs">Build your first quantum circuit</div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-900 border border-slate-700 text-slate-400">
                        <div className="text-sm font-medium">Week Warrior</div>
                        <div className="text-xs">Maintain a 7-day learning streak</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}
        </div>
      )}
    </div>
  )
}

