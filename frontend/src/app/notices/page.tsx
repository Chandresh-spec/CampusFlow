'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import Navbar from '../../components/Navbar';
import DashboardCreature from '../../components/DashboardCreatures';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import {
  Bell,
  Plus,
  X,
  Trash2,
  CheckCheck,
  Share2,
  Megaphone,
  Loader2,
  FileText,
  Download,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

type NoticeFilter = 'all' | 'unread' | 'exams' | 'department';

interface NoticeAttachment {
  name: string;
  size: string;
  label: string;
  url?: string;
}

interface NoticeItem {
  id: string | number;
  title: string;
  content: string;
  excerpt: string;
  category: string;
  category_tone: 'peach' | 'neutral';
  scope_tag?: string;
  scope_tone?: 'mint' | 'neutral';
  author: string;
  time_short: string;
  time_full: string;
  target_semester?: number | string | null;
  filter_group: 'exams' | 'department';
  is_unread_default?: boolean;
  attachment?: NoticeAttachment;
  is_fallback?: boolean;
}

const FALLBACK_NOTICES: NoticeItem[] = [
  {
    id: 'n-1',
    title: 'Mid-Term Timetable Released for Semester 1 CS',
    excerpt: 'Department of Computer Science · Exams run Jan 12–16 across Academic Block A and B.',
    content:
      'The Semester 1 Computer Science mid-term examinations will be held from January 12 to January 16, 2027. Morning sessions begin promptly at 10:00 AM.\n\nPlease carry your student ID card and report to your assigned hall 15 minutes before the exam starts. Seating allocations are included in the attached circular.',
    category: 'Exam Schedule',
    category_tone: 'peach',
    scope_tag: 'SEM 1 CS',
    scope_tone: 'mint',
    author: 'Department of Computer Science',
    time_short: 'Today · 9:45 AM',
    time_full: 'Today, 9:45 AM',
    filter_group: 'exams',
    is_unread_default: true,
    attachment: {
      name: 'Sem1_MidTerm_Timetable_2027.pdf',
      size: '640 KB',
      label: 'Official Circular',
    },
    is_fallback: true,
  },
  {
    id: 'n-2',
    title: 'CS402 Systems Lab 2 Relocation for Friday Session',
    excerpt: 'Prof. A. Nair · Moved to Academic Block C, Lab 104 due to scheduled server maintenance.',
    content:
      'This Friday afternoon CS402 Operating Systems Lab session has been temporarily moved from Systems Lab 2 to Academic Block C, Lab 104 while scheduled rack maintenance is completed.\n\nYour existing workstation credentials and home directories are synced automatically.',
    category: 'Classroom Update',
    category_tone: 'neutral',
    scope_tag: 'CS402',
    scope_tone: 'mint',
    author: 'Prof. A. Nair',
    time_short: 'Yesterday · 4:15 PM',
    time_full: 'Yesterday, 4:15 PM',
    filter_group: 'department',
    is_unread_default: true,
    is_fallback: true,
  },
  {
    id: 'n-3',
    title: 'CS401 Quiz 1 Syllabus & Allowed Reference Sheet',
    excerpt: 'Prof. R. Kulkarni · Covers Divide & Conquer and Greedy Proofs; one A4 sheet permitted.',
    content:
      'Quiz 1 for Design & Analysis of Algorithms (CS401) is scheduled for next Tuesday at 10:00 AM in Block B, Room 302.\n\nThe quiz covers Master Theorem, Divide & Conquer recurrences, and Greedy Proof techniques. One handwritten single-sided A4 reference sheet is permitted.',
    category: 'Exam',
    category_tone: 'neutral',
    scope_tag: 'CS401',
    scope_tone: 'mint',
    author: 'Prof. R. Kulkarni',
    time_short: 'Dec 29',
    time_full: 'Dec 29, 2026',
    filter_group: 'exams',
    is_unread_default: false,
    is_fallback: true,
  },
  {
    id: 'n-4',
    title: 'Winter Hackathon & IEEE Student Chapter Registrations',
    excerpt: 'CS Student Council · Team registration (2–4 members) closes Jan 5 at 6:00 PM.',
    content:
      'Registration is now open for the Annual CampusFlow Winter Hackathon hosted jointly with the IEEE Student Chapter.\n\nTeams of 2–4 students across all semesters may register before January 5, 6:00 PM. Mentorship sessions and project starter kits will be announced on the portal.',
    category: 'Department',
    category_tone: 'neutral',
    author: 'CS Student Council',
    time_short: 'Dec 27',
    time_full: 'Dec 27, 2026',
    filter_group: 'department',
    is_unread_default: false,
    is_fallback: true,
  },
  {
    id: 'n-5',
    title: 'Extended Quiet Study Room Hours for Mid-Term Prep',
    excerpt: 'CS Central Library · Study pods remain open until 11:00 PM starting Jan 4.',
    content:
      'Starting January 4 through the end of the mid-term examination window, the CS Central Library quiet study rooms and group pods will remain open until 11:00 PM daily.\n\nAdvance booking is recommended through the Classrooms desk during peak evening hours.',
    category: 'Library',
    category_tone: 'neutral',
    author: 'CS Central Library',
    time_short: 'Dec 24',
    time_full: 'Dec 24, 2026',
    filter_group: 'department',
    is_unread_default: false,
    is_fallback: true,
  },
];

function formatNoticeTimes(iso?: string): { short: string; full: string } {
  if (!iso) return { short: 'Recent', full: 'Recently issued' };
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (diffDays === 0 && d.getDate() === now.getDate()) {
      return { short: `Today · ${timeStr}`, full: `Today, ${timeStr}` };
    }
    if (diffDays <= 1) {
      return { short: `Yesterday · ${timeStr}`, full: `Yesterday, ${timeStr}` };
    }
    const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { short: dateStr, full: `${dateStr}, ${d.getFullYear()}` };
  } catch {
    return { short: 'Recent', full: 'Recently issued' };
  }
}

