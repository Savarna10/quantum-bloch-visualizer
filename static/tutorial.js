// Tutorial System for Quantum Circuit Visualizer

class TutorialManager {
  constructor() {
    this.currentLesson = null;
    this.lessons = [];
    this.currentStep = 0;
    this.isTutorialMode = false;
    this.dashboard = null;
    this.initializeLessons();
    this.initializeDashboard();
  }

  initializeDashboard() {
    // Initialize the tutorial dashboard if the component is available
    if (window.TutorialDashboard) {
      this.dashboard = new window.TutorialDashboard(this);
      if (this.lessons.length > 0) {
        this.dashboard.setLessons(this.lessons);
      }
    }
  }
  
  initializeLessons() {
    // Import lessons from the lessons.js file
    this.lessons = window.quantumLessons || [];
    
    // Update dashboard with lessons if it exists
    if (this.dashboard && this.lessons.length > 0) {
      this.dashboard.setLessons(this.lessons);
    }
    
    // If no lessons were imported, provide some default ones
    if (this.lessons.length === 0) {
      // Provide minimal, working defaults using existing UI elements
      this.lessons = [
        {
          id: 'intro-overview',
          title: 'Get Oriented',
          level: 'beginner',
          description: 'Overview of the interface and how to run a circuit',
          icon: '👋',
          steps: [
            {
              title: 'Palette and Grid',
              content: 'Drag gates from the left palette onto the grid. The status appears above the grid.',
              action: 'highlightElement',
              target: '#palette',
              position: 'right',
              validation: null
            },
            {
              title: 'Run a Circuit',
              content: 'Click Run Circuit to simulate and populate the Bloch spheres and Entanglement Graph.',
              action: 'highlightElement',
              target: '#runBtn',
              position: 'bottom',
              validation: null
            }
          ]
        },
        {
          id: 'single-qubit-gates',
          title: 'Single Qubit Gates',
          level: 'beginner',
          description: 'Place X and H gates and observe changes',
          icon: '🧩',
          steps: [
            {
              title: 'Select an X Gate',
              content: 'Find the X gate in the palette.',
              action: 'highlightElement',
              target: '.gate[data-gate="X"]',
              position: 'right',
              validation: null
            },
            {
              title: 'Place an X Gate',
              content: 'Drag and drop an X gate onto the first qubit (top row).',
              action: 'requireGate',
              target: 'X',
              position: 'bottom',
              validation: (state) => Array.isArray(state.circuit?.gates) && state.circuit.gates.some(g=>g.type==='X')
            }
          ]
        }
      ];

      // Update dashboard with default lessons
      if (this.dashboard) {
        this.dashboard.setLessons(this.lessons);
      }
    }
  }

  startTutorial(lessonId) {
    this.currentLesson = this.lessons.find(lesson => lesson.id === lessonId);
    if (!this.currentLesson) return false;
    
    // Hide dashboard when starting a tutorial
    if (this.dashboard) {
      this.dashboard.hide();
    }
    
    this.currentStep = 0;
    this.isTutorialMode = true;
    
    // Dispatch event for tutorial start
    window.dispatchEvent(new CustomEvent('tutorialStarted', {
      detail: { lesson: this.currentLesson }
    }));
    
    this.showCurrentStep();
    this.updateTutorialUI();
    return true;
  }

  nextStep() {
    if (!this.currentLesson || this.currentStep >= this.currentLesson.steps.length - 1) {
      this.completeTutorial();
      return;
    }
    
    this.currentStep++;
    this.showCurrentStep();
  }

  previousStep() {
    if (this.currentStep > 0) {
      this.currentStep--;
      this.showCurrentStep();
    }
  }

  completeTutorial() {
    if (!this.currentLesson) return;
    
    // Save progress
    this.saveProgress();
    
    // Show completion message with confetti
    this.showCompletionMessage();
    
    // Dispatch event for tutorial completion
    window.dispatchEvent(new CustomEvent('tutorialCompleted', {
      detail: { lesson: this.currentLesson }
    }));
    
    // Update dashboard if it exists
    if (this.dashboard) {
      this.dashboard.render();
    }
    
    // Reset state
    this.currentLesson = null;
    this.currentStep = 0;
    this.isTutorialMode = false;
    
    // Update UI
    this.updateTutorialUI();
    this.hideTutorialOverlay();
  }
  
