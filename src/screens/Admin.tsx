import { useEffect, useState } from 'react';
import { adminState, closeFeedback, AdminData, AdminState, blockSet, closeReport, decideTeacher, loadAdmin, REPORT_TYPES, setSuspended, loadUserVisits, loadVisitors, type Visitor, loadGuests, type Guest } from '../lib/admin';
import { authMessage } from '../lib/cloud';
import { announce } from '../lib/groups';
import { back, nav } from '../lib/router';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { confirmDialog, Empty, PageHeader, toast } from '../components/ui';

type Tab = 'visits' | 'reports' | 'users' | 'teachers';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

/** Hisobsiz qurilmalar: mehmon rejimidagilar alohida, faqat ochib ko'rganlar yig'ilgan holda. Kimligi noma'lum */
function Guests() {
  const t = useT();
  const [list, setList] = useState<Guest[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [others, setOthers] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadGuests().then(setList, (e) => setError(t(authMessage(e))));
  }, []);

  const names = { phone: t('Phone'), tablet: t('Tablet'), computer: t('Computer') };
  const guests = list?.filter((x) => x.guest_mode) ?? [];
  const lookers = list?.filter((x) => !x.guest_mode) ?? [];
  const row = (x: Guest) => (
    <div key={x.device} className="rounded-3xl bg-s1">
      <button className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={open === x.device} onClick={() => setOpen(open === x.device ? null : x.device)}>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[17px]">
            {names[x.kind]} · #{x.device.slice(0, 4)}
          </b>
          {x.email && x.registered_at && (
            <span className="my-1 block rounded-2xl bg-brand px-3 py-1.5 text-[13px] leading-snug">
              <b className="block">
                {/* hisob birinchi mehmon tashrifidan keyin ochilgan bo'lsa — ro'yxatdan o'tgan, aks holda eski hisobiga kirgan */}
                {Date.parse(x.registered_at) >= Date.parse(x.first_visit) ? `${t('Registered later')}: ${when(x.registered_at)}` : `${t('Signed in later')}: ${when(x.linked_at ?? null)}`}
              </b>
              <span className="block break-words">
                {x.name} · {x.email}
              </span>
            </span>
          )}
          <span className="block text-[13px] text-mute">
            {t('Language')}: {x.lang}
          </span>
          <span className="block text-[13px] text-mute">
            {t('Last visit')}: {when(x.last_visit)}
          </span>
        </span>
        <span className="grid h-11 min-w-11 place-items-center rounded-full bg-s3 px-2 text-[17px] font-bold">{Number(x.visits)}</span>
      </button>
      {open === x.device && (
        <ul className="space-y-1 px-5 pb-4 text-right text-[15px]">
          {x.times.map((at) => (
            <li key={at}>{when(at)}</li>
          ))}
        </ul>
      )}
    </div>
  );
  return (
    <>
      <h2 className="pt-3 text-[20px] font-bold">
        {t('Guests')}
        {list && ` (${guests.length})`}
      </h2>
      {error && <p className="text-bad">{error}</p>}
      {list && guests.length === 0 && <p className="text-mute">{t('Nothing here yet')}</p>}
      {guests.map(row)}
      {lookers.length > 0 && (
        <button className="btn-sec !py-3 !text-[15px]" aria-expanded={others} onClick={() => setOthers(!others)}>
          {t('Only opened the app')} ({lookers.length})
        </button>
      )}
      {others && lookers.map(row)}
    </>
  );
}

