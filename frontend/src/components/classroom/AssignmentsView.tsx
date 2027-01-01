'use client';

import { useState, useRef } from 'react';
import {
  ChevronLeft,
  Paperclip,
  FileText,
  Download,
  Check,
  X,
  Plus,
  RotateCcw,
  AlertCircle,
  Loader2,
  Link as LinkIcon,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';

export interface AssignmentAttachment {
  id: string;
  name: string;
  size?: string;
  type: 'file' | 'link';
  url?: string;
}

export interface StudentSubmission {
  studentId: string;
  studentName: string;
  usn: string;
  status: 'Turned in' | 'Not turned in' | 'Returned';
  submittedAt?: string;
  files: string[];
  score: string;
}

export interface AssignmentItem {
  id: string;
  roomId: number;
  title: string;
  courseLabel: string;
  dueDateGroup: string;
  dueTime: string;
  dueIso: string;
  status: 'upcoming' | 'past_due' | 'completed';
  points: number;
  earnedPoints?: number;
  instructions: string;
  attachments: AssignmentAttachment[];
  myWork: AssignmentAttachment[];
  turnedInAt?: string;
  submissions: StudentSubmission[];
}

const INITIAL_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'a-1',
    roomId: 901,
    title: 'DBMS Course feedback form other than SLCM',
    courseLabel: 'CS403_DBMS_SEC_A',
    dueDateGroup: 'Nov 7, 2026',
    dueTime: '11:59 PM',
    dueIso: '2026-11-07T23:59:00',
    status: 'upcoming',
    points: 5,
    instructions:
      'Complete the mid-semester department feedback form and attach a screenshot of the confirmation page. Responses are anonymous and used to adjust lab pacing for the second half of the semester.',
    attachments: [
      { id: 'att-1', name: 'Feedback_Guidelines.pdf', size: '180 KB', type: 'file' },
      { id: 'att-2', name: 'Department Feedback Portal', type: 'link', url: '#' },
    ],
    myWork: [],
    submissions: [
      { studentId: 's1', studentName: 'Aarav Sharma', usn: '1MS24CS501', status: 'Turned in', submittedAt: 'Nov 5, 4:12 PM', files: ['confirmation_501.png'], score: '5' },
      { studentId: 's2', studentName: 'Diya Nair', usn: '1MS24CS514', status: 'Turned in', submittedAt: 'Nov 5, 6:03 PM', files: ['feedback_done.png'], score: '' },
      { studentId: 's3', studentName: 'Rohan Kulkarni', usn: '1MS24CS528', status: 'Not turned in', files: [], score: '' },
      { studentId: 's4', studentName: 'Nisha Rao', usn: '1MS24CS539', status: 'Returned', submittedAt: 'Nov 4, 9:20 PM', files: ['dbms_fb.png'], score: '5' },
    ],
  },
  {
    id: 'a-2',
    roomId: 901,
    title: 'Mini Project Report',
    courseLabel: 'CS403_DBMS_SEC_A',
    dueDateGroup: 'Nov 11, 2026',
    dueTime: '11:59 PM',
    dueIso: '2026-11-11T23:59:00',
    status: 'upcoming',
    points: 25,
    instructions:
      'Submit one PDF containing: (1) Problem statement and scope, (2) ER diagram with cardinality constraints, (3) Relational schema normalized up to BCNF with functional dependencies listed, and (4) SQL DDL and sample DML queries. Include all group member USNs on the cover page.',
    attachments: [
      { id: 'att-3', name: 'Mini_Project_Rubric.pdf', size: '410 KB', type: 'file' },
      { id: 'att-4', name: 'ER_Diagram_Template.docx', size: '320 KB', type: 'file' },
    ],
    myWork: [],
    submissions: [
      { studentId: 's1', studentName: 'Aarav Sharma', usn: '1MS24CS501', status: 'Turned in', submittedAt: 'Nov 9, 10:41 AM', files: ['Group04_MiniProject.pdf'], score: '' },
      { studentId: 's2', studentName: 'Diya Nair', usn: '1MS24CS514', status: 'Not turned in', files: [], score: '' },
      { studentId: 's3', studentName: 'Rohan Kulkarni', usn: '1MS24CS528', status: 'Not turned in', files: [], score: '' },
      { studentId: 's4', studentName: 'Nisha Rao', usn: '1MS24CS539', status: 'Not turned in', files: [], score: '' },
    ],
  },
  {
    id: 'a-3',
    roomId: 901,
    title: 'Lab 5: Indexing and B+ Tree Insertion Trace',
    courseLabel: 'CS403_DBMS_SEC_A',
    dueDateGroup: 'Nov 14, 2026',
    dueTime: '5:00 PM',
    dueIso: '2026-11-14T17:00:00',
    status: 'upcoming',
    points: 15,
    instructions:
      'Trace the insertion of keys [14, 27, 9, 32, 18, 41, 6, 22] into a B+ tree of order 3. Show each node split clearly. Upload scanned notes or a neatly typeset PDF.',
    attachments: [
      { id: 'att-5', name: 'Lab5_Indexing_Sheet.pdf', size: '640 KB', type: 'file' },
    ],
    myWork: [],
    submissions: [
      { studentId: 's1', studentName: 'Aarav Sharma', usn: '1MS24CS501', status: 'Not turned in', files: [], score: '' },
      { studentId: 's2', studentName: 'Diya Nair', usn: '1MS24CS514', status: 'Not turned in', files: [], score: '' },
      { studentId: 's3', studentName: 'Rohan Kulkarni', usn: '1MS24CS528', status: 'Not turned in', files: [], score: '' },
      { studentId: 's4', studentName: 'Nisha Rao', usn: '1MS24CS539', status: 'Not turned in', files: [], score: '' },
    ],
  },
  {
    id: 'a-4',
    roomId: 901,
    title: 'Lab 3: Complex SQL Joins & Subqueries',
    courseLabel: 'CS403_DBMS_SEC_A',
    dueDateGroup: 'Oct 28, 2026',
    dueTime: '11:59 PM',
    dueIso: '2026-10-28T23:59:00',
    status: 'past_due',
    points: 10,
    instructions:
      'Write SQL queries for problems 1–8 using the university schema provided in class. Include both the query and a screenshot of the execution output from PostgreSQL.',
    attachments: [
      { id: 'att-6', name: 'university_schema.sql', size: '24 KB', type: 'file' },
    ],
    myWork: [],
    submissions: [
      { studentId: 's1', studentName: 'Aarav Sharma', usn: '1MS24CS501', status: 'Returned', submittedAt: 'Oct 28, 8:15 PM', files: ['lab3_501.sql'], score: '9' },
      { studentId: 's2', studentName: 'Diya Nair', usn: '1MS24CS514', status: 'Returned', submittedAt: 'Oct 28, 10:02 PM', files: ['lab3_514.pdf'], score: '10' },
      { studentId: 's3', studentName: 'Rohan Kulkarni', usn: '1MS24CS528', status: 'Not turned in', files: [], score: '' },
      { studentId: 's4', studentName: 'Nisha Rao', usn: '1MS24CS539', status: 'Turned in', submittedAt: 'Oct 29, 9:10 AM', files: ['lab3_late.sql'], score: '' },
    ],
  },
  {
    id: 'a-5',
    roomId: 901,
    title: 'Lab 2: ER to Relational Mapping',
    courseLabel: 'CS403_DBMS_SEC_A',
    dueDateGroup: 'Oct 18, 2026',
    dueTime: '11:59 PM',
    dueIso: '2026-10-18T23:59:00',
    status: 'completed',
    points: 10,
    earnedPoints: 9,
    turnedInAt: 'Oct 17, 2026 at 7:42 PM',
    instructions:
      'Convert the Hospital Management ER diagram discussed in Lecture 6 into a complete relational schema marking all primary and foreign keys.',
    attachments: [
      { id: 'att-7', name: 'Hospital_ER_CaseStudy.pdf', size: '512 KB', type: 'file' },
    ],
    myWork: [
      { id: 'mw-1', name: 'Lab2_Hospital_Schema.pdf', size: '1.2 MB', type: 'file' },
    ],
    submissions: [
      { studentId: 's1', studentName: 'Aarav Sharma', usn: '1MS24CS501', status: 'Returned', submittedAt: 'Oct 17, 7:42 PM', files: ['Lab2_Hospital_Schema.pdf'], score: '9' },
      { studentId: 's2', studentName: 'Diya Nair', usn: '1MS24CS514', status: 'Returned', submittedAt: 'Oct 18, 1:15 PM', files: ['lab2_diya.pdf'], score: '10' },
      { studentId: 's3', studentName: 'Rohan Kulkarni', usn: '1MS24CS528', status: 'Returned', submittedAt: 'Oct 18, 5:44 PM', files: ['er_mapping.pdf'], score: '8' },
      { studentId: 's4', studentName: 'Nisha Rao', usn: '1MS24CS539', status: 'Returned', submittedAt: 'Oct 18, 9:05 PM', files: ['hospital_db.pdf'], score: '9' },
    ],
  },
];

