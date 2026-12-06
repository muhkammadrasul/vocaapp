import { useEffect, useState, type ReactNode } from 'react';
import { COLORS, currentStreak, dayKey, getState, resetLocal, setLang, setPrefs, setProfile, useStore } from '../lib/store';
import { back, nav, toHome } from '../lib/router';
import { useT } from '../lib/i18n';
import { Account, authMessage, cancelDeletion, cloudEnabled, hasSession, signedInWithPassword, requestDeletion, usesPassword, loadAccount, passwordOk, pendingSets, saveAccount, setPassword, signOut, sync, needsRecentSignIn, signInGoogle } from '../lib/cloud';
import { adminState } from '../lib/admin';
import { enablePush, disablePush, pushState, type PushState } from '../lib/push';
import { refreshUnread, useUnread } from '../lib/groups';
import FeedbackBox from '../components/FeedbackBox';
import { buzz, canVibrate, chime, diagnoseSound, sfx } from '../lib/sound';
import { cardStatus } from '../lib/study';
import { Avatar, confirmDialog, Icon, PageHeader, promptDialog, SwitchRow, toast } from '../components/ui';

/** Sozlamalar guruhi: sarlavha va hoshiyali ro'yxat */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 px-1 text-[16px] font-semibold text-mute">{title}</h2>
      <div className="divide-y-2 divide-line overflow-hidden rounded-3xl border-2 border-line">{children}</div>
    </div>
  );
}

/** Bosilganda ochiladigan qator; `onClick` berilsa, boshqa sahifaga o'tadi */
function Row({ label, value, onClick, children }: { label: string; value?: string; onClick?: () => void; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const head = (
    <>
      <span className="min-w-0 flex-1">
        <b className="block text-[18px] font-semibold">{label}</b>
        {value && <span className="block truncate text-[15px] text-mute">{value}</span>}
      </span>
      {(onClick || children) && <Icon n="arrow" s={20} cls={`shrink-0 transition ${open ? 'rotate-90' : ''}`} />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 px-5 py-4 text-left';
  if (!onClick && !children) return <div className={cls}>{head}</div>;
  return (
    <div>
      <button className={`${cls} active:bg-s1`} aria-expanded={children ? open : undefined} onClick={onClick ?? (() => setOpen(!open))}>
        {head}
      </button>
      {open && children && <div className="px-5 pb-5">{children}</div>}
    </div>
  );
}

/** Hisobni o'chirish: ogohlantirish, tasdiqlash, 30 kunlik muddat */
function DeleteAccount() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [withPassword, setWithPassword] = useState(true);
  const [pw, setPw] = useState('');
  const [deletePublic, setDeletePublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    loadAccount().then((a) => setPending(!!a.deletion_requested_at), () => {});
  }, []);

  if (pending) return null;
  if (!open)
    return (
      <button
        className="btn !bg-[#b00020]"
        onClick={() => {
          setOpen(true);
          void usesPassword().then(setWithPassword);
          void needsRecentSignIn().then(setStale);
        }}
      >
        {t('Delete account')}
      </button>
    );

  return (
    <form
      className="space-y-3 rounded-3xl border-2 border-bad/60 bg-s1 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!(await confirmDialog(t('Delete your account? You can cancel within 30 days by signing in again.'), t('Delete'), true))) return;
        setBusy(true);
        try {
          await requestDeletion(pw, deletePublic);
          await signOut(true);
          toast(t('Deletion requested'));
          toHome();
        } catch (err) {
          toast(t(authMessage(err)));
          setBusy(false);
        }
      }}
    >
      <h2 className="text-[20px] font-bold text-bad">{t('Delete account')}</h2>
      <p className="text-[15px] text-mute">{t('After 30 days your data is permanently deleted.')}</p>
      <SwitchRow label={t('Delete my public sets too')} on={deletePublic} onChange={setDeletePublic} cls="py-1" />
      {withPassword && <input className="inp !bg-bg !py-3" type="password" required placeholder={t('Password')} aria-label={t('Password')} value={pw} autoComplete="current-password" onChange={(e) => setPw(e.target.value)} />}
      {stale ? (
        <>
          <p className="rounded-2xl bg-warnbg p-3 text-[15px]">{t('First confirm it is you: sign in with the same Google account again, then return to Settings and delete within 10 minutes.')}</p>
          <button type="button" className="btn !py-3" onClick={() => signInGoogle().catch((err) => toast(t(authMessage(err))))}>
            {t('Confirm with Google')}
          </button>
        </>
      ) : (
        <button className="btn !bg-bad !py-3" disabled={busy}>
          {t('Delete account')}
        </button>
      )}
      <button type="button" className="btn-sec !py-3" onClick={() => setOpen(false)}>
        {t('Cancel')}
      </button>
    </form>
  );
}

