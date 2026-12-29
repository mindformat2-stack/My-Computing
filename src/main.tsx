import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initColorMode } from './utils/colorMode';

initColorMode();

createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration is optional in restricted frames
    });
  });
}
