import React from 'react'
import { useTutorial } from '../context/TutorialContext.jsx'
import scoring from '../utils/scoring.js'

export default function Gamification(){
  const { state } = useTutorial()
  const stats = scoring.summary(state)

  return (
    <div className="card mt-4">
      <h2 className="text-lg font-semibold mb-2">Gamification</h2>
      <div className="text-sm">Badges: {state.badges.length}</div>
      <div className="text-sm">Streak: {state.streak} days</div>
      <div className="text-sm">Score: {stats.score}</div>
      <div className="text-sm">Level: {stats.level}
      </div>
    </div>
  )
}