function mapBackendNotice(n: any): NoticeItem {
  const hay = `${n.title || ''} ${n.content || ''} ${n.category || ''}`.toLowerCase();
  const isExam =
    hay.includes('exam') ||
    hay.includes('mid-term') ||
    hay.includes('midterm') ||
    hay.includes('quiz') ||
    hay.includes('timetable') ||
    hay.includes('schedule');
  const times = formatNoticeTimes(n.created_at);
  const author = n.author_name || n.posted_by || 'Department of Computer Science';
  const rawContent = (n.content || '').trim();
  const firstLine = rawContent.split('\n')[0] || '';
  const excerptBody = firstLine.length > 96 ? `${firstLine.slice(0, 96)}...` : firstLine;

  return {
    id: n.id,
    title: n.title || 'Untitled Notice',
    content: rawContent,
    excerpt: `${author} · ${excerptBody || 'Click to read full announcement.'}`,
    category: n.category || (isExam ? 'Exam Schedule' : 'Department'),
    category_tone: isExam ? 'peach' : 'neutral',
    scope_tag: n.target_semester ? `SEM ${n.target_semester}` : 'ALL SEMS',
    scope_tone: n.target_semester ? 'mint' : 'neutral',
    author,
    time_short: times.short,
    time_full: times.full,
    target_semester: n.target_semester,
    filter_group: isExam ? 'exams' : 'department',
    is_unread_default: !n.is_read && !n.dismissed,
  };
}

