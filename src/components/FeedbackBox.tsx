import { useState, type FormEvent } from 'react';
import { sendFeedback, type Feedback } from '../lib/admin';
import { authMessage } from '../lib/cloud';
import { useT } from '../lib/i18n';
import { toast } from './ui';

/** Taklif va shikoyat: faqat administratorga boradi */
/** `onClose` berilsa (menyudagi oyna) shakl darrov ochiq turadi va yopilganda oyna ketadi */
export default function FeedbackBox({ onClose }: { onClose?: () => void } = {}) {
  const t = useT();
  const [open, setOpen] = useState(!!onClose);
  const close = () => (onClose ? onClose() : setOpen(false));
  const [kind, setKind] = useState<Feedback['kind']>('suggestion');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await sendFeedback(kind, text.trim());
      setText('');
      close();
      toast(t('Sent. Thank you!'));
    } catch (err) {
      toast(t(authMessage(err)));
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <button className="btn-sec" onClick={() => setOpen(true)}>
        {t('Send a suggestion or complaint')}
      </button>
    );
  return (
    <form onSubmit={submit} className="space-y-3 rounded-3xl bg-s2 p-5">
      <div className="flex rounded-full bg-s1 p-1" role="radiogroup">
        {(['suggestion', 'complaint'] as const).map((k) => (
          <button type="button" key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${kind === k ? 'bg-brand' : 'text-mute'}`}>
            {t(k === 'complaint' ? 'Complaint' : 'Suggestion')}
          </button>
        ))}
      </div>
      <textarea className="inp min-h-32" required maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Write your message')} aria-label={t('Write your message')} />
      <p className="text-[13px] text-mute">{t('The administrator will see your name and email.')}</p>
      <button className="btn" disabled={busy || !text.trim()}>
        {busy ? '…' : t('Send')}
      </button>
      <button type="button" className="btn-sec !bg-s1" onClick={close}>
        {t('Cancel')}
      </button>
    </form>
  );
}