  showCompletionMessage() {
    const completionDiv = document.createElement('div');
    completionDiv.className = 'tutorial-completion';
    completionDiv.innerHTML = `
      <div class="completion-content">
        <div class="completion-icon">🎉</div>
        <h3>Great Job!</h3>
        <p>You've completed the "${this.currentLesson.title}" tutorial.</p>
        <div class="completion-actions">
          <button id="continue-tutorial" class="btn primary">Continue Learning</button>
          <button id="close-tutorial" class="btn">Close</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(completionDiv);
    
    // Add event listeners
    document.getElementById('continue-tutorial')?.addEventListener('click', () => {
      completionDiv.remove();
      this.showDashboard();
    });
    
    document.getElementById('close-tutorial')?.addEventListener('click', () => {
      completionDiv.remove();
    });
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
      if (document.body.contains(completionDiv)) {
        completionDiv.remove();
      }
    }, 10000);
    
    // Add confetti effect
    this.showConfetti();
  }
  
  showConfetti() {
    // Simple confetti effect
    const colors = ['#3498db', '#2ecc71', '#f1c40f', '#e74c3c', '#9b59b6'];
    const canvas = document.createElement('canvas');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9999';
    document.body.appendChild(canvas);
    
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    const particles = [];
    const particleCount = 150;
    
    // Create particles
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        speed: Math.random() * 3 + 2,
        rotation: Math.random() * 360,
        rotationSpeed: Math.random() * 10 - 5
      });
    }
    
    // Animate particles
    let animationId;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      let activeParticles = 0;
      
      particles.forEach(particle => {
        particle.y += particle.speed;
        particle.rotation += particle.rotationSpeed * 0.1;
        
        if (particle.y < canvas.height) {
          activeParticles++;
          
          ctx.save();
          ctx.translate(particle.x, particle.y);
          ctx.rotate(particle.rotation * Math.PI / 180);
          
          ctx.fillStyle = particle.color;
          ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
          
          ctx.restore();
        }
      });
      
      if (activeParticles > 0) {
        animationId = requestAnimationFrame(animate);
      } else {
        cancelAnimationFrame(animationId);
        if (document.body.contains(canvas)) {
          document.body.removeChild(canvas);
        }
      }
    };
    
    animate();
    
    // Clean up on window resize
    const onResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    
    window.addEventListener('resize', onResize);
    
    // Remove event listener when animation is done
    setTimeout(() => {
      window.removeEventListener('resize', onResize);
    }, 5000);
  }
  
  showDashboard() {
    if (this.dashboard) {
      this.dashboard.show();
    }
  }

  showCurrentStep() {
    if (!this.currentLesson) return;
    
    const step = this.currentLesson.steps[this.currentStep];
    if (!step) return;
    
    this.showTutorialOverlay(step);
    this.highlightElement(step);
  }

  showTutorialOverlay(step) {
    // Create or update tutorial overlay
    let overlay = document.getElementById('tutorial-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'tutorial-overlay';
      document.body.appendChild(overlay);
    }
    
    // Position the overlay based on the target element
    this.positionOverlay(overlay, step);
    
    // Get the lesson icon or use a default one
    const lessonIcon = this.currentLesson.icon || '📚';
    
    // Update content
    overlay.innerHTML = `
      <div class="tutorial-content">
        <div class="tutorial-header">
          <span class="tutorial-lesson-icon">${lessonIcon}</span>
          <h3>${step.title}</h3>
        </div>
        <div class="tutorial-body">
          <p>${step.content}</p>
          ${this.getStepSpecificUI(step)}
        </div>
        <div class="tutorial-actions">
          ${this.currentStep > 0 ? '<button class="tutorial-btn" id="tutorial-prev">Previous</button>' : 
            '<button class="tutorial-btn" id="tutorial-skip">Skip Tutorial</button>'}
          <button class="tutorial-btn primary" id="tutorial-next">
            ${this.currentStep === this.currentLesson.steps.length - 1 ? 'Finish' : 'Next'}
          </button>
        </div>
        <div class="tutorial-progress">
          <div class="progress-bar" style="width: ${(this.currentStep + 1) / this.currentLesson.steps.length * 100}%"></div>
          <span>Step ${this.currentStep + 1} of ${this.currentLesson.steps.length}</span>
        </div>
      </div>
    `;
    
    // Add event listeners
    document.getElementById('tutorial-next').addEventListener('click', () => this.nextStep());
    if (this.currentStep > 0) {
      document.getElementById('tutorial-prev').addEventListener('click', () => this.previousStep());
    }
  }

  positionOverlay(overlay, step) {
    // Implement positioning logic based on step.target and step.position
    // This is a simplified version - you'll need to implement the actual positioning
    const target = document.querySelector(step.target);
    if (target) {
      const rect = target.getBoundingClientRect();
      switch (step.position) {
        case 'top':
          overlay.style.top = `${rect.top - 20}px`;
          overlay.style.left = `${rect.left}px`;
          break;
        case 'right':
          overlay.style.top = `${rect.top}px`;
          overlay.style.left = `${rect.right + 20}px`;
          break;
        case 'bottom':
          overlay.style.top = `${rect.bottom + 20}px`;
          overlay.style.left = `${rect.left}px`;
          break;
        case 'left':
        default:
          overlay.style.top = `${rect.top}px`;
          overlay.style.left = `${rect.left - 400}px`;
          break;
      }
    } else {
      // Center the overlay if target not found
      overlay.style.top = '50%';
      overlay.style.left = '50%';
      overlay.style.transform = 'translate(-50%, -50%)';
    }
  }

  highlightElement(step) {
    // Remove previous highlights
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      el.classList.remove('tutorial-highlight');
    });
    
    // Add highlight to current target
    const target = document.querySelector(step.target);
    if (target) {
      target.classList.add('tutorial-highlight');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  hideTutorialOverlay() {
    const overlay = document.getElementById('tutorial-overlay');
    if (overlay) {
      overlay.remove();
    }
    
    // Remove highlights
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      el.classList.remove('tutorial-highlight');
    });
  }

  updateTutorialUI() {
    const tutorialToggle = document.getElementById('tutorial-toggle');
    const tutorialPanel = document.getElementById('tutorial-panel');
    
    if (this.isTutorialMode) {
      tutorialToggle.classList.add('active');
      tutorialPanel.style.display = 'block';
      this.updateLessonList();
    } else {
      tutorialToggle.classList.remove('active');
      tutorialPanel.style.display = 'none';
    }
  }

  // Helper method to get step-specific UI elements
  getStepSpecificUI(step) {
    if (step.action === 'requireGate') {
      return `
        <div class="tutorial-hint">
          <div class="hint-icon">💡</div>
          <div class="hint-text">Drag a <strong>${step.target}</strong> gate from the palette to qubit ${step.qubit + 1}.</div>
        </div>
      `;
    } else if (step.action === 'requireGates') {
      const gateNames = step.gates.map(g => g.type).join(' → ');
      return `
        <div class="tutorial-hint">
          <div class="hint-icon">💡</div>
          <div class="hint-text">Add these gates in order: <strong>${gateNames}</strong></div>
        </div>
      `;
    } else if (step.action === 'requireMeasurement') {
      return `
        <div class="tutorial-hint">
          <div class="hint-icon">📏</div>
          <div class="hint-text">Add measurement gates to qubits ${step.qubits.map(q => q + 1).join(' and ')}.</div>
        </div>
      `;
    }
    return '';
  }

  // Get completion status for a lesson
  getLessonProgress(lessonId) {
    const progress = JSON.parse(localStorage.getItem('tutorialProgress') || '{}');
    return progress[lessonId] || { completed: false, lastStep: 0 };
  }

  updateLessonList() {
    const lessonList = document.getElementById('tutorial-lesson-list');
    if (!lessonList) return;
    
    // Group lessons by level
    const levels = ['beginner', 'intermediate', 'advanced'];
    let html = '';
    
    levels.forEach(level => {
      const levelLessons = this.lessons.filter(l => l.level === level);
      if (levelLessons.length === 0) return;
      
      html += `
        <div class="tutorial-level-section">
          <h3 class="tutorial-level-title">${level.charAt(0).toUpperCase() + level.slice(1)}</h3>
          <div class="tutorial-level-lessons">
            ${levelLessons.map(lesson => {
              const progress = this.getLessonProgress(lesson.id);
              const progressPercent = progress.completed ? 100 : 
                Math.min(100, Math.round((progress.lastStep + 1) / lesson.steps.length * 100));
                
              return `
                <div class="tutorial-lesson ${level} ${progress.completed ? 'completed' : ''}" 
                     data-lesson-id="${lesson.id}">
                  <div class="tutorial-lesson-icon">${lesson.icon || '📚'}</div>
                  <div class="tutorial-lesson-content">
                    <h4>${lesson.title}</h4>
                    <p>${lesson.description}</p>
                    <div class="tutorial-lesson-meta">
                      <span class="tutorial-lesson-level ${level}">${level}</span>
                      <span class="tutorial-lesson-steps">${lesson.steps.length} steps</span>
                    </div>
                    ${progressPercent > 0 ? `
                      <div class="lesson-progress">
                        <div class="lesson-progress-bar" style="width: ${progressPercent}%"></div>
                      </div>
                    ` : ''}
                  </div>
                  <button class="tutorial-start-btn ${progress.completed ? 'completed' : ''}" 
                          data-lesson-id="${lesson.id}">
                    ${progress.completed ? 'Review' : 'Start'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    });
    
    lessonList.innerHTML = html || '<p>No lessons available. Please check back later.</p>';
    
    // Add event listeners to lesson buttons
    document.querySelectorAll('.tutorial-start-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const lessonId = e.currentTarget.dataset.lessonId;
        this.startTutorial(lessonId);
      });
    });
    
    // Make entire lesson card clickable
    document.querySelectorAll('.tutorial-lesson').forEach(card => {
      card.addEventListener('click', (e) => {
        // Don't trigger if clicking on a button or link inside the card
        if (e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return;
        
        const lessonId = card.dataset.lessonId;
        if (lessonId) {
          this.startTutorial(lessonId);
        }
      });
    });
  }

  saveProgress() {
    if (!this.currentLesson) return;
    
    // Save tutorial progress to localStorage
    const progress = JSON.parse(localStorage.getItem('tutorialProgress') || '{}');
    const isCompleted = this.currentStep >= this.currentLesson.steps.length - 1;
    
    progress[this.currentLesson.id] = {
      completed: isCompleted,
      lastStep: this.currentStep,
      lastAccessed: new Date().toISOString(),
      ...(isCompleted && { completedAt: new Date().toISOString() })
    };
    
    localStorage.setItem('tutorialProgress', JSON.stringify(progress));
    
    // Dispatch event for progress update
    window.dispatchEvent(new CustomEvent('tutorialProgressUpdated', {
      detail: {
        lessonId: this.currentLesson.id,
        progress: progress[this.currentLesson.id]
      }
    }));
    
    return progress[this.currentLesson.id];
  }

  loadProgress() {
    // Load tutorial progress from localStorage
    return JSON.parse(localStorage.getItem('tutorialProgress') || '{}');
  }
}

// Export the tutorial manager
window.tutorialManager = new TutorialManager();

// Initialize tutorial system when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  // Add or bind tutorial toggle button in the header
  const header = document.querySelector('header');
  if (header) {
    let tutorialToggle = document.getElementById('tutorial-toggle');
    if (!tutorialToggle) {
      tutorialToggle = document.createElement('button');
      tutorialToggle.id = 'tutorial-toggle';
      tutorialToggle.className = 'btn';
      tutorialToggle.innerHTML = '📚 Start Tutorial';
      header.appendChild(tutorialToggle);
    }
    // Bind: prefer opening the React Tutor in a new tab; fallback to built-in dashboard
    tutorialToggle.addEventListener('click', () => {
      try {
        const win = window.open('http://localhost:5173', '_blank', 'noopener');
        // If popup blocked or window not opened, fallback
        if (!win || win.closed) {
          if (window.tutorialManager) {
            window.tutorialManager.showDashboard();
          }
        }
      } catch (e) {
        if (window.tutorialManager) {
          window.tutorialManager.showDashboard();
        }
      }
    });
  }
  
  // Ensure tutorial panel exists once
  let tutorialPanel = document.getElementById('tutorial-panel');
  if (!tutorialPanel) {
    tutorialPanel = document.createElement('div');
    tutorialPanel.id = 'tutorial-panel';
    tutorialPanel.style.display = 'none';
    tutorialPanel.innerHTML = `
    <div class="tutorial-header">
      <h2>Quantum Computing Tutorials</h2>
      <button id="tutorial-close">×</button>
    </div>
    <div class="tutorial-levels">
      <button class="level-filter active" data-level="all">All</button>
      <button class="level-filter" data-level="beginner">Beginner</button>
      <button class="level-filter" data-level="intermediate">Intermediate</button>
      <button class="level-filter" data-level="advanced">Advanced</button>
    </div>
    <div id="tutorial-lesson-list" class="tutorial-lesson-list">
      <!-- Lessons will be populated here -->
    </div>
  `;
    document.body.appendChild(tutorialPanel);
  }
  
  // Add close button handler
  document.getElementById('tutorial-close')?.addEventListener('click', () => {
    window.tutorialManager.isTutorialMode = false;
    window.tutorialManager.updateTutorialUI();
  });
  
  // Add level filter handlers
  document.querySelectorAll('.level-filter').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const level = e.target.dataset.level;
      document.querySelectorAll('.level-filter').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      
      // Filter lessons by level
      const lessons = document.querySelectorAll('.tutorial-lesson');
      lessons.forEach(lesson => {
        if (level === 'all' || lesson.classList.contains(level)) {
          lesson.style.display = 'block';
        } else {
          lesson.style.display = 'none';
        }
      });
    });
  });
  
  // Initialize the tutorial manager lesson list UI (if panel present)
  if (window.tutorialManager) {
    window.tutorialManager.updateLessonList();
  }
});
