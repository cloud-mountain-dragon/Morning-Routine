import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Languages,
  Sigma,
  Cpu,
  Download,
  Moon,
  Sun,
  Menu,
  X,
  HardDrive,
  RefreshCw,
  Cloud,
  Lock,
  Activity,
} from 'lucide-react';
import type { ActiveTab, FormulaCard, GlossaryEntry, NoteDocument } from './types';
import { api, ReadOnlyModeError } from './utils/api';
import type { GitHubSyncConfig, StorageMode } from './utils/githubSync';
import { NotesModule } from './components/NotesModule';
import { GlossaryModule } from './components/GlossaryModule';
import { FormulasModule } from './components/FormulasModule';
import { PhaseWorkbenchModule } from './components/PhaseWorkbenchModule';
import { AudioSimModule } from './components/AudioSimModule';
import { SyncSettingsModal } from './components/SyncSettingsModal';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  sublabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'notes', label: '文献精读笔记', sublabel: 'AP1–AP8 · Markdown + KaTeX', icon: BookOpen },
  { id: 'glossary', label: '三语专业术语库', sublabel: 'EN / DE / ZH 双语解释', icon: Languages },
  { id: 'formulas', label: '核心公式与计算器', sublabel: 'Eq. (1)–(15) · 回转器交互', icon: Sigma },
  { id: 'phases', label: 'M=N=4 相序工作台', sublabel: '9 Core · 18 Phase · 源/汇切换', icon: Cpu },
  { id: 'audioSim', label: 'AP2 音频仿真实验台', sublabel: 'THD+N · PRF · SP-CP 对比', icon: Activity },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('notes');
  const [dark, setDark] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [syncModalOpen, setSyncModalOpen] = useState<boolean>(false);

  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [localAvailable, setLocalAvailable] = useState<boolean>(false);
  const [githubConfig, setGithubConfig] = useState<GitHubSyncConfig | null>(null);

  const [notes, setNotes] = useState<NoteDocument[]>([]);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [formulas, setFormulas] = useState<FormulaCard[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [dark]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAllData = async (forceRecheck = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.loadAll(forceRecheck);
      setStorageMode(res.mode);
      setLocalAvailable(res.localAvailable);
      setGithubConfig(res.githubConfig);
      setNotes(res.notes);
      setGlossary(res.glossary);
      setFormulas(res.formulas);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAllData(true);
  }, []);

  const wrapWrite = async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ReadOnlyModeError) {
        setSyncModalOpen(true);
        showToast(err.message);
      } else {
        showToast(err instanceof Error ? err.message : '保存失败');
      }
      throw err;
    }
  };

  const handleCreateNote = async (note: Partial<NoteDocument>) => {
    return wrapWrite(async () => {
      const created = await api.createNote(note);
      setNotes((prev) => [...prev, created].sort((a, b) => a.order - b.order));
      if (storageMode === 'github') showToast(`已提交 Commit：新建 data/notes/${created.id}.md`);
      return created;
    });
  };

  const handleSaveNote = async (note: NoteDocument) => {
    return wrapWrite(async () => {
      const saved = await api.saveNote(note);
      setNotes((prev) => prev.map((n) => (n.id === saved.id ? saved : n)));
      if (storageMode === 'github') showToast(`已同步至 GitHub：data/notes/${saved.id}.md`);
      return saved;
    });
  };

  const handleDeleteNote = async (id: string) => {
    await wrapWrite(async () => {
      await api.deleteNote(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (storageMode === 'github') showToast(`已从 GitHub 删除 data/notes/${id}.md`);
    });
  };

  const handleSaveGlossary = async (entries: GlossaryEntry[]) => {
    return wrapWrite(async () => {
      const saved = await api.saveGlossary(entries);
      setGlossary(saved);
      if (storageMode === 'github') showToast('已提交 Commit：更新 data/glossary.json');
      return saved;
    });
  };

  const handleSaveFormulas = async (cards: FormulaCard[]) => {
    return wrapWrite(async () => {
      const saved = await api.saveFormulas(cards);
      setFormulas(saved);
      if (storageMode === 'github') showToast('已提交 Commit：更新 data/formulas.json');
      return saved;
    });
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = async () => {
    const bundle = await api.exportAll();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `cscr-research-backup-${stamp}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
    setExportMenuOpen(false);
  };

  const handleExportMarkdown = async () => {
    const bundle = await api.exportAll();
    const stamp = new Date().toISOString().slice(0, 10);
    const lines: string[] = [
      `# ${bundle.project}`,
      `> 导出时间：${bundle.exportedAt}`,
      '',
      '---',
      '# 一、文献精读与核心推导笔记',
      '',
    ];
    for (const n of bundle.notes) {
      lines.push(`## [${n.ap}] ${n.title}`);
      if (n.source) lines.push(`- **来源**：${n.source}`);
      lines.push(`- **更新日期**：${n.updatedAt}`);
      lines.push('', n.content, '', '---', '');
    }
    lines.push('# 二、中-德-英三语术语表', '');
    lines.push('| EN | DE | ZH | 中文解释 | 德文解释 | 出处 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const g of bundle.glossary) {
      lines.push(
        `| ${g.en} | ${g.de} | ${g.zh} | ${g.explanationZh.replace(/\|/g, '\\|')} | ${g.explanationDe.replace(/\|/g, '\\|')} | ${g.source} |`
      );
    }
    lines.push('', '---', '# 三、核心公式总览', '');
    for (const f of bundle.formulas) {
      lines.push(`### ${f.title} (${f.paper}, ${f.eqRef})`, '', '$$', f.latex, '$$', '');
      lines.push(`- **假设**：${f.assumptions}`);
      if (f.notes) lines.push(`- **说明**：${f.notes}`);
      lines.push('');
    }

    downloadFile(
      `cscr-research-export-${stamp}.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8'
    );
    setExportMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Left Navigation Sidebar */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-mono font-bold text-sm shadow-xs">
              SC
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold truncate">CSCR Research Hub</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Audio-Verstärker · Masterarbeit
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-white' : 'text-indigo-500'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">{item.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 truncate ${
                      active ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {item.sublabel}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Storage Status & Sync Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            onClick={() => setSyncModalOpen(true)}
            className={`w-full text-left px-2.5 py-2 rounded-lg border text-[11px] flex items-center gap-2 transition ${
              storageMode === 'local'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 hover:border-emerald-400'
                : storageMode === 'github'
                ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-200/70 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 hover:border-indigo-400'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:border-amber-500'
            }`}
          >
            {storageMode === 'local' ? (
              <HardDrive className="w-3.5 h-3.5 shrink-0" />
            ) : storageMode === 'github' ? (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold">
                {storageMode === 'local'
                  ? '本地硬盘直写模式'
                  : storageMode === 'github'
                  ? 'GitHub 云端同步已连'
                  : '只读快照（点此连 GitHub）'}
              </div>
              <div className="text-[10px] opacity-80 truncate">
                {storageMode === 'local'
                  ? '/data/notes · 可配置 GitHub 同步'
                  : storageMode === 'github' && githubConfig
                  ? `${githubConfig.owner}/${githubConfig.repo}@${githubConfig.branch}`
                  : '填入 Token 即可在线保存 Commit'}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setDark((d) => !d)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              {dark ? '护眼浅色' : '深色模式'}
            </button>
            <button
              onClick={() => void loadAllData(true)}
              title="刷新数据"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="w-64 bg-white dark:bg-slate-900 h-full p-4 flex flex-col border-r border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-sm">CSCR Research Hub</span>
              <button onClick={() => setMobileMenuOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-1.5 flex-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setSyncModalOpen(true);
              }}
              className="mt-3 w-full px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Cloud className="w-4 h-4" />
              GitHub 云端同步设置
            </button>
          </div>
          <div className="flex-1 bg-slate-950/40" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold truncate">
                {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
              </div>
              <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                Masterarbeit: Continuously-Scalable-Conversion-Ratio-SC-Wandler als Audio-Verstärker
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              onClick={() => setSyncModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                storageMode === 'github'
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-200'
                  : storageMode === 'static'
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {storageMode === 'github'
                  ? 'GitHub 已同步'
                  : storageMode === 'static'
                  ? '连接 GitHub 编辑'
                  : '云端同步'}
              </span>
            </button>

            <button
              onClick={() => setExportMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-700 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">导出全部数据</span>
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 top-11 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-40">
                <button
                  onClick={() => void handleExportMarkdown()}
                  className="w-full text-left px-3.5 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex flex-col"
                >
                  <span className="font-semibold">导出汇总 Markdown (.md)</span>
                  <span className="text-[10px] text-slate-400">含全部笔记、术语表与公式</span>
                </button>
                <button
                  onClick={() => void handleExportJson()}
                  className="w-full text-left px-3.5 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex flex-col"
                >
                  <span className="font-semibold">导出完整备份 JSON (.json)</span>
                  <span className="text-[10px] text-slate-400">结构化数据，便于归档与迁移</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Static Read-Only Banner */}
        {storageMode === 'static' && !loading && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs text-amber-900 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              当前以 <strong>静态只读快照模式</strong> 运行（所有阅读、检索、公式计算器与 M=N=4 相序工作台均可直接使用）。如需在线新增/修改笔记并自动保存回 GitHub 仓库，请配置你的仓库 Token。
            </span>
            <button
              onClick={() => setSyncModalOpen(true)}
              className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0"
            >
              配置 GitHub 同步
            </button>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-medium shadow-xl">
            {toast}
          </div>
        )}

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-5">
          {loading ? (
            <div className="py-24 text-center text-sm text-slate-400">
              正在加载研究工作台数据...
            </div>
          ) : error ? (
            <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm space-y-2">
              <div>数据加载失败：{error}</div>
              <button
                onClick={() => setSyncModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
              >
                检查 GitHub 同步设置
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'notes' && (
                <NotesModule
                  notes={notes}
                  onCreateNote={handleCreateNote}
                  onSaveNote={handleSaveNote}
                  onDeleteNote={handleDeleteNote}
                />
              )}
              {activeTab === 'glossary' && (
                <GlossaryModule entries={glossary} onSaveEntries={handleSaveGlossary} />
              )}
              {activeTab === 'formulas' && (
                <FormulasModule formulas={formulas} onSaveFormulas={handleSaveFormulas} />
              )}
              {activeTab === 'phases' && <PhaseWorkbenchModule />}
              {activeTab === 'audioSim' && <AudioSimModule />}
            </>
          )}
        </main>
      </div>

      {/* Cloud Sync Settings Modal */}
      {syncModalOpen && (
        <SyncSettingsModal
          currentMode={storageMode}
          localAvailable={localAvailable}
          initialConfig={githubConfig}
          onClose={() => setSyncModalOpen(false)}
          onSaved={async () => {
            await loadAllData(true);
          }}
        />
      )}
    </div>
  );
}
