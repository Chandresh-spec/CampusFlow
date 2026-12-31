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
  Copy,
  Check,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import StudentCrewArt, {
  StudentCharacter,
} from '../../components/StudentCrewArt';

interface DirectoryEntry {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'faculty';
  sem?: number;
  department?: string;
}

// Dev Mode frontend directory mapping Student / Faculty IDs to their attached email
const DEV_DIRECTORY: Record<string, DirectoryEntry> = {
  'CF-2026-CS01': {
    id: 'CF-2026-CS01',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@nexuscampus.edu',
    role: 'student',
    sem: 5,
  },
  'CF-2026-CS02': {
    id: 'CF-2026-CS02',
    name: 'Priya Nair',
    email: 'priya.nair@nexuscampus.edu',
    role: 'student',
    sem: 5,
  },
  'CF-2026-EC03': {
    id: 'CF-2026-EC03',
    name: 'Kabir Verma',
    email: 'kabir.verma@nexuscampus.edu',
    role: 'student',
    sem: 6,
  },
  'CF-2026-CS04': {
    id: 'CF-2026-CS04',
    name: 'Rohan Kulkarni',
    email: 'rohan.k@nexuscampus.edu',
    role: 'student',
    sem: 3,
  },
  'CF-2026-AI05': {
    id: 'CF-2026-AI05',
    name: 'Meera Iyer',
    email: 'meera.iyer@nexuscampus.edu',
    role: 'student',
    sem: 5,
  },
  '1MS22CS001': {
    id: '1MS22CS001',
    name: 'Rahul',
    email: 'rahul@nexuscampus.edu',
    role: 'student',
    sem: 4,
  },
  'FAC-CS-101': {
    id: 'FAC-CS-101',
    name: 'Prof. Sharma',
    email: 'prof.sharma@nexuscampus.edu',
    role: 'faculty',
    department: 'Computer Science',
  },
  'FAC-AI-204': {
    id: 'FAC-AI-204',
    name: 'Dr. Ananya Rao',
    email: 'dr.ananya@nexuscampus.edu',
    role: 'faculty',
    department: 'AI & ML',
  },
  'TA-CS-012': {
    id: 'TA-CS-012',
    name: 'Vikram Deshmukh',
    email: 'ta.vikram@nexuscampus.edu',
    role: 'faculty',
    department: 'Teaching Assistant',
  },
};

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

function generateDevOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function createMockJwt(payload: Record<string, any>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
    })
  );
  return `${header}.${body}.dev_signature`;
}

