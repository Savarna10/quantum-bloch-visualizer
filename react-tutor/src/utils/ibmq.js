const ibmq = {
  async runExample(){
    const apiKey = import.meta.env.VITE_IBM_QUANTUM_API_KEY
    if(!apiKey){
      return { ok:false, error:'IBM Quantum API key not configured. Set VITE_IBM_QUANTUM_API_KEY in .env.local' }
    }
    // Placeholder call. In real usage, call your backend proxy or IBMQ client.
    return { ok:true, message:'Cloud run simulated', jobId: 'demo-'+Date.now() }
  }
}
export default ibmq
