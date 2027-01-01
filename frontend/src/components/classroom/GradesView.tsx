'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';

interface GradeRow {
  id: string;
  title: string;
  dueDate: string;
  status: 'Returned' | 'Turned in' | 'Not turned in';
  score?: number;
  maxPoints: number;
}

const STUDENT_GRADES: GradeRow[] = [
  { id: 'g-1', title: 'Lab 2: ER to Relational Mapping', dueDate: 'Oct 18, 2026', status: 'Returned', score: 9, maxPoints: 10 },
  { id: 'g-2', title: 'Lab 3: Complex SQL Joins & Subqueries', dueDate: 'Oct 28, 2026', status: 'Returned', score: 10, maxPoints: 10 },
  { id: 'g-3', title: 'DBMS Course feedback form other than SLCM', dueDate: 'Nov 7, 2026', status: 'Turned in', maxPoints: 5 },
  { id: 'g-4', title: 'Mini Project Report', dueDate: 'Nov 11, 2026', status: 'Not turned in', maxPoints: 25 },
  { id: 'g-5', title: 'Lab 5: Indexing and B+ Tree Insertion Trace', dueDate: 'Nov 14, 2026', status: 'Not turned in', maxPoints: 15 },
];

const TEACHER_COLUMNS = [
  { id: 'c1', label: 'Lab 2 (10)' },
  { id: 'c2', label: 'Lab 3 (10)' },
  { id: 'c3', label: 'Feedback (5)' },
  { id: 'c4', label: 'Mini Project (25)' },
];

const INITIAL_TEACHER_GRID = [
  { id: 's1', name: 'Aarav Sharma', usn: '1MS24CS501', scores: { c1: '9', c2: '9', c3: '5', c4: '' } },
  { id: 's2', name: 'Diya Nair', usn: '1MS24CS514', scores: { c1: '10', c2: '10', c3: '5', c4: '23' } },
  { id: 's3', name: 'Rohan Kulkarni', usn: '1MS24CS528', scores: { c1: '8', c2: '', c3: '', c4: '' } },
  { id: 's4', name: 'Nisha Rao', usn: '1MS24CS539', scores: { c1: '9', c2: '8', c3: '5', c4: '21' } },
  { id: 's5', name: 'Kabir Verma', usn: '1MS24CS547', scores: { c1: '10', c2: '9', c3: '5', c4: '24' } },
];

interface GradesViewProps {
  isTeacher: boolean;
  searchQuery?: string;
}

export default function GradesView({ isTeacher, searchQuery = '' }: GradesViewProps) {
  const [gridRows, setGridRows] = useState(INITIAL_TEACHER_GRID);

  const handleScoreChange = (studentId: string, colId: string, value: string) => {
    setGridRows((prev) =>
      prev.map((row) =>
        row.id === studentId
          ? { ...row, scores: { ...row.scores, [colId]: value } }
          : row
      )
    );
  };

  if (isTeacher) {
    const filteredStudents = gridRows.filter((s) =>
      !searchQuery.trim()
        ? true
        : s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.usn.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[#55635d]">
              {filteredStudents.length} students
            </p>
            <button
              type="button"
              onClick={() => toast.success('Grades saved')}
              className="px-3.5 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold transition"
            >
              Save changes
            </button>
          </div>

          <div className="bg-white border border-[#e1e6e3] rounded-md overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="bg-[#f7f9f8] border-b border-[#e1e6e3] text-[12px] text-[#55635d]">
                <tr>
                  <th className="py-2.5 px-4 font-medium min-w-[180px]">Student</th>
                  {TEACHER_COLUMNS.map((col) => (
                    <th key={col.id} className="py-2.5 px-3 font-medium text-center min-w-[110px]">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ecefef]">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={TEACHER_COLUMNS.length + 1} className="py-8 text-center text-[#6d7c75]">
                      No students match your search.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-[#fafbfb]">
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-[#111b17]">{student.name}</p>
                        <p className="text-[11.5px] text-[#6d7c75]">{student.usn}</p>
                      </td>
                      {TEACHER_COLUMNS.map((col) => (
                        <td key={col.id} className="py-2 px-3 text-center">
                          <input
                            type="text"
                            value={(student.scores as Record<string, string>)[col.id] || ''}
                            onChange={(e) => handleScoreChange(student.id, col.id, e.target.value)}
                            placeholder="—"
                            className="w-14 bg-white border border-[#dce3df] rounded px-2 py-1 text-center text-[12.5px] focus:outline-none focus:border-[#064e34]"
                          />
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const filteredGrades = STUDENT_GRADES.filter((g) =>
    !searchQuery.trim()
      ? true
      : g.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const earned = STUDENT_GRADES.reduce((sum, g) => sum + (g.score ?? 0), 0);
  const possible = STUDENT_GRADES.filter((g) => g.score !== undefined).reduce(
    (sum, g) => sum + g.maxPoints,
    0
  );

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between text-[13px] text-[#55635d]">
          <span>Returned score</span>
          <span className="font-semibold text-[#111b17]">
            {earned} / {possible} points
          </span>
        </div>

        <div className="bg-white border border-[#e1e6e3] rounded-md overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="bg-[#f7f9f8] border-b border-[#e1e6e3] text-[12px] text-[#55635d]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Assignment</th>
                <th className="py-2.5 px-4 font-medium">Due date</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ecefef]">
              {filteredGrades.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#6d7c75]">
                    No assignments match your search.
                  </td>
                </tr>
              ) : (
                filteredGrades.map((row) => (
                  <tr key={row.id} className="hover:bg-[#fafbfb]">
                    <td className="py-3 px-4 font-medium text-[#111b17]">{row.title}</td>
                    <td className="py-3 px-4 text-[#55635d]">{row.dueDate}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[12.5px] font-medium ${
                          row.status === 'Returned'
                            ? 'text-[#064e34]'
                            : row.status === 'Turned in'
                            ? 'text-[#111b17]'
                            : 'text-[#6d7c75]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#111b17]">
                      {row.score !== undefined ? `${row.score} / ${row.maxPoints}` : `— / ${row.maxPoints}`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
