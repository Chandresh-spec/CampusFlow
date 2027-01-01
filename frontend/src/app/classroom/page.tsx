'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '../../contexts/AuthContext';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { getAccessToken } from '../../lib/auth';
import Navbar from '../../components/Navbar';
import {
  Send,
  Wand2,
  Search,
  ChevronLeft,
  MessageSquare,
  BookOpen,
  SmilePlus,
  Folder,
  Pin,
  Paperclip,
  Download,
  FileText,
  CheckCheck,
  X,
  Network,
  Cpu,
  Database,
  Code2,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

type ChannelKind = 'subject' | 'dm';
type ChannelTab = 'all' | 'subjects' | 'dm';

interface AttachmentInfo {
  name: string;
  size: string;
  type: string;
  url?: string;
}

interface ChatRoom {
  id: number;
  subject_id: number;
  subject_name: string;
  short_name?: string;
  subject_code: string;
  semester: number;
  kind?: ChannelKind;
  advisor?: string;
  room_location?: string;
  pinned_message?: string;
  last_message?: string;
  last_time?: string;
  unread_count?: number;
  online?: boolean;
  message_count: number;
}

interface ChatMessage {
  id: number;
  room_id: number;
  sender_id: number | string;
  sender_name: string;
  sender_role: string;
  sender_meta?: string;
  sender_avatar?: string;
  content: string;
  attachment?: AttachmentInfo;
  is_faculty: boolean;
  is_me: boolean;
  created_at: string;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

function getRoomIcon(room: Pick<ChatRoom, 'subject_code' | 'subject_name' | 'short_name'>) {
  const text = `${room.subject_code || ''} ${room.subject_name || ''} ${room.short_name || ''}`.toLowerCase();
  if (text.includes('algo') || text.includes('cs401') || text.includes('dsa')) return Network;
  if (text.includes('operating') || text.includes('cs402') || text.includes('system')) return Cpu;
  if (text.includes('data') || text.includes('cs403') || text.includes('dbms') || text.includes('sql')) return Database;
  if (text.includes('code') || text.includes('web') || text.includes('comp')) return Code2;
  return BookOpen;
}

function getInitials(name: string): string {
  const cleaned = (name || 'U').replace(/^(Prof\.|Dr\.)\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.charAt(0).toUpperCase();
}

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

const makeTodayIso = (h: number, m: number) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

const FALLBACK_ROOMS: ChatRoom[] = [
  {
    id: 901,
    subject_id: 101,
    subject_code: 'CS401',
    short_name: 'CS401 · Algorithms',
    subject_name: 'Design & Analysis of Algorithms',
    semester: 1,
    kind: 'subject',
    advisor: 'Prof. R. Kulkarni',
    room_location: 'Block B, Room 302',
    pinned_message:
      'Mid-Term Quiz 1 covers Divide & Conquer and Greedy Proofs — Next Tue, 10:00 AM.',
    last_message: 'Prof. R. Kulkarni: Correct, Ananya. See you...',
    last_time: '10:22 AM',
    unread_count: 3,
    message_count: 5,
  },
  {
    id: 902,
    subject_id: 101,
    subject_code: 'DM',
    short_name: 'Prof. R. Kulkarni',
    subject_name: 'Prof. R. Kulkarni',
    semester: 1,
    kind: 'dm',
    advisor: 'Prof. R. Kulkarni',
    room_location: 'Faculty Office B-204',
    pinned_message: 'Office hours: Mon & Wed, 3:00 PM – 4:30 PM (Block B, Room 204).',
    last_message: 'Sure, bring your recurrence tree draft',
    last_time: 'Yesterday',
    online: true,
    message_count: 2,
  },
  {
    id: 903,
    subject_id: 102,
    subject_code: 'CS402',
    short_name: 'CS402 · Operating Systems',
    subject_name: 'Operating Systems',
    semester: 1,
    kind: 'subject',
    advisor: 'Prof. A. Nair',
    room_location: 'Systems Lab 2',
    pinned_message: 'Lab 2 POSIX threads submission closes this Friday at 11:59 PM.',
    last_message: 'Prof. A. Nair: Lab 2 POSIX threads starter...',
    last_time: 'Yesterday',
    unread_count: 1,
    message_count: 2,
  },
  {
    id: 904,
    subject_id: 103,
    subject_code: 'CS403',
    short_name: 'CS403 · Database Systems',
    subject_name: 'Database Management Systems',
    semester: 1,
    kind: 'subject',
    advisor: 'Prof. S. Iyer',
    room_location: 'Academic Block A, Room 204',
    pinned_message: 'ER schema DDL scripts should be uploaded before Friday lab.',
    last_message: 'Prof. S. Iyer: ER schema DDL due Friday',
    last_time: 'Mon',
    message_count: 2,
  },
];

const FALLBACK_MESSAGES: Record<number, ChatMessage[]> = {
  901: [
    {
      id: 1,
      room_id: 901,
      sender_id: 10,
      sender_name: 'Prof. R. Kulkarni',
      sender_role: 'faculty',
      content:
        "Good morning everyone. Before today's 10:30 AM lecture in Block B Room 302, please review the recurrence tree examples from Lecture 8.",
      is_faculty: true,
      is_me: false,
      created_at: makeTodayIso(10, 14),
    },
    {
      id: 2,
      room_id: 901,
      sender_id: 10,
      sender_name: 'Prof. R. Kulkarni',
      sender_role: 'faculty',
      content: "I've also attached today's DP slides so you can follow along.",
      attachment: {
        name: 'Lecture_09_Dynamic_Programming.pdf',
        size: '2.4 MB',
        type: 'PDF Document',
      },
      is_faculty: true,
      is_me: false,
      created_at: makeTodayIso(10, 18),
    },
    {
      id: 3,
      room_id: 901,
      sender_id: 'me',
      sender_name: 'You',
      sender_role: 'student',
      content:
        'Thank you, Professor! Should we also bring our greedy proof worksheet for the last 15 minutes?',
      is_faculty: false,
      is_me: true,
      created_at: makeTodayIso(10, 20),
    },
    {
      id: 4,
      room_id: 901,
      sender_id: 12,
      sender_name: 'Ananya Sharma',
      sender_role: 'student',
      sender_meta: 'Sem 1',
      content: "Yes! He mentioned in Monday's class that we'll walk through Q3 together.",
      is_faculty: false,
      is_me: false,
      created_at: makeTodayIso(10, 21),
    },
    {
      id: 5,
      room_id: 901,
      sender_id: 10,
      sender_name: 'Prof. R. Kulkarni',
      sender_role: 'faculty',
      content: 'Correct, Ananya. See you all in Room 302 in 10 minutes.',
      is_faculty: true,
      is_me: false,
      created_at: makeTodayIso(10, 22),
    },
  ],
  902: [
    {
      id: 21,
      room_id: 902,
      sender_id: 'me',
      sender_name: 'You',
      sender_role: 'student',
      content:
        'Hi Professor, could I drop by office hours to review my recurrence tree solution for Problem 4?',
      is_faculty: false,
      is_me: true,
      created_at: new Date(Date.now() - 86400000 - 3600000).toISOString(),
    },
    {
      id: 22,
      room_id: 902,
      sender_id: 10,
      sender_name: 'Prof. R. Kulkarni',
      sender_role: 'faculty',
      content: 'Sure, bring your recurrence tree draft',
      is_faculty: true,
      is_me: false,
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
  903: [
    {
      id: 31,
      room_id: 903,
      sender_id: 31,
      sender_name: 'Prof. A. Nair',
      sender_role: 'faculty',
      content: 'Lab 2 POSIX threads starter code is ready in the shared folder.',
      attachment: {
        name: 'OS_Lab2_POSIX_Starter.zip',
        size: '1.1 MB',
        type: 'Archive',
      },
      is_faculty: true,
      is_me: false,
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
  904: [
    {
      id: 41,
      room_id: 904,
      sender_id: 41,
      sender_name: 'Prof. S. Iyer',
      sender_role: 'faculty',
      content: 'ER schema DDL due Friday. Make sure foreign key constraints are normalized.',
      is_faculty: true,
      is_me: false,
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
  ],
};

function SidebarStudyGroupArt() {
  const [hovered, setHovered] = useState<number | null>(null);
  const strokeDefault = '#1f2c26';

  return (
    <svg
      viewBox="0 0 260 66"
      className="w-full h-[58px] overflow-visible select-none"
      aria-label="Study group illustration"
      onMouseLeave={() => setHovered(null)}
    >
      {/* Shared desk baseline */}
      <line
        x1="28"
        y1="58"
        x2="232"
        y2="58"
        stroke="#27342f"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Student 1: Cap + coffee mug */}
      <g
        onMouseEnter={() => setHovered(0)}
        className="cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
      >
        <path
          d="M 55 34 C 55 24, 62 20, 72 20 C 82 20, 89 24, 89 34 Z"
          fill={hovered === 0 ? '#cfe3da' : '#f4f6f5'}
          stroke={hovered === 0 ? '#064e34' : strokeDefault}
          strokeWidth="1.3"
        />
        <circle cx="72" cy="18" r="7.5" fill="#fff" stroke={strokeDefault} strokeWidth="1.3" />
        <path
          d="M 64 15 C 66 9, 78 9, 80 15 Z"
          fill={hovered === 0 ? '#064e34' : '#fff'}
          stroke={strokeDefault}
          strokeWidth="1.3"
        />
        <circle cx="72" cy="9" r="1.4" fill={hovered === 0 ? '#064e34' : '#fff'} stroke={strokeDefault} strokeWidth="1.1" />
        <circle cx="69.5" cy="18.5" r="0.9" fill={strokeDefault} />
        <circle cx="74.5" cy="18.5" r="0.9" fill={strokeDefault} />
        <path d="M 70 21 Q 72 22.8 74 21" fill="none" stroke={strokeDefault} strokeWidth="1" strokeLinecap="round" />
        <rect x="57" y="34" width="30" height="24" rx="2.5" fill="#fff" stroke={strokeDefault} strokeWidth="1.35" />
        <circle cx="72" cy="46" r="1.6" fill={hovered === 0 ? '#064e34' : '#6c7a74'} />
        {/* Small mug */}
        <rect x="91" y="45" width="7" height="13" rx="1.5" fill={hovered === 0 ? '#cfe3da' : '#f4f6f5'} stroke={strokeDefault} strokeWidth="1.1" />
        <path d="M 98 48 C 101 48, 101 53, 98 53" fill="none" stroke={strokeDefault} strokeWidth="1" />
      </g>

      {/* Student 2: Bob hair + water bottle */}
      <g
        onMouseEnter={() => setHovered(1)}
        className="cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
      >
        <path
          d="M 116 32 C 115 16, 121 9, 130 9 C 139 9, 145 16, 144 32 Z"
          fill={hovered === 1 ? '#cfe3da' : '#e8eeeb'}
          stroke={hovered === 1 ? '#064e34' : strokeDefault}
          strokeWidth="1.3"
        />
        <circle cx="130" cy="21" r="7.5" fill="#fff" stroke={strokeDefault} strokeWidth="1.3" />
        <path d="M 123 19 C 126 14, 134 14, 137 19" fill="none" stroke={strokeDefault} strokeWidth="1.2" />
        <circle cx="127.5" cy="21.5" r="0.9" fill={strokeDefault} />
        <circle cx="132.5" cy="21.5" r="0.9" fill={strokeDefault} />
        <path d="M 128 24 Q 130 25.6 132 24" fill="none" stroke={strokeDefault} strokeWidth="1" strokeLinecap="round" />
        <rect x="115" y="34" width="30" height="24" rx="2.5" fill="#fff" stroke={strokeDefault} strokeWidth="1.35" />
        <circle cx="130" cy="46" r="1.6" fill={hovered === 1 ? '#064e34' : '#6c7a74'} />
        {/* Water bottle */}
        <rect x="149" y="38" width="5.5" height="20" rx="1.5" fill={hovered === 1 ? '#cfe3da' : '#f4f6f5'} stroke={strokeDefault} strokeWidth="1.1" />
        <rect x="150.5" y="35" width="2.5" height="3" rx="0.5" fill="#fff" stroke={strokeDefault} strokeWidth="1" />
      </g>

      {/* Student 3: Hood + glasses */}
      <g
        onMouseEnter={() => setHovered(2)}
        className="cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
      >
        <path
          d="M 171 36 C 170 14, 177 8, 187 8 C 197 8, 204 14, 203 36 Z"
          fill={hovered === 2 ? '#cfe3da' : '#e8eeeb'}
          stroke={hovered === 2 ? '#064e34' : strokeDefault}
          strokeWidth="1.3"
        />
        <circle cx="187" cy="21" r="7.5" fill="#fff" stroke={strokeDefault} strokeWidth="1.3" />
        <circle cx="184" cy="21.5" r="2.2" fill="none" stroke={strokeDefault} strokeWidth="1" />
        <circle cx="190" cy="21.5" r="2.2" fill="none" stroke={strokeDefault} strokeWidth="1" />
        <line x1="186.2" y1="21.5" x2="187.8" y2="21.5" stroke={strokeDefault} strokeWidth="1" />
        <circle cx="184" cy="21.5" r="0.7" fill={strokeDefault} />
        <circle cx="190" cy="21.5" r="0.7" fill={strokeDefault} />
        <path d="M 185.2 25.2 Q 187 26.5 188.8 25.2" fill="none" stroke={strokeDefault} strokeWidth="1" strokeLinecap="round" />
        <rect x="172" y="34" width="30" height="24" rx="2.5" fill="#fff" stroke={strokeDefault} strokeWidth="1.35" />
        <circle cx="187" cy="46" r="1.6" fill={hovered === 2 ? '#064e34' : '#6c7a74'} />
      </g>
    </svg>
  );
}

export default function Classroom() {
  const { isAuthorized, isLoading } = useRoleGuard(['student', 'faculty', 'admin']);
  const { user } = useAuth();

  const role = (user?.role || '').toLowerCase();
  const isStudent =
    role === 'student' ||
    (!role.includes('faculty') && !role.includes('teacher') && !role.includes('admin'));
  const studentSem = Number(user?.sem || user?.semester || 1);

  const [selectedSemFilter, setSelectedSemFilter] = useState<number | null>(null);
  const [channelTab, setChannelTab] = useState<ChannelTab>('all');
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearch, setInChatSearch] = useState('');
  const [filesDrawerOpen, setFilesDrawerOpen] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<AttachmentInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [localFallbackMessages, setLocalFallbackMessages] =
    useState<Record<number, ChatMessage[]>>(FALLBACK_MESSAGES);
  const [reactions, setReactions] = useState<
    Record<string, Record<string, { count: number; reacted: boolean }>>
  >({});
  const [openPickerMsgId, setOpenPickerMsgId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: backendRooms, isLoading: roomsLoading } = useQuery<ChatRoom[]>({
    queryKey: ['chatGroups', isStudent, studentSem, selectedSemFilter],
    queryFn: async () => {
      const semParam = isStudent
        ? studentSem
        : selectedSemFilter !== null
        ? selectedSemFilter
        : '';
      const url = semParam ? `/api/chat/groups/?sem=${semParam}` : `/api/chat/groups/`;
      const res = await api.get(url);
      return res.data;
    },
    enabled: Boolean(isAuthorized),
    retry: false,
  });

  const usingFallback = !backendRooms || backendRooms.length === 0;
  const rooms: ChatRoom[] = usingFallback
    ? FALLBACK_ROOMS.map((r) => ({ ...r, semester: studentSem }))
    : backendRooms.map((r) => ({ ...r, kind: r.kind || 'subject' }));

  useEffect(() => {
    if (rooms && rooms.length > 0) {
      const exists = rooms.some((r) => r.id === activeRoomId);
      if (!activeRoomId || !exists) {
        setActiveRoomId(rooms[0].id);
      }
    } else {
      setActiveRoomId(null);
      setMessages([]);
    }
  }, [rooms, activeRoomId]);

  const fetchMessages = useCallback(
    async (roomId: number) => {
      if (usingFallback) {
        setMessages(localFallbackMessages[roomId] || []);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
        return;
      }
      try {
        const res = await api.get(`/api/chat/groups/${roomId}/messages/`);
        setMessages(res.data);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      } catch (err: any) {
        if (err.response?.status === 403) {
          toast.error('You can only view chat groups belonging to your semester.');
        } else {
          setMessages(localFallbackMessages[roomId] || []);
        }
      }
    },
    [usingFallback, localFallbackMessages]
  );

  const connectWebSocket = useCallback(
    (roomId: number) => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      if (usingFallback) return;

      const token = getAccessToken() || '';
      if (!token || token.endsWith('.dev_signature')) return;

      let wsProtocol = 'ws:';
      let wsHost = 'localhost:8000';

      if (typeof window !== 'undefined') {
        wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        if (window.location.hostname === 'localhost' && window.location.port === '3000') {
          wsHost = 'localhost:8000';
        } else if (process.env.NEXT_PUBLIC_API_URL) {
          try {
            wsHost = new URL(process.env.NEXT_PUBLIC_API_URL).host;
          } catch {
            wsHost = window.location.host;
          }
        } else {
          wsHost = window.location.host;
        }
      }

      const wsUrl = `${wsProtocol}//${wsHost}/api/chat/ws/${roomId}/?token=${encodeURIComponent(
        token
      )}`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'new_message' && data.message) {
              const incoming: ChatMessage = {
                ...data.message,
                is_me: data.message.sender_id === user?.id,
              };
              setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) return prev;
                return [...prev, incoming];
              });
              setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
            }
          } catch {
            // ignore malformed ws frame
          }
        };

        ws.onclose = (event) => {
          if (event.code === 4003) {
            toast.error('Semester access restricted: You cannot join this chat room.');
          }
        };
      } catch {
        // ignore ws errors
      }
    },
    [user, usingFallback]
  );

  useEffect(() => {
    if (activeRoomId) {
      fetchMessages(activeRoomId);
      connectWebSocket(activeRoomId);
      setInChatSearch('');
      setInChatSearchOpen(false);
      setFilesDrawerOpen(false);
    }
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [activeRoomId, fetchMessages, connectWebSocket]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeMb =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
    setPendingAttachment({
      name: file.name,
      size: sizeMb,
      type: `${ext} Document`,
    });
    e.target.value = '';
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if ((!trimmed && !pendingAttachment) || !activeRoomId) return;

    if (usingFallback) {
      const newMsg: ChatMessage = {
        id: Date.now(),
        room_id: activeRoomId,
        sender_id: user?.id || 'me',
        sender_name: user?.username || 'You',
        sender_role: role || 'student',
        content: trimmed || `Shared ${pendingAttachment?.name}`,
        attachment: pendingAttachment || undefined,
        is_faculty: !isStudent,
        is_me: true,
        created_at: new Date().toISOString(),
      };
      setLocalFallbackMessages((prev) => ({
        ...prev,
        [activeRoomId]: [...(prev[activeRoomId] || []), newMsg],
      }));
      setMessages((prev) => [...prev, newMsg]);
      setMessageText('');
      setPendingAttachment(null);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      return;
    }

    const payloadContent = pendingAttachment
      ? `${trimmed ? trimmed + '\n' : ''}📎 ${pendingAttachment.name} (${pendingAttachment.size})`
      : trimmed;

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content: payloadContent }));
      setMessageText('');
      setPendingAttachment(null);
    } else {
      try {
        const res = await api.post(`/api/chat/groups/${activeRoomId}/messages/`, {
          content: payloadContent,
        });
        setMessages((prev) => [...prev, res.data]);
        setMessageText('');
        setPendingAttachment(null);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      } catch (err: any) {
        toast.error(err.response?.data?.detail || 'Failed to send message');
      }
    }
  };

  const toggleReaction = (msgKey: string, emoji: string) => {
    setReactions((prev) => {
      const msgReacts = { ...(prev[msgKey] || {}) };
      const existing = msgReacts[emoji];
      if (existing) {
        if (existing.reacted) {
          const nextCount = existing.count - 1;
          if (nextCount <= 0) delete msgReacts[emoji];
          else msgReacts[emoji] = { count: nextCount, reacted: false };
        } else {
          msgReacts[emoji] = { count: existing.count + 1, reacted: true };
        }
      } else {
        msgReacts[emoji] = { count: 1, reacted: true };
      }
      return { ...prev, [msgKey]: msgReacts };
    });
    setOpenPickerMsgId(null);
  };

  const handlePolishMessage = async () => {
    if (!messageText.trim()) return;
    const toastId = toast.loading('Polishing message with AI...');
    try {
      const res = await api.post('/Genai/api/genai/', {
        prompt: `Rewrite this message for an academic class group clearly and professionally: "${messageText}"`,
        question: `Rewrite this message for an academic class group clearly and professionally: "${messageText}"`,
      });
      toast.dismiss(toastId);
      const polished = res.data.response || res.data.answer;
      if (polished) {
        setMessageText(polished.replace(/^["']|["']$/g, '').trim());
        toast.success('Message enhanced!');
      }
    } catch {
      toast.dismiss(toastId);
      toast.error('AI assistant unavailable');
    }
  };

  useEffect(() => {
    if (openPickerMsgId === null) return;
    const handleClose = () => setOpenPickerMsgId(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPickerMsgId(null);
    };
    document.addEventListener('click', handleClose);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('click', handleClose);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openPickerMsgId]);

  if (isLoading || !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#f5f7f6] flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#064e34] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const activeRoom = rooms.find((r) => r.id === activeRoomId);

  const filteredRooms = rooms.filter((r) => {
    if (isStudent && r.semester && Number(r.semester) !== studentSem) return false;
    if (!isStudent && selectedSemFilter !== null && r.semester && Number(r.semester) !== selectedSemFilter)
      return false;
    if (channelTab === 'subjects' && r.kind === 'dm') return false;
    if (channelTab === 'dm' && r.kind !== 'dm') return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.subject_name || '').toLowerCase().includes(q) ||
      (r.short_name || '').toLowerCase().includes(q) ||
      (r.subject_code || '').toLowerCase().includes(q) ||
      (r.advisor || '').toLowerCase().includes(q)
    );
  });

  const visibleMessages = inChatSearch.trim()
    ? messages.filter(
        (m) =>
          (m.content || '').toLowerCase().includes(inChatSearch.toLowerCase()) ||
          (m.sender_name || '').toLowerCase().includes(inChatSearch.toLowerCase()) ||
          (m.attachment?.name || '').toLowerCase().includes(inChatSearch.toLowerCase())
      )
    : messages;

  const sharedFiles = messages
    .filter((m) => Boolean(m.attachment))
    .map((m) => ({ ...m.attachment!, sender: m.sender_name }));

  const headerTitle = activeRoom
    ? activeRoom.kind === 'dm'
      ? activeRoom.subject_name
      : `${activeRoom.subject_code} · ${activeRoom.subject_name}`
    : '';

  const ActiveRoomIcon = activeRoom ? getRoomIcon(activeRoom) : BookOpen;
  const branchShort = (user?.branch || user?.department || 'CS')
    .toString()
    .slice(0, 6)
    .toUpperCase();

  return (
    <div className="h-[100dvh] flex flex-col bg-[#f5f7f6] text-[#111b17] font-sans overflow-hidden pb-14 md:pb-0">
      <Navbar />
      <Toaster position="top-right" />

      <main className="flex-1 flex overflow-hidden w-full max-w-[1440px] mx-auto bg-white md:border-x border-[#e3e9e5]">
        {/* ── LEFT PANEL: CHANNELS & FACULTY DMs ───────────────────── */}
        <aside
          className={`${
            mobileShowChat ? 'hidden' : 'flex'
          } md:flex w-full md:w-[330px] lg:w-[356px] border-r border-[#e3e9e5] bg-white flex-col shrink-0`}
        >
          {/* Tabs + Search */}
          <div className="px-4 pt-4 pb-3 border-b border-[#eef2ef] space-y-3">
            {/* Segmented Tab Bar */}
            <div className="bg-[#eef1ef] p-1 rounded-xl grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'all', label: `All (${rooms.length})` },
                  { id: 'subjects', label: 'Subjects' },
                  { id: 'dm', label: 'Faculty DM' },
                ] as const
              ).map((tab) => {
                const active = channelTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChannelTab(tab.id)}
                    className={`py-1.5 px-2 rounded-lg text-[12px] transition-all whitespace-nowrap ${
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

            {!isStudent && (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSemFilter(selectedSemFilter === s ? null : s)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition border ${
                      selectedSemFilter === s
                        ? 'bg-[#064e34] border-[#064e34] text-white'
                        : 'bg-[#f5f7f6] border-[#e3e9e5] text-[#55635d] hover:bg-[#e8eeeb]'
                    }`}
                  >
                    Sem {s}
                  </button>
                ))}
              </div>
            )}

            {/* Search Input */}
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#697872]"
              />
              <input
                type="text"
                placeholder="Search classrooms or faculty..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 bg-[#f5f7f6] border border-[#e3e9e5] rounded-lg pl-9 pr-8 text-[12.5px] text-[#111b17] placeholder-[#6b7a73] focus:outline-none focus:border-[#064e34] focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7a73] hover:text-[#111b17]"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Room Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#eef2ef]">
            {roomsLoading && !usingFallback ? (
              <div className="p-8 text-center text-xs text-[#55635d]">
                Loading classrooms...
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#55635d] space-y-2">
                <BookOpen size={22} className="mx-auto text-[#7a8983]" />
                <p className="font-semibold text-[#111b17]">No classrooms found</p>
              </div>
            ) : (
              filteredRooms.map((room) => {
                const isActive = activeRoomId === room.id;
                const isDm = room.kind === 'dm';
                const RoomIcon = getRoomIcon(room);
                const labelTitle = room.short_name || `${room.subject_code} · ${room.subject_name}`;

                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setActiveRoomId(room.id);
                      setMobileShowChat(true);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-center gap-3 ${
                      isActive ? 'bg-[#e6f0eb]' : 'hover:bg-[#f6f9f7]'
                    }`}
                  >
                    {/* Leading Icon / Avatar */}
                    <div className="relative shrink-0">
                      {isDm ? (
                        <div className="w-10 h-10 rounded-full bg-[#cfe3da] text-[#064e34] flex items-center justify-center font-bold text-[12.5px]">
                          {getInitials(room.subject_name)}
                        </div>
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                            isActive
                              ? 'bg-[#064e34] text-white'
                              : 'bg-[#eef2f0] text-[#35463f]'
                          }`}
                        >
                          <RoomIcon size={17} strokeWidth={1.9} />
                        </div>
                      )}
                      {isDm && room.online && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#0b7a52] border-2 border-white" />
                      )}
                    </div>

                    {/* Text Meta */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[13.5px] font-bold text-[#111b17] truncate">
                          {labelTitle}
                        </h4>
                        <span className="font-mono text-[10.5px] font-medium text-[#4c5b55] shrink-0">
                          {room.last_time || ''}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] text-[#55635d] truncate">
                          {room.last_message || 'No messages yet'}
                        </p>

                        {room.unread_count && room.unread_count > 0 ? (
                          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#064e34] text-white text-[10.5px] font-bold leading-none shrink-0">
                            {room.unread_count}
                          </span>
                        ) : isDm ? (
                          <span className="text-[11px] font-semibold text-[#55635d] shrink-0">
                            Faculty
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom Study Group Card */}
          <div className="p-3.5 border-t border-[#eef2ef] bg-white shrink-0">
            <div className="rounded-xl border border-[#e3e9e5] bg-[#fcfdfd] px-3 pt-2.5 pb-1.5 overflow-hidden">
              <SidebarStudyGroupArt />
            </div>
          </div>
        </aside>

        {/* ── RIGHT PANEL: CHAT STREAM ─────────────────────────────── */}
        <section
          className={`${
            mobileShowChat ? 'flex' : 'hidden'
          } md:flex flex-1 flex-col bg-[#f7f9f8] relative overflow-hidden`}
        >
          {activeRoom ? (
            <>
              {/* Channel Header */}
              <header className="h-16 px-4 sm:px-6 border-b border-[#e3e9e5] bg-white flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="md:hidden p-1.5 rounded-lg text-[#4c5b55] hover:bg-[#f2f5f3]"
                    aria-label="Back to classrooms"
                  >
                    <ChevronLeft size={20} />
                  </button>

                  {activeRoom.kind === 'dm' ? (
                    <div className="w-9 h-9 rounded-full bg-[#cfe3da] text-[#064e34] flex items-center justify-center font-bold text-[12px] shrink-0">
                      {getInitials(activeRoom.subject_name)}
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#064e34] text-white flex items-center justify-center shrink-0">
                      <ActiveRoomIcon size={17} strokeWidth={1.9} />
                    </div>
                  )}

                  <h3 className="text-[16px] sm:text-[17px] font-bold text-[#111b17] tracking-tight truncate">
                    {headerTitle}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearchOpen((prev) => !prev);
                      setFilesDrawerOpen(false);
                    }}
                    title="Search in conversation"
                    className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${
                      inChatSearchOpen
                        ? 'bg-[#cfe3da] border-[#a8cbba] text-[#064e34]'
                        : 'bg-[#f4f6f5] border-[#e3e9e5] text-[#35463f] hover:border-[#a8cbba] hover:text-[#064e34]'
                    }`}
                  >
                    <Search size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFilesDrawerOpen((prev) => !prev);
                      setInChatSearchOpen(false);
                    }}
                    title="Shared files"
                    className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${
                      filesDrawerOpen
                        ? 'bg-[#cfe3da] border-[#a8cbba] text-[#064e34]'
                        : 'bg-[#f4f6f5] border-[#e3e9e5] text-[#35463f] hover:border-[#a8cbba] hover:text-[#064e34]'
                    }`}
                  >
                    <Folder size={15} />
                  </button>
                </div>
              </header>

              {/* Slide-down In-chat Search */}
              {inChatSearchOpen && (
                <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-[#e3e9e5] flex items-center gap-2 shrink-0">
                  <Search size={14} className="text-[#697872]" />
                  <input
                    type="text"
                    value={inChatSearch}
                    onChange={(e) => setInChatSearch(e.target.value)}
                    placeholder="Filter messages or files in this channel..."
                    autoFocus
                    className="flex-1 bg-transparent text-[13px] text-[#111b17] placeholder-[#6b7a73] focus:outline-none"
                  />
                  {inChatSearch && (
                    <button
                      type="button"
                      onClick={() => setInChatSearch('')}
                      className="text-xs font-medium text-[#064e34] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearch('');
                      setInChatSearchOpen(false);
                    }}
                    className="p-1 text-[#6b7a73] hover:text-[#111b17]"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Shared Files Panel */}
              {filesDrawerOpen && (
                <div className="px-4 sm:px-6 py-3 bg-white border-b border-[#e3e9e5] space-y-2 shrink-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#111b17]">
                      Shared Files ({sharedFiles.length})
                    </span>
                    <Link
                      href="/study-notes"
                      className="font-semibold text-[#064e34] hover:underline"
                    >
                      Open Study Notes →
                    </Link>
                  </div>
                  {sharedFiles.length === 0 ? (
                    <p className="text-xs text-[#55635d]">
                      No files attached in this channel yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {sharedFiles.map((f, i) => (
                        <div
                          key={`${f.name}-${i}`}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#f4f6f5] border border-[#e3e9e5] text-xs"
                        >
                          <FileText size={13} className="text-[#064e34]" />
                          <span className="font-medium text-[#111b17]">{f.name}</span>
                          <span className="text-[#697872] font-mono text-[10.5px]">{f.size}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pinned Message Banner */}
              {activeRoom.pinned_message && (
                <div className="px-4 sm:px-6 py-2 bg-[#d7e8e0] border-b border-[#c1d9ce] flex items-center justify-between gap-3 text-[12px] text-[#173026] shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Pin size={13} className="text-[#064e34] shrink-0 rotate-45" />
                    <p className="truncate">
                      <strong className="font-semibold">Pinned:</strong>{' '}
                      {activeRoom.pinned_message}
                    </p>
                  </div>
                  {activeRoom.kind !== 'dm' && (
                    <span className="font-mono font-bold text-[11px] text-[#064e34] shrink-0">
                      {activeRoom.subject_code}
                    </span>
                  )}
                </div>
              )}

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-5 space-y-4">
                {visibleMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#55635d] space-y-2">
                    <div className="w-11 h-11 rounded-xl bg-[#e6f0eb] flex items-center justify-center text-[#064e34] border border-[#c8ded3]">
                      <MessageSquare size={20} />
                    </div>
                    <h4 className="text-base font-bold text-[#111b17]">
                      {inChatSearch ? 'No matching messages' : `Welcome to ${headerTitle}`}
                    </h4>
                    <p className="text-xs max-w-sm">
                      {inChatSearch
                        ? 'Try a different keyword or clear the search filter.'
                        : 'Ask doubts, share lecture slides, and collaborate with faculty and classmates.'}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Date Separator Pill */}
                    <div className="flex justify-center pb-1">
                      <span className="px-3.5 py-1 rounded-md bg-[#e6ebe8] text-[10.5px] font-bold uppercase tracking-wider text-[#4a5952]">
                        Today
                      </span>
                    </div>

                    {visibleMessages.map((msg, index) => {
                      const isMe = msg.is_me;
                      const isFacultyMsg =
                        msg.is_faculty || msg.sender_role?.toLowerCase() === 'faculty';
                      const msgKey = String(msg.id ?? `${activeRoom.id}-${index}`);
                      const msgReacts = Object.entries(reactions[msgKey] || {});
                      const pickerOpen = openPickerMsgId === msgKey;

                      if (isMe) {
                        return (
                          <div
                            key={msgKey}
                            className="group flex flex-col items-end max-w-[88%] sm:max-w-[66%] ml-auto space-y-1 relative"
                          >
                            <div className="flex items-center gap-1.5 w-full justify-end relative">
                              {/* Reaction Picker */}
                              <div
                                className="relative flex items-center shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenPickerMsgId(pickerOpen ? null : msgKey)
                                  }
                                  title="React to message"
                                  className={`p-1.5 rounded-full text-[#697872] hover:text-[#064e34] hover:bg-white border border-transparent hover:border-[#e3e9e5] transition-opacity ${
                                    pickerOpen
                                      ? 'opacity-100 bg-white border-[#e3e9e5] text-[#064e34]'
                                      : 'opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  <SmilePlus size={15} />
                                </button>

                                {pickerOpen && (
                                  <div className="absolute right-0 bottom-9 z-30 flex items-center gap-1 bg-white border border-[#e3e9e5] rounded-full px-2 py-1 shadow-md">
                                    {QUICK_REACTIONS.map((emoji) => {
                                      const activeEmoji = reactions[msgKey]?.[emoji]?.reacted;
                                      return (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => toggleReaction(msgKey, emoji)}
                                          className={`w-7 h-7 rounded-full flex items-center justify-center text-base hover:scale-125 transition-transform ${
                                            activeEmoji ? 'bg-[#e6f0eb]' : 'hover:bg-[#f4f6f5]'
                                          }`}
                                        >
                                          {emoji}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              <div className="rounded-xl bg-[#064e34] text-white px-4 py-3 text-[13.5px] leading-relaxed shadow-[0_1px_3px_rgba(6,78,52,0.18)] whitespace-pre-wrap break-words min-w-[160px]">
                                {msg.attachment && (
                                  <div className="mb-2 rounded-lg bg-white/10 border border-white/20 px-3 py-2 flex items-center gap-2.5 text-xs">
                                    <FileText size={15} className="text-emerald-200 shrink-0" />
                                    <div className="min-w-0">
                                      <p className="font-semibold truncate">{msg.attachment.name}</p>
                                      <p className="text-emerald-100/80 text-[10.5px] font-mono">
                                        {msg.attachment.size} · {msg.attachment.type}
                                      </p>
                                    </div>
                                  </div>
                                )}
                                <p>{msg.content}</p>
                                <div className="flex items-center justify-end gap-1 mt-1.5 font-mono text-[10.5px] text-emerald-100/85">
                                  <span>{formatMessageTime(msg.created_at)}</span>
                                  <CheckCheck size={13} className="text-emerald-200" />
                                </div>
                              </div>
                            </div>

                            {msgReacts.length > 0 && (
                              <div className="flex flex-wrap justify-end gap-1 pr-1">
                                {msgReacts.map(([emoji, info]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => toggleReaction(msgKey, emoji)}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${
                                      info.reacted
                                        ? 'bg-[#e6f0eb] border-[#064e34]/35 text-[#064e34]'
                                        : 'bg-white border-[#e3e9e5] text-[#55635d]'
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    <span>{info.count}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={msgKey}
                          className="group flex flex-col items-start max-w-[90%] sm:max-w-[70%] space-y-1 relative"
                        >
                          <div className="flex items-center gap-1.5 relative max-w-full">
                            <div className="rounded-xl bg-white border border-[#e3e9e5] px-4 py-3 text-[#14201b] shadow-[0_1px_2px_rgba(16,24,20,0.03)] min-w-[240px]">
                              {/* Sender Header Inside Bubble */}
                              <div className="flex items-center gap-2 text-[12.5px] mb-1.5 flex-wrap">
                                <span
                                  className={`font-semibold ${
                                    isFacultyMsg ? 'text-[#111b17]' : 'text-[#4c5b55]'
                                  }`}
                                >
                                  {msg.sender_name}
                                  {!isFacultyMsg && (
                                    <span className="font-normal text-[#697872]">
                                      {' '}
                                      · {msg.sender_meta || `Sem ${activeRoom.semester}`}
                                    </span>
                                  )}
                                </span>
                                {isFacultyMsg && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#cfe3da] text-[#064e34] text-[10.5px] font-semibold leading-none">
                                    Faculty
                                  </span>
                                )}
                              </div>

                              {/* Optional Embedded File Card */}
                              {msg.attachment && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    msg.attachment?.url
                                      ? window.open(msg.attachment.url, '_blank')
                                      : toast.success(`Downloading ${msg.attachment?.name}...`)
                                  }
                                  className="w-full mb-2.5 rounded-lg bg-[#f4f6f5] border border-[#e3e9e5] hover:border-[#a8cbba] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition group/file"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-8 h-8 rounded-md bg-white border border-[#e3e9e5] flex items-center justify-center shrink-0">
                                      <FileText size={16} className="text-[#c2542d]" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-[13px] font-mono font-semibold text-[#111b17] truncate">
                                        {msg.attachment.name}
                                      </p>
                                      <p className="text-[11px] text-[#55635d] font-mono">
                                        {msg.attachment.size} · {msg.attachment.type}
                                      </p>
                                    </div>
                                  </div>
                                  <Download
                                    size={15}
                                    className="text-[#35463f] group-hover/file:text-[#064e34] shrink-0"
                                  />
                                </button>
                              )}

                              {/* Message Text */}
                              <p className="text-[13.5px] text-[#1b2923] leading-relaxed whitespace-pre-wrap break-words">
                                {msg.content}
                              </p>

                              {/* Timestamp Inside Bubble */}
                              <p className="text-right font-mono text-[10.5px] text-[#5d6c65] mt-1.5">
                                {formatMessageTime(msg.created_at)}
                              </p>
                            </div>

                            {/* Reaction Picker */}
                            <div
                              className="relative flex items-center shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenPickerMsgId(pickerOpen ? null : msgKey)
                                }
                                title="React to message"
                                className={`p-1.5 rounded-full text-[#697872] hover:text-[#064e34] hover:bg-white border border-transparent hover:border-[#e3e9e5] transition-opacity ${
                                  pickerOpen
                                    ? 'opacity-100 bg-white border-[#e3e9e5] text-[#064e34]'
                                    : 'opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                <SmilePlus size={15} />
                              </button>

                              {pickerOpen && (
                                <div className="absolute left-0 bottom-9 z-30 flex items-center gap-1 bg-white border border-[#e3e9e5] rounded-full px-2 py-1 shadow-md">
                                  {QUICK_REACTIONS.map((emoji) => {
                                    const activeEmoji = reactions[msgKey]?.[emoji]?.reacted;
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => toggleReaction(msgKey, emoji)}
                                        className={`w-7 h-7 rounded-full flex items-center justify-center text-base hover:scale-125 transition-transform ${
                                          activeEmoji ? 'bg-[#e6f0eb]' : 'hover:bg-[#f4f6f5]'
                                        }`}
                                      >
                                        {emoji}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>

                          {msgReacts.length > 0 && (
                            <div className="flex flex-wrap gap-1 pl-1">
                              {msgReacts.map(([emoji, info]) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => toggleReaction(msgKey, emoji)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${
                                    info.reacted
                                      ? 'bg-[#e6f0eb] border-[#064e34]/35 text-[#064e34]'
                                      : 'bg-white border-[#e3e9e5] text-[#55635d]'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  <span>{info.count}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer Bar */}
              <div className="px-4 sm:px-6 py-3 bg-white border-t border-[#e3e9e5] shrink-0 space-y-2">
                {pendingAttachment && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#e6f0eb] border border-[#c1d9ce] text-xs text-[#064e34]">
                    <FileText size={13} />
                    <span className="font-semibold truncate max-w-[220px]">
                      {pendingAttachment.name}
                    </span>
                    <span className="font-mono text-[10.5px] opacity-80">
                      {pendingAttachment.size}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      className="ml-1 hover:text-[#111b17]"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFilePick}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach file"
                    className="w-9 h-9 rounded-full text-[#4c5b55] hover:text-[#064e34] hover:bg-[#edf5f1] flex items-center justify-center transition shrink-0"
                  >
                    <Paperclip size={17} />
                  </button>

                  <div className="flex-1 bg-[#edf0ee] border border-[#e0e6e2] rounded-full relative focus-within:border-[#064e34] focus-within:bg-white transition">
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={`Message ${headerTitle}...`}
                      className="w-full bg-transparent py-2.5 px-4 text-[13.5px] text-[#111b17] placeholder-[#687670] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!messageText.trim() && !pendingAttachment}
                    className="inline-flex items-center gap-2 bg-[#064e34] hover:bg-[#053e29] text-white px-5 py-2.5 rounded-full text-[13.5px] font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    <span>Send</span>
                    <Send size={14} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#55635d] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#e6f0eb] border border-[#c8ded3] flex items-center justify-center text-[#064e34]">
                <BookOpen size={22} />
              </div>
              <h3 className="text-lg font-bold text-[#111b17]">Select a Classroom</h3>
              <p className="text-xs max-w-sm">
                Choose a subject channel or faculty DM from the left panel to join the conversation.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
