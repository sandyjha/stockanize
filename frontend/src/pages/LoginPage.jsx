import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Loader2, LogIn, Mail, Lock, ArrowRight, RefreshCcw, ArrowLeft, Info, ShieldCheck, Warehouse } from 'lucide-react';
import client, { apiErrorMessage } from '@/lib/api';
import { useAuth, dashboardPathForRole, hasStoredSession } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { StockanizeBrand } from '@/components/StockanizeLogo';

const ROLE_CONFIG = {
  SUPER_ADMIN: {
    endpoint: '/auth/super-admin/login',
    title: 'Master Admin',
    badgeLabel: 'Master Admin Portal',
    brandSubtitle: 'Master Admin',
    heading: 'Master Admin Sign In',
    calloutTitle: 'Signing in to Master Admin Control',
    calloutDesc: 'Oversee warehouses, subscriptions, platform billing & audit logs.',
    ctaLabel: 'Continue to Admin Verification',
    emailPlaceholder: 'admin@stockanize.com',
    dashboardPath: '/admin',
    loginPath: '/admin/login',
    otherRoleName: 'Warehouse Login',
    otherRolePath: '/warehouse/login',
  },
  WAREHOUSE_ADMIN: {
    endpoint: '/auth/warehouse/login',
    title: 'Warehouse Admin',
    badgeLabel: 'Warehouse Portal',
    brandSubtitle: 'Warehouse OS',
    heading: 'Warehouse Admin Sign In',
    calloutTitle: 'Signing in to Warehouse Operations',
    calloutDesc: 'Manage customers, inventory batches, dispatch approvals & billing.',
    ctaLabel: 'Continue to Warehouse Verification',
    emailPlaceholder: 'warehouse@stockanize.com',
    dashboardPath: '/warehouse',
    loginPath: '/warehouse/login',
    otherRoleName: 'Admin Login',
    otherRolePath: '/admin/login',
  },
};

