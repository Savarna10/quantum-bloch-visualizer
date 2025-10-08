// Subsystem Analysis Components

// Helper function to generate all combinations of qubits
function* generateCombinations(arr, size) {
    function* doGenerateCombinations(offset, combo) {
        if (combo.length === size) {
            yield combo;
            return;
        }
        for (let i = offset; i < arr.length; i++) {
            yield* doGenerateCombinations(i + 1, combo.concat(arr[i]));
        }
    }
    yield* doGenerateCombinations(0, []);
}

// Pauli correlation matrix heatmap component
class PauliCorrelationMatrix {
  constructor(containerId, data, numQubits = 2) {
    this.container = document.getElementById(containerId);
    this.data = data;
    this.numQubits = numQubits;
    this.pauliLabels = ['I', 'X', 'Y', 'Z'];
    this.init();
  }

  init() {
    if (!this.container) return;
    
    // Clear container first
    this.container.innerHTML = '';
    
    if (this.numQubits === 2) {
      this.render2QubitCorrelations();
    } else if (this.numQubits >= 3) {
      this.renderMultiQubitCorrelations();
    }
  }
  
  render2QubitCorrelations() {
    const table = document.createElement('table');
    table.className = 'pauli-matrix';
    
    // Create header row
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    // Add empty corner cell
    headerRow.appendChild(document.createElement('th'));
    
    // Add column headers
    for (let i = 0; i < 4; i++) {
      const th = document.createElement('th');
      th.textContent = this.pauliLabels[i];
      headerRow.appendChild(th);
    }
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Create table body
    const tbody = document.createElement('tbody');
    
    // Add data rows
    for (let i = 0; i < 4; i++) {
      const row = document.createElement('tr');
      
      // Add row header
      const rowHeader = document.createElement('th');
      rowHeader.textContent = this.pauliLabels[i];
      row.appendChild(rowHeader);
      
      // Add data cells
      for (let j = 0; j < 4; j++) {
        const cell = document.createElement('td');
        const value = this.data[i][j];
        const absValue = Math.abs(value);
        
        // Skip the identity term (top-left corner)
        if (i === 0 && j === 0) {
          cell.textContent = '1.0';
          cell.className = 'identity-term';
          row.appendChild(cell);
          continue;
        }
        
        // Set cell content and style based on value
        cell.textContent = value.toFixed(2);
        cell.style.backgroundColor = this.getColorForValue(value);
        cell.title = `⟨${this.pauliLabels[i]}⊗${this.pauliLabels[j]}⟩ = ${value.toFixed(4)}`;
        
        row.appendChild(cell);
      }
      
      tbody.appendChild(row);
    }
    
    table.appendChild(tbody);
    this.container.appendChild(table);
  }
  
  renderMultiQubitCorrelations() {
    // Display a flattened view of the correlation tensor
    const container = document.createElement('div');
    container.className = 'correlation-tensor';
    
    const title = document.createElement('h4');
    title.textContent = `Pauli Correlation Tensor (${this.numQubits} Qubits)`;
    container.appendChild(title);
    
    // Show a message about the tensor structure
    const info = document.createElement('p');
    info.className = 'tensor-info';
    info.textContent = `Showing a flattened view of the ${this.numQubits}-qubit correlation tensor. ` +
                      `Each entry represents ⟨σⱼ ⊗ σₖ ⊗ ...⟩ where σ ∈ {I,X,Y,Z}.`;
    container.appendChild(info);
    
    // Create a table for the flattened view
    const table = document.createElement('table');
    table.className = 'pauli-tensor';
    
    // Add header row
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    // Add column headers for each qubit
    for (let i = 0; i < this.numQubits; i++) {
      const th = document.createElement('th');
      th.textContent = `Qubit ${i+1}`;
      headerRow.appendChild(th);
    }
    
    // Add value header
    const valueHeader = document.createElement('th');
    valueHeader.textContent = 'Value';
    headerRow.appendChild(valueHeader);
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Add data rows
    const tbody = document.createElement('tbody');
    
    // Helper function to get Pauli label from index
    const getPauliLabel = (idx) => this.pauliLabels[idx];
    
    // Generate all possible Pauli strings
    const pauliIndices = Array(this.numQubits).fill(0).map((_, i) => i);
    
    // Skip the all-identity case
    for (const indices of generateCombinations(pauliIndices, 1)) {
      const row = document.createElement('tr');
      
      // Create cells for each qubit
      for (let i = 0; i < this.numQubits; i++) {
        const cell = document.createElement('td');
        cell.textContent = indices.includes(i) ? 'X,Y,Z' : 'I';
        row.appendChild(cell);
      }
      
      // Add value cell
      const valueCell = document.createElement('td');
      valueCell.textContent = '...';
      valueCell.title = 'Click to view correlations';
      row.appendChild(valueCell);
      
      tbody.appendChild(row);
    }
    
    // Add a row to indicate there are more terms
    if (this.numQubits > 3) {
      const moreRow = document.createElement('tr');
      const moreCell = document.createElement('td');
      moreCell.colSpan = this.numQubits + 1;
      moreCell.className = 'more-terms';
      moreCell.textContent = `... and ${Math.pow(4, this.numQubits) - 1 - (3 * this.numQubits)} more terms ...`;
      moreRow.appendChild(moreCell);
      tbody.appendChild(moreRow);
    }
    
    table.appendChild(tbody);
    container.appendChild(table);
    this.container.appendChild(container);
  }
  
