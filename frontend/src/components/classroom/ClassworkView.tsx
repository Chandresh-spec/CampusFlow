'use client';

import { useState, useRef } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Link as LinkIcon,
  Plus,
  ArrowUp,
  ArrowDown,
  Download,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface ModuleItem {
  id: string;
  title: string;
  type: 'file' | 'link';
  meta: string;
}

interface ClassModule {
  id: string;
  title: string;
  published: boolean;
  items: ModuleItem[];
}

const INITIAL_MODULES: ClassModule[] = [
  {
    id: 'm-1',
    title: 'Module 1: Relational Model & Algebra',
    published: true,
    items: [
      { id: 'mi-1', title: 'Lecture 1–4 Slides: Introduction to DBMS', type: 'file', meta: 'PDF · 3.1 MB' },
      { id: 'mi-2', title: 'Relational Algebra Practice Sheet', type: 'file', meta: 'PDF · 820 KB' },
      { id: 'mi-3', title: 'PostgreSQL Official Documentation', type: 'link', meta: 'External link' },
    ],
  },
  {
    id: 'm-2',
    title: 'Module 2: SQL & Schema Design',
    published: true,
    items: [
      { id: 'mi-4', title: 'Lab 3: Complex SQL Joins & Subqueries', type: 'file', meta: 'SQL · 24 KB' },
      { id: 'mi-5', title: 'ER to Relational Mapping Examples', type: 'file', meta: 'PDF · 1.4 MB' },
    ],
  },
  {
    id: 'm-3',
    title: 'Module 3: Normalization & BCNF',
    published: true,
    items: [
      { id: 'mi-6', title: 'Functional Dependencies & Normal Forms', type: 'file', meta: 'PDF · 2.4 MB' },
      { id: 'mi-7', title: 'BCNF Decomposition Walkthrough', type: 'link', meta: 'Video link' },
    ],
  },
  {
    id: 'm-4',
    title: 'Module 4: Indexing & Transactions',
    published: false,
    items: [
      { id: 'mi-8', title: 'B+ Tree Insertion Trace Notes (Draft)', type: 'file', meta: 'PDF · 640 KB' },
    ],
  },
];

interface ClassworkViewProps {
  isTeacher: boolean;
  searchQuery?: string;
}

