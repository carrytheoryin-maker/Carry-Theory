import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const PRELOAD_RELOAD_KEY = 'carry_theory_preload_reloaded';
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (!window.sessionStorage.getItem(PRELOAD_RELOAD_KEY)) {
      window.sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1');
      event.preventDefault();
      window.location.reload();
    }
  } catch {
    // Ignore storage access errors
  }
});

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
