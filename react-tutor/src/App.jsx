import React from 'react'
import { TutorialProvider } from './context/TutorialContext.jsx'
import TutorialManager from './components/TutorialManager.jsx'
import Gamification from './components/Gamification.jsx'
import SocialPanel from './components/SocialPanel.jsx'

export default function App(){
  return (
    <TutorialProvider>
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <header className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Quantum Tutor</h1>
        </header>
        <main className="p-4 grid grid-cols-1 gap-4">
          <section id="dashboard">
            <TutorialManager />
            <Gamification />
            <SocialPanel />
          </section>
        </main>
      </div>
    </TutorialProvider>
  )
}
