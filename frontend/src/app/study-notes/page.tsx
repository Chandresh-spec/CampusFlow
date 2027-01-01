'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Eye,
  Download,
  ExternalLink,
  Bookmark,
  ArrowRight,
  FileText,
  FileArchive,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../lib/api';
import Navbar from '../../components/Navbar';
import DashboardCreature from '../../components/DashboardCreatures';
import { formatFileSize } from '../../lib/utils';

interface StudyResource {
  id: number | string;
  title: string;
  subject_id?: number;
  subject_code: string;
  subject_name?: string;
  category: string;
  faculty_name: string;
  summary: string;
  slides_or_pages: string;
  size_label: string;
  date_label: string;
  updated_label: string;
  file_type: string;
  topics: string[];
  reference_url?: string;
  s3_url?: string;
  is_fallback?: boolean;
}

const FALLBACK_RESOURCES: StudyResource[] = [
  {
    id: 'sn-1',
    subject_code: 'CS401',
    subject_name: 'Design & Analysis of Algorithms',
    category: 'Lecture Slides',
    title: 'Lecture 09: Dynamic Programming & Memoization',
    faculty_name: 'Prof. R. Kulkarni',
    summary: '28 slides covering optimal substructure, 0/1 knapsack, and LCS.',
    slides_or_pages: '28 Slides',
    size_label: '2.4 MB',
    date_label: 'Oct 18',
    updated_label: 'Updated Oct 18',
    file_type: 'PDF',
    topics: [
      'Optimal substructure and overlapping subproblems',
      'Top-down memoization vs. bottom-up tabulation',
      '0/1 Knapsack recurrence and space optimization',
      'Longest Common Subsequence (LCS) traceback',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-2',
    subject_code: 'CS402',
    subject_name: 'Operating Systems',
    category: 'Lab Handout',
    title: 'Lab 02: POSIX Threads & Mutex Synchronization',
    faculty_name: 'Prof. A. Nair',
    summary: 'Starter C code, race condition exercises, and deadlock prevention checklist.',
    slides_or_pages: '14 Pages',
    size_label: '1.1 MB',
    date_label: 'Oct 16',
    updated_label: 'Updated Oct 16',
    file_type: 'PDF',
    topics: [
      'Creating and joining POSIX threads with pthread_create',
      'Identifying critical sections and race conditions',
      'Protecting shared buffers with mutex locks and condition variables',
      'Deadlock prevention ordering checklist for multi-resource tasks',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-3',
    subject_code: 'CS403',
    subject_name: 'Database Management Systems',
    category: 'Lecture Slides',
    title: 'Unit 3: B+ Tree Indexing & Query Execution Plans',
    faculty_name: 'Prof. S. Iyer',
    summary: 'Balanced tree node splits, clustered vs. unclustered indexes, and cost estimation.',
    slides_or_pages: '34 Slides',
    size_label: '3.0 MB',
    date_label: 'Oct 14',
    updated_label: 'Updated Oct 14',
    file_type: 'PDF',
    topics: [
      'B+ Tree leaf linking and range-scan performance',
      'Node splitting and redistribution on insertion/deletion',
      'Clustered vs. unclustered secondary index tradeoffs',
      'Reading EXPLAIN query execution plans and join costs',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-4',
    subject_code: 'CS401',
    subject_name: 'Design & Analysis of Algorithms',
    category: 'Exam Archive',
    title: '2025 Mid-Term Question Paper & Annotated Solutions',
    faculty_name: 'Prof. R. Kulkarni',
    summary: 'Full worked proofs for Master Theorem, Huffman coding, and Dijkstra.',
    slides_or_pages: '12 Pages',
    size_label: '1.8 MB',
    date_label: '2025 Paper',
    updated_label: '2025 Archive',
    file_type: 'PDF',
    topics: [
      'Master Theorem cases with edge-case asymptotic bounds',
      'Optimality proof for Huffman prefix-free coding trees',
      "Dijkstra's shortest path dry-run and complexity derivation",
      'Scoring rubric and common exam pitfalls annotated by faculty',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-5',
    subject_code: 'CS402',
    subject_name: 'Operating Systems',
    category: 'Lecture Slides',
    title: 'Lecture 07: Virtual Memory, Paging & TLB Optimization',
    faculty_name: 'Prof. A. Nair',
    summary: 'Multi-level page tables, TLB hit ratios, and page replacement algorithms.',
    slides_or_pages: '31 Slides',
    size_label: '2.2 MB',
    date_label: 'Oct 11',
    updated_label: 'Updated Oct 11',
    file_type: 'PDF',
    topics: [
      'Logical to physical address translation with multi-level page tables',
      'Effective memory access time (EMAT) and TLB hit-ratio math',
      'FIFO, LRU, and Clock page replacement comparisons',
      'Thrashing causes and working-set window sizing',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-6',
    subject_code: 'CS403',
    subject_name: 'Database Management Systems',
    category: 'Lab Handout',
    title: 'Lab 03: SQL Transactions, Isolation Levels & Deadlocks',
    faculty_name: 'Prof. S. Iyer',
    summary: 'Hands-on PostgreSQL exercises for serializability, MVCC, and locking.',
    slides_or_pages: '16 Pages',
    size_label: '1.4 MB',
    date_label: 'Oct 08',
    updated_label: 'Updated Oct 08',
    file_type: 'PDF',
    topics: [
      'ACID properties tested with concurrent PostgreSQL sessions',
      'Dirty reads, non-repeatable reads, and phantom anomalies',
      'Two-phase locking (2PL) and wait-for graph cycle detection',
      'Tuning isolation levels for read-heavy vs. write-heavy workloads',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-7',
    subject_code: 'CS401',
    subject_name: 'Design & Analysis of Algorithms',
    category: 'Lecture Slides',
    title: 'Lecture 06: Greedy Algorithms & Minimum Spanning Trees',
    faculty_name: 'Prof. R. Kulkarni',
    summary: 'Kruskal, Prim, union-find with path compression, and cut property proofs.',
    slides_or_pages: '26 Slides',
    size_label: '2.0 MB',
    date_label: 'Oct 04',
    updated_label: 'Updated Oct 04',
    file_type: 'PDF',
    topics: [
      'Greedy-choice property and exchange argument templates',
      'Safe-edge theorem and MST cut property proof',
      'Disjoint-set union by rank with path compression',
      'Comparing Kruskal vs. Prim complexity on sparse and dense graphs',
    ],
    is_fallback: true,
  },
  {
    id: 'sn-8',
    subject_code: 'CS403',
    subject_name: 'Database Management Systems',
    category: 'Exam Archive',
    title: '2024 Final Examination Paper & Normalization Key',
    faculty_name: 'Prof. S. Iyer',
    summary: 'Solved ER modeling, BCNF decomposition, and relational algebra queries.',
    slides_or_pages: '15 Pages',
    size_label: '1.9 MB',
    date_label: '2024 Paper',
    updated_label: '2024 Archive',
    file_type: 'PDF',
    topics: [
      'Lossless join and dependency-preserving 3NF/BCNF decomposition',
      'Canonical cover computation for functional dependencies',
      'Complex relational algebra and nested SQL equivalence queries',
      'Marked sample answers with partial-credit breakdown',
    ],
    is_fallback: true,
  },
];

const ITEMS_PER_PAGE = 4;

function inferCategory(r: any): string {
  const hay = `${r.title || ''} ${r.description || ''} ${r.file_type || ''}`.toLowerCase();
  if (hay.includes('exam') || hay.includes('paper') || hay.includes('mid-term') || hay.includes('final') || hay.includes('question')) {
    return 'Exam Archive';
  }
  if (hay.includes('lab') || hay.includes('handout') || hay.includes('manual') || hay.includes('assignment')) {
    return 'Lab Handout';
  }
  return 'Lecture Slides';
}

function formatShortDate(iso?: string): string {
  if (!iso) return 'Recent';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

function mapBackendResource(r: any): StudyResource {
  const category = inferCategory(r);
  const dateLabel = formatShortDate(r.created_at);
  const sizeLabel = r.file_size ? formatFileSize(r.file_size) : '1.2 MB';
  const fileType = (r.file_type || 'PDF').toString().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'PDF';
  const description = (r.description || '').trim();
  const parsedTopics = description
    ? description
        .split(/[.;\n•]+/)
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 6)
        .slice(0, 4)
    : [];

  return {
    id: r.id,
    subject_id: r.subject_id,
    subject_code: r.subject_code || 'GEN',
    subject_name: r.subject_name || 'Course Material',
    category,
    title: r.title || 'Untitled Study Note',
    faculty_name: r.faculty_name || 'Department Faculty',
    summary:
      description ||
      `${r.subject_name || 'Course'} ${category.toLowerCase()} prepared for semester revision and lecture follow-along.`,
    slides_or_pages: fileType === 'PPT' || fileType === 'PPTX' ? 'Slides' : 'Document',
    size_label: sizeLabel,
    date_label: dateLabel,
    updated_label: `Updated ${dateLabel}`,
    file_type: fileType,
    topics:
      parsedTopics.length >= 2
        ? parsedTopics
        : [
            `Core syllabus concepts for ${r.subject_name || r.subject_code || 'this course'}`,
            'Worked examples and step-by-step derivations',
            'Exam-focused key definitions and summary notes',
            'Recommended practice problems and review checklist',
          ],
    reference_url: r.reference_url,
    s3_url: r.s3_url,
  };
}

function getCategoryBadgeClasses(category: string, isSelected: boolean): string {
  if (isSelected && category === 'Lecture Slides') {
    return 'bg-[#f6eae2] text-[#7a4a2a]';
  }
  if (category === 'Lab Handout') {
    return 'bg-[#eef1ef] text-[#45544e]';
  }
  if (category === 'Exam Archive') {
    return 'bg-[#eef1ef] text-[#45544e]';
  }
  return 'bg-[#eef1ef] text-[#45544e]';
}

export default function StudyNotesPage() {
  const { isAuthorized, isLoading } = useRoleGuard(['student', 'faculty', 'admin']);
  const { user } = useAuth();
  const registeredSem = Number(user?.sem || user?.semester || 1);

  const [search, setSearch] = useState('');
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string>('ALL');
  const [examOnly, setExamOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | number | null>(null);
  const [savedIds, setSavedIds] = useState<Array<string | number>>([]);
  const previewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSubjectCode, examOnly, search]);

  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem('campusflow_saved_notes');
      if (savedRaw) setSavedIds(JSON.parse(savedRaw));
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q');
      const sub = params.get('subject');
      const cat = params.get('category');
      if (q) setSearch(q);
      if (sub) setSelectedSubjectCode(sub.toUpperCase());
      if (cat === 'exam') setExamOnly(true);
    } catch {
      // ignore storage/URL errors
    }
  }, []);

  const { data: dashboardData, isLoading: dataLoading } = useQuery({
    queryKey: ['studyNotesLibrary', registeredSem, search],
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

  if (isLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#f5f7f6] flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#064e34] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const rawBackendResources = Array.isArray(dashboardData)
    ? dashboardData
    : dashboardData?.resources || dashboardData?.recent_resources || [];

  const allResources: StudyResource[] =
    rawBackendResources.length > 0
      ? rawBackendResources.map(mapBackendResource)
      : FALLBACK_RESOURCES;

  const subjectCodesFromBackend = Array.isArray(dashboardData?.subjects)
    ? dashboardData.subjects
        .map((s: any) => (s.sub_code || '').toUpperCase())
        .filter(Boolean)
    : [];

  const subjectCodes = Array.from(
    new Set([
      ...subjectCodesFromBackend,
      ...allResources.map((r) => (r.subject_code || '').toUpperCase()).filter(Boolean),
    ])
  ).slice(0, 5);

  const filteredResources = allResources.filter((r) => {
    if (examOnly && r.category !== 'Exam Archive') return false;
    if (selectedSubjectCode !== 'ALL' && r.subject_code.toUpperCase() !== selectedSubjectCode) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.subject_code.toLowerCase().includes(q) ||
        (r.subject_name || '').toLowerCase().includes(q) ||
        r.faculty_name.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredResources.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedResources = filteredResources.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const activeResource =
    filteredResources.find((r) => r.id === selectedId) ||
    paginatedResources[0] ||
    filteredResources[0] ||
    null;

  const toggleSave = (id: string | number) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem('campusflow_saved_notes', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      toast.success(exists ? 'Removed from saved notes' : 'Saved to your library');
      return next;
    });
  };

  const handleDownload = async (resItem: StudyResource) => {
    if (resItem.is_fallback) {
      toast.success(`Downloading ${resItem.title}.pdf`);
      return;
    }
    if (
      resItem.reference_url &&
      resItem.reference_url.startsWith('http') &&
      !resItem.reference_url.includes('Expires=')
    ) {
      window.open(resItem.reference_url, '_blank');
      return;
    }
    if (resItem.s3_url && resItem.s3_url.startsWith('http')) {
      window.open(resItem.s3_url, '_blank');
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

  const isSaved = activeResource ? savedIds.includes(activeResource.id) : false;
  const totalFilesCount = rawBackendResources.length > 0 ? rawBackendResources.length : 24;

  const peerSubText =
    subjectCodes.length >= 2
      ? `Reviewing ${subjectCodes[0]} & ${subjectCodes[1]} lecture slides together`
      : 'Reviewing semester lecture slides together';

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-[#111b17] flex flex-col font-sans pb-20 md:pb-12">
      <Navbar searchValue={search} onSearchChange={setSearch} />
      <Toaster position="top-right" />

      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-7 flex-1">
        {/* ── Page Header ──────────────────────────────────────────── */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#111b17] leading-tight">
            Study Notes
          </h1>

          {examOnly && (
            <button
              type="button"
              onClick={() => setExamOnly(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#cfe3da] text-[#064e34] text-[12px] font-semibold"
            >
              <span>Exam Archive</span>
              <X size={13} />
            </button>
          )}
        </header>

        {/* ── Main 2-Column Layout ─────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] gap-6 lg:gap-7 items-start">
          {/* ── Left Column: Resource Cards ────────────────────────── */}
          <section className="space-y-4">
            {dataLoading && rawBackendResources.length === 0 ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-36 rounded-2xl bg-white border border-[#e3e9e5] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredResources.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e3e9e5] p-10 text-center space-y-2">
                <FileText size={28} className="mx-auto text-[#7a8983]" />
                <p className="text-[15px] font-bold text-[#111b17]">No study notes found</p>
                <p className="text-[13px] text-[#55635d]">
                  Try clearing your search filter or switching to All Subjects.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedSubjectCode('ALL');
                    setExamOnly(false);
                  }}
                  className="mt-2 inline-flex items-center px-4 py-2 rounded-xl bg-[#064e34] text-white text-xs font-semibold"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                {paginatedResources.map((item) => {
                  const isSelected = activeResource?.id === item.id;

                  return (
                    <article
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                          previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                      }}
                      className={`bg-white rounded-2xl border p-5 sm:p-6 transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? 'border-[#3a6c57] shadow-[0_3px_12px_rgba(6,78,52,0.08)]'
                          : 'border-[#e3e9e5] hover:border-[#a6c8b9] shadow-[0_1px_2px_rgba(16,24,20,0.02)]'
                      }`}
                    >
                      {/* Title & Date/Size */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h2 className="text-[17.5px] sm:text-[18.5px] font-bold text-[#111b17] tracking-tight leading-snug min-w-0 flex-1">
                          {item.title}
                        </h2>

                        <span className="font-mono text-[11.5px] font-medium text-[#4c5b55] shrink-0 pt-1">
                          {item.date_label} · {item.size_label}
                        </span>
                      </div>

                      {/* Footer Action Row */}
                      <div className="mt-4 pt-3.5 border-t border-[#eef2ef] flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(item.id);
                            previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                          }}
                          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#064e34] hover:text-[#043a26] transition"
                        >
                          <Eye size={14} strokeWidth={2} />
                          <span>Preview Summary</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(item);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eef1ef] hover:bg-[#cfe3da] text-[#1f2e27] hover:text-[#064e34] font-mono text-[12px] font-semibold transition"
                        >
                          <Download size={13} />
                          <span>{item.file_type}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}

                {/* Pagination Bar */}
                <nav
                  aria-label="Study notes pagination"
                  className="pt-2 flex items-center justify-end gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    disabled={safePage === 1}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#e3e9e5] text-[12.5px] font-semibold text-[#2c3a34] hover:border-[#064e34]/40 hover:text-[#064e34] disabled:opacity-45 disabled:cursor-not-allowed transition"
                  >
                    <ChevronLeft size={14} />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                    const active = pageNum === safePage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => {
                          setCurrentPage(pageNum);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        aria-current={active ? 'page' : undefined}
                        className={`min-w-[34px] h-[34px] px-2 rounded-xl text-[12.5px] font-mono font-semibold transition border ${
                          active
                            ? 'bg-[#064e34] border-[#064e34] text-white'
                            : 'bg-white border-[#e3e9e5] text-[#35463f] hover:border-[#064e34]/40 hover:text-[#064e34]'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    disabled={safePage === totalPages}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#e3e9e5] text-[12.5px] font-semibold text-[#2c3a34] hover:border-[#064e34]/40 hover:text-[#064e34] disabled:opacity-45 disabled:cursor-not-allowed transition"
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </nav>
              </>
            )}
          </section>

          {/* ── Right Column: Sticky Preview Pane & Quick Links ─────── */}
          <aside ref={previewRef} className="space-y-4 lg:sticky lg:top-6 scroll-mt-6">
            {/* Active Summary Preview Card */}
            {activeResource && (
              <section className="bg-white rounded-2xl border border-[#e3e9e5] p-5 sm:p-6 shadow-[0_1px_3px_rgba(16,24,20,0.03)]">
                <div className="min-w-0">
                  <h2 className="text-[19px] font-bold text-[#111b17] tracking-tight leading-snug">
                    {activeResource.title}
                  </h2>
                  <p className="text-[12px] text-[#55635d] mt-1.5">
                    {activeResource.faculty_name} · {activeResource.slides_or_pages} ·{' '}
                    {activeResource.size_label} · {activeResource.updated_label}
                  </p>
                </div>

                {/* Key Topics Covered Box */}
                <div className="mt-4 rounded-xl bg-[#f4f6f5] border border-[#e6ece8] p-4">
                  <h3 className="text-[13px] font-bold text-[#18251f] mb-2.5">
                    Key Topics Covered
                  </h3>
                  <ul className="space-y-2 text-[13px] text-[#35463f]">
                    {activeResource.topics.map((topic, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3a4a43] mt-1.5 shrink-0" />
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDownload(activeResource)}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-[#064e34] hover:bg-[#053e29] text-white py-2.5 px-4 rounded-xl text-[13.5px] font-semibold transition"
                  >
                    <ExternalLink size={15} />
                    <span>Open Full {activeResource.file_type}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleSave(activeResource.id)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl border text-[13px] font-semibold transition shrink-0 ${
                      isSaved
                        ? 'bg-[#cfe3da] border-[#a8cbba] text-[#064e34]'
                        : 'bg-[#e6f0eb] border-[#d3e5dc] text-[#173026] hover:border-[#a8cbba]'
                    }`}
                  >
                    <Bookmark size={14} className={isSaved ? 'fill-[#064e34]' : ''} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </section>
            )}

            {/* Peer Study Sessions Card */}
            <Link
              href="/classroom"
              className="block bg-white rounded-2xl border border-[#e3e9e5] hover:border-[#a6c8b9] p-4 sm:p-5 shadow-[0_1px_3px_rgba(16,24,20,0.03)] transition group"
            >
              <div className="rounded-xl bg-[#f7f9f8] border border-[#e8ece9] p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white border border-[#e3e9e5] flex items-center justify-center overflow-hidden shrink-0">
                    <DashboardCreature variant="resource-hood" size="sm" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-[#111b17] leading-tight">
                      Peer Study Sessions
                    </p>
                    <p className="text-[12px] text-[#55635d] leading-snug mt-0.5">
                      {peerSubText}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