  getColorForValue(value) {
    // Map value to a color gradient from red (-1) to white (0) to blue (1)
    const absValue = Math.min(Math.abs(value), 1);
    
    if (value > 0) {
      // Blue for positive correlation
      const intensity = Math.floor(255 * (1 - absValue));
      return `rgba(66, 135, 245, ${0.3 + 0.7 * absValue})`;
    } else if (value < 0) {
      // Red for negative correlation
      const intensity = Math.floor(255 * (1 - absValue));
      return `rgba(245, 66, 66, ${0.3 + 0.7 * absValue})`;
    } else {
      // White for zero
      return 'rgba(255, 255, 255, 0.1)';
    }
  }
}

// Entanglement metrics component
class EntanglementMetrics {
  constructor(containerId, metrics) {
    this.container = document.getElementById(containerId);
    this.metrics = metrics;
    this.init();
  }
  
  init() {
    if (!this.container) return;
    
    const metricsContainer = document.createElement('div');
    metricsContainer.className = 'entanglement-metrics';
    
    // Add each metric
    for (const [key, value] of Object.entries(this.metrics)) {
      const metricEl = document.createElement('div');
      metricEl.className = 'metric-item';
      
      const label = document.createElement('span');
      label.className = 'metric-label';
      label.textContent = this.formatLabel(key) + ':';
      
      const valueEl = document.createElement('span');
      valueEl.className = `metric-value ${this.getMetricClass(key, value)}`;
      valueEl.textContent = value.toFixed(4);
      
      // Add tooltip
      const tooltip = document.createElement('div');
      tooltip.className = 'metric-tooltip';
      tooltip.textContent = this.getTooltipText(key);
      
      metricEl.appendChild(label);
      metricEl.appendChild(valueEl);
      metricEl.appendChild(tooltip);
      
      metricsContainer.appendChild(metricEl);
    }
    
    this.container.innerHTML = '';
    this.container.appendChild(metricsContainer);
  }
  
  formatLabel(key) {
    return key.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  }
  
  getMetricClass(metric, value) {
    // Determine the CSS class based on metric value
    if (metric === 'concurrence' || metric === 'negativity') {
      if (value > 0.7) return 'high-entanglement';
      if (value > 0.3) return 'medium-entanglement';
      return 'low-entanglement';
    } else if (metric === 'mutual_info') {
      if (value > 1.5) return 'high-entanglement';
      if (value > 0.7) return 'medium-entanglement';
      return 'low-entanglement';
    }
    return '';
  }
  
  getTooltipText(metric) {
    const tooltips = {
      concurrence: 'Measures the entanglement of formation. Ranges from 0 (separable) to 1 (maximally entangled).',
      negativity: 'Quantifies the degree to which a quantum state fails to be separable. Ranges from 0 (separable) to 0.5 (maximally entangled).',
      mutual_info: 'Measures the total correlations (classical + quantum) between two qubits. Ranges from 0 (no correlation) to 2 (maximal correlation).'
    };
    return tooltips[metric] || '';
  }
}

// Subsystem Analysis Panel
class SubsystemAnalysisPanel {
  constructor(containerId, onClose) {
    this.container = document.getElementById(containerId);
    this.onClose = onClose;
    this.currentSubsystem = null;
    this.availableQubits = [];
    this.selectedQubits = [];
    this.subsystemsData = {};
    this.blochCanvases = {};
    this.init();
  }
  
