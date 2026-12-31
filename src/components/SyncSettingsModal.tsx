import React, { useState } from 'react';
import {
  Cloud,
  HardDrive,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
  X,
  HelpCircle,
} from 'lucide-react';
import {
  clearGitHubConfig,
  saveGitHubConfig,
  testGitHubConnection,
  type GitHubSyncConfig,
  type StorageMode,
} from '../utils/githubSync';

interface SyncSettingsModalProps {
  currentMode: StorageMode;
  localAvailable: boolean;
  initialConfig: GitHubSyncConfig | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  currentMode,
  localAvailable,
  initialConfig,
  onClose,
  onSaved,
}) => {
  const [repoFull, setRepoFull] = useState(
    initialConfig ? `${initialConfig.owner}/${initialConfig.repo}` : ''
  );
  const [branch, setBranch] = useState(initialConfig?.branch || 'main');
  const [basePath, setBasePath] = useState(initialConfig?.basePath || '');
  const [token, setToken] = useState(initialConfig?.token || '');
  const [sessionOnly, setSessionOnly] = useState(initialConfig?.sessionOnly ?? false);
  const [preferGitHubWhenLocal, setPreferGitHubWhenLocal] = useState(
    initialConfig?.preferGitHubWhenLocal ?? false
  );

  const [showToken, setShowToken] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const parseConfig = (): GitHubSyncConfig | null => {
    const cleaned = repoFull
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
    const parts = cleaned.split('/');
    if (parts.length < 2 || !parts[0] || !parts[1]) {
      return null;
    }
    return {
      owner: parts[0],
      repo: parts[1],
      branch: branch.trim() || 'main',
      basePath: basePath.trim().replace(/^\/+|\/+$/g, ''),
      token: token.trim(),
      sessionOnly,
      preferGitHubWhenLocal,
    };
  };

  const handleTest = async () => {
    const cfg = parseConfig();
    if (!cfg) {
      setTestResult({ ok: false, message: '仓库格式应为 用户名/仓库名（例如 alice/cscr-research-hub）。' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testGitHubConnection(cfg);
      setTestResult({ ok: res.ok, message: res.message });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '网络请求失败，请检查网络连接。',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cfg = parseConfig();
    if (!cfg) {
      setTestResult({ ok: false, message: '请按 用户名/仓库名 格式填写 GitHub 仓库。' });
      return;
    }
    if (!cfg.token) {
      setTestResult({ ok: false, message: '请填写 Fine-Grained Personal Access Token 才能启用同步与保存。' });
      return;
    }
    setSaving(true);
    try {
      saveGitHubConfig(cfg);
      await onSaved();
      onClose();
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '保存并同步失败。',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    clearGitHubConfig();
    setToken('');
    setTestResult({ ok: true, message: '已清除本机保存的 GitHub Token 与同步配置。' });
    await onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                云端同步设置 (GitHub Contents API)
              </h3>
              <p className="text-[11px] text-slate-500">
                外出使用手机/iPad/学校电脑时，直接读写私有 GitHub 仓库的 data/ 目录
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto text-xs">
          {/* Active Mode Summary */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {currentMode === 'local' ? (
                <HardDrive className="w-4 h-4 text-emerald-600" />
              ) : (
                <Cloud className="w-4 h-4 text-indigo-600" />
              )}
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  当前存储模式：
                  {currentMode === 'local'
                    ? '本地硬盘直写 (/api/*)'
                    : currentMode === 'github'
                    ? 'GitHub 云端实时读写'
                    : '静态只读快照 (snapshot.json)'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {localAvailable
                    ? '检测到本地 Vite 开发服务运行中（默认优先本地直写）。'
                    : '当前为静态网页托管环境（连接 GitHub 后即可在线编辑并自动 Commit）。'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                GitHub 仓库 (owner/repo) *
              </label>
              <input
                required
                value={repoFull}
                onChange={(e) => setRepoFull(e.target.value)}
                placeholder="例如：yourname/cscr-research-hub"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
                分支 (Branch)
              </label>
              <input
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">
              数据目录前缀（可选）
            </label>
            <input
              value={basePath}
              onChange={(e) => setBasePath(e.target.value)}
              placeholder="若仓库根目录就是 Research Hub 请留空；否则填 Research Hub"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                GitHub Fine-Grained Token *
              </label>
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                如何安全创建 Token？
              </button>
            </div>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="github_pat_..."
                className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Token 仅保存在你当前浏览器的本地存储中，只直接发往 api.github.com，不会上传任何第三方服务器。
            </p>
          </div>

          {showGuide && (
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-1.5 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
              <div className="font-bold text-indigo-800 dark:text-indigo-200">
                1 分钟创建最小权限 Token（仅限本笔记仓库）：
              </div>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  打开 GitHub → <span className="font-mono">Settings → Developer settings → Personal access tokens → Fine-grained tokens</span> → 点击 <strong>Generate new token</strong>。
                </li>
                <li>
                  <strong>Repository access</strong> 选择 <strong>Only select repositories</strong>，仅勾选你的论文笔记仓库。
                </li>
                <li>
                  <strong>Permissions → Repository permissions → Contents</strong> 设为 <strong>Read and write</strong>（其余全部保持 No access）。
                </li>
                <li>点击生成并粘贴到上方输入框即可！</li>
              </ol>
            </div>
          )}

          {/* Security & Local Override Options */}
          <div className="space-y-2 pt-1">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sessionOnly}
                onChange={(e) => setSessionOnly(e.target.checked)}
                className="mt-0.5 rounded accent-indigo-600"
              />
              <span className="text-slate-600 dark:text-slate-300">
                <strong>仅本次标签页有效（sessionStorage）</strong>：关闭浏览器标签即自动销毁 Token，强烈建议在学校图书馆或公用电脑上勾选。
              </span>
            </label>

            {localAvailable && (
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferGitHubWhenLocal}
                  onChange={(e) => setPreferGitHubWhenLocal(e.target.checked)}
                  className="mt-0.5 rounded accent-indigo-600"
                />
                <span className="text-slate-600 dark:text-slate-300">
                  在本地 <span className="font-mono">npm run dev</span> 环境下也优先走 GitHub 云端读写（默认不勾选：家里直接写本地硬盘并用 Git 手动同步）。
                </span>
              </label>
            )}
          </div>

          {/* Test Result */}
          {testResult && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2 ${
                testResult.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清除本机 Token
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTest()}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
              >
                {testing ? '测试中...' : '测试连接'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                {saving ? '同步中...' : '保存并加载数据'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
