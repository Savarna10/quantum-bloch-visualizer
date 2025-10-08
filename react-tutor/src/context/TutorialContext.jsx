import React, { createContext, useContext, useMemo, useReducer, useEffect } from 'react'
import tutorials from '../data/tutorials.json'

const TutorialContext = createContext(null)

const initialState = {
  lessons: tutorials || [],
  currentLessonId: null,
  currentStep: 0,
  progress: JSON.parse(localStorage.getItem('qt_progress') || '{}'),
  badges: JSON.parse(localStorage.getItem('qt_badges') || '[]'),
  streak: Number(localStorage.getItem('qt_streak') || '0'),
}

function reducer(state, action){
  switch(action.type){
    case 'START_LESSON':
      return { ...state, currentLessonId: action.id, currentStep: 0 }
    case 'NEXT_STEP':
      return { ...state, currentStep: state.currentStep + 1 }
    case 'SET_PROGRESS':
      return { ...state, progress: action.progress }
    case 'ADD_BADGE':
      return { ...state, badges: [...state.badges, action.badge] }
    case 'SET_STREAK':
      return { ...state, streak: action.streak }
    default:
      return state
  }
}

export function TutorialProvider({ children }){
  const [state, dispatch] = useReducer(reducer, initialState)

  useEffect(()=>{
    localStorage.setItem('qt_progress', JSON.stringify(state.progress))
    localStorage.setItem('qt_badges', JSON.stringify(state.badges))
    localStorage.setItem('qt_streak', String(state.streak))
  }, [state.progress, state.badges, state.streak])

  const value = useMemo(()=>({ state, dispatch }), [state])
  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>
}

export function useTutorial(){
  const ctx = useContext(TutorialContext)
  if(!ctx) throw new Error('useTutorial must be used within TutorialProvider')
  return ctx
}
