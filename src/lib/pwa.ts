/** Service worker (faqat production) va "Ilovani o'rnatish" tugmasi uchun hodisa */
let started = false;

export function initPwa() {
  if (started) return;
  started = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    (window as any).__bip = e;
    window.dispatchEvent(new Event('bip'));
  });
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
  const register = () => navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => void register());
}
