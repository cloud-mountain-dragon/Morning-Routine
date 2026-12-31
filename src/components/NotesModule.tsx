import React, { useMemo, useState, useEffect } from 'react';
import {
  Plus,
  Save,
  Trash2,
  Columns,
  Eye,
  Edit3,
  Search,
  FileText,
  Check,
  AlertTriangle,
  Tag,
  BookOpen,
} from 'lucide-react';
import { AP_DESCRIPTIONS, type APCode, type NoteDocument } from '../types';
import { renderMarkdownWithMath } from '../utils/markdown';

interface NotesModuleProps {
  notes: NoteDocument[];
  onCreateNote: (note: Partial<NoteDocument>) => Promise<NoteDocument>;
  onSaveNote: (note: NoteDocument) => Promise<NoteDocument>;
  onDeleteNote: (id: string) => Promise<void>;
}

const AP_LIST: APCode[] = ['AP1', 'AP2', 'AP3', 'AP4', 'AP5', 'AP6', 'AP7', 'AP8'];

const NEW_NOTE_TEMPLATE = `## 1. 核心思想 (Core Idea)
- 简要概括本文解决的核心瓶颈与创新点。

## 2. 拓扑与方法 (Topology & Methodology)
- 核心电路拓扑、工作相序或控制机制。
- 关键公式示例：

$$
\\frac{q_{\\text{out}}}{C_{\\text{tot}}} = \\frac{M+2}{M+1} V_{\\text{in}} - \\frac{M+N+4}{(M+1)(N+1)} V_{\\text{out}}
$$

## 3. 关键指标 (Key Metrics & Benchmarks)
| 指标 | 数值 / 范围 | 备注 |
| :--- | :--- | :--- |
| 工艺节点 | | |
| 输入/输出电压 | | |
| 峰值效率 / PRF / THD+N | | |
| 面积 / 功率密度 | | |

## 4. 优缺点分析 (Strengths & Limitations)
- **优点**：
- **局限性**：

## 5. 与本课题的关联 (Relevance to Masterarbeit)
- 对本课题（CSCR $M=N=4$ 音频放大器、源/汇双向、闭环控制或对比基准）的直接启发或对比要点。
`;

