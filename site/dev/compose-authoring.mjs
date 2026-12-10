#!/usr/bin/env node
// 組合 docs/AUTHORING.md：docs/authoring/00-*.md ＋ 元件參考（registry 摘要表＋各元件 AUTHORING.md）＋ docs/authoring/其他。
//   npm run docs            寫入 docs/AUTHORING.md
//   npm run docs -- --check 只比對，不一致時結束碼 1（測試用）
import path from 'node:path';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadRegistry, COMPONENTS_DIR } from '../lib/registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// 元件章節的順序（沒列到的接在後面，依字母）
const ORDER = ['callout', 'code', 'run', 'terminal', 'playground', 'quiz', 'steps', 'tabs', 'reveal', 'compare',
  'checklist', 'filetree', 'diagram', 'flow', 'chart', 'timeline', 'glossary', 'regex', 'calc', 'widget'];

export async function compose() {
  const dir = path.join(ROOT, 'docs/authoring');
  const parts = (await readdir(dir)).filter((f) => f.endsWith('.md')).sort();
  const head = parts.filter((f) => f.startsWith('0'));
  const tail = parts.filter((f) => !f.startsWith('0'));
  const registry = await loadRegistry();
  const dirs = (await readdir(COMPONENTS_DIR, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== 'lib').map((d) => d.name);
  dirs.sort((a, b) => (ORDER.indexOf(a) < 0 ? 99 : ORDER.indexOf(a)) - (ORDER.indexOf(b) < 0 ? 99 : ORDER.indexOf(b)) || a.localeCompare(b));
  const model = { markdown: 'Markdown', json: 'JSON', raw: '原樣' };
  const rows = [...registry.values()]
    .sort((a, b) => (ORDER.indexOf(a.dir) - ORDER.indexOf(b.dir)) || a.name.localeCompare(b.name))
    .map((m) => `| \`<${m.name}>\` | ${m.inline ? '行內' : model[m.content] || m.content}${m.parent ? `（放在 \`<${[].concat(m.parent).join('>`／`<')}>\` 裡）` : ''} | ${m.attrs.length ? m.attrs.map((a) => `\`${a}\``).join(' ') : '—'} |`);
  let out = '';
  for (const f of head) out += (await readFile(path.join(dir, f), 'utf8')).trimEnd() + '\n\n';
  out += '## 4. 元件參考\n\n';
  out += '所有元件與允許的屬性（`id`、`class`、`data-*`、`aria-*` 等通用屬性另外都可以用）。這張表由程式從元件定義產生，與 check 的規則一致。\n\n';
  out += '| 元件 | 內容 | 屬性 |\n|---|---|---|\n' + rows.join('\n') + '\n\n';
  for (const d of dirs) {
    const f = path.join(COMPONENTS_DIR, d, 'AUTHORING.md');
    if (!existsSync(f)) continue;
    let s = (await readFile(f, 'utf8')).trim();
    // 片段的標題一律降成 ###（第 4 節底下）
    const minLevel = Math.min(...(s.match(/^#+(?= )/gm) || ['###']).map((x) => x.length));
    const shift = 3 - minLevel;
    s = s.replace(/^(#+)(?= )/gm, (m) => '#'.repeat(Math.min(6, Math.max(1, m.length + shift))));
    out += s + '\n\n';
  }
  for (const f of tail) out += (await readFile(path.join(dir, f), 'utf8')).trimEnd() + '\n\n';
  return out.trimEnd() + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const text = await compose();
  const target = path.join(ROOT, 'docs/AUTHORING.md');
  if (process.argv.includes('--check')) {
    const cur = existsSync(target) ? await readFile(target, 'utf8') : '';
    if (cur !== text) { console.error('docs/AUTHORING.md 不是最新的：請執行 npm run docs'); process.exit(1); }
    console.log('docs/AUTHORING.md 是最新的');
  } else {
    await writeFile(target, text);
    console.log(`寫入 docs/AUTHORING.md（${text.length} 字元）`);
  }
}
