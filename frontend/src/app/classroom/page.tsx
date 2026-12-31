'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useRoleGuard } from '../../hooks/useRoleGuard';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { getAccessToken } from '../../lib/auth';
import Navbar from '../../components/Navbar';
import DashboardCreature, { CreatureVariant } from '../../components/DashboardCreatures';
import {
  Send,
  Wand2,
  Search,
  ChevronLeft,
  MessageSquare,
  BookOpen,
  SmilePlus,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

interface ChatRoom {
  id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  semester: number;
  advisor?: string;
  room_location?: string;
  last_message?: string;
  last_time?: string;
  message_count: number;
}

interface ChatMessage {
  id: number;
  room_id: number;
  sender_id: number | string;
  sender_name: string;
  sender_role: string;
  sender_avatar?: string;
  content: string;
  is_faculty: boolean;
  is_me: boolean;
  created_at: string;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const CREATURE_ORDER: CreatureVariant[] = [
  'beanie-coffee',
  'bob-headphones',
  'hoodie-peeking',
  'cap-minimal',
];

const FALLBACK_ROOMS: ChatRoom[] = [
  {
    id: 901,
    subject_id: 101,
    subject_code: 'CSE-4A',
    subject_name: '4th Sem CSE · Section A',
    semester: 4,
    advisor: 'Prof. R. Kulkarni',
    room_location: 'Room 204',
    last_message: 'You: Sharing the updated lab timetable now.',
    last_time: '11:08 AM',
    message_count: 4,
  },
  {
    id: 902,
    subject_id: 102,
    subject_code: 'CSE-4B',
    subject_name: '4th Sem CSE · Section B',
    semester: 4,
    advisor: 'Prof. A. Nair',
    room_location: 'Room 206',
    last_message: 'Rohan: Anyone swapping the Thursday lab sl...',
    last_time: '10:05 AM',
    message_count: 2,
  },
  {
    id: 903,
    subject_id: 103,
    subject_code: 'CSE-4-ALL',
    subject_name: '4th Sem CSE · Combined Batch',
    semester: 4,
    advisor: 'Prof. S. Iyer',
    room_location: 'Auditorium B',
    last_message: 'Prof. S. Iyer: Mid-term seating chart is up.',
    last_time: '8:50 AM',
    message_count: 2,
  },
  {
    id: 904,
    subject_id: 104,
    subject_code: 'CSE-LAB-A2',
    subject_name: 'Lab Batch A2 · Systems & DBMS',
    semester: 4,
    advisor: 'Prof. V. Menon',
    room_location: 'Systems Lab 2',
    last_message: 'Nisha: Shared the starter repo for Lab 4.',
    last_time: 'Yesterday',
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
        "Section A's Friday morning tutorial has moved from Room 204 to Seminar Hall B so everyone has power outlets for the lab walkthrough.",
      is_faculty: true,
      is_me: false,
      created_at: new Date(new Date().setHours(10, 15, 0, 0)).toISOString(),
    },
    {
      id: 2,
      room_id: 901,
      sender_id: 11,
      sender_name: 'Aarav',
      sender_role: 'student',
      content:
        'Does anyone have the updated Section A lab batch split for Tuesday and Thursday afternoons?',
      is_faculty: false,
      is_me: false,
      created_at: new Date(new Date().setHours(10, 42, 0, 0)).toISOString(),
    },
    {
      id: 3,
      room_id: 901,
      sender_id: 12,
      sender_name: 'Diya',
      sender_role: 'student',
      content:
        'Yes—USNs 501–535 are in Batch A1 (Tuesday) and 536–572 are in Batch A2 (Thursday).',
      is_faculty: false,
      is_me: false,
      created_at: new Date(new Date().setHours(11, 4, 0, 0)).toISOString(),
    },
    {
      id: 4,
      room_id: 901,
      sender_id: 'me',
      sender_name: 'You',
      sender_role: 'student',
      content: 'Got it, thanks! Sharing the updated lab timetable in Study Notes now.',
      is_faculty: false,
      is_me: true,
      created_at: new Date(new Date().setHours(11, 8, 0, 0)).toISOString(),
    },
  ],
  902: [
    {
      id: 21,
      room_id: 902,
      sender_id: 21,
      sender_name: 'Rohan',
      sender_role: 'student',
      content: 'Anyone swapping the Thursday lab slot for Friday morning?',
      is_faculty: false,
      is_me: false,
      created_at: new Date(new Date().setHours(10, 5, 0, 0)).toISOString(),
    },
  ],
  903: [
    {
      id: 31,
      room_id: 903,
      sender_id: 31,
      sender_name: 'Prof. S. Iyer',
      sender_role: 'faculty',
      content: 'Mid-term seating chart is up in the Notices section.',
      is_faculty: true,
      is_me: false,
      created_at: new Date(new Date().setHours(8, 50, 0, 0)).toISOString(),
    },
  ],
  904: [
    {
      id: 41,
      room_id: 904,
      sender_id: 41,
      sender_name: 'Nisha',
      sender_role: 'student',
      content: 'Shared the starter repo for Lab 4 in the class drive.',
      is_faculty: false,
      is_me: false,
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
};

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
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function Classroom() {
  const { isAuthorized, isLoading } = useRoleGuard(['student', 'faculty', 'admin']);
  const { user } = useAuth();

  const role = (user?.role || '').toLowerCase();
  const isStudent =
    role === 'student' ||
    (!role.includes('faculty') && !role.includes('teacher') && !role.includes('admin'));
  const studentSem = Number(user?.sem || user?.semester || 4);

  const [selectedSemFilter, setSelectedSemFilter] = useState<number | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [hoveredRoomIdx, setHoveredRoomIdx] = useState<number | null>(null);
  const [headerHovered, setHeaderHovered] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [localFallbackMessages, setLocalFallbackMessages] =
    useState<Record<number, ChatMessage[]>>(FALLBACK_MESSAGES);
  const [reactions, setReactions] = useState<
    Record<string, Record<string, { count: number; reacted: boolean }>>
  >({
    '1': { '👍': { count: 3, reacted: false }, '🙏': { count: 1, reacted: false } },
    '3': { '❤️': { count: 2, reacted: true } },
  });
  const [openPickerMsgId, setOpenPickerMsgId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
  const rooms = usingFallback
    ? FALLBACK_ROOMS.map((r) => ({ ...r, semester: studentSem }))
    : backendRooms;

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
    }
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [activeRoomId, fetchMessages, connectWebSocket]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || !activeRoomId) return;

    if (usingFallback) {
      const newMsg: ChatMessage = {
        id: Date.now(),
        room_id: activeRoomId,
        sender_id: user?.id || 'me',
        sender_name: user?.username || 'You',
        sender_role: role || 'student',
        content: trimmed,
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
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content: trimmed }));
      setMessageText('');
    } else {
      try {
        const res = await api.post(`/api/chat/groups/${activeRoomId}/messages/`, {
          content: trimmed,
        });
        setMessages((prev) => [...prev, res.data]);
        setMessageText('');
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
          if (nextCount <= 0) {
            delete msgReacts[emoji];
          } else {
            msgReacts[emoji] = { count: nextCount, reacted: false };
          }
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

  const activeRoomIndex = Math.max(
    0,
    rooms.findIndex((r) => r.id === activeRoomId)
  );
  const activeRoom = rooms.find((r) => r.id === activeRoomId);
  const activeCreatureVariant = CREATURE_ORDER[activeRoomIndex % CREATURE_ORDER.length];

  const filteredRooms = rooms.filter((r) => {
    if (isStudent && r.semester && Number(r.semester) !== studentSem) return false;
    if (!isStudent && selectedSemFilter !== null && r.semester && Number(r.semester) !== selectedSemFilter)
      return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return r.subject_name.toLowerCase().includes(q) || r.subject_code.toLowerCase().includes(q);
  });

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
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-[#0b6343] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-white text-[#141e1a] font-sans overflow-hidden pb-14 md:pb-0">
      <Navbar />
      <Toaster position="top-right" />

      <main className="flex-1 flex overflow-hidden">
        {/* ── LEFT PANEL: CLASS CHANNELS ───────────────────────────── */}
        <aside
          className={`${
            mobileShowChat ? 'hidden' : 'flex'
          } md:flex w-full md:w-[320px] lg:w-[340px] border-r border-[#e7ece9] bg-white flex-col shrink-0`}
        >
          {/* Sidebar Header */}
          <div className="px-5 pt-5 pb-4 border-b border-[#e7ece9] space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-[20px] font-semibold text-[#141e1a] leading-tight">
                  Class Channels
                </h2>
                <p className="text-[12px] text-[#6b7873] mt-0.5">Live discussion groups</p>
              </div>

              {isStudent && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#eef6f2] text-[#0b6343] border border-[#cde3d7]">
                  Sem {studentSem}
                </span>
              )}
            </div>

            {!isStudent && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSemFilter(selectedSemFilter === s ? null : s)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition border ${
                      selectedSemFilter === s
                        ? 'bg-[#0b6343] border-[#0b6343] text-white'
                        : 'bg-[#f8faf9] border-[#e7ece9] text-[#5a6862] hover:bg-[#eef2f0]'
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
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8782]"
              />
              <input
                type="text"
                placeholder="Search class groups..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#f8faf9] border border-[#e2e8e4] rounded-xl pl-9 pr-3 py-2 text-[12.5px] text-[#141e1a] placeholder-[#7a8782] focus:outline-none focus:border-[#0b6343] focus:bg-white transition"
              />
            </div>
          </div>

          {/* Channels List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#e7ece9]">
            {roomsLoading && !usingFallback ? (
              <div className="p-8 text-center text-xs text-[#6b7873]">
                Loading class channels...
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6b7873] space-y-2">
                <BookOpen size={22} className="mx-auto text-[#7a8782]" />
                <p className="font-semibold text-[#141e1a]">No channels found</p>
              </div>
            ) : (
              filteredRooms.map((room, idx) => {
                const isActive = activeRoomId === room.id;
                const variant = CREATURE_ORDER[idx % CREATURE_ORDER.length];

                return (
                  <button
                    key={room.id}
                    type="button"
                    onMouseEnter={() => setHoveredRoomIdx(idx)}
                    onMouseLeave={() => setHoveredRoomIdx(null)}
                    onClick={() => {
                      setActiveRoomId(room.id);
                      setMobileShowChat(true);
                    }}
                    className={`w-full text-left px-5 py-4 transition-colors flex items-center justify-between gap-3 ${
                      isActive ? 'bg-[#f3f8f5]' : 'hover:bg-[#f9fbfa]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-semibold uppercase tracking-wide ${
                            isActive ? 'text-[#0b6343]' : 'text-[#5a6862]'
                          }`}
                        >
                          {room.subject_code}
                        </span>
                        <span className="text-[#7a8782] shrink-0">
                          {room.last_time || ''}
                        </span>
                      </div>

                      <h4 className="font-serif text-[14.5px] font-semibold text-[#141e1a] truncate">
                        {room.subject_name}
                      </h4>

                      <p className="text-[12px] text-[#6b7873] truncate">
                        {room.last_message || 'No messages yet'}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <DashboardCreature
                        variant={variant}
                        size="sm"
                        isHovered={hoveredRoomIdx === idx}
                      />
                    </div>
                  </button>
                );
              })
            )}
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
              <div
                onMouseEnter={() => setHeaderHovered(true)}
                onMouseLeave={() => setHeaderHovered(false)}
                className="border-b border-[#e7ece9] px-5 sm:px-7 py-4 flex items-center justify-between bg-white shrink-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="md:hidden p-1.5 rounded-lg text-[#5a6862] hover:bg-[#f4f7f5]"
                    aria-label="Back to channels"
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#eef6f2] text-[#0b6343] font-semibold border border-[#d4e7dc]">
                        {activeRoom.subject_code}
                      </span>
                      <span className="text-[#6b7873]">
                        Advisor: {activeRoom.advisor || 'Prof. R. Kulkarni'} ·{' '}
                        {activeRoom.room_location || `Sem ${activeRoom.semester}`}
                      </span>
                    </div>

                    <h3 className="font-serif text-[20px] sm:text-[22px] font-semibold text-[#141e1a] truncate">
                      {activeRoom.subject_name}
                    </h3>
                  </div>
                </div>

                {/* Header Creature (changes color on hover) */}
                <div className="hidden sm:block shrink-0">
                  <DashboardCreature
                    variant={activeCreatureVariant}
                    size="sm"
                    isHovered={headerHovered}
                    className="scale-110"
                  />
                </div>
              </div>

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-5">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#6b7873] space-y-2">
                    <div className="w-11 h-11 rounded-xl bg-[#eef6f2] flex items-center justify-center text-[#0b6343] border border-[#d4e7dc]">
                      <MessageSquare size={20} />
                    </div>
                    <h4 className="font-serif text-base font-semibold text-[#141e1a]">
                      Welcome to {activeRoom.subject_name}
                    </h4>
                    <p className="text-xs max-w-sm">
                      Ask doubts, share notes, and collaborate with your classmates and faculty.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Date Pill */}
                    <div className="flex justify-center">
                      <span className="px-3.5 py-1 rounded-full bg-white border border-[#e7ece9] text-[11px] font-medium text-[#6b7873] shadow-2xs">
                        Today
                      </span>
                    </div>

                    {messages.map((msg, index) => {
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
                            className="group flex flex-col items-end max-w-[85%] sm:max-w-[70%] ml-auto space-y-1 relative"
                          >
                            <div className="flex items-center gap-1.5 relative">
                              {/* Reaction Trigger & Floating Picker */}
                              <div className="relative flex items-center" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenPickerMsgId(pickerOpen ? null : msgKey)
                                  }
                                  title="React to message"
                                  className={`p-1.5 rounded-full text-[#7a8782] hover:text-[#0b6343] hover:bg-white border border-transparent hover:border-[#e7ece9] transition-opacity ${
                                    pickerOpen
                                      ? 'opacity-100 bg-white border-[#e7ece9] text-[#0b6343]'
                                      : 'opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  <SmilePlus size={15} />
                                </button>

                                {pickerOpen && (
                                  <div className="absolute right-0 bottom-9 z-30 flex items-center gap-1 bg-white border border-[#e7ece9] rounded-full px-2 py-1 shadow-md">
                                    {QUICK_REACTIONS.map((emoji) => {
                                      const activeEmoji = reactions[msgKey]?.[emoji]?.reacted;
                                      return (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => toggleReaction(msgKey, emoji)}
                                          className={`w-7 h-7 rounded-full flex items-center justify-center text-base hover:scale-125 transition-transform ${
                                            activeEmoji ? 'bg-[#eef6f2]' : 'hover:bg-[#f4f7f5]'
                                          }`}
                                        >
                                          {emoji}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              <div className="rounded-xl bg-[#0b6343] text-white px-4 py-2.5 text-[13.5px] leading-relaxed shadow-xs whitespace-pre-wrap break-words">
                                {msg.content}
                              </div>
                            </div>

                            {msgReacts.length > 0 && (
                              <div className="flex flex-wrap justify-end gap-1 -mt-0.5 pr-1">
                                {msgReacts.map(([emoji, info]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => toggleReaction(msgKey, emoji)}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${
                                      info.reacted
                                        ? 'bg-[#eef6f2] border-[#0b6343]/40 text-[#0b6343]'
                                        : 'bg-white border-[#e7ece9] text-[#5a6862] hover:border-[#cbd4cf]'
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    <span>{info.count}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            <span className="text-[10.5px] text-[#7a8782] pr-1">
                              {formatMessageTime(msg.created_at)}
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={msgKey}
                          className="group flex items-end gap-2.5 max-w-[88%] sm:max-w-[72%]"
                        >
                          {/* Avatar at bottom-left */}
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-[10.5px] font-semibold shrink-0 mb-5 ${
                              isFacultyMsg
                                ? 'bg-[#e6f3ec] text-[#0b6343] border border-[#cde3d7]'
                                : 'bg-[#eef1ef] text-[#4b5853] border border-[#dde4e0]'
                            }`}
                          >
                            {getInitials(msg.sender_name)}
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 text-[11.5px] pl-0.5">
                              <span className="font-semibold text-[#141e1a]">
                                {msg.sender_name}
                              </span>
                              {isFacultyMsg && (
                                <span className="text-[#0b6343] font-semibold text-[11px]">
                                  Faculty
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 relative">
                              <div className="rounded-xl bg-white border border-[#e7ece9] px-4 py-3 text-[13.5px] text-[#141e1a] leading-relaxed shadow-2xs whitespace-pre-wrap break-words">
                                {msg.content}
                              </div>

                              {/* Reaction Trigger & Floating Picker */}
                              <div className="relative flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenPickerMsgId(pickerOpen ? null : msgKey)
                                  }
                                  title="React to message"
                                  className={`p-1.5 rounded-full text-[#7a8782] hover:text-[#0b6343] hover:bg-white border border-transparent hover:border-[#e7ece9] transition-opacity ${
                                    pickerOpen
                                      ? 'opacity-100 bg-white border-[#e7ece9] text-[#0b6343]'
                                      : 'opacity-0 group-hover:opacity-100'
                                  }`}
                                >
                                  <SmilePlus size={15} />
                                </button>

                                {pickerOpen && (
                                  <div className="absolute left-0 bottom-9 z-30 flex items-center gap-1 bg-white border border-[#e7ece9] rounded-full px-2 py-1 shadow-md">
                                    {QUICK_REACTIONS.map((emoji) => {
                                      const activeEmoji = reactions[msgKey]?.[emoji]?.reacted;
                                      return (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => toggleReaction(msgKey, emoji)}
                                          className={`w-7 h-7 rounded-full flex items-center justify-center text-base hover:scale-125 transition-transform ${
                                            activeEmoji ? 'bg-[#eef6f2]' : 'hover:bg-[#f4f7f5]'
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
                              <div className="flex flex-wrap gap-1 pt-0.5 pl-0.5">
                                {msgReacts.map(([emoji, info]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => toggleReaction(msgKey, emoji)}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition ${
                                      info.reacted
                                        ? 'bg-[#eef6f2] border-[#0b6343]/40 text-[#0b6343]'
                                        : 'bg-white border-[#e7ece9] text-[#5a6862] hover:border-[#cbd4cf]'
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    <span>{info.count}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            <span className="block text-[10.5px] text-[#7a8782] pl-0.5">
                              {formatMessageTime(msg.created_at)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input Bar */}
              <div className="px-5 sm:px-7 py-3.5 bg-white border-t border-[#e7ece9] shrink-0">
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center gap-3"
                >
                  <div className="flex-1 bg-[#f8faf9] border border-[#dde4e0] rounded-xl relative focus-within:border-[#0b6343] focus-within:bg-white transition">
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={`Message ${activeRoom.subject_code}...`}
                      className="w-full bg-transparent py-2.5 pl-4 pr-10 text-[13.5px] text-[#141e1a] placeholder-[#7a8782] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handlePolishMessage}
                      title="Polish message with AI"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#0b6343] hover:text-[#084c33] p-1 rounded-lg hover:bg-[#eef6f2] transition"
                    >
                      <Wand2 size={15} />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={!messageText.trim()}
                    className="inline-flex items-center gap-2 bg-[#0b6343] hover:bg-[#084c33] text-white px-5 py-2.5 rounded-xl text-[13px] font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    <span>Send</span>
                    <Send size={14} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#6b7873] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#eef6f2] border border-[#d4e7dc] flex items-center justify-center text-[#0b6343]">
                <BookOpen size={22} />
              </div>
              <h3 className="font-serif text-lg font-semibold text-[#141e1a]">
                Select a Class Channel
              </h3>
              <p className="text-xs max-w-sm">
                Choose a channel from the left panel to join your semester discussion room.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
