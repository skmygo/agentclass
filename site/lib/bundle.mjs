// 前端 bundle：全站樣式＋站台腳本＋所有 ac-* 元件 → 一支 ac.js、一支 ac.css（esbuild，沒有外部相依）
import * as esbuild from 'esbuild';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { elementEntries } from './registry.mjs';

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = ['es2020', 'chrome100', 'safari15', 'firefox100'];

export async function bundle({ outdir, minify = true } = {}) {
  const elements = await elementEntries();
  const lines = [
    `import ${JSON.stringify(path.join(SITE_DIR, 'styles/index.css'))};`,
    `import ${JSON.stringify(path.join(SITE_DIR, 'client/index.js'))};`,
    ...elements.map((f) => `import ${JSON.stringify(f)};`),
  ];
  const result = await esbuild.build({
    stdin: { contents: lines.join('\n'), resolveDir: SITE_DIR, sourcefile: 'ac-entry.js', loader: 'js' },
    bundle: true,
    outdir,
    entryNames: 'ac',
    format: 'iife',
    target: TARGET,
    minify,
    sourcemap: false,
    legalComments: 'none',
    charset: 'utf8',
    logLevel: 'silent',
    loader: { '.svg': 'text' },
    write: true,
  });
  if (result.errors.length) throw new Error(result.errors.map((e) => e.text).join('\n'));
  const js = await readFile(path.join(outdir, 'ac.js'));
  const css = await readFile(path.join(outdir, 'ac.css'));
  const hash = createHash('sha256').update(js).update(css).digest('hex').slice(0, 10);
  return { js: 'ac.js', css: 'ac.css', hash };
}

/** 把一支站台腳本（含它 import 的模組）打包成可以直接放進 <script> 的文字：給要在畫面畫出來之前執行的用 */
export async function inlineScript(file) {
  const { outputFiles } = await esbuild.build({
    entryPoints: [path.join(SITE_DIR, 'client', file)],
    bundle: true, write: false, format: 'iife', target: TARGET, minify: true, legalComments: 'none', charset: 'utf8', logLevel: 'silent',
  });
  return outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script');
}
