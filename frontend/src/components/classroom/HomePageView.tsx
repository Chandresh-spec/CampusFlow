'use client';

import { FileText, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';

interface HomePageViewProps {
  roomCode: string;
  roomName: string;
  advisor?: string;
  onNavigate: (section: 'Assignments' | 'Classwork' | 'Grades' | 'General') => void;
}

export default function HomePageView({
  roomCode,
  roomName,
  advisor = 'Prof. S. Iyer',
  onNavigate,
}: HomePageViewProps) {
  const recentFiles = [
    { name: 'Module_3_Normalization_BCNF.pdf', modified: '2 days ago', by: advisor },
    { name: 'Lab_4_SQL_Joins_Handout.pdf', modified: '5 days ago', by: advisor },
    { name: 'Mid_Term_Question_Bank_2026.pdf', modified: '2 weeks ago', by: 'Examination Office' },
  ];

  const announcements = [
    { title: 'Assignment due date updated for Mini Project Report', meta: `${advisor} · Nov 10` },
    { title: 'Friday tutorial moved from Room 204 to Seminar Hall B', meta: `${advisor} · Nov 8` },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Class Summary */}
        <section className="bg-white border border-[#e1e6e3] rounded-md p-5 sm:p-6 space-y-2">
          <p className="text-[12px] font-medium text-[#55635d]">{roomCode}</p>
          <h2 className="text-[20px] font-bold text-[#111b17]">{roomName}</h2>
          <p className="text-[13.5px] text-[#3b4943] leading-relaxed max-w-2xl">
            Central class workspace for lecture materials, lab handouts, assignments, and announcements. Instructor: {advisor}.
          </p>
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('Assignments')}
              className="px-3 py-1.5 rounded-md border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[12.5px] font-semibold text-[#111b17]"
            >
              Assignments
            </button>
            <button
              type="button"
              onClick={() => onNavigate('Classwork')}
              className="px-3 py-1.5 rounded-md border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[12.5px] font-semibold text-[#111b17]"
            >
              Classwork
            </button>
            <button
              type="button"
              onClick={() => onNavigate('Grades')}
              className="px-3 py-1.5 rounded-md border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[12.5px] font-semibold text-[#111b17]"
            >
              Grades
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Recent Files */}
          <section className="bg-white border border-[#e1e6e3] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#ecefef] flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#111b17]">Recent files</h3>
              <button
                type="button"
                onClick={() => onNavigate('Classwork')}
                className="text-[12px] font-semibold text-[#064e34] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-[#ecefef]">
              {recentFiles.map((file) => (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => toast.success(`Downloading ${file.name}`)}
                  className="w-full text-left px-4 py-3 flex items-center gap-2.5 hover:bg-[#fafbfb] transition"
                >
                  <FileText size={15} className="text-[#064e34] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#111b17] truncate">
                      {file.name}
                    </p>
                    <p className="text-[11.5px] text-[#6d7c75]">
                      {file.by} · {file.modified}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Recent Announcements */}
          <section className="bg-white border border-[#e1e6e3] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#ecefef] flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#111b17]">Announcements</h3>
              <button
                type="button"
                onClick={() => onNavigate('General')}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#064e34] hover:underline"
              >
                <span>Open Posts</span>
                <ArrowRight size={12} />
              </button>
            </div>
            <div className="divide-y divide-[#ecefef]">
              {announcements.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onNavigate('General')}
                  className="w-full text-left px-4 py-3 hover:bg-[#fafbfb] transition"
                >
                  <p className="text-[13px] font-medium text-[#111b17] leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11.5px] text-[#6d7c75] mt-0.5">{item.meta}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
