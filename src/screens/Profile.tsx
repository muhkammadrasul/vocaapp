import { useEffect, useState } from 'react';
import { COLORS, currentStreak, getState, resetLocal, setLang, setProfile, useStore } from '../lib/store';
import { back, nav, toHome } from '../lib/router';
import { useT } from '../lib/i18n';
import { cloudEnabled, flush, signIn, signInGoogle, signOut, signUp } from '../lib/cloud';
import { cardStatus } from '../lib/study';
import { Avatar, confirmDialog, Icon, PageHeader, promptDialog, toast } from '../components/ui';

function AuthForm() {
  const t = useT();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      if (mode === 'in') {
        await signIn(email.trim(), pw);
        toast(t('Signed in'));
        toHome();
      } else {
        const r = await signUp(email.trim(), pw, name.trim() || email.split('@')[0]);
        if (r.needsConfirm) setMsg(t('Check your email to confirm your account, then sign in.'));
        else {
          toast(t('Account created'));
          toHome();
        }
      }
    } catch (err: any) {
      setMsg(String(err?.message ?? err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-3xl bg-s2 p-5">
      <div className="flex rounded-full bg-s1 p-1" role="tablist">
        {(['in', 'up'] as const).map((m) => (
          <button type="button" key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${mode === m ? 'bg-brand' : 'text-mute'}`}>
            {m === 'in' ? t('Sign in') : t('Sign up')}
          </button>
        ))}
      </div>
      {mode === 'up' && <input className="inp" placeholder={t('Display name')} aria-label={t('Display name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
      <input className="inp" type="email" required placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <input className="inp" type="password" required minLength={6} placeholder={t('Password')} aria-label={t('Password')} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
      {msg && (
        <p role="alert" className="text-[15px] text-[#ffb3b3]">
          {msg}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {busy ? '…' : mode === 'in' ? t('Sign in') : t('Create account')}
      </button>
      <button
        type="button"
        className="btn-sec"
        onClick={() => signInGoogle().catch((e) => setMsg(String(e?.message ?? e)))}
      >
        {t('Continue with Google')}
      </button>
    </form>
  );
}

export default function Profile({ showAuth }: { showAuth?: boolean }) {
  const t = useT();
  const me = useStore((s) => s.profile);
  const lang = useStore((s) => s.lang);
  const streak = useStore((s) => s.streak);
  const sets = useStore((s) => s.sets);
  const progress = useStore((s) => s.progress);
  const tests = useStore((s) => s.tests);
  const queue = useStore((s) => s.queue.length);
  const lastSync = useStore((s) => s.lastSync);
  const [auth, setAuth] = useState(!!showAuth);
  const [installEv, setInstallEv] = useState<any>((window as any).__bip ?? null);

  useEffect(() => {
    const h = () => setInstallEv((window as any).__bip ?? null);
    window.addEventListener('bip', h);
    return () => window.removeEventListener('bip', h);
  }, []);

  const known = sets.flatMap((s) => s.cards).filter((c) => cardStatus(progress[c.id]) === 'know').length;
  const mineN = sets.filter((s) => !s.external && s.ownerId === me.id).length;

  const exportData = () => {
    const s = getState();
    const json = JSON.stringify({ exportedAt: new Date().toISOString(), sets: s.sets, progress: s.progress, tests: s.tests, matches: s.matches }, null, 2);
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'studycards-backup.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      /* fall back to clipboard */
    }
    navigator.clipboard?.writeText(json).then(
      () => toast(t('Backup copied to clipboard')),
      () => toast(t('Backup downloaded'))
    );
  };

  const stat = (label: string, v: string | number) => (
    <div className="flex-1 rounded-2xl bg-s2 p-4 text-center">
      <div className="text-[26px] font-extrabold">{v}</div>
      <div className="text-[13px] text-mute">{label}</div>
    </div>
  );

  return (
    <section className="pb-32">
      <PageHeader title={t('Profile')} onBack={() => back()} />
      <div className="space-y-5 px-5">
        <div className="flex items-center gap-4 rounded-3xl bg-s2 p-5">
          <Avatar name={me.name} color={me.color} size={64} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[22px] font-bold">{me.name}</div>
            <div className="truncate text-[15px] text-mute">{me.guest ? t('Guest, data stays on this device') : me.email}</div>
          </div>
          <button
            className="ib bg-s3"
            aria-label={t('Edit name')}
            onClick={async () => {
              const n = await promptDialog(t('Display name'), '', me.name);
              if (n) setProfile({ name: n });
            }}
          >
            <Icon n="edit" s={20} />
          </button>
        </div>

        <div className="flex gap-2" role="radiogroup" aria-label={t('Avatar color')}>
          {COLORS.map((c) => (
            <button key={c} role="radio" aria-checked={me.color === c} aria-label={c} onClick={() => setProfile({ color: c })} className={`h-9 flex-1 rounded-full border-2 ${me.color === c ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />
          ))}
        </div>

        <div className="flex gap-3">
          {stat(t('Day streak'), currentStreak(streak))}
          {stat(t('Terms known'), known)}
          {stat(t('Tests taken'), tests.length)}
          {stat(t('My sets'), mineN)}
        </div>

        {me.guest &&
          (cloudEnabled ? (
            auth ? (
              <AuthForm />
            ) : (
              <button className="btn" onClick={() => setAuth(true)}>
                {t('Sign in to sync across devices')}
              </button>
            )
          ) : (
            <div className="rounded-3xl bg-s1 p-5 text-[16px] leading-relaxed text-mute">
              <b className="mb-1 block text-[18px] text-white">{t('Cloud sync is off')}</b>
              {t('Accounts and sync need a Supabase project. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env and rebuild. Until then everything is saved in this browser.')}
            </div>
          ))}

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
            <button className="btn-sec !py-3" onClick={() => { void flush(); toast(t('Syncing…')); }}>
              {t('Sync now')}
            </button>
          </div>
        )}

        <div className="rounded-3xl bg-s1 p-5">
          <div className="mb-3 text-[16px] text-mute">{t('Language')}</div>
          <div className="flex rounded-full bg-bg p-1" role="radiogroup">
            {(['uz', 'en'] as const).map((l) => (
              <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${lang === l ? 'bg-brand' : 'text-mute'}`}>
                {l === 'uz' ? "O'zbekcha" : 'English'}
              </button>
            ))}
          </div>
        </div>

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
          <button className="btn-sec" onClick={exportData}>
            {t('Export backup')}
          </button>
          {!me.guest && (
            <button
              className="btn-sec"
              onClick={async () => {
                await signOut();
                toast(t('Signed out'));
                toHome();
              }}
            >
              {t('Sign out')}
            </button>
          )}
          <button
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
          </button>
        </div>
        <p className="pb-4 text-center text-[13px] text-mute">StudyCards 1.0</p>
      </div>
    </section>
  );
}