/** Ilova yopiq bo'lganda ham xabar olish */
function PushRow() {
  const t = useT();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    pushState().then(setState, () => setState('unsupported'));
  }, []);
  const notes: Partial<Record<PushState, string>> = {
    denied: t('Notifications are blocked. Allow them for VocaApp in your browser or phone settings, then try again.'),
    install: t('On iPhone, first add VocaApp to the Home Screen (Share → Add to Home Screen), then turn this on there.'),
    unsupported: t('This browser cannot show notifications.'),
  };
  return (
    <div className="px-5 py-2">
      <SwitchRow
        label={t('Push notifications')}
        on={state === 'on'}
        onChange={async (v) => {
          if (busy) return;
          setBusy(true);
          try {
            if (v) {
              const s = await enablePush();
              setState(s);
              if (s === 'on') toast(t('Notifications are on'));
            } else {
              await disablePush();
              setState('off');
            }
          } catch (e) {
            toast(`${t(authMessage(e))} (${String((e as Error)?.message ?? e).slice(0, 100)})`);
          }
          setBusy(false);
        }}
      />
      <p className="pb-2 text-[14px] text-mute">{(state && notes[state]) || t('Get notified even when the app is closed: shared sets, group news, announcements and a daily review reminder.')}</p>
    </div>
  );
}

