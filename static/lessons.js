// Quantum Computing Tutorial Lessons

const lessons = [
  // Beginner Level
  {
    id: 'qubit-intro',
    title: 'Introduction to Qubits',
    level: 'beginner',
    description: 'Learn about the basic building blocks of quantum computing',
    icon: '🔵',
    steps: [
      {
        title: 'Welcome to Quantum Computing',
        content: 'In this tutorial, you\'ll learn about qubits, the fundamental units of quantum information. Unlike classical bits that can be either 0 or 1, qubits can exist in a superposition of both states.',
        action: 'highlightElement',
        target: '.bloch-list',
        position: 'right',
        validation: null
      },
      {
        title: 'Qubit States',
        content: 'A qubit can be in a superposition of |0⟩ and |1⟩ states. The Bloch sphere represents all possible states of a qubit. The north pole is |0⟩, the south pole is |1⟩, and points on the equator are equal superpositions.',
        action: 'highlightElement',
        target: '.bloch-sphere-container',
        position: 'right',
        validation: null
      },
      {
        title: 'Your First Qubit',
        content: 'Let\'s create a qubit in the |0⟩ state. Use the qubit selector to add a qubit to the circuit.',
        action: 'requireAction',
        target: '#numQubitsSel',
        position: 'bottom',
        validation: (state) => state.numQubits > 0
      }
    ]
  },
  {
    id: 'single-qubit-gates',
    title: 'Single Qubit Gates',
    level: 'beginner',
    description: 'Learn how to manipulate single qubits with quantum gates',
    icon: '⚡',
    steps: [
      {
        title: 'The Pauli-X Gate',
        content: 'The X gate is the quantum equivalent of the classical NOT gate. It flips the state |0⟩ to |1⟩ and vice versa. This corresponds to a 180° rotation around the X-axis of the Bloch sphere.',
        action: 'highlightElement',
        target: '.gate[data-gate="X"]',
        position: 'right',
        validation: null
      },
      {
        title: 'Apply an X Gate',
        content: 'Drag and drop an X gate from the palette onto the first qubit to flip its state from |0⟩ to |1⟩.',
        action: 'requireGate',
        target: 'X',
        qubit: 0,
        position: 'bottom',
        validation: (state, circuit) => {
          return circuit.gates.some(gate => 
            gate.type === 'X' && gate.targets.includes(0)
          );
        }
      },
      {
        title: 'The Hadamard Gate',
        content: 'The H gate creates superposition. It maps |0⟩ to (|0⟩ + |1⟩)/√2 and |1⟩ to (|0⟩ - |1⟩)/√2. This corresponds to a 90° rotation around the Y-axis followed by a 180° rotation around X.',
        action: 'highlightElement',
        target: '.gate[data-gate="H"]',
        position: 'right',
        validation: null
      },
      {
        title: 'Create Superposition',
        content: 'Add an H gate to the first qubit to create an equal superposition state. Notice how the Bloch sphere visualization updates to show the qubit state on the equator.',
        action: 'requireGate',
        target: 'H',
        qubit: 0,
        position: 'bottom',
        validation: (state, circuit) => {
          return circuit.gates.some(gate => 
            gate.type === 'H' && gate.targets.includes(0)
          );
        }
      },
      {
        title: 'The Pauli-Z Gate',
        content: 'The Z gate flips the phase of the |1⟩ state (|1⟩ becomes -|1⟩). This is a 180° rotation around the Z-axis of the Bloch sphere.',
        action: 'highlightElement',
        target: '.gate[data-gate="Z"]',
        position: 'right',
        validation: null
      },
      {
        title: 'Apply a Z Gate',
        content: 'Add a Z gate after the H gate on the first qubit. Notice how the state changes phase but the probabilities remain the same.',
        action: 'requireGate',
        target: 'Z',
        qubit: 0,
        position: 'bottom',
        validation: (state, circuit) => {
          // Check if there's an H gate followed by a Z gate on qubit 0
          const gatesOnQubit = circuit.gates
            .filter(g => g.targets.includes(0))
            .sort((a, b) => a.col - b.col);
          
          const hIndex = gatesOnQubit.findIndex(g => g.type === 'H');
          const zIndex = gatesOnQubit.findIndex(g => g.type === 'Z');
          
          return hIndex >= 0 && zIndex > hIndex;
        }
      }
    ]
  },
  
  // Intermediate Level
  {
    id: 'entanglement',
    title: 'Quantum Entanglement',
    level: 'intermediate',
    description: 'Learn how to create and analyze entangled states',
    icon: '🔗',
    steps: [
      {
        title: 'Introduction to Entanglement',
        content: 'Entangled qubits have correlated states that cannot be described independently. When qubits are entangled, measuring one affects the state of the other, no matter how far apart they are.',
        action: 'highlightElement',
        target: '#entanglementGraph',
        position: 'right',
        validation: null
      },
      {
        title: 'Create a Bell State',
        content: 'Let\'s create a Bell state (|00⟩ + |11⟩)/√2. First, add an H gate to qubit 0, then add a CNOT gate with control on qubit 0 and target on qubit 1.',
        action: 'requireGates',
        gates: [
          { type: 'H', target: 0 },
          { type: 'CNOT', control: 0, target: 1 }
        ],
        position: 'bottom',
        validation: (state, circuit) => {
          // Check for H on qubit 0
          const hasH = circuit.gates.some(g => 
            g.type === 'H' && g.targets.includes(0)
          );
          
          // Check for CNOT with control on 0 and target on 1
          const hasCNOT = circuit.gates.some(g => 
            g.type === 'CNOT' && 
            g.controls && g.controls.includes(0) && 
            g.targets.includes(1)
          );
          
          return hasH && hasCNOT;
        }
      },
      {
        title: 'Analyze the Bell State',
        content: 'Look at the entanglement graph and Bloch spheres. The qubits are now maximally entangled. Measuring one qubit will instantly determine the state of the other.',
        action: 'highlightElement',
        target: '.entanglement-graph-container',
        position: 'right',
        validation: null
      },
      {
        title: 'Test the Entanglement',
        content: 'Add measurement gates to both qubits and run the circuit multiple times. You should always get the same result for both qubits (00 or 11).',
        action: 'requireMeasurement',
        qubits: [0, 1],
        position: 'bottom',
        validation: (state, circuit) => {
          // Check if there are measurement gates on both qubits
          return [0, 1].every(qubit => 
            circuit.gates.some(g => 
              g.type === 'MEASURE' && g.targets.includes(qubit)
            )
          );
        }
      }
    ]
  },
  
  // Advanced Level
  {
    id: 'subsystem-analysis',
    title: 'Subsystem Analysis',
    level: 'advanced',
    description: 'Learn how to analyze quantum subsystems and mixed states',
    icon: '🔬',
    steps: [
      {
        title: 'Introduction to Subsystems',
        content: 'In quantum systems, we often need to analyze parts (subsystems) of the whole system. This is done using the partial trace operation, which gives us the reduced density matrix of a subsystem.',
        action: 'highlightElement',
        target: '#subsystem-analysis-panel',
        position: 'right',
        validation: null
      },
      {
        title: 'Create a Three-Qubit State',
        content: 'Let\'s create a GHZ state (|000⟩ + |111⟩)/√2. First, add an H gate to qubit 0, then CNOTs from qubit 0 to 1 and qubit 1 to 2.',
        action: 'requireGates',
        gates: [
          { type: 'H', target: 0 },
          { type: 'CNOT', control: 0, target: 1 },
          { type: 'CNOT', control: 1, target: 2 }
        ],
        position: 'bottom',
        validation: (state, circuit) => {
          // Check for the GHZ state creation
          const gates = circuit.gates;
          
          // Check for H on qubit 0
          const hasH = gates.some(g => g.type === 'H' && g.targets.includes(0));
          
          // Check for CNOT 0→1
          const hasCNOT01 = gates.some(g => 
            g.type === 'CNOT' && 
            g.controls && g.controls.includes(0) && 
            g.targets.includes(1)
          );
          
          // Check for CNOT 1→2
          const hasCNOT12 = gates.some(g => 
            g.type === 'CNOT' && 
            g.controls && g.controls.includes(1) && 
            g.targets.includes(2)
          );
          
          return hasH && hasCNOT01 && hasCNOT12;
        }
      },
      {
        title: 'Analyze Subsystems',
        content: 'Open the Subsystem Analysis panel and select different qubits to analyze. Notice how the reduced density matrices show mixed states for individual qubits, even though the overall state is pure.',
        action: 'requireAction',
        target: '#subsystem-analysis-btn',
        position: 'bottom',
        validation: (state) => {
          // This would require checking if the subsystem analysis panel is open
          // For now, we'll just check if the user has interacted with the panel
          return localStorage.getItem('subsystemPanelOpened') === 'true';
        },
        onComplete: () => {
          // Track that the user has opened the subsystem panel
          localStorage.setItem('subsystemPanelOpened', 'true');
        }
      },
      {
        title: 'Entanglement Measures',
        content: 'Look at the entanglement entropy and other measures in the subsystem analysis. For the GHZ state, tracing out two qubits leaves the remaining qubit in a maximally mixed state.',
        action: 'highlightElement',
        target: '.entanglement-metrics',
        position: 'right',
        validation: null
      }
    ]
  },
  
  // More lessons can be added here...
  {
    id: 'quantum-algorithms',
    title: 'Quantum Algorithms',
    level: 'advanced',
    description: 'Learn about fundamental quantum algorithms',
    icon: '🧮',
    steps: [
      // Steps for quantum algorithms would go here
    ]
  },
  {
    id: 'error-correction',
    title: 'Quantum Error Correction',
    level: 'advanced',
    description: 'Learn how to protect quantum information from errors',
    icon: '🛡️',
    steps: [
      // Steps for quantum error correction would go here
    ]
  }
];

// Export the lessons
window.quantumLessons = lessons;