export default function LoginPage({ role }) {
  const cfg = ROLE_CONFIG[role];
  const isAdmin = role === 'SUPER_ADMIN';
  const navigate = useNavigate();
  const { login, verifySession } = useAuth();

  // Step: 'credentials' | 'otp' | 'forgot'
  const [checkingSession, setCheckingSession] = useState(() => hasStoredSession());
  const [step, setStep] = useState('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [loginError, setLoginError] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState(null);

  useEffect(() => {
    setStep('credentials');
    setLoginError('');
    setOtp('');
    setOtpError('');
    setChallenge(null);
    setAttemptsLeft(null);
  }, [role]);

  useEffect(() => {
    let active = true;
    if (!hasStoredSession()) {
      setCheckingSession(false);
      return () => { active = false; };
    }
    verifySession().then((activeUser) => {
      if (!active) return;
      if (activeUser && (activeUser.role === 'SUPER_ADMIN' || activeUser.role === 'WAREHOUSE_ADMIN')) {
        navigate(dashboardPathForRole(activeUser.role), { replace: true });
        return;
      }
      setCheckingSession(false);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitCredentials(e) {
    e.preventDefault();
    setLoading(true);
    setLoginError('');

    try {
      const res = await client.post(cfg.endpoint, {
        email: email.trim().toLowerCase(),
        password,
      });

      setChallenge(res.data.data);
      setStep('otp');
      setAttemptsLeft(res.data.data?.maxAttempts ?? null);

      toast.success('OTP sent to your email');

      if (res.data.data?.otp) {
        toast.info(`Dev mode OTP: ${res.data.data.otp}`, {
          duration: 10000,
        });
      }
    } catch (err) {
      const msg = apiErrorMessage(err, 'Login failed');
      setLoginError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(codeOverride) {
    const code = typeof codeOverride === 'string' ? codeOverride : otp;
    if (!code || code.length !== 6) {
      setOtpError('Please enter the 6-digit code');
      return;
    }
    setLoading(true);
    setOtpError('');
    try {
      const res = await client.post('/auth/verify-otp', {
        challengeId: challenge.challengeId,
        otp: code,
      });
      const { accessToken, refreshToken, user } = res.data.data;
      login({ accessToken, refreshToken, user });
      toast.success('Welcome back');
      navigate(cfg.dashboardPath, { replace: true });
    } catch (err) {
      const msg = apiErrorMessage(err, 'Verification failed');
      const left = err?.response?.data?.error?.details?.attemptsLeft;
      if (left !== undefined) setAttemptsLeft(left);
      setOtpError(msg);
      setOtp('');
    } finally {
      setLoading(false);
    }
  }

  // Auto-submit when 6 digits are entered — driven by state, so no race.
  useEffect(() => {
    if (step === 'otp' && otp.length === 6 && !loading && !otpError) {
      submitOtp(otp);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

  async function handleOtpFormSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    await submitOtp();
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen w-full bg-white grid place-items-center" data-testid="login-session-check">
        <Loader2 className="w-6 h-6 animate-spin text-[#1d4ed8]" />
      </div>
    );
  }

  async function resend() {
    setLoading(true);

    try {
      const res = await client.post('/auth/resend-otp', {
        challengeId: challenge.challengeId,
      });

      setChallenge(res.data.data);
      setAttemptsLeft(res.data.data?.maxAttempts ?? null);
      setOtp('');
      setOtpError('');

      toast.success('New OTP sent');

      if (res.data.data?.otp) {
        toast.info(`Dev mode OTP: ${res.data.data.otp}`, {
          duration: 10000,
        });
      }
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not resend OTP'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-white flex flex-col lg:flex-row" data-testid="login-page-root">
      {/* Left: Pure white login section with clear portal tabs & role indicator */}
      <div className="w-full lg:w-[46%] xl:w-[43%] bg-white flex flex-col justify-between p-7 sm:p-10 xl:p-14 border-b lg:border-b-0 lg:border-r border-slate-100">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <StockanizeBrand subtitle={cfg.brandSubtitle} size="lg" />
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                isAdmin
                  ? 'bg-slate-50 text-[#08205c] border-blue-200'
                  : 'bg-blue-50 text-[#1d4ed8] border-blue-200'
              }`}
              data-testid="login-portal-badge"
            >
              {isAdmin ? <ShieldCheck className="w-3.5 h-3.5 text-[#08205c]" /> : <Warehouse className="w-3.5 h-3.5 text-[#1d4ed8]" />}
              {cfg.badgeLabel}
            </span>
          </div>

          <div className="max-w-md w-full mx-auto lg:mx-0">
            {/* Separated Portal Switcher Tabs */}
            <div className="mb-6">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Select Login Section
              </div>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80 gap-1">
                <button
                  type="button"
                  onClick={() => role !== 'WAREHOUSE_ADMIN' && navigate('/warehouse/login')}
                  data-testid={!isAdmin ? 'login-tab-warehouse' : 'login-switch-role-link'}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    !isAdmin
                      ? 'bg-white text-[#08205c] shadow-sm border border-blue-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Warehouse className={`w-3.5 h-3.5 ${!isAdmin ? 'text-[#1d4ed8]' : 'text-slate-400'}`} />
                  Warehouse Login
                </button>
                <button
                  type="button"
                  onClick={() => role !== 'SUPER_ADMIN' && navigate('/admin/login')}
                  data-testid={isAdmin ? 'login-tab-admin' : 'login-switch-role-link'}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    isAdmin
                      ? 'bg-white text-[#08205c] shadow-sm border border-blue-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className={`w-3.5 h-3.5 ${isAdmin ? 'text-[#08205c]' : 'text-slate-400'}`} />
                  Admin Login
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {step === 'credentials' && (
                <motion.div
                  key={`credentials-${role}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div
                    className="mb-5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-[#08205c]"
                    data-testid="login-portal-callout"
                  >
                    <div className="font-bold">{cfg.calloutTitle}</div>
                    <div className="text-slate-600 mt-0.5">{cfg.calloutDesc}</div>
                  </div>

                  <h1 className="font-display text-3xl font-extrabold text-[#08205c] mb-1.5 leading-tight tracking-tight">
                    {cfg.heading}
                  </h1>
                  <p className="text-sm text-slate-500 mb-6">
                    Two-step email OTP verification is enabled for your security.
                  </p>

                  <form onSubmit={submitCredentials} className="space-y-4" data-testid="login-form">
                    {loginError && (
                      <div
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                        role="alert"
                        data-testid="login-error-banner"
                      >
                        {loginError}
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="email" className="text-xs uppercase tracking-wider text-slate-600 font-semibold">
                        Email
                      </Label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400" strokeWidth={1.75} />
                        <Input
                          id="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="pl-9 h-11 bg-white border-slate-200 focus-visible:ring-[#1d4ed8]"
                          placeholder={cfg.emailPlaceholder}
                          data-testid="login-email-input"
                          autoComplete="email"
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password" className="text-xs uppercase tracking-wider text-slate-600 font-semibold">
                          Password
                        </Label>
                        <button
                          type="button"
                          onClick={() => setStep('forgot')}
                          className="text-xs font-medium text-[#1d4ed8] hover:text-[#08205c] transition-colors"
                          data-testid="login-forgot-password-link"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" strokeWidth={1.75} />
                        <Input
                          id="password"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="pl-9 h-11 bg-white border-slate-200 focus-visible:ring-[#1d4ed8]"
                          placeholder="Enter your password"
                          data-testid="login-password-input"
                          autoComplete="current-password"
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="w-full h-11 bg-[#1d4ed8] hover:bg-[#1e40af] text-white font-semibold shadow-sm shadow-blue-600/20"
                      data-testid="login-submit-button"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{cfg.ctaLabel} <ArrowRight className="w-4 h-4 ml-1.5" /></>}
                    </Button>
                  </form>
                </motion.div>
              )}

              {step === 'otp' && challenge && (
                <motion.div
                  key="otp"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="text-xs uppercase tracking-[0.2em] text-[#1d4ed8] font-semibold mb-2">
                    Two-step verification · {cfg.title}
                  </div>
                  <h1 className="font-display text-3xl font-extrabold text-[#08205c] mb-2 leading-tight">
                    Enter the 6-digit code.
                  </h1>
                  <p className="text-sm text-slate-500 mb-6">
                    Sent to <span className="font-mono text-[#08205c] font-semibold">{challenge.email}</span>. Expires in{' '}
                    <ExpiresCountdown target={challenge.expiresAt} /> min.
                  </p>

                  <form onSubmit={handleOtpFormSubmit} className="space-y-6" data-testid="otp-form">
                    <div className="flex flex-col items-center gap-3">
                      <InputOTP
                        maxLength={6}
                        value={otp}
                        onChange={(v) => { setOtp(v); setOtpError(''); }}
                        data-testid="otp-input"
                      >
                        <InputOTPGroup>
                          {[0, 1, 2, 3, 4, 5].map((i) => (
                            <InputOTPSlot key={i} index={i} className="w-11 h-12 text-lg font-mono border-blue-200 bg-white text-[#08205c]" />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                      {otpError && (
                        <div className="text-sm text-rose-600 font-medium" data-testid="otp-error">{otpError}</div>
                      )}
                      {attemptsLeft !== null && attemptsLeft > 0 && !otpError && (
                        <div className="text-xs text-slate-500 font-mono">{attemptsLeft} attempt(s) remaining</div>
                      )}
                    </div>

                    <Button
                      type="submit"
                      disabled={loading || otp.length !== 6}
                      className="w-full h-11 bg-[#1d4ed8] hover:bg-[#1e40af] text-white font-semibold shadow-sm shadow-blue-600/20"
                      data-testid="otp-verify-button"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Verify &amp; sign in <LogIn className="w-4 h-4 ml-1.5" /></>}
                    </Button>

                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => { setStep('credentials'); setOtp(''); setOtpError(''); }}
                        className="flex items-center gap-1 text-slate-500 hover:text-[#08205c] transition-colors"
                        data-testid="otp-back-button"
                      >
                        <ArrowLeft className="w-3 h-3" /> Use different account
                      </button>
                      <ResendButton
                        target={challenge.resendAvailableAt}
                        onClick={resend}
                        loading={loading}
                      />
                    </div>

                    {challenge.otp && (
                      <div className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900" data-testid="otp-dev-hint">
                        <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#1d4ed8]" />
                        <div><span className="font-semibold">Dev mode:</span> OTP is <span className="font-mono font-bold">{challenge.otp}</span>. In production, this hint is hidden and the code is delivered only via email.</div>
                      </div>
                    )}
                  </form>
                </motion.div>
              )}

              {step === 'forgot' && (
                <ForgotPasswordBlock role={role} onBack={() => setStep('credentials')} />
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="text-xs text-slate-400 mt-8 pt-4 border-t border-slate-100 flex items-center justify-between max-w-md w-full mx-auto lg:mx-0">
          <span>© {new Date().getFullYear()} Stockanize WMS.</span>
          <span className="font-mono text-[#1d4ed8]">{cfg.loginPath}</span>
        </div>
      </div>

      {/* Right: Clean white splash-screen hero showcase */}
      <div className="hidden lg:flex flex-1 bg-white p-8 xl:p-12 items-center justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-blue-100 bg-white shadow-sm overflow-hidden">
          <img
            src="/stockanize-login-hero.jpg"
            alt="Stockanize — Manage. Track. Deliver."
            className="w-full h-auto block"
          />
        </div>
      </div>
    </div>
  );
}

// -------- countdown helpers --------
function ExpiresCountdown({ target }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.floor((new Date(target) - new Date()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, Math.floor((new Date(target) - new Date()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [target]);
  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  return <span className="font-mono">{m}:{String(s).padStart(2, '0')}</span>;
}

function ResendButton({ target, onClick, loading }) {
  const [wait, setWait] = useState(() => Math.max(0, Math.floor((new Date(target) - new Date()) / 1000)));
  useEffect(() => {
    setWait(Math.max(0, Math.floor((new Date(target) - new Date()) / 1000)));
    const t = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(t);
  }, [target]);
  const canResend = wait <= 0;
  return (
    <button
      type="button"
      disabled={!canResend || loading}
      onClick={onClick}
      className={`flex items-center gap-1 transition-colors ${canResend ? 'text-[#1d4ed8] font-medium hover:text-[#08205c]' : 'text-slate-400 cursor-not-allowed'}`}
      data-testid="otp-resend-button"
    >
      <RefreshCcw className="w-3 h-3" />
      {canResend ? 'Resend code' : `Resend in ${wait}s`}
    </button>
  );
}

// -------- forgot / reset --------
function ForgotPasswordBlock({ role, onBack }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devUrl, setDevUrl] = useState('');

  const portalLabel = role === 'SUPER_ADMIN' ? 'Master Admin' : 'Warehouse Admin';

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await client.post('/auth/forgot-password', {
        email: email.trim().toLowerCase(),
        portalRole: role,
      });
      setSent(true);
      if (res?.data?.data?.resetUrl) setDevUrl(res.data.data.resetUrl);
      toast.success('If the account exists, a reset link has been sent.');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      key="forgot"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22 }}
    >
      <button onClick={onBack} className="flex items-center gap-1 text-xs text-slate-500 hover:text-[#08205c] mb-5 font-medium" data-testid="forgot-back-button">
        <ArrowLeft className="w-3 h-3" /> Back to sign in
      </button>
      <div className="text-xs uppercase tracking-[0.2em] text-[#1d4ed8] font-semibold mb-2">{portalLabel} recovery</div>
      <h1 className="font-display text-3xl font-extrabold text-[#08205c] mb-2 leading-tight">Reset your password.</h1>
      <p className="text-sm text-slate-500 mb-6">
        Enter your {portalLabel} email and we&apos;ll send you a secure reset link.
      </p>
      {sent ? (
        <div className="p-4 border border-blue-200 rounded-xl bg-blue-50/70 space-y-2" data-testid="forgot-sent-block">
          <div className="text-sm text-[#08205c] font-semibold">Check your inbox.</div>
          <div className="text-xs text-slate-600">If <span className="font-mono font-semibold">{email}</span> is registered as a {portalLabel}, you&apos;ll receive a reset link shortly.</div>
          {devUrl && (
            <div className="mt-3 pt-3 border-t border-blue-200 text-xs">
              <div className="uppercase tracking-widest text-slate-500 mb-1">Dev mode</div>
              <a href={devUrl} target="_blank" rel="noreferrer" className="text-[#1d4ed8] underline break-all font-mono" data-testid="forgot-dev-reset-link">{devUrl}</a>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" data-testid="forgot-form">
          <div className="space-y-1.5">
            <Label htmlFor="fp-email" className="text-xs uppercase tracking-wider text-slate-600 font-semibold">Email</Label>
            <Input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="h-11 bg-white border-slate-200 focus-visible:ring-[#1d4ed8]" data-testid="forgot-email-input" />
          </div>
          <Button type="submit" disabled={loading} className="w-full h-11 bg-[#1d4ed8] hover:bg-[#1e40af] text-white font-semibold shadow-sm shadow-blue-600/20" data-testid="forgot-submit-button">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send reset link'}
          </Button>
        </form>
      )}
    </motion.div>
  );
}
