'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../contexts/AuthContext';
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
  Layers, 
  ChevronDown, 
  ShieldCheck
} from 'lucide-react';
import { useState, useEffect } from 'react';
import FeatureIntroModal from './FeatureIntroModal';

export default function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);

  useEffect(() => {
    setAvatarErr(false);
  }, [user?.avatar_url]);

  useEffect(() => {
    const handleOpenTour = () => setTourOpen(true);
    window.addEventListener('campusflow_open_tour', handleOpenTour);
    return () => window.removeEventListener('campusflow_open_tour', handleOpenTour);
  }, []);

  const role = (user?.role || 'student').toLowerCase();
  const isFaculty = role === 'faculty' || role === 'teacher' || role === 'admin';
  const dashboardLink = isFaculty ? '/teacher' : '/student';

  const navLinks = [
    { name: 'Dashboard', href: dashboardLink, icon: Layers },
    { name: 'Classrooms', href: '/classroom', icon: GraduationCap },
    { name: isFaculty ? 'My Uploads' : 'Study Notes', href: isFaculty ? '/my-uploads' : '/student', icon: BookOpen },
    { name: 'Notices', href: '/notices', icon: Bell },
  ];

  const username = user?.username || 'User';
  const initial = username.charAt(0).toUpperCase();

  return (
    <>
    <nav className="sticky top-0 z-50 w-full bg-white border-b border-[#e7ece9] transition-all duration-200">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex items-center justify-between h-16">
          
          {/* ── Brand Logo ────────────────────────────────────────────── */}
          <div className="flex items-center">
            <Link href={dashboardLink} className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg bg-[#0b6343] text-white flex items-center justify-center font-bold text-xs tracking-tight shadow-xs group-hover:bg-[#095237] transition-colors">
                CF
              </div>
              <span className="font-bold text-[17px] tracking-tight text-[#141e1a]">
                CampusFlow
              </span>
            </Link>
          </div>

          {/* ── Desktop Center Navigation Links ───────────────────────── */}
          <div className="hidden md:flex items-center gap-8 h-16">
            {navLinks.map((link) => {
              const isActive =
                link.name === 'Dashboard'
                  ? pathname === dashboardLink
                  : link.name === 'Study Notes'
                  ? pathname === '/my-uploads'
                  : pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`inline-flex items-center h-full text-[13.5px] font-medium border-b-2 transition-colors duration-150 ${
                    isActive
                      ? 'border-[#0b6343] text-[#0b6343] font-semibold'
                      : 'border-transparent text-[#5a6862] hover:text-[#141e1a]'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </div>

          {/* ── Right Actions & Profile ───────────────────────────────── */}
          <div className="hidden md:flex items-center gap-4">
            {/* Notification Bell */}
            <Link
              href="/notices"
              title="Campus Notices"
              className="p-2 text-[#4b5853] hover:text-[#141e1a] transition rounded-lg hover:bg-[#f4f7f5] relative"
            >
              <Bell size={18} strokeWidth={1.8} />
            </Link>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2.5 py-1 px-1.5 rounded-xl hover:bg-[#f4f7f5] transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-[#0b6343] text-white font-semibold text-xs flex items-center justify-center overflow-hidden">
                  {(user?.avatar_url || user?.id) && !avatarErr ? (
                    <img 
                      src={user?.avatar_url && (user.avatar_url.startsWith('http') || user.avatar_url.startsWith('/api/')) ? user.avatar_url : `/api/profile/avatar/${user?.id}/`} 
                      alt={username} 
                      onError={() => setAvatarErr(true)}
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    initial
                  )}
                </div>
                <div className="text-left hidden lg:block">
                  <p className="text-[13px] font-semibold text-[#141e1a] leading-tight">{username}</p>
                  <p className="text-[11px] text-[#6b7873] font-medium leading-none mt-0.5">
                    {isFaculty ? 'Faculty' : `Sem ${user?.sem || user?.semester || 1}`}
                  </p>
                </div>
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2.5 w-56 bg-white rounded-2xl shadow-xl py-2 z-50 border border-slate-200/90 text-xs animate-in fade-in">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="font-bold text-slate-900 text-sm">{username}</p>
                    <p className="text-slate-500 text-[11px] truncate">{user?.email || 'user@campusflow.edu'}</p>
                    <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-[#065f46] border border-emerald-200 capitalize">
                      <ShieldCheck size={11} /> {role}
                    </span>
                  </div>

                  <div className="p-1 space-y-0.5">
                    <Link
                      href="/profile"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70 rounded-xl transition font-medium"
                    >
                      <User size={15} className="text-[#059669]" /> Account Profile
                    </Link>
                    <Link
                      href="/classroom"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70 rounded-xl transition font-medium"
                    >
                      <GraduationCap size={15} className="text-[#059669]" /> Class Doubts Room
                    </Link>
                    {isFaculty && (
                      <Link
                        href="/my-uploads"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70 rounded-xl transition font-medium"
                      >
                        <UploadCloud size={15} className="text-[#059669]" /> Manage Uploads
                      </Link>
                    )}
                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        setTourOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70 rounded-xl transition font-medium text-left"
                    >
                      <Sparkles size={15} className="text-[#059669]" /> Platform Feature Guide
                    </button>
                  </div>

                  <div className="pt-1 mt-1 border-t border-slate-100 px-1">
                    <button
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

          {/* ── Mobile Hamburger Menu Button ──────────────────────────── */}
          <div className="md:hidden flex items-center gap-2">
            <Link
              href="/ai-assistant"
              className="p-2 text-emerald-700 rounded-xl bg-emerald-50 border border-emerald-200"
              title="Ask AI"
            >
              <Sparkles size={16} />
            </Link>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-700 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>

        </div>
      </div>

      {/* ── Mobile Drawer ───────────────────────────────────────────── */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-emerald-100 bg-white px-4 py-4 space-y-3 animate-in slide-in-from-top shadow-lg">
          <div className="flex items-center gap-3 px-2 py-2 mb-2 border-b border-slate-100">
            <div className="w-10 h-10 rounded-full bg-[#059669] flex items-center justify-center text-white font-bold text-sm">
              {initial}
            </div>
            <div>
              <p className="font-bold text-slate-900 text-sm">{username}</p>
              <p className="text-xs text-emerald-700 capitalize font-medium">{role}</p>
            </div>
          </div>

          <div className="space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                    isActive
                      ? 'bg-emerald-50 text-[#065f46] font-bold border border-emerald-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={16} className={isActive ? 'text-[#059669]' : 'text-slate-400'} />
                  <span>{link.name}</span>
                </Link>
              );
            })}
            <Link
              href="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <User size={16} className="text-slate-400" />
              <span>Profile Settings</span>
            </Link>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setTourOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-800 hover:bg-emerald-50 text-left transition"
            >
              <Sparkles size={16} className="text-[#059669]" />
              <span>Platform Feature Guide</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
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

      {/* ── Feature Introduction Tour Modal ─────────────────────────── */}
      <FeatureIntroModal
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        userRole={role}
        userName={username}
      />
    </nav>

    {/* ── Sticky Mobile Bottom Navigation Bar ─────────────────────── */}
    <div className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#e7ece9] px-2 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)]">
      <div className="grid grid-cols-5 gap-1">
        {[
          { name: 'Dashboard', href: dashboardLink, icon: Layers },
          { name: 'Classrooms', href: '/classroom', icon: GraduationCap },
          { name: isFaculty ? 'Uploads' : 'Notes', href: isFaculty ? '/my-uploads' : '/student', icon: BookOpen },
          { name: 'Notices', href: '/notices', icon: Bell },
          { name: 'AI', href: '/ai-assistant', icon: Sparkles },
        ].map((item) => {
          const Icon = item.icon;
          const isActive =
            item.name === 'Dashboard'
              ? pathname === dashboardLink
              : item.name === 'Notes'
              ? pathname === '/my-uploads'
              : pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10.5px] font-medium transition ${
                isActive
                  ? 'text-[#0b6343] bg-[#eef6f2] font-semibold'
                  : 'text-[#5a6862] hover:text-[#141e1a]'
              }`}
            >
              <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="mt-0.5 truncate max-w-full">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
    </>
  );
}
