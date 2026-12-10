#!/usr/bin/env node
// 元件開發用的展示頁：把 site/components/<name>/demo.md 用正式的 Markdown 管線渲染成
// .tmp/demo/<name>/index.html（demo/ 子資料夾的檔案一起複製，src="./runs/x.json" 這類相對路徑可用）。
//   node site/dev/demo.mjs [name...]   然後   node site/cli/serve.mjs .tmp/demo --port 3242
import path from 'node:path';
import { readdir, readFile, writeFile, mkdir, cp, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createMarkdown } from '../lib/markdown.mjs';
import { loadRegistry, COMPONENTS_DIR } from '../lib/registry.mjs';
import { bundle } from '../lib/bundle.mjs';
import { makeDataLoader } from '../lib/data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, '.tmp/demo');
const only = process.argv.slice(2);

await mkdir(path.join(OUT, '_ac'), { recursive: true });
const { hash } = await bundle({ outdir: path.join(OUT, '_ac'), minify: false });
const registry = await loadRegistry();
const { render } = await createMarkdown({ registry, preview: true });
const names = (await readdir(COMPONENTS_DIR, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== 'lib').map((d) => d.name);
const links = [];
for (const name of names) {
  if (only.length && !only.includes(name)) continue;
  const mdFile = path.join(COMPONENTS_DIR, name, 'demo.md');
  try { await access(mdFile); } catch { continue; }
  const src = await readFile(mdFile, 'utf8');
  const assetDir = path.join(COMPONENTS_DIR, name, 'demo');
  const outDir = path.join(OUT, name);
  await mkdir(outDir, { recursive: true });
  try { await cp(assetDir, outDir, { recursive: true }); } catch { /* 沒有 demo/ */ }
  const problems = [];
  const r = render(src, { file: `site/components/${name}/demo.md`, loadData: makeDataLoader({ baseDir: assetDir, problems, file: mdFile }) });
  for (const p of [...r.problems, ...problems]) console.warn(`[${name}] ${p.level} line ${p.line ?? '?'}: ${p.message}`);
  const html = `<!doctype html><html lang="zh-Hant" data-ac-preview><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} demo</title>
<script>document.documentElement.setAttribute('data-theme', localStorage.getItem('ac:theme')?.replace(/"/g,'') === 'dark' || (!localStorage.getItem('ac:theme') && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light')</script>
<link rel="stylesheet" href="../_ac/ac.css?v=${hash}"></head>
<body class="ac-demo"><main class="ac-prose" style="max-width:46rem;margin:2rem auto;padding:0 1rem">
<p><button type="button" class="ac-btn ac-btn--sm" onclick="const d=document.documentElement;const t=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=t;localStorage.setItem('ac:theme',JSON.stringify(t));document.dispatchEvent(new CustomEvent('ac:themechange',{detail:{theme:t}}))">切換深淺色</button> <a href="../">全部元件</a></p>
${r.html}
</main><script src="../_ac/ac.js?v=${hash}" defer></script></body></html>`;
  await writeFile(path.join(outDir, 'index.html'), html);
  links.push(name);
  console.log(`demo: .tmp/demo/${name}/index.html`);
}
if (!only.length) {
  await writeFile(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>元件展示</title><link rel="stylesheet" href="_ac/ac.css"><main style="max-width:40rem;margin:2rem auto"><h1>元件展示</h1><ul>${links.map((n) => `<li><a href="${n}/">${n}</a></li>`).join('')}</ul></main>`);
}