  init() {
    if (!this.container) return;
    
    // Create panel structure
    this.container.innerHTML = `
      <div class="panel-header">
        <h3>Subsystem Analysis</h3>
        <button class="close-btn">&times;</button>
      </div>
      <div class="subsystem-controls">
        <div class="qubit-selection">
          <h4>Select Qubits</h4>
          <div id="qubit-checkboxes" class="qubit-checkboxes"></div>
        </div>
        <div class="subsystem-selector">
          <label for="subsystem-select">Or select a common subsystem:</label>
          <select id="subsystem-select">
            <option value="">-- Select --</option>
          </select>
        </div>
      </div>
      <div class="subsystem-content">
        <div class="subsystem-visualization">
          <div id="visualization-header">
            <h4 id="visualization-title">Subsystem Analysis</h4>
            <div id="subsystem-info"></div>
          </div>
          <div id="pauli-matrix-container"></div>
          
          <h4>Local States</h4>
          <div id="dual-bloch-container" class="dual-bloch">
            <!-- Bloch spheres will be added here dynamically -->
          </div>
        </div>
        
        <div class="subsystem-metrics">
          <h4>Entanglement Metrics</h4>
          <div id="entanglement-metrics"></div>
          
          <div class="metric-legend">
            <div class="legend-item">
              <span class="legend-color high-entanglement"></span>
              <span>High Entanglement</span>
            </div>
            <div class="legend-item">
              <span class="legend-color medium-entanglement"></span>
              <span>Medium Entanglement</span>
            </div>
            <div class="legend-item">
              <span class="legend-color low-entanglement"></span>
              <span>Low/No Entanglement</span>
            </div>
          </div>
        </div>
      </div>
    `;
    
    // Add event listeners
    const closeBtn = this.container.querySelector('.close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.close());
    }
    
    const select = this.container.querySelector('#subsystem-select');
    if (select) {
      select.addEventListener('change', (e) => this.onSubsystemSelect(e.target.value));
    }
  }
  
  /**
   * Updates the subsystems data and UI components
   * @param {Object} subsystems - The subsystems data from the backend
   */
  updateSubsystems(subsystems) {
    if (!subsystems) return;
    
    // Store the subsystems data
    this.subsystemsData = subsystems;
    
    // Update the UI components
    this.updateQubitCheckboxes();
    this.updateSubsystemSelector();
  }
  
  /**
   * Updates the qubit checkboxes based on available qubits in the subsystems data
   */
  updateQubitCheckboxes() {
    var checkboxesContainer = document.getElementById('qubit-checkboxes');
    if (!checkboxesContainer) return;
    
    // Get all unique qubit indices from subsystem keys
    var allQubits = new Set();
    var _this = this;
    
    Object.keys(this.subsystemsData).forEach(function(key) {
      key.split('-').forEach(function(qubit) {
        allQubits.add(parseInt(qubit));
      });
    });
    
    this.availableQubits = Array.from(allQubits).sort(function(a, b) { 
      return a - b; 
    });
    
    // Clear existing checkboxes
    checkboxesContainer.innerHTML = '';
    
    // Create checkboxes for each qubit
    this.availableQubits.forEach(function(qubitIndex) {
      var label = document.createElement('label');
      label.className = 'qubit-checkbox-label';
      label.htmlFor = 'qubit-' + qubitIndex;
      
      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = 'qubit-' + qubitIndex;
      checkbox.value = qubitIndex;
      checkbox.addEventListener('change', function(e) {
        _this.handleQubitSelection(e, qubitIndex);
      });
      
      label.appendChild(checkbox);
      label.appendChild(document.createTextNode('Qubit ' + qubitIndex));
      
      checkboxesContainer.appendChild(label);
    });
  }
  
  /**
   * Handles qubit selection via checkboxes
   * @param {Event} event - The change event
   * @param {number} qubitIndex - The index of the selected qubit
   */
  handleQubitSelection(event, qubitIndex) {
    var checkbox = event.target;
    var label = checkbox.parentElement;
    
    if (checkbox.checked) {
      this.selectedQubits.push(qubitIndex);
      label.classList.add('selected');
      
      // If we have exactly 2 qubits selected, show their subsystem
      if (this.selectedQubits.length === 2) {
        var sortedQubits = this.selectedQubits.sort(function(a, b) { return a - b; });
        var q1 = sortedQubits[0];
        var q2 = sortedQubits[1];
        var subsystemKey = q1 + '-' + q2;
        
        if (this.subsystemsData[subsystemKey]) {
          this.updateSubsystem(subsystemKey);
          // Update the dropdown to show the selected subsystem
          var select = document.getElementById('subsystem-select');
          if (select) {
            select.value = subsystemKey;
          }
        }
      }
    } else {
      this.selectedQubits = this.selectedQubits.filter(function(q) { 
        return q !== qubitIndex; 
      });
      label.classList.remove('selected');
    }
  }
  
