// Tutorial Dashboard Component
class TutorialDashboard {
  constructor(tutorialManager) {
    this.tutorialManager = tutorialManager;
    this.container = null;
    this.lessons = [];
    this.init();
  }

  init() {
    // Create dashboard container
    this.container = document.createElement('div');
    this.container.id = 'tutorial-dashboard';
    this.container.className = 'tutorial-dashboard';
    
    // Add dashboard to the page
    document.body.appendChild(this.container);
    
    // Initial render
    this.render();
    
    // Listen for tutorial events
    this.setupEventListeners();
  }
  
  setupEventListeners() {
    // Listen for tutorial progress updates
    window.addEventListener('tutorialProgressUpdated', () => this.render());
    
    // Listen for tutorial mode toggles
    window.addEventListener('tutorialModeToggled', (e) => {
      if (e.detail.isActive) {
        this.container.classList.add('active');
      } else {
        this.container.classList.remove('active');
      }
    });
  }
  
  render() {
    if (!this.container) return;
    
    const progress = TutorialUtils.getAllLessonProgress();
    const overallProgress = TutorialUtils.getOverallProgress(this.lessons);
    
    // Get completed and in-progress lessons
    const completedLessons = this.lessons.filter(l => progress[l.id]?.completed);
    const inProgressLessons = this.lessons.filter(l => 
      progress[l.id]?.lastStep > 0 && !progress[l.id]?.completed
    );
    const notStartedLessons = this.lessons.filter(l => !progress[l.id]);
    
    this.container.innerHTML = `
      <div class="dashboard-header">
        <h2>Learning Dashboard</h2>
        <button id="close-dashboard" class="icon-button" title="Close Dashboard">×</button>
      </div>
      
      <div class="progress-summary">
        <div class="progress-circle" style="--progress: ${overallProgress}%">
          <span>${overallProgress}%</span>
        </div>
        <div class="progress-stats">
          <div class="stat">
            <span class="stat-value">${completedLessons.length}</span>
            <span class="stat-label">Completed</span>
          </div>
          <div class="stat">
            <span class="stat-value">${inProgressLessons.length}</span>
            <span class="stat-label">In Progress</span>
          </div>
          <div class="stat">
            <span class="stat-value">${notStartedLessons.length}</span>
            <span class="stat-label">Not Started</span>
          </div>
        </div>
      </div>
      
      <div class="dashboard-sections">
        ${this.renderLessonSection('Continue Learning', inProgressLessons, 'in-progress')}
        ${this.renderLessonSection('Next Lessons', notStartedLessons, 'not-started')}
        ${this.renderLessonSection('Completed', completedLessons, 'completed')}
      </div>
      
      <div class="dashboard-footer">
        <button id="reset-progress" class="text-button">Reset Progress</button>
      </div>
    `;
    
    // Add event listeners
    this.container.querySelectorAll('.lesson-card').forEach(card => {
      const lessonId = card.dataset.lessonId;
      if (lessonId) {
        card.addEventListener('click', () => {
          this.tutorialManager.startTutorial(lessonId);
        });
      }
    });
    
    // Close button
    this.container.querySelector('#close-dashboard')?.addEventListener('click', () => {
      this.hide();
    });
    
    // Reset progress button
    this.container.querySelector('#reset-progress')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('Are you sure you want to reset all tutorial progress?')) {
        TutorialUtils.resetProgress();
        this.render();
        window.dispatchEvent(new CustomEvent('tutorialProgressUpdated'));
      }
    });
  }
  
  renderLessonSection(title, lessons, className) {
    if (lessons.length === 0) return '';
    
    return `
      <div class="dashboard-section ${className}">
        <h3>${title}</h3>
        <div class="lesson-cards">
          ${lessons.map(lesson => this.renderLessonCard(lesson)).join('')}
        </div>
      </div>
    `;
  }
  
  renderLessonCard(lesson) {
    const progress = TutorialUtils.getAllLessonProgress();
    const lessonProgress = progress[lesson.id] || { completed: false, lastStep: 0 };
    const progressPercent = lessonProgress.completed ? 100 : 
      Math.min(100, Math.round((lessonProgress.lastStep + 1) / lesson.steps.length * 100));
    
    return `
      <div class="lesson-card" data-lesson-id="${lesson.id}">
        <div class="lesson-icon">${lesson.icon || '📚'}</div>
        <div class="lesson-details">
          <h4>${lesson.title}</h4>
          <div class="lesson-meta">
            <span class="lesson-level ${lesson.level}">${lesson.level}</span>
            <span class="lesson-steps">${lesson.steps.length} steps</span>
          </div>
          ${progressPercent > 0 ? `
            <div class="lesson-progress">
              <div class="progress-bar" style="width: ${progressPercent}%"></div>
            </div>
          ` : ''}
        </div>
        <div class="lesson-action">
          ${lessonProgress.completed ? '✓' : '→'}
        </div>
      </div>
    `;
  }
  
  show() {
    if (this.container) {
      this.container.classList.add('active');
      document.body.classList.add('dashboard-visible');
    }
  }
  
  hide() {
    if (this.container) {
      this.container.classList.remove('active');
      document.body.classList.remove('dashboard-visible');
    }
  }
  
  setLessons(lessons) {
    this.lessons = lessons;
    this.render();
  }
}

