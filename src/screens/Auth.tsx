import { useEffect, useState, type FormEvent } from 'react';
import { abandonSignIn, authMessage, cloudEnabled, mfaSignIn, needsCode, googleEnabled, hasSession, passwordOk, sendReset, setPassword, signIn, signInGoogle, signUp, verifyResetCode } from '../lib/cloud';
import { back, nav, toHome } from '../lib/router';
import { useT } from '../lib/i18n';
import { setLang, useStore } from '../lib/store';
import { Icon, PageHeader, SwitchRow, toast } from '../components/ui';

type Mode = 'welcome' | 'in' | 'up' | 'forgot' | 'reset';

export default function Auth({ start }: { start: 'signin' | 'reset' }) {
  const t = useT();
  const me = useStore((s) => s.profile);
  const lang = useStore((s) => s.lang);
  const [mode, setMode] = useState<Mode>(start === 'reset' ? 'reset' : 'welcome');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [teacher, setTeacher] = useState(false);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const [google, setGoogle] = useState(false);
  const [askCode, setAskCode] = useState(false);
  /** qurilmada hisob bor, lekin kirish muddati tugagan: ma'lumotni o'chirmasdan qayta kirish */
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (cloudEnabled && !me.guest) void hasSession().then((ok) => setExpired(!ok));
    else setExpired(false);
  }, [me.guest]);
  const signedOut = me.guest || expired;
  // hisobga kirilgan bo'lsa (masalan, Google'dan qaytganda) bu sahifada qoldirmaymiz
  useEffect(() => {
    if (!cloudEnabled || me.guest || start === 'reset') return;
    let live = true;
    void Promise.all([hasSession(), needsCode()]).then(([ok, code]) => {
      if (live && ok && !code) nav('home', undefined, undefined, true);
    });
    return () => {
      live = false;
    };
  }, [me.guest]);
  const [otp, setOtp] = useState('');
  // Google yoki tasdiqlash havolasidan qaytganda ham kod so'raladi
  useEffect(() => {
    void needsCode().then(setAskCode);
  }, []);
  useEffect(() => {
    void googleEnabled().then(setGoogle);
    // Google'dan xato bilan qaytilgan bo'lsa
    if (/[?#&]error=/.test(location.search + location.hash)) setMsg(t('Something went wrong. Try again.'));
  }, []);

  // tiklash havolasidan kelgan bo'lsa, vaqtinchalik sessiya bor
  useEffect(() => {
    if (mode === 'reset') void hasSession().then(setSignedIn);
  }, [mode]);

  const go = (m: Mode) => {
    setMode(m);
    setMsg('');
    setSent(false);
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(t(authMessage(e)));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    if (mode === 'in')
      return run(async () => {
        if ((await signIn(mail, pw)).needsCode) return setAskCode(true);
        setExpired(false);
        toast(t('Signed in'));
        toHome();
      });
    if (mode === 'up') {
      if (!/^[a-z0-9_]{3,30}$/.test(username)) return setMsg(t('Username: 3–30 small latin letters, numbers or _'));
      if (!passwordOk(pw)) return setMsg(t('The password needs at least 8 characters and a number'));
      return run(async () => {
        const r = await signUp({ email: mail, password: pw, username, fullName: fullName.trim(), teacher });
        if (r.needsConfirm) setSent(true);
        else {
          toast(t('Account created'));
          toHome();
        }
      });
    }
    if (mode === 'forgot')
      return run(async () => {
        await sendReset(mail);
        setSent(true);
      });
    if (!passwordOk(pw)) return setMsg(t('The password needs at least 8 characters and a number'));
    return run(async () => {
      if (!signedIn) await verifyResetCode(mail, code);
      await setPassword(pw);
      toast(t('Password changed'));
      toHome();
    });
  };

  // hisobsiz odam ko'radigan birinchi sahifa
  if (cloudEnabled && mode === 'welcome' && signedOut && !askCode)
    return (
      <section className="flex min-h-[100dvh] flex-col px-4 pb-32">
        <div className="flex items-center justify-between py-3">
          <button className="ib" aria-label="Back" onClick={() => back()}>
            <Icon n="back" />
          </button>
          <div className="flex rounded-full bg-s1 p-1" role="radiogroup" aria-label={t('Language')}>
            {(['uz', 'en'] as const).map((l) => (
              <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`rounded-full px-4 py-2 text-[15px] font-semibold ${lang === l ? 'bg-brand' : 'text-mute'}`}>
                {l === 'uz' ? "O'zbekcha" : 'English'}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center text-center">
          <img src="/icon-512.png" alt="VocaApp" className="mx-auto h-44 w-44" />
          <h1 className="mt-8 text-[30px] font-bold leading-tight">
            {t('The best way to learn words.')}
            <br />
            {t('Sign up for free.')}
          </h1>
          <p className="mt-5 text-[15px] text-mute">
            {t('By signing up, you accept the')}{' '}
            <button className="font-bold text-white" onClick={() => nav('privacy')}>
              {t('Privacy policy')}
            </button>
          </p>
          <div className="mt-6 space-y-3">
            {google && (
              <button className="btn" disabled={busy} onClick={() => void run(signInGoogle)}>
                {t('Continue with Google')}
              </button>
            )}
            <button className="w-full rounded-full bg-[#eef0ff] px-5 py-4 text-[18px] font-semibold text-brand active:brightness-95" onClick={() => go('up')}>
              {t('Sign up with email')}
            </button>
          </div>
          {msg && (
            <p role="alert" className="mt-3 text-[15px] text-[#ffb3b3]">
              {msg}
            </p>
          )}
          <p className="mt-7 text-[17px]">
            {t('Have an account?')}{' '}
            <button className="font-bold text-brand2" onClick={() => go('in')}>
              {t('Log in')}
            </button>
          </p>
          <p className="mt-4">
            <button className="text-[15px] text-mute" onClick={() => nav('home')}>
              {t('Continue without an account')}
            </button>
          </p>
        </div>
      </section>
    );

  const title = { welcome: t('Sign in'), in: t('Sign in'), up: t('Sign up'), forgot: t('Reset password'), reset: t('New password') }[mode];
  const link = 'font-semibold text-brand2';

  return (
    <section className="pb-32">
      <PageHeader title={title} onBack={() => (mode === 'reset' || mode === 'welcome' ? back() : mode === 'forgot' ? go('in') : go('welcome'))} />
      <div className="px-5">
        {!cloudEnabled ? (
          <div className="rounded-3xl bg-s1 p-5 text-[16px] leading-relaxed text-mute">
            <b className="mb-1 block text-[18px] text-white">{t('Cloud sync is off')}</b>
            {t('Accounts and sync need a Supabase project. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env and rebuild. Until then everything is saved in this browser.')}
          </div>
        ) : askCode ? (
          <form
            className="space-y-3 rounded-3xl bg-s2 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await mfaSignIn(otp);
                setAskCode(false);
                setOtp('');
                if (mode !== 'reset') {
                  toast(t('Signed in'));
                  toHome();
                }
              });
            }}
          >
            <p className="text-[18px]">{t('Enter the 6-digit code from your authenticator app.')}</p>
            <input className="inp" autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-label={t('Code')} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
            {msg && (
              <p role="alert" className="text-[15px] text-[#ffb3b3]">
                {msg}
              </p>
            )}
            <button className="btn" disabled={busy || otp.length !== 6}>
              {busy ? '…' : t('Confirm')}
            </button>
            <button
              type="button"
              className="btn-sec"
              onClick={() =>
                void run(async () => {
                  await abandonSignIn();
                  setAskCode(false);
                })
              }
            >
              {t('Cancel')}
            </button>
          </form>
        ) : !signedOut && mode !== 'reset' && mode !== 'forgot' ? (
          // tasdiqlash havolasidan kelganda ham shu holat: shakl o'rniga natija
          <div className="space-y-3 rounded-3xl bg-s2 p-5" role="status">
            <p className="break-words text-[18px] leading-snug">{t('You are signed in as {email}', { email: me.email })}</p>
            <button className="btn" onClick={() => nav('home')}>
              {t('Go to home')}
            </button>
            <button className="btn-sec" onClick={() => nav('profile')}>
              {t('Open profile')}
            </button>
          </div>
        ) : sent && mode !== 'reset' ? (
          <div className="space-y-3 rounded-3xl bg-s2 p-5" role="status">
            <p className="text-[18px] leading-snug">
              {mode === 'up' ? t('We sent a confirmation link to {email}. Open it, then sign in.', { email }) : t('If this email is registered, a reset letter is on its way to {email}.', { email })}
            </p>
            {mode === 'forgot' && (
              <button className="btn" onClick={() => go('reset')}>
                {t('I have a code')}
              </button>
            )}
            <button className="btn-sec" onClick={() => go('in')}>
              {t('Back to sign in')}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate={false} className="space-y-3 rounded-3xl bg-s2 p-5">
            {(mode === 'in' || mode === 'up') && (
              <div className="flex rounded-full bg-s1 p-1" role="tablist">
                {(['in', 'up'] as const).map((m) => (
                  <button type="button" key={m} role="tab" aria-selected={mode === m} onClick={() => go(m)} className={`flex-1 rounded-full py-2.5 text-[16px] font-semibold ${mode === m ? 'bg-brand' : 'text-mute'}`}>
                    {m === 'in' ? t('Sign in') : t('Sign up')}
                  </button>
                ))}
              </div>
            )}
            {mode === 'up' && (
              <>
                <input className="inp" required placeholder={t('Full name')} aria-label={t('Full name')} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" maxLength={120} />
                <input className="inp" required placeholder={t('Username')} aria-label={t('Username')} value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} name="nickname" autoComplete="nickname" autoCapitalize="off" maxLength={30} />
              </>
            )}
            {!(mode === 'reset' && signedIn) && (
              <input className="inp" type="email" required placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            )}
            {mode === 'reset' && !signedIn && (
              <input className="inp" required inputMode="numeric" placeholder={t('Code from the letter')} aria-label={t('Code from the letter')} value={code} onChange={(e) => setCode(e.target.value)} />
            )}
            {mode !== 'forgot' && (
              <input className="inp" type="password" required placeholder={mode === 'reset' ? t('New password') : t('Password')} aria-label={mode === 'reset' ? t('New password') : t('Password')} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
            )}
            {(mode === 'up' || mode === 'reset') && <p className="text-[14px] text-mute">{t('At least 8 characters and one number.')}</p>}
            {mode === 'up' && (
              <>
                <SwitchRow label={t('I am a teacher')} on={teacher} onChange={setTeacher} cls="py-1" />
                {teacher && <p className="text-[14px] text-mute">{t('Teacher tools open after an administrator approves you.')}</p>}
              </>
            )}
            {msg && (
              <p role="alert" className="text-[15px] text-[#ffb3b3]">
                {msg}
              </p>
            )}
            <button className="btn" disabled={busy}>
              {busy ? '…' : mode === 'in' ? t('Sign in') : mode === 'up' ? t('Create account') : mode === 'forgot' ? t('Send letter') : t('Save')}
            </button>
            {google && (mode === 'in' || mode === 'up') && (
              <button type="button" className="btn-sec !bg-s1" disabled={busy} onClick={() => run(signInGoogle)}>
                {t('Continue with Google')}
              </button>
            )}
            {mode === 'in' && (
              <p className="pt-1 text-center">
                <button type="button" className={link} onClick={() => go('forgot')}>
                  {t('Forgot password?')}
                </button>
              </p>
            )}
          </form>
        )}
        <p className="pt-4 text-center">
          <button type="button" className="text-[14px] text-mute underline" onClick={() => nav('privacy')}>
            {t('Privacy')}
          </button>
        </p>
        {me.guest && (
          <p className="pt-5 text-center">
            <button type="button" className="text-[15px] text-mute" onClick={() => nav('home')}>
              {t('Continue without an account')}
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
