/** Push bildirishnomalarga obuna: brauzerning push xizmati + bazadagi push_subscriptions */
import { cloudEnabled, must, sb } from './cloud';
import { getState } from './store';
import { VAPID_PUBLIC } from './vapid';

export type PushState = 'on' | 'off' | 'denied' | 'install' | 'unsupported';

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration();
  const reg = existing ?? (await navigator.serviceWorker.register('/sw.js'));
  if (reg.active) return reg;
  return navigator.serviceWorker.ready;
}

async function save(sub: PushSubscription) {
  const keys = sub.toJSON().keys ?? {};
  must(await (await sb()).rpc('save_push_subscription', { p_endpoint: sub.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth, p_lang: getState().lang }));
}

/** Hozirgi holat (tugmani ko'rsatish uchun) */
export async function pushState(): Promise<PushState> {
  if (!supported()) return isIos() && !installed() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
}

/** Ruxsat so'raydi va obuna bo'ladi. Tugma bosilganda chaqiriladi (brauzer shuni talab qiladi). */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return isIos() && !installed() ? 'install' : 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) }));
  await save(sub);
  return 'on';
}

export async function disablePush() {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!sub) return;
  await (await sb()).rpc('delete_push_subscription', { p_endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/** Ilova ochilganda: obuna shu hisobga bog'langanini va til yangiligini tekshiradi */
export async function refreshPush() {
  if (!cloudEnabled || getState().profile.guest || !supported() || Notification.permission !== 'granted') return;
  try {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) await save(sub);
  } catch {
    /* internet yo'q: keyingi safar */
  }
}

/** Chiqishda: bu qurilma endi shu hisob xabarlarini olmasin (tez, server javobini kutmaydi) */
export function dropPushOnSignOut() {
  if (!supported()) return;
  void navigator.serviceWorker.getRegistration().then(async (reg) => {
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    void (await sb()).rpc('delete_push_subscription', { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  }).catch(() => {});
}
