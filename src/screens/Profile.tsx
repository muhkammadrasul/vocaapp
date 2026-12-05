import { useEffect, useRef, useState, type ReactNode } from 'react';
import { COLORS, currentStreak, dayKey, getState, resetLocal, setLang, setPrefs, setProfile, useStore } from '../lib/store';
import { back, nav, toHome } from '../lib/router';
import { useT } from '../lib/i18n';
import { Account, authMessage, avatarUrl, cancelDeletion, cloudEnabled, hasSession, signedInWithPassword, mfaDisable, mfaEnroll, mfaFactor, mfaVerify, requestDeletion, usesPassword, loadAccount, passwordOk, pendingSets, saveAccount, setPassword, signOut, sync, uploadAvatar } from '../lib/cloud';
import { fileToDataUrl } from '../lib/study';
import { adminState } from '../lib/admin';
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

/** Autentifikator ilovasi orqali 2 bosqichli tekshiruv */
function TwoFactor() {
  const t = useT();
  const [factor, setFactor] = useState<string | null | undefined>(undefined);
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    mfaFactor().then(setFactor, () => setFactor(undefined));
  }, []);
  if (factor === undefined) return null;

  const attempt = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      toast(t(authMessage(e)));
    }
  };

  return (
    <div className="space-y-3">
      {factor ? (
        <>
          <p className="text-[15px] text-okl">{t('On. A code is asked at every sign-in.')}</p>
          <button
            className="btn-sec !py-3"
            onClick={async () => {
              if (!(await confirmDialog(t('Turn off two-step verification? Your account will be protected by the password only.'), t('Turn off'), true))) return;
              await attempt(async () => {
                await mfaDisable(factor);
                setFactor(null);
              });
            }}
          >
            {t('Turn off')}
          </button>
        </>
      ) : setup ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void attempt(async () => {
              await mfaVerify(setup.id, code);
              setFactor(setup.id);
              setSetup(null);
              setCode('');
              toast(t('Saved'));
            });
          }}
        >
          <p className="text-[15px] text-mute">{t('Scan this with Google Authenticator or a similar app, then enter the code.')}</p>
          <img src={setup.qr} alt="QR" className="mx-auto h-48 w-48 rounded-2xl bg-white p-2" />
          <p className="break-all text-center text-[14px] text-mute">{setup.secret}</p>
          <p className="text-[14px] text-warn">{t('Keep this key somewhere safe: without the app or the key you cannot sign in.')}</p>
          <input className="inp !bg-bg !py-3" required inputMode="numeric" maxLength={6} placeholder="000000" aria-label={t('Code')} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <button className="btn !py-3" disabled={code.length !== 6}>
            {t('Confirm')}
          </button>
          <button type="button" className="btn-sec !py-3" onClick={() => setSetup(null)}>
            {t('Cancel')}
          </button>
        </form>
      ) : (
        <>
          <p className="text-[15px] text-mute">{t('Off. Add a code from your phone as a second check.')}</p>
          <button className="btn-sec !py-3" onClick={() => void attempt(async () => setSetup(await mfaEnroll()))}>
            {t('Turn on')}
          </button>
        </>
      )}
    </div>
  );
}

/** Hisobni o'chirish: ogohlantirish, tasdiqlash, 30 kunlik muddat */
function DeleteAccount() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [withPassword, setWithPassword] = useState(true);
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [hasCode, setHasCode] = useState(false);
  const [deletePublic, setDeletePublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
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
          void mfaFactor().then((f) => setHasCode(!!f));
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
          await requestDeletion(pw, deletePublic, code);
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
      {hasCode && <input className="inp !bg-bg !py-3" required inputMode="numeric" maxLength={6} placeholder={t('Code')} aria-label={t('Code')} value={code} onChange={(e) => setCode(e.target.value)} />}
      <button className="btn !bg-bad !py-3" disabled={busy}>
        {t('Delete account')}
      </button>
      <button type="button" className="btn-sec !py-3" onClick={() => setOpen(false)}>
        {t('Cancel')}
      </button>
    </form>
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
  const file = useRef<HTMLInputElement>(null);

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
  const photo = avatarUrl(acc.avatar_path);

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
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await attempt(async () => patch({ avatar_path: await uploadAvatar(await fileToDataUrl(f, 256)) }), 'Saved');
          e.target.value = '';
        }} />
        <div className="flex items-center gap-3">
          {photo && <img src={photo + '?' + acc.avatar_path} alt="" className="h-14 w-14 rounded-full object-cover" />}
          <button type="button" className="btn-sm-sec" onClick={() => file.current?.click()}>
            {t('Change photo')}
          </button>
        </div>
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
      <Row label={t('Two-step verification')}>
        <TwoFactor />
      </Row>
      {admin && <Row label={t('Admin panel')} onClick={() => nav('admin')} />}
    </Group>
  );
}

