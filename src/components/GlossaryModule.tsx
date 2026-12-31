import React, { useMemo, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Languages, Check, X } from 'lucide-react';
import type { GlossaryEntry } from '../types';

interface GlossaryModuleProps {
  entries: GlossaryEntry[];
  onSaveEntries: (entries: GlossaryEntry[]) => Promise<GlossaryEntry[]>;
}

const EMPTY_FORM: Omit<GlossaryEntry, 'id'> = {
  en: '',
  de: '',
  zh: '',
  explanationZh: '',
  explanationDe: '',
  source: '',
  tags: [],
};

export const GlossaryModule: React.FC<GlossaryModuleProps> = ({ entries, onSaveEntries }) => {
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<Omit<GlossaryEntry, 'id'>>(EMPTY_FORM);
  const [tagsInput, setTagsInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => e.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedTag !== 'ALL' && !e.tags.includes(selectedTag)) return false;
      if (!q) return true;
      return (
        e.en.toLowerCase().includes(q) ||
        e.de.toLowerCase().includes(q) ||
        e.zh.toLowerCase().includes(q) ||
        e.explanationZh.toLowerCase().includes(q) ||
        e.explanationDe.toLowerCase().includes(q) ||
        e.source.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, search, selectedTag]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setTagsInput('CSCR');
    setShowModal(true);
  };

  const openEdit = (entry: GlossaryEntry) => {
    setEditingId(entry.id);
    setForm({
      en: entry.en,
      de: entry.de,
      zh: entry.zh,
      explanationZh: entry.explanationZh,
      explanationDe: entry.explanationDe,
      source: entry.source,
      tags: entry.tags,
    });
    setTagsInput(entry.tags.join(', '));
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTags = tagsInput
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);

    let next: GlossaryEntry[];
    if (editingId) {
      next = entries.map((item) =>
        item.id === editingId ? { ...form, id: editingId, tags: parsedTags } : item
      );
    } else {
      const id = `term-${Date.now()}`;
      next = [{ ...form, id, tags: parsedTags }, ...entries];
    }

    await onSaveEntries(next);
    setShowModal(false);
    setStatusMsg('已同步至 data/glossary.json');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleDelete = async (id: string, label: string) => {
    if (!window.confirm(`确定删除术语 "${label}" 吗？`)) return;
    const next = entries.filter((e) => e.id !== id);
    await onSaveEntries(next);
    setStatusMsg('已从 data/glossary.json 删除');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Languages className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              中-德-英三语专业术语库 (Trilingual Glossary)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              共 {entries.length} 个词条（当前筛选 {filtered.length} 个）· 持久化文件：
              <code className="ml-1 font-mono text-[11px]">data/glossary.json</code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {statusMsg && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <Check className="w-3.5 h-3.5" />
                {statusMsg}
              </span>
            )}
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition"
            >
              <Plus className="w-4 h-4" />
              新增术语
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="实时搜索英文 / 德文 / 中文术语、双语解释或来源文献..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSelectedTag('ALL')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              selectedTag === 'ALL'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            全部标签 ({entries.length})
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                selectedTag === tag
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Entries Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {filtered.map((entry) => (
          <div
            key={entry.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition flex flex-col justify-between gap-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {entry.en}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                      {entry.zh}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    DE: {entry.de}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(entry)}
                    title="编辑词条"
                    className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void handleDelete(entry.id, entry.en)}
                    title="删除词条"
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs leading-relaxed bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
                <p className="text-slate-700 dark:text-slate-200">
                  <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1.5">
                    [ZH]
                  </span>
                  {entry.explanationZh}
                </p>
                <p className="text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-700/70 pt-1.5">
                  <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1.5">
                    [DE]
                  </span>
                  {entry.explanationDe}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
              <span className="font-mono text-slate-500 dark:text-slate-400">
                出处：{entry.source}
              </span>
              <div className="flex flex-wrap gap-1">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-6 space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingId ? '编辑术语词条' : '新增三语术语词条'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">英文原词 (EN) *</label>
                <input
                  required
                  value={form.en}
                  onChange={(e) => setForm({ ...form, en: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">德文术语 (DE) *</label>
                <input
                  required
                  value={form.de}
                  onChange={(e) => setForm({ ...form, de: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">中文术语 (ZH) *</label>
                <input
                  required
                  value={form.zh}
                  onChange={(e) => setForm({ ...form, zh: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">中文精炼解释 *</label>
              <textarea
                required
                rows={2}
                value={form.explanationZh}
                onChange={(e) => setForm({ ...form, explanationZh: e.target.value })}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">德文精炼解释 (DE) *</label>
              <textarea
                required
                rows={2}
                value={form.explanationDe}
                onChange={(e) => setForm({ ...form, explanationDe: e.target.value })}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">来源出处 *</label>
                <input
                  required
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  placeholder="例如：Butzen 2019, Sec. II-C"
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">标签（逗号分隔）</label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="CSCR, Soft-Charging, AP3"
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                保存到本地 JSON
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