/** Har hisob bitta tashrif buyuruvchi; bosilsa barcha tashrif sana va vaqtlari */
function Visits() {
  const t = useT();
  const [list, setList] = useState<Visitor[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [times, setTimes] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    loadVisitors().then(setList, (e) => setError(t(authMessage(e))));
  }, []);

  if (error) return <p className="text-bad">{error}</p>;
  if (!list) return <p className="text-mute">…</p>;

  const people = list.filter((x) => x.visits > 0);
  const total = people.reduce((a, x) => a + Number(x.visits), 0);
  return (
    <>
      <div className="flex gap-3">
        {(
          [
            [t('Visitors'), people.length],
            [t('Visits'), total],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="flex-1 rounded-2xl bg-s2 p-4 text-center">
            <div className="text-[26px] font-extrabold">{n}</div>
            <div className="text-[13px] text-mute">{label}</div>
          </div>
        ))}
      </div>
      {list.map((x) => (
        <div key={x.user_id} className="rounded-3xl bg-s1">
          <button
            className="flex w-full items-center gap-3 p-4 text-left"
            aria-expanded={open === x.user_id}
            onClick={() => {
              if (open === x.user_id) return setOpen(null);
              setOpen(x.user_id);
              setTimes([]);
              loadUserVisits(x.user_id).then(setTimes, (e) => setError(t(authMessage(e))));
            }}
          >
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[17px]">{x.full_name || x.username}</b>
              <span className="block truncate text-[14px] text-mute">{x.email}</span>
              <span className="block text-[13px] text-mute">
                {t('Last visit')}: {when(x.last_visit)}
              </span>
            </span>
            <span className="grid h-11 min-w-11 place-items-center rounded-full bg-brand px-2 text-[17px] font-bold">{Number(x.visits)}</span>
          </button>
          {open === x.user_id && (
            <ul className="space-y-1 px-5 pb-4 text-[15px]">
              {times.map((at, i) => (
                <li key={at} className="flex justify-between">
                  <span className="text-mute">{times.length - i}</span>
                  <span>{when(at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </>
  );
}

/** Hamma foydalanuvchining "Bildirishnomalar" bo'limiga e'lon */
function Announce() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  if (!open)
    return (
      <button className="btn-sec !py-3" onClick={() => setOpen(true)}>
        {t('Write an announcement')}
      </button>
    );
  return (
    <form
      className="space-y-3 rounded-3xl bg-s2 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!(await confirmDialog(t('Send this announcement to all users? It cannot be taken back.'), t('Send')))) return;
        try {
          const n = await announce(text.trim());
          toast(t('Sent to {n} users', { n }));
          setText('');
          setOpen(false);
        } catch (err) {
          toast(t(authMessage(err)));
        }
      }}
    >
      <textarea className="inp min-h-28" required maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Write your message')} aria-label={t('Write your message')} />
      <button className="btn" disabled={!text.trim()}>
        {t('Send')}
      </button>
      <button type="button" className="btn-sec !bg-s1" onClick={() => setOpen(false)}>
        {t('Cancel')}
      </button>
    </form>
  );
}

export default function Admin() {
  const t = useT();
  const me = useStore((s) => s.profile);
  const [state, setState] = useState<AdminState | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>('visits');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const s = await adminState();
      setState(s);
      if (s === 'ok') setData(await loadAdmin());
      setError('');
    } catch (e) {
      setError(t(authMessage(e)));
    }
  };
  useEffect(() => {
    void load();
  }, [me.id]);

  const act = async (fn: () => Promise<void>, ask?: string) => {
    if (ask && !(await confirmDialog(ask, t('Confirm'), true))) return;
    try {
      await fn();
      toast(t('Saved'));
      await load();
    } catch (e) {
      toast(t(authMessage(e)));
    }
  };

  const card = 'rounded-3xl bg-s1 p-4';
  return (
    <section className="pb-32">
      <PageHeader title={t('Admin panel')} onBack={() => back('profile')} />
      <div className="space-y-4 px-5">
        {error && <p className="text-bad">{error}</p>}
        {state === 'none' && <Empty title={t('No access')} />}
        {state === 'ok' && data && (
          <>
            <div className="flex gap-3">
              {(
                [
                  [t('Users'), data.counts.users],
                  [t('Sets'), data.counts.sets],
                  [t('Public sets'), data.counts.publicSets],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="flex-1 rounded-2xl bg-s2 p-4 text-center">
                  <div className="text-[26px] font-extrabold">{n}</div>
                  <div className="text-[13px] text-mute">{label}</div>
                </div>
              ))}
            </div>
            <Announce />
            <div className="flex rounded-full bg-s1 p-1" role="tablist">
              {(
                [
                  ['visits', t('Visits'), 0],
                  ['reports', t('Reports'), data.reports.length + (data.feedback?.length ?? 0)],
                  ['users', t('Users'), 0],
                  ['teachers', t('Teachers'), data.teachers.length],
                ] as const
              ).map(([k, label, n]) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-full px-1 py-2.5 text-[13px] font-semibold leading-tight ${tab === k ? 'bg-brand' : 'text-mute'}`}>
                  {label}
                  {n > 0 && ` (${n})`}
                </button>
              ))}
            </div>

            {tab === 'visits' && (
              <>
                <Visits />
                <Guests />
              </>
            )}

            {tab === 'reports' && (
              <>
                {data.feedback === null && <p className="text-bad">{t('Something went wrong. Try again.')}</p>}
                {data.feedback?.map((x) => (
                  <div key={x.id} className={card}>
                    <b className="block text-[17px]">{t(x.kind === 'complaint' ? 'Complaint' : 'Suggestion')} · {x.name}</b>
                    <span className="block text-[13px] text-mute">{x.email} · {when(x.created_at)}</span>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[15px]">{x.message}</p>
                    <button className="btn-sm mt-3" onClick={() => act(() => closeFeedback(x.id))}>{t('Resolved')}</button>
                  </div>
                ))}
              </>
            )}

            {tab === 'reports' &&
              (data.reports.length === 0 ? (
                !data.feedback?.length && <Empty title={t('Nothing here yet')} />
              ) : (
                data.reports.map((r) => {
                  const blocked = !!r.study_sets?.blocked_at;
                  return (
                    <div key={r.id} className={card}>
                      <b className="block text-[18px]">{r.study_sets?.title || '—'}</b>
                      <span className="text-[14px] text-mute">
                        {t(REPORT_TYPES.find((x) => x[0] === r.type)?.[1] ?? r.type)} · {new Date(r.created_at).toLocaleDateString()}
                      </span>
                      {r.details && <p className="mt-1 text-[15px]">{r.details}</p>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button className="btn-sm-sec" onClick={() => nav('set', r.set_id)}>{t('Open')}</button>
                        <button className="btn-sm-sec !text-bad" onClick={() => act(() => blockSet(r.set_id, !blocked), blocked ? undefined : t('Remove this set from public access?'))}>
                          {blocked ? t('Unblock') : t('Block')}
                        </button>
                        <button className="btn-sm" onClick={() => act(() => closeReport(r.id, 'resolved'))}>{t('Resolved')}</button>
                        <button className="btn-sm-sec" onClick={() => act(() => closeReport(r.id, 'dismissed'))}>{t('Dismiss')}</button>
                      </div>
                    </div>
                  );
                })
              ))}

            {tab === 'users' &&
              data.users.map((u) => (
                <div key={u.id} className={`${card} flex items-center gap-3`}>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[17px]">{u.full_name || u.username}</b>
                    <span className="block truncate text-[14px] text-mute">
                      @{u.username} · {new Date(u.created_at).toLocaleDateString()}
                    </span>
                    {u.suspended_at && <span className="text-[13px] font-bold text-bad">{t('Suspended')}</span>}
                    {u.deletion_requested_at && <span className="text-[13px] font-bold text-warn">{t('Deletion requested')}</span>}
                  </div>
                  {u.id !== me.id && (
                    <button className="btn-sm-sec shrink-0" onClick={() => act(() => setSuspended(u.id, !u.suspended_at), u.suspended_at ? undefined : t('Suspend this user? They will not be able to save anything.'))}>
                      {u.suspended_at ? t('Reactivate') : t('Suspend')}
                    </button>
                  )}
                </div>
              ))}

            {tab === 'teachers' &&
              (data.teachers.length === 0 ? (
                <Empty title={t('Nothing here yet')} />
              ) : (
                data.teachers.map((x) => (
                  <div key={x.user_id} className={`${card} flex items-center gap-2`}>
                    <b className="min-w-0 flex-1 truncate text-[17px]">{x.name}</b>
                    <button className="btn-sm" onClick={() => act(() => decideTeacher(x.user_id, true))}>{t('Approve')}</button>
                    <button className="btn-sm-sec" onClick={() => act(() => decideTeacher(x.user_id, false))}>{t('Reject')}</button>
                  </div>
                ))
              ))}
          </>
        )}
        {state === null && !error && <p className="text-mute">…</p>}
      </div>
    </section>
  );
}