export default function Profile() {
  const t = useT();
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

        <button className={big} aria-label={t('Settings')} onClick={() => nav('settings')}>
          <Icon n="gear" s={32} cls="text-mute" />
          {t('Your settings')}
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

        <h2 className="pt-2 text-[24px] font-bold">{t('Achievements')}</h2>
        <div className="rounded-3xl border-2 border-line p-6 text-center">
          <b className="block text-[24px]">{count ? t('{n}-day streak', { n: count }) : t('Start a streak')}</b>
          <Icon n="flame" s={72} cls="mx-auto my-4 text-warn" />
          <p className="text-[17px]">{studied.has(dayKey()) ? t('Study tomorrow to keep your streak going!') : t('Study today to keep your streak going!')}</p>
          <div className="mt-5 grid grid-cols-7 gap-1 text-[14px]">
            {week.map((day) => (
              <span key={day.getDay()} className="font-bold text-mute">
                {day.toLocaleDateString(lang === 'uz' ? 'uz-UZ' : 'en-US', { weekday: 'narrow' })}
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

        <Group title={t('Preferences')}>
          <div className="space-y-3 px-5 py-4">
            <b className="block text-[18px] font-semibold">{t('Language')}</b>
            <div className="flex rounded-full bg-s1 p-1" role="radiogroup">
              {(['uz', 'en'] as const).map((l) => (
                <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${lang === l ? 'bg-brand' : 'text-mute'}`}>
                  {l === 'uz' ? "O'zbekcha" : 'English'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3 px-5 py-4">
            <b className="block text-[18px] font-semibold">{t('Photo border color')}</b>
            <div className="flex gap-2" role="radiogroup" aria-label={t('Photo border color')}>
              {COLORS.map((c) => (
                <button key={c} role="radio" aria-checked={me.color === c} aria-label={c} onClick={() => setProfile({ color: c })} className={`h-9 flex-1 rounded-full border-2 ${me.color === c ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="px-5 py-2">
            <SwitchRow label={t('Sound effects')} on={prefs.sound} onChange={(v) => setPrefs({ sound: v })} />
          </div>
          <div className="px-5 py-2">
            <SwitchRow label={t('Haptic feedback')} on={prefs.haptic} onChange={(v) => setPrefs({ haptic: v })} />
          </div>
        </Group>

        <Group title={t('About')}>
          <Row label={t('Privacy policy')} onClick={() => nav('privacy')} />
          <Row label={t('Help')}>
            <div className="space-y-3 text-[15px] leading-relaxed text-mute">
              {HELP.map(([q, a]) => (
                <div key={q}>
                  <b className="block text-white">{t(q)}</b>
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
              onClick={async () => {
                if (!(await confirmDialog(t('Sign out of your account?'), t('Sign out'), true))) return;
                if (!(await signOut())) {
                  if (!(await confirmDialog(t('Some changes are not synced and will be lost. Sign out anyway?'), t('Sign out'), true))) return;
                  await signOut(true);
                }
                toast(t('Signed out'));
                toHome();
              }}
            >
              {t('Sign out')}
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
        <p className="pb-4 text-center text-[13px] text-mute">VocaApp 1.0</p>
      </div>
    </section>
  );
}
