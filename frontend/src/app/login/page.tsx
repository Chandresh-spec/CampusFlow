'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast, { Toaster } from 'react-hot-toast';
import {
  GraduationCap,
  ArrowRight,
  ArrowLeft,
  Loader2,
  IdCard,
  Lock,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../lib/api';
import { parseRetryAfter } from '../../lib/device';
import StudentCrewArt, {
  StudentCharacter,
} from '../../components/StudentCrewArt';

interface PendingLogin {
  userId: number;
  studentId?: string | null;
  username: string;
  maskedEmail: string;
}

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [studentIdInput, setStudentIdInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rateLimitMsg, setRateLimitMsg] = useState<string | null>(null);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

  // Step 2 OTP state
  const [pendingLogin, setPendingLogin] = useState<PendingLogin | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (rateLimitSeconds <= 0) return;
    const timer = setInterval(() => {
      setRateLimitSeconds((prev) => {
        if (prev <= 1) {
          setRateLimitMsg(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimitSeconds]);

  const handleCharacterSelect = (character: StudentCharacter) => {
    if (step === 1 && !studentIdInput.trim()) {
      setStudentIdInput(character.sampleId);
    }
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const idTrimmed = studentIdInput.trim();
    if (!idTrimmed) {
      toast.error('Please enter your Student ID');
      return;
    }
    if (!password) {
      toast.error('Please enter your password');
      return;
    }

    setLoading(true);
    setRateLimitMsg(null);

    try {
      const res = await api.post('/api/login/', {
        student_id: idTrimmed.toUpperCase(),
        username: idTrimmed,
        password,
      });

      const data = res.data;
      if (data?.requires_otp) {
        const cooldown = Number(data.resend_after || 60);
        setPendingLogin({
          userId: data.user_id,
          studentId: data.student_id || idTrimmed.toUpperCase(),
          username: data.username || idTrimmed,
          maskedEmail: data.email || 'your registered email',
        });
        setOtpDigits(['', '', '', '', '', '']);
        setDevOtp(data.dev_otp || null);
        setResendCooldown(cooldown);
        setStep(2);
        toast.success(
          data.dev_otp
            ? `DEV OTP: ${data.dev_otp} (sent to ${data.email})`
            : data.message || `Verification code sent to ${data.email}`,
          { duration: data.dev_otp ? 6000 : 4000 }
        );
        setTimeout(() => otpRefs.current[0]?.focus(), 100);
      } else if (data?.tokens?.access) {
        login(data.user, data.tokens.access, data.tokens.refresh);
        toast.success(`Welcome back, ${data.user.username}!`);
        router.push(data.user.role?.toLowerCase() === 'student' ? '/student' : '/teacher');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail || 'Unable to sign in. Please try again.';
      if (status === 429) {
        const retryAfter = parseRetryAfter(err) || 60;
        setRateLimitMsg(detail);
        setRateLimitSeconds(retryAfter);
        toast.error(detail, { duration: 5000 });
      } else if (status === 403) {
        setRateLimitMsg(detail);
        toast.error(detail, { duration: 5000 });
      } else {
        toast.error(detail);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setOtpDigits(next);
      otpRefs.current[Math.min(pasted.length, 5)]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !pendingLogin) return;
    setRateLimitMsg(null);
    try {
      const res = await api.post('/api/resend-login-otp/', {
        user_id: pendingLogin.userId,
        student_id: pendingLogin.studentId || undefined,
      });
      const cooldown = Number(res.data?.resend_after || 60);
      setResendCooldown(cooldown);
      setOtpDigits(['', '', '', '', '', '']);
      setDevOtp(res.data?.dev_otp || null);
      toast.success(
        res.data?.dev_otp
          ? `DEV OTP: ${res.data.dev_otp} (sent to ${pendingLogin.maskedEmail})`
          : res.data?.message || `New code sent to ${pendingLogin.maskedEmail}`,
        { duration: res.data?.dev_otp ? 6000 : 4000 }
      );
      otpRefs.current[0]?.focus();
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail || 'Failed to resend code';
      if (status === 429) {
        const wait = parseRetryAfter(err) || 60;
        setResendCooldown(Math.max(resendCooldown, wait));
        setRateLimitMsg(detail);
        setRateLimitSeconds(wait);
      }
      toast.error(detail);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      toast.error('Please enter the 6-digit verification code');
      return;
    }
    if (!pendingLogin) return;

    setLoading(true);
    setRateLimitMsg(null);
    try {
      const res = await api.post('/api/verify-login-otp/', {
        user_id: pendingLogin.userId,
        otp: entered,
      });
      const { user, tokens } = res.data;
      login(user, tokens.access, tokens.refresh);
      toast.success(`Welcome back, ${user.username}!`);
      if (user.is_profile_completed === false) {
        router.push('/profile');
      } else if (user.role?.toLowerCase() === 'student') {
        router.push('/student');
      } else {
        router.push('/teacher');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const detail = err?.response?.data?.detail || 'Invalid or expired verification code';
      if (status === 429) {
        const wait = parseRetryAfter(err) || 60;
        setRateLimitMsg(detail);
        setRateLimitSeconds(wait);
      }
      toast.error(detail);
    } finally {
      setLoading(false);
    }
  };

  const statusMessage =
    step === 1
      ? 'Sign in with your registered Student ID & password.'
      : pendingLogin
      ? `Verification code sent to ${pendingLogin.maskedEmail}`
      : 'Check your email for the 6-digit code.';

  const enteredOtp = otpDigits.join('');

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-[#111b17] flex flex-col font-sans">
      <Toaster position="top-right" />

      {/* ── Top Navbar ────────────────────────────────────────────── */}
      <header className="w-full border-b border-[#e3e9e5] bg-white">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#064e34] text-white flex items-center justify-center font-bold text-xs">
              CF
            </div>
            <span className="text-[16px] font-bold tracking-tight text-[#111b17]">
              CampusFlow
            </span>
          </Link>

          <Link
            href="/register"
            className="px-4 py-1.5 rounded-full border border-[#d6ddd9] bg-white hover:bg-[#eef4f1] hover:border-[#064e34]/40 text-[13px] font-semibold text-[#111b17] transition"
          >
            Register
          </Link>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────────────────── */}
      <main className="flex-1 w-full max-w-[1180px] mx-auto px-5 sm:px-8 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Heading + Auth Card */}
          <div className="lg:col-span-5 flex flex-col items-stretch max-w-[420px] w-full mx-auto lg:mx-0">
            <div className="mb-6">
              <h1 className="text-[34px] sm:text-[40px] font-bold tracking-tight text-[#111b17] leading-tight">
                Sign in
              </h1>
              <p className="mt-2 text-[14px] text-[#55635d] leading-relaxed">
                Enter your Student ID and password. We&apos;ll email a 6-digit verification code to your registered email.
              </p>
            </div>

            <div className="bg-white border border-[#e3e9e5] rounded-2xl p-6 shadow-[0_2px_14px_rgba(15,23,42,0.035)]">
              {/* Step Header + Progress Dots */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-[12.5px] font-semibold text-[#064e34]">
                  {step === 1 ? 'Step 1 · Student ID & Password' : 'Step 2 · Verify Email OTP'}
                </span>

                <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 2`}>
                  <span
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      step === 1 ? 'w-5 bg-[#064e34]' : 'w-1.5 bg-[#d5dcd8]'
                    }`}
                  />
                  <span
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      step === 2 ? 'w-5 bg-[#064e34]' : 'w-1.5 bg-[#d5dcd8]'
                    }`}
                  />
                </div>
              </div>

              {/* Rate-limit / Verification Alert */}
              {rateLimitMsg && (
                <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] text-amber-900">
                  <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-medium leading-snug">{rateLimitMsg}</p>
                    {rateLimitSeconds > 0 && (
                      <p className="font-mono text-[11px] text-amber-700">
                        Retry available in {rateLimitSeconds}s
                      </p>
                    )}
                  </div>
                </div>
              )}

              {step === 1 ? (
                <>
                  <form onSubmit={handleContinue} className="space-y-4">
                    <div>
                      <label
                        htmlFor="student-id"
                        className="block text-[12.5px] font-semibold text-[#1e2623] mb-1.5"
                      >
                        Student ID (or Username / Email)
                      </label>
                      <div className="relative">
                        <IdCard
                          size={16}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7a73]"
                        />
                        <input
                          id="student-id"
                          type="text"
                          required
                          autoComplete="username"
                          value={studentIdInput}
                          onChange={(e) => setStudentIdInput(e.target.value)}
                          placeholder="e.g. 1MS22CS001"
                          className="w-full h-11 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-10 pr-3.5 text-[14px] text-[#111b17] placeholder-[#8c9a94] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="student-password"
                        className="block text-[12.5px] font-semibold text-[#1e2623] mb-1.5"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <Lock
                          size={16}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7a73]"
                        />
                        <input
                          id="student-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full h-11 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-10 pr-10 text-[14px] text-[#111b17] placeholder-[#8c9a94] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7a73] hover:text-[#111b17]"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || rateLimitSeconds > 0}
                      className="w-full h-11 rounded-xl bg-[#064e34] hover:bg-[#053e29] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-55 shadow-xs"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Verifying &amp; sending email...</span>
                        </>
                      ) : (
                        <>
                          <span>Continue</span>
                          <ArrowRight size={15} strokeWidth={2.3} />
                        </>
                      )}
                    </button>
                  </form>

                  <p className="mt-5 text-center text-[12.5px] text-[#55635d]">
                    New to CampusFlow?{' '}
                    <Link
                      href="/register"
                      className="font-semibold text-[#064e34] hover:underline"
                    >
                      Register with Student ID
                    </Link>
                  </p>
                </>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-[13.5px] font-semibold text-[#111b17]">
                      Enter the 6-digit email code
                    </p>
                    <p className="text-[12.5px] text-[#55635d] leading-relaxed">
                      We sent a one-time code to{' '}
                      <span className="font-semibold text-[#064e34]">
                        {pendingLogin?.maskedEmail}
                      </span>{' '}
                      linked to ID{' '}
                      <span className="font-mono text-[12px] font-semibold text-[#111b17]">
                        {pendingLogin?.studentId || pendingLogin?.username}
                      </span>
                      .
                    </p>
                  </div>

                  {devOtp && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[12px]">
                      <div className="flex items-center gap-2 text-amber-900">
                        <Sparkles size={13} className="text-amber-600 shrink-0" />
                        <span>
                          <span className="font-semibold">DEV OTP:</span>{' '}
                          <span className="font-mono font-bold tracking-[0.14em]">
                            {devOtp}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(devOtp);
                              setCopiedOtp(true);
                              toast.success('OTP copied');
                              setTimeout(() => setCopiedOtp(false), 1500);
                            } catch {
                              setOtpDigits(devOtp.split(''));
                            }
                          }}
                          className="p-1 rounded hover:bg-amber-100 text-amber-800 transition"
                          title="Copy OTP"
                        >
                          {copiedOtp ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpDigits(devOtp.split(''));
                            otpRefs.current[5]?.focus();
                          }}
                          className="px-2 py-0.5 rounded bg-amber-200/80 hover:bg-amber-200 text-amber-950 text-[11px] font-semibold transition"
                        >
                          Auto-fill
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-6 gap-2">
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        aria-label={`OTP digit ${index + 1}`}
                        className="h-12 w-full rounded-xl border border-[#d6deda] bg-[#f8faf9] text-center font-mono text-[18px] font-semibold text-[#111b17] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                      />
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || enteredOtp.length < 6}
                    className="w-full h-11 rounded-xl bg-[#064e34] hover:bg-[#053e29] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-55"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Verifying code...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify &amp; Sign in</span>
                        <ArrowRight size={15} strokeWidth={2.3} />
                      </>
                    )}
                  </button>

                  <div className="pt-1 flex items-center justify-between text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        setStep(1);
                        setOtpDigits(['', '', '', '', '', '']);
                        setRateLimitMsg(null);
                      }}
                      className="inline-flex items-center gap-1 text-[#55635d] hover:text-[#111b17] font-medium transition"
                    >
                      <ArrowLeft size={13} />
                      <span>Change Student ID</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={resendCooldown > 0}
                      className="inline-flex items-center gap-1 font-semibold text-[#064e34] hover:text-[#043a26] disabled:text-[#8f9c96] disabled:cursor-not-allowed transition-colors"
                    >
                      <RefreshCw size={12} />
                      <span>
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Email'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Interactive Student Crew Illustration */}
          <div className="lg:col-span-7 w-full">
            <div className="hidden lg:block">
              <StudentCrewArt
                statusMessage={statusMessage}
                onSelectCharacter={handleCharacterSelect}
              />
            </div>

            <div className="lg:hidden max-w-[420px] mx-auto">
              <StudentCrewArt
                statusMessage={statusMessage}
                onSelectCharacter={handleCharacterSelect}
                compact
              />
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full border-t border-[#e3e9e5] bg-white">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between text-[12px] text-[#6b7a73]">
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap size={14} className="text-[#064e34]" />
            CampusFlow Academic Portal
          </span>
          <span>JWT Secured · Rate-Limit Protected</span>
        </div>
      </footer>
    </div>
  );
}
