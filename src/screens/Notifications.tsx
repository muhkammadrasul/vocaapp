import { useEffect, useState } from 'react';
import { markNotesRead, myNotes, Note } from '../lib/groups';
import { authMessage, cloudEnabled } from '../lib/cloud';
import { back, nav } from '../lib/router';
import { useStore } from '../lib/store';
import { isDue } from '../lib/study';
import { useT } from '../lib/i18n';
import { isActive } from '../lib/library';
import { Icon, IconName, PageHeader } from '../components/ui';

/** Takrorlash vaqti kelgan so'zlar (shu qurilmada hisoblanadi) va serverdan kelgan xabarlar */
export default function Notifications() {
  const t = useT();
  const guest = useStore((s) => s.profile.guest);
  const sets = useStore((s) => s.sets);
  const progress = useStore((s) => s.progress);
  const [list, setList] = useState<Note[] | null>(null);
  const [error, setError] = useState('');
  const online = cloudEnabled && !guest;

  useEffect(() => {
    if (!online) return;
    myNotes().then(
      (rows) => {
        setList(rows);
        // ko'rildi; ro'yxatdagi "yangi" belgisi shu safar qoladi
        void markNotesRead().catch(() => {});
      },
      (e) => setError(t(authMessage(e)))
    );
  }, [online]);

  const now = Date.now();
  const due = sets
    .filter(isActive)
    .map((s) => ({ id: s.id, title: s.title, n: s.cards.filter((c) => progress[c.id] && isDue(progress[c.id], now)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

  const text = (n: Note) => {
    const name = n.actor ? '@' + n.actor : '';
    const set = n.set_title ?? t('a set');
    if (n.type === 'announcement') return n.message ?? '';
    if (n.type === 'share') return t('{name} shared the set “{set}” with you', { name, set });
    if (n.type === 'member') return t('{name} joined “{group}”', { name, group: n.group_name ?? '' });
    return t('{name} added the set “{set}” to “{group}”', { name, set, group: n.group_name ?? '' });
  };
  const open = (n: Note) => {
    if (n.type === 'share' && n.set_id && n.set_title) nav('set', n.set_id);
    else if (n.group_id) nav('group', n.group_id);
  };
  const icons: Record<Note['type'], IconName> = { share: 'cards', member: 'people', set: 'folder', announcement: 'bell' };

  const row = (key: string | number, icon: IconName, body: string, sub: string, unread: boolean, go?: () => void) => (
    <li key={key}>
      <button className={`flex w-full items-start gap-4 rounded-3xl p-4 text-left ${unread ? 'bg-s2' : 'bg-s1'}`} onClick={go} disabled={!go}>
        <Icon n={icon} s={24} cls="mt-0.5 shrink-0 text-brand2" />
        <span className="min-w-0 flex-1">
          <span className="block whitespace-pre-wrap break-words text-[16px]">{body}</span>
          <span className="text-[13px] text-mute">{sub}</span>
        </span>
        {unread && <i className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand2" />}
      </button>
    </li>
  );

  return (
    <section className="pb-32">
      <PageHeader title={t('Notifications')} onBack={() => back()} />
      <div className="space-y-3 px-5">
        <ul className="space-y-3">
          {due.map((x) => row(x.id, 'restart', t('{n} cards due for review', { n: x.n }), x.title, false, () => nav('learn', x.id)))}
          {list?.map((n) => row(n.id, icons[n.type], text(n), new Date(n.created_at).toLocaleString(), n.unread, n.type === 'announcement' ? undefined : () => open(n)))}
        </ul>
        {error && <p className="text-bad">{error}</p>}
        {online && !list && !error && <p className="py-6 text-center text-mute">…</p>}
        {!online && cloudEnabled && (
          <button className="btn-sec !py-3" onClick={() => nav('auth')}>
            {t('Sign in to see news about sharing and groups')}
          </button>
        )}
        {due.length === 0 && (online ? list?.length === 0 : true) && <p className="py-6 text-center text-mute">{t('Nothing here yet')}</p>}
      </div>
    </section>
  );
}
