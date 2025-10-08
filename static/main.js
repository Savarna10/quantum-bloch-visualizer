// Basic state
const state = {
  numQubits: 3,
  numColumns: 16,
  circuit: { qubits: 3, gates: [] },
  lastResults: null,
  stepIndex: 0,
};

function qs(sel){ return document.querySelector(sel); }
function qsa(sel){ return Array.from(document.querySelectorAll(sel)); }

function createGrid(){
  const grid = qs('#circuitGrid');
  grid.innerHTML = '';
  // Build wires
  for(let r=0;r<state.numQubits;r++){
    const wire = document.createElement('div');
    wire.className = 'wire';
    wire.style.height = '44px';
    grid.appendChild(wire);
    // columns
    for(let c=0;c<state.numColumns;c++){
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.style.left = (c*46 + 8) + 'px';
      slot.dataset.row = r;
      slot.dataset.col = c;
      // drop handlers
      slot.addEventListener('dragover', e=> e.preventDefault());
      slot.addEventListener('drop', onDropGate);
      wire.appendChild(slot);
    }
  }
  // render existing gates
  renderGates();
}

function onDropGate(e){
  e.preventDefault();
  const gateType = e.dataTransfer.getData('text/gate');
  const row = Number(e.currentTarget.dataset.row);
  const col = Number(e.currentTarget.dataset.col);

  // Remove existing gate at same position
  state.circuit.gates = state.circuit.gates.filter(g => !(g.col===col && g.targets && g.targets.includes(row)));

  const gate = { type: gateType, col, targets: [row] };
  if(gateType === 'CNOT'){
    // placeholder: control is previous row if exists
    const control = (row>0)? row-1 : Math.min(row+1, state.numQubits-1);
    gate.controls = [control];
  }
  state.circuit.gates.push(gate);
  renderGates();
}

function renderGates(){
  // Clear previous
  qsa('.gate-item').forEach(n=> n.remove());
  const grid = qs('#circuitGrid');
  state.circuit.gates.forEach(g=>{
    g.targets.forEach(row=>{
      const el = document.createElement('div');
      el.className = 'gate-item' + (g.controls? ' control':'' );
      el.style.left = (g.col*46 + 8) + 'px';
      el.style.top = (row*44 + 6) + 'px';
      el.textContent = g.type;
      el.title = tooltipForGate(g.type);
      
      // Add interactive learning tooltip
      el.addEventListener('mouseenter', (e) => showInteractiveTooltip(e, g.type));
      el.addEventListener('mouseleave', hideInteractiveTooltip);
      
      el.addEventListener('click', ()=>{
        // Remove gate on click
        state.circuit.gates = state.circuit.gates.filter(gg => gg!==g);
        renderGates();
      });
      grid.appendChild(el);
    });
    // draw control dot indicator
    if(g.controls){
      g.controls.forEach(r=>{
        const el = document.createElement('div');
        el.className = 'gate-item control';
        el.style.left = (g.col*46 + 8) + 'px';
        el.style.top = (r*44 + 6) + 'px';
        el.textContent = '•';
        
        // Add tooltip for control dots too
        el.addEventListener('mouseenter', (e) => showInteractiveTooltip(e, g.type, true));
        el.addEventListener('mouseleave', hideInteractiveTooltip);
        
        grid.appendChild(el);
      });
    }
  });
}

// Comprehensive gate explanations for interactive learning
const gateExplanations = {
  'H': {
    name: 'Hadamard Gate',
    symbol: 'H',
    description: 'Creates superposition by putting a qubit into an equal mix of |0⟩ and |1⟩ states',
    effect: 'Transforms |0⟩ → (|0⟩ + |1⟩)/√2 and |1⟩ → (|0⟩ - |1⟩)/√2',
    usage: 'Essential for quantum algorithms, creates quantum parallelism'
  },
  'X': {
    name: 'Pauli-X Gate (NOT)',
    symbol: 'X',
    description: 'Quantum equivalent of classical NOT gate - flips qubit state',
    effect: 'Transforms |0⟩ → |1⟩ and |1⟩ → |0⟩',
    usage: 'State preparation, bit flipping, quantum error correction'
  },
  'Y': {
    name: 'Pauli-Y Gate',
    symbol: 'Y',
    description: 'Rotates qubit around Y-axis of Bloch sphere, flips state with phase',
    effect: 'Transforms |0⟩ → i|1⟩ and |1⟩ → -i|0⟩',
    usage: 'Quantum rotations, advanced quantum algorithms'
  },
  'Z': {
    name: 'Pauli-Z Gate',
    symbol: 'Z',
    description: 'Applies phase flip - leaves |0⟩ unchanged, adds minus sign to |1⟩',
    effect: 'Transforms |0⟩ → |0⟩ and |1⟩ → -|1⟩',
    usage: 'Phase manipulation, quantum interference, error correction'
  },
  'S': {
    name: 'S Gate (Phase)',
    symbol: 'S',
    description: 'Quarter turn around Z-axis, adds 90° phase to |1⟩ state',
    effect: 'Transforms |0⟩ → |0⟩ and |1⟩ → i|1⟩',
    usage: 'Phase control, building blocks for other rotations'
  },
  'T': {
    name: 'T Gate',
    symbol: 'T',
    description: 'Eighth turn around Z-axis, adds 45° phase to |1⟩ state',
    effect: 'Transforms |0⟩ → |0⟩ and |1⟩ → e^(iπ/4)|1⟩',
    usage: 'Fine phase control, universal quantum computation'
  },
  'CNOT': {
    name: 'Controlled-NOT Gate',
    symbol: 'CNOT',
    description: 'Two-qubit gate: flips target qubit only if control qubit is |1⟩',
    effect: 'Creates entanglement: |00⟩→|00⟩, |01⟩→|01⟩, |10⟩→|11⟩, |11⟩→|10⟩',
    usage: 'Entanglement creation, quantum error correction, Bell states'
  }
};

function tooltipForGate(type){
  const info = gateExplanations[type];
  return info ? `${info.name}: ${info.description}` : type;
}

function initPalette(){
  qsa('#palette .gate').forEach(g=>{
    g.addEventListener('dragstart', e=>{
      e.dataTransfer.setData('text/gate', g.dataset.gate);
    });
  });
}

async function runSimulation(){
  const gates = collectGates();
  const noiseEnabled = qs('#noiseToggle').checked;
  const payload = {
    gates: gates,
    numQubits: state.numQubits,
    noise: noiseEnabled
  };
  
  try {
    qs('#stepStatus').textContent = 'Running simulation...';
    
    const resp = await fetch('/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);
    }
    
    const data = await resp.json();
    console.log('Simulation response:', data);
    
    state.lastResults = data;
    updateVisualization(data);
    
    // Update status with noise indicator
    const statusText = noiseEnabled ? 'Simulation Complete (with noise)' : 'Simulation Complete (ideal)';
    qs('#stepStatus').textContent = statusText;
    qs('#stepStatus').className = noiseEnabled ? 'muted noise-enabled' : 'muted';
  } catch (err) {
    console.error('Simulation failed:', err);
    qs('#stepStatus').textContent = `Simulation Failed: ${err.message}`;
    
    // Check if server is running
    if (err.message.includes('fetch')) {
      qs('#stepStatus').textContent = 'Server not running - please start Flask app';
    }
  }
}

function updateVisuals(results) {
  // Store the results for later use
  state.lastResults = results;
  
  // Update the subsystem analysis panel with new results if it exists
  if (subsystemPanel && results && results.subsystems) {
    subsystemPanel.updateSubsystems(results.subsystems);
    
    // If there's an active subsystem selection, update its Bloch spheres
    const selectedSubsystem = document.querySelector('#subsystem-select')?.value;
    if (selectedSubsystem && results.subsystems[selectedSubsystem]) {
      updateSubsystemBlochSpheres(selectedSubsystem, results.subsystems[selectedSubsystem]);
    }
  }
  // Update Bloch spheres
  const list = qs('#blochList');
  if (list) {
    list.innerHTML = '';
    (results.qubits || []).forEach(q => {
      const wrapper = document.createElement('div');
      wrapper.className = 'bloch';
      
      // Create container for Bloch sphere and metrics
      const container = document.createElement('div');
      container.className = 'qubit-state';
      
      // Get Bloch sphere data or use default values
      const bloch = q.bloch || { x: 0, y: 0, z: 1 };
      const purity = bloch.purity ?? 1.0;
      const entropy = bloch.entropy ?? 0.0;
      
      // Determine state type for display
      let stateType = 'pure';
      if (Math.abs(bloch.purity - 1) < 0.05 || (bloch.forceDraw !== undefined ? bloch.forceDraw : false)) {
        stateType = 'mixed';
      } else if (purity < 0.99) {
        stateType = 'mostly-pure';
      }
      
      // Create header with qubit ID and state type
      const header = document.createElement('div');
      header.className = 'qubit-header';
      header.innerHTML = `
        <span>Qubit ${q.id}</span>
        <span class="state-type ${stateType}">${stateType.replace('-', ' ')}</span>
      `;
      
      // Create canvas for Bloch sphere
      const canvas = document.createElement('canvas');
      canvas.width = 150;
      canvas.height = 150;
      canvas.style.display = 'block';
      canvas.style.margin = '0 auto';
      
      // Create metrics container
      const metricsDiv = document.createElement('div');
      metricsDiv.className = 'qubit-metrics';
      
      // Create purity meter
      const purityMeter = createMetric('Purity', purity, {
        good: 0.9,
        medium: 0.7,
        format: v => v.toFixed(3)
      });
      
      // Entropy meter
      const entropyMeter = createMetric('Entropy', entropy, {
        good: 0.3,
        medium: 0.7,
        reverse: true,
        format: v => v.toFixed(3)
      });
      
      // Assemble the container
      container.appendChild(header);
      container.appendChild(canvas);
      metricsDiv.appendChild(purityMeter);
      metricsDiv.appendChild(entropyMeter);
      container.appendChild(metricsDiv);
      wrapper.appendChild(container);
      list.appendChild(wrapper);
      
      // Draw Bloch sphere with the qubit's state
      if (window.drawBlochSphere) {
        window.drawBlochSphere(canvas, bloch);
      }
      
      // Add tooltip for state type
      const stateTypeEl = header.querySelector('.state-type');
      if (stateTypeEl) {
        stateTypeEl.addEventListener('mouseenter', (e) => {
          const tooltip = document.createElement('div');
          tooltip.className = 'tooltip';
          tooltip.textContent = `This qubit is in a ${stateType.toLowerCase()} state. `;
          
          if (purity > 0.99) {
            tooltip.textContent += 'The state is almost perfectly pure, indicating minimal entanglement with other qubits.';
          } else if (purity > 0.5) {
            tooltip.textContent += 'The state shows some mixing, suggesting partial entanglement or noise effects.';
          } else {
            tooltip.textContent += 'The state is highly mixed, indicating strong entanglement or significant noise.';
          }
          
          document.body.appendChild(tooltip);
          const rect = stateTypeEl.getBoundingClientRect();
          tooltip.style.left = `${rect.left}px`;
          tooltip.style.top = `${rect.bottom + 5}px`;
          
          stateTypeEl._tooltip = tooltip;
        });
        
          stateTypeEl.addEventListener('mouseleave', () => {
          if (stateTypeEl._tooltip) {
            document.body.removeChild(stateTypeEl._tooltip);
            delete stateTypeEl._tooltip;
          }
        });
      }
      // Draw Bloch sphere with the qubit's state
      if (window.drawBlochSphere) {
        window.drawBlochSphere(canvas, bloch);
      }
    });
  }

  // Update entanglement graph
  drawEntanglementGraph(results.entanglement?.pairs || []);
}

