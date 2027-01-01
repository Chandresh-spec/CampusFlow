'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { getAccessToken } from '../../lib/auth';
import Navbar from '../../components/Navbar';
import AssignmentsView from '../../components/classroom/AssignmentsView';
import ClassworkView from '../../components/classroom/ClassworkView';
import GradesView from '../../components/classroom/GradesView';
import ReflectView from '../../components/classroom/ReflectView';
import HomePageView from '../../components/classroom/HomePageView';
import {
  Send,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  SmilePlus,
  Reply,
  SquarePen,
  Download,
  FileText,
  X,
  PanelLeft,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface ChatRoom {
  id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  semester: number;
  advisor?: string;
}

interface ReplyItem {
  id: string;
  sender_name: string;
  sender_role: string;
  content: string;
  timestamp: string;
  is_faculty?: boolean;
}

interface ChannelPost {
  id: string;
  channel: string;
  sender_name: string;
  sender_role: string;
  is_faculty?: boolean;
  timestamp: string;
  edited?: boolean;
  content?: string;
  assignment?: {
    title: string;
    due: string;
    description?: string;
  };
  replies: ReplyItem[];
}

interface SharedFile {
  id: string;
  name: string;
  type: string;
  size: string;
  uploaded_by: string;
  modified: string;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const FALLBACK_ROOMS: ChatRoom[] = [
  {
    id: 901,
    subject_id: 101,
    subject_code: 'CS403_DBMS_SEC_A',
    subject_name: 'Database Management Systems',
    semester: 4,
    advisor: 'Prof. S. Iyer',
  },
  {
    id: 902,
    subject_id: 102,
    subject_code: 'CS401_DAA_SEC_A',
    subject_name: 'Design & Analysis of Algorithms',
    semester: 4,
    advisor: 'Prof. R. Kulkarni',
  },
  {
    id: 903,
    subject_id: 103,
    subject_code: 'CS402_OS_SEC_A',
    subject_name: 'Operating Systems',
    semester: 4,
    advisor: 'Prof. A. Nair',
  },
];

const CHANNELS = ['General', 'Lab & Tutorials', 'Doubts'];

const INITIAL_POSTS: Record<string, ChannelPost[]> = {
  '901-General': [
    {
      id: 'p-1',
      channel: 'General',
      sender_name: 'Assignments',
      sender_role: 'faculty',
      is_faculty: true,
      timestamp: '11/3/2026 12:36 PM',
      assignment: {
        title: 'DBMS Course feedback form other than SLCM',
        due: 'Due Nov 7',
        description:
          'Please submit your anonymous course feedback for the mid-semester evaluation before the deadline.',
      },
      replies: [],
    },
    {
      id: 'p-2',
      channel: 'General',
      sender_name: 'Assignments',
      sender_role: 'faculty',
      is_faculty: true,
      timestamp: '11/2/2026 12:00 AM',
      edited: true,
      assignment: {
        title: 'Mini Project Report',
        due: 'Due Nov 11',
        description:
          'Upload your ER diagram, normalized schema (up to BCNF), and SQL DDL/DML scripts as a single PDF.',
      },
      replies: [
        {
          id: 'r-1',
          sender_name: 'Prof. S. Iyer',
          sender_role: 'faculty',
          is_faculty: true,
          timestamp: '11/10/2026 2:06 PM',
          content: 'Assignment due date has been updated. Please check the new submission window.',
        },
      ],
    },
    {
      id: 'p-3',
      channel: 'General',
      sender_name: 'Aarav',
      sender_role: 'student',
      timestamp: '11/10/2026 4:15 PM',
      content:
        'Does anyone have the updated Section A lab batch split for Tuesday and Thursday afternoons?',
      replies: [
        {
          id: 'r-2',
          sender_name: 'Diya',
          sender_role: 'student',
          timestamp: '11/10/2026 4:24 PM',
          content: 'Yes—USNs 501–535 are in Batch A1 (Tuesday) and 536–572 are in Batch A2 (Thursday).',
        },
      ],
    },
  ],
  '901-Lab & Tutorials': [
    {
      id: 'p-lt-1',
      channel: 'Lab & Tutorials',
      sender_name: 'Prof. S. Iyer',
      sender_role: 'faculty',
      is_faculty: true,
      timestamp: '11/8/2026 10:15 AM',
      content:
        "Friday morning's SQL indexing tutorial has moved from Room 204 to Seminar Hall B so everyone has power outlets for the live walkthrough.",
      replies: [],
    },
  ],
  '901-Doubts': [
    {
      id: 'p-d-1',
      channel: 'Doubts',
      sender_name: 'Nisha',
      sender_role: 'student',
      timestamp: '11/9/2026 6:40 PM',
      content: 'Can someone explain the difference between 3NF and BCNF with a quick counter-example?',
      replies: [
        {
          id: 'r-d-1',
          sender_name: 'Rohan',
          sender_role: 'student',
          timestamp: '11/9/2026 6:52 PM',
          content: 'In BCNF, for every non-trivial X → Y, X must be a superkey. 3NF also allows Y to be a prime attribute.',
        },
      ],
    },
  ],
};

const SHARED_FILES: SharedFile[] = [
  {
    id: 'f-1',
    name: 'Module_3_Normalization_BCNF.pdf',
    type: 'PDF',
    size: '2.4 MB',
    uploaded_by: 'Prof. S. Iyer',
    modified: '2 days ago',
  },
  {
    id: 'f-2',
    name: 'Lab_4_SQL_Joins_Handout.pdf',
    type: 'PDF',
    size: '1.1 MB',
    uploaded_by: 'Prof. S. Iyer',
    modified: '5 days ago',
  },
  {
    id: 'f-3',
    name: 'ER_Diagram_Template.docx',
    type: 'DOCX',
    size: '420 KB',
    uploaded_by: 'Prof. S. Iyer',
    modified: '1 week ago',
  },
  {
    id: 'f-4',
    name: 'Mid_Term_Question_Bank_2026.pdf',
    type: 'PDF',
    size: '3.6 MB',
    uploaded_by: 'Examination Office',
    modified: '2 weeks ago',
  },
];

type SidebarSection =
  | 'Home page'
  | 'Classwork'
  | 'Assignments'
  | 'Grades'
  | 'Reflect';

const SIDEBAR_SECTIONS: SidebarSection[] = [
  'Home page',
  'Classwork',
  'Assignments',
  'Grades',
  'Reflect',
];

function getInitials(name: string): string {
  const cleaned = (name || 'U').replace(/^(Prof\.|Dr\.)\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function formatNowTimestamp(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-US', {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} ${timePart}`;
}

export default function Classroom() {
  const { isAuthorized, isLoading } = useRoleGuard(['student', 'faculty', 'admin']);
  const { user } = useAuth();

  const role = (user?.role || '').toLowerCase();
  const isStudent =
    role === 'student' ||
    (!role.includes('faculty') && !role.includes('teacher') && !role.includes('admin'));
  const studentSem = Number(user?.sem || user?.semester || 4);

  const [activeRoomId, setActiveRoomId] = useState<number>(901);
  const [teamMenuOpen, setTeamMenuOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState<string>('General');
  const [activeSection, setActiveSection] = useState<SidebarSection | null>(null);
  const [channelsExpanded, setChannelsExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<'posts' | 'shared'>('posts');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileShowContent, setMobileShowContent] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [postsByKey, setPostsByKey] = useState<Record<string, ChannelPost[]>>(INITIAL_POSTS);
  const [reactions, setReactions] = useState<
    Record<string, Record<string, { count: number; reacted: boolean }>>
  >({});
  const [openPickerPostId, setOpenPickerPostId] = useState<string | null>(null);

  const [replyOpenFor, setReplyOpenFor] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [pendingAssignmentTitle, setPendingAssignmentTitle] = useState<string | null>(null);
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>(SHARED_FILES);
  const sharedUploadRef = useRef<HTMLInputElement | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const { data: backendRooms } = useQuery<ChatRoom[]>({
    queryKey: ['chatGroups', isStudent, studentSem],
    queryFn: async () => {
      const url = isStudent ? `/api/chat/groups/?sem=${studentSem}` : '/api/chat/groups/';
      const res = await api.get(url);
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  const usingFallback = !backendRooms || backendRooms.length === 0;
  const rooms = usingFallback ? FALLBACK_ROOMS : backendRooms;

  useEffect(() => {
    if (rooms.length > 0 && !rooms.some((r) => r.id === activeRoomId)) {
      setActiveRoomId(rooms[0].id);
    }
  }, [rooms, activeRoomId]);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];
  const currentKey = `${activeRoomId}-${activeChannel}`;

  // Fetch backend messages when connected to real backend
  const fetchBackendMessages = useCallback(
    async (roomId: number) => {
      if (usingFallback) return;
      try {
        const res = await api.get(`/api/chat/groups/${roomId}/messages/`);
        const mapped: ChannelPost[] = (res.data || []).map((m: any) => ({
          id: String(m.id),
          channel: 'General',
          sender_name: m.sender_name || 'User',
          sender_role: m.sender_role || 'student',
          is_faculty: Boolean(m.is_faculty || m.sender_role?.toLowerCase() === 'faculty'),
          timestamp: m.created_at
            ? new Date(m.created_at).toLocaleString('en-US', {
                month: 'numeric',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })
            : formatNowTimestamp(),
          content: m.content,
          replies: [],
        }));
        setPostsByKey((prev) => ({
          ...prev,
          [`${roomId}-General`]: mapped,
        }));
      } catch {
        // leave fallback posts intact
      }
    },
    [usingFallback]
  );

  // Connect WebSocket only when using real backend
  useEffect(() => {
    if (usingFallback || !activeRoomId) return;
    fetchBackendMessages(activeRoomId);

    const token = getAccessToken() || '';
    if (!token || token.endsWith('.dev_signature')) return;

    const wsProtocol =
      typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsHost =
      typeof window !== 'undefined'
        ? window.location.hostname === 'localhost' && window.location.port === '3000'
          ? 'localhost:8000'
          : window.location.host
        : 'localhost:8000';
    const wsUrl = `${wsProtocol}//${wsHost}/api/chat/ws/${activeRoomId}/?token=${encodeURIComponent(
      token
    )}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'new_message' && data.message) {
            const m = data.message;
            const post: ChannelPost = {
              id: String(m.id),
              channel: 'General',
              sender_name: m.sender_name || 'User',
              sender_role: m.sender_role || 'student',
              is_faculty: Boolean(m.is_faculty || m.sender_role?.toLowerCase() === 'faculty'),
              timestamp: formatNowTimestamp(),
              content: m.content,
              replies: [],
            };
            setPostsByKey((prev) => {
              const key = `${activeRoomId}-General`;
              const existing = prev[key] || [];
              if (existing.some((p) => p.id === post.id)) return prev;
              return { ...prev, [key]: [...existing, post] };
            });
          }
        } catch {
          // ignore malformed frame
        }
      };
    } catch {
      // ignore ws errors
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [activeRoomId, usingFallback, fetchBackendMessages]);

  // Close popovers on outside click / Escape
  useEffect(() => {
    if (openPickerPostId === null && !teamMenuOpen) return;
    const handleClose = () => {
      setOpenPickerPostId(null);
      setTeamMenuOpen(false);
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
  }, [openPickerPostId, teamMenuOpen]);

  const toggleReaction = (postId: string, emoji: string) => {
    setReactions((prev) => {
      const postReacts = { ...(prev[postId] || {}) };
      const existing = postReacts[emoji];
      if (existing) {
        if (existing.reacted) {
          const next = existing.count - 1;
          if (next <= 0) delete postReacts[emoji];
          else postReacts[emoji] = { count: next, reacted: false };
        } else {
          postReacts[emoji] = { count: existing.count + 1, reacted: true };
        }
      } else {
        postReacts[emoji] = { count: 1, reacted: true };
      }
      return { ...prev, [postId]: postReacts };
    });
    setOpenPickerPostId(null);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPostContent.trim();
    if (!trimmed) return;

    if (!usingFallback && activeChannel === 'General') {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ content: trimmed }));
        setNewPostContent('');
        setComposerOpen(false);
        return;
      }
      try {
        await api.post(`/api/chat/groups/${activeRoomId}/messages/`, { content: trimmed });
        await fetchBackendMessages(activeRoomId);
        setNewPostContent('');
        setComposerOpen(false);
        return;
      } catch {
        toast.error('Failed to post message');
        return;
      }
    }

    const newPost: ChannelPost = {
      id: `p-${Date.now()}`,
      channel: activeChannel,
      sender_name: user?.username || 'You',
      sender_role: role || 'student',
      is_faculty: !isStudent,
      timestamp: formatNowTimestamp(),
      content: trimmed,
      replies: [],
    };
    setPostsByKey((prev) => ({
      ...prev,
      [currentKey]: [...(prev[currentKey] || []), newPost],
    }));
    setNewPostContent('');
    setComposerOpen(false);
    setTimeout(() => feedEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleSendReply = (postId: string) => {
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    const reply: ReplyItem = {
      id: `r-${Date.now()}`,
      sender_name: user?.username || 'You',
      sender_role: role || 'student',
      is_faculty: !isStudent,
      timestamp: formatNowTimestamp(),
      content: text,
    };
    setPostsByKey((prev) => ({
      ...prev,
      [currentKey]: (prev[currentKey] || []).map((p) =>
        p.id === postId ? { ...p, replies: [...p.replies, reply] } : p
      ),
    }));
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    setReplyOpenFor(null);
  };

  const allPosts = postsByKey[currentKey] || [];
  const filteredPosts = allPosts.filter((p) => {
    if (activeSection === 'Assignments' && !p.assignment) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (p.content || '').toLowerCase().includes(q) ||
      (p.assignment?.title || '').toLowerCase().includes(q) ||
      p.sender_name.toLowerCase().includes(q) ||
      p.replies.some((r) => r.content.toLowerCase().includes(q))
    );
  });

  if (isLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#f5f7f6] flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#064e34] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-[#f5f7f6] text-[#111b17] font-sans overflow-hidden pb-14 md:pb-0">
      <Navbar />
      <Toaster position="top-right" />

      <main className="flex-1 flex overflow-hidden">
        {/* ── Left Teams-Style Class Panel ───────────────────────────── */}
        {sidebarOpen && (
          <aside
            className={`${
              mobileShowContent ? 'hidden' : 'flex'
            } md:flex w-full md:w-[270px] bg-[#f7f8f7] border-r border-[#e1e6e3] flex-col shrink-0 overflow-y-auto`}
          >
            {/* Team / Class Header */}
            <div className="px-4 pt-5 pb-3 relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setTeamMenuOpen((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 text-left group"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-[#111b17] truncate">
                    {activeRoom.subject_code}
                  </p>
                  <p className="text-[12px] text-[#55635d] truncate mt-0.5">
                    {activeRoom.subject_name}
                  </p>
                </div>
                <ChevronDown
                  size={15}
                  className="text-[#55635d] shrink-0 group-hover:text-[#111b17]"
                />
              </button>

              {teamMenuOpen && (
                <div className="absolute left-3 right-3 top-16 z-30 bg-white border border-[#dce3df] rounded-lg shadow-lg py-1">
                  {rooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        setActiveRoomId(room.id);
                        setTeamMenuOpen(false);
                        setActiveChannel('General');
                        setActiveSection(null);
                        setMobileShowContent(true);
                      }}
                      className={`w-full text-left px-3 py-2 text-[13px] transition hover:bg-[#f2f5f3] ${
                        room.id === activeRoomId
                          ? 'text-[#064e34] font-semibold bg-[#edf5f1]'
                          : 'text-[#1b2822]'
                      }`}
                    >
                      <p className="truncate font-medium">{room.subject_code}</p>
                      <p className="truncate text-[11.5px] text-[#56655e]">
                        {room.subject_name}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Section Links (Class Notebook, Classwork, Assignments, etc.) */}
            <nav className="px-2 pb-3 border-b border-[#e5e9e7] space-y-0.5">
              {SIDEBAR_SECTIONS.map((section) => {
                const isSelected = activeSection === section;
                return (
                  <button
                    key={section}
                    type="button"
                    onClick={() => {
                      setActiveSection(isSelected ? null : section);
                      setActiveTab('posts');
                      setMobileShowContent(true);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-md text-[13px] transition ${
                      isSelected
                        ? 'bg-white text-[#111b17] font-semibold shadow-[0_1px_2px_rgba(16,24,20,0.06)]'
                        : 'text-[#2b3933] hover:bg-[#ecefed]'
                    }`}
                  >
                    {section}
                  </button>
                );
              })}
            </nav>

            {/* Main Channels */}
            <div className="px-2 pt-3 pb-4">
              <button
                type="button"
                onClick={() => setChannelsExpanded((prev) => !prev)}
                className="w-full flex items-center gap-1.5 px-2 py-1 text-[12px] font-medium text-[#55635d] hover:text-[#111b17]"
              >
                {channelsExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <span>Main Channels</span>
              </button>

              {channelsExpanded && (
                <div className="mt-1 space-y-0.5">
                  {CHANNELS.map((ch) => {
                    const isActive = activeChannel === ch && !activeSection;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          setActiveChannel(ch);
                          setActiveSection(null);
                          setActiveTab('posts');
                          setMobileShowContent(true);
                        }}
                        className={`w-full text-left pl-6 pr-3 py-1.5 rounded-md text-[13px] transition ${
                          isActive
                            ? 'bg-white text-[#111b17] font-semibold shadow-[0_1px_2px_rgba(16,24,20,0.06)]'
                            : 'text-[#2b3933] hover:bg-[#ecefed]'
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* ── Right Channel Content Area ─────────────────────────────── */}
        <section
          className={`${
            mobileShowContent ? 'flex' : 'hidden'
          } md:flex flex-1 flex-col bg-[#f5f7f6] min-w-0 overflow-hidden relative`}
        >
          {/* Channel Top Header (NO call button) */}
          <header className="h-14 bg-white border-b border-[#e1e6e3] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-4 min-w-0 h-full">
              <button
                type="button"
                onClick={() => setMobileShowContent(false)}
                className="md:hidden p-1.5 rounded-md text-[#4a5952] hover:bg-[#f2f5f3]"
                aria-label="Back to channels"
              >
                <ChevronLeft size={19} />
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                className="hidden md:inline-flex p-1.5 rounded-md text-[#4a5952] hover:bg-[#f2f5f3]"
                title="Toggle class panel"
              >
                <PanelLeft size={17} />
              </button>

              <h1 className="text-[16px] font-bold text-[#111b17] whitespace-nowrap">
                {activeSection || activeChannel}
              </h1>

              {/* Posts / Shared Tabs (only inside channels) */}
              {!activeSection && (
                <div className="flex items-center gap-5 h-full ml-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('posts')}
                    className={`h-full inline-flex items-center text-[13.5px] border-b-2 transition ${
                      activeTab === 'posts'
                        ? 'border-[#064e34] text-[#064e34] font-semibold'
                        : 'border-transparent text-[#55635d] hover:text-[#111b17] font-medium'
                    }`}
                  >
                    Posts
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('shared')}
                    className={`h-full inline-flex items-center text-[13.5px] border-b-2 transition ${
                      activeTab === 'shared'
                        ? 'border-[#064e34] text-[#064e34] font-semibold'
                        : 'border-transparent text-[#55635d] hover:text-[#111b17] font-medium'
                    }`}
                  >
                    Shared
                  </button>
                </div>
              )}
            </div>

            {/* Search Toggle Only (Call button removed) */}
            <div className="flex items-center gap-2 shrink-0">
              {searchOpen ? (
                <div className="flex items-center bg-[#f4f6f5] border border-[#dce3df] rounded-md px-2.5 py-1">
                  <Search size={14} className="text-[#56655e] mr-1.5 shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Find in channel..."
                    className="bg-transparent text-[12.5px] text-[#111b17] focus:outline-none w-32 sm:w-44"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="text-[#56655e] hover:text-[#111b17] ml-1"
                    aria-label="Close search"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="p-2 rounded-md text-[#4a5952] hover:bg-[#f2f5f3] hover:text-[#111b17] transition"
                  title="Search channel"
                  aria-label="Search channel"
                >
                  <Search size={17} />
                </button>
              )}
            </div>
          </header>

          {/* Feed Body */}
          {activeSection === 'Assignments' ? (
            <AssignmentsView
              roomId={activeRoomId}
              roomCode={activeRoom.subject_code}
              isTeacherDefault={!isStudent}
              searchQuery={searchQuery}
              initialSelectedTitle={pendingAssignmentTitle}
              onClearInitialSelected={() => setPendingAssignmentTitle(null)}
            />
          ) : activeSection === 'Classwork' && activeTab !== 'shared' ? (
            <ClassworkView isTeacher={!isStudent} searchQuery={searchQuery} />
          ) : activeSection === 'Grades' ? (
            <GradesView isTeacher={!isStudent} searchQuery={searchQuery} />
          ) : activeSection === 'Reflect' ? (
            <ReflectView
              isTeacher={!isStudent}
              studentName={user?.username || 'Student'}
            />
          ) : activeSection === 'Home page' ? (
            <HomePageView
              roomCode={activeRoom.subject_code}
              roomName={activeRoom.subject_name}
              advisor={activeRoom.advisor}
              onNavigate={(target) => {
                if (target === 'General') {
                  setActiveSection(null);
                  setActiveChannel('General');
                  setActiveTab('posts');
                } else {
                  setActiveSection(target);
                  setActiveTab('posts');
                }
              }}
            />
          ) : activeTab === 'posts' ? (
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 space-y-4">
              <div className="max-w-4xl mx-auto space-y-4 pb-20">
                {filteredPosts.length === 0 ? (
                  <div className="bg-white border border-[#e1e6e3] rounded-lg p-10 text-center">
                    <p className="text-[14px] font-semibold text-[#111b17]">
                      No posts in {activeSection || activeChannel} yet
                    </p>
                    <p className="text-[12.5px] text-[#55635d] mt-1">
                      Start a new conversation with your class using the button below.
                    </p>
                  </div>
                ) : (
                  filteredPosts.map((post) => {
                    const postReacts = Object.entries(reactions[post.id] || {});
                    const pickerOpen = openPickerPostId === post.id;
                    const isReplyOpen = replyOpenFor === post.id;

                    return (
                      <article
                        key={post.id}
                        className="bg-white border border-[#e1e6e3] rounded-lg shadow-[0_1px_2px_rgba(16,24,20,0.03)] overflow-visible"
                      >
                        {/* Main Post Content */}
                        <div className="p-4 sm:p-5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
                                post.is_faculty
                                  ? 'bg-[#edf5f1] text-[#064e34]'
                                  : 'bg-[#eef1ef] text-[#3c4b44]'
                              }`}
                            >
                              {getInitials(post.sender_name)}
                            </div>
                            <span className="text-[13.5px] font-semibold text-[#111b17]">
                              {post.sender_name}
                            </span>
                            <span className="text-[12px] text-[#6d7c75] font-sans">
                              {post.timestamp}
                            </span>
                            {post.edited && (
                              <span className="text-[11.5px] text-[#6d7c75]">Edited</span>
                            )}
                          </div>

                          {/* Inner Assignment Card */}
                          {post.assignment ? (
                            <div className="mt-3 ml-0 sm:ml-9 rounded-lg border border-[#e3e8e5] p-4 bg-white">
                              <h3 className="text-[15.5px] font-semibold text-[#111b17] leading-snug">
                                {post.assignment.title}
                              </h3>
                              <p className="text-[12.5px] text-[#55635d] mt-1">
                                {post.assignment.due}
                              </p>
                              {post.assignment.description && (
                                <p className="text-[13px] text-[#3b4943] mt-2 leading-relaxed">
                                  {post.assignment.description}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingAssignmentTitle(post.assignment?.title || null);
                                  setActiveSection('Assignments');
                                  setActiveTab('posts');
                                  setMobileShowContent(true);
                                }}
                                className="mt-3.5 inline-flex items-center px-3.5 py-1.5 rounded-md border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[12.5px] font-semibold text-[#111b17] transition"
                              >
                                View assignment
                              </button>
                            </div>
                          ) : (
                            <p className="mt-2.5 ml-0 sm:ml-9 text-[13.5px] text-[#1f2b26] leading-relaxed whitespace-pre-wrap">
                              {post.content}
                            </p>
                          )}

                          {/* Reaction Trigger & Pills */}
                          <div
                            className="mt-3 ml-0 sm:ml-9 flex items-center flex-wrap gap-1.5 relative"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenPickerPostId(pickerOpen ? null : post.id)
                              }
                              title="Add reaction"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-[#e3e8e5] bg-white hover:bg-[#f4f6f5] text-[#55635d] hover:text-[#064e34] transition"
                            >
                              <SmilePlus size={14} />
                            </button>

                            {pickerOpen && (
                              <div className="absolute left-0 bottom-9 z-30 flex items-center gap-1 bg-white border border-[#dce3df] rounded-full px-2 py-1 shadow-md">
                                {QUICK_REACTIONS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => toggleReaction(post.id, emoji)}
                                    className="w-7 h-7 rounded-full flex items-center justify-center text-base hover:bg-[#f4f6f5] hover:scale-125 transition-transform"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}

                            {postReacts.map(([emoji, info]) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => toggleReaction(post.id, emoji)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-medium border transition ${
                                  info.reacted
                                    ? 'bg-[#edf5f1] border-[#064e34]/40 text-[#064e34]'
                                    : 'bg-white border-[#e3e8e5] text-[#4a5952] hover:border-[#b8c4bd]'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span>{info.count}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Nested Replies */}
                        {post.replies.length > 0 && (
                          <div className="border-t border-[#ecefef] bg-[#fafbfb] px-4 sm:px-5 py-3 space-y-3">
                            {post.replies.map((reply) => (
                              <div key={reply.id} className="flex items-start gap-2.5">
                                <div
                                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0 mt-0.5 ${
                                    reply.is_faculty
                                      ? 'bg-[#edf5f1] text-[#064e34]'
                                      : 'bg-[#eef1ef] text-[#3c4b44]'
                                  }`}
                                >
                                  {getInitials(reply.sender_name)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[12.5px] font-semibold text-[#111b17]">
                                      {reply.sender_name}
                                    </span>
                                    <span className="text-[11.5px] text-[#6d7c75] font-sans">
                                      {reply.timestamp}
                                    </span>
                                  </div>
                                  <p className="text-[13px] text-[#283630] mt-0.5 leading-relaxed">
                                    {reply.content}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Inline Reply Footer */}
                        <div className="border-t border-[#ecefef] px-4 sm:px-5 py-2.5 bg-white">
                          {isReplyOpen ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleSendReply(post.id);
                              }}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={replyDrafts[post.id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder="Write a reply..."
                                className="flex-1 bg-[#f5f7f6] border border-[#dce3df] rounded-md px-3 py-1.5 text-[13px] text-[#111b17] focus:outline-none focus:border-[#064e34] focus:bg-white"
                              />
                              <button
                                type="submit"
                                disabled={!(replyDrafts[post.id] || '').trim()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold disabled:opacity-45 transition"
                              >
                                <Send size={13} />
                                <span>Reply</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setReplyOpenFor(null)}
                                className="p-1.5 text-[#6d7c75] hover:text-[#111b17]"
                                aria-label="Cancel reply"
                              >
                                <X size={14} />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setReplyOpenFor(post.id)}
                              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#4a5952] hover:text-[#064e34] transition"
                            >
                              <Reply size={14} />
                              <span>Reply</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
                <div ref={feedEndRef} />
              </div>

              {/* Sticky Bottom Composer / "Post in channel" Button */}
              <div className="sticky bottom-0 left-0 right-0 pt-2 pb-1 bg-gradient-to-t from-[#f5f7f6] via-[#f5f7f6] to-transparent">
                <div className="max-w-4xl mx-auto">
                  {composerOpen ? (
                    <form
                      onSubmit={handleCreatePost}
                      className="bg-white border border-[#064e34]/40 rounded-lg p-3 shadow-sm space-y-2.5"
                    >
                      <textarea
                        autoFocus
                        rows={2}
                        value={newPostContent}
                        onChange={(e) => setNewPostContent(e.target.value)}
                        placeholder={`Post in ${activeChannel}...`}
                        className="w-full resize-none text-[13.5px] text-[#111b17] placeholder-[#6d7c75] focus:outline-none"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleCreatePost(e);
                          }
                        }}
                      />
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#ecefef]">
                        <button
                          type="button"
                          onClick={() => {
                            setComposerOpen(false);
                            setNewPostContent('');
                          }}
                          className="px-3 py-1.5 rounded-md text-[12.5px] font-medium text-[#55635d] hover:bg-[#f2f5f3]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!newPostContent.trim()}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold disabled:opacity-45 transition"
                        >
                          <Send size={13} />
                          <span>Post</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setComposerOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[13px] font-semibold shadow-sm transition"
                    >
                      <SquarePen size={15} />
                      <span>Post in channel</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ── Shared Files Tab ─────────────────────────────────── */
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
              <div className="max-w-4xl mx-auto bg-white border border-[#e1e6e3] rounded-md overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e8ecea] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#111b17]">
                      Shared files in {activeRoom.subject_code}
                    </h2>
                    <span className="text-[12px] text-[#6d7c75]">
                      {sharedFiles.length} {sharedFiles.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  {!isStudent && (
                    <div>
                      <input
                        ref={sharedUploadRef}
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const sizeLabel =
                            file.size >= 1024 * 1024
                              ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                              : `${Math.max(1, Math.round(file.size / 1024))} KB`;
                          setSharedFiles((prev) => [
                            {
                              id: `f-${Date.now()}`,
                              name: file.name,
                              type: file.name.split('.').pop()?.toUpperCase() || 'FILE',
                              size: sizeLabel,
                              uploaded_by: user?.username || 'You',
                              modified: 'Just now',
                            },
                            ...prev,
                          ]);
                          e.target.value = '';
                          toast.success(`Uploaded ${file.name}`);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => sharedUploadRef.current?.click()}
                        className="px-3 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold transition"
                      >
                        Upload
                      </button>
                    </div>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px] border-collapse">
                    <thead className="bg-[#fafbfb] border-b border-[#ecefef] text-[12px] text-[#55635d]">
                      <tr>
                        <th className="py-2.5 px-5 font-medium">Name</th>
                        <th className="py-2.5 px-4 font-medium">Modified</th>
                        <th className="py-2.5 px-4 font-medium">Shared by</th>
                        <th className="py-2.5 px-5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef1ef]">
                      {sharedFiles
                        .filter((f) =>
                          !searchQuery.trim()
                            ? true
                            : f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              f.uploaded_by.toLowerCase().includes(searchQuery.toLowerCase())
                        )
                        .map((file) => (
                          <tr key={file.id} className="hover:bg-[#f8faf9] transition">
                            <td className="py-3 px-5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <FileText size={15} className="text-[#064e34] shrink-0" />
                                <div className="min-w-0">
                                  <p className="font-medium text-[#111b17] truncate">
                                    {file.name}
                                  </p>
                                  <p className="text-[11.5px] text-[#6d7c75]">{file.size}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[#55635d]">{file.modified}</td>
                            <td className="py-3 px-4 text-[#55635d]">{file.uploaded_by}</td>
                            <td className="py-3 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => toast.success(`Downloading ${file.name}...`)}
                                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#064e34] hover:underline"
                              >
                                <Download size={13} />
                                <span>Download</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
