'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ArrowRight,
  Download,
  FileText,
  FileSpreadsheet,
  FileCode,
  FileImage,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../lib/api';
import Navbar from '../../components/Navbar';
import FeatureIntroModal from '../../components/FeatureIntroModal';
import DashboardCreature, { CreatureVariant } from '../../components/DashboardCreatures';
import { formatFileSize, timeAgo } from '../../lib/utils';

const CREATURE_ORDER: CreatureVariant[] = [
  'beanie-coffee',
  'bob-headphones',
  'hoodie-peeking',
  'cap-minimal',
];

const FALLBACK_SUBJECTS = [
  {
    id: 101,
    sub_code: 'CS401',
    sub_name: 'Design & Analysis of Algorithms',
    credits: 'Core · 4 Credits',
    faculty_name: 'Prof. R. Kulkarni',
    schedule: 'Mon, Wed, Fri',
    file_count: 6,
  },
  {
    id: 102,
    sub_code: 'CS402',
    sub_name: 'Operating Systems',
    credits: 'Core · 4 Credits',
    faculty_name: 'Prof. A. Nair',
    schedule: 'Tue, Thu + Lab',
    file_count: 5,
  },
  {
    id: 103,
    sub_code: 'CS403',
    sub_name: 'Database Management Systems',
    credits: 'Core · 4 Credits',
    faculty_name: 'Prof. S. Iyer',
    schedule: 'Mon, Thu + Lab',
    file_count: 4,
  },
  {
    id: 104,
    sub_code: 'CS404',
    sub_name: 'Theory of Computation',
    credits: 'Core · 3 Credits',
    faculty_name: 'Prof. V. Menon',
    schedule: 'Tue, Wed, Fri',
    file_count: 3,
  },
];

const FALLBACK_CLASSROOMS = [
  {
    time: '10:30 AM',
    badge: 'Up next',
    title: 'CS401 · Algorithms Lecture',
    location: 'Academic Block B, Room 302',
  },
  {
    time: '02:00 PM',
    badge: 'Lab session',
    title: 'CS402 · Operating Systems Lab',
    location: 'Systems Lab 2, Floor 1',
  },
];

const FALLBACK_NOTICES = [
  {
    id: 'n1',
    title: 'Mid-Term Timetable Published',
    meta: 'Examination Office · Updated today',
  },
  {
    id: 'n2',
    title: 'CS403 DBMS Lab Record Submission Window',
    meta: 'Computer Science Dept · Due Friday',
  },
];