export const NotesModule: React.FC<NotesModuleProps> = ({
  notes,
  onCreateNote,
  onSaveNote,
  onDeleteNote,
}) => {
  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id ?? '');
  const [apFilter, setApFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'preview' | 'edit'>('preview');

  const [draft, setDraft] = useState<NoteDocument | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAp, setNewAp] = useState<APCode>('AP1');
  const [newCategory, setNewCategory] = useState('文献精读');
  const [newSource, setNewSource] = useState('');
  const [newTags, setNewTags] = useState('');

  useEffect(() => {
    if (!selectedId && notes.length > 0) {
      setSelectedId(notes[0].id);
    }
  }, [notes, selectedId]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? notes[0] ?? null,
    [notes, selectedId]
  );

  useEffect(() => {
    if (activeNote) {
      setDraft({ ...activeNote });
      setIsDirty(false);
    } else {
      setDraft(null);
    }
  }, [activeNote?.id]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (apFilter !== 'ALL' && n.ap !== apFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.source.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        n.content.toLowerCase().includes(q)
      );
    });
  }, [notes, apFilter, searchQuery]);

  const groupedNotes = useMemo(() => {
    const map = new Map<string, NoteDocument[]>();
    for (const n of filteredNotes) {
      const key = n.ap || 'AP1';
      const arr = map.get(key) ?? [];
      arr.push(n);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredNotes]);

  const renderedHtml = useMemo(() => {
    return renderMarkdownWithMath(draft?.content ?? '');
  }, [draft?.content]);

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const saved = await onSaveNote(draft);
      setDraft(saved);
      setIsDirty(false);
      setSaveToast(`已写入 data/notes/${saved.id}.md`);
      setTimeout(() => setSaveToast(null), 2600);
    } finally {
      setSaving(false);
    }
  };

  // Ctrl+S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (draft && isDirty) {
          e.preventDefault();
          void handleSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draft, isDirty]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created = await onCreateNote({
      title: newTitle.trim(),
      ap: newAp,
      category: newCategory.trim() || '文献精读',
      source: newSource.trim(),
      tags: newTags
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean),
      content: `# ${newTitle.trim()}\n\n${NEW_NOTE_TEMPLATE}`,
    });
    setSelectedId(created.id);
    setViewMode('split');
    setShowCreateModal(false);
    setNewTitle('');
    setNewSource('');
    setNewTags('');
  };

  const handleDelete = async () => {
    if (!draft) return;
    const ok = window.confirm(`确定删除本地文件 data/notes/${draft.id}.md 吗？此操作不可撤销。`);
    if (!ok) return;
    await onDeleteNote(draft.id);
    const remaining = notes.filter((n) => n.id !== draft.id);
    setSelectedId(remaining[0]?.id ?? '');
  };

  const insertSnippet = (snippet: string) => {
    if (!draft) return;
    setDraft({ ...draft, content: `${draft.content}\n${snippet}` });
    setIsDirty(true);
  };

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-[calc(100vh-4rem)] gap-4">
      {/* Left Note List Sidebar */}
      <aside className="w-full lg:w-80 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              文献精读 ({notes.length})
            </h2>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition"
            >
              <Plus className="w-3.5 h-3.5" />
              新建笔记
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索标题、正文、公式、标签..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setApFilter('ALL')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                apFilter === 'ALL'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              全部
            </button>
            {AP_LIST.map((ap) => (
              <button
                key={ap}
                onClick={() => setApFilter(ap)}
                title={AP_DESCRIPTIONS[ap]}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                  apFilter === ap
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {ap}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-3 max-h-[340px] lg:max-h-none">
          {groupedNotes.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">未找到匹配的文献笔记</p>
          ) : (
            groupedNotes.map(([ap, items]) => (
              <div key={ap}>
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>{ap}</span>
                  <span className="truncate max-w-[170px] font-normal normal-case">
                    {AP_DESCRIPTIONS[ap as APCode] ?? ''}
                  </span>
                </div>
                <div className="space-y-1 mt-1">
                  {items.map((n) => {
                    const active = n.id === draft?.id;
                    return (
                      <button
                        key={n.id}
                        onClick={() => {
                          if (isDirty && !window.confirm('当前笔记有未保存更改，确定切换吗？')) {
                            return;
                          }
                          setSelectedId(n.id);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border transition ${
                          active
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700'
                            : 'bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <FileText
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-semibold leading-snug line-clamp-2 ${
                                active
                                  ? 'text-indigo-950 dark:text-indigo-100'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {n.title}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-medium">
                                {n.category}
                              </span>
                              <span>·</span>
                              <span className="truncate">{n.updatedAt}</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Editor & Preview Area */}
      <section className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
        {!draft ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400">
            <FileText className="w-10 h-10 mb-3 opacity-50" />
            <p className="text-sm">请选择左侧笔记或点击“新建笔记”</p>
          </div>
        ) : (
          <>
            {/* Top Toolbar */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <select
                    value={draft.ap}
                    onChange={(e) => {
                      setDraft({ ...draft, ap: e.target.value });
                      setIsDirty(true);
                    }}
                    className="px-2 py-1 text-xs font-semibold rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800"
                  >
                    {AP_LIST.map((ap) => (
                      <option key={ap} value={ap}>
                        {ap}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => {
                      setDraft({ ...draft, title: e.target.value });
                      setIsDirty(true);
                    }}
                    className="flex-1 min-w-[200px] bg-transparent text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-400 rounded px-1.5 py-0.5"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
                    <button
                      onClick={() => setViewMode('preview')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition ${
                        viewMode === 'preview'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      阅读
                    </button>
                    <button
                      onClick={() => setViewMode('split')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition ${
                        viewMode === 'split'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Columns className="w-3.5 h-3.5" />
                      分屏
                    </button>
                    <button
                      onClick={() => setViewMode('edit')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition ${
                        viewMode === 'edit'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      编辑
                    </button>
                  </div>

                  <button
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      isDirty
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? '保存中...' : isDirty ? '保存*' : '已保存'}
                  </button>

                  <button
                    onClick={() => void handleDelete()}
                    title="删除该本地 .md 文件"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    data/notes/{draft.id}.md
                  </span>
                  {draft.source && <span className="truncate max-w-md">来源：{draft.source}</span>}
                  {draft.tags.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <Tag className="w-3 h-3" />
                      {draft.tags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {saveToast && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                    <Check className="w-3.5 h-3.5" />
                    {saveToast}
                  </span>
                )}
              </div>

              {viewMode !== 'preview' && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400 mr-1">快捷插入：</span>
                  <button
                    type="button"
                    onClick={() => insertSnippet('$$\n\\eta = \\frac{q_{\\text{out}} V_{\\text{out}}}{q_{\\text{in}} V_{\\text{in}}}\n$$')}
                    className="px-2 py-0.5 text-[11px] rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-mono"
                  >
                    + 块级公式 $$
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('行内公式示例：$V_{\\text{out}} = \\text{VCR} \\cdot V_{\\text{in}}$')}
                    className="px-2 py-0.5 text-[11px] rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-mono"
                  >
                    + 行内公式 $
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet('> **[推导/待人工核验]** 请在此补充推导假设与待核验细节。')
                    }
                    className="px-2 py-0.5 text-[11px] rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 hover:bg-amber-200/70 inline-flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    + 推导标注框
                  </button>
                </div>
              )}
            </div>

            {/* Editor / Preview Body */}
            <div
              className={`flex-1 grid min-h-0 ${
                viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800' : 'grid-cols-1'
              }`}
            >
              {viewMode !== 'preview' && (
                <textarea
                  value={draft.content}
                  onChange={(e) => {
                    setDraft({ ...draft, content: e.target.value });
                    setIsDirty(true);
                  }}
                  spellCheck={false}
                  className="w-full h-full min-h-[540px] p-5 font-mono text-[13px] leading-relaxed bg-slate-50/40 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 focus:outline-none resize-none"
                  placeholder="支持标准 Markdown 与 KaTeX 公式（$...$ 行内，$$...$$ 块级）..."
                />
              )}
              {viewMode !== 'edit' && (
                <div className="h-full overflow-y-auto p-6 sm:p-8">
                  <article
                    className="academic-prose max-w-4xl mx-auto"
                    dangerouslySetInnerHTML={{ __html: renderedHtml }}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* New Note Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              新建文献精读笔记（自动保存至 /data/notes/*.md）
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  笔记标题 *
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：Gruber et al. (JSSC 2026) - SP-CP 249电平 MEMS 驱动器精读"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    所属工作包 (AP)
                  </label>
                  <select
                    value={newAp}
                    onChange={(e) => setNewAp(e.target.value as APCode)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {AP_LIST.map((ap) => (
                      <option key={ap} value={ap}>
                        {ap} — {AP_DESCRIPTIONS[ap]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    分类
                  </label>
                  <input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="文献精读 / 推导记录 / 仿真日志"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  文献出处
                </label>
                <input
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  placeholder="例如：IEEE JSSC 2026 / CICC 2026"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  标签（逗号分隔）
                </label>
                <input
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="SP-CP, Piezo-MEMS, PRF, THD+N"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                使用标准模板创建
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