interface AssignmentsViewProps {
  roomId: number;
  roomCode: string;
  isTeacherDefault: boolean;
  searchQuery?: string;
  initialSelectedTitle?: string | null;
  onClearInitialSelected?: () => void;
}

export default function AssignmentsView({
  roomId,
  roomCode,
  isTeacherDefault,
  searchQuery = '',
  initialSelectedTitle,
  onClearInitialSelected,
}: AssignmentsViewProps) {
  const viewRole: 'student' | 'teacher' = isTeacherDefault ? 'teacher' : 'student';
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past_due' | 'completed'>('upcoming');
  const [assignments, setAssignments] = useState<AssignmentItem[]>(INITIAL_ASSIGNMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (!initialSelectedTitle) return null;
    const match = INITIAL_ASSIGNMENTS.find(
      (a) => a.title.toLowerCase() === initialSelectedTitle.toLowerCase()
    );
    return match ? match.id : null;
  });

  const [isLoadingState] = useState(false);
  const [errorState, setErrorState] = useState<string | null>(null);

  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDue, setDraftDue] = useState('Nov 18, 2026');
  const [draftPoints, setDraftPoints] = useState('10');
  const [draftInstructions, setDraftInstructions] = useState('');

  const selectedAssignment = assignments.find((a) => a.id === selectedId) || null;

  const filtered = assignments.filter((a) => {
    if (a.status !== activeTab) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.title.toLowerCase().includes(q) ||
      a.instructions.toLowerCase().includes(q) ||
      a.dueDateGroup.toLowerCase().includes(q)
    );
  });

  // Group rows by due date
  const grouped = filtered.reduce<Record<string, AssignmentItem[]>>((acc, item) => {
    if (!acc[item.dueDateGroup]) acc[item.dueDateGroup] = [];
    acc[item.dueDateGroup].push(item);
    return acc;
  }, {});

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const attachment: AssignmentAttachment = {
      id: `mw-${Date.now()}`,
      name: file.name,
      size: sizeLabel,
      type: 'file',
    };

    setAssignments((prev) =>
      prev.map((a) => (a.id === selectedId ? { ...a, myWork: [...a.myWork, attachment] } : a))
    );
    setAttachMenuOpen(false);
    e.target.value = '';
    toast.success(`Attached ${file.name}`);
  };

  const handleLinkAttach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim() || !selectedId) return;
    const attachment: AssignmentAttachment = {
      id: `mw-${Date.now()}`,
      name: linkLabel.trim() || linkUrl.trim(),
      type: 'link',
      url: linkUrl.trim(),
    };
    setAssignments((prev) =>
      prev.map((a) => (a.id === selectedId ? { ...a, myWork: [...a.myWork, attachment] } : a))
    );
    setLinkUrl('');
    setLinkLabel('');
    setLinkInputOpen(false);
    setAttachMenuOpen(false);
    toast.success('Link attached');
  };

  const handleRemoveMyWork = (assignmentId: string, attId: string) => {
    setAssignments((prev) =>
      prev.map((a) =>
        a.id === assignmentId
          ? { ...a, myWork: a.myWork.filter((m) => m.id !== attId) }
          : a
      )
    );
  };

  const handleTurnIn = (assignment: AssignmentItem) => {
    const nowLabel = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    setAssignments((prev) =>
      prev.map((a) =>
        a.id === assignment.id
          ? { ...a, status: 'completed', turnedInAt: nowLabel }
          : a
      )
    );
    toast.success('Turned in');
  };

  const handleUndoTurnIn = (assignment: AssignmentItem) => {
    const isPast = new Date(assignment.dueIso).getTime() < Date.now() && assignment.id === 'a-4';
    setAssignments((prev) =>
      prev.map((a) =>
        a.id === assignment.id
          ? {
              ...a,
              status: isPast ? 'past_due' : 'upcoming',
              turnedInAt: undefined,
            }
          : a
      )
    );
    toast('Turn in undone');
  };

  const handleUpdateSubmissionScore = (
    assignmentId: string,
    studentId: string,
    score: string
  ) => {
    setAssignments((prev) =>
      prev.map((a) =>
        a.id === assignmentId
          ? {
              ...a,
              submissions: a.submissions.map((s) =>
                s.studentId === studentId ? { ...s, score } : s
              ),
            }
          : a
      )
    );
  };

  const handleReturnSubmission = (assignmentId: string, studentId: string) => {
    setAssignments((prev) =>
      prev.map((a) =>
        a.id === assignmentId
          ? {
              ...a,
              submissions: a.submissions.map((s) =>
                s.studentId === studentId ? { ...s, status: 'Returned' } : s
              ),
            }
          : a
      )
    );
    toast.success('Grade returned to student');
  };

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    const pts = Math.max(1, Number(draftPoints) || 10);
    const created: AssignmentItem = {
      id: `a-${Date.now()}`,
      roomId,
      title: draftTitle.trim(),
      courseLabel: roomCode,
      dueDateGroup: draftDue.trim() || 'Nov 18, 2026',
      dueTime: '11:59 PM',
      dueIso: '2026-11-18T23:59:00',
      status: 'upcoming',
      points: pts,
      instructions:
        draftInstructions.trim() || 'Follow the instructions discussed in class and upload your work before the deadline.',
      attachments: [],
      myWork: [],
      submissions: [
        { studentId: 's1', studentName: 'Aarav Sharma', usn: '1MS24CS501', status: 'Not turned in', files: [], score: '' },
        { studentId: 's2', studentName: 'Diya Nair', usn: '1MS24CS514', status: 'Not turned in', files: [], score: '' },
        { studentId: 's3', studentName: 'Rohan Kulkarni', usn: '1MS24CS528', status: 'Not turned in', files: [], score: '' },
        { studentId: 's4', studentName: 'Nisha Rao', usn: '1MS24CS539', status: 'Not turned in', files: [], score: '' },
      ],
    };
    setAssignments((prev) => [created, ...prev]);
    setDraftTitle('');
    setDraftInstructions('');
    setCreateOpen(false);
    setActiveTab('upcoming');
    toast.success('Assignment published');
  };

  // Loading state
  if (isLoadingState) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 text-[#55635d] gap-2 text-[13px]">
        <Loader2 size={16} className="animate-spin text-[#064e34]" />
        <span>Loading assignments...</span>
      </div>
    );
  }

  // Error state
  if (errorState) {
    return (
      <div className="flex-1 flex items-center justify-center p-10">
        <div className="bg-white border border-[#e1e6e3] rounded-md p-6 max-w-sm text-center space-y-3">
          <AlertCircle size={20} className="text-rose-600 mx-auto" />
          <p className="text-[14px] font-semibold text-[#111b17]">Could not load assignments</p>
          <p className="text-[12.5px] text-[#55635d]">{errorState}</p>
          <button
            type="button"
            onClick={() => setErrorState(null)}
            className="px-3.5 py-1.5 rounded-md bg-[#064e34] text-white text-[12.5px] font-semibold"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  // ── Detail View ────────────────────────────────────────────────────
  if (selectedAssignment) {
    const isCompleted = selectedAssignment.status === 'completed';

    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Top Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                onClearInitialSelected?.();
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4a5952] hover:text-[#111b17]"
            >
              <ChevronLeft size={16} />
              <span>Back</span>
            </button>

            {viewRole === 'student' && (
              <div className="flex items-center gap-2.5">
                {isCompleted && selectedAssignment.turnedInAt && (
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[#064e34] font-medium">
                    <Check size={14} />
                    <span>Turned in {selectedAssignment.turnedInAt}</span>
                  </span>
                )}
                {isCompleted ? (
                  <button
                    type="button"
                    onClick={() => handleUndoTurnIn(selectedAssignment)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[13px] font-semibold text-[#111b17] transition"
                  >
                    <RotateCcw size={14} />
                    <span>Undo turn in</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTurnIn(selectedAssignment)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[13px] font-semibold transition"
                  >
                    <span>Turn in</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Main Assignment Card */}
          <div className="bg-white border border-[#e1e6e3] rounded-md p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#ecefef] pb-4">
              <div>
                <h2 className="text-[20px] font-bold text-[#111b17] leading-snug">
                  {selectedAssignment.title}
                </h2>
                <p className="text-[12.5px] text-[#55635d] mt-1">
                  Due {selectedAssignment.dueDateGroup} at {selectedAssignment.dueTime} · {roomCode}
                </p>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <p className="text-[11.5px] font-medium text-[#55635d]">Points</p>
                <p className="text-[14px] font-semibold text-[#111b17]">
                  {selectedAssignment.earnedPoints !== undefined
                    ? `${selectedAssignment.earnedPoints} / ${selectedAssignment.points} points possible`
                    : `${selectedAssignment.points} points possible`}
                </p>
              </div>
            </div>

            {/* Instructions */}
            <div>
              <h3 className="text-[12px] font-semibold text-[#55635d] mb-1.5">Instructions</h3>
              <p className="text-[13.5px] text-[#1f2b26] leading-relaxed whitespace-pre-wrap">
                {selectedAssignment.instructions}
              </p>
            </div>

            {/* Reference Attachments */}
            {selectedAssignment.attachments.length > 0 && (
              <div>
                <h3 className="text-[12px] font-semibold text-[#55635d] mb-2">
                  Reference materials
                </h3>
                <div className="space-y-2">
                  {selectedAssignment.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md border border-[#e3e8e5] bg-[#fafbfb]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {att.type === 'link' ? (
                          <LinkIcon size={15} className="text-[#064e34] shrink-0" />
                        ) : (
                          <FileText size={15} className="text-[#064e34] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#111b17] truncate">
                            {att.name}
                          </p>
                          {att.size && (
                            <p className="text-[11.5px] text-[#6d7c75]">{att.size}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toast.success(`Opening ${att.name}`)}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#064e34] hover:underline shrink-0"
                      >
                        {att.type === 'link' ? 'Open' : <><Download size={13} /> Download</>}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Student View: My Work */}
            {viewRole === 'student' && (
              <div className="pt-2 border-t border-[#ecefef]">
                <h3 className="text-[12px] font-semibold text-[#55635d] mb-2">My work</h3>

                {selectedAssignment.myWork.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {selectedAssignment.myWork.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md border border-[#dce3df] bg-white"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.type === 'link' ? (
                            <LinkIcon size={15} className="text-[#064e34] shrink-0" />
                          ) : (
                            <FileText size={15} className="text-[#064e34] shrink-0" />
                          )}
                          <span className="text-[13px] font-medium text-[#111b17] truncate">
                            {item.name}
                          </span>
                          {item.size && (
                            <span className="text-[11.5px] text-[#6d7c75] shrink-0">
                              {item.size}
                            </span>
                          )}
                        </div>
                        {!isCompleted && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMyWork(selectedAssignment.id, item.id)}
                            className="p-1 text-[#6d7c75] hover:text-rose-600"
                            title="Remove file"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!isCompleted && (
                  <div className="relative inline-block">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleFileAttach}
                    />
                    <button
                      type="button"
                      onClick={() => setAttachMenuOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#064e34] hover:underline"
                    >
                      <Paperclip size={14} />
                      <span>Attach work</span>
                    </button>

                    {attachMenuOpen && (
                      <div className="absolute left-0 top-7 z-20 w-44 bg-white border border-[#dce3df] rounded-md shadow-md py-1 text-[12.5px]">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full text-left px-3 py-2 hover:bg-[#f4f6f5] text-[#111b17]"
                        >
                          Upload from device
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLinkInputOpen(true);
                            setAttachMenuOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-[#f4f6f5] text-[#111b17]"
                        >
                          Add link
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {linkInputOpen && !isCompleted && (
                  <form
                    onSubmit={handleLinkAttach}
                    className="mt-3 flex flex-col sm:flex-row gap-2 p-3 rounded-md border border-[#e3e8e5] bg-[#fafbfb]"
                  >
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Label (optional)"
                      className="sm:w-40 bg-white border border-[#dce3df] rounded-md px-2.5 py-1.5 text-[12.5px] focus:outline-none focus:border-[#064e34]"
                    />
                    <input
                      type="url"
                      required
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 bg-white border border-[#dce3df] rounded-md px-2.5 py-1.5 text-[12.5px] focus:outline-none focus:border-[#064e34]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-md bg-[#064e34] text-white text-[12.5px] font-semibold"
                    >
                      Attach
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkInputOpen(false)}
                      className="p-1.5 text-[#55635d] hover:text-[#111b17]"
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Teacher View: Student Submissions Table */}
            {viewRole === 'teacher' && (
              <div className="pt-2 border-t border-[#ecefef]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[12px] font-semibold text-[#55635d]">
                    Student submissions (
                    {selectedAssignment.submissions.filter((s) => s.status !== 'Not turned in').length}
                    /{selectedAssignment.submissions.length} turned in)
                  </h3>
                </div>

                <div className="overflow-x-auto border border-[#e3e8e5] rounded-md">
                  <table className="w-full text-left text-[13px] border-collapse">
                    <thead className="bg-[#f7f9f8] border-b border-[#e3e8e5] text-[12px] text-[#55635d]">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">Student</th>
                        <th className="py-2.5 px-3 font-medium">Status</th>
                        <th className="py-2.5 px-3 font-medium">Submitted work</th>
                        <th className="py-2.5 px-3 font-medium">Score</th>
                        <th className="py-2.5 px-3 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ecefef] bg-white">
                      {selectedAssignment.submissions.map((sub) => (
                        <tr key={sub.studentId} className="hover:bg-[#fafbfb]">
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-[#111b17]">{sub.studentName}</p>
                            <p className="text-[11.5px] text-[#6d7c75]">{sub.usn}</p>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[12px] font-medium ${
                                sub.status === 'Returned'
                                  ? 'text-[#064e34]'
                                  : sub.status === 'Turned in'
                                  ? 'text-[#111b17]'
                                  : 'text-[#6d7c75]'
                              }`}
                            >
                              {sub.status}
                            </span>
                            {sub.submittedAt && (
                              <p className="text-[11px] text-[#6d7c75]">{sub.submittedAt}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[12.5px] text-[#4a5952]">
                            {sub.files.length > 0 ? sub.files.join(', ') : '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={sub.score}
                                onChange={(e) =>
                                  handleUpdateSubmissionScore(
                                    selectedAssignment.id,
                                    sub.studentId,
                                    e.target.value
                                  )
                                }
                                placeholder="—"
                                className="w-12 bg-white border border-[#dce3df] rounded px-1.5 py-1 text-[12.5px] text-center focus:outline-none focus:border-[#064e34]"
                              />
                              <span className="text-[12px] text-[#6d7c75]">
                                / {selectedAssignment.points}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleReturnSubmission(selectedAssignment.id, sub.studentId)
                              }
                              className="px-2.5 py-1 rounded border border-[#cdd5d0] bg-white hover:bg-[#f4f6f5] text-[12px] font-semibold text-[#111b17]"
                            >
                              {sub.status === 'Returned' ? 'Update' : 'Return'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── List View ──────────────────────────────────────────────────────
  const counts = {
    upcoming: assignments.filter((a) => a.status === 'upcoming').length,
    past_due: assignments.filter((a) => a.status === 'past_due').length,
    completed: assignments.filter((a) => a.status === 'completed').length,
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Tabs + Role Toggle + Teacher Create */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e1e6e3]">
          <div className="flex items-center gap-6">
            {(
              [
                { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
                { id: 'past_due', label: 'Past due', count: counts.past_due },
                { id: 'completed', label: 'Completed', count: counts.completed },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-2.5 text-[13.5px] border-b-2 transition ${
                  activeTab === tab.id
                    ? 'border-[#064e34] text-[#064e34] font-semibold'
                    : 'border-transparent text-[#55635d] hover:text-[#111b17] font-medium'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {viewRole === 'teacher' && (
            <div className="flex items-center gap-2 pb-2">
              <button
                type="button"
                onClick={() => setCreateOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold transition"
              >
                <Plus size={14} />
                <span>Create</span>
              </button>
            </div>
          )}
        </div>

        {/* Teacher Create Assignment Form */}
        {viewRole === 'teacher' && createOpen && (
          <form
            onSubmit={handleCreateAssignment}
            className="bg-white border border-[#064e34]/40 rounded-md p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#111b17]">New assignment</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-[#55635d] hover:text-[#111b17]"
              >
                <X size={15} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Assignment title"
                className="sm:col-span-2 bg-[#f8faf9] border border-[#dce3df] rounded-md px-3 py-2 text-[13px] focus:outline-none focus:border-[#064e34] focus:bg-white"
              />
              <input
                type="text"
                value={draftDue}
                onChange={(e) => setDraftDue(e.target.value)}
                placeholder="Due date (e.g. Nov 18, 2026)"
                className="bg-[#f8faf9] border border-[#dce3df] rounded-md px-3 py-2 text-[13px] focus:outline-none focus:border-[#064e34] focus:bg-white"
              />
              <input
                type="number"
                min={1}
                value={draftPoints}
                onChange={(e) => setDraftPoints(e.target.value)}
                placeholder="Points"
                className="bg-[#f8faf9] border border-[#dce3df] rounded-md px-3 py-2 text-[13px] focus:outline-none focus:border-[#064e34] focus:bg-white"
              />
            </div>

            <textarea
              rows={2}
              value={draftInstructions}
              onChange={(e) => setDraftInstructions(e.target.value)}
              placeholder="Instructions..."
              className="w-full bg-[#f8faf9] border border-[#dce3df] rounded-md px-3 py-2 text-[13px] focus:outline-none focus:border-[#064e34] focus:bg-white resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3 py-1.5 rounded-md text-[12.5px] font-medium text-[#55635d] hover:bg-[#f2f5f3]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold"
              >
                Assign
              </button>
            </div>
          </form>
        )}

        {/* Grouped Assignment Rows */}
        {Object.keys(grouped).length === 0 ? (
          <div className="bg-white border border-[#e1e6e3] rounded-md p-10 text-center">
            <p className="text-[14px] font-semibold text-[#111b17]">
              No {activeTab.replace('_', ' ')} assignments
            </p>
            <p className="text-[12.5px] text-[#55635d] mt-1">
              {searchQuery.trim()
                ? 'No assignments match your search.'
                : 'Nothing to show here right now.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {Object.entries(grouped).map(([dateGroup, items]) => (
              <div key={dateGroup} className="space-y-2">
                <h3 className="text-[12px] font-semibold text-[#55635d]">{dateGroup}</h3>
                <div className="bg-white border border-[#e1e6e3] rounded-md divide-y divide-[#ecefef]">
                  {items.map((item) => {
                    const turnedInCount = item.submissions.filter(
                      (s) => s.status !== 'Not turned in'
                    ).length;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[#f7f9f8] transition"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[#111b17] truncate">
                            {item.title}
                          </p>
                          <p className="text-[12px] text-[#6d7c75] mt-0.5">
                            Due {item.dueTime} · {item.courseLabel}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          {viewRole === 'teacher' ? (
                            <p className="text-[12.5px] font-medium text-[#111b17]">
                              {turnedInCount}/{item.submissions.length} turned in
                            </p>
                          ) : item.status === 'completed' ? (
                            <p className="text-[12.5px] font-semibold text-[#064e34]">
                              {item.earnedPoints !== undefined
                                ? `${item.earnedPoints}/${item.points} pts`
                                : 'Turned in'}
                            </p>
                          ) : item.status === 'past_due' ? (
                            <p className="text-[12.5px] font-medium text-rose-700">
                              Past due
                            </p>
                          ) : (
                            <p className="text-[12.5px] font-medium text-[#4a5952]">
                              {item.points} pts
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
