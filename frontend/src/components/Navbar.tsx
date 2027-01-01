'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import {
  Bell,
  User,
  Menu,
  X,
  LogOut,
  GraduationCap,
  Sparkles,
  BookOpen,
  UploadCloud,
  LayoutDashboard,
  ShieldCheck,
  Search,
  ChevronsUpDown,
  Compass,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import FeatureIntroModal from './FeatureIntroModal';

interface NavbarProps {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  noticeCount?: number;
  onStudyNotesClick?: () => void;
}

export default function Navbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search subjects, notes...',
  noticeCount,
  onStudyNotesClick,
}: NavbarProps) {
  const { user, logout, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);
  const [internalSearch, setInternalSearch] = useState('');
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem('campusflow_sidebar_hidden') === 'true') {
        setSidebarHidden(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSidebar = () => {
    setSidebarHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('campusflow_sidebar_hidden', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isControlledSearch = typeof onSearchChange === 'function';
  const currentSearch = isControlledSearch ? (searchValue ?? '') : internalSearch;

  useEffect(() => {
    setAvatarErr(false);
  }, [user?.avatar_url]);

  useEffect(() => {
    const handleOpenTour = () => setTourOpen(true);
    window.addEventListener('campusflow_open_tour', handleOpenTour);
    return () => window.removeEventListener('campusflow_open_tour', handleOpenTour);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: fetchedNotices } = useQuery({
    queryKey: ['navbarNoticeCount'],
    queryFn: async () => {
      const res = await api.get('/notice/api/notices/');
      return res.data;
    },
    enabled: Boolean(isAuthenticated && typeof noticeCount !== 'number'),
    retry: false,
    staleTime: 60_000,
  });

  const derivedNoticeCount = (() => {
    if (typeof noticeCount === 'number') return noticeCount;
    if (Array.isArray(fetchedNotices)) return fetchedNotices.length;
    if (Array.isArray(fetchedNotices?.results)) return fetchedNotices.results.length;
    return 0;
  })();

  const role = (user?.role || 'student').toLowerCase();
  const isFaculty = role === 'faculty' || role === 'teacher' || role === 'admin';
  const dashboardLink = isFaculty ? '/teacher' : '/student';

  const navLinks = [
    { name: 'Dashboard', href: dashboardLink, icon: LayoutDashboard },
    { name: 'Classrooms', href: '/classroom', icon: GraduationCap },
    {
      name: isFaculty ? 'My Uploads' : 'Study Notes',
      href: isFaculty ? '/my-uploads' : '/study-notes',
      icon: BookOpen,
    },
    { name: 'Notices', href: '/notices', icon: Bell, badge: derivedNoticeCount },
    { name: 'NexusAI', href: '/ai-assistant', icon: Sparkles },
  ];

  const username = user?.username || 'Student';
  const displayHandle = user?.email || username;
  const initial = (displayHandle || username).charAt(0).toUpperCase();
  const branchShort = (user?.branch || user?.department || 'CS')
    .toString()
    .slice(0, 6)
    .toUpperCase();
  const profileSubtitle = isFaculty
    ? `Faculty · ${branchShort}`
    : `Sem ${user?.sem || user?.semester || 1} · ${branchShort}`;

  const handleSearchInput = (val: string) => {
    if (isControlledSearch) {
      onSearchChange!(val);
    } else {
      setInternalSearch(val);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isControlledSearch && currentSearch.trim()) {
      const target = isFaculty ? '/teacher' : '/study-notes';
      router.push(`${target}?q=${encodeURIComponent(currentSearch.trim())}`);
    }
  };

  const isLinkActive = (link: (typeof navLinks)[number]) => {
    if (link.name === 'Dashboard') return pathname === dashboardLink;
    if (link.name === 'Study Notes')
      return pathname === '/study-notes' || pathname === '/my-uploads';
    return pathname === link.href;
  };

  return (
    <>
      {/* ── Desktop Fixed Left Sidebar ──────────────────────────────── */}
      <aside
        data-campus-sidebar={sidebarHidden ? 'hidden' : 'visible'}
        aria-hidden={sidebarHidden}
        className={`hidden md:flex md:fixed md:inset-y-0 md:left-0 md:w-[236px] z-40 flex-col bg-white border-r border-[#e3e9e5] select-none transition-transform duration-200 ease-out ${
          sidebarHidden ? '-translate-x-full pointer-events-none' : 'translate-x-0'
        }`}
      >
        {/* Brand Logo + Hide Button */}
        <div className="px-4 h-16 flex items-center justify-between gap-2 border-b border-[#eef2ef] shrink-0">
          <Link href={dashboardLink} className="flex items-center gap-2.5 group min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#064e34] text-white flex items-center justify-center font-bold text-[12px] tracking-tight group-hover:bg-[#053e29] transition-colors shrink-0">
              CF
            </div>
            <span className="font-bold text-[17px] tracking-tight text-[#111b17] truncate">
              CampusFlow
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleSidebar}
            title="Hide navigation"
            aria-label="Hide navigation"
            className="w-8 h-8 rounded-lg text-[#5b6b64] hover:text-[#064e34] hover:bg-[#eef4f1] flex items-center justify-center transition shrink-0"
          >
            <PanelLeftClose size={17} strokeWidth={1.9} />
          </button>
        </div>

        {/* Sidebar Search */}
        <div className="px-3.5 pt-4 pb-3 shrink-0">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64736c] pointer-events-none"
            />
            <input
              type="text"
              value={currentSearch}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search subjects, notes, faculty"
              className="w-full h-9 rounded-xl bg-[#edf0ee] border border-[#e0e6e2] pl-8 pr-7 text-[12.5px] text-[#111b17] placeholder-[#687670] focus:outline-none focus:bg-white focus:border-[#064e34] focus:ring-2 focus:ring-[#064e34]/10 transition"
            />
            {currentSearch && (
              <button
                type="button"
                onClick={() => handleSearchInput('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#687670] hover:text-[#111b17]"
              >
                <X size={13} />
              </button>
            )}
          </form>
        </div>

        {/* Primary Nav Links */}
        <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
          <p className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7a8983]">
            Workspace
          </p>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isLinkActive(link);
            const itemClasses = `w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13.5px] transition-colors duration-150 ${
              active
                ? 'bg-[#c9ded4] text-[#064e34] font-semibold'
                : 'text-[#35463f] hover:bg-[#eef4f1] hover:text-[#064e34] font-medium'
            }`;

            const inner = (
              <>
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    size={17}
                    strokeWidth={active ? 2.1 : 1.8}
                    className={active ? 'text-[#064e34] shrink-0' : 'text-[#5b6b64] shrink-0'}
                  />
                  <span className="truncate">{link.name}</span>
                </span>
                {typeof link.badge === 'number' && link.badge > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#064e34] text-white text-[10.5px] font-bold leading-none shrink-0">
                    {link.badge > 99 ? '99+' : link.badge}
                  </span>
                )}
              </>
            );

            if (link.name === 'Study Notes' && onStudyNotesClick) {
              return (
                <button
                  key={link.name}
                  type="button"
                  onClick={onStudyNotesClick}
                  className={itemClasses}
                >
                  {inner}
                </button>
              );
            }

            return (
              <Link key={link.name} href={link.href} className={itemClasses}>
                {inner}
              </Link>
            );
          })}
        </nav>

        {/* Secondary Links & Profile Footer */}
        <div className="px-3 pb-3 pt-2 border-t border-[#eef2ef] space-y-1 shrink-0">
          <Link
            href="/profile"
            className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-colors ${
              pathname === '/profile'
                ? 'bg-[#c9ded4] text-[#064e34] font-semibold'
                : 'text-[#4c5b55] hover:bg-[#eef4f1] hover:text-[#064e34] font-medium'
            }`}
          >
            <User size={16} strokeWidth={1.8} />
            <span>Profile</span>
          </Link>
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#4c5b55] hover:bg-[#eef4f1] hover:text-[#064e34] transition-colors text-left"
          >
            <Compass size={16} strokeWidth={1.8} />
            <span>Feature Guide</span>
          </button>

          {/* Profile Trigger + Upward Menu */}
          <div className="relative pt-2 mt-1 border-t border-[#eef2ef]" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="w-full flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-[#f2f5f3] transition-colors text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#064e34] text-white font-semibold text-xs flex items-center justify-center overflow-hidden shrink-0">
                  {(user?.avatar_url || user?.id) && !avatarErr ? (
                    <img
                      src={
                        user?.avatar_url &&
                        (user.avatar_url.startsWith('http') ||
                          user.avatar_url.startsWith('/api/'))
                          ? user.avatar_url
                          : `/api/profile/avatar/${user?.id}/`
                      }
                      alt={username}
                      onError={() => setAvatarErr(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initial
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold uppercase tracking-wide text-[#111b17] leading-tight truncate">
                    {displayHandle}
                  </p>
                  <p className="text-[11px] text-[#55635d] font-medium leading-none mt-1 truncate">
                    {profileSubtitle}
                  </p>
                </div>
              </div>
              <ChevronsUpDown size={14} className="text-[#7a8983] shrink-0" />
            </button>

            {profileDropdownOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-56 bg-white rounded-2xl shadow-xl py-2 z-50 border border-[#e3e9e5] text-xs">
                <div className="px-4 py-2.5 border-b border-[#eef2ef]">
                  <p className="font-bold text-[#111b17] text-sm truncate">{username}</p>
                  <p className="text-[#5b6963] text-[11px] truncate">
                    {user?.email || 'user@campusflow.edu'}
                  </p>
                  <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#edf5f1] text-[#064e34] border border-[#c9ded4] capitalize">
                    <ShieldCheck size={11} /> {role}
                  </span>
                </div>

                <div className="p-1 space-y-0.5">
                  <Link
                    href="/profile"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-[#2c3a34] hover:text-[#064e34] hover:bg-[#edf5f1] rounded-xl transition font-medium"
                  >
                    <User size={15} className="text-[#064e34]" /> Account Profile
                  </Link>
                  <Link
                    href="/classroom"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-[#2c3a34] hover:text-[#064e34] hover:bg-[#edf5f1] rounded-xl transition font-medium"
                  >
                    <GraduationCap size={15} className="text-[#064e34]" /> Class Doubts Room
                  </Link>
                  {isFaculty && (
                    <Link
                      href="/my-uploads"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-[#2c3a34] hover:text-[#064e34] hover:bg-[#edf5f1] rounded-xl transition font-medium"
                    >
                      <UploadCloud size={15} className="text-[#064e34]" /> Manage Uploads
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      setTourOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[#2c3a34] hover:text-[#064e34] hover:bg-[#edf5f1] rounded-xl transition font-medium text-left"
                  >
                    <Sparkles size={15} className="text-[#064e34]" /> Platform Feature Guide
                  </button>
                </div>

                <div className="pt-1 mt-1 border-t border-[#eef2ef] px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl text-left transition font-semibold"
                  >
                    <LogOut size={15} /> Logout
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── Floating Show Navigation Button (Desktop, when hidden) ──── */}
      {sidebarHidden && (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Show navigation"
          aria-label="Show navigation"
          className="hidden md:inline-flex fixed bottom-5 left-4 z-50 items-center gap-2 px-3 py-2 rounded-full bg-white border border-[#dce4df] text-[#111b17] hover:text-[#064e34] hover:border-[#064e34]/40 shadow-[0_6px_18px_rgba(16,24,20,0.1)] transition-all group"
        >
          <span className="w-6 h-6 rounded-md bg-[#064e34] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
            CF
          </span>
          <PanelLeftOpen size={15} strokeWidth={2} className="text-[#4c5b55] group-hover:text-[#064e34]" />
          <span className="text-[12.5px] font-semibold pr-0.5">Menu</span>
        </button>
      )}

      {/* ── Mobile Top Header Bar ───────────────────────────────────── */}
      <nav className="md:hidden sticky top-0 z-50 w-full bg-white border-b border-[#e3e9e5]">
        <div className="px-4 flex items-center justify-between h-14">
          <Link href={dashboardLink} className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#064e34] text-white flex items-center justify-center font-bold text-[12px]">
              CF
            </div>
            <span className="font-bold text-[16px] tracking-tight text-[#111b17]">
              CampusFlow
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/ai-assistant"
              className="p-2 text-[#064e34] rounded-xl bg-[#edf5f1] border border-[#c9ded4]"
              title="Ask NexusAI"
            >
              <Sparkles size={16} />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-[#2c3a34] hover:text-[#111b17] rounded-xl hover:bg-[#f2f5f3] transition"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#e3e9e5] bg-white px-4 py-4 space-y-3 shadow-lg">
            <div className="flex items-center gap-3 px-2 py-2 mb-1 border-b border-[#eef2ef]">
              <div className="w-10 h-10 rounded-full bg-[#064e34] flex items-center justify-center text-white font-bold text-sm shrink-0">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-[#111b17] text-sm truncate">{displayHandle}</p>
                <p className="text-xs text-[#064e34] font-medium">{profileSubtitle}</p>
              </div>
            </div>

            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64736c]"
              />
              <input
                type="text"
                value={currentSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-10 rounded-xl bg-[#edf0ee] border border-[#e0e6e2] pl-9 pr-8 text-[13px] text-[#111b17] placeholder-[#687670] focus:outline-none focus:bg-white focus:border-[#064e34]"
              />
            </form>

            <div className="space-y-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = isLinkActive(link);
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (link.name === 'Study Notes' && onStudyNotesClick) {
                        onStudyNotesClick();
                      }
                    }}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                      active
                        ? 'bg-[#c9ded4] text-[#064e34]'
                        : 'text-[#2c3a34] hover:bg-[#f2f5f3]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={16} />
                      <span>{link.name}</span>
                    </span>
                    {typeof link.badge === 'number' && link.badge > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#064e34] text-white text-[11px] font-bold flex items-center justify-center">
                        {link.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#2c3a34] hover:bg-[#f2f5f3]"
              >
                <User size={16} className="text-[#5b6963]" />
                <span>Profile Settings</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setTourOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#064e34] hover:bg-[#edf5f1] text-left transition"
              >
                <Compass size={16} />
                <span>Platform Feature Guide</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#eef2ef]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition"
              >
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* ── Sticky Mobile Bottom Navigation Bar ─────────────────────── */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#e3e9e5] px-2 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)]">
        <div className="grid grid-cols-5 gap-1">
          {[
            { name: 'Dashboard', href: dashboardLink, icon: LayoutDashboard },
            { name: 'Classrooms', href: '/classroom', icon: GraduationCap },
            {
              name: isFaculty ? 'Uploads' : 'Notes',
              href: isFaculty ? '/my-uploads' : '/study-notes',
              icon: BookOpen,
            },
            { name: 'Notices', href: '/notices', icon: Bell },
            { name: 'AI', href: '/ai-assistant', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.name === 'Dashboard'
                ? pathname === dashboardLink
                : item.name === 'Notes'
                ? pathname === '/study-notes' || pathname === '/my-uploads'
                : pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10.5px] font-medium transition ${
                  active
                    ? 'text-[#064e34] bg-[#c9ded4]/70 font-semibold'
                    : 'text-[#55635d] hover:text-[#111b17]'
                }`}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                <span className="mt-0.5 truncate max-w-full">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <FeatureIntroModal
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        userRole={role}
        userName={username}
      />
    </>
  );
}
