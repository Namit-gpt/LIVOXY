import React, {useState} from 'react';
import {motion} from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Laptop,
  Lock,
  Mail,
  Moon,
  Shield,
  Smartphone,
  Sun,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {getAppRuntime, supportsGooglePopupSignIn} from '../lib/firebase';
import {THEME_ATMOSPHERES, THEME_PRESET_LIST} from '../data/themeAtmospheres';
import {LivingThemeShader} from '../components/LivingThemeShader';

type AuthMode = 'signin' | 'signup' | 'reset';

export const AuthView: React.FC = () => {
  const {
    preferences,
    effectiveThemeMode,
    updatePreferences,
    authLoading,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    signInWithGoogle,
    sendPasswordReset,
    continueOfflineGuest,
    closeLoginScreen,
  } = useLivoxy();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsConsoleEnable, setNeedsConsoleEnable] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const runtime = getAppRuntime();
  const canUseGooglePopup = supportsGooglePopupSignIn();
  const atmosphere = THEME_ATMOSPHERES[preferences.preset];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsConsoleEnable(false);
    setResetSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      const res = await sendPasswordReset(trimmedEmail);
      if (res.ok) {
        setResetSent(true);
      } else {
        setErrorMsg(res.error || 'Could not send reset link.');
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      const res = await signUpWithEmailPassword(displayName.trim(), trimmedEmail, password);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not create your account.');
        setNeedsConsoleEnable(Boolean(res.needsConsoleEnable));
      }
      return;
    }

    const res = await signInWithEmailPassword(trimmedEmail, password);
    if (!res.ok) {
      setErrorMsg(res.error || 'Sign-in failed. Please check your credentials.');
      setNeedsConsoleEnable(Boolean(res.needsConsoleEnable));
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setNeedsConsoleEnable(false);
    await signInWithGoogle();
  };

  const hasEnteredBefore = (() => {
    try {
      return localStorage.getItem('livoxy_v2_workspace_entered') === 'true';
    } catch {
      return false;
    }
  })();

  return (
    <div className="relative flex min-h-screen w-full overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Atmospheric Split Layout */}
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
        {/* Left Atmospheric Showcase Panel */}
        <section
          className="relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:col-span-6 lg:flex xl:col-span-7 xl:p-14"
          style={{backgroundImage: atmosphere.fallbackGradient}}
        >
          {!preferences.minimalAppearance && (
            <img
              src={atmosphere.heroImage}
              alt={atmosphere.heroAlt}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
            />
          )}
          <LivingThemeShader
            preset={preferences.preset}
            backdropMood={preferences.backdropMood}
            themeMode={effectiveThemeMode}
            minimal={preferences.minimalAppearance}
            intensity={0.72}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'var(--hero-scrim, linear-gradient(135deg, rgba(6, 10, 22, 0.88) 0%, rgba(6, 10, 22, 0.56) 55%, rgba(6, 10, 22, 0.82) 100%))',
            }}
          />

          {/* Top Brand Row */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent)] font-display text-base font-bold text-[var(--accent-fg)] shadow-md">
                L
              </span>
              <div>
                <p className="font-display text-lg font-bold tracking-tight text-white">LIVOXY</p>
                <p className="text-xs text-white/70">Personal Life &amp; Focus Operating System</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 p-1 backdrop-blur-md">
              {THEME_PRESET_LIST.map((preset) => {
                const active = preferences.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updatePreferences({preset: preset.id})}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      active ? 'bg-white text-slate-950' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{backgroundColor: preset.swatchHex}}
                    />
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Value Architecture */}
          <div className="relative z-10 my-auto max-w-xl py-10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">
              One workspace · Web, Windows &amp; Android
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.1] tracking-tight text-white xl:text-5xl [text-wrap:balance]">
              Calm clarity for your tasks, habits, and four pillars of growth.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/78">
              Sign in with Email &amp; Password to keep your tasks, streak shields, study logs, and
              4-domain progression synced across your Windows desktop app, Android APK, and web
              browser — or run completely offline on this device.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
              <div>
                <div className="flex items-center gap-1.5 text-white">
                  <Compass className="h-4 w-4 text-sky-300" />
                  <span className="text-sm font-semibold">4-Domain Radar</span>
                </div>
                <p className="mt-1 text-xs text-white/65">
                  Execution, Discipline, Intellect, and Vitality in real balance.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-white">
                  <Shield className="h-4 w-4 text-emerald-300" />
                  <span className="text-sm font-semibold">Streak Savers</span>
                </div>
                <p className="mt-1 text-xs text-white/65">
                  Earn coins for digital shields, 2× XP boosters, and studio unlocks.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-white">
                  <Flame className="h-4 w-4 text-amber-300" />
                  <span className="text-sm font-semibold">On-Device First</span>
                </div>
                <p className="mt-1 text-xs text-white/65">
                  Instant Local AI works offline; cloud sync picks up automatically.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Platform Sync Footnote */}
          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-white/65">
            <span>{atmosphere.tagline}</span>
            <span className="font-mono-tabular">Web · Windows .exe · Android .apk</span>
          </div>
        </section>

        {/* Right Crisp Authentication Card Panel */}
        <section className="relative flex flex-col justify-between px-5 py-6 sm:px-10 lg:col-span-6 lg:px-12 xl:col-span-5 xl:px-16">
          {/* Top Mobile Brand + Mode Controls */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:invisible">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] font-display text-sm font-bold text-[var(--accent-fg)]">
                L
              </span>
              <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
                LIVOXY
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updatePreferences({
                    themeMode: preferences.themeMode === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label="Toggle Light or Dark mode"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                {preferences.themeMode === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
                <span>{preferences.themeMode === 'dark' ? 'Light' : 'Dark'}</span>
              </button>

              {hasEnteredBefore && (
                <button
                  type="button"
                  onClick={closeLoginScreen}
                  aria-label="Return to workspace"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Center Form Block */}
          <motion.div
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.24, ease: [0.16, 1, 0.3, 1]}}
            className="mx-auto my-auto w-full max-w-md py-8"
          >
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl [text-wrap:balance]">
                {mode === 'signin'
                  ? 'Sign in to LIVOXY'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                {mode === 'signin'
                  ? 'Sync your daily tasks, habits, and streak shields across all your devices.'
                  : mode === 'signup'
                    ? 'Works seamlessly on Windows Desktop, Android APK, and Web.'
                    : 'Enter your email and we will send a secure reset link.'}
              </p>
            </div>

            {/* Mode Switcher Tabs */}
            {mode !== 'reset' && (
              <div className="mb-5 grid grid-cols-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg(null);
                    setResetSent(false);
                  }}
                  className={`min-h-10 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'signin'
                      ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                    setResetSent(false);
                  }}
                  className={`min-h-10 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'signup'
                      ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Runtime clarity note on Windows EXE / Android APK */}
            {runtime !== 'web' && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                {runtime === 'android' ? (
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                ) : (
                  <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                )}
                <span>
                  Using LIVOXY on{' '}
                  <strong className="text-[var(--text-primary)]">
                    {runtime === 'android' ? 'Android' : 'Windows Desktop'}
                  </strong>
                  . Sign in with Email &amp; Password for native sync, or continue offline anytime.
                </span>
              </div>
            )}

            {/* Inline Error or Reset Confirmation Banner */}
            {errorMsg && (
              <div className="mb-4 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-3.5 text-xs text-[var(--text-primary)]">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                  <div className="space-y-1">
                    <p className="font-medium leading-relaxed">{errorMsg}</p>
                    {needsConsoleEnable && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Tip: In Firebase Console → Authentication → Sign-in method → enable{' '}
                        <strong>Email/Password</strong>, then retry. You can also continue offline
                        below right away.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {resetSent && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/10 p-3.5 text-xs text-[var(--text-primary)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                <span>
                  Password reset link sent to <strong>{email.trim()}</strong>. Check your inbox and
                  return here to sign in.
                </span>
              </div>
            )}

            {/* Email / Password Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Display Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="How should LIVOXY greet you?"
                      className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setErrorMsg(null);
                          setResetSent(false);
                        }}
                        className="text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                      className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-10 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                <span>
                  {authLoading
                    ? 'Please wait...'
                    : mode === 'signin'
                      ? 'Sign In'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                </span>
                {!authLoading && <ArrowRight className="h-4 w-4" />}
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg(null);
                    setResetSent(false);
                  }}
                  className="w-full py-1.5 text-center text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
                >
                  Back to Sign In
                </button>
              )}
            </form>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[var(--border-hairline)]" />
              <span className="text-[11px] font-medium text-[var(--text-muted)]">or</span>
              <span className="h-px flex-1 bg-[var(--border-hairline)]" />
            </div>

            {/* Secondary Auth Actions */}
            <div className="space-y-2.5">
              {canUseGooglePopup && (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleSignIn()}
                  className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:opacity-50"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              )}

              <button
                type="button"
                onClick={continueOfflineGuest}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <WifiOff className="h-4 w-4" />
                <span>Continue Offline (On-Device)</span>
              </button>
            </div>
          </motion.div>

          {/* Bottom Legal / Privacy Footnote */}
          <p className="text-center text-[11px] text-[var(--text-muted)]">
            Your workspace stays private on-device even offline. Sign in anytime to enable cloud sync.
          </p>
        </section>
      </div>
    </div>
  );
};
