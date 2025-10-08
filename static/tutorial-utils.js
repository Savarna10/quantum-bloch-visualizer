// Tutorial Utilities for Quantum Circuit Visualizer

class TutorialUtils {
  // Track user interactions for tutorial validation
  static initInteractionTracking() {
    // Track gate drag and drop
    document.addEventListener('drop', (e) => {
      if (!window.tutorialManager?.isTutorialMode) return;
      
      const gateType = e.dataTransfer?.getData?.('text/gate');
      if (gateType) {
        // Find the target qubit and column
        const targetSlot = e.target?.closest?.('.slot');
        if (targetSlot) {
          const qubitIndex = parseInt(targetSlot.dataset.row);
          const columnIndex = parseInt(targetSlot.dataset.col);
          
          // Emit event for tutorial validation
          const event = new CustomEvent('tutorialGateAdded', {
            detail: {
              type: gateType,
              qubit: qubitIndex,
              column: columnIndex
            }
          });
          window.dispatchEvent(event);
        }
      }
    });
    
    // Track circuit execution - defer monkey-patching until window load
    const patchRunSimulation = () => {
      if (typeof window.runSimulation !== 'function') return; // nothing to patch yet
      const originalRunSimulation = window.runSimulation;
      window.runSimulation = function() {
        const result = originalRunSimulation.apply(this, arguments);
        
        if (window.tutorialManager?.isTutorialMode) {
          // Emit event for tutorial validation
          const event = new CustomEvent('tutorialCircuitExecuted', {
            detail: {
              circuit: window.state?.circuit,
              results: result
            }
          });
          window.dispatchEvent(event);
        }
        
        return result;
      };
    };
    // Try patch on load (after all scripts, including main.js, are ready)
    window.addEventListener('load', patchRunSimulation);
    // Also try once immediately in case runSimulation is already present
    try { patchRunSimulation(); } catch (_) {}
    
    // Track qubit count changes
    const qubitSelector = document.getElementById('numQubitsSel');
    if (qubitSelector) {
      qubitSelector.addEventListener('change', () => {
        if (window.tutorialManager?.isTutorialMode) {
          const event = new CustomEvent('tutorialQubitCountChanged', {
            detail: {
              count: parseInt(qubitSelector.value)
            }
          });
          window.dispatchEvent(event);
        }
      });
    }
  }
  
  // Validate tutorial steps based on user actions
  static validateTutorialStep(step, state, circuit) {
    if (!step.validation) return true;
    
    // Handle different types of validations
    if (step.action === 'requireGate') {
      return circuit.gates.some(gate => 
        gate.type === step.target && 
        gate.targets.includes(step.qubit)
      );
    }
    
    if (step.action === 'requireGates') {
      return step.gates.every(requiredGate => {
        if (requiredGate.type === 'CNOT') {
          return circuit.gates.some(gate => 
            gate.type === 'CNOT' &&
            gate.controls?.includes(requiredGate.control) &&
            gate.targets.includes(requiredGate.target)
          );
        } else {
          return circuit.gates.some(gate => 
            gate.type === requiredGate.type && 
            gate.targets.includes(requiredGate.target)
          );
        }
      });
    }
    
    if (step.action === 'requireMeasurement') {
      return step.qubits.every(qubit => 
        circuit.gates.some(gate => 
          gate.type === 'MEASURE' && 
          gate.targets.includes(qubit)
        )
      );
    }
    
    // Default validation
    return step.validation(state, circuit);
  }
  
  // Get completion status for all lessons
  static getAllLessonProgress() {
    const progress = JSON.parse(localStorage.getItem('tutorialProgress') || '{}');
    return progress;
  }
  
  // Calculate overall completion percentage
  static getOverallProgress(lessons) {
    const progress = this.getAllLessonProgress();
    if (!lessons.length) return 0;
    
    const completedLessons = lessons.filter(lesson => 
      progress[lesson.id]?.completed
    ).length;
    
    return Math.round((completedLessons / lessons.length) * 100);
  }
  
  // Reset tutorial progress
  static resetProgress() {
    localStorage.removeItem('tutorialProgress');
    return true;
  }
  
  // Mark a lesson as completed
  static completeLesson(lessonId) {
    const progress = this.getAllLessonProgress();
    progress[lessonId] = {
      completed: true,
      completedAt: new Date().toISOString()
    };
    localStorage.setItem('tutorialProgress', JSON.stringify(progress));
    return true;
  }
  
  // Get the next recommended lesson
  static getNextLesson(lessons, currentLessonId) {
    const progress = this.getAllLessonProgress();
    const currentIndex = lessons.findIndex(l => l.id === currentLessonId);
    
    if (currentIndex === -1 || currentIndex >= lessons.length - 1) {
      return null; // No next lesson
    }
    
    // Find the next incomplete lesson
    for (let i = currentIndex + 1; i < lessons.length; i++) {
      if (!progress[lessons[i].id]?.completed) {
        return lessons[i];
      }
    }
    
    return null; // All subsequent lessons are completed
  }
}

// Initialize tutorial utilities when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  // Initialize interaction tracking
  TutorialUtils.initInteractionTracking();
  
  // Make utils globally available
  window.TutorialUtils = TutorialUtils;
  // Note: Removed process.env usage to avoid reference errors in browser
});
