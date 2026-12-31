import type { FormulaCard, GlossaryEntry, NoteDocument } from '../types';
import { parseNoteFrontmatter, serializeNoteFrontmatter, slugifyNoteId } from './frontmatter';

export type StorageMode = 'local' | 'github' | 'static';

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  basePath: string; // '' if repo root is Research Hub, or 'Research Hub'
  token: string;
  sessionOnly: boolean;
  preferGitHubWhenLocal: boolean;
}

const META_STORAGE_KEY = 'cscr_hub_github_meta_v1';
const TOKEN_STORAGE_KEY = 'cscr_hub_github_token_v1';

export function loadGitHubConfig(): GitHubSyncConfig | null {
  try {
    const rawMeta = localStorage.getItem(META_STORAGE_KEY);
    if (!rawMeta) return null;
    const meta = JSON.parse(rawMeta) as Partial<GitHubSyncConfig>;
    const token =
      sessionStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    if (!meta.owner || !meta.repo) return null;
    return {
      owner: meta.owner,
      repo: meta.repo,
      branch: meta.branch || 'main',
      basePath: (meta.basePath || '').replace(/^\/+|\/+$/g, ''),
      token,
      sessionOnly: Boolean(meta.sessionOnly),
      preferGitHubWhenLocal: Boolean(meta.preferGitHubWhenLocal),
    };
  } catch {
    return null;
  }
}

export function saveGitHubConfig(cfg: GitHubSyncConfig): void {
  const cleanMeta = {
    owner: cfg.owner.trim(),
    repo: cfg.repo.trim(),
    branch: cfg.branch.trim() || 'main',
    basePath: cfg.basePath.trim().replace(/^\/+|\/+$/g, ''),
    sessionOnly: cfg.sessionOnly,
    preferGitHubWhenLocal: cfg.preferGitHubWhenLocal,
  };
  localStorage.setItem(META_STORAGE_KEY, JSON.stringify(cleanMeta));
  if (cfg.sessionOnly) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    if (cfg.token.trim()) sessionStorage.setItem(TOKEN_STORAGE_KEY, cfg.token.trim());
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    if (cfg.token.trim()) localStorage.setItem(TOKEN_STORAGE_KEY, cfg.token.trim());
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function clearGitHubConfig(): void {
  localStorage.removeItem(META_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

// UTF-8 safe Base64 helpers
function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function joinRepoPath(basePath: string, relativePath: string): string {
  const cleanBase = basePath.replace(/^\/+|\/+$/g, '');
  const cleanRel = relativePath.replace(/^\/+/, '');
  return cleanBase ? `${cleanBase}/${cleanRel}` : cleanRel;
}

function encodeRepoPath(repoPath: string): string {
  return repoPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function buildHeaders(token: string, raw = false): HeadersInit {
  const headers: Record<string, string> = {
    Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

interface GitHubContentItem {
  name: string;
  path: string;
  sha: string;
  type: 'file' | 'dir';
  content?: string;
  encoding?: string;
}

async function ghGetFile(
  cfg: GitHubSyncConfig,
  relativePath: string
): Promise<{ text: string; sha: string } | null> {
  const fullPath = joinRepoPath(cfg.basePath, relativePath);
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(
    cfg.repo
  )}/contents/${encodeRepoPath(fullPath)}?ref=${encodeURIComponent(cfg.branch)}&_t=${Date.now()}`;

  const res = await fetch(url, {
    headers: buildHeaders(cfg.token),
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 读取失败 (${res.status}): ${errText.slice(0, 200)}`);
  }
  const json = (await res.json()) as GitHubContentItem;
  if (!json.content) {
    // Large file fallback: request raw text
    const rawRes = await fetch(url, {
      headers: buildHeaders(cfg.token, true),
      cache: 'no-store',
    });
    if (!rawRes.ok) throw new Error(`GitHub 原始内容读取失败 (${rawRes.status})`);
    return { text: await rawRes.text(), sha: json.sha };
  }
  return { text: base64ToUtf8(json.content), sha: json.sha };
}

async function ghPutFile(
  cfg: GitHubSyncConfig,
  relativePath: string,
  contentText: string,
  commitMessage: string
): Promise<void> {
  if (!cfg.token.trim()) {
    throw new Error('未填写 GitHub Token，无法向仓库写入更改。');
  }
  const fullPath = joinRepoPath(cfg.basePath, relativePath);
  const existing = await ghGetFile(cfg, relativePath);

  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(
    cfg.repo
  )}/contents/${encodeRepoPath(fullPath)}`;

  const body: Record<string, string> = {
    message: commitMessage,
    content: utf8ToBase64(contentText),
    branch: cfg.branch,
  };
  if (existing?.sha) {
    body.sha = existing.sha;
  }

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...buildHeaders(cfg.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 保存失败 (${res.status}): ${errText.slice(0, 220)}`);
  }
}

