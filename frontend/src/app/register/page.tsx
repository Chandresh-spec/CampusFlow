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
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  Layers,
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

export default function Register() {
  const router = useRouter();
  const { login } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const role: 'student' = 'student';
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    mobile_number: '',
    usn: '',
    semester: '1',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rateLimitMsg, setRateLimitMsg] = useState<string | null>(null);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

  // Step 2 OTP state
  const [maskedEmail, setMaskedEmail] = useState('');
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
    if (step === 1 && role === 'student' && !formData.usn.trim()) {
      setFormData((prev) => ({ ...prev, usn: character.sampleId }));
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role === 'student' && !formData.usn.trim()) {
      toast.error('Please enter your Student ID (USN)');
      return;
    }
    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters long');
      return;
    }

    setLoading(true);
    setRateLimitMsg(null);

    try {
      const cleanUsn = formData.usn.trim().toUpperCase();
      const autoUsername =
        cleanUsn.replace(/[^a-zA-Z0-9_-]/g, '') ||
        formData.email.trim().split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '');

      const payload: Record<string, any> = {
        username: autoUsername,
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        mobile_number: formData.mobile_number.trim() || undefined,
        role,
        usn: cleanUsn,
        sem: parseInt(formData.semester, 10) || 1,
      };

      const res = await api.post('/api/register/', payload);

      if (res.data?.requires_verification) {
        setMaskedEmail(res.data.email || formData.email.trim().toLowerCase());
        setOtpDigits(['', '', '', '', '', '']);
        setDevOtp(res.data?.dev_otp || null);
        setResendCooldown(Number(res.data?.resend_after || 60));
        setStep(2);
        toast.success(
          res.data?.dev_otp
            ? `DEV OTP: ${res.data.dev_otp} (sent to ${res.data.email})`
            : res.data.message || 'Verification code sent to your email',
          { duration: res.data?.dev_otp ? 6000 : 4000 }
        );
        setTimeout(() => otpRefs.current[0]?.focus(), 100);
        return;
      }

      if (res.data?.tokens?.access) {
        login(res.data.user, res.data.tokens.access, res.data.tokens.refresh);
        toast.success(`Welcome to CampusFlow, ${res.data.user.username}!`);
        router.push(res.data.user.role?.toLowerCase() === 'student' ? '/student' : '/teacher');
      } else {
        toast.success('Registration successful! Please sign in.');
        router.push('/login');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const detail =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        'Registration failed. Please check your details.';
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

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      toast.error('Please enter the 6-digit verification code');
      return;
    }

    setLoading(true);
    setRateLimitMsg(null);
    try {
      const res = await api.post('/api/verify-register/', {
        email: formData.email.trim().toLowerCase(),
        otp: entered,
      });
      toast.success(
        res.data?.message || 'Account verified! Please sign in with your Student ID and password.'
      );
      router.push('/login');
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

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !formData.email.trim()) return;
    setRateLimitMsg(null);
    try {
      const res = await api.post('/api/send-register-otp/', {
        email: formData.email.trim().toLowerCase(),
      });
      setResendCooldown(Number(res.data?.resend_after || 60));
      setOtpDigits(['', '', '', '', '', '']);
      setDevOtp(res.data?.dev_otp || null);
      toast.success(
        res.data?.dev_otp
          ? `DEV OTP: ${res.data.dev_otp} (sent to ${maskedEmail})`
          : res.data?.message || `New code sent to ${maskedEmail}`,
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

  const statusMessage =
    step === 1
      ? 'Register your Student ID to join your campus workspace.'
      : `Verification code sent to ${maskedEmail}`;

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
            href="/login"
            className="px-4 py-1.5 rounded-full border border-[#d6ddd9] bg-white hover:bg-[#eef4f1] hover:border-[#064e34]/40 text-[13px] font-semibold text-[#111b17] transition"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────────────────── */}
      <main className="flex-1 w-full max-w-[1180px] mx-auto px-5 sm:px-8 py-8 lg:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Heading + Auth Card */}
          <div className="lg:col-span-5 flex flex-col items-stretch max-w-[440px] w-full mx-auto lg:mx-0">
            <div className="mb-5">
              <h1 className="text-[32px] sm:text-[38px] font-bold tracking-tight text-[#111b17] leading-tight">
                Create account
              </h1>
              <p className="mt-2 text-[13.5px] text-[#55635d] leading-relaxed">
                Register using your Student ID and email. We&apos;ll send a 6-digit verification code to activate your account.
              </p>
            </div>

            <div className="bg-white border border-[#e3e9e5] rounded-2xl p-6 shadow-[0_2px_14px_rgba(15,23,42,0.035)]">
              {/* Step Header + Progress Dots */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-[12.5px] font-semibold text-[#064e34]">
                  {step === 1 ? 'Step 1 · Account details' : 'Step 2 · Verify Email OTP'}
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

              {/* Rate-limit Alert */}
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
                  <form onSubmit={handleRegister} className="space-y-3.5">
                    {role === 'student' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="reg-usn"
                            className="block text-[12px] font-semibold text-[#1e2623] mb-1.5"
                          >
                            Student ID (USN) *
                          </label>
                          <div className="relative">
                            <IdCard
                              size={15}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7a73]"
                            />
                            <input
                              id="reg-usn"
                              type="text"
                              required
                              value={formData.usn}
                              onChange={(e) =>
                                setFormData({ ...formData, usn: e.target.value })
                              }
                              placeholder="1MS22CS001"
                              className="w-full h-10 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-9 pr-3 text-[13px] text-[#111b17] uppercase placeholder:normal-case placeholder-[#8c9a94] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-sem"
                            className="block text-[12px] font-semibold text-[#1e2623] mb-1.5"
                          >
                            Semester *
                          </label>
                          <div className="relative">
                            <Layers
                              size={15}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7a73] pointer-events-none"
                            />
                            <select
                              id="reg-sem"
                              value={formData.semester}
                              onChange={(e) =>
                                setFormData({ ...formData, semester: e.target.value })
                              }
                              className="w-full h-10 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-9 pr-3 text-[13px] text-[#111b17] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15 appearance-none"
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                                <option key={s} value={String(s)}>
                                  Semester {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="reg-mobile"
                        className="block text-[12px] font-semibold text-[#1e2623] mb-1.5"
                      >
                        Mobile Number
                      </label>
                      <div className="relative">
                        <Phone
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7a73]"
                        />
                        <input
                          id="reg-mobile"
                          type="tel"
                          value={formData.mobile_number}
                          onChange={(e) =>
                            setFormData({ ...formData, mobile_number: e.target.value })
                          }
                          placeholder="+91 9876543210"
                          className="w-full h-10 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-9 pr-3 text-[13px] text-[#111b17] placeholder-[#8c9a94] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-[12px] font-semibold text-[#1e2623] mb-1.5"
                      >
                        Email Address *
                      </label>
                      <div className="relative">
                        <Mail
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7a73]"
                        />
                        <input
                          id="reg-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={formData.email}
                          onChange={(e) =>
                            setFormData({ ...formData, email: e.target.value })
                          }
                          placeholder="student@gmail.com"
                          className="w-full h-10 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-9 pr-3 text-[13px] text-[#111b17] placeholder-[#8c9a94] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-password"
                        className="block text-[12px] font-semibold text-[#1e2623] mb-1.5"
                      >
                        Password *
                      </label>
                      <div className="relative">
                        <Lock
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7a73]"
                        />
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={formData.password}
                          onChange={(e) =>
                            setFormData({ ...formData, password: e.target.value })
                          }
                          placeholder="Min. 8 characters"
                          className="w-full h-10 rounded-xl border border-[#d9e1dd] bg-[#f8faf9] pl-9 pr-10 text-[13px] text-[#111b17] placeholder-[#8c9a94] outline-none transition focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7a73] hover:text-[#111b17]"
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || rateLimitSeconds > 0}
                      className="w-full h-11 rounded-xl bg-[#064e34] hover:bg-[#053e29] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-55 mt-1"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Creating account...</span>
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
                    Already have an account?{' '}
                    <Link
                      href="/login"
                      className="font-semibold text-[#064e34] hover:underline"
                    >
                      Sign in
                    </Link>
                  </p>
                </>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-[13.5px] font-semibold text-[#111b17]">
                      Verify your email address
                    </p>
                    <p className="text-[12.5px] text-[#55635d] leading-relaxed">
                      We sent a 6-digit verification code to{' '}
                      <span className="font-semibold text-[#064e34]">
                        {maskedEmail}
                      </span>
                      {role === 'student' && formData.usn ? (
                        <>
                          {' '}
                          for ID{' '}
                          <span className="font-mono text-[12px] font-semibold text-[#111b17]">
                            {formData.usn.trim().toUpperCase()}
                          </span>
                        </>
                      ) : null}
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
                        <span>Verify &amp; Go to Login</span>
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
                      <span>Edit details</span>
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

            <div className="lg:hidden max-w-[440px] mx-auto">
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