  onSubsystemSelect(subsystemKey) {
    if (!subsystemKey || !this.subsystemsData || !this.subsystemsData[subsystemKey]) {
      return;
    }
    
    const subsystem = this.subsystemsData[subsystemKey];
    this.currentSubsystem = subsystem;
    
    // Update Pauli correlation matrix
    if (subsystem.pauli_correlations) {
      new PauliCorrelationMatrix('pauli-matrix-container', subsystem.pauli_correlations);
    }
    
    // Update Bloch spheres for local states (generalized to any count)
    if (subsystem.single_qubit_states && subsystem.single_qubit_states.length) {
      const indices = Array.isArray(subsystem.qubit_indices) ? subsystem.qubit_indices : [];
      this.updateBlochSpheres(subsystem.single_qubit_states, indices);
    }
    
    // Update entanglement metrics
    if (subsystem.entanglement_metrics) {
      new EntanglementMetrics('entanglement-metrics', subsystem.entanglement_metrics);
    }
  }

  /**
   * Populate the common subsystem dropdown based on available subsystem keys
   */
  updateSubsystemSelector() {
    const select = document.getElementById('subsystem-select');
    if (!select) return;
    
    // Preserve current selection
    const prev = select.value;
    
    // Rebuild options
    select.innerHTML = '<option value="">-- Select --</option>';
    const keys = Object.keys(this.subsystemsData || {}).sort((a,b)=>{
      // Sort by size (number of qubits) then lexicographically
      const sa = a.split('-').length, sb = b.split('-').length;
      if (sa !== sb) return sa - sb;
      return a.localeCompare(b);
    });
    keys.forEach(k => {
      const opt = document.createElement('option');
      opt.value = opt.textContent = k;
      select.appendChild(opt);
    });
    
    // Restore previous selection if still valid
    if (prev && keys.includes(prev)) {
      select.value = prev;
    }
  }

  /**
   * Programmatically update the current subsystem and refresh visualizations
   */
  updateSubsystem(subsystemKey) {
    // Update dropdown value
    const select = document.getElementById('subsystem-select');
    if (select) select.value = subsystemKey;
    // Trigger full update
    this.onSubsystemSelect(subsystemKey);
  }
  
  show() {
    this.container.style.display = 'block';
    // Trigger animation
    setTimeout(() => {
      this.container.classList.add('visible');
    }, 10);
  }
  
  close() {
    this.container.classList.remove('visible');
    setTimeout(() => {
      this.container.style.display = 'none';
      if (typeof this.onClose === 'function') {
        this.onClose();
      }
    }, 300);
  }
  
  /**
   * Updates the Bloch spheres visualization for the given qubit states
   * @param {Array} blochVectors - Array of Bloch vectors for each qubit
   * @param {Array} qubitIndices - Optional array of qubit indices for labeling
   */
  updateBlochSpheres(blochVectors, qubitIndices = []) {
    const container = document.getElementById('dual-bloch-container');
    if (!container) return;
    
    // Clear previous spheres
    container.innerHTML = '';
    
    // Create a wrapper for the Bloch spheres
    const wrapper = document.createElement('div');
    wrapper.className = 'bloch-spheres-wrapper';
    container.appendChild(wrapper);
    
    blochVectors.forEach((vector, index) => {
      const qubitIndex = qubitIndices[index] !== undefined ? qubitIndices[index] : index;
      
      // Create container for this Bloch sphere
      const sphereContainer = document.createElement('div');
      sphereContainer.className = 'bloch-sphere-container';
      
      // Add qubit label
      const label = document.createElement('div');
      label.className = 'qubit-label';
      label.textContent = `Qubit ${qubitIndex}`;
      
      // Create canvas for the Bloch sphere
      const canvasContainer = document.createElement('div');
      canvasContainer.className = 'bloch-canvas-container';
      
      const canvas = document.createElement('canvas');
      const canvasId = `bloch-sphere-${qubitIndex}`;
      canvas.id = canvasId;
      canvas.width = 160; // Slightly smaller for multi-qubit display
      canvas.height = 160;
      
      // Add purity indicator
      const purity = vector.purity !== undefined ? vector.purity : 1.0;
      const purityEl = document.createElement('div');
      purityEl.className = 'purity-indicator';
      purityEl.title = `Purity: ${purity.toFixed(3)}`;
      purityEl.style.setProperty('--purity', purity);
      
      // Assemble the container
      canvasContainer.appendChild(canvas);
      sphereContainer.appendChild(label);
      sphereContainer.appendChild(canvasContainer);
      sphereContainer.appendChild(purityEl);
      wrapper.appendChild(sphereContainer);
      
      // Store canvas reference and draw Bloch sphere
      if (window.drawBlochSphere) {
        this.blochCanvases[canvasId] = window.drawBlochSphere(canvas, vector);
      }
    });
  }
}

// Export components for use in main.js
window.SubsystemAnalysis = {
  Panel: SubsystemAnalysisPanel,
  PauliCorrelationMatrix,
  EntanglementMetrics
};
