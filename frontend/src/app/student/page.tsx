'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Download,
  FileText,
  FileSpreadsheet,
  FileCode,
  FileImage,
  Clock,
  Sparkles,
  X,
  Calendar,
  ExternalLink,
  Cpu,
  Database,
  Network,
  BookOpen,
  Code2,
  Building2,
  FileArchive,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../lib/api';
import Navbar from '../../components/Navbar';
import FeatureIntroModal from '../../components/FeatureIntroModal';
import DashboardCreature from '../../components/DashboardCreatures';
import StudentCrewArt from '../../components/StudentCrewArt';
import { formatFileSize, timeAgo } from '../../lib/utils';

interface SubjectItem {
  id: number;
  sub_code: string;
  sub_name: string;
  credits?: string;
  faculty_name?: string;
  schedule?: string;
  description?: string;
  file_count?: number;
}

const FALLBACK_SUBJECTS: SubjectItem[] = [
  {
    id: 101,
    sub_code: 'CS401',
    sub_name: 'Design & Analysis of Algorithms',
    credits: 'Core · 4 Credits',
    faculty_name: 'Prof. R. Kulkarni',
    schedule: 'Mon, Wed, Fri',
    description:
      'Asymptotic complexity, divide-and-conquer recurrences, greedy algorithms, and dynamic programming.',
    file_count: 9,
  },
  {
    id: 102,
    sub_code: 'CS402',
    sub_name: 'Operating Systems',
    credits: 'Core · 4 Credits',
    faculty_name: 'Prof. A. Nair',
    schedule: 'Tue, Thu + Lab',
    description:
      'Process scheduling, POSIX threads, deadlocks, virtual memory paging, and file system internals.',
    file_count: 8,
  },
  {
    id: 103,
    sub_code: 'CS403',
    sub_name: 'Database Management Systems',
    credits: 'Core · 4 Credits',
    faculty_name: 'Prof. S. Iyer',
    schedule: 'Mon, Thu + Lab',
    description:
      'Relational algebra, B+ tree indexing, query optimization, ACID transactions, and SQL schema design.',
    file_count: 7,
  },
];

const TODAY_CLASSROOMS = [
  {
    id: 't1',
    time: '10:30 AM – 11:45 AM',
    badge: 'Up Next',
    title: 'CS401 · Algorithms Lecture',
    location: 'Academic Block B, Room 302 · Prof. R. Kulkarni',
  },
  {
    id: 't2',
    time: '02:00 PM – 03:30 PM',
    badge: '',
    title: 'CS402 · Operating Systems Lab',
    location: 'Systems Lab 2, Ground Floor · Prof. A. Nair',
  },
];

const UPCOMING_CLASSROOMS = [
  {
    id: 'u1',
    time: '09:30 AM – 10:45 AM',
    badge: 'Tomorrow',
    title: 'CS403 · DBMS Lecture',
    location: 'Academic Block A, Room 204 · Prof. S. Iyer',
  },
  {
    id: 'u2',
    time: '11:15 AM – 12:30 PM',
    badge: '',
    title: 'CS401 · Tutorial & Problem Solving',
    location: 'Seminar Hall 1, Floor 2 · Prof. R. Kulkarni',
  },
];

function getSubjectMeta(sub: SubjectItem, idx: number) {
  const haystack = `${sub.sub_code || ''} ${sub.sub_name || ''}`.toLowerCase();

  if (haystack.includes('algo') || haystack.includes('dsa') || haystack.includes('graph') || idx === 0) {
    return {
      icon: Network,
      description:
        sub.description ||
        'Asymptotic complexity, divide-and-conquer recurrences, greedy algorithms, and dynamic programming.',
    };
  }
  if (haystack.includes('operating') || haystack.includes('os') || haystack.includes('system') || haystack.includes('arch')) {
    return {
      icon: Cpu,
      description:
        sub.description ||
        'Process scheduling, POSIX threads, deadlocks, virtual memory paging, and file system internals.',
    };
  }
  if (haystack.includes('data') || haystack.includes('dbms') || haystack.includes('sql')) {
    return {
      icon: Database,
      description:
        sub.description ||
        'Relational algebra, B+ tree indexing, query optimization, ACID transactions, and SQL schema design.',
    };
  }
  if (haystack.includes('code') || haystack.includes('program') || haystack.includes('web') || haystack.includes('comp')) {
    return {
      icon: Code2,
      description:
        sub.description ||
        'Core programming paradigms, modular design patterns, debugging workflows, and lab assignments.',
    };
  }
  return {
    icon: BookOpen,
    description:
      sub.description ||
      'Structured lecture notes, weekly problem sets, reference slides, and exam preparation guides.',
  };
}

