# Quantum Tutor (React)

Standalone React app for adaptive tutorials, visualizations, gamification, and cloud execution.

## Tech
- React + Vite + Tailwind
- Context API (no external state lib)
- JSON lesson system (src/data/tutorials.json)

## Run
```bash
npm install
npm run dev
# Open http://localhost:5173
```

Optional: create `.env.local` with:
```
VITE_IBM_QUANTUM_API_KEY=your_api_key_here
```

## Structure
- `src/context/TutorialContext.jsx` — global tutorial state
- `src/components/TutorialManager.jsx` — lessons UI, next step, hints
- `src/components/Visualizer.jsx` — animated Bloch and histogram placeholder
- `src/components/Gamification.jsx` — badges, streaks, score
- `src/components/CloudIntegration.jsx` — IBM Quantum API hook (stub)
- `src/components/SocialPanel.jsx` — share/fork/pair stubs
- `src/utils/` — `adaptiveTutor.js`, `scoring.js`, `ibmq.js`
- `src/data/tutorials.json` — curriculum (Hadamard, Bell, Grover)

## Notes
- This app is independent of your Flask app. No changes were made to Flask files.
- You can later embed this SPA into Flask via an iframe or reverse proxy if desired.