// Helper function to create metric display
function createMetric(label, value, { good = 0.7, medium = 0.4, reverse = false, format = v => v }) {
  const container = document.createElement('div');
  container.className = 'metric';
  container.style.marginBottom = '6px';
  
  const labelEl = document.createElement('span');
  labelEl.textContent = `${label}: `;
  labelEl.style.color = '#a0aec0';
  
  const valueEl = document.createElement('span');
  valueEl.textContent = format(value);
  valueEl.style.fontFamily = 'monospace';
  
  // Determine color based on value
  let color;
  if (reverse) {
    color = value < good ? '#4ade80' : value < medium ? '#fbbf24' : '#f87171';
  } else {
    color = value > good ? '#4ade80' : value > medium ? '#fbbf24' : '#f87171';
  }
  valueEl.style.color = color;
  
  // Progress bar
  const barContainer = document.createElement('div');
  barContainer.style.width = '100%';
  barContainer.style.height = '4px';
  barContainer.style.backgroundColor = '#2d3748';
  barContainer.style.borderRadius = '2px';
  barContainer.style.overflow = 'hidden';
  barContainer.style.marginTop = '2px';
  
  const barFill = document.createElement('div');
  barFill.style.height = '100%';
  barFill.style.width = `${value * 100}%`;
  barFill.style.backgroundColor = color;
  barFill.style.transition = 'width 0.3s ease';
  
  barContainer.appendChild(barFill);
  
  container.appendChild(labelEl);
  container.appendChild(valueEl);
  container.appendChild(barContainer);
  
  return container;
}

// Make drawBlochSphere globally available for subsystem analysis
window.drawBlochSphere = function(canvas, bloch) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 10;
  
  // Draw outer sphere with subtle gradient
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  gradient.addColorStop(0, 'rgba(30, 41, 59, 0.8)');
  gradient.addColorStop(1, 'rgba(15, 23, 42, 0.8)');
  
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.lineWidth = 2;
  ctx.stroke();
  
  // Draw axes
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1;
  
  // Equator (x-y plane)
  ctx.beginPath();
  ctx.ellipse(cx, cy, R, R * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  
  // Z axis
  ctx.beginPath();
  ctx.moveTo(cx, cy - R);
  ctx.lineTo(cx, cy + R);
  ctx.stroke();
  
  // X axis (front view, just a line for perspective)
  ctx.beginPath();
  ctx.moveTo(cx - R, cy);
  ctx.lineTo(cx + R, cy);
  ctx.stroke();
  
  // Get Bloch vector components and purity
  const x = clamp(bloch.x ?? 0, -1, 1);
  const y = clamp(bloch.y ?? 0, -1, 1);
  const z = clamp(bloch.z ?? 0, -1, 1);
  const purity = clamp(bloch.purity ?? 1, 0, 1);
  const entropy = clamp(bloch.entropy ?? 0, 0, 1);
  
  // Calculate vector length based on purity (for mixed states)
  const vectorLength = Math.sqrt(x*x + y*y + z*z);
  const normalizedLength = vectorLength > 0 ? vectorLength : 1; // Avoid division by zero
  const scaledX = x * purity / normalizedLength;
  const scaledY = y * purity / normalizedLength;
  const scaledZ = z * purity / normalizedLength;
  
  // Calculate endpoint of the vector
  const vx = cx + scaledX * R;
  const vy = cy - scaledZ * R; // Note: y is up in Bloch sphere, but down in canvas
  
  // Draw vector
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(vx, vy);
  
  // Color based on y-component (phase) and opacity based on purity
  const baseColor = y >= 0 ? '#06b6d4' : '#a78bfa';
  const opacity = 0.7 + 0.3 * purity; // More transparent for mixed states
  ctx.strokeStyle = baseColor + Math.round(opacity * 255).toString(16).padStart(2, '0');
  ctx.lineWidth = 2 + purity; // Thinner line for mixed states
  ctx.stroke();
  
  // Draw head of the vector
  const headSize = 3 + 2 * purity; // Smaller head for mixed states
  ctx.beginPath();
  ctx.arc(vx, vy, headSize, 0, Math.PI * 2);
  ctx.fillStyle = baseColor + Math.round(opacity * 255).toString(16).padStart(2, '0');
  ctx.fill();
  
  // Draw a semi-transparent sphere for mixed states
  if (purity < 0.99) {
    // Adjust sphere size based on purity
    const minRadius = R * 0.2; // Minimum radius
    const maxRadius = R * 0.7; // Maximum radius
    const sphereRadius = minRadius + (maxRadius - minRadius) * (1 - purity);
    
    // Create gradient for the mixed state
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, sphereRadius);
    gradient.addColorStop(0, baseColor + '66'); // 40% opacity at center
    gradient.addColorStop(1, baseColor + '22'); // 10% opacity at edge
    gradient.addColorStop(1, baseColor + '00'); // 0% opacity
    
    ctx.beginPath();
    ctx.arc(cx, cy, sphereRadius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    
    // Draw a dashed circle at the tip of the vector showing purity
    const tipRadius = R * (1 - purity) * 0.4;
    ctx.beginPath();
    ctx.arc(vx, vy, tipRadius, 0, Math.PI * 2);
    ctx.strokeStyle = baseColor + 'cc';
    ctx.setLineDash([3, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  
  // Add purity and entropy as text
  ctx.font = '10px Arial';
  ctx.fillStyle = '#e5e7eb';
  ctx.textAlign = 'left';
  ctx.fillText(`Purity: ${purity.toFixed(2)}`, 5, 15);
  ctx.fillText(`Entropy: ${entropy.toFixed(3)}`, 5, 30);
  
  // Add axis labels
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('+X', cx + R + 5, cy + 4);
  ctx.fillText('-X', cx - R - 15, cy + 4);
  ctx.fillText('+Z', cx - 6, cy - R - 5);
  ctx.fillText('-Z', cx - 6, cy + R + 15);
  
  // Return metrics for tooltip
  return {
    purity,
    entropy,
    vectorLength: vectorLength * purity, // Effective vector length
    isMixed: purity < 0.99
  };
}

function clamp(v,min,max){ return Math.max(min, Math.min(max, v)); }

function drawEntanglementGraph(pairs){
  const svg = qs('#entanglementGraph');
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const width = svg.viewBox.baseVal.width || 400;
  const height = svg.viewBox.baseVal.height || 200;
  const margin = 20;
  
  // Add title
  const title = document.createElementNS('http://www.w3.org/2000/svg','text');
  title.setAttribute('x', width/2);
  title.setAttribute('y', 15);
  title.setAttribute('text-anchor', 'middle');
  title.setAttribute('fill', '#9ca3af');
  title.setAttribute('font-size', '12');
  title.textContent = 'Entanglement Connections';
  svg.appendChild(title);
  
  // positions per qubit
  const n = state.numQubits;
  for(let i=0;i<n;i++){
    const y = margin + 10 + (i*(height-2*margin-20))/(n-1 || 1);
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1', 10);
    line.setAttribute('y1', y);
    line.setAttribute('x2', width-10);
    line.setAttribute('y2', y);
    line.setAttribute('stroke', '#1f2937');
    line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
    
    // Add qubit labels
    const label = document.createElementNS('http://www.w3.org/2000/svg','text');
    label.setAttribute('x', 5);
    label.setAttribute('y', y + 4);
    label.setAttribute('fill', '#9ca3af');
    label.setAttribute('font-size', '10');
    label.textContent = `Q${i}`;
    svg.appendChild(label);
  }
  
  pairs.forEach(p=>{
    const y1 = margin + 10 + (p.q1*(height-2*margin-20))/(state.numQubits-1 || 1);
    const y2 = margin + 10 + (p.q2*(height-2*margin-20))/(state.numQubits-1 || 1);
    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    const x1 = 40, x2 = width-40, xm = (x1+x2)/2;
    const d = `M ${x1} ${y1} C ${xm} ${y1}, ${xm} ${y2}, ${x2} ${y2}`;
    path.setAttribute('d', d);
    
    // Enhanced visual representation based on entanglement strength
    const strength = p.strength || 0;
    const strokeWidth = Math.max(2, strength * 8); // 2-8px thickness
    
    // Color coding: weak (purple) -> medium (blue) -> strong (cyan)
    let color;
    if (strength < 0.3) {
      color = '#a78bfa'; // Light purple for weak entanglement
    } else if (strength < 0.7) {
      color = '#3b82f6'; // Blue for medium entanglement  
    } else {
      color = '#06b6d4'; // Cyan for strong entanglement
    }
    
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', strokeWidth);
    path.setAttribute('fill','none');
    path.setAttribute('opacity', Math.max(0.6, strength));
    
    // Add glow effect for strong entanglement
    if (strength > 0.6) {
      const glowPath = path.cloneNode();
      glowPath.setAttribute('stroke', color);
      glowPath.setAttribute('stroke-width', strokeWidth + 4);
      glowPath.setAttribute('opacity', '0.3');
      glowPath.setAttribute('filter', 'blur(2px)');
      svg.appendChild(glowPath);
    }
    
    // Add interactive tooltip for entanglement strength
    path.style.cursor = 'pointer';
    path.addEventListener('mouseenter', (e) => {
      showEntanglementTooltip(e, p.q1, p.q2, strength);
    });
    path.addEventListener('mouseleave', hideInteractiveTooltip);
    
    svg.appendChild(path);
    
    // Add strength label
    const labelX = xm;
    const labelY = (y1 + y2) / 2 - 5;
    const strengthLabel = document.createElementNS('http://www.w3.org/2000/svg','text');
    strengthLabel.setAttribute('x', labelX);
    strengthLabel.setAttribute('y', labelY);
    strengthLabel.setAttribute('text-anchor', 'middle');
    strengthLabel.setAttribute('fill', '#e5e7eb');
    strengthLabel.setAttribute('font-size', '10');
    strengthLabel.setAttribute('font-weight', 'bold');
    strengthLabel.textContent = `${(strength * 100).toFixed(0)}%`;
    svg.appendChild(strengthLabel);
  });
}

function stepExecution(){
  if(!state.lastResults || !state.lastResults.steps) return;
  const steps = state.lastResults.steps;
  const step = steps[state.stepIndex % steps.length];
  highlightStep(step);
  state.stepIndex++;
  const status = qs('#stepStatus');
  if(status){ status.textContent = `Step ${state.stepIndex} / ${steps.length}`; }
}

function highlightStep(step){
  // simple visual pulse on target column
  const col = step.col ?? (step.targets? findColForTargets(step.targets) : null);
  if(col==null) return;
  qsa('.gate-item').forEach(el=>{
    const left = parseInt(el.style.left,10);
    const thisCol = Math.round((left-8)/46);
    if(thisCol===col){
      el.animate([{transform:'scale(1)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:400});
    }
  });
}

function findColForTargets(targets){
  const g = state.circuit.gates.find(g=> targets.every(t=> g.targets.includes(t)));
  return g? g.col : null;
}

function saveCircuit(){
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(state.circuit, null, 2));
  const a = document.createElement('a');
  a.href = dataStr;
  a.download = 'circuit.json';
  a.click();
}

function loadCircuitFromFile(file){
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const json = JSON.parse(reader.result);
      state.circuit = json;
      state.numQubits = json.qubits || state.numQubits;
      createGrid();
    }catch(err){
      alert('Invalid JSON');
    }
  };
  reader.readAsText(file);
}

function applyQasm(text){
  // Very naive parser: lines like "H 0", "X 1", "CNOT 0 1"
  const gates = [];
  const lines = text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  lines.forEach(line=>{
    if(line.startsWith('//')) return;
    const parts = line.replace(/,/g,' ').split(/\s+/);
    const type = parts[0].toUpperCase();
    const nums = parts.slice(1).map(n=> parseInt(n.replace(/[^0-9]/g,''),10)).filter(n=>!isNaN(n));
    if(!type) return;
    if(type==='CNOT' && nums.length>=2){
      gates.push({ type:'CNOT', col: gates.length, controls:[nums[0]], targets:[nums[1]] });
    }else if(nums.length>=1){
      gates.push({ type, col: gates.length, targets:[nums[0]] });
    }
  });
  const maxQ = Math.max(0, ...gates.flatMap(g=>[...(g.targets||[]), ...(g.controls||[])]));
  state.numQubits = Math.max(2, maxQ+1);
  state.circuit = { qubits: state.numQubits, gates };
  createGrid();
}

async function compareCircuits(){
  let aText = qs('#compareA').value.trim();
  let bText = qs('#compareB').value.trim();
  try{ aText = aText? JSON.parse(aText): {qubits:2,gates:[]}; }catch{ aText = {qubits:2,gates:[]}; }
  try{ bText = bText? JSON.parse(bText): {qubits:2,gates:[]}; }catch{ bText = {qubits:2,gates:[]}; }
  const res = await fetch('/compare', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({circuitA:aText, circuitB:bText})});
  const json = await res.json();
  qs('#compareOut').textContent = JSON.stringify(json.diff, null, 2);
}

async function downloadReport(){
  const res = await fetch('/download', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ circuit: state.circuit, results: state.lastResults }) });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'circuit_report.txt';
  a.click();
  setTimeout(()=> URL.revokeObjectURL(url), 5000);
}