export default function StudentDashboard() {
  const { isAuthorized, isLoading } = useRoleGuard(['student']);
  const { user } = useAuth();
  const registeredSem = Number(user?.sem || user?.semester || 1);

  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [classroomTab, setClassroomTab] = useState<'today' | 'upcoming'>('today');
  const [showNotesPanel, setShowNotesPanel] = useState(false);
  const [search, setSearch] = useState('');
  const [tourOpen, setTourOpen] = useState(false);
  const notesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const initialQuery = params.get('q');
      if (initialQuery) setSearch(initialQuery);
      if (window.location.hash === '#notes') setShowNotesPanel(true);
    } catch {
      // ignore URL parsing errors
    }
  }, []);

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
      const endpoint = search.trim()
        ? `/resource/api/student/search/?q=${encodeURIComponent(search.trim())}`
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
      <div className="min-h-screen bg-[#f5f7f6] flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#064e34] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const backendSubjects: SubjectItem[] = Array.isArray(dashboardData?.subjects)
    ? dashboardData.subjects
    : [];
  const subjects: SubjectItem[] =
    backendSubjects.length > 0 ? backendSubjects : FALLBACK_SUBJECTS;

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
        (r.subject_code || '').toLowerCase().includes(q) ||
        (r.faculty_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const noticesList = Array.isArray(noticesData)
    ? noticesData
    : Array.isArray(noticesData?.results)
    ? noticesData.results
    : [];
  const liveNoticeCount = noticesList.length > 0 ? noticesList.length : 0;

  const scrollToNotes = () => {
    setShowNotesPanel(true);
    setTimeout(() => {
      notesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenSubjectNotes = (subjectId: number) => {
    setSelectedSubjectId(subjectId);
    scrollToNotes();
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
    if (ft.includes('IMG')) return <FileImage size={16} className="text-[#064e34]" />;
    return <FileText size={16} className="text-[#064e34]" />;
  };

  const rawName = (user?.username || '').trim();
  const cleanedName = rawName
    .replace(/^student\s+/i, '')
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)[0];
  const displayName = cleanedName
    ? cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1).toLowerCase()
    : 'Student';

  const activeClassrooms =
    classroomTab === 'today' ? TODAY_CLASSROOMS : UPCOMING_CLASSROOMS;

  const shouldRenderNotes =
    showNotesPanel ||
    selectedSubjectId !== null ||
    search.trim() !== '' ||
    filteredResources.length > 0;

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-[#111b17] flex flex-col font-sans pb-20 md:pb-12">
      <Navbar
        searchValue={search}
        onSearchChange={setSearch}
        noticeCount={liveNoticeCount}
      />
      <Toaster position="top-right" />

      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-7 flex-1">
        {/* ── Greeting Header Row ──────────────────────────────────── */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-white border border-[#e2e8e4] shadow-[0_1px_2px_rgba(16,24,20,0.03)] flex items-center justify-center overflow-hidden shrink-0">
              <DashboardCreature variant="beanie-coffee" size="sm" />
            </div>
            <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#111b17] leading-tight truncate">
              Back at it, {displayName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/study-notes"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#dce3df] hover:border-[#064e34]/40 hover:text-[#064e34] text-[13px] font-medium text-[#1b2822] shadow-[0_1px_2px_rgba(16,24,20,0.03)] transition"
            >
              <FileText size={14} className="text-[#4a5a53]" />
              <span>Syllabus Notes</span>
            </Link>
            <Link
              href="/notices"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#dce3df] hover:border-[#064e34]/40 hover:text-[#064e34] text-[13px] font-medium text-[#1b2822] shadow-[0_1px_2px_rgba(16,24,20,0.03)] transition"
            >
              <Calendar size={14} className="text-[#4a5a53]" />
              <span>Mid-Term Timetable</span>
            </Link>
          </div>
        </header>

        {/* ── Main 2-Column Content Grid ───────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.52fr)_minmax(340px,1fr)] gap-6 lg:gap-7 items-start">
          {/* ── Left Column: Semester Subjects ─────────────────────── */}
          <section aria-labelledby="subjects-heading">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2
                id="subjects-heading"
                className="text-[20px] font-bold text-[#111b17] tracking-tight"
              >
                Semester {registeredSem} Subjects
              </h2>

              <div className="flex items-center gap-3">
                {selectedSubjectId !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectId(null)}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#064e34] hover:underline"
                  >
                    <X size={13} /> Clear filter
                  </button>
                )}
                <span className="text-[13px] font-medium text-[#4a5952] font-mono">
                  {subjects.length} Active {subjects.length === 1 ? 'Course' : 'Courses'}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {subjects.map((sub, idx) => {
                const { icon: SubjectIcon, description } = getSubjectMeta(sub, idx);
                const isSelected = selectedSubjectId === sub.id;
                const creditsText = sub.credits || 'Core · 4 Credits';
                const facultyText = sub.faculty_name || 'Department Faculty';
                const scheduleText = sub.schedule || 'Mon, Wed, Fri';
                const noteCount = Number(sub.file_count ?? 0);

                return (
                  <article
                    key={sub.id}
                    className={`bg-white rounded-2xl border p-5 sm:p-6 transition-all duration-200 shadow-[0_1px_3px_rgba(16,24,20,0.03)] ${
                      isSelected
                        ? 'border-[#064e34] ring-2 ring-[#064e34]/10'
                        : 'border-[#e3e9e5] hover:border-[#a6c8b9] hover:shadow-[0_4px_14px_rgba(6,78,52,0.05)]'
                    }`}
                  >
                    {/* Top Row: Meta & Icon Chip */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#56655e]">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#cfe3da] text-[#064e34] font-mono font-bold text-[11.5px] tracking-wide">
                            {sub.sub_code}
                          </span>
                          <span className="font-medium text-[#34433d]">{creditsText}</span>
                          <span className="text-[#c5cfc9]">·</span>
                          <span>{scheduleText}</span>
                        </div>

                        <h3 className="text-[18px] sm:text-[19px] font-bold text-[#111b17] tracking-tight leading-snug mt-2">
                          {sub.sub_name}
                        </h3>
                      </div>

                      <div className="w-10 h-10 rounded-xl bg-[#edf5f1] border border-[#dcebe4] text-[#064e34] flex items-center justify-center shrink-0">
                        <SubjectIcon size={18} strokeWidth={1.9} />
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-[13.5px] text-[#52625b] leading-relaxed mt-2.5 max-w-2xl">
                      {description}
                    </p>

                    {/* Footer Row */}
                    <div className="mt-5 pt-3.5 border-t border-[#eef2ef] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#4a5952]">
                        <span className="font-medium text-[#3c4b44]">{facultyText}</span>
                        <span className="text-[#c5cfc9]">·</span>
                        <span className="font-mono text-[12px] text-[#56655e]">
                          {noteCount} Lecture {noteCount === 1 ? 'Note' : 'Notes'}
                        </span>
                      </div>

                      <Link
                        href={`/study-notes?subject=${encodeURIComponent(sub.sub_code)}`}
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#064e34] hover:text-[#043a26] group transition-colors"
                      >
                        <span>Open Subject Notes</span>
                        <ArrowRight
                          size={14}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* ── Study Notes & Lecture Slides Panel ─────────────────── */}
            {shouldRenderNotes && (
              <div
                id="notes"
                ref={notesRef}
                className="mt-8 bg-white border border-[#e3e9e5] rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(16,24,20,0.03)] space-y-4 scroll-mt-20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#eef2ef]">
                  <div>
                    <h3 className="text-[17px] font-bold text-[#111b17]">
                      Study Notes &amp; Lecture Slides
                    </h3>
                    <p className="text-[12.5px] text-[#56655e] mt-0.5">
                      {filteredResources.length}{' '}
                      {filteredResources.length === 1 ? 'material' : 'materials'} ready for download
                    </p>
                  </div>
                  {(selectedSubjectId !== null || search.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubjectId(null);
                        setSearch('');
                      }}
                      className="text-[12px] font-semibold text-[#064e34] hover:underline inline-flex items-center gap-1"
                    >
                      <X size={13} /> Reset filters
                    </button>
                  )}
                </div>

                {dataLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-28 rounded-xl border border-[#e6ece8] bg-[#f4f6f5] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredResources.length === 0 ? (
                  <div className="rounded-xl border border-[#e6ece8] bg-[#f4f6f5] p-8 text-center">
                    <p className="text-sm font-semibold text-[#111b17]">No study notes found</p>
                    <p className="text-xs text-[#56655e] mt-1">
                      No uploaded materials match this subject or search query yet.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {filteredResources.map((res: any) => (
                      <div
                        key={res.id}
                        className="rounded-xl border border-[#e6ece8] bg-[#f9fbfa] p-4 hover:border-[#064e34]/40 transition flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-white border border-[#e3e9e5] flex items-center justify-center shrink-0">
                              {getFormatIcon(res.file_type)}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[13.5px] font-semibold text-[#111b17] truncate">
                                {res.title}
                              </h4>
                              <p className="text-[12px] text-[#56655e] truncate">
                                {res.subject?.sub_name ||
                                  res.subject_name ||
                                  `Subject #${res.subject_id}`}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#6d7c75] flex items-center gap-1 shrink-0">
                            <Clock size={11} /> {timeAgo(res.created_at)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-[#e8ece9] text-xs">
                          <span className="text-[#56655e] font-mono">
                            {(res.file_type || 'PDF').toUpperCase()} · {formatFileSize(res.file_size)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDownload(res)}
                            className="inline-flex items-center gap-1.5 text-[#064e34] font-semibold hover:underline"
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
          </section>

          {/* ── Right Column: Today's Classrooms & Resource Hub ──── */}
          <aside className="space-y-6">
            {/* Card 1: Today's Classrooms */}
            <section className="bg-white border border-[#e3e9e5] rounded-2xl p-5 shadow-[0_1px_3px_rgba(16,24,20,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[17px] font-bold text-[#111b17] tracking-tight">
                  Today&apos;s Classrooms
                </h2>
                <Link
                  href="/classroom"
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#064e34] hover:underline"
                >
                  <span>Full Schedule</span>
                  <ExternalLink size={12} />
                </Link>
              </div>

              {/* Segmented Tabs */}
              <div className="mt-4 bg-[#eef1ef] p-1 rounded-xl grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setClassroomTab('today')}
                  className={`py-2 px-3 rounded-lg text-[13px] transition-all ${
                    classroomTab === 'today'
                      ? 'bg-white text-[#111b17] font-semibold shadow-[0_1px_2px_rgba(16,24,20,0.08)]'
                      : 'text-[#55635d] font-medium hover:text-[#111b17]'
                  }`}
                >
                  Today ({TODAY_CLASSROOMS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setClassroomTab('upcoming')}
                  className={`py-2 px-3 rounded-lg text-[13px] transition-all ${
                    classroomTab === 'upcoming'
                      ? 'bg-white text-[#111b17] font-semibold shadow-[0_1px_2px_rgba(16,24,20,0.08)]'
                      : 'text-[#55635d] font-medium hover:text-[#111b17]'
                  }`}
                >
                  Upcoming ({UPCOMING_CLASSROOMS.length})
                </button>
              </div>

              {/* Class Items */}
              <div className="mt-4 space-y-3">
                {activeClassrooms.map((cls) => (
                  <Link
                    key={cls.id}
                    href="/classroom"
                    className="block bg-[#f4f6f5] border border-[#e6ece8] hover:border-[#b2cfc2] rounded-xl p-4 transition-colors"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11.5px] font-bold text-[#2b3933] tracking-tight">
                        {cls.time}
                      </span>
                      {cls.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f8efe5] border border-[#ebd7c1] text-[#8c5220] text-[10.5px] font-semibold leading-none">
                          {cls.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[14.5px] font-bold text-[#111b17] mt-1.5 leading-snug">
                      {cls.title}
                    </p>
                    <p className="text-[12.5px] text-[#56655e] mt-0.5">{cls.location}</p>
                  </Link>
                ))}
              </div>
            </section>

            {/* Card 2: Resource Hub / Study Materials */}
            <section className="bg-white border border-[#e3e9e5] rounded-2xl p-5 shadow-[0_1px_3px_rgba(16,24,20,0.03)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#55635d]">
                    Resource Hub
                  </p>
                  <h2 className="text-[19px] font-bold text-[#111b17] tracking-tight mt-0.5">
                    Study Materials
                  </h2>
                  <p className="text-[12.5px] text-[#56655e] mt-1 leading-snug">
                    Lecture slides, handouts, and past semester papers.
                  </p>
                </div>

                <div className="w-10 h-10 rounded-xl bg-[#cfe3da] text-[#064e34] flex items-center justify-center shrink-0">
                  <BookOpen size={18} strokeWidth={1.9} />
                </div>
              </div>

              {/* Embedded Interactive Crew Illustration */}
              <div className="mt-4">
                <StudentCrewArt statusMessage="" minimal />
              </div>

              {/* Resource Links */}
              <div className="mt-4 space-y-2.5">
                <Link
                  href="/study-notes?category=exam"
                  className="w-full text-left bg-[#f4f6f5] border border-[#e6ece8] hover:border-[#b2cfc2] rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 transition group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-[#e3e9e5] text-[#064e34] flex items-center justify-center shrink-0">
                      <FileArchive size={16} strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111b17] leading-tight">
                        Exam Archive
                      </p>
                      <p className="text-[12px] text-[#56655e] truncate mt-0.5">
                        2023–2026 Mid-Term &amp; Final Papers
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-[#064e34] shrink-0 transition-transform group-hover:translate-x-0.5"
                  />
                </Link>

                <Link
                  href="/classroom"
                  className="w-full bg-[#f4f6f5] border border-[#e6ece8] hover:border-[#b2cfc2] rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 transition group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-[#e3e9e5] text-[#064e34] flex items-center justify-center shrink-0">
                      <Building2 size={16} strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111b17] leading-tight">
                        Study Rooms
                      </p>
                      <p className="text-[12px] text-[#56655e] truncate mt-0.5">
                        4 quiet pods available in CS Library
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-[#064e34] shrink-0 transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Floating Ask NexusAI Button ────────────────────────────── */}
      <Link
        href="/ai-assistant"
        title="Open NexusAI Study Assistant"
        className="fixed bottom-20 md:bottom-5 right-4 md:right-6 z-40 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#064e34] hover:bg-[#053e29] text-white font-semibold text-[13.5px] shadow-[0_6px_20px_rgba(6,78,52,0.28)] hover:scale-[1.03] transition-all group"
      >
        <Sparkles
          size={15}
          className="text-emerald-200 group-hover:rotate-12 transition-transform"
        />
        <span>Ask NexusAI</span>
      </Link>

      <FeatureIntroModal
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        userRole="student"
        userName={displayName}
      />
    </div>
  );
}
