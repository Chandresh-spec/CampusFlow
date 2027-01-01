'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../contexts/AuthContext';

export default function Home() {
  const { isAuthenticated, user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (isAuthenticated && user) {
      if (user.role?.toLowerCase() === 'student') {
        router.replace('/student');
      } else {
        router.replace('/teacher');
      }
    } else {
      router.replace('/login');
    }
  }, [isAuthenticated, user, loading, router]);

  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-[#064e34] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
