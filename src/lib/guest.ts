/**
 * Mehmon rejimi 1 daqiqalik: keyin ro'yxatdan o'tmaguncha ilova yopiladi (yaratilganlar qurilmada qoladi
 * va kirgach hisobga o'tadi). Boshlanish vaqti alohida kalitda: sahifani yangilash yoki chiqish uni qaytarmaydi.
 */
import { useEffect, useState } from 'react';

export const GUEST_KEY = 'vocaapp-guest-since';
export const GUEST_MS = 60_000;

const since = () => {
  try {
    return Number(localStorage.getItem(GUEST_KEY)) || 0;
  } catch {
    return 0;
  }
};

/** Qolgan vaqt; birinchi so'rovda soat boshlanadi */
function left() {
  let start = since();
  if (!start || start > Date.now()) {
    start = Date.now();
    try {
      localStorage.setItem(GUEST_KEY, String(start));
    } catch {
      /* saqlab bo'lmasa, har ochilishda qayta boshlanadi */
    }
  }
  return start + GUEST_MS - Date.now();
}

export const guestOver = () => since() > 0 && Date.now() - since() >= GUEST_MS;

/** `active`: hozir mehmon rejimida. Vaqt tugagan bo'lsa true. */
export function useGuestExpired(active: boolean) {
  const [expired, setExpired] = useState(() => active && guestOver());
  useEffect(() => {
    if (!active) return setExpired(false);
    const ms = left();
    setExpired(ms <= 0);
    if (ms <= 0) return;
    const timer = setTimeout(() => setExpired(true), ms);
    return () => clearTimeout(timer);
  }, [active]);
  return active && expired;
}