/** Kirgan foydalanuvchi: profil ma'lumotlari, maxfiylik, parol */
function AccountSettings() {
  const t = useT();
  const [admin, setAdmin] = useState(false);
  const [byPassword, setByPassword] = useState(false);
  useEffect(() => {
    signedInWithPassword().then(setByPassword, () => {});
  }, []);
  useEffect(() => {
    adminState().then((a) => setAdmin(a !== 'none'), () => {});
  }, []);
  const email = useStore((s) => s.profile.email);
  const [acc, setAcc] = useState<Account | null>(null);
  const [error, setError] = useState('');
  const [pw, setPw] = useState('');

  useEffect(() => {
    let live = true;
    loadAccount().then(
      (a) => live && setAcc(a),
      async (e) => {
        const ok = await hasSession().catch(() => true);
        if (live) setError(t(ok ? authMessage(e) : 'Your sign-in has expired. Sign in again.'));
      }
    );
    return () => {
      live = false;
    };
  }, []);

  if (error)
    return (
      <div className="space-y-3 rounded-3xl bg-s1 p-5">
        <p className="text-bad">{error}</p>
        <button className="btn !py-3" onClick={() => nav('auth')}>
          {t('Sign in again')}
        </button>
        <p className="text-[14px] text-mute">{t('Your words on this device are kept.')}</p>
      </div>
    );
  if (!acc) return <p className="rounded-3xl bg-s1 p-5 text-mute">…</p>;

  const patch = (p: Partial<Account>) => setAcc((a) => (a ? { ...a, ...p } : a));
  const attempt = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast(t(ok));
    } catch (e) {
      toast(t(authMessage(e)));
    }
  };
  if (acc.deletion_requested_at) {
    const until = new Date(Date.parse(acc.deletion_requested_at) + 30 * 86_400_000).toLocaleDateString();
    return (
      <div className="space-y-3 rounded-3xl border-2 border-bad/60 bg-s1 p-5">
        <p className="text-[17px]">{t('This account will be deleted on {date}.', { date: until })}</p>
        <button
          className="btn !py-3"
          onClick={() =>
            void attempt(async () => {
              await cancelDeletion();
              patch({ deletion_requested_at: null });
            }, 'Deletion cancelled')
          }
        >
          {t('Cancel deletion')}
        </button>
      </div>
    );
  }

  const label = 'mb-1 block text-[14px] text-mute';

  return (
    <Group title={t('Personal info')}>
      <Row label={t('Account settings')} value={acc.username}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^[a-z0-9_]{3,30}$/.test(acc.username)) return toast(t('Username: 3–30 small latin letters, numbers or _'));
          void attempt(() => saveAccount({ full_name: acc.full_name.trim(), username: acc.username, bio: acc.bio.trim(), profile_visibility: acc.profile_visibility, leaderboard_opt_in: false, language: getState().lang }), 'Saved');
        }}
      >
        <label className="block">
          <span className={label}>{t('Full name')}</span>
          <input className="inp !bg-bg !py-3" value={acc.full_name} maxLength={120} onChange={(e) => patch({ full_name: e.target.value })} />
        </label>
        <label className="block">
          <span className={label}>{t('Username')}</span>
          <input className="inp !bg-bg !py-3" value={acc.username} maxLength={30} autoCapitalize="off" onChange={(e) => patch({ username: e.target.value.toLowerCase() })} />
        </label>
        <label className="block">
          <span className={label}>{t('Bio')}</span>
          <textarea className="inp !bg-bg resize-none" rows={2} maxLength={500} value={acc.bio} onChange={(e) => patch({ bio: e.target.value })} />
        </label>
        <SwitchRow label={t('Public profile')} on={acc.profile_visibility === 'public'} onChange={(v) => patch({ profile_visibility: v ? 'public' : 'private' })} cls="py-1" />
        <button className="btn !py-3">{t('Save')}</button>
      </form>
      </Row>
      <Row label="Email" value={email} />
      {byPassword && (
      <Row label={t('Change password')}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!passwordOk(pw)) return toast(t('The password needs at least 8 characters and a number'));
          void attempt(async () => {
            await setPassword(pw);
            setPw('');
          }, 'Password changed');
        }}
      >
        <label className="block">
          <span className={label}>{t('New password')}</span>
          <input className="inp !bg-bg !py-3" type="password" value={pw} autoComplete="new-password" onChange={(e) => setPw(e.target.value)} />
        </label>
        <button className="btn-sec !py-3" disabled={!pw}>
          {t('Change password')}
        </button>
      </form>
      </Row>
      )}
      {admin && <Row label={t('Admin panel')} onClick={() => nav('admin')} />}
    </Group>
  );
}

