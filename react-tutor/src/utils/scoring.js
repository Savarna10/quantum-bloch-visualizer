const scoring = {
  summary(state){
    const completed = Object.values(state.progress||{}).filter(p=>p.completed).length
    const score = completed * 100 + state.streak * 10 + state.badges.length * 50
    const level = Math.floor(score / 250) + 1
    return { score, level }
  }
}
export default scoring