export default function StudentDashboard() {
  const { isAuthorized, isLoading } = useRoleGuard(['student']);
  const { user } = useAuth();
  const registeredSem = Number(user?.sem || user?.semester || 4);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [hubHovered, setHubHovered] = useState(false);
  const [search, setSearch] = useState('');
  const [tourOpen, setTourOpen] = useState(false);
  const notesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) return;
    try {
      const tourKey = `campusflow_tour_seen_${user.id || user.username}`;
      const hasSeen = localStorage.getItem(tourKey);
      if (!hasSeen) {
        setTourOpen(true);
        localStorage.setItem(tourKey, 'true');
      }
    } catch {
      // ignore storage errors
    }
  }, [user]);

  const { data: dashboardData, isLoading: dataLoading } = useQuery({
    queryKey: ['studentDashboard', registeredSem, search],
    queryFn: async () => {
      const endpoint = search
        ? `/resource/api/student/search/?q=${encodeURIComponent(search)}`
        : `/resource/api/student/dashboard/?semester=${registeredSem}`;
      const res = await api.get(endpoint);
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  const { data: noticesData } = useQuery({
    queryKey: ['studentRecentNotices'],
    queryFn: async () => {
      const res = await api.get('/notice/api/notices/');
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  if (isLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#0b6343] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const backendSubjects = dashboardData?.subjects || [];
  const subjects = backendSubjects.length > 0 ? backendSubjects : FALLBACK_SUBJECTS;

  const rawResources = Array.isArray(dashboardData)
    ? dashboardData
    : dashboardData?.resources || dashboardData?.recent_resources || [];

  const filteredResources = rawResources.filter((r: any) => {
    if (r.semester && Number(r.semester) !== registeredSem) return false;
    if (selectedSubjectId !== null && r.subject_id !== selectedSubjectId) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (r.title || '').toLowerCase().includes(q) ||
        (r.subject_name || '').toLowerCase().includes(q) ||
        (r.faculty_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const noticesList = Array.isArray(noticesData)
    ? noticesData.slice(0, 2)
    : Array.isArray(noticesData?.results)
    ? noticesData.results.slice(0, 2)
    : [];

  const displayNotices =
    noticesList.length > 0
      ? noticesList.map((n: any) => ({
          id: n.id,
          title: n.title,
          meta: `${n.category || 'Department'} · ${timeAgo(n.created_at)}`,
        }))
      : FALLBACK_NOTICES.map((n, i) =>
          i === 0
            ? { ...n, title: `Semester ${registeredSem} ${n.title}` }
            : n
        );

  const handleOpenSubjectNotes = (subjectId: number) => {
    setSelectedSubjectId(subjectId);
    setTimeout(() => {
      notesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDownload = async (resItem: any) => {
    if (
      resItem.reference_url &&
      resItem.reference_url.startsWith('http') &&
      !resItem.reference_url.includes('Expires=')
    ) {
      window.open(resItem.reference_url, '_blank');
      return;
    }

    const toastId = toast.loading('Opening secure document...');
    try {
      const res = await api
        .post(`/api/student/resources/${resItem.id}/download/`)
        .catch(async () => {
          return await api.post(`/resource/api/student/resources/${resItem.id}/download/`);
        });
      toast.dismiss(toastId);
      const targetUrl =
        res.data?.url || res.data?.file_url || `/api/student/resources/${resItem.id}/file/`;
      window.open(targetUrl, '_blank');
    } catch {
      toast.dismiss(toastId);
      window.open(`/api/student/resources/${resItem.id}/file/`, '_blank');
    }
  };

  const getFormatIcon = (fileType: string) => {
    const ft = (fileType || '').toUpperCase();
    if (ft.includes('PDF')) return <FileText size={16} className="text-red-500" />;
    if (ft.includes('PPT')) return <FileSpreadsheet size={16} className="text-amber-500" />;
    if (ft.includes('DOC')) return <FileCode size={16} className="text-blue-500" />;
    if (ft.includes('IMG')) return <FileImage size={16} className="text-[#0b6343]" />;
    return <FileText size={16} className="text-[#0b6343]" />;
  };

  const displayName = user?.username || 'Maya';
  const displayUsn = user?.usn || 'USN 569';

  return (
    <div className="min-h-screen bg-white text-[#141e1a] flex flex-col font-sans pb-16 md:pb-0">
      <Navbar />
      <Toaster position="top-right" />

      {/* ── Editorial Welcome Hero Band ──────────────────────────────── */}
      <section className="bg-[#f8faf9] border-b border-[#e7ece9]">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-7 sm:py-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5 text-[12.5px] font-medium text-[#5a6862]">
                <span className="text-[#0b6343] font-semibold">
                  Semester {registeredSem}
                </span>
                <span className="text-[#cbd4cf]">·</span>
                <span className="uppercase tracking-wide">{displayUsn}</span>
                <span className="text-[#cbd4cf]">·</span>
                <span>Computer Science</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-[38px] font-semibold text-[#141e1a] tracking-tight leading-tight">
                Welcome back, {displayName}
              </h1>

              <p className="text-[14px] text-[#5a6862] leading-relaxed max-w-lg">
                Your Semester {registeredSem} workspace—browse subject lecture notes, today&apos;s classrooms, and past exam archives.
              </p>
            </div>

            {/* Search & Quick Links */}
            <div className="w-full lg:w-[370px] space-y-2.5">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8782]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search subjects, notes, faculty..."
                  className="w-full bg-white border border-[#dde4e0] rounded-xl pl-10 pr-9 py-2.5 text-[13.5px] text-[#141e1a] placeholder-[#7a8782] focus:outline-none focus:border-[#0b6343] focus:ring-2 focus:ring-[#0b6343]/10 transition"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a8782] hover:text-[#141e1a]"
                    aria-label="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[12px] font-medium text-[#5a6862] px-0.5">
                <button
                  type="button"
                  onClick={() => notesRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  className="hover:text-[#0b6343] transition"
                >
                  Syllabus Notes
                </button>
                <Link href="/classroom" className="hover:text-[#0b6343] transition">
                  Today&apos;s Classes
                </Link>
                <Link href="/notices" className="hover:text-[#0b6343] transition">
                  Mid-Term Timetable
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Main 2-Column Content ────────────────────────────────────── */}
      <main className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-7 sm:py-9 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* ── Left Column: Semester Subjects ─────────────────────── */}
          <div className="lg:col-span-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#e7ece9]">
              <h2 className="font-serif text-[20px] font-semibold text-[#141e1a]">
                Semester {registeredSem} Subjects
              </h2>
              {selectedSubjectId !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedSubjectId(null)}
                  className="text-xs font-semibold text-[#0b6343] hover:underline flex items-center gap-1"
                >
                  <X size={13} /> Clear subject filter
                </button>
              )}
            </div>

            <div className="divide-y divide-[#e7ece9]">
              {subjects.map((sub: any, idx: number) => {
                const variant = CREATURE_ORDER[idx % CREATURE_ORDER.length];
                const isSelected = selectedSubjectId === sub.id;
                const creditsText = sub.credits || 'Core · 4 Credits';
                const facultyText = sub.faculty_name || 'Department Faculty';
                const scheduleText = sub.schedule || 'Mon, Wed, Fri';

                return (
                  <div
                    key={sub.id}
                    onMouseEnter={() => setHoveredRow(idx)}
                    onMouseLeave={() => setHoveredRow(null)}
                    className={`py-6 flex items-center justify-between gap-6 transition-colors duration-200 ${
                      isSelected ? 'bg-[#f6faf8] -mx-3 px-3 rounded-xl' : ''
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5a6862]">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#f1f4f2] text-[#2c3833] font-semibold text-[11.5px] tracking-wide">
                          {sub.sub_code}
                        </span>
                        <span>{creditsText}</span>
                        <span className="text-[#cbd4cf]">·</span>
                        <span>{facultyText}</span>
                        <span className="text-[#cbd4cf]">·</span>
                        <span>{scheduleText}</span>
                      </div>

                      <h3 className="font-serif text-[19px] font-semibold text-[#141e1a] leading-snug">
                        {sub.sub_name}
                      </h3>

                      <button
                        type="button"
                        onClick={() => handleOpenSubjectNotes(sub.id)}
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0b6343] hover:text-[#084c33] group pt-0.5"
                      >
                        <span>Open subject notes</span>
                        <ArrowRight
                          size={14}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </button>
                    </div>

                    {/* Creature Illustration (changes color on hover) */}
                    <div
                      onClick={() => handleOpenSubjectNotes(sub.id)}
                      className="shrink-0"
                      title={`Hover to light up · Click to view ${sub.sub_code} notes`}
                    >
                      <div className="sm:hidden">
                        <DashboardCreature
                          variant={variant}
                          size="sm"
                          isHovered={hoveredRow === idx}
                        />
                      </div>
                      <div className="hidden sm:block">
                        <DashboardCreature
                          variant={variant}
                          isHovered={hoveredRow === idx}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Study Notes Section (shown when searching, filtering, or available) ── */}
            {(filteredResources.length > 0 || selectedSubjectId !== null || search.trim() !== '') && (
              <div ref={notesRef} className="mt-10 pt-8 border-t border-[#e7ece9] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-[#141e1a]">
                      Study Notes &amp; Lecture Slides
                    </h3>
                    <p className="text-xs text-[#5a6862] mt-0.5">
                      {filteredResources.length} materials ready for download
                    </p>
                  </div>
                </div>

                {dataLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-28 rounded-xl border border-[#e7ece9] bg-[#f8faf9] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredResources.length === 0 ? (
                  <div className="rounded-xl border border-[#e7ece9] bg-[#f8faf9] p-8 text-center">
                    <p className="text-sm font-medium text-[#141e1a]">No study notes found</p>
                    <p className="text-xs text-[#5a6862] mt-1">
                      No uploaded materials match this subject or search query yet.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {filteredResources.map((res: any) => (
                      <div
                        key={res.id}
                        className="rounded-xl border border-[#e7ece9] bg-white p-4 hover:border-[#0b6343]/40 transition flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-[#f4f7f5] border border-[#e7ece9] flex items-center justify-center shrink-0">
                              {getFormatIcon(res.file_type)}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-[#141e1a] truncate">
                                {res.title}
                              </h4>
                              <p className="text-xs text-[#5a6862] truncate">
                                {res.subject?.sub_name || res.subject_name || `Subject #${res.subject_id}`}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#7a8782] flex items-center gap-1 shrink-0">
                            <Clock size={11} /> {timeAgo(res.created_at)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#f1f4f2] text-xs">
                          <span className="text-[#5a6862] font-mono">
                            {(res.file_type || 'PDF').toUpperCase()} · {formatFileSize(res.file_size)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDownload(res)}
                            className="inline-flex items-center gap-1.5 text-[#0b6343] font-semibold hover:underline"
                          >
                            <Download size={13} /> Download
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Right Column: Resource Hub, Classrooms & Notices ───── */}
          <aside className="lg:col-span-4 space-y-8">
            {/* Resource Hub Card */}
            <div
              onMouseEnter={() => setHubHovered(true)}
              onMouseLeave={() => setHubHovered(false)}
              className="bg-[#f8faf9] border border-[#e7ece9] rounded-2xl p-6 relative overflow-visible"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 max-w-[190px]">
                  <p className="text-[10.5px] font-semibold uppercase tracking-widest text-[#6b7873]">
                    Resource Hub
                  </p>
                  <h3 className="font-serif text-[20px] font-semibold text-[#141e1a] leading-snug">
                    Study Materials
                  </h3>
                  <p className="text-[12.5px] text-[#5a6862] leading-relaxed">
                    Lecture slides, handouts, and past papers.
                  </p>
                </div>

                <div className="-mt-3 -mr-1 shrink-0">
                  <DashboardCreature variant="resource-hood" isHovered={hubHovered} />
                </div>
              </div>

              <div className="mt-5 pt-2 divide-y divide-[#e7ece9] border-t border-[#e7ece9]">
                <button
                  type="button"
                  onClick={() => {
                    setSearch('exam');
                    setTimeout(() => notesRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
                  }}
                  className="w-full py-3 flex items-center justify-between text-[13.5px] font-medium text-[#141e1a] hover:text-[#0b6343] transition group"
                >
                  <span>Exam Archive</span>
                  <ArrowRight
                    size={15}
                    className="text-[#0b6343] transition-transform group-hover:translate-x-0.5"
                  />
                </button>
                <Link
                  href="/classroom"
                  className="w-full py-3 flex items-center justify-between text-[13.5px] font-medium text-[#141e1a] hover:text-[#0b6343] transition group"
                >
                  <span>Study Rooms</span>
                  <ArrowRight
                    size={15}
                    className="text-[#0b6343] transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </div>
            </div>

            {/* Today's Classrooms */}
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#e7ece9]">
                <h3 className="font-serif text-[17px] font-semibold text-[#141e1a]">
                  Today&apos;s Classrooms
                </h3>
                <Link
                  href="/classroom"
                  className="text-[12.5px] font-semibold text-[#0b6343] hover:underline"
                >
                  Schedule
                </Link>
              </div>

              <div className="divide-y divide-[#e7ece9]">
                {FALLBACK_CLASSROOMS.map((cls) => (
                  <div key={cls.title} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-semibold text-[#141e1a]">{cls.time}</span>
                      <span className="font-medium text-[#5a6862]">{cls.badge}</span>
                    </div>
                    <p className="text-[13.5px] font-semibold text-[#141e1a]">{cls.title}</p>
                    <p className="text-[12px] text-[#6b7873]">{cls.location}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Notices */}
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#e7ece9]">
                <h3 className="font-serif text-[17px] font-semibold text-[#141e1a]">
                  Recent Notices
                </h3>
                <Link
                  href="/notices"
                  className="text-[12.5px] font-semibold text-[#0b6343] hover:underline"
                >
                  All notices
                </Link>
              </div>

              <div className="divide-y divide-[#e7ece9]">
                {displayNotices.map((notice: any) => (
                  <Link
                    key={notice.id}
                    href="/notices"
                    className="block py-3.5 space-y-1 group"
                  >
                    <p className="text-[13.5px] font-semibold text-[#141e1a] group-hover:text-[#0b6343] transition">
                      {notice.title}
                    </p>
                    <p className="text-[12px] text-[#6b7873]">{notice.meta}</p>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* ── Footer ───────────────────────────────────────────────────── */}
      <footer className="border-t border-[#e7ece9] mt-10">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-[#6b7873]">
          <span>CampusFlow · Academic Portal</span>
          <span>Semester {registeredSem} · Computer Science</span>
        </div>
      </footer>

      {/* ── Floating Ask AI Assistant Button ─────────────────────────── */}
      <Link
        href="/ai-assistant"
        title="Open NexusAI Study Assistant"
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0b6343] hover:bg-[#084c33] text-white font-semibold text-xs shadow-lg hover:scale-105 transition-all group"
      >
        <Sparkles size={15} className="text-emerald-200 group-hover:rotate-12 transition-transform" />
        <span>Ask NexusAI</span>
      </Link>

      <FeatureIntroModal
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        userRole="student"
        userName={user?.username || 'Student'}
      />
    </div>
  );
}