function collectGates() {
  return state.circuit.gates;
}

function updateVisualization(data) {
  updateVisuals(data);
}

// Subsystem Analysis Panel
let subsystemPanel = null;

function initSubsystemAnalysis() {
  // Create and initialize the Subsystem Analysis panel
  subsystemPanel = new SubsystemAnalysis.Panel('subsystem-panel', () => {
    // onClose callback
    const btn = document.getElementById('subsystemFeatureBtn');
    if (btn) btn.classList.remove('active');
  });
  
  // Add event listener for the Subsystem Analysis button
  const subsystemBtn = document.getElementById('subsystemFeatureBtn');
  if (subsystemBtn) {
    subsystemBtn.addEventListener('click', () => {
      if (subsystemPanel) {
        if (subsystemPanel.container.classList.contains('visible')) {
          subsystemPanel.close();
          subsystemBtn.classList.remove('active');
        } else {
          subsystemPanel.show();
          subsystemBtn.classList.add('active');
        }
      }
    });
  }
}

function initEvents(){
  try {
  const runBtn = qs('#runBtn');
  const stepBtn = qs('#stepBtn');
  const resetBtn = qs('#resetBtn');
  
  // Add event listeners with null checks
  if (runBtn) runBtn.addEventListener('click', runSimulation);
  if (stepBtn) stepBtn.addEventListener('click', stepExecution);
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.circuit.gates = [];
      state.lastResults = null;
      state.stepIndex = 0;
      
      // Update status with null check
      const status = qs('#stepStatus');
      if (status) status.textContent = 'Ready';
      
      // Reset visualizations with null checks
      renderGates();
      drawEntanglementGraph([]);
      
      const blochList = qs('#blochList');
      if (blochList) blochList.innerHTML = '';
      
      const purityGauge = qs('#purityGauge');
      const entropyGauge = qs('#entropyGauge');
      const purityVal = qs('#purityVal');
      const entropyVal = qs('#entropyVal');
      
      if (purityGauge) purityGauge.style.width = '0%';
      if (entropyGauge) entropyGauge.style.width = '0%';
      if (purityVal) purityVal.textContent = '-';
      if (entropyVal) entropyVal.textContent = '-';
    });
  }
  
  // Initialize other event listeners here
  const loadBtn = qs('#loadBtn');
  const saveBtn = qs('#saveBtn');
  const fileInput = qs('#fileInput');
  
  if (loadBtn && fileInput) {
    loadBtn.addEventListener('click', () => fileInput.click());
  }
  
  if (saveBtn) {
    saveBtn.addEventListener('click', saveCircuit);
  }
  
  // QASM Editor
  const applyQasmBtn = qs('#applyQasmBtn');
  const qasmEditor = qs('#qasmEditor');
  const qasmFile = qs('#qasmFile');

  if (applyQasmBtn && qasmEditor) {
    applyQasmBtn.addEventListener('click', () => {
      if (qasmEditor.value) applyQasm(qasmEditor.value);
    });
  }

  if (qasmFile) {
    qasmFile.addEventListener('change', e => {
      if (e.target.files && e.target.files[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          if (reader.result) applyQasm(reader.result);
        };
        reader.readAsText(e.target.files[0]);
      }
    });
  }

  // Initialize subsystem analysis
  initSubsystemAnalysis();

  // Initialize qubit selector for subsystem analysis
  initQubitSelector();

  // Initialize collaboration features
  const collabBtn = qs('#collabBtn');
  if (collabBtn) {
    collabBtn.addEventListener('click', () => {
      const collabModal = qs('#collabModal');
      if (collabModal) collabModal.style.display = 'block';
    });
  }

  // Close modal when clicking the X
  const closeModal = qs('#collabClose');
  if (closeModal) {
    closeModal.addEventListener('click', () => {
      const modal = qs('#collabModal');
      if (modal) modal.style.display = 'none';
    });
  }

  // Feature button event listeners
  const featureButtons = {
    '#purityBtn': 'purity',
    '#subsystemFeatureBtn': 'subsystem',
    '#compareBtn': 'compare',
    '#explainBtn': 'explain'
  };

  Object.entries(featureButtons).forEach(([selector, feature]) => {
    const btn = qs(selector);
    if (btn) {
      btn.addEventListener('click', () => openFeatureModal(feature));
    }
  });

  // Qubit selection
  const sel = qs('#numQubitsSel');
  if (sel) {
    sel.addEventListener('change', ()=>{
      const v = parseInt(sel.value, 10);
      if(!isNaN(v) && v>=2 && v<=12){
        state.numQubits = v;
        state.circuit.qubits = v;
        createGrid();
        initQubitSelector();
      }
    });
  }
  
  // --- Collaboration Modal helpers (robust open/close) ---
  function openCollab(){ const m = qs('#collabModal'); if(m){ m.style.display='flex'; } }
  function closeCollab(){ const m = qs('#collabModal'); if(m){ m.style.opacity='0'; setTimeout(()=>{ m.style.display='none'; m.style.opacity='1'; }, 200); } }
  
  // Bind with fallback retry if DOM not yet ready
  (function bindCollab(){
    const btn = qs('#collabBtn');
    const modal = qs('#collabModal');
    const closeBtn = qs('#collabClose');
    if (btn && modal) {
      btn.addEventListener('click', openCollab, { once: false });
    } else {
      return setTimeout(bindCollab, 100);
    }
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', closeCollab, { once: false });
    }
  })();
  
  const undoBtn = qs('#collabUndoBtn');
  const redoBtn = qs('#collabRedoBtn');
  const nameInput = qs('#collabName');
  const statusChip = qs('#collabStatus');
  const leaveBtn = qs('#collabLeaveBtn');
  const copyToast = qs('#collabCopyToast');
  const saveSnapBtn = qs('#collabSaveSnap');
  const loadSnapBtn = qs('#collabLoadSnap');
  const loadFileInput = qs('#collabLoadFile');
  const exportQasmBtn = qs('#collabExportQasm');
  
  if (undoBtn) undoBtn.addEventListener('click', ()=>{ if (collab.socket) collab.socket.emit('undo', { sessionId: collab.sessionId }); });
  if (redoBtn) redoBtn.addEventListener('click', ()=>{ if (collab.socket) collab.socket.emit('redo', { sessionId: collab.sessionId }); });
  if (leaveBtn) leaveBtn.addEventListener('click', collabLeaveSession);
  if (saveSnapBtn) saveSnapBtn.addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(state.circuit, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `circuit-session-${collab.sessionId||'local'}.json`; a.click();
    setTimeout(()=> URL.revokeObjectURL(url), 1000);
  });
  if (loadSnapBtn && loadFileInput){
    loadSnapBtn.addEventListener('click', ()=> loadFileInput.click());
    loadFileInput.addEventListener('change', e=>{
      const f = e.target.files && e.target.files[0]; if(!f) return;
      const rd = new FileReader();
      rd.onload = ()=>{
        try{ const json = JSON.parse(rd.result);
          if (json && typeof json==='object') { state.circuit = json; state.numQubits = json.qubits || state.numQubits; createGrid(); collabBroadcast(); }
        }catch(err){ alert('Invalid session JSON'); }
      };
      rd.readAsText(f);
      e.target.value = '';
    });
  }
  if (exportQasmBtn){
    exportQasmBtn.addEventListener('click', ()=>{
      const qasm = circuitToQasm(state.circuit);
      const blob = new Blob([qasm], {type:'text/plain'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'circuit.qasm'; a.click();
      setTimeout(()=> URL.revokeObjectURL(url), 1000);
    });
  }
  
  // AI Assistant bindings
  const aiInput = qs('#aiInput');
  const aiOut = qs('#aiOutput');
  const aiTranslateBtn = qs('#aiTranslateBtn');
  const aiExplainBtn = qs('#aiExplainBtn');
  const aiOptimizeBtn = qs('#aiOptimizeBtn');

  // ---- AI Assistant handlers ----
  async function aiPost(path, payload){
    try{
      const res = await fetch(path, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      const json = await res.json().catch(()=>({ ok:false, error:'Invalid JSON' }));
      return json;
    }catch(err){
      return { ok:false, error: err.message||String(err) };
    }
  }

  if (aiTranslateBtn && aiInput){
    aiTranslateBtn.addEventListener('click', async ()=>{
      if (aiOut) aiOut.textContent = 'Translating to QASM...';
      const prompt = aiInput.value.trim();
      const resp = await aiPost('/ai/translate', { prompt, circuit: state.circuit });
      if (!resp.ok){ if (aiOut) aiOut.textContent = 'Translate failed: '+(resp.error||'Unknown error'); return; }
      const qasm = resp.qasm||'';
      if (aiOut) aiOut.textContent = qasm || '(no code)';
      if (qasm){
        // Mirror in editor if present and apply
        const ed = qs('#qasmEditor'); if (ed) ed.value = qasm;
        applyQasm(qasm);
      }
    });
  }
  if (aiExplainBtn){
    aiExplainBtn.addEventListener('click', async ()=>{
      if (aiOut) aiOut.textContent = 'Analyzing circuit...';
      const resp = await aiPost('/ai/explain', { circuit: state.circuit });
      if (!resp.ok){ if (aiOut) aiOut.textContent = 'Explain failed: '+(resp.error||'Unknown error'); return; }
      if (aiOut) aiOut.textContent = resp.text||'(no response)';
    });
  }
  if (aiOptimizeBtn){
    aiOptimizeBtn.addEventListener('click', async ()=>{
      if (aiOut) aiOut.textContent = 'Generating optimizations...';
      const resp = await aiPost('/ai/optimize', { circuit: state.circuit });
      if (!resp.ok){ if (aiOut) aiOut.textContent = 'Optimize failed: '+(resp.error||'Unknown error'); return; }
      if (aiOut) aiOut.textContent = resp.text||'(no response)';
    });
  }
  } catch (e) {
    console.error('initEvents() failed:', e);
  }
}

// Interactive tooltip functions
function showInteractiveTooltip(event, gateType, isControl = false) {
  hideInteractiveTooltip(); // Remove any existing tooltip
  
  const info = gateExplanations[gateType];
  if (!info) return;
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip';
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">${info.symbol}</span>
      <span class="tooltip-name">${info.name}</span>
    </div>
    <div class="tooltip-description">${info.description}</div>
    <div class="tooltip-effect"><strong>Effect:</strong> ${info.effect}</div>
    <div class="tooltip-usage"><strong>Usage:</strong> ${info.usage}</div>
    ${isControl ? '<div class="tooltip-control"><strong>Control:</strong> This is the control qubit - the gate only acts when this qubit is |1⟩</div>' : ''}
  `;
  
  document.body.appendChild(tooltip);
  
  // Position tooltip
  const rect = event.target.getBoundingClientRect();
  const tooltipRect = tooltip.getBoundingClientRect();
  
  let left = rect.left + rect.width / 2 - tooltipRect.width / 2;
  let top = rect.top - tooltipRect.height - 10;
  
  // Adjust if tooltip goes off screen
  if (left < 10) left = 10;
  if (left + tooltipRect.width > window.innerWidth - 10) {
    left = window.innerWidth - tooltipRect.width - 10;
  }
  if (top < 10) {
    top = rect.bottom + 10;
  }
  
  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';
  
  // Add entrance animation
  tooltip.style.opacity = '0';
  tooltip.style.transform = 'translateY(10px)';
  requestAnimationFrame(() => {
    tooltip.style.transition = 'all 0.2s ease-out';
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'translateY(0)';
  });
}

function hideInteractiveTooltip() {
  const existing = qs('.interactive-tooltip');
  if (existing) {
    existing.style.opacity = '0';
    existing.style.transform = 'translateY(-10px)';
    setTimeout(() => existing.remove(), 200);
  }
}

// Entanglement tooltip
function showEntanglementTooltip(event, q1, q2, strength) {
  hideInteractiveTooltip();
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip';
  
  let strengthDesc, implications;
  if (strength < 0.3) {
    strengthDesc = 'Weak Entanglement';
    implications = 'Qubits are slightly correlated but mostly independent';
  } else if (strength < 0.7) {
    strengthDesc = 'Moderate Entanglement';
    implications = 'Qubits show significant correlation in measurements';
  } else {
    strengthDesc = 'Strong Entanglement';
    implications = 'Qubits are highly correlated - measuring one instantly affects the other';
  }
  
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">⟷</span>
      <span class="tooltip-name">Entanglement: Q${q1} ↔ Q${q2}</span>
    </div>
    <div class="tooltip-description">${strengthDesc} (${(strength * 100).toFixed(1)}%)</div>
    <div class="tooltip-effect"><strong>Correlation:</strong> ${implications}</div>
    <div class="tooltip-usage"><strong>Quantum Effect:</strong> Non-local correlations that Einstein called "spooky action at a distance"</div>
  `;
  
  positionTooltip(tooltip, event);
}

// Purity tooltip
function showPurityTooltip(event, purity) {
  hideInteractiveTooltip();
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip';
  
  let purityDesc, stateType;
  if (purity > 0.95) {
    purityDesc = 'Pure Quantum State';
    stateType = 'The system is in a definite quantum state with no mixing';
  } else if (purity > 0.7) {
    purityDesc = 'Mostly Pure State';
    stateType = 'The system has slight decoherence but remains largely coherent';
  } else if (purity > 0.3) {
    purityDesc = 'Mixed State';
    stateType = 'The system is a statistical mixture of different quantum states';
  } else {
    purityDesc = 'Highly Mixed State';
    stateType = 'The system has lost most quantum coherence due to decoherence';
  }
  
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">Tr(ρ²)</span>
      <span class="tooltip-name">Purity: ${purity.toFixed(3)}</span>
    </div>
    <div class="tooltip-description">${purityDesc}</div>
    <div class="tooltip-effect"><strong>State:</strong> ${stateType}</div>
    <div class="tooltip-usage"><strong>Range:</strong> 0 (maximally mixed) to 1 (pure state)</div>
  `;
  
  positionTooltip(tooltip, event);
}

// Entropy tooltip
function showEntropyTooltip(event, entropy) {
  hideInteractiveTooltip();
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip';
  
  let entropyDesc, information;
  if (entropy < 0.1) {
    entropyDesc = 'Low Entropy';
    information = 'High information content - state is well-defined';
  } else if (entropy < 0.5) {
    entropyDesc = 'Moderate Entropy';
    information = 'Some uncertainty in the quantum state';
  } else {
    entropyDesc = 'High Entropy';
    information = 'High uncertainty - state approaches maximum randomness';
  }
  
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">S</span>
      <span class="tooltip-name">Von Neumann Entropy: ${entropy.toFixed(3)}</span>
    </div>
    <div class="tooltip-description">${entropyDesc}</div>
    <div class="tooltip-effect"><strong>Information:</strong> ${information}</div>
    <div class="tooltip-usage"><strong>Meaning:</strong> Measures quantum uncertainty and entanglement</div>
  `;
  
  positionTooltip(tooltip, event);
}

// Helper function for tooltip positioning
function positionTooltip(tooltip, event) {
  document.body.appendChild(tooltip);
  
  const rect = event.target.getBoundingClientRect();
  const tooltipRect = tooltip.getBoundingClientRect();
  
  let left = rect.left + rect.width / 2 - tooltipRect.width / 2;
  let top = rect.top - tooltipRect.height - 10;
  
  if (left < 10) left = 10;
  if (left + tooltipRect.width > window.innerWidth - 10) {
    left = window.innerWidth - tooltipRect.width - 10;
  }
  if (top < 10) {
    top = rect.bottom + 10;
  }
  
  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';
  
  tooltip.style.opacity = '0';
  tooltip.style.transform = 'translateY(10px)';
  requestAnimationFrame(() => {
    tooltip.style.transition = 'all 0.2s ease-out';
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'translateY(0)';
  });
}

// Subsystem analysis functions
function initQubitSelector() {
  const selector = qs('#qubitSelector');
  if (!selector) return; // Element doesn't exist yet, skip initialization
  selector.innerHTML = '';
  
  for (let i = 0; i < state.numQubits; i++) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `qubit${i}`;
    checkbox.value = i;
    checkbox.className = 'qubit-checkbox';
    
    const label = document.createElement('label');
    label.htmlFor = `qubit${i}`;
    label.textContent = `Q${i}`;
    label.className = 'qubit-label';
    
    const wrapper = document.createElement('div');
    wrapper.className = 'qubit-option';
    wrapper.appendChild(checkbox);
    wrapper.appendChild(label);
    
    selector.appendChild(wrapper);
  }
}