export default function Profile() {
  const t = useT();
  const unread = useUnread();
  useEffect(() => void refreshUnread(true), []);
  const me = useStore((s) => s.profile);
  const lang = useStore((s) => s.lang);
  const streak = useStore((s) => s.streak);
  const sets = useStore((s) => s.sets);
  const progress = useStore((s) => s.progress);
  const tests = useStore((s) => s.tests);
  const known = sets.flatMap((s) => s.cards).filter((c) => cardStatus(progress[c.id]) === 'know').length;
  const mineN = sets.filter((s) => !s.external && s.ownerId === me.id).length;

  const stat = (label: string, v: string | number) => (
    <div className="flex-1 rounded-2xl bg-s2 p-4 text-center">
      <div className="text-[26px] font-extrabold">{v}</div>
      <div className="text-[13px] text-mute">{label}</div>
    </div>
  );

  const matches = useStore((s) => s.matches);
  const [activity, setActivity] = useState(false);

  // shu haftaning (yakshanbadan) kunlari: o'qilgan kunlar alanga bilan
  const studied = new Set([...(streak.days ?? []), ...[...tests, ...matches].map((x) => dayKey(new Date(x.at)))]);
  const count = currentStreak(streak);
  if (count && streak.last) {
    const [y, m, d] = streak.last.split('-').map(Number);
    for (let k = 0; k < count; k++) studied.add(dayKey(new Date(y, m - 1, d - k)));
  }
  const week = Array.from({ length: 7 }, (_, k) => {
    const day = new Date();
    day.setDate(day.getDate() - day.getDay() + k);
    return day;
  });
  const history = [
    ...tests.map((x) => ({ id: x.id, at: x.at, set: x.setId, text: `Test · ${x.score}/${x.total}` })),
    ...matches.map((x) => ({ id: x.id, at: x.at, set: x.setId, text: `Match · ${(x.ms / 1000).toFixed(1)}s` })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 10);

  const big = 'flex w-full items-center gap-6 rounded-3xl border-2 border-line px-8 py-6 text-left text-[19px] font-semibold active:bg-s1';

  return (
    <section className="pb-32">
      <PageHeader title={t('Profile')} onBack={() => back()} />
      <div className="space-y-5 px-5">
        <div className="flex flex-col items-center gap-3">
          <Avatar name={me.guest ? t('Guest') : me.name} color={me.color} photo={me.photo} ring size={88} />
          <div className="max-w-full truncate text-[24px] font-bold">{me.guest ? t('Guest') : me.name}</div>
        </div>

        {me.guest && cloudEnabled && (
          <button className="btn" onClick={() => nav('auth')}>
            {t('Sign in')}
          </button>
        )}

        <button className={big} aria-label={t('Settings')} onClick={() => nav('settings')}>
          <Icon n="gear" s={32} cls="text-mute" />
          {t('Your settings')}
        </button>
        <button className={`${big} md:hidden`} onClick={() => nav('drafts')}>
          <Icon n="edit" s={32} cls="text-mute" />
          {t('Drafts')}
        </button>
        <div className="overflow-hidden rounded-3xl border-2 border-line">
          <button className="flex w-full items-center gap-6 px-8 py-6 text-left text-[19px] font-semibold active:bg-s1" aria-expanded={activity} onClick={() => setActivity((a) => !a)}>
            <Icon n="restart" s={32} cls="text-mute" />
            {t('Activity')}
          </button>
          {activity && (
            <ul className="space-y-2 px-6 pb-5 text-[16px]">
              {history.length === 0 && <li className="text-mute">{t('Nothing here yet')}</li>}
              {history.map((h) => (
                <li key={h.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{sets.find((x) => x.id === h.set)?.title ?? '—'}</span>
                  <span className="shrink-0 text-mute">
                    {h.text} · {new Date(h.at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* telefonda: kompyuterdagi yon menyudagi "Bildirishnomalar" */}
        <button className={`${big} md:hidden`} onClick={() => nav('notices')}>
          <Icon n="bell" s={32} cls="text-mute" />
          <span className="flex-1">{t('Notifications')}</span>
          {unread > 0 && <b className="grid h-7 min-w-7 place-items-center rounded-full bg-bad px-2 text-[14px]">{unread > 99 ? '99+' : unread}</b>}
        </button>

        <h2 className="pt-2 text-[24px] font-bold">{t('Achievements')}</h2>
        <div className="rounded-3xl border-2 border-line p-6 text-center">
          <b className="block text-[24px]">{count ? t('{n}-day streak', { n: count }) : t('Start a streak')}</b>
          <Icon n="flame" s={72} cls="mx-auto my-4 text-warn" />
          <p className="text-[17px]">{studied.has(dayKey()) ? t('Study tomorrow to keep your streak going!') : t('Study today to keep your streak going!')}</p>
          <div className="mt-5 grid grid-cols-7 gap-1 text-[14px]">
            {week.map((day) => (
              <span key={day.getDay()} className="font-bold text-mute">
                {day.toLocaleDateString(lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-US', { weekday: 'narrow' })}
              </span>
            ))}
            {week.map((day) => {
              const on = studied.has(dayKey(day));
              return (
                <span key={'d' + day.getDay()} className={`mx-auto grid h-9 w-9 place-items-center rounded-full font-bold ${on ? 'bg-warn text-bg' : 'bg-s2'} ${dayKey(day) === dayKey() ? 'ring-2 ring-white' : ''}`}>
                  {day.getDate()}
                </span>
              );
            })}
          </div>
        </div>

        <div className="flex gap-3">
          {stat(t('Terms known'), known)}
          {stat(t('Tests taken'), tests.length)}
          {stat(t('My sets'), mineN)}
        </div>
      </div>
    </section>
  );
}

const HELP = [
  ['Where are my words kept?', 'In your account, with a copy on this device, so they appear on your other devices.'],
  ['Does it work without internet?', 'Yes. Sets on this device can be studied offline and changes are sent when you are back online.'],
  ['How do I delete my account?', 'Use “Delete account” at the bottom of this page. You can cancel within 30 days.'],
] as const;
const LICENSES = ['Next.js — MIT', 'React — MIT', 'Supabase JS — MIT', 'Tailwind CSS — MIT', 'Outfit font — SIL Open Font License 1.1', 'Tesseract.js — Apache 2.0', 'Settings icon from Feather — MIT'];

export function Settings() {
  const t = useT();
  const [soundReport, setSoundReport] = useState('');
  const [leaving, setLeaving] = useState(false);
  const me = useStore((s) => s.profile);
  const lang = useStore((s) => s.lang);
  const prefs = useStore((s) => s.prefs);
  const queue = useStore(pendingSets);
  const syncError = useStore((s) => s.syncError);
  const lastSync = useStore((s) => s.lastSync);
  const [installEv, setInstallEv] = useState<any>((window as any).__bip ?? null);

  useEffect(() => {
    const h = () => setInstallEv((window as any).__bip ?? null);
    window.addEventListener('bip', h);
    return () => window.removeEventListener('bip', h);
  }, []);



  return (
    <section className="pb-32">
      <PageHeader title={t('Settings')} onBack={() => back('profile')} />
      <div className="space-y-5 px-5">
        <div className="flex items-center gap-4 rounded-3xl bg-s2 p-5">
          <Avatar name={me.guest ? t('Guest') : me.name} color={me.color} photo={me.photo} ring size={64} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[22px] font-bold">{me.guest && me.name === 'Guest' ? t('Guest') : me.name}</div>
            <div className="truncate text-[15px] text-mute">{me.guest ? t('Guest, data stays on this device') : me.email}</div>
          </div>
        </div>
        {!me.guest && cloudEnabled && <AccountSettings />}
        {me.guest && cloudEnabled && (
          <button className="btn" onClick={() => nav('auth')}>
            {t('Sign in')}
          </button>
        )}

        <Group title={t('Offline studying')}>
          <div className="px-5 py-2">
            <SwitchRow label={t('Save sets for offline studying')} on={prefs.offline} onChange={(v) => setPrefs({ offline: v })} />
            <p className="pb-2 text-[14px] text-mute">{t('Shared and group sets you study are saved on this device. Your own sets always work offline.')}</p>
          </div>
        </Group>

        <Group title={t('Preferences')}>
          {!me.guest && cloudEnabled && <PushRow />}
          <div className="space-y-3 px-5 py-4">
            <b className="block text-[18px] font-semibold">{t('Language')}</b>
            <div className="flex rounded-full bg-s1 p-1" role="radiogroup">
              {(['uz', 'en', 'ru'] as const).map((l) => (
                <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${lang === l ? 'bg-brand' : 'text-mute'}`}>
                  {l === 'uz' ? "O'zbekcha" : l === 'ru' ? 'Русский' : 'English'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3 px-5 py-4">
            <b className="block text-[18px] font-semibold">{t('Photo border color')}</b>
            <div className="flex gap-2" role="radiogroup" aria-label={t('Photo border color')}>
              {COLORS.map((c) => (
                <button key={c} role="radio" aria-checked={me.color === c} aria-label={c} onClick={() => setProfile({ color: c })} className={`h-9 flex-1 rounded-full border-2 ${me.color === c ? 'border-fg' : 'border-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="px-5 py-2">
            <SwitchRow
              label={t('Sound effects')}
              on={prefs.sound}
              onChange={(v) => {
                setPrefs({ sound: v });
                if (v) chime('win');
              }}
            />
          </div>
          <div className="px-5 py-2">
            <SwitchRow
              label={t('Haptic feedback')}
              on={prefs.haptic}
              onChange={(v) => {
                setPrefs({ haptic: v });
                if (v) buzz('bad');
              }}
            />
            {!canVibrate() && <p className="pb-2 text-[13px] text-mute">{t('Vibration works only on Android phones.')}</p>}
          </div>
          <div className="px-5 py-3">
            <button
              className="btn-sec !py-3 !text-[16px]"
              disabled={!prefs.sound && !prefs.haptic}
              onClick={() => {
                sfx('win');
                void diagnoseSound().then(setSoundReport);
              }}
            >
              {t('Test sound and vibration')}
            </button>
            {soundReport && <p className="mt-2 whitespace-pre-line text-[13px] text-mute">{soundReport}</p>}
          </div>
        </Group>

        <Group title={t('Appearance')}>
          <div className="space-y-3 px-5 py-4">
            <b className="block text-[18px] font-semibold">{t('Theme')}</b>
            <div className="flex rounded-full bg-s1 p-1" role="radiogroup" aria-label={t('Theme')}>
              {(
                [
                  ['system', 'System'],
                  ['light', 'Light'],
                  ['dark', 'Dark'],
                ] as const
              ).map(([k, label]) => (
                <button key={k} role="radio" aria-checked={prefs.theme === k} onClick={() => setPrefs({ theme: k })} className={`flex-1 whitespace-nowrap rounded-full px-2 py-2.5 text-[15px] font-semibold ${prefs.theme === k ? 'bg-brand' : 'text-mute'}`}>
                  {t(label)}
                </button>
              ))}
            </div>
          </div>
        </Group>

        <Group title={t('About')}>
          <Row label={t('Privacy policy')} onClick={() => nav('privacy')} />
          <Row label={t('Help')}>
            <div className="space-y-3 text-[15px] leading-relaxed text-mute">
              {HELP.map(([q, a]) => (
                <div key={q}>
                  <b className="block text-fg">{t(q)}</b>
                  {t(a)}
                </div>
              ))}
            </div>
          </Row>
          <Row label={t('Open source licenses')}>
            <ul className="space-y-1 text-[15px] text-mute">
              {LICENSES.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Row>
        </Group>

        <div className="space-y-3">
          {installEv && (
            <button
              className="btn-sec"
              onClick={async () => {
                installEv.prompt();
                await installEv.userChoice;
                (window as any).__bip = null;
                setInstallEv(null);
              }}
            >
              {t('Install app')}
            </button>
          )}
          {!me.guest && (
            <button
              className="btn-sec"
              disabled={leaving}
              onClick={async () => {
                if (!(await confirmDialog(t('Sign out of your account?'), t('Sign out'), true))) return;
                setLeaving(true);
                if (!(await signOut())) {
                  if (!(await confirmDialog(t('Some changes are not synced and will be lost. Sign out anyway?'), t('Sign out'), true))) return setLeaving(false);
                  await signOut(true);
                }
                setLeaving(false);
                toast(t('Signed out'));
                toHome();
              }}
            >
              {leaving ? t('Signing out…') : t('Sign out')}
            </button>
          )}
          {me.guest && <button
            className="btn-sec !text-bad"
            onClick={async () => {
              if (await confirmDialog(t('Erase all data on this device? Cloud data is not affected.'), t('Erase'), true)) {
                resetLocal();
                toast(t('Data erased'));
                toHome();
              }
            }}
          >
            {t('Erase local data')}
          </button>}
          {!me.guest && cloudEnabled && <DeleteAccount />}
        </div>
        {!me.guest && cloudEnabled && (
          <div className="rounded-3xl bg-s1 p-5">
            <div className="mb-3 flex justify-between text-[16px]">
              <span className="text-mute">{t('Pending changes')}</span>
              <b>{queue}</b>
            </div>
            <div className="mb-3 flex justify-between text-[16px]">
              <span className="text-mute">{t('Last sync')}</span>
              <b>{lastSync ? new Date(lastSync).toLocaleTimeString() : '—'}</b>
            </div>
            {syncError && (
              <p className="mb-3 text-[15px] text-bad" role="alert">
                {t('Sync failed')}: {t(syncError)}
              </p>
            )}
            <button className="btn-sec !py-3" onClick={() => { void sync(); toast(t('Syncing…')); }}>
              {syncError ? t('Retry sync') : t('Sync now')}
            </button>
          </div>
        )}
        {!me.guest && cloudEnabled && <FeedbackBox />}
        <p className="pb-4 text-center text-[13px] text-mute">VocaApp 1.0</p>
      </div>
    </section>
  );
}
