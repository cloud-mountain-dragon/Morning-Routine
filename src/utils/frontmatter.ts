import type { NoteDocument } from '../types';

function unquote(v: string): string {
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1).replace(/\\"/g, '"');
  }
  return v;
}

function quoteYaml(v: string): string {
  return `"${String(v ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function slugifyNoteId(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `note-${Date.now()}`;
}

export function parseNoteFrontmatter(raw: string, filename: string): NoteDocument {
  const fallbackId = filename.replace(/\.md$/i, '');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const doc: NoteDocument = {
    id: fallbackId,
    title: fallbackId,
    ap: 'AP1',
    category: '文献精读',
    source: '',
    updatedAt: new Date().toISOString().slice(0, 10),
    tags: [],
    order: 99,
    content: raw,
    filename,
  };

  if (match) {
    const yamlBlock = match[1];
    doc.content = match[2];
    for (const line of yamlBlock.split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      if (key === 'id' && val) doc.id = unquote(val);
      else if (key === 'title') doc.title = unquote(val);
      else if (key === 'ap') doc.ap = unquote(val);
      else if (key === 'category') doc.category = unquote(val);
      else if (key === 'source') doc.source = unquote(val);
      else if (key === 'updatedAt') doc.updatedAt = unquote(val);
      else if (key === 'order') {
        const parsed = Number(val);
        if (!Number.isNaN(parsed)) doc.order = parsed;
      } else if (key === 'tags') {
        const inner = val.replace(/^\[/, '').replace(/\]$/, '').trim();
        doc.tags = inner
          ? inner
              .split(',')
              .map((t) => unquote(t.trim()))
              .filter(Boolean)
          : [];
      }
    }
  }

  return doc;
}

export function serializeNoteFrontmatter(doc: NoteDocument): string {
  const tags = Array.isArray(doc.tags) ? doc.tags : [];
  const header = [
    '---',
    `id: ${quoteYaml(doc.id)}`,
    `title: ${quoteYaml(doc.title || doc.id)}`,
    `ap: ${quoteYaml(doc.ap || 'AP1')}`,
    `category: ${quoteYaml(doc.category || '文献精读')}`,
    `source: ${quoteYaml(doc.source || '')}`,
    `updatedAt: ${quoteYaml(doc.updatedAt || new Date().toISOString().slice(0, 10))}`,
    `order: ${typeof doc.order === 'number' ? doc.order : 99}`,
    `tags: [${tags.map((t) => quoteYaml(t)).join(', ')}]`,
    '---',
    '',
  ].join('\n');
  return `${header}${doc.content ?? ''}`;
}
