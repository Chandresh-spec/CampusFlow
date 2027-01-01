'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import toast from 'react-hot-toast';

const FEELINGS = [
  { id: 'confident', label: 'Confident' },
  { id: 'okay', label: 'Doing okay' },
  { id: 'unsure', label: 'A bit unsure' },
  { id: 'stuck', label: 'Stuck' },
  { id: 'overwhelmed', label: 'Overwhelmed' },
] as const;

type FeelingId = (typeof FEELINGS)[number]['id'];

interface CheckInEntry {
  id: string;
  studentName: string;
  feeling: FeelingId;
  note: string;
  submittedAt: string;
}

const INITIAL_CHECKINS: CheckInEntry[] = [
  { id: 'ci-1', studentName: 'Aarav Sharma', feeling: 'confident', note: 'BCNF decomposition makes sense after today’s lecture.', submittedAt: 'Today, 11:20 AM' },
  { id: 'ci-2', studentName: 'Diya Nair', feeling: 'okay', note: 'Need a few more examples on lossless joins.', submittedAt: 'Today, 11:45 AM' },
  { id: 'ci-3', studentName: 'Rohan Kulkarni', feeling: 'stuck', note: 'Struggling with B+ tree deletion steps for Lab 5.', submittedAt: 'Today, 12:10 PM' },
  { id: 'ci-4', studentName: 'Nisha Rao', feeling: 'confident', note: '', submittedAt: 'Today, 12:35 PM' },
  { id: 'ci-5', studentName: 'Kabir Verma', feeling: 'unsure', note: 'Could we review minimal cover before the mid-term?', submittedAt: 'Today, 1:05 PM' },
];

interface ReflectViewProps {
  isTeacher: boolean;
  studentName: string;
}

export default function ReflectView({ isTeacher, studentName }: ReflectViewProps) {
  const [selectedFeeling, setSelectedFeeling] = useState<FeelingId | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [checkIns, setCheckIns] = useState<CheckInEntry[]>(INITIAL_CHECKINS);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeeling) return;
    setCheckIns((prev) => [
      {
        id: `ci-${Date.now()}`,
        studentName,
        feeling: selectedFeeling,
        note: note.trim(),
        submittedAt: 'Just now',
      },
      ...prev,
    ]);
    setSubmitted(true);
    toast.success('Check-in submitted');
  };

  if (isTeacher) {
    const counts = FEELINGS.map((f) => ({
      ...f,
      count: checkIns.filter((c) => c.feeling === f.id).length,
    }));

    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="bg-white border border-[#e1e6e3] rounded-md p-5 space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111b17]">
                Weekly check-in summary
              </h2>
              <p className="text-[12.5px] text-[#55635d] mt-0.5">
                {checkIns.length} responses collected this week
              </p>
            </div>

            <div className="divide-y divide-[#ecefef] border border-[#e3e8e5] rounded-md">
              {counts.map((item) => {
                const pct = checkIns.length > 0 ? Math.round((item.count / checkIns.length) * 100) : 0;
                return (
                  <div key={item.id} className="px-4 py-2.5 flex items-center gap-4">
                    <span className="w-28 text-[13px] font-medium text-[#111b17] shrink-0">
                      {item.label}
                    </span>
                    <div className="flex-1 h-2 bg-[#eef1ef] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#064e34]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-[12.5px] text-[#55635d] shrink-0">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#e1e6e3] rounded-md divide-y divide-[#ecefef]">
            <div className="px-5 py-3 bg-[#fafbfb]">
              <h3 className="text-[13px] font-semibold text-[#111b17]">Student responses</h3>
            </div>
            {checkIns.map((entry) => {
              const label = FEELINGS.find((f) => f.id === entry.feeling)?.label || entry.feeling;
              return (
                <div key={entry.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-semibold text-[#111b17]">{entry.studentName}</span>
                    <span className="text-[#6d7c75]">{entry.submittedAt}</span>
                  </div>
                  <p className="text-[12.5px] font-medium text-[#064e34]">{label}</p>
                  {entry.note && (
                    <p className="text-[13px] text-[#283630] leading-relaxed">{entry.note}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
      <div className="max-w-2xl mx-auto">
        {submitted ? (
          <div className="bg-white border border-[#e1e6e3] rounded-md p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#064e34] font-semibold text-[14px]">
              <Check size={16} />
              <span>Check-in recorded</span>
            </div>
            <p className="text-[13px] text-[#55635d]">
              You selected{' '}
              <strong className="text-[#111b17]">
                {FEELINGS.find((f) => f.id === selectedFeeling)?.label}
              </strong>
              . Only your course instructor can view individual notes.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setNote('');
              }}
              className="px-3.5 py-1.5 rounded-md border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[12.5px] font-semibold text-[#111b17]"
            >
              Submit another response
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#e1e6e3] rounded-md p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2 className="text-[17px] font-bold text-[#111b17]">
                How are you feeling about this week&apos;s topics?
              </h2>
              <p className="text-[12.5px] text-[#55635d] mt-1">
                Responses help your instructor pace upcoming lectures and labs.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {FEELINGS.map((f) => {
                const active = selectedFeeling === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFeeling(f.id)}
                    className={`px-3 py-2.5 rounded-md border text-[12.5px] font-medium transition text-center ${
                      active
                        ? 'border-[#064e34] bg-[#edf5f1] text-[#064e34] font-semibold'
                        : 'border-[#dce3df] bg-white text-[#2b3933] hover:bg-[#f5f7f6]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#4a5952] mb-1.5">
                Optional note
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Mention any topic you want reviewed in the next class..."
                className="w-full bg-[#f8faf9] border border-[#dce3df] rounded-md px-3 py-2 text-[13px] focus:outline-none focus:border-[#064e34] focus:bg-white resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!selectedFeeling}
                className="px-4 py-2 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[13px] font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition"
              >
                Submit check-in
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
