import type { FormulaCard, GlossaryEntry, NoteDocument } from '../types';
import {
  githubBackend,
  loadGitHubConfig,
  type GitHubSyncConfig,
  type StorageMode,
} from './githubSync';

export class ReadOnlyModeError extends Error {
  constructor() {
    super('当前处于静态只读快照模式，请在“云端同步设置”中连接 GitHub 仓库后即可在线编辑并保存。');
    this.name = 'ReadOnlyModeError';
  }
}

interface SnapshotBundle {
  generatedAt?: string;
  exportedAt?: string;
  project: string;
  notes: NoteDocument[];
  glossary: GlossaryEntry[];
  formulas: FormulaCard[];
}

let cachedLocalAvailable: boolean | null = null;
let cachedSnapshot: SnapshotBundle | null = null;

async function handleLocalResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function isLocalApiAvailable(forceRecheck = false): Promise<boolean> {
  if (!forceRecheck && cachedLocalAvailable !== null) {
    return cachedLocalAvailable;
  }
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    const ok = res.ok && res.headers.get('X-CSCR-Local-API') === '1';
    cachedLocalAvailable = ok;
    return ok;
  } catch {
    cachedLocalAvailable = false;
    return false;
  }
}

export async function resolveStorageMode(forceRecheck = false): Promise<{
  mode: StorageMode;
  localAvailable: boolean;
  githubConfig: GitHubSyncConfig | null;
}> {
  const localAvailable = await isLocalApiAvailable(forceRecheck);
  const gh = loadGitHubConfig();
  const hasUsableGitHub = Boolean(gh && gh.owner && gh.repo && gh.token);

  if (localAvailable) {
    if (hasUsableGitHub && gh?.preferGitHubWhenLocal) {
      return { mode: 'github', localAvailable, githubConfig: gh };
    }
    return { mode: 'local', localAvailable, githubConfig: gh };
  }

  if (hasUsableGitHub) {
    return { mode: 'github', localAvailable: false, githubConfig: gh };
  }

  return { mode: 'static', localAvailable: false, githubConfig: gh };
}

async function fetchStaticSnapshot(): Promise<SnapshotBundle> {
  if (cachedSnapshot) return cachedSnapshot;
  const res = await fetch(`./snapshot.json?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('无法加载静态快照文件 snapshot.json');
  }
  cachedSnapshot = (await res.json()) as SnapshotBundle;
  return cachedSnapshot;
}

export const api = {
  async loadAll(forceRecheck = false): Promise<{
    mode: StorageMode;
    localAvailable: boolean;
    githubConfig: GitHubSyncConfig | null;
    notes: NoteDocument[];
    glossary: GlossaryEntry[];
    formulas: FormulaCard[];
  }> {
    cachedSnapshot = null;
    const { mode, localAvailable, githubConfig } = await resolveStorageMode(forceRecheck);

    if (mode === 'local') {
      const [notes, glossary, formulas] = await Promise.all([
        handleLocalResponse<NoteDocument[]>(await fetch('/api/notes')),
        handleLocalResponse<GlossaryEntry[]>(await fetch('/api/glossary')),
        handleLocalResponse<FormulaCard[]>(await fetch('/api/formulas')),
      ]);
      return { mode, localAvailable, githubConfig, notes, glossary, formulas };
    }

    if (mode === 'github' && githubConfig) {
      const [notes, glossary, formulas] = await Promise.all([
        githubBackend.getNotes(githubConfig),
        githubBackend.getGlossary(githubConfig),
        githubBackend.getFormulas(githubConfig),
      ]);
      return { mode, localAvailable, githubConfig, notes, glossary, formulas };
    }

    const snap = await fetchStaticSnapshot();
    return {
      mode: 'static',
      localAvailable,
      githubConfig,
      notes: snap.notes || [],
      glossary: snap.glossary || [],
      formulas: snap.formulas || [],
    };
  },

  async createNote(note: Partial<NoteDocument>): Promise<NoteDocument> {
    const { mode, githubConfig } = await resolveStorageMode();
    if (mode === 'local') {
      return handleLocalResponse<NoteDocument>(
        await fetch('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(note),
        })
      );
    }
    if (mode === 'github' && githubConfig) {
      return githubBackend.createNote(githubConfig, note);
    }
    throw new ReadOnlyModeError();
  },

  async saveNote(note: NoteDocument): Promise<NoteDocument> {
    const { mode, githubConfig } = await resolveStorageMode();
    if (mode === 'local') {
      return handleLocalResponse<NoteDocument>(
        await fetch(`/api/notes/${encodeURIComponent(note.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(note),
        })
      );
    }
    if (mode === 'github' && githubConfig) {
      return githubBackend.saveNote(githubConfig, note);
    }
    throw new ReadOnlyModeError();
  },

  async deleteNote(id: string): Promise<void> {
    const { mode, githubConfig } = await resolveStorageMode();
    if (mode === 'local') {
      await handleLocalResponse(
        await fetch(`/api/notes/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        })
      );
      return;
    }
    if (mode === 'github' && githubConfig) {
      await githubBackend.deleteNote(githubConfig, id);
      return;
    }
    throw new ReadOnlyModeError();
  },

  async saveGlossary(entries: GlossaryEntry[]): Promise<GlossaryEntry[]> {
    const { mode, githubConfig } = await resolveStorageMode();
    if (mode === 'local') {
      return handleLocalResponse<GlossaryEntry[]>(
        await fetch('/api/glossary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entries),
        })
      );
    }
    if (mode === 'github' && githubConfig) {
      return githubBackend.saveGlossary(githubConfig, entries);
    }
    throw new ReadOnlyModeError();
  },

  async saveFormulas(cards: FormulaCard[]): Promise<FormulaCard[]> {
    const { mode, githubConfig } = await resolveStorageMode();
    if (mode === 'local') {
      return handleLocalResponse<FormulaCard[]>(
        await fetch('/api/formulas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cards),
        })
      );
    }
    if (mode === 'github' && githubConfig) {
      return githubBackend.saveFormulas(githubConfig, cards);
    }
    throw new ReadOnlyModeError();
  },

  async exportAll(): Promise<{
    exportedAt: string;
    project: string;
    notes: NoteDocument[];
    glossary: GlossaryEntry[];
    formulas: FormulaCard[];
  }> {
    const { mode } = await resolveStorageMode();
    if (mode === 'local') {
      return handleLocalResponse(await fetch('/api/export'));
    }
    const all = await this.loadAll();
    return {
      exportedAt: new Date().toISOString(),
      project: 'Masterarbeit: Continuously-Scalable-Conversion-Ratio-SC-Wandler als Audio-Verstärker',
      notes: all.notes,
      glossary: all.glossary,
      formulas: all.formulas,
    };
  },
};
