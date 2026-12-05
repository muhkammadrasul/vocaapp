import { useEffect, useState } from 'react';
import { applyTeacher, createGroup, Group, JOIN_KEY, joinGroup, Kind, myGroups, Teacher, teacherState } from '../lib/groups';
import { authMessage, cloudEnabled } from '../lib/cloud';
import { back, nav, useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { Empty, Icon, PageHeader, promptDialog, toast } from '../components/ui';

const takePending = () => {
  try {
    return localStorage.getItem(JOIN_KEY) ?? '';
  } catch {
    return '';
  }
};

/** Study groups (har kim ochadi) va Classes (faqat tasdiqlangan o'qituvchi ochadi) — bitta ekran */
export default function Groups({ kind }: { kind: Kind }) {
  const t = useT();
  const guest = useStore((s) => s.profile.guest);
  const route = useRoute();
  const [list, setList] = useState<Group[] | null>(null);
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [code, setCode] = useState(takePending);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = kind === 'group' ? t('Study groups') : t('Classes');
  const online = cloudEnabled && !guest;
  const canCreate = kind === 'group' || teacher === 'yes';

  const fail = (e: unknown) => setError(t(authMessage(e)));

  useEffect(() => {
    if (!online) return;
    // taklif kodi maydonga tushdi: qayta yo'naltirmaslik uchun o'chiriladi
    localStorage.removeItem(JOIN_KEY);
    myGroups().then((all) => setList(all.filter((g) => g.kind === kind)), fail);
    if (kind === 'class') teacherState().then(setTeacher, fail);
  }, [online, kind]);

  const create = async () => {
    const name = await promptDialog(kind === 'group' ? t('Group name') : t('Class name'));
    if (!name?.trim()) return;
    try {
      nav('group', await createGroup(name.trim(), kind));
    } catch (e) {
      toast(t(authMessage(e)));
    }
  };
  // "+" menyusidan kelgan
  useEffect(() => {
    if (online && kind === 'group' && route.extra?.create) void create();
  }, []);

  const join = async () => {
    setBusy(true);
    try {
      const id = await joinGroup(code.trim());
      if (id) nav('group', id);
      else toast(t('No group with this code'));
    } catch (e) {
      toast(t(authMessage(e)));
    }
    setBusy(false);
  };

  return (
    <section className="pb-32">
      <PageHeader title={title} onBack={() => back()} />
      <div className="space-y-4 px-5">
        {!online ? (
          <Empty title={t('Sign in to use groups and classes')} action={cloudEnabled ? <button className="btn-sm" onClick={() => nav('auth')}>{t('Sign in')}</button> : undefined} />
        ) : (
          <>
            <form
              className="flex gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                void join();
              }}
            >
              <input className="inp min-w-0 flex-1 uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('Invite code')} aria-label={t('Invite code')} autoCapitalize="characters" autoComplete="off" maxLength={8} />
              <button className="btn-sm shrink-0 disabled:opacity-40" disabled={busy || code.trim().length < 8}>
                {t('Join')}
              </button>
            </form>
            {canCreate && (
              <button className="btn" onClick={() => void create()}>
                + {kind === 'group' ? t('New group') : t('New class')}
              </button>
            )}
            {kind === 'class' && teacher === 'no' && (
              <div className="rounded-3xl bg-s1 p-4">
                <p className="mb-3 text-[15px] text-mute">{t('Only approved teachers can create classes.')}</p>
                <button
                  className="btn-sec !py-3"
                  onClick={() =>
                    applyTeacher().then(
                      () => setTeacher('pending'),
                      (e) => toast(t(authMessage(e)))
                    )
                  }
                >
                  {t('I am a teacher: request access')}
                </button>
              </div>
            )}
            {kind === 'class' && teacher === 'pending' && <p className="rounded-3xl bg-s1 p-4 text-[15px] text-mute">{t('Your request is waiting for the administrator.')}</p>}
            {error && <p className="text-bad">{error}</p>}
            {!list && !error && <p className="py-6 text-center text-mute">…</p>}
            {list?.length === 0 && <p className="py-6 text-center text-mute">{kind === 'group' ? t('You are not in any group yet.') : t('You are not in any class yet.')}</p>}
            <ul className="grid gap-3 lg:grid-cols-2">
              {list?.map((g) => (
                <li key={g.id} className="min-w-0">
                  <button className="flex w-full items-center gap-4 rounded-3xl bg-s2 p-4 text-left active:brightness-90" onClick={() => nav('group', g.id)}>
                    <Icon n={kind === 'group' ? 'people' : 'school'} s={30} cls="shrink-0 text-brand2" />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[19px]">{g.name}</b>
                      <span className="text-[14px] text-mute">
                        {t('Members: {n}', { n: g.members })} · {t('Sets: {n}', { n: g.sets })}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