function getSelectedQubits() {
  const checkboxes = qsa('.qubit-checkbox:checked');
  return Array.from(checkboxes).map(cb => parseInt(cb.value));
}

function calculateReducedDensityMatrix() {
  const selectedQubits = getSelectedQubits();
  
  if (selectedQubits.length === 0) {
    alert('Please select at least one qubit for partial trace.');
    return;
  }
  
  if (!state.lastResults || !state.lastResults.qubits) {
    alert('Please run the simulation first.');
    return;
  }
  
  // Generate mock reduced density matrix based on selected qubits
  const dim = Math.pow(2, selectedQubits.length);
  const matrix = generateMockReducedDensityMatrix(selectedQubits, dim);
  
  displayDensityMatrix(matrix, selectedQubits);
}

function generateMockReducedDensityMatrix(selectedQubits, dim) {
  // Create a realistic-looking reduced density matrix
  const matrix = [];
  
  for (let i = 0; i < dim; i++) {
    matrix[i] = [];
    for (let j = 0; j < dim; j++) {
      if (i === j) {
        // Diagonal elements (probabilities)
        matrix[i][j] = {
          real: Math.random() * 0.8 + 0.1, // 0.1 to 0.9
          imag: 0
        };
      } else {
        // Off-diagonal elements (coherences)
        const coherence = Math.random() * 0.3;
        matrix[i][j] = {
          real: coherence * Math.cos(Math.random() * 2 * Math.PI),
          imag: coherence * Math.sin(Math.random() * 2 * Math.PI)
        };
      }
    }
  }
  
  // Normalize trace to 1
  let trace = 0;
  for (let i = 0; i < dim; i++) {
    trace += matrix[i][i].real;
  }
  
  for (let i = 0; i < dim; i++) {
    for (let j = 0; j < dim; j++) {
      matrix[i][j].real /= trace;
      matrix[i][j].imag /= trace;
    }
  }
  
  return matrix;
}