// Add styles for the dashboard
const dashboardStyles = document.createElement('style');
dashboardStyles.textContent = `
  .tutorial-dashboard {
    position: fixed;
    top: 0;
    right: -400px;
    width: 400px;
    height: 100vh;
    background: #2c3e50;
    color: white;
    z-index: 1001;
    box-shadow: -2px 0 10px rgba(0, 0, 0, 0.3);
    transition: right 0.3s ease-in-out;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  
  .tutorial-dashboard.active {
    right: 0;
  }
  
  .dashboard-header {
    padding: 20px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  .dashboard-header h2 {
    margin: 0;
    font-size: 1.5rem;
    color: #ecf0f1;
  }
  
  .icon-button {
    background: none;
    border: none;
    color: #bdc3c7;
    font-size: 24px;
    cursor: pointer;
    padding: 5px;
    line-height: 1;
    border-radius: 4px;
  }
  
  .icon-button:hover {
    background: rgba(255, 255, 255, 0.1);
    color: white;
  }
  
  .progress-summary {
    padding: 20px;
    display: flex;
    align-items: center;
    gap: 20px;
    background: rgba(0, 0, 0, 0.1);
  }
  
  .progress-circle {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: conic-gradient(
      #3498db 0% var(--progress),
      #34495e var(--progress) 100%
    );
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  
  .progress-circle::before {
    content: '';
    position: absolute;
    width: 70px;
    height: 70px;
    background: #2c3e50;
    border-radius: 50%;
  }
  
  .progress-circle span {
    position: relative;
    font-weight: bold;
    font-size: 1.2rem;
  }
  
  .progress-stats {
    flex: 1;
    display: flex;
    justify-content: space-around;
  }
  
  .stat {
    text-align: center;
  }
  
  .stat-value {
    display: block;
    font-size: 1.5rem;
    font-weight: bold;
    color: #ecf0f1;
  }
  
  .stat-label {
    font-size: 0.8rem;
    color: #bdc3c7;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  
  .dashboard-sections {
    flex: 1;
    overflow-y: auto;
    padding: 20px;
  }
  
  .dashboard-section {
    margin-bottom: 30px;
  }
  
  .dashboard-section h3 {
    margin: 0 0 15px 0;
    color: #ecf0f1;
    font-size: 1.1rem;
    text-transform: uppercase;
    letter-spacing: 1px;
    opacity: 0.8;
  }
  
  .lesson-cards {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  
  .lesson-card {
    background: #34495e;
    border-radius: 8px;
    padding: 15px;
    display: flex;
    align-items: center;
    gap: 15px;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
    border-left: 4px solid #3498db;
  }
  
  .lesson-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
  }
  
  .lesson-card.beginner {
    border-left-color: #2ecc71;
  }
  
  .lesson-card.intermediate {
    border-left-color: #f39c12;
  }
  
  .lesson-card.advanced {
    border-left-color: #e74c3c;
  }
  
  .lesson-icon {
    font-size: 1.5rem;
    width: 40px;
    height: 40px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  
  .lesson-details {
    flex: 1;
    min-width: 0;
  }
  
  .lesson-details h4 {
    margin: 0 0 5px 0;
    color: #ecf0f1;
    font-size: 1rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  
  .lesson-meta {
    display: flex;
    gap: 10px;
    margin-bottom: 5px;
  }
  
  .lesson-level {
    font-size: 0.7rem;
    padding: 2px 6px;
    border-radius: 10px;
    font-weight: 600;
    text-transform: uppercase;
  }
  
  .lesson-level.beginner {
    background: rgba(46, 204, 113, 0.2);
    color: #2ecc71;
  }
  
  .lesson-level.intermediate {
    background: rgba(243, 156, 18, 0.2);
    color: #f39c12;
  }
  
  .lesson-level.advanced {
    background: rgba(231, 76, 60, 0.2);
    color: #e74c3c;
  }
  
  .lesson-steps {
    font-size: 0.7rem;
    color: #bdc3c7;
  }
  
  .lesson-progress {
    height: 4px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 2px;
    margin-top: 8px;
    overflow: hidden;
  }
  
  .progress-bar {
    height: 100%;
    background: #3498db;
    width: 0%;
    transition: width 0.3s ease;
  }
  
  .lesson-action {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  
  .dashboard-footer {
    padding: 15px 20px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    text-align: center;
  }
  
  .text-button {
    background: none;
    border: none;
    color: #bdc3c7;
    cursor: pointer;
    font-size: 0.9rem;
    padding: 5px 10px;
    border-radius: 4px;
  }
  
  .text-button:hover {
    color: #ecf0f1;
    background: rgba(255, 255, 255, 0.1);
  }
  
  @media (max-width: 768px) {
    .tutorial-dashboard {
      width: 100%;
      right: -100%;
    }
    
    .progress-summary {
      flex-direction: column;
      text-align: center;
    }
    
    .progress-stats {
      width: 100%;
      margin-top: 15px;
    }
  }
`;

document.head.appendChild(dashboardStyles);

// Make the dashboard globally available
window.TutorialDashboard = TutorialDashboard;
