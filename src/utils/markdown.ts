import katex from 'katex';
import { marked } from 'marked';

marked.setOptions({
  gfm: true,
  breaks: false,
});

export function renderLatex(latex: string, displayMode = false): string {
  try {
    return katex.renderToString(latex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'LaTeX Error';
    return `<span class="text-rose-600 font-mono text-xs">[KaTeX Error: ${escapeHtml(msg)}]</span>`;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Renders Markdown containing $$...$$ display math and $...$ inline math
 * while preserving fenced code blocks and inline code spans intact.
 */
export function renderMarkdownWithMath(markdown: string): string {
  const placeholders: string[] = [];
  const store = (html: string) => {
    const idx = placeholders.length;
    placeholders.push(html);
    return `@@MATH_TOKEN_${idx}@@`;
  };

  // 1. Temporarily mask fenced code blocks and inline code
  let working = markdown.replace(/```[\s\S]*?```/g, (m) => store(m));
  working = working.replace(/`[^`\n]+`/g, (m) => store(m));

  // 2. Display math: $$...$$
  working = working.replace(/\$\$([\s\S]+?)\$\$/g, (_match, expr: string) => {
    const rendered = renderLatex(expr, true);
    return store(`<div class="katex-block-wrapper overflow-x-auto my-4 py-1">${rendered}</div>`);
  });

  // 3. Inline math: $...$ (avoid matching escaped \$ or currency like $100 followed by space)
  working = working.replace(/(?<!\\)\$(?!\s)([^\n$]+?)(?<!\s)(?<!\\)\$/g, (_match, expr: string) => {
    const rendered = renderLatex(expr, false);
    return store(rendered);
  });

  // Restore masked code blocks before marked parses markdown
  working = working.replace(/@@MATH_TOKEN_(\d+)@@/g, (full, idxStr: string) => {
    const val = placeholders[Number(idxStr)];
    if (val.startsWith('`')) return val;
    return full;
  });

  // 4. Parse Markdown to HTML
  let html = marked.parse(working, { async: false }) as string;

  // 5. Restore math HTML placeholders
  html = html.replace(/@@MATH_TOKEN_(\d+)@@/g, (_full, idxStr: string) => {
    return placeholders[Number(idxStr)] ?? '';
  });

  // 6. Highlight [推导/待人工核验] tags with clear academic verification badge
  html = html.replace(
    /\[推导\/待人工核验\]/g,
    '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700 align-middle">⚠ 推导/待人工核验</span>'
  );

  return html;
}