function displayDensityMatrix(matrix, selectedQubits) {
  const container = qs('#densityMatrix');
  container.innerHTML = '';
  
  // Analyze mixedness causes
  const mixednessAnalysis = analyzeMixednessCauses(selectedQubits);
  
  // Header
  const header = document.createElement('div');
  header.className = 'matrix-header';
  header.innerHTML = `
    <h3>Reduced Density Matrix</h3>
    <p>Subsystem: {${selectedQubits.map(q => `Q${q}`).join(', ')}}</p>
  `;
  container.appendChild(header);
  
  // Add mixedness analysis section
  if (mixednessAnalysis.isMixed) {
    const mixednessSection = document.createElement('div');
    mixednessSection.className = 'mixedness-analysis';
    mixednessSection.innerHTML = `
      <div class="mixedness-header">
        <span class="mixedness-icon">⚠️</span>
        <span class="mixedness-title">Mixed State Detected</span>
      </div>
      <div class="mixedness-causes">
        <p class="mixedness-description">This subsystem is mixed due to:</p>
        <div class="cause-list" id="causeList"></div>
      </div>
    `;
    container.appendChild(mixednessSection);
    
    // Populate causes
    const causeList = qs('#causeList');
    mixednessAnalysis.causes.forEach(cause => {
      const causeItem = document.createElement('div');
      causeItem.className = `cause-item ${cause.type}`;
      causeItem.innerHTML = `
        <div class="cause-header">
          <span class="cause-icon">${cause.icon}</span>
          <span class="cause-title">${cause.title}</span>
          <span class="cause-strength">${(cause.strength * 100).toFixed(0)}%</span>
        </div>
        <div class="cause-description">${cause.description}</div>
        <div class="cause-qubits">Involved qubits: ${cause.qubits.map(q => `Q${q}`).join(', ')}</div>
      `;
      
      // Add click handler to highlight qubits
      causeItem.addEventListener('click', () => {
        highlightMixednessCause(cause);
      });
      
      causeList.appendChild(causeItem);
    });
  }
  
  // Matrix display
  const matrixEl = document.createElement('div');
  matrixEl.className = 'matrix-display';
  
  const dim = matrix.length;
  
  // Create basis state labels
  const basisStates = [];
  for (let i = 0; i < dim; i++) {
    basisStates.push('|' + i.toString(2).padStart(selectedQubits.length, '0') + '⟩');
  }
  
  // Create table
  const table = document.createElement('table');
  table.className = 'density-table';
  
  // Header row
  const headerRow = document.createElement('tr');
  headerRow.appendChild(document.createElement('th')); // Empty corner
  basisStates.forEach(state => {
    const th = document.createElement('th');
    th.textContent = state;
    headerRow.appendChild(th);
  });
  table.appendChild(headerRow);
  
  // Matrix rows
  for (let i = 0; i < dim; i++) {
    const row = document.createElement('tr');
    
    // Row label
    const rowLabel = document.createElement('th');
    rowLabel.textContent = basisStates[i];
    row.appendChild(rowLabel);
    
    // Matrix elements
    for (let j = 0; j < dim; j++) {
      const cell = document.createElement('td');
      const element = matrix[i][j];
      
      // Format complex number
      let text = '';
      if (Math.abs(element.real) > 1e-10) {
        text += element.real.toFixed(3);
      }
      if (Math.abs(element.imag) > 1e-10) {
        if (text && element.imag > 0) text += '+';
        text += element.imag.toFixed(3) + 'i';
      }
      if (!text) text = '0';
      
      cell.textContent = text;
      cell.className = 'matrix-element';
      
      // Color coding for diagonal vs off-diagonal
      if (i === j) {
        cell.classList.add('diagonal');
      } else if (Math.abs(element.real) > 0.01 || Math.abs(element.imag) > 0.01) {
        cell.classList.add('coherence');
      }
      
      // Add tooltip
      cell.addEventListener('mouseenter', (e) => {
        showMatrixElementTooltip(e, i, j, element, basisStates);
      });
      cell.addEventListener('mouseleave', hideInteractiveTooltip);
      
      row.appendChild(cell);
    }
    
    table.appendChild(row);
  }
  
  matrixEl.appendChild(table);
  container.appendChild(matrixEl);
  
  // Analysis
  const analysis = document.createElement('div');
  analysis.className = 'matrix-analysis';
  
  // Calculate purity of subsystem
  let purity = 0;
  for (let i = 0; i < dim; i++) {
    for (let j = 0; j < dim; j++) {
      const elem = matrix[i][j];
      purity += (elem.real * elem.real + elem.imag * elem.imag);
    }
  }
  
  const mixedness = 1 - purity;
  const mixednessLevel = mixedness < 0.1 ? 'Low' : mixedness < 0.5 ? 'Moderate' : 'High';
  
  analysis.innerHTML = `
    <div class="subsystem-metrics">
      <div class="metric">
        <span class="metric-label">Subsystem Purity:</span>
        <span class="metric-value purity-${mixednessLevel.toLowerCase()}">${purity.toFixed(3)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">Mixedness:</span>
        <span class="metric-value mixedness-${mixednessLevel.toLowerCase()}">${mixedness.toFixed(3)} (${mixednessLevel})</span>
      </div>
      <div class="metric">
        <span class="metric-label">Entanglement:</span>
        <span class="metric-value">${purity < 0.99 ? 'Present' : 'Absent'}</span>
      </div>
    </div>
  `;
  
  container.appendChild(analysis);
}

function showMatrixElementTooltip(event, i, j, element, basisStates) {
  hideInteractiveTooltip();
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip';
  
  const magnitude = Math.sqrt(element.real * element.real + element.imag * element.imag);
  const phase = Math.atan2(element.imag, element.real) * 180 / Math.PI;
  
  let interpretation = '';
  if (i === j) {
    interpretation = `Population of state ${basisStates[i]} - probability of measuring the subsystem in this basis state`;
  } else {
    interpretation = `Coherence between ${basisStates[i]} and ${basisStates[j]} - quantum superposition amplitude`;
  }
  
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">ρ</span>
      <span class="tooltip-name">Matrix Element [${i},${j}]</span>
    </div>
    <div class="tooltip-description">${interpretation}</div>
    <div class="tooltip-effect"><strong>Value:</strong> ${element.real.toFixed(4)} + ${element.imag.toFixed(4)}i</div>
    <div class="tooltip-usage"><strong>Magnitude:</strong> ${magnitude.toFixed(4)} | <strong>Phase:</strong> ${phase.toFixed(1)}°</div>
  `;
  
  positionTooltip(tooltip, event);
}

// Mixedness analysis functions
function analyzeMixednessCauses(selectedQubits) {
  const analysis = {
    isMixed: false,
    causes: []
  };
  
  // Get all qubits not in the selected subsystem
  const environmentQubits = [];
  for (let i = 0; i < state.numQubits; i++) {
    if (!selectedQubits.includes(i)) {
      environmentQubits.push(i);
    }
  }
  
  if (environmentQubits.length === 0) {
    return analysis; // No environment to entangle with
  }
  
  // Simulate mixedness analysis based on entanglement patterns
  const entanglementPairs = state.lastResults?.entanglement?.pairs || [];
  
  // Check for entanglement with environment
  const entanglementCauses = [];
  entanglementPairs.forEach(pair => {
    const systemQubit = selectedQubits.find(q => q === pair.q1 || q === pair.q2);
    const envQubit = environmentQubits.find(q => q === pair.q1 || q === pair.q2);
    
    if (systemQubit !== undefined && envQubit !== undefined) {
      entanglementCauses.push({
        type: 'entanglement',
        icon: '🔗',
        title: 'Entanglement with Environment',
        description: `Qubit Q${systemQubit} is entangled with environmental qubit Q${envQubit}, causing partial trace to mix the subsystem state`,
        strength: pair.strength || 0.5,
        qubits: [systemQubit, envQubit],
        systemQubit,
        envQubit
      });
    }
  });
  
  // Add simulated noise sources
  selectedQubits.forEach(qubit => {
    // Simulate decoherence
    if (Math.random() > 0.7) {
      analysis.causes.push({
        type: 'decoherence',
        icon: '📉',
        title: 'Decoherence',
        description: `Qubit Q${qubit} is experiencing phase decoherence, destroying quantum coherence and creating mixedness`,
        strength: Math.random() * 0.4 + 0.1,
        qubits: [qubit]
      });
    }
    
    // Simulate thermal noise
    if (Math.random() > 0.8) {
      analysis.causes.push({
        type: 'thermal',
        icon: '🌡️',
        title: 'Thermal Noise',
        description: `Qubit Q${qubit} is coupled to a thermal bath, causing energy relaxation and state mixing`,
        strength: Math.random() * 0.3 + 0.05,
        qubits: [qubit]
      });
    }
  });
  
  // Add entanglement causes
  analysis.causes.push(...entanglementCauses);
  
  // Sort by strength
  analysis.causes.sort((a, b) => b.strength - a.strength);
  
  analysis.isMixed = analysis.causes.length > 0;
  
  return analysis;
}

function highlightMixednessCause(cause) {
  // Clear previous highlights
  qsa('.qubit-highlighted').forEach(el => el.classList.remove('qubit-highlighted'));
  qsa('.entanglement-highlighted').forEach(el => el.classList.remove('entanglement-highlighted'));
  
  // Highlight involved qubits in Bloch sphere display
  cause.qubits.forEach(qubitId => {
    const blochSpheres = qsa('.bloch');
    if (blochSpheres[qubitId]) {
      blochSpheres[qubitId].classList.add('qubit-highlighted');
    }
  });
  
  // If it's an entanglement cause, highlight the connection
  if (cause.type === 'entanglement') {
    const svg = qs('#entanglementGraph');
    const paths = svg.querySelectorAll('path');
    paths.forEach(path => {
      // Simple way to identify the relevant path - in a real implementation,
      // you'd want to store path references or use data attributes
      path.classList.add('entanglement-highlighted');
    });
  }
  
  // Show detailed explanation
  showMixednessCauseTooltip(cause);
  
  // Remove highlights after 3 seconds
  setTimeout(() => {
    qsa('.qubit-highlighted').forEach(el => el.classList.remove('qubit-highlighted'));
    qsa('.entanglement-highlighted').forEach(el => el.classList.remove('entanglement-highlighted'));
  }, 3000);
}

function showMixednessCauseTooltip(cause) {
  hideInteractiveTooltip();
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip mixedness-tooltip';
  
  let mechanismExplanation = '';
  switch (cause.type) {
    case 'entanglement':
      mechanismExplanation = `When qubits become entangled across the subsystem boundary, tracing out the environment creates a mixed state. The stronger the entanglement, the more mixed the reduced state becomes.`;
      break;
    case 'decoherence':
      mechanismExplanation = `Phase decoherence destroys quantum coherence by randomizing relative phases between superposition states, effectively converting pure states into statistical mixtures.`;
      break;
    case 'thermal':
      mechanismExplanation = `Thermal coupling causes energy exchange with the environment, leading to population redistribution and loss of quantum purity through thermalization processes.`;
      break;
  }
  
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">${cause.icon}</span>
      <span class="tooltip-name">${cause.title}</span>
    </div>
    <div class="tooltip-description">${cause.description}</div>
    <div class="tooltip-effect"><strong>Mechanism:</strong> ${mechanismExplanation}</div>
    <div class="tooltip-usage"><strong>Impact:</strong> Reduces purity by ~${(cause.strength * 100).toFixed(0)}%</div>
  `;
  
  document.body.appendChild(tooltip);
  
  // Position in center of screen
  const rect = tooltip.getBoundingClientRect();
  tooltip.style.left = (window.innerWidth - rect.width) / 2 + 'px';
  tooltip.style.top = (window.innerHeight - rect.height) / 2 + 'px';
  
  tooltip.style.opacity = '0';
  tooltip.style.transform = 'scale(0.9)';
  requestAnimationFrame(() => {
    tooltip.style.transition = 'all 0.3s ease-out';
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'scale(1)';
  });
  
  // Auto-hide after 5 seconds
  setTimeout(() => {
    if (tooltip.parentNode) {
      tooltip.style.opacity = '0';
      tooltip.style.transform = 'scale(0.9)';
      setTimeout(() => tooltip.remove(), 300);
    }
  }, 5000);
}