async function ghDeleteFile(
  cfg: GitHubSyncConfig,
  relativePath: string,
  commitMessage: string
): Promise<void> {
  if (!cfg.token.trim()) {
    throw new Error('未填写 GitHub Token，无法删除仓库文件。');
  }
  const existing = await ghGetFile(cfg, relativePath);
  if (!existing) return;

  const fullPath = joinRepoPath(cfg.basePath, relativePath);
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(
    cfg.repo
  )}/contents/${encodeRepoPath(fullPath)}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      ...buildHeaders(cfg.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: commitMessage,
      sha: existing.sha,
      branch: cfg.branch,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 删除失败 (${res.status}): ${errText.slice(0, 200)}`);
  }
}

export async function testGitHubConnection(
  cfg: GitHubSyncConfig
): Promise<{ ok: boolean; message: string; writable: boolean }> {
  if (!cfg.owner.trim() || !cfg.repo.trim()) {
    return { ok: false, message: '请填写仓库所有者与仓库名（owner/repo）。', writable: false };
  }
  const repoUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(
    cfg.repo
  )}`;
  const repoRes = await fetch(repoUrl, {
    headers: buildHeaders(cfg.token),
    cache: 'no-store',
  });
  if (!repoRes.ok) {
    return {
      ok: false,
      message:
        repoRes.status === 401
          ? 'Token 无效或已过期 (401)。'
          : repoRes.status === 404
          ? '找不到该仓库，或私有仓库尚未授权此 Token (404)。'
          : `连接失败 (HTTP ${repoRes.status})。`,
      writable: false,
    };
  }
  const repoJson = (await repoRes.json()) as {
    full_name: string;
    private: boolean;
    permissions?: { push?: boolean };
  };
  const glossaryCheck = await ghGetFile(cfg, 'data/glossary.json');
  const writable = Boolean(cfg.token.trim() && repoJson.permissions?.push !== false);
  if (!glossaryCheck) {
    return {
      ok: true,
      writable,
      message: `已连上 ${repoJson.full_name}（${
        repoJson.private ? '私有' : '公开'
      }），但未在 "${joinRepoPath(cfg.basePath, 'data/glossary.json')}" 找到数据文件，请检查“子目录前缀”是否设置正确。`,
    };
  }
  return {
    ok: true,
    writable,
    message: `连接成功！已定位 ${repoJson.full_name}（${
      repoJson.private ? '私有仓库' : '公开仓库'
    }，分支 ${cfg.branch}），${writable ? '具备读写 Commit 权限' : '当前为只读权限'}。`,
  };
}

export const githubBackend = {
  async getNotes(cfg: GitHubSyncConfig): Promise<NoteDocument[]> {
    const dirPath = joinRepoPath(cfg.basePath, 'data/notes');
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(
      cfg.repo
    )}/contents/${encodeRepoPath(dirPath)}?ref=${encodeURIComponent(cfg.branch)}&_t=${Date.now()}`;

    const res = await fetch(url, {
      headers: buildHeaders(cfg.token),
      cache: 'no-store',
    });
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new Error(`读取 GitHub notes 目录失败 (${res.status})`);
    }
    const items = (await res.json()) as GitHubContentItem[];
    const mdItems = items.filter((item) => item.type === 'file' && item.name.endsWith('.md'));

    const docs = await Promise.all(
      mdItems.map(async (item) => {
        const file = await ghGetFile(cfg, `data/notes/${item.name}`);
        return parseNoteFrontmatter(file?.text ?? '', item.name);
      })
    );
    docs.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    return docs;
  },

  async createNote(cfg: GitHubSyncConfig, partial: Partial<NoteDocument>): Promise<NoteDocument> {
    const id = partial.id ? slugifyNoteId(partial.id) : slugifyNoteId(partial.title || `note-${Date.now()}`);
    const doc: NoteDocument = {
      id,
      title: partial.title || '未命名文献笔记',
      ap: partial.ap || 'AP1',
      category: partial.category || '文献精读',
      source: partial.source || '',
      updatedAt: new Date().toISOString().slice(0, 10),
      tags: Array.isArray(partial.tags) ? partial.tags : [],
      order: typeof partial.order === 'number' ? partial.order : 50,
      content: partial.content ?? '',
      filename: `${id}.md`,
    };
    await ghPutFile(cfg, `data/notes/${id}.md`, serializeNoteFrontmatter(doc), `notes: create ${id}.md`);
    return doc;
  },

  async saveNote(cfg: GitHubSyncConfig, note: NoteDocument): Promise<NoteDocument> {
    const updated: NoteDocument = {
      ...note,
      updatedAt: new Date().toISOString().slice(0, 10),
      filename: `${note.id}.md`,
    };
    await ghPutFile(
      cfg,
      `data/notes/${updated.id}.md`,
      serializeNoteFrontmatter(updated),
      `notes: update ${updated.id}.md`
    );
    return updated;
  },

  async deleteNote(cfg: GitHubSyncConfig, id: string): Promise<void> {
    await ghDeleteFile(cfg, `data/notes/${id}.md`, `notes: delete ${id}.md`);
  },

  async getGlossary(cfg: GitHubSyncConfig): Promise<GlossaryEntry[]> {
    const file = await ghGetFile(cfg, 'data/glossary.json');
    return file ? (JSON.parse(file.text) as GlossaryEntry[]) : [];
  },

  async saveGlossary(cfg: GitHubSyncConfig, entries: GlossaryEntry[]): Promise<GlossaryEntry[]> {
    await ghPutFile(
      cfg,
      'data/glossary.json',
      `${JSON.stringify(entries, null, 2)}\n`,
      `glossary: update (${entries.length} terms)`
    );
    return entries;
  },

  async getFormulas(cfg: GitHubSyncConfig): Promise<FormulaCard[]> {
    const file = await ghGetFile(cfg, 'data/formulas.json');
    return file ? (JSON.parse(file.text) as FormulaCard[]) : [];
  },

  async saveFormulas(cfg: GitHubSyncConfig, cards: FormulaCard[]): Promise<FormulaCard[]> {
    await ghPutFile(
      cfg,
      'data/formulas.json',
      `${JSON.stringify(cards, null, 2)}\n`,
      `formulas: update (${cards.length} cards)`
    );
    return cards;
  },
};
