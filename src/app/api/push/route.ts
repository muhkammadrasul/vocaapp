/**
 * Push bildirishnomalarni jo'natadi. Faqat baza chaqiradi (maxfiy kalit bilan, push_notify triggeri).
 * Vercel'da kerak: VAPID_PRIVATE_KEY va PUSH_SECRET (repoda saqlanmaydi).
 */
import webpush from 'web-push';
import { VAPID_PUBLIC } from '../../../lib/vapid.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Message {
  endpoint: string;
  p256dh: string;
  auth: string;
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export async function POST(req: Request) {
  const secret = process.env.PUSH_SECRET;
  const key = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !key) return Response.json({ error: 'not configured' }, { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return Response.json({ error: 'not allowed' }, { status: 401 });

  let messages: Message[] = [];
  try {
    messages = ((await req.json()) as { messages?: Message[] }).messages ?? [];
  } catch {
    return Response.json({ error: 'bad request' }, { status: 400 });
  }
  const origin = new URL(req.url).origin;
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    messages.slice(0, 500).map(async (m) => {
      try {
        await webpush.sendNotification(
          { endpoint: m.endpoint, keys: { p256dh: m.p256dh, auth: m.auth } },
          JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: m.tag }),
          { TTL: 86_400, vapidDetails: { subject: origin, publicKey: VAPID_PUBLIC, privateKey: key } }
        );
        sent++;
      } catch (e) {
        // qurilma obunani bekor qilgan: bazadan o'chiriladi
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(m.endpoint);
      }
    })
  );

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (gone.length && base && anon) {
    await fetch(`${base}/rest/v1/rpc/push_gone`, {
      method: 'POST',
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: secret, p_endpoints: gone }),
    }).catch(() => {});
  }
  return Response.json({ sent, gone: gone.length });
}