export default function Notices() {
  const { isAuthorized, isLoading } = useRoleGuard(['student', 'faculty', 'admin']);
  const { user } = useAuth();
  const isFaculty = Boolean(user?.role && user.role.toLowerCase() !== 'student');
  const registeredSem = Number(user?.sem || user?.semester || 1);
  const branchShort = (user?.branch || user?.department || 'CS')
    .toString()
    .slice(0, 6)
    .toUpperCase();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<NoticeFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | number | null>(null);
  const [readIds, setReadIds] = useState<Array<string | number>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [noticeData, setNoticeData] = useState({ title: '', content: '', target_semester: '' });
  const detailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('campusflow_read_notices');
      if (saved) setReadIds(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  const { data: rawNotices, isLoading: noticesLoading } = useQuery({
    queryKey: ['notices'],
    queryFn: async () => {
      const res = await api.get('/notice/api/notices/');
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.post('/notice/api/notices/', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['navbarNoticeCount'] });
      toast.success('Notice posted successfully');
      setIsModalOpen(false);
      setNoticeData({ title: '', content: '', target_semester: '' });
    },
    onError: () => {
      toast.error('Failed to post notice');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => api.delete(`/notice/api/notices/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['navbarNoticeCount'] });
      setSelectedId(null);
      toast.success('Notice deleted');
    },
    onError: () => {
      toast.error('Failed to delete notice');
    },
  });

  const dismissMutation = useMutation({
    mutationFn: (id: string | number) => api.post(`/notice/api/notices/${id}/dismiss/`),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      markIdReadLocally(id);
      toast.success('Notice marked as read');
    },
    onError: (_err, id) => {
      markIdReadLocally(id);
      toast.success('Notice marked as read');
    },
  });

  const markIdReadLocally = (id: string | number) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem('campusflow_read_notices', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  if (isLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#f5f7f6] flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#064e34] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const backendArray = Array.isArray(rawNotices)
    ? rawNotices
    : Array.isArray(rawNotices?.results)
    ? rawNotices.results
    : [];

  const allNotices: NoticeItem[] =
    backendArray.length > 0
      ? backendArray.map(mapBackendNotice)
      : FALLBACK_NOTICES.map((n) =>
          n.scope_tag === 'SEM 1 CS'
            ? {
                ...n,
                scope_tag: `SEM ${registeredSem} ${branchShort}`,
                title: n.title.replace('Semester 1 CS', `Semester ${registeredSem} ${branchShort}`),
              }
            : n
        );

  const isUnread = (n: NoticeItem) => Boolean(n.is_unread_default && !readIds.includes(n.id));
  const unreadCount = allNotices.filter(isUnread).length;

  const filteredNotices = allNotices.filter((n) => {
    if (filter === 'unread' && !isUnread(n)) return false;
    if (filter === 'exams' && n.filter_group !== 'exams') return false;
    if (filter === 'department' && n.filter_group !== 'department') return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.author.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        (n.scope_tag || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeNotice =
    filteredNotices.find((n) => n.id === selectedId) || filteredNotices[0] || null;

  const handleMarkAsRead = (notice: NoticeItem) => {
    if (notice.is_fallback) {
      markIdReadLocally(notice.id);
      toast.success('Notice marked as read');
      return;
    }
    dismissMutation.mutate(notice.id);
  };

  const handleShare = async (notice: NoticeItem) => {
    const text = `${notice.title}\n\n${notice.content}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Notice copied to clipboard');
    } catch {
      toast.success('Ready to share notice');
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-[#111b17] font-sans pb-20 md:pb-12">
      <Navbar
        searchValue={search}
        onSearchChange={setSearch}
        noticeCount={unreadCount > 0 ? unreadCount : backendArray.length}
      />
      <Toaster position="top-right" />

      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-7">
        {/* ── Header Row ───────────────────────────────────────────── */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#111b17] leading-tight">
            Notices
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Filter Tabs */}
            <div className="bg-[#eef1ef] p-1 rounded-xl inline-flex items-center gap-0.5 flex-wrap">
              {(
                [
                  { id: 'all', label: `All (${allNotices.length})` },
                  { id: 'unread', label: `Unread (${unreadCount})` },
                  { id: 'exams', label: 'Exams' },
                  { id: 'department', label: 'Department' },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-[12.5px] transition-all whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#111b17] font-semibold shadow-[0_1px_2px_rgba(16,24,20,0.08)]'
                        : 'text-[#55635d] font-medium hover:text-[#111b17]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {isFaculty && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-[#064e34] hover:bg-[#053e29] text-white px-4 py-2 rounded-xl text-[13px] font-semibold transition shrink-0"
              >
                <Plus size={15} />
                <span>Post Notice</span>
              </button>
            )}
          </div>
        </header>

        {/* ── Main 2-Column Content Grid ───────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] gap-6 lg:gap-7 items-start">
          {/* ── Left Column: Notice Cards ──────────────────────────── */}
          <section className="space-y-3.5">
            {noticesLoading && backendArray.length === 0 ? (
              <div className="space-y-3.5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-white border border-[#e3e9e5] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredNotices.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e3e9e5] p-12 text-center space-y-2">
                <Bell size={26} className="mx-auto text-[#7a8983]" />
                <p className="text-[15px] font-bold text-[#111b17]">No notices found</p>
                <p className="text-[13px] text-[#55635d]">
                  {filter === 'unread'
                    ? "You're all caught up on campus announcements."
                    : 'No announcements match this filter right now.'}
                </p>
                {filter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setFilter('all')}
                    className="mt-2 inline-flex items-center px-4 py-2 rounded-xl bg-[#064e34] text-white text-xs font-semibold"
                  >
                    View all notices
                  </button>
                )}
              </div>
            ) : (
              filteredNotices.map((notice) => {
                const isSelected = activeNotice?.id === notice.id;
                const unread = isUnread(notice);

                return (
                  <article
                    key={notice.id}
                    onClick={() => {
                      setSelectedId(notice.id);
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }}
                    className={`bg-white rounded-2xl border p-5 sm:p-6 transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'border-[#3a6c57] shadow-[0_3px_12px_rgba(6,78,52,0.08)]'
                        : 'border-[#e3e9e5] hover:border-[#a6c8b9] shadow-[0_1px_2px_rgba(16,24,20,0.02)]'
                    }`}
                  >
                    {/* Top Row: Badges & Timestamp */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {unread && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#c77832] shrink-0"
                            title="Unread"
                          />
                        )}
                        {notice.scope_tag && (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                              notice.scope_tone === 'mint'
                                ? 'bg-[#cfe3da] text-[#064e34]'
                                : 'bg-[#eef1ef] text-[#45544e]'
                            }`}
                          >
                            {notice.scope_tag}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                            notice.category_tone === 'peach'
                              ? 'bg-[#f6eae2] text-[#7a4a2a]'
                              : 'bg-[#eef1ef] text-[#45544e]'
                          }`}
                        >
                          {notice.category}
                        </span>
                      </div>

                      <span className="font-mono text-[11.5px] font-medium text-[#4c5b55]">
                        {notice.time_short}
                      </span>
                    </div>

                    {/* Title & Excerpt */}
                    <h2 className="text-[17px] sm:text-[18px] font-bold text-[#111b17] tracking-tight mt-2.5 leading-snug">
                      {notice.title}
                    </h2>
                    <p className="text-[13px] text-[#55635d] leading-relaxed mt-1">
                      {notice.excerpt}
                    </p>
                  </article>
                );
              })
            )}
          </section>

          {/* ── Right Column: Sticky Reader & Department Card ──────── */}
          <aside ref={detailRef} className="space-y-4 lg:sticky lg:top-6 scroll-mt-6">
            {activeNotice && (
              <section className="bg-white rounded-2xl border border-[#e3e9e5] p-5 sm:p-6 shadow-[0_1px_3px_rgba(16,24,20,0.03)]">
                {/* Reader Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#55635d]">
                      {activeNotice.category}
                      {activeNotice.scope_tag ? ` · ${activeNotice.scope_tag}` : ''}
                    </p>
                    <h2 className="text-[19px] font-bold text-[#111b17] tracking-tight leading-snug mt-1.5">
                      {activeNotice.title}
                    </h2>
                    <p className="text-[12px] text-[#55635d] mt-1.5">
                      Issued by {activeNotice.author} · {activeNotice.time_full}
                    </p>
                  </div>

                  <div className="w-11 h-11 rounded-xl bg-[#f7ece3] border border-[#ecd9c8] text-[#b4532a] flex items-center justify-center shrink-0">
                    <Megaphone size={19} strokeWidth={1.85} />
                  </div>
                </div>

                {/* Body Content Box */}
                <div className="mt-4 rounded-xl bg-[#f4f6f5] border border-[#e6ece8] p-4 text-[13.5px] text-[#283630] leading-relaxed whitespace-pre-wrap">
                  {activeNotice.content}
                </div>

                {/* Optional Circular PDF Attachment */}
                {activeNotice.attachment && (
                  <button
                    type="button"
                    onClick={() =>
                      activeNotice.attachment?.url
                        ? window.open(activeNotice.attachment.url, '_blank')
                        : toast.success(`Downloading ${activeNotice.attachment?.name}...`)
                    }
                    className="w-full mt-3.5 rounded-xl bg-[#f4f6f5] border border-[#e6ece8] hover:border-[#a8cbba] px-3.5 py-3 flex items-center justify-between gap-3 text-left transition group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#d8ebe2] text-[#064e34] flex items-center justify-center shrink-0">
                        <FileText size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[12.5px] font-bold text-[#111b17] truncate">
                          {activeNotice.attachment.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#55635d]">
                          {activeNotice.attachment.size} · {activeNotice.attachment.label}
                        </p>
                      </div>
                    </div>
                    <Download
                      size={16}
                      className="text-[#35463f] group-hover:text-[#064e34] shrink-0"
                    />
                  </button>
                )}

                {/* Action Buttons */}
                <div className="mt-4 flex items-center gap-2.5">
                  {isFaculty && !activeNotice.is_fallback ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this notice?')) {
                          deleteMutation.mutate(activeNotice.id);
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white py-2.5 px-4 rounded-xl text-[13.5px] font-semibold transition"
                    >
                      <Trash2 size={15} />
                      <span>Delete Notice</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(activeNotice)}
                      disabled={!isUnread(activeNotice)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-[13.5px] font-semibold transition ${
                        isUnread(activeNotice)
                          ? 'bg-[#064e34] hover:bg-[#053e29] text-white'
                          : 'bg-[#cfe3da] text-[#064e34] cursor-default'
                      }`}
                    >
                      <CheckCheck size={15} />
                      <span>{isUnread(activeNotice) ? 'Mark as Read' : 'Read'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleShare(activeNotice)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#e6f0eb] border border-[#d3e5dc] text-[#173026] hover:border-[#a8cbba] text-[13px] font-semibold transition shrink-0"
                  >
                    <Share2 size={14} />
                    <span>Share</span>
                  </button>
                </div>
              </section>
            )}

            {/* Department Info Card */}
            <section className="bg-white rounded-2xl border border-[#e3e9e5] p-4 shadow-[0_1px_3px_rgba(16,24,20,0.03)]">
              <div className="rounded-xl bg-[#f7f9f8] border border-[#e8ece9] p-3.5 flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-white border border-[#e3e9e5] flex items-center justify-center overflow-hidden shrink-0">
                  <DashboardCreature variant="hoodie-peeking" size="sm" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-[#111b17] leading-tight">
                    {branchShort} Department · Sem {registeredSem}
                  </p>
                  <p className="text-[12px] text-[#55635d] mt-0.5">
                    Academic Block A &amp; B · Exam Circulars
                  </p>
                </div>
              </div>
            </section>
          </aside>
        </div>

        {/* ── Post Notice Modal (Faculty) ──────────────────────────── */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-[#111b17]/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white w-full max-w-lg p-6 sm:p-7 rounded-2xl relative border border-[#e3e9e5] shadow-2xl my-8">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 text-[#697872] hover:text-[#111b17] hover:bg-[#f4f6f5] p-2 rounded-xl transition"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-[#e6f0eb] text-[#064e34] flex items-center justify-center">
                  <Megaphone size={19} />
                </div>
                <div>
                  <h2 className="text-[18px] font-bold text-[#111b17]">Post Announcement</h2>
                  <p className="text-xs text-[#55635d]">
                    Publish a campus-wide or semester-targeted circular
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createMutation.mutate(noticeData);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-[11.5px] font-bold uppercase tracking-wider text-[#35463f] mb-1.5">
                    Notice Title *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Midterm Examination Schedule Announcement"
                    className="w-full bg-[#f5f7f6] border border-[#e0e6e2] rounded-xl px-4 py-2.5 text-sm text-[#111b17] placeholder-[#6b7a73] focus:outline-none focus:border-[#064e34] focus:bg-white transition"
                    value={noticeData.title}
                    onChange={(e) => setNoticeData({ ...noticeData, title: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] font-bold uppercase tracking-wider text-[#35463f] mb-1.5">
                    Target Semester (Optional)
                  </label>
                  <select
                    className="w-full bg-[#f5f7f6] border border-[#e0e6e2] rounded-xl px-4 py-2.5 text-sm text-[#111b17] focus:outline-none focus:border-[#064e34] focus:bg-white transition"
                    value={noticeData.target_semester}
                    onChange={(e) =>
                      setNoticeData({ ...noticeData, target_semester: e.target.value })
                    }
                  >
                    <option value="">All Semesters (General Broadcast)</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11.5px] font-bold uppercase tracking-wider text-[#35463f] mb-1.5">
                    Notice Content *
                  </label>
                  <textarea
                    required
                    rows={5}
                    placeholder="Enter full announcement details, deadlines, and instructions..."
                    className="w-full bg-[#f5f7f6] border border-[#e0e6e2] rounded-xl px-4 py-2.5 text-sm text-[#111b17] placeholder-[#6b7a73] focus:outline-none focus:border-[#064e34] focus:bg-white transition"
                    value={noticeData.content}
                    onChange={(e) => setNoticeData({ ...noticeData, content: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="w-full bg-[#064e34] hover:bg-[#053e29] text-white rounded-xl py-3 font-semibold transition disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Publishing...
                    </>
                  ) : (
                    'Publish Notice'
                  )}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