function resolveAccountFromId(
  rawId: string,
  role: 'student' | 'faculty'
): DirectoryEntry {
  const cleanId = rawId.trim().toUpperCase();
  if (DEV_DIRECTORY[cleanId]) {
    return DEV_DIRECTORY[cleanId];
  }
  const safeLocal = cleanId.toLowerCase().replace(/[^a-z0-9]/g, '');
  return {
    id: cleanId,
    name: role === 'student' ? `Student ${cleanId}` : `Faculty ${cleanId}`,
    email: `${safeLocal || 'user'}@nexuscampus.edu`,
    role,
    sem: role === 'student' ? 1 : undefined,
  };
}

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();

  // Auth Flow State (Frontend Dev Mode)
  const [devMode, setDevMode] = useState(true);
  const [step, setStep] = useState<1 | 2>(1);
  const [userIdInput, setUserIdInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 2 OTP State
  const [resolvedAccount, setResolvedAccount] = useState<DirectoryEntry | null>(null);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [copiedOtp, setCopiedOtp] = useState(false);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleCharacterSelect = (character: StudentCharacter) => {
    // Convenience: clicking a student character in step 1 suggests their sample ID if input is empty
    if (step === 1 && !userIdInput.trim()) {
      setUserIdInput(character.sampleId);
    }
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = userIdInput.trim();
    if (!trimmed) {
      toast.error('Please enter your Student ID');
      return;
    }

    setLoading(true);
    // Simulate quick lookup + OTP dispatch in frontend dev mode (no backend call)
    await new Promise((resolve) => setTimeout(resolve, 420));

    const account = resolveAccountFromId(trimmed, 'student');
    const otp = generateDevOtp();

    setResolvedAccount(account);
    setGeneratedOtp(otp);
    setOtpDigits(['', '', '', '', '', '']);
    setResendCooldown(30);
    setStep(2);
    setLoading(false);

    const masked = maskEmail(account.email);
    if (devMode) {
      console.info(
        `[DEV MODE] ID: ${account.id} -> Attached email: ${account.email} | OTP: ${otp}`
      );
      toast.success(`DEV MODE · OTP ${otp} sent to ${masked}`, {
        duration: 5000,
      });
    } else {
      toast.success(`Verification code sent to ${masked}`);
    }

    setTimeout(() => otpRefs.current[0]?.focus(), 100);
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    // Handle paste of full 6-digit OTP
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleFillDevOtp = () => {
    if (!generatedOtp) return;
    setOtpDigits(generatedOtp.split(''));
    otpRefs.current[5]?.focus();
  };

  const handleCopyDevOtp = async () => {
    if (!generatedOtp) return;
    try {
      await navigator.clipboard.writeText(generatedOtp);
      setCopiedOtp(true);
      toast.success('Dev OTP copied');
      setTimeout(() => setCopiedOtp(false), 1500);
    } catch {
      handleFillDevOtp();
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !resolvedAccount) return;
    const otp = generateDevOtp();
    setGeneratedOtp(otp);
    setOtpDigits(['', '', '', '', '', '']);
    setResendCooldown(30);
    const masked = maskEmail(resolvedAccount.email);
    if (devMode) {
      console.info(
        `[DEV MODE RESEND] ID: ${resolvedAccount.id} -> ${resolvedAccount.email} | OTP: ${otp}`
      );
      toast.success(`DEV MODE · New OTP ${otp} sent to ${masked}`, {
        duration: 5000,
      });
    } else {
      toast.success(`New verification code sent to ${masked}`);
    }
    otpRefs.current[0]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      toast.error('Please enter the 6-digit OTP code');
      return;
    }

    if (!resolvedAccount) return;

    setLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 420));

    if (entered !== generatedOtp) {
      setLoading(false);
      toast.error('Invalid OTP code. Please check and try again.');
      return;
    }

    // Complete frontend Dev Mode sign-in without touching the backend
    const mockUser = {
      id: resolvedAccount.id,
      username: resolvedAccount.name,
      email: resolvedAccount.email,
      role: resolvedAccount.role,
      usn: resolvedAccount.role === 'student' ? resolvedAccount.id : undefined,
      sem: resolvedAccount.sem || 1,
      is_profile_completed: true,
      dev_mode: true,
    };

    const access = createMockJwt({
      sub: resolvedAccount.id,
      role: resolvedAccount.role,
    });
    const refresh = createMockJwt({
      sub: resolvedAccount.id,
      type: 'refresh',
    });

    login(mockUser, access, refresh);
    toast.success(`Welcome to CampusFlow, ${resolvedAccount.name}!`);

    if (resolvedAccount.role === 'student') {
      router.push('/student');
    } else {
      router.push('/teacher');
    }
  };

  const handleNavClick = (label: string) => {
    toast(`${label} — coming soon`, { icon: 'ℹ️' });
  };

  const statusMessage =
    step === 1
      ? 'Enter your student ID to unlock your campus portal.'
      : resolvedAccount
      ? `OTP sent to ${maskEmail(resolvedAccount.email)}`
      : 'Check your email for the 6-digit verification code.';

  const navItems = [
    'Academic Portal',
    'Course Hub',
    'Campus Events',
    'Clubs & Labs',
    'Admissions',
  ];

  const enteredOtp = otpDigits.join('');

  return (
    <div className="min-h-screen bg-white text-[#1e2623] flex flex-col font-sans">
      <Toaster position="top-right" />

      {/* ── Top Navbar ────────────────────────────────────────────── */}
      <header className="w-full border-b border-[#edf0ee] bg-white">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white bg-[#0b6343]">
              <GraduationCap size={17} strokeWidth={2.2} />
            </div>
            <span className="text-[16px] font-bold tracking-tight text-[#1a221f]">
              CampusFlow <span className="text-[#0b6343]">Nexus</span>
            </span>
          </Link>

          {/* Center Navigation (Desktop) */}
          <nav className="hidden lg:flex items-center gap-7 text-[13.5px] font-medium text-[#3b4541]">
            {navItems.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleNavClick(item)}
                className="hover:text-[#0b6343] transition-colors"
              >
                {item}
              </button>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDevMode((prev) => !prev)}
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                devMode
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
              title="Toggle Frontend Dev Mode OTP preview"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  devMode ? 'bg-amber-500' : 'bg-slate-400'
                }`}
              />
              Dev Mode {devMode ? 'ON' : 'OFF'}
            </button>

            <Link
              href="/register"
              className="px-4 py-1.5 rounded-full border border-[#d6ddd9] bg-white hover:bg-[#f6f8f7] text-[13px] font-semibold text-[#1e2623] transition"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────────────────── */}
      <main className="flex-1 w-full max-w-[1180px] mx-auto px-5 sm:px-8 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Heading + Auth Card */}
          <div className="lg:col-span-5 flex flex-col items-stretch max-w-[400px] w-full mx-auto lg:mx-0">
            <div className="mb-7">
              <h1 className="font-serif text-[36px] sm:text-[42px] font-bold tracking-[-0.02em] text-[#1a221f] leading-tight">
                Sign in
              </h1>
              <p className="mt-2.5 text-[14px] text-[#63706b] leading-relaxed">
                Access your semester notes, NexusAI assistant, and live class
                doubt rooms.
              </p>
            </div>

            {/* Rounded Auth Card */}
            <div className="bg-white border border-[#e6ebe8] rounded-2xl p-6 shadow-[0_2px_14px_rgba(15,23,42,0.035)]">
              {/* Step Header + Progress Dots */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-[12.5px] font-semibold text-[#0b6343]">
                  {step === 1 ? 'Step 1 · Your student ID' : 'Step 2 · Verify OTP'}
                </span>

                <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 2`}>
                  <span
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      step === 1 ? 'w-5 bg-[#0b6343]' : 'w-1.5 bg-[#d5dcd8]'
                    }`}
                  />
                  <span
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      step === 2 ? 'w-5 bg-[#0b6343]' : 'w-1.5 bg-[#d5dcd8]'
                    }`}
                  />
                </div>
              </div>

              {step === 1 ? (
                <>
                  {/* Step 1 Form: Student ID */}
                  <form onSubmit={handleContinue} className="space-y-4">
                    <div>
                      <label
                        htmlFor="campus-user-id"
                        className="block text-[13px] font-semibold text-[#1e2623] mb-2"
                      >
                        Your student ID
                      </label>
                      <div className="relative">
                        <IdCard
                          size={16}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7c8883]"
                        />
                        <input
                          id="campus-user-id"
                          type="text"
                          required
                          autoComplete="username"
                          value={userIdInput}
                          onChange={(e) => setUserIdInput(e.target.value)}
                          placeholder="CF-2026-CS01"
                          className="w-full h-11 rounded-lg border border-[#d9e1dd] bg-white pl-10 pr-3.5 text-[14px] text-[#1a221f] placeholder-[#929d99] outline-none transition focus:border-[#0b6343] focus:ring-2 focus:ring-[#0b6343]/15"
                        />
                      </div>

                      {devMode && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6a7772]">
                          <span>Dev IDs:</span>
                          {['CF-2026-CS01', 'CF-2026-CS02', '1MS22CS001'].map((sample) => (
                            <button
                              key={sample}
                              type="button"
                              onClick={() => setUserIdInput(sample)}
                              className="px-2 py-0.5 rounded-md bg-[#f3f6f4] hover:bg-[#e6efea] text-[#35443e] font-mono text-[10.5px] transition"
                            >
                              {sample}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-11 rounded-lg bg-[#0b6343] hover:bg-[#095237] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60 shadow-xs"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Sending OTP...</span>
                        </>
                      ) : (
                        <>
                          <span>Continue</span>
                          <ArrowRight size={15} strokeWidth={2.3} />
                        </>
                      )}
                    </button>
                  </form>

                  <p className="mt-5 text-center text-[12.5px] text-[#6b7773]">
                    New to CampusFlow?{' '}
                    <Link
                      href="/register"
                      className="font-semibold text-[#0b6343] hover:underline"
                    >
                      Create campus account
                    </Link>
                  </p>
                </>
              ) : (
                /* ── Step 2: Verify OTP sent to attached email ── */
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-[13.5px] font-semibold text-[#1a221f]">
                      Enter the 6-digit code
                    </p>
                    <p className="text-[12.5px] text-[#64706c] leading-relaxed">
                      We sent a one-time password to{' '}
                      <span className="font-semibold text-[#1e2623]">
                        {resolvedAccount
                          ? maskEmail(resolvedAccount.email)
                          : ''}
                      </span>{' '}
                      linked to ID{' '}
                      <span className="font-mono text-[12px] font-semibold text-[#1e2623]">
                        {resolvedAccount?.id}
                      </span>
                      .
                    </p>
                  </div>

                  {/* Dev Mode OTP Preview Banner */}
                  {devMode && generatedOtp && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200/90 text-[12px]">
                      <div className="flex items-center gap-2 text-amber-900">
                        <Sparkles size={13} className="text-amber-600 shrink-0" />
                        <span>
                          <span className="font-semibold">DEV OTP:</span>{' '}
                          <span className="font-mono font-bold tracking-[0.14em]">
                            {generatedOtp}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyDevOtp}
                          className="p-1 rounded hover:bg-amber-100 text-amber-800 transition"
                          title="Copy OTP"
                        >
                          {copiedOtp ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={handleFillDevOtp}
                          className="px-2 py-0.5 rounded bg-amber-200/70 hover:bg-amber-200 text-amber-950 text-[11px] font-semibold transition"
                        >
                          Auto-fill
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 6-Box OTP Input */}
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
                        className="h-12 w-full rounded-lg border border-[#d6deda] bg-white text-center font-mono text-[18px] font-semibold text-[#1a221f] outline-none transition focus:border-[#0b6343] focus:ring-2 focus:ring-[#0b6343]/15"
                      />
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || enteredOtp.length < 6}
                    className="w-full h-11 rounded-lg bg-[#0b6343] hover:bg-[#095237] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-55"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Verifying...</span>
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
                      }}
                      className="inline-flex items-center gap-1 text-[#63706b] hover:text-[#1a221f] font-medium transition"
                    >
                      <ArrowLeft size={13} />
                      <span>Change student ID</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={resendCooldown > 0}
                      className="inline-flex items-center gap-1 font-semibold text-[#0b6343] hover:text-[#095237] disabled:text-[#98a39f] disabled:cursor-not-allowed transition-colors"
                    >
                      <RefreshCw size={12} />
                      <span>
                        {resendCooldown > 0
                          ? `Resend in ${resendCooldown}s`
                          : 'Resend OTP'}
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

            {/* Mobile compact illustration below card */}
            <div className="lg:hidden max-w-[400px] mx-auto">
              <StudentCrewArt
                statusMessage={statusMessage}
                onSelectCharacter={handleCharacterSelect}
                compact
              />
            </div>
          </div>
        </div>
      </main>

      {/* ── Footer ────────────────────────────────────────────────── */}
      <footer className="w-full border-t border-[#edf0ee] bg-white">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between text-[12px] text-[#75827d]">
          <span>CampusFlow Nexus Student Portal</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavClick('Admissions Help')}
              className="hover:text-[#1e2623] transition"
            >
              Admissions Help
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('Privacy Policy')}
              className="hover:text-[#1e2623] transition"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
