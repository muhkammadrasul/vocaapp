import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initCloud } from './lib/cloud';

createRoot(document.getElementById('root')!).render(<App />);

void initCloud();

// PWA: offline cache + install prompt (skipped in the single-file preview build)
if (!__SINGLE__) {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    (window as any).__bip = e;
    window.dispatchEvent(new Event('bip'));
  });
}