export default function ClassworkView({ isTeacher, searchQuery = '' }: ClassworkViewProps) {
  const [modules, setModules] = useState<ClassModule[]>(INITIAL_MODULES);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'm-1': true,
    'm-2': true,
    'm-3': false,
    'm-4': false,
  });

  const [newModuleOpen, setNewModuleOpen] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [addingItemTo, setAddingItemTo] = useState<string | null>(null);
  const [itemTitle, setItemTitle] = useState('');
  const [itemType, setItemType] = useState<'file' | 'link'>('file');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleModules = modules
    .filter((m) => isTeacher || m.published)
    .filter((m) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.items.some((i) => i.title.toLowerCase().includes(q))
      );
    });

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const moveModule = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= modules.length) return;
    const next = [...modules];
    [next[index], next[target]] = [next[target], next[index]];
    setModules(next);
  };

  const togglePublish = (id: string) => {
    setModules((prev) =>
      prev.map((m) => (m.id === id ? { ...m, published: !m.published } : m))
    );
    toast.success('Module status updated');
  };

  const handleAddModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModuleTitle.trim()) return;
    const id = `m-${Date.now()}`;
    setModules((prev) => [
      ...prev,
      { id, title: newModuleTitle.trim(), published: false, items: [] },
    ]);
    setExpanded((prev) => ({ ...prev, [id]: true }));
    setNewModuleTitle('');
    setNewModuleOpen(false);
    toast.success('Module created');
  };

  const handleAddItem = (moduleId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    setModules((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? {
              ...m,
              items: [
                ...m.items,
                {
                  id: `mi-${Date.now()}`,
                  title: itemTitle.trim(),
                  type: itemType,
                  meta: itemType === 'link' ? 'External link' : 'PDF · Uploaded',
                },
              ],
            }
          : m
      )
    );
    setItemTitle('');
    setAddingItemTo(null);
    toast.success('Item added');
  };

  const handleFileUpload = (moduleId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setModules((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? {
              ...m,
              items: [
                ...m.items,
                {
                  id: `mi-${Date.now()}`,
                  title: file.name,
                  type: 'file',
                  meta: `${file.name.split('.').pop()?.toUpperCase() || 'FILE'} · ${sizeLabel}`,
                },
              ],
            }
          : m
      )
    );
    e.target.value = '';
    setAddingItemTo(null);
    toast.success(`Uploaded ${file.name}`);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-5">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-[#55635d]">
            {visibleModules.length} {visibleModules.length === 1 ? 'module' : 'modules'}
          </p>
          {isTeacher && (
            <button
              type="button"
              onClick={() => setNewModuleOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#064e34] hover:bg-[#053e29] text-white text-[12.5px] font-semibold transition"
            >
              <Plus size={14} />
              <span>Add module</span>
            </button>
          )}
        </div>

        {isTeacher && newModuleOpen && (
          <form
            onSubmit={handleAddModule}
            className="bg-white border border-[#064e34]/40 rounded-md p-3.5 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              autoFocus
              required
              value={newModuleTitle}
              onChange={(e) => setNewModuleTitle(e.target.value)}
              placeholder="Module title (e.g. Module 5: Concurrency Control)"
              className="flex-1 bg-[#f8faf9] border border-[#dce3df] rounded-md px-3 py-1.5 text-[13px] focus:outline-none focus:border-[#064e34] focus:bg-white"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-md bg-[#064e34] text-white text-[12.5px] font-semibold"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setNewModuleOpen(false)}
                className="px-3 py-1.5 rounded-md text-[12.5px] text-[#55635d] hover:bg-[#f2f5f3]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {visibleModules.length === 0 ? (
          <div className="bg-white border border-[#e1e6e3] rounded-md p-10 text-center">
            <p className="text-[14px] font-semibold text-[#111b17]">No modules found</p>
            <p className="text-[12.5px] text-[#55635d] mt-1">
              {searchQuery.trim()
                ? 'No materials match your search.'
                : 'Course modules will appear here once published.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleModules.map((mod, idx) => {
              const isOpen = Boolean(expanded[mod.id]);
              return (
                <section
                  key={mod.id}
                  className="bg-white border border-[#e1e6e3] rounded-md overflow-hidden"
                >
                  {/* Module Header */}
                  <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[#fafbfb] border-b border-[#ecefef]">
                    <button
                      type="button"
                      onClick={() => toggleExpand(mod.id)}
                      className="flex items-center gap-2 text-left min-w-0 flex-1"
                    >
                      {isOpen ? (
                        <ChevronDown size={15} className="text-[#55635d] shrink-0" />
                      ) : (
                        <ChevronRight size={15} className="text-[#55635d] shrink-0" />
                      )}
                      <span className="text-[14px] font-semibold text-[#111b17] truncate">
                        {mod.title}
                      </span>
                      {!mod.published && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#f1f3f2] text-[#55635d] shrink-0">
                          Draft
                        </span>
                      )}
                    </button>

                    {isTeacher && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveModule(idx, -1)}
                          disabled={idx === 0}
                          title="Move up"
                          className="p-1 text-[#55635d] hover:text-[#111b17] disabled:opacity-30"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveModule(idx, 1)}
                          disabled={idx === visibleModules.length - 1}
                          title="Move down"
                          className="p-1 text-[#55635d] hover:text-[#111b17] disabled:opacity-30"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePublish(mod.id)}
                          className="ml-1 px-2.5 py-1 rounded border border-[#cdd5d0] bg-white hover:bg-[#f2f5f3] text-[11.5px] font-medium text-[#111b17]"
                        >
                          {mod.published ? 'Unpublish' : 'Publish'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Module Items */}
                  {isOpen && (
                    <div className="divide-y divide-[#ecefef]">
                      {mod.items.length === 0 ? (
                        <p className="px-4 py-4 text-[12.5px] text-[#6d7c75]">
                          No items in this module yet.
                        </p>
                      ) : (
                        mod.items.map((item) => (
                          <div
                            key={item.id}
                            className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#fafbfb]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {item.type === 'link' ? (
                                <LinkIcon size={15} className="text-[#064e34] shrink-0" />
                              ) : (
                                <FileText size={15} className="text-[#064e34] shrink-0" />
                              )}
                              <div className="min-w-0">
                                <p className="text-[13.5px] font-medium text-[#111b17] truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11.5px] text-[#6d7c75]">{item.meta}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => toast.success(`Opening ${item.title}`)}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#064e34] hover:underline shrink-0"
                            >
                              {item.type === 'link' ? (
                                'Open'
                              ) : (
                                <>
                                  <Download size={13} /> Download
                                </>
                              )}
                            </button>
                          </div>
                        ))
                      )}

                      {isTeacher && (
                        <div className="px-4 py-2.5 bg-[#fafbfb]">
                          {addingItemTo === mod.id ? (
                            <form
                              onSubmit={(e) => handleAddItem(mod.id, e)}
                              className="flex flex-col sm:flex-row gap-2"
                            >
                              <input
                                ref={fileInputRef}
                                type="file"
                                className="hidden"
                                onChange={(e) => handleFileUpload(mod.id, e)}
                              />
                              <select
                                value={itemType}
                                onChange={(e) => setItemType(e.target.value as 'file' | 'link')}
                                className="bg-white border border-[#dce3df] rounded-md px-2 py-1 text-[12.5px]"
                              >
                                <option value="file">File</option>
                                <option value="link">Link</option>
                              </select>
                              <input
                                type="text"
                                autoFocus
                                value={itemTitle}
                                onChange={(e) => setItemTitle(e.target.value)}
                                placeholder="Item title"
                                className="flex-1 bg-white border border-[#dce3df] rounded-md px-2.5 py-1 text-[12.5px] focus:outline-none focus:border-[#064e34]"
                              />
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-2.5 py-1 rounded-md border border-[#cdd5d0] bg-white text-[12px] font-medium text-[#111b17]"
                              >
                                Upload file
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1 rounded-md bg-[#064e34] text-white text-[12px] font-semibold"
                              >
                                Add
                              </button>
                              <button
                                type="button"
                                onClick={() => setAddingItemTo(null)}
                                className="p-1 text-[#55635d] hover:text-[#111b17]"
                              >
                                <X size={14} />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAddingItemTo(mod.id)}
                              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#064e34] hover:underline"
                            >
                              <Plus size={13} />
                              <span>Add resource</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
