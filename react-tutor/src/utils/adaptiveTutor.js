const adaptiveTutor = {
  hint(lesson, state){
    if(!lesson) return null
    const step = lesson.steps[state.currentStep]
    if(!step) return null
    // Simple heuristic: provide a generic hint for highlighted target
    if(step.action==='highlightElement' && step.target){
      return `Focus on element: ${step.target}`
    }
    if(step.action?.startsWith('require')){
      return 'Try performing the required action in this step.'
    }
    return null
  },
}
export default adaptiveTutor
