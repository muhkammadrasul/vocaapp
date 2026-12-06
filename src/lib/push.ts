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
  const step = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (e) {
      // qaysi bosqichda to'xtagani ekranda ko'rinadi: nosozlikni topish uchun
      throw new Error(`${name}: ${(e as Error)?.name ?? ''} ${(e as Error)?.message ?? ''}`.slice(0, 120));
    }
  };
  const permission = await step('ruxsat', () => Notification.requestPermission());
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const reg = await step('service worker', registration);
  const sub = await step('obuna', async () => (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) })));
  await step('saqlash', () => save(sub));
  return 'on';
}

export async function disablePush() {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!sub) return;
  // eslatma: Supabase so'rovida .catch yo'q, shuning uchun try/await
  try {
    must(await (await sb()).rpc('delete_push_subscription', { p_endpoint: sub.endpoint }));
  } catch {
    /* internet yo'q: qurilmadagi obuna baribir o'chadi, server eskirgan manzilni o'zi tozalaydi */
  }
  try {
    await sub.unsubscribe();
  } catch {
    /* allaqachon yo'q */
  }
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

/** Chiqishda (sessiya hali o'chmasdan): bu qurilma endi shu hisob xabarlarini olmasin */
export async function dropPushOnSignOut() {
  if (!supported()) return;
  try {
    await disablePush();
  } catch {
    /* chiqishga xalaqit bermaydi */
  }
}