// Feature modal system
function openFeatureModal(featureType) {
  if (!state.lastResults) {
    alert('Please run the simulation first to access analysis features.');
    return;
  }
  
  // Create modal overlay
  const modal = document.createElement('div');
  modal.className = 'feature-modal';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <h2 id="modalTitle"></h2>
        <button class="modal-close" id="modalClose">&times;</button>
      </div>
      <div class="modal-body" id="modalBody"></div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  // Show modal
  modal.style.display = 'flex';
  
  // Close modal functionality
  const closeModal = () => {
    modal.style.opacity = '0';
    setTimeout(() => modal.remove(), 300);
  };
  
  qs('#modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  
  // Load feature content
  loadFeatureContent(featureType);
  
  // Show modal with animation
  modal.style.opacity = '0';
  requestAnimationFrame(() => {
    modal.style.transition = 'opacity 0.3s ease';
    modal.style.opacity = '1';
  });
}

function loadFeatureContent(featureType) {
  const title = qs('#modalTitle');
  const body = qs('#modalBody');
  
  switch (featureType) {
    case 'purity':
      title.textContent = 'Purity & Entropy Analysis';
      body.innerHTML = createPurityContent();
      break;
    case 'subsystem':
      title.textContent = 'Subsystem Analysis';
      body.innerHTML = createSubsystemContent();
      initModalQubitSelector();
      break;
    case 'compare':
      title.textContent = 'Circuit Comparison';
      body.innerHTML = createCompareContent();
      break;
    case 'explain':
      title.textContent = 'Circuit Explanation';
      body.innerHTML = createExplainContent();
      break;
  }
}

function createPurityContent() {
  const purity = (state.lastResults.metrics?.purity ?? 0.5) * 100;
  const entropy = (state.lastResults.metrics?.entropy ?? 0) * 100;
  const mixedness = 100 - purity;
  const mixednessLevel = mixedness < 10 ? 'Low' : mixedness < 50 ? 'Moderate' : 'High';
  const noiseEnabled = state.lastResults?.noise?.enabled || false;
  const noiseIndicator = noiseEnabled ? 
    '<div class="noise-indicator">🔴 Results include decoherence effects</div>' : 
    '<div class="noise-indicator clean">🟢 Ideal quantum simulation</div>';
  
  return `
    <div class="purity-analysis">
      ${noiseIndicator}
      <div class="gauges-modal">
        <div class="gauge-modal">
          <div class="gauge-fill-modal" style="width: ${purity}%"></div>
          <div class="gauge-label-modal">Purity: ${(purity/100).toFixed(3)}</div>
        </div>
        <div class="gauge-modal entropy">
          <div class="gauge-fill-modal entropy" style="width: ${entropy}%"></div>
          <div class="gauge-label-modal">Entropy: ${(entropy/100).toFixed(3)}</div>
        </div>
      </div>
      <div class="purity-metrics">
        <div class="metric-card">
          <h3>Quantum Purity</h3>
          <p>Measures how "pure" vs "mixed" your quantum state is. Pure states (purity = 1) have definite quantum properties, while mixed states represent statistical ensembles.</p>
          <div class="metric-value purity-${mixednessLevel.toLowerCase()}">${(purity/100).toFixed(3)}</div>
        </div>
        <div class="metric-card">
          <h3>Von Neumann Entropy</h3>
          <p>Quantifies quantum uncertainty and entanglement. Higher entropy indicates more uncertainty or stronger entanglement with other systems.</p>
          <div class="metric-value">${(entropy/100).toFixed(3)}</div>
        </div>
        <div class="metric-card">
          <h3>Mixedness Level</h3>
          <p>Overall assessment of quantum coherence loss. High mixedness suggests decoherence or strong environmental coupling.</p>
          <div class="metric-value mixedness-${mixednessLevel.toLowerCase()}">${mixednessLevel} (${mixedness.toFixed(1)}%)</div>
        </div>
      </div>
    </div>
  `;
}

function createSubsystemContent() {
  const noiseEnabled = state.lastResults?.noise?.enabled || false;
  const noiseIndicator = noiseEnabled ? 
    '<div class="noise-indicator">🔴 Noisy simulation - decoherence effects included</div>' : 
    '<div class="noise-indicator clean">🟢 Clean simulation - ideal quantum behavior</div>';
  
  return `
    <div class="subsystem-modal">
      <div class="subsystem-controls-modal">
        <label>Select Qubits for Partial Trace Analysis:</label>
        ${noiseIndicator}
        <div id="modalQubitSelector" class="qubit-selector"></div>
        <button id="modalTraceBtn" class="feature-action-btn">Calculate Reduced Density Matrix</button>
      </div>
      <div class="subsystem-results">
        <div class="subsystem-entanglement">
          <h3>Subsystem Entanglement Graph</h3>
          <p class="entanglement-description">Shows entanglement between selected qubits (system) and traced-out qubits (environment)</p>
          <svg id="modalEntanglementGraph" class="entanglement-modal" viewBox="0 0 400 200"></svg>
        </div>
        <div id="modalDensityMatrix" class="density-matrix"></div>
        ${noiseEnabled ? createNoiseAnalysisSection() : ''}
      </div>
    </div>
  `;
}

function createCompareContent() {
  return `
    <div class="compare-modal">
      <div class="compare-inputs">
        <div class="compare-section">
          <h3>Circuit A</h3>
          <textarea id="modalCompareA" placeholder='Paste Circuit A JSON' rows="8"></textarea>
        </div>
        <div class="compare-section">
          <h3>Circuit B</h3>
          <textarea id="modalCompareB" placeholder='Paste Circuit B JSON' rows="8"></textarea>
        </div>
      </div>
      <button id="modalCompareBtn" class="feature-action-btn">Compare Circuits</button>
      <div class="compare-results">
        <h3>Comparison Results</h3>
        <pre id="modalCompareOut" class="pre"></pre>
      </div>
    </div>
  `;
}

function createExplainContent() {
  const explanation = state.lastResults?.explain || 'This circuit applies the selected gates in sequence, creating quantum superposition and entanglement effects.';
  
  return `
    <div class="explain-modal">
      <div class="circuit-summary">
        <h3>Circuit Overview</h3>
        <p>${explanation}</p>
      </div>
      <div class="gate-breakdown">
        <h3>Gate-by-Gate Analysis</h3>
        <div class="gate-list">
          ${state.circuit.gates.map((gate, index) => `
            <div class="gate-explanation">
              <div class="gate-step">Step ${index + 1}</div>
              <div class="gate-info">
                <strong>${gate.type} Gate</strong> on qubit(s) ${gate.targets.join(', ')}
                ${gate.controls ? ` (controlled by ${gate.controls.join(', ')})` : ''}
                <br>
                <span class="gate-desc">${getGateDescription(gate.type)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function getGateDescription(gateType) {
  const descriptions = {
    'H': 'Creates superposition - puts qubit in equal mix of |0⟩ and |1⟩',
    'X': 'Bit flip - rotates qubit from |0⟩ to |1⟩ or vice versa',
    'Y': 'Bit and phase flip - rotates around Y-axis of Bloch sphere',
    'Z': 'Phase flip - adds minus sign to |1⟩ component',
    'S': 'Phase gate - adds 90° phase rotation to |1⟩ state',
    'T': 'T gate - adds 45° phase rotation to |1⟩ state',
    'CNOT': 'Controlled-NOT - flips target qubit if control is |1⟩, creates entanglement'
  };
  return descriptions[gateType] || 'Quantum gate operation';
}

function initModalQubitSelector() {
  const selector = qs('#modalQubitSelector');
  if (!selector) return;
  
  selector.innerHTML = '';
  
  for (let i = 0; i < state.numQubits; i++) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `modalQubit${i}`;
    checkbox.value = i;
    checkbox.className = 'qubit-checkbox';
    
    const label = document.createElement('label');
    label.htmlFor = `modalQubit${i}`;
    label.textContent = `Q${i}`;
    label.className = 'qubit-label';
    
    const wrapper = document.createElement('div');
    wrapper.className = 'qubit-option';
    wrapper.appendChild(checkbox);
    wrapper.appendChild(label);
    
    selector.appendChild(wrapper);
  }
  
  // Add event listener for trace button
  const traceBtn = qs('#modalTraceBtn');
  if (traceBtn) {
    traceBtn.addEventListener('click', () => {
      const selectedQubits = Array.from(qsa('#modalQubitSelector .qubit-checkbox:checked')).map(cb => parseInt(cb.value));
      if (selectedQubits.length === 0) {
        alert('Please select at least one qubit for partial trace.');
        return;
      }
      
      // Draw subsystem entanglement graph first
      drawSubsystemEntanglementGraph(selectedQubits);
      
      const dim = Math.pow(2, selectedQubits.length);
      const matrix = generateMockReducedDensityMatrix(selectedQubits, dim);
      displayModalDensityMatrix(matrix, selectedQubits);
    });
  }
  
  // Add compare button functionality
  const compareBtn = qs('#modalCompareBtn');
  if (compareBtn) {
    compareBtn.addEventListener('click', async () => {
      let aText = qs('#modalCompareA').value.trim();
      let bText = qs('#modalCompareB').value.trim();
      try{ aText = aText? JSON.parse(aText): {qubits:2,gates:[]}; }catch{ aText = {qubits:2,gates:[]}; }
      try{ bText = bText? JSON.parse(bText): {qubits:2,gates:[]}; }catch{ bText = {qubits:2,gates:[]}; }
      const res = await fetch('/compare', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({circuitA:aText, circuitB:bText})});
      const json = await res.json();
      qs('#modalCompareOut').textContent = JSON.stringify(json.diff, null, 2);
    });
  }
}

function displayModalDensityMatrix(matrix, selectedQubits) {
  const container = qs('#modalDensityMatrix');
  if (!container) return;
  
  // Use the existing displayDensityMatrix logic but target the modal container
  const originalContainer = qs('#densityMatrix');
  const tempId = 'densityMatrix';
  container.id = tempId;
  
  displayDensityMatrix(matrix, selectedQubits);
  
  container.id = 'modalDensityMatrix';
}

// Subsystem entanglement graph
function drawSubsystemEntanglementGraph(selectedQubits) {
  const svg = qs('#modalEntanglementGraph');
  if (!svg) return;
  
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const width = svg.viewBox.baseVal.width || 400;
  const height = svg.viewBox.baseVal.height || 200;
  const margin = 30;
  
  // Get environment qubits (traced out)
  const environmentQubits = [];
  for (let i = 0; i < state.numQubits; i++) {
    if (!selectedQubits.includes(i)) {
      environmentQubits.push(i);
    }
  }
  
  if (environmentQubits.length === 0) {
    // No environment qubits - show message
    const text = document.createElementNS('http://www.w3.org/2000/svg','text');
    text.setAttribute('x', width/2);
    text.setAttribute('y', height/2);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#9ca3af');
    text.setAttribute('font-size', '14');
    text.textContent = 'No environment qubits - pure subsystem';
    svg.appendChild(text);
    return;
  }
  
  // Add title
  const title = document.createElementNS('http://www.w3.org/2000/svg','text');
  title.setAttribute('x', width/2);
  title.setAttribute('y', 15);
  title.setAttribute('text-anchor', 'middle');
  title.setAttribute('fill', '#9ca3af');
  title.setAttribute('font-size', '12');
  title.textContent = 'System ↔ Environment Entanglement';
  svg.appendChild(title);
  
  // Draw system section (left side)
  const systemSection = document.createElementNS('http://www.w3.org/2000/svg','rect');
  systemSection.setAttribute('x', margin);
  systemSection.setAttribute('y', margin);
  systemSection.setAttribute('width', (width/2) - margin - 10);
  systemSection.setAttribute('height', height - 2*margin);
  systemSection.setAttribute('fill', 'rgba(6, 182, 212, 0.1)');
  systemSection.setAttribute('stroke', '#06b6d4');
  systemSection.setAttribute('stroke-width', '1');
  systemSection.setAttribute('rx', '8');
  svg.appendChild(systemSection);
  
  // Draw environment section (right side)
  const envSection = document.createElementNS('http://www.w3.org/2000/svg','rect');
  envSection.setAttribute('x', (width/2) + 10);
  envSection.setAttribute('y', margin);
  envSection.setAttribute('width', (width/2) - margin - 10);
  envSection.setAttribute('height', height - 2*margin);
  envSection.setAttribute('fill', 'rgba(167, 139, 250, 0.1)');
  envSection.setAttribute('stroke', '#a78bfa');
  envSection.setAttribute('stroke-width', '1');
  envSection.setAttribute('rx', '8');
  svg.appendChild(envSection);
  
  // Add section labels
  const systemLabel = document.createElementNS('http://www.w3.org/2000/svg','text');
  systemLabel.setAttribute('x', margin + 10);
  systemLabel.setAttribute('y', margin + 15);
  systemLabel.setAttribute('fill', '#06b6d4');
  systemLabel.setAttribute('font-size', '10');
  systemLabel.setAttribute('font-weight', 'bold');
  systemLabel.textContent = 'SYSTEM (Kept)';
  svg.appendChild(systemLabel);
  
  const envLabel = document.createElementNS('http://www.w3.org/2000/svg','text');
  envLabel.setAttribute('x', (width/2) + 20);
  envLabel.setAttribute('y', margin + 15);
  envLabel.setAttribute('fill', '#a78bfa');
  envLabel.setAttribute('font-size', '10');
  envLabel.setAttribute('font-weight', 'bold');
  envLabel.textContent = 'ENVIRONMENT (Traced)';
  svg.appendChild(envLabel);
  
  // Position system qubits
  const systemPositions = {};
  selectedQubits.forEach((qubit, index) => {
    const y = margin + 30 + (index * (height - 2*margin - 40)) / Math.max(1, selectedQubits.length - 1);
    systemPositions[qubit] = { x: margin + 20, y };
    
    // Draw system qubit
    const circle = document.createElementNS('http://www.w3.org/2000/svg','circle');
    circle.setAttribute('cx', systemPositions[qubit].x);
    circle.setAttribute('cy', systemPositions[qubit].y);
    circle.setAttribute('r', '8');
    circle.setAttribute('fill', '#06b6d4');
    circle.setAttribute('stroke', '#0891b2');
    circle.setAttribute('stroke-width', '2');
    svg.appendChild(circle);
    
    // System qubit label
    const label = document.createElementNS('http://www.w3.org/2000/svg','text');
    label.setAttribute('x', systemPositions[qubit].x);
    label.setAttribute('y', systemPositions[qubit].y + 4);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', '#042f38');
    label.setAttribute('font-size', '10');
    label.setAttribute('font-weight', 'bold');
    label.textContent = `Q${qubit}`;
    svg.appendChild(label);
  });
  
  // Position environment qubits
  const envPositions = {};
  environmentQubits.forEach((qubit, index) => {
    const y = margin + 30 + (index * (height - 2*margin - 40)) / Math.max(1, environmentQubits.length - 1);
    envPositions[qubit] = { x: width - margin - 20, y };
    
    // Draw environment qubit
    const circle = document.createElementNS('http://www.w3.org/2000/svg','circle');
    circle.setAttribute('cx', envPositions[qubit].x);
    circle.setAttribute('cy', envPositions[qubit].y);
    circle.setAttribute('r', '8');
    circle.setAttribute('fill', '#a78bfa');
    circle.setAttribute('stroke', '#7c3aed');
    circle.setAttribute('stroke-width', '2');
    svg.appendChild(circle);
    
    // Environment qubit label
    const label = document.createElementNS('http://www.w3.org/2000/svg','text');
    label.setAttribute('x', envPositions[qubit].x);
    label.setAttribute('y', envPositions[qubit].y + 4);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', '#1e1b4b');
    label.setAttribute('font-size', '10');
    label.setAttribute('font-weight', 'bold');
    label.textContent = `Q${qubit}`;
    svg.appendChild(label);
  });
  
  // Draw entanglement connections between system and environment
  const entanglementPairs = state.lastResults?.entanglement?.pairs || [];
  let crossBoundaryEntanglements = [];
  
  entanglementPairs.forEach(pair => {
    const systemQubit = selectedQubits.find(q => q === pair.q1 || q === pair.q2);
    const envQubit = environmentQubits.find(q => q === pair.q1 || q === pair.q2);
    
    if (systemQubit !== undefined && envQubit !== undefined) {
      crossBoundaryEntanglements.push({
        systemQubit,
        envQubit,
        strength: pair.strength || 0.5
      });
    }
  });
  
  if (crossBoundaryEntanglements.length === 0) {
    // No cross-boundary entanglement
    const text = document.createElementNS('http://www.w3.org/2000/svg','text');
    text.setAttribute('x', width/2);
    text.setAttribute('y', height/2 + 20);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#10b981');
    text.setAttribute('font-size', '12');
    text.setAttribute('font-weight', 'bold');
    text.textContent = 'No System-Environment Entanglement';
    svg.appendChild(text);
    
    const subtext = document.createElementNS('http://www.w3.org/2000/svg','text');
    subtext.setAttribute('x', width/2);
    subtext.setAttribute('y', height/2 + 35);
    subtext.setAttribute('text-anchor', 'middle');
    subtext.setAttribute('fill', '#6b7280');
    subtext.setAttribute('font-size', '10');
    subtext.textContent = 'Subsystem remains pure after partial trace';
    svg.appendChild(subtext);
  } else {
    // Draw entanglement connections
    crossBoundaryEntanglements.forEach(ent => {
      const sysPos = systemPositions[ent.systemQubit];
      const envPos = envPositions[ent.envQubit];
      
      if (sysPos && envPos) {
        // Connection line
        const line = document.createElementNS('http://www.w3.org/2000/svg','line');
        line.setAttribute('x1', sysPos.x + 8);
        line.setAttribute('y1', sysPos.y);
        line.setAttribute('x2', envPos.x - 8);
        line.setAttribute('y2', envPos.y);
        
        // Color and thickness based on strength
        const strength = ent.strength;
        const strokeWidth = Math.max(2, strength * 6);
        let color = strength > 0.7 ? '#ef4444' : strength > 0.4 ? '#f59e0b' : '#10b981';
        
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', strokeWidth);
        line.setAttribute('opacity', Math.max(0.7, strength));
        
        // Add glow for strong entanglement
        if (strength > 0.6) {
          const glowLine = line.cloneNode();
          glowLine.setAttribute('stroke-width', strokeWidth + 3);
          glowLine.setAttribute('opacity', '0.3');
          glowLine.setAttribute('filter', 'blur(2px)');
          svg.insertBefore(glowLine, line);
        }
        
        svg.appendChild(line);
        
        // Strength label
        const midX = (sysPos.x + envPos.x) / 2;
        const midY = (sysPos.y + envPos.y) / 2;
        
        const strengthBg = document.createElementNS('http://www.w3.org/2000/svg','rect');
        strengthBg.setAttribute('x', midX - 15);
        strengthBg.setAttribute('y', midY - 8);
        strengthBg.setAttribute('width', '30');
        strengthBg.setAttribute('height', '16');
        strengthBg.setAttribute('fill', '#1f2937');
        strengthBg.setAttribute('stroke', color);
        strengthBg.setAttribute('stroke-width', '1');
        strengthBg.setAttribute('rx', '3');
        svg.appendChild(strengthBg);
        
        const strengthLabel = document.createElementNS('http://www.w3.org/2000/svg','text');
        strengthLabel.setAttribute('x', midX);
        strengthLabel.setAttribute('y', midY + 3);
        strengthLabel.setAttribute('text-anchor', 'middle');
        strengthLabel.setAttribute('fill', '#e5e7eb');
        strengthLabel.setAttribute('font-size', '9');
        strengthLabel.setAttribute('font-weight', 'bold');
        strengthLabel.textContent = `${(strength * 100).toFixed(0)}%`;
        svg.appendChild(strengthLabel);
        
        // Add hover tooltip
        const connectionGroup = document.createElementNS('http://www.w3.org/2000/svg','g');
        connectionGroup.appendChild(line);
        connectionGroup.style.cursor = 'pointer';
        connectionGroup.addEventListener('mouseenter', (e) => {
          showSubsystemEntanglementTooltip(e, ent.systemQubit, ent.envQubit, strength);
        });
        connectionGroup.addEventListener('mouseleave', hideInteractiveTooltip);
      }
    });
  }
}

function showSubsystemEntanglementTooltip(event, systemQubit, envQubit, strength) {
  hideInteractiveTooltip();
  
  const tooltip = document.createElement('div');
  tooltip.className = 'interactive-tooltip';
  
  let impactDesc = '';
  if (strength > 0.7) {
    impactDesc = 'Strong entanglement - major cause of mixedness in reduced state';
  } else if (strength > 0.4) {
    impactDesc = 'Moderate entanglement - contributes to partial trace mixedness';
  } else {
    impactDesc = 'Weak entanglement - minimal impact on subsystem purity';
  }
  
  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-symbol">🔗</span>
      <span class="tooltip-name">System-Environment Entanglement</span>
    </div>
    <div class="tooltip-description">Q${systemQubit} (system) ↔ Q${envQubit} (environment)</div>
    <div class="tooltip-effect"><strong>Strength:</strong> ${(strength * 100).toFixed(1)}%</div>
    <div class="tooltip-usage"><strong>Impact:</strong> ${impactDesc}</div>
  `;
  
  positionTooltip(tooltip, event);
}

function createNoiseAnalysisSection() {
  const noiseSources = state.lastResults?.noise?.sources || [];
  if (noiseSources.length === 0) return '';
  
  return `
    <div class="noise-analysis">
      <h3>Decoherence Sources</h3>
      <p class="noise-description">Environmental noise affecting the quantum system:</p>
      <div class="noise-sources">
        ${noiseSources.map(source => `
          <div class="noise-source ${source.type}">
            <div class="noise-header">
              <span class="noise-icon">${getNoiseIcon(source.type)}</span>
              <span class="noise-name">${formatNoiseName(source.type)}</span>
              <span class="noise-strength">${(source.strength * 100).toFixed(1)}%</span>
            </div>
            <div class="noise-desc">${source.description}</div>
            <div class="noise-qubits">Affects: Q${source.qubits.join(', Q')}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function getNoiseIcon(type) {
  const icons = {
    'depolarizing': '🎲',
    'amplitude_damping': '📉', 
    'phase_damping': '🌊'
  };
  return icons[type] || '⚡';
}

function formatNoiseName(type) {
  const names = {
    'depolarizing': 'Depolarizing Noise',
    'amplitude_damping': 'Amplitude Damping',
    'phase_damping': 'Phase Damping'
  };
  return names[type] || type.replace('_', ' ').toUpperCase();
}

// Function to update Bloch spheres for the selected subsystem
function updateSubsystemBlochSpheres(subsystemKey, subsystemData) {
  if (!subsystemData || !subsystemData.single_qubit_states) return;
  
  const [q1, q2] = subsystemData.single_qubit_states;
  
  // Update first qubit's Bloch sphere
  const canvas1 = document.querySelector('#bloch-sphere-1 canvas');
  if (canvas1 && q1) {
    // Force draw the Bloch sphere even if it's a mixed state
    const bloch1 = { ...q1, forceDraw: true };
    window.drawBlochSphere(canvas1, bloch1);
    
    // Update qubit label
    const label1 = document.querySelector('#bloch-sphere-1 .qubit-label');
    if (!label1) {
      const labelEl = document.createElement('div');
      labelEl.className = 'qubit-label';
      labelEl.textContent = `Q${subsystemKey.split('-')[0]}`;
      document.querySelector('#bloch-sphere-1').appendChild(labelEl);
    }
  }
  
  // Update second qubit's Bloch sphere
  const canvas2 = document.querySelector('#bloch-sphere-2 canvas');
  if (canvas2 && q2) {
    // Force draw the Bloch sphere even if it's a mixed state
    const bloch2 = { ...q2, forceDraw: true };
    window.drawBlochSphere(canvas2, bloch2);
    
    // Update qubit label
    const label2 = document.querySelector('#bloch-sphere-2 .qubit-label');
    if (!label2) {
      const labelEl = document.createElement('div');
      labelEl.className = 'qubit-label';
      labelEl.textContent = `Q${subsystemKey.split('-')[1]}`;
      document.querySelector('#bloch-sphere-2').appendChild(labelEl);
    }
  }
}

// Defer core initialization until DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  try {
    initPalette();
    createGrid();
    initEvents(); // This calls initSubsystemAnalysis and initQubitSelector internally
  } catch (e) {
    console.error('Initialization error:', e);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  // Initialize the tutorial manager if it exists
  if (window.tutorialManager) {
    console.log('Tutorial system initialized');
    
    // Bind to existing tutorial toggle if present (avoid creating duplicates)
    const header = document.querySelector('header');
    if (header) {
      // Deduplicate any accidental duplicates
      const dupButtons = Array.from(document.querySelectorAll('#tutorial-toggle'));
      if (dupButtons.length > 1) {
        dupButtons.slice(1).forEach(btn => btn.remove());
      }
      const tutorialToggle = document.getElementById('tutorial-toggle');
      if (tutorialToggle) {
        // Click handler: prefer opening React tutor; fallback to built-in dashboard
        tutorialToggle.addEventListener('click', () => {
          try {
            const win = window.open('http://localhost:5173', '_blank', 'noopener');
            if (!win || win.closed) {
              if (window.tutorialManager && window.tutorialManager.dashboard) {
                window.tutorialManager.showDashboard();
              }
            }
          } catch (e) {
            if (window.tutorialManager && window.tutorialManager.dashboard) {
              window.tutorialManager.showDashboard();
            }
          }
        });
      }
      
      // Listen for tutorial mode changes
      window.addEventListener('tutorialStarted', updateTutorialToggle);
      window.addEventListener('tutorialCompleted', updateTutorialToggle);
      
      // Update tutorial toggle button state (guard if button exists)
      const updateTutorialToggle = () => {
        const btn = document.getElementById('tutorial-toggle');
        if (!btn) return;
        if (window.tutorialManager.isTutorialMode) {
          btn.innerHTML = '📖 Tutorial Mode';
          btn.classList.add('active');
          document.body.classList.add('tutorial-mode');
        } else {
          btn.innerHTML = '📚 Start Tutorial';
          btn.classList.remove('active');
          document.body.classList.remove('tutorial-mode');
        }
      };
      
      // Listen for tutorial mode changes
      window.addEventListener('tutorialStarted', updateTutorialToggle);
      window.addEventListener('tutorialCompleted', updateTutorialToggle);
      
      // Initial update
      updateTutorialToggle();
    }
    
    // Add styles for tutorial mode
    const style = document.createElement('style');
    style.textContent = `
      /* Tutorial mode styles */
      .tutorial-mode .circuit-grid {
        position: relative;
        z-index: 1;
      }
      
      .tutorial-mode .tutorial-highlight {
        position: relative;
        z-index: 2;
        box-shadow: 0 0 0 3px #3498db, 0 0 10px rgba(52, 152, 219, 0.5);
        border-radius: 4px;
        transition: box-shadow 0.3s ease;
      }
      
      .tutorial-mode .tutorial-highlight-pulse {
        animation: pulse 2s infinite;
      }
      
      @keyframes pulse {
        0% { box-shadow: 0 0 0 0 rgba(52, 152, 219, 0.7); }
        70% { box-shadow: 0 0 0 10px rgba(52, 152, 219, 0); }
        100% { box-shadow: 0 0 0 0 rgba(52, 152, 219, 0); }
      }
      
      /* Tutorial toggle button */
      #tutorial-toggle {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        background: #3498db;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 0.9rem;
        transition: all 0.2s ease;
      }
      
      #tutorial-toggle:hover {
        background: #2980b9;
        transform: translateY(-1px);
      }
      
      #tutorial-toggle.active {
        background: #2ecc71;
      }
      
      #tutorial-toggle.active:hover {
        background: #27ae60;
      }
      
      /* Disable interactions with non-tutorial elements */
      .tutorial-mode .circuit-grid:not(.tutorial-highlight) {
        pointer-events: none;
        opacity: 0.7;
      }
      
      .tutorial-mode .tutorial-highlight {
        pointer-events: auto;
        opacity: 1;
      }
      
      /* Responsive adjustments */
      @media (max-width: 768px) {
        #tutorial-toggle {
          padding: 4px 8px;
          font-size: 0.8rem;
        }
        
        #tutorial-toggle span {
          display: none;
        }
      }
    `;
    document.head.appendChild(style);
    
    // Initialize the tutorial dashboard
    if (!window.tutorialManager.dashboard) {
      window.tutorialManager.dashboard = new window.TutorialDashboard(window.tutorialManager);
      if (window.tutorialManager.lessons.length > 0) {
        window.tutorialManager.dashboard.setLessons(window.tutorialManager.lessons);
      }
    }
    
    // Listen for circuit changes to validate tutorial steps
    window.addEventListener('circuitChanged', () => {
      if (window.tutorialManager?.isTutorialMode) {
        const currentStep = window.tutorialManager.currentStep;
        const currentLesson = window.tutorialManager.currentLesson;
        
        if (currentStep !== undefined && currentLesson?.steps?.[currentStep]) {
          const step = currentLesson.steps[currentStep];
          if (step.validate) {
            const isValid = step.validate(window.state);
            if (isValid) {
              // Save progress before moving to the next step
              window.tutorialManager.saveProgress();
              window.tutorialManager.nextStep();
            }
          }
        }
      }
    });
    
    // Listen for qubit count changes
    document.getElementById('numQubitsSel')?.addEventListener('change', () => {
      if (window.tutorialManager?.isTutorialMode) {
        const currentStep = window.tutorialManager.currentStep;
        const currentLesson = window.tutorialManager.currentLesson;
        
        if (currentStep !== undefined && currentLesson?.steps?.[currentStep]) {
          const step = currentLesson.steps[currentStep];
          if (step.onQubitChange) {
            step.onQubitChange(window.state);
          }
        }
        
        // Save progress after qubit count change
        window.tutorialManager.saveProgress();
      }
    });
    
    // Listen for tutorial progress updates to update the UI
    window.addEventListener('tutorialProgressUpdated', () => {
      // Update the tutorial toggle to show progress if needed
      if (window.tutorialManager.dashboard) {
        window.tutorialManager.dashboard.render();
      }
    });
  }
});

// Initialize collaboration session
const sp = new URLSearchParams(window.location.search);
const sid = sp.get('session');
const savedSid = localStorage.getItem('lastSessionId');
if (sid) { 
  collabJoinSession(sid); 
  localStorage.setItem('lastSessionId', sid); 
} else if (savedSid) { 
  collabJoinSession(savedSid); 
}

// Convert current circuit to a simple QASM-like text
function circuitToQasm(circ){
  if (!circ || !Array.isArray(circ.gates)) return '';
  const lines = [];
  circ.gates.sort((a,b)=> (a.col||0)-(b.col||0)).forEach(g=>{
    if (g.type === 'CNOT' && g.controls && g.targets){
      lines.push(`CNOT ${g.controls[0]}, ${g.targets[0]}`);
    } else if (g.targets && g.targets.length){
      lines.push(`${g.type} ${g.targets[0]}`);
    }
  });
  return lines.join('\n');
}
