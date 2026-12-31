'use client';

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import Navbar from '../../components/Navbar';
import DashboardCreature from '../../components/DashboardCreatures';
import {
  Send,
  PlusCircle,
  Search,
  PanelLeft,
  SquarePen,
  ChevronDown,
  Copy,
  Check,
  Trash2,
  MoreHorizontal,
  Sparkles,
  Menu,
  X,
  Pencil,
  Pin,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import api from '../../lib/api';
import { getAccessToken } from '../../lib/auth';
import toast, { Toaster } from 'react-hot-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';

interface AssistantMessage {
  role: 'user' | 'ai';
  content: string;
  timestamp?: string;
}

interface FallbackSession {
  id: number;
  title: string;
  group: 'Today' | 'Yesterday' | 'Previous 7 Days';
  mode: 'genai' | 'rag';
  messages: AssistantMessage[];
}

const FALLBACK_SESSIONS: FallbackSession[] = [
  {
    id: -1,
    title: 'General Study Session',
    group: 'Today',
    mode: 'genai',
    messages: [
      { role: 'user', content: 'Hi!', timestamp: '05:06 PM' },
      {
        role: 'ai',
        content:
          "Hi! How can I help you today? Whether you need explanations for a concept, help with a coding problem, or guidance on a research paper, I'm here to assist. What's on your mind?",
        timestamp: '05:06 PM',
      },
    ],
  },
  {
    id: -2,
    title: 'Asymptotic Time Complexity',
    group: 'Yesterday',
    mode: 'genai',
    messages: [
      { role: 'user', content: 'Compare O(n log n) vs O(n^2) for sorting.', timestamp: 'Yesterday' },
      {
        role: 'ai',
        content:
          '**O(n log n)** algorithms like Merge Sort and Quick Sort (average case) scale much better than **O(n²)** algorithms like Bubble or Insertion Sort as input size `n` grows. For `n = 10,000`, `n log₂ n ≈ 132,877` operations vs `n² = 100,000,000`.',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: -3,
    title: 'Deadlock Prevention Notes',
    group: 'Previous 7 Days',
    mode: 'rag',
    messages: [
      { role: 'user', content: 'What are the 4 Coffman conditions for deadlock?', timestamp: '3 days ago' },
      {
        role: 'ai',
        content:
          'A deadlock requires all four Coffman conditions simultaneously:\n1. **Mutual Exclusion**\n2. **Hold and Wait**\n3. **No Preemption**\n4. **Circular Wait**\n\nBreaking any one of these prevents deadlock.',
        timestamp: '3 days ago',
      },
    ],
  },
  {
    id: -4,
    title: 'Normalization & BCNF',
    group: 'Previous 7 Days',
    mode: 'rag',
    messages: [
      { role: 'user', content: 'How does BCNF differ from 3NF?', timestamp: '5 days ago' },
      {
        role: 'ai',
        content:
          'In **BCNF**, for every non-trivial functional dependency `X → Y`, `X` must be a **superkey**. **3NF** relaxes this slightly by also allowing `Y` to be a prime attribute.',
        timestamp: '5 days ago',
      },
    ],
  },
  {
    id: -5,
    title: 'TCP Congestion Control',
    group: 'Previous 7 Days',
    mode: 'genai',
    messages: [
      { role: 'user', content: 'Summarize Slow Start vs Congestion Avoidance.', timestamp: '6 days ago' },
      {
        role: 'ai',
        content:
          'During **Slow Start**, `cwnd` doubles every RTT (exponential growth) until reaching `ssthresh`. Beyond `ssthresh`, **Congestion Avoidance** increases `cwnd` linearly by ~1 MSS per RTT.',
        timestamp: '6 days ago',
      },
    ],
  },
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Subtle monochrome watermark SVG pattern for the chat canvas
const WATERMARK_SVG = encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="160" viewBox="0 0 180 160" fill="none" stroke="#dce3df" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
  <g opacity="0.55">
    <!-- Creature head + laptop -->
    <circle cx="44" cy="36" r="10"/>
    <path d="M30 62 C30 50 58 50 58 62 Z"/>
    <rect x="32" y="58" width="24" height="16" rx="2.5" fill="#f9fbfa"/>
    <circle cx="44" cy="66" r="1.8" fill="#dce3df"/>
    <!-- Coffee cup -->
    <path d="M126 30 C125 27 128 25 126 22 M131 29 C130 26 133 24 131 21"/>
    <rect x="122" y="34" width="14" height="18" rx="2"/>
    <path d="M136 38 H139 C141 38 141 45 139 45 H136"/>
    <!-- Open book -->
    <path d="M74 114 C82 110 90 112 94 116 C98 112 106 110 114 114 V134 C106 130 98 132 94 136 C90 132 82 130 74 134 Z"/>
    <line x1="94" y1="116" x2="94" y2="136"/>
  </g>
</svg>
`);

export default function AIAssistant() {
  const { isAuthorized, isLoading } = useRoleGuard(['student', 'faculty', 'admin']);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const role = (user?.role || '').toLowerCase();
  const isStudent =
    role === 'student' ||
    (!role.includes('faculty') && !role.includes('teacher') && !role.includes('admin'));
  const studentSem = Number(user?.sem || user?.semester || 4);

  const [mode, setMode] = useState<'genai' | 'rag'>('genai');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>(FALLBACK_SESSIONS[0].messages);
  const [loading, setLoading] = useState(false);
  const [subjectId, setSubjectId] = useState('1');
  const [activeSessionId, setActiveSessionId] = useState<number | null>(-1);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [sessionSearch, setSessionSearch] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [headerHovered, setHeaderHovered] = useState(false);
  const [fallbackChats, setFallbackChats] = useState<FallbackSession[]>(FALLBACK_SESSIONS);
  const [customTitles, setCustomTitles] = useState<Record<number, string>>({});
  const [pinnedIds, setPinnedIds] = useState<number[]>([]);
  const [deletedIds, setDeletedIds] = useState<number[]>([]);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: subjects } = useQuery({
    queryKey: ['subjects', isStudent, studentSem],
    queryFn: async () => {
      const url = isStudent
        ? `/academic/api/subjects/?semester=${studentSem}`
        : '/academic/api/subjects/';
      const res = await api.get(url);
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  const { data: backendSessions } = useQuery({
    queryKey: ['aiSessions'],
    queryFn: async () => {
      const res = await api.get('/Genai/api/sessions/');
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  const usingFallback = !backendSessions || backendSessions.length === 0;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Close three-dot menu or mode dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (openMenuId === null && !modeMenuOpen) return;
    const handleClose = () => {
      setOpenMenuId(null);
      setModeMenuOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('click', handleClose);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('click', handleClose);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId, modeMenuOpen]);

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setMobileDrawerOpen(false);
    toast.success('Started a new chat');
  };

  const loadSession = async (sessionId: number) => {
    setActiveSessionId(sessionId);
    setMobileDrawerOpen(false);

    if (sessionId < 0) {
      const found = fallbackChats.find((s) => s.id === sessionId);
      if (found) {
        setMessages(found.messages);
        setMode(found.mode);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await api.get(`/Genai/api/sessions/${sessionId}/`);
      if (res.data) {
        setMessages(
          (res.data.messages || []).map((m: any) => ({
            ...m,
            timestamp: m.timestamp || nowTimeLabel(),
          }))
        );
        if (res.data.mode) setMode(res.data.mode);
        if (res.data.subject_id) setSubjectId(String(res.data.subject_id));
      }
    } catch {
      toast.error('Failed to load chat history');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSession = async (sessionId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(null);
    if (sessionId < 0) {
      setFallbackChats((prev) => prev.filter((c) => c.id !== sessionId));
      setPinnedIds((prev) => prev.filter((id) => id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
      toast.success('Chat deleted');
      return;
    }
    try {
      await api.delete(`/Genai/api/sessions/${sessionId}/`);
      toast.success('Chat deleted');
      setDeletedIds((prev) => [...prev, sessionId]);
      setPinnedIds((prev) => prev.filter((id) => id !== sessionId));
      queryClient.invalidateQueries({ queryKey: ['aiSessions'] });
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch {
      toast.error('Failed to delete chat');
    }
  };

  const handleStartRename = (session: { id: number; title: string }, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(null);
    setRenamingId(session.id);
    setRenameValue(session.title);
  };

  const handleCommitRename = async (sessionId: number) => {
    const trimmed = renameValue.trim();
    setRenamingId(null);
    if (!trimmed) return;

    if (sessionId < 0) {
      setFallbackChats((prev) =>
        prev.map((c) => (c.id === sessionId ? { ...c, title: trimmed } : c))
      );
    } else {
      setCustomTitles((prev) => ({ ...prev, [sessionId]: trimmed }));
      try {
        await api.patch(`/Genai/api/sessions/${sessionId}/`, { title: trimmed }).catch(() => {});
        queryClient.invalidateQueries({ queryKey: ['aiSessions'] });
      } catch {
        // keep optimistic local title
      }
    }
    toast.success('Chat renamed');
  };

  const handleTogglePin = (sessionId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(null);
    const isPinned = pinnedIds.includes(sessionId);
    setPinnedIds((prev) =>
      isPinned ? prev.filter((id) => id !== sessionId) : [sessionId, ...prev]
    );
    toast.success(isPinned ? 'Chat unpinned' : 'Chat pinned');
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      toast.success('Copied response');
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    const ts = nowTimeLabel();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMsg, timestamp: ts }]);
    setLoading(true);

    const token = getAccessToken();
    const isDevToken = token?.endsWith('.dev_signature');

    if (isDevToken) {
      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            role: 'ai',
            content:
              mode === 'rag'
                ? `Here is a concise study summary for **${userMsg}** based on your Semester ${studentSem} curriculum:\n\n- Break the topic into core definitions, key theorems/algorithms, and edge cases.\n- Review past exam problems for this unit in **Study Notes**.`
                : `Here is a clear breakdown for **${userMsg}**:\n\nLet me know if you'd like step-by-step examples, practice quiz questions, or code snippets to go deeper!`,
            timestamp: nowTimeLabel(),
          },
        ]);
        setLoading(false);
      }, 450);
      return;
    }

    try {
      let response = '';
      let returnedSessionId = activeSessionId && activeSessionId > 0 ? activeSessionId : null;

      if (mode === 'genai') {
        const res = await api.post('/Genai/api/genai/', {
          question: userMsg,
          prompt: userMsg,
          session_id: returnedSessionId,
        });
        response = res.data.response || res.data.answer || 'No response received.';
        if (res.data.session_id) returnedSessionId = res.data.session_id;
      } else {
        const res = await api.post('/Genai/api/chat/', {
          question: userMsg,
          prompt: userMsg,
          subject_id: String(subjectId || '1'),
          session_id: returnedSessionId,
        });
        response = res.data.answer || res.data.response || 'No response received.';
        if (res.data.session_id) returnedSessionId = res.data.session_id;
      }

      if (returnedSessionId && returnedSessionId !== activeSessionId) {
        setActiveSessionId(returnedSessionId);
      }
      queryClient.invalidateQueries({ queryKey: ['aiSessions'] });
      setMessages((prev) => [
        ...prev,
        { role: 'ai', content: response, timestamp: nowTimeLabel() },
      ]);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to get AI response';
      toast.error(errMsg);
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          content: `⚠️ **Error**: ${errMsg}.`,
          timestamp: nowTimeLabel(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (isLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#0b6343] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const displaySessions = (
    usingFallback
      ? fallbackChats
      : (backendSessions || [])
          .filter((s: any) => !deletedIds.includes(s.id))
          .map((s: any) => ({
            id: s.id,
            title: customTitles[s.id] || s.title || 'Conversation',
            group: 'Today' as const,
            mode: (s.mode || 'genai') as 'genai' | 'rag',
          }))
  ).map((s: any) => ({
    ...s,
    isPinned: pinnedIds.includes(s.id),
  }));

  const filteredSessions = displaySessions.filter((s: any) =>
    !sessionSearch.trim()
      ? true
      : s.title.toLowerCase().includes(sessionSearch.toLowerCase())
  );

  const groupedSessions = [
    {
      groupName: 'Pinned',
      items: filteredSessions.filter((s: any) => s.isPinned),
    },
    ...['Today', 'Yesterday', 'Previous 7 Days'].map((groupName) => ({
      groupName,
      items: filteredSessions.filter(
        (s: any) => !s.isPinned && (s.group || 'Today') === groupName
      ),
    })),
  ];

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white">
      {/* Top Action Icons */}
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between text-[#5a6862]">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen((prev) => !prev);
            setMobileDrawerOpen(false);
          }}
          title="Toggle sidebar"
          className="p-1.5 rounded-lg hover:bg-[#f4f7f5] hover:text-[#141e1a] transition"
        >
          <PanelLeft size={16} />
        </button>
        <button
          type="button"
          onClick={handleNewChat}
          title="New chat"
          className="p-1.5 rounded-lg hover:bg-[#f4f7f5] hover:text-[#141e1a] transition"
        >
          <SquarePen size={16} />
        </button>
      </div>

      {/* New Chat & Search Chats */}
      <div className="px-3 py-2 space-y-1">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#141e1a] hover:bg-[#f4f7f5] transition"
        >
          <PlusCircle size={15} className="text-[#4b5853]" />
          <span>New chat</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSearch((prev) => !prev)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#141e1a] hover:bg-[#f4f7f5] transition"
        >
          <Search size={15} className="text-[#4b5853]" />
          <span>Search chats</span>
        </button>

        {showSearch && (
          <div className="px-1 pt-1">
            <input
              type="text"
              value={sessionSearch}
              onChange={(e) => setSessionSearch(e.target.value)}
              placeholder="Filter history..."
              className="w-full bg-[#f8faf9] border border-[#e2e8e4] rounded-lg px-2.5 py-1.5 text-xs text-[#141e1a] placeholder-[#7a8782] focus:outline-none focus:border-[#0b6343]"
            />
          </div>
        )}
      </div>

      {/* Grouped Chat History */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
        {groupedSessions.map(
          ({ groupName, items }) =>
            items.length > 0 && (
              <div key={groupName} className="space-y-1">
                <p className="px-3 text-[11px] font-medium text-[#7a8782]">{groupName}</p>
                <div className="space-y-0.5">
                  {items.map((s: any) => {
                    const isActive = activeSessionId === s.id;
                    const menuOpen = openMenuId === s.id;
                    const isRenaming = renamingId === s.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => !isRenaming && loadSession(s.id)}
                        className={`group relative flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-[12.5px] transition ${
                          isActive
                            ? 'bg-[#f1f3f2] text-[#141e1a] font-medium'
                            : 'text-[#3b4742] hover:bg-[#f7f9f8]'
                        }`}
                      >
                        {isRenaming ? (
                          <input
                            type="text"
                            autoFocus
                            value={renameValue}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onBlur={() => handleCommitRename(s.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitRename(s.id);
                              } else if (e.key === 'Escape') {
                                setRenamingId(null);
                              }
                            }}
                            className="flex-1 bg-white border border-[#0b6343] rounded-md px-2 py-0.5 text-[12.5px] text-[#141e1a] focus:outline-none mr-1"
                          />
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-2">
                            {s.isPinned && (
                              <Pin size={11} className="text-[#0b6343] shrink-0 rotate-45" />
                            )}
                            <span className="truncate">{s.title}</span>
                          </div>
                        )}

                        {!isRenaming && (
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(menuOpen ? null : s.id);
                              }}
                              title="Chat options"
                              className={`p-1 rounded-md text-[#7a8782] hover:text-[#141e1a] hover:bg-[#e7ece9]/70 transition ${
                                isActive || menuOpen
                                  ? 'opacity-100'
                                  : 'opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              <MoreHorizontal size={14} />
                            </button>

                            {menuOpen && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-7 w-36 bg-white border border-[#e7ece9] rounded-xl shadow-lg py-1 z-40 text-[12px]"
                              >
                                <button
                                  type="button"
                                  onClick={(e) => handleStartRename(s, e)}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[#141e1a] hover:bg-[#f4f7f5] transition"
                                >
                                  <Pencil size={12} className="text-[#5a6862]" />
                                  <span>Rename</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleTogglePin(s.id, e)}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[#141e1a] hover:bg-[#f4f7f5] transition"
                                >
                                  <Pin size={12} className="text-[#5a6862]" />
                                  <span>{s.isPinned ? 'Unpin' : 'Pin'}</span>
                                </button>
                                <div className="my-1 border-t border-[#e7ece9]" />
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSession(s.id, e)}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 transition"
                                >
                                  <Trash2 size={12} />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )
        )}
      </div>

      {/* Bottom Status */}
      <div className="px-4 py-3 border-t border-[#e7ece9] flex items-center justify-between text-[11.5px]">
        <span className="flex items-center gap-1.5 text-[#0b6343] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
          Assistant Active
        </span>
        <span className="text-[#6b7873] font-medium">Sem {studentSem}</span>
      </div>
    </div>
  );

  return (
    <div className="h-[100dvh] flex flex-col bg-white text-[#141e1a] font-sans overflow-hidden pb-14 md:pb-0">
      <Navbar />
      <Toaster position="top-right" />

      <main className="flex-1 flex overflow-hidden relative">
        {/* Desktop Left Sidebar */}
        {sidebarOpen && (
          <aside className="hidden lg:flex w-[250px] border-r border-[#e7ece9] bg-white flex-col shrink-0">
            {sidebarBody}
          </aside>
        )}

        {/* Mobile Drawer */}
        {mobileDrawerOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-slate-900/35"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative w-72 bg-white shadow-xl flex flex-col h-full z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#e7ece9]">
                <span className="font-serif font-semibold text-sm">Chat History</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1 rounded-lg text-[#5a6862] hover:bg-[#f4f7f5]"
                >
                  <X size={17} />
                </button>
              </div>
              {sidebarBody}
            </div>
          </div>
        )}

        {/* Right Main Chat Area */}
        <section className="flex-1 flex flex-col relative overflow-hidden">
          {/* Top Sub-Header */}
          <div
            onMouseEnter={() => setHeaderHovered(true)}
            onMouseLeave={() => setHeaderHovered(false)}
            className="h-14 bg-white border-b border-[#e7ece9] px-4 sm:px-6 flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="hidden lg:inline-flex p-1.5 rounded-lg text-[#5a6862] hover:bg-[#f4f7f5]"
                  title="Open sidebar"
                >
                  <PanelLeft size={16} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden p-1.5 rounded-lg text-[#5a6862] hover:bg-[#f4f7f5]"
                aria-label="Open chat history"
              >
                <Menu size={17} />
              </button>

              {/* Creature icon + Assistant Title */}
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 flex items-center justify-center overflow-hidden">
                  <div className="scale-[0.45] origin-center">
                    <DashboardCreature
                      variant="resource-hood"
                      isHovered={headerHovered}
                    />
                  </div>
                </div>
                <span className="font-serif text-[15px] font-semibold text-[#141e1a] whitespace-nowrap">
                  CampusFlow Assistant
                </span>
              </div>

              <span className="text-[#cbd4cf]">/</span>

              {/* Mode Selector Dropdown */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setModeMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-[13px] text-[#5a6862] hover:text-[#141e1a] px-2 py-1 rounded-lg hover:bg-[#f4f7f5] transition"
                >
                  <span>{mode === 'genai' ? 'General Academic' : 'Subject Notes RAG'}</span>
                  <ChevronDown size={14} />
                </button>

                {modeMenuOpen && (
                  <div className="absolute left-0 mt-1.5 w-52 bg-white border border-[#e7ece9] rounded-xl shadow-lg py-1 z-30 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('genai');
                        setModeMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 hover:bg-[#f4f7f5] ${
                        mode === 'genai' ? 'text-[#0b6343] font-semibold' : 'text-[#141e1a]'
                      }`}
                    >
                      General Academic
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('rag');
                        setModeMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 hover:bg-[#f4f7f5] ${
                        mode === 'rag' ? 'text-[#0b6343] font-semibold' : 'text-[#141e1a]'
                      }`}
                    >
                      Subject Notes RAG
                    </button>
                  </div>
                )}
              </div>
            </div>

            <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-[11.5px] font-semibold bg-[#eef6f2] text-[#0b6343] border border-[#d4e7dc]">
              Study Workspace
            </span>
          </div>

          {/* Messages Stream with Subtle Watermark Pattern */}
          <div
            className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-5 bg-[#f9fbfa]"
            style={{
              backgroundImage: `url("data:image/svg+xml,${WATERMARK_SVG}")`,
              backgroundRepeat: 'repeat',
            }}
          >
            <div className="max-w-4xl mx-auto space-y-5">
              {/* Today Pill */}
              <div className="flex justify-center">
                <span className="px-3.5 py-0.5 rounded-full bg-white border border-[#e7ece9] text-[11px] font-medium text-[#6b7873]">
                  Today
                </span>
              </div>

              {messages.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <div className="inline-flex">
                    <DashboardCreature variant="resource-hood" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-serif text-2xl font-semibold text-[#141e1a]">
                      How can I help with Semester {studentSem}?
                    </h2>
                    <p className="text-xs text-[#5a6862] max-w-md mx-auto">
                      Ask for concept explanations, coding help, or study notes summaries.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {[
                      'Explain asymptotic time complexity',
                      'Summarize normalization & BCNF',
                      'Deadlock prevention conditions',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setInput(prompt)}
                        className="px-3.5 py-1.5 rounded-full bg-white border border-[#e7ece9] hover:border-[#0b6343] text-xs text-[#141e1a] transition"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, i) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={i} className="flex flex-col items-end space-y-1">
                        <div className="max-w-[80%] sm:max-w-[65%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-[#0b6343] text-white text-[13.5px] leading-relaxed shadow-xs">
                          {msg.content}
                        </div>
                        <span className="text-[10.5px] text-[#7a8782] pr-1">
                          {msg.timestamp || '05:06 PM'}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div key={i} className="flex items-start gap-2.5 max-w-[88%] sm:max-w-[75%]">
                      <div className="w-7 h-7 rounded-full bg-[#eef6f2] border border-[#cde3d7] text-[#0b6343] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        CF
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        <div className="rounded-2xl rounded-tl-sm bg-white border border-[#e7ece9] px-5 py-3.5 text-[13.5px] text-[#141e1a] leading-relaxed shadow-2xs prose prose-sm prose-slate max-w-none">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {msg.content}
                          </ReactMarkdown>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-[#7a8782] pl-0.5">
                          <span>
                            CampusFlow Assistant · {msg.timestamp || '05:06 PM'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.content, i)}
                            className="inline-flex items-center gap-1 hover:text-[#141e1a] transition"
                          >
                            {copiedIdx === i ? (
                              <>
                                <Check size={12} className="text-[#0b6343]" />
                                <span className="text-[#0b6343]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="flex items-start gap-2.5 max-w-[75%]">
                  <div className="w-7 h-7 rounded-full bg-[#eef6f2] border border-[#cde3d7] text-[#0b6343] font-bold text-[10px] flex items-center justify-center shrink-0">
                    CF
                  </div>
                  <div className="rounded-2xl rounded-tl-sm bg-white border border-[#e7ece9] px-4 py-3 text-xs text-[#5a6862] flex items-center gap-2">
                    <Sparkles size={13} className="text-[#0b6343] animate-pulse" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Bottom Input Bar */}
          <div className="bg-white border-t border-[#e7ece9] px-4 sm:px-6 py-3.5 shrink-0">
            <div className="max-w-3xl mx-auto">
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border border-[#dde4e0] rounded-2xl bg-white px-3.5 py-2 focus-within:border-[#0b6343] transition shadow-2xs"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                  placeholder="Ask CampusFlow anything about your coursework..."
                  className="flex-1 bg-transparent text-[13.5px] text-[#141e1a] placeholder-[#7a8782] focus:outline-none py-1"
                />

                {/* Curriculum / Subject Pill */}
                <select
                  aria-label="Course curriculum context"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="hidden sm:block bg-[#f4f6f5] border border-[#e2e8e4] rounded-xl px-2.5 py-1.5 text-[11.5px] font-medium text-[#4b5853] focus:outline-none focus:border-[#0b6343] max-w-[160px] truncate"
                >
                  <option value="1">General Curriculum</option>
                  {(subjects || []).map((s: any) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.sub_code || s.sub_name}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="w-9 h-9 rounded-xl bg-[#0b6343] hover:bg-[#084c33] text-white flex items-center justify-center transition disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                  aria-label="Send message"
                >
                  <Send size={15} />
                </button>
              </form>

              <p className="text-center text-[10.5px] text-[#7a8782] mt-2">
                CampusFlow Assistant provides educational guidance. Verify critical course details with faculty.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
