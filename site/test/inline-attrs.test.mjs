// 元件屬性（title、label、prompt…）與測驗文字裡的行內 Markdown：建置期與元件共用的純函式
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMarkdown } from '../lib/markdown.mjs';
import { loadRegistry } from '../lib/registry.mjs';
import { inlineMd, inlineText } from '../components/lib/inline-md.js';
import { transcriptHtml } from '../components/run/shared.js';
import { timelineHtml } from '../components/timeline/shared.js';
import { clozeSegments } from '../components/quiz/shared.js';
import quizMeta from '../components/quiz/meta.mjs';

const run = { title: '紀錄', env: {}, steps: [{ cmd: 'git rebase main', out: 'ok\n', exit: 0, duration_ms: 5 }] };

test('inlineText：行內 Markdown 轉純文字（給 aria-label、<option>）', () => {
  assert.equal(inlineText('用 `git rebase` 搬 **commit**'), '用 git rebase 搬 commit');
  assert.equal(inlineText('看 [文件](https://x.test) 與 *重點*'), '看 文件 與 重點');
  assert.equal(inlineText('`a*b*c` 不動'), 'a*b*c 不動', '程式碼裡的記號照原樣');
  assert.equal(inlineText('沒有記號'), '沒有記號');
});

test('實跑紀錄（ac-run／ac-terminal）的 title：反引號渲染成 <code>', () => {
  const html = transcriptHtml(run, { title: '用 `git rebase` 搬過去' });
  assert.match(html, /<span class="ac-run__title">用 <code>git rebase<\/code> 搬過去<\/span>/);
  assert.doesNotMatch(html, /`/);
});

test('時間軸的 title：反引號渲染成 <code>，aria-label 是純文字', () => {
  const html = timelineHtml({ items: [{ time: '2005', title: '第一版' }] }, { title: '`git` 的歷史' });
  assert.match(html, /<p class="ac-tl__title"><code>git<\/code> 的歷史<\/p>/);
  assert.match(html, /aria-label="git 的歷史"/);
});

test('元件屬性的標題／說明在建置期支援行內 Markdown（callout、compare、reveal、steps、tabs、checklist）', async () => {
  const registry = await loadRegistry();
  const { render } = await createMarkdown({ registry });
  const src = [
    '<ac-callout type="tip" title="用 `git rebase` 前先想想">', '', '內容', '', '</ac-callout>', '',
    '<ac-compare>', '<ac-pane label="`merge`：**保留**分岔" tone="bad">', '', 'A', '', '</ac-pane>',
    '<ac-pane label="`rebase`" tone="good">', '', 'B', '', '</ac-pane>', '</ac-compare>', '',
    '<ac-reveal prompt="`git pull --rebase` 做了什麼？">', '', '答案', '', '</ac-reveal>', '',
    '<ac-steps title="`git rebase main`">', '', '```text', 'a', 'b', '```', '',
    '<ac-step title="列出 `pick`" lines="1">', '', '說明', '', '</ac-step>', '</ac-steps>', '',
    '<ac-tabs>', '<ac-tab label="`npm`">', '', 'x', '', '</ac-tab>', '<ac-tab label="pnpm">', '', 'y', '', '</ac-tab>', '</ac-tabs>', '',
    '<ac-checklist title="做一次 `git reflog`">', '', '- [ ] 一', '', '</ac-checklist>',
  ].join('\n');
  const { html } = render(src);
  for (const code of ['git rebase', 'merge', 'rebase', 'git pull --rebase', 'git rebase main', 'pick', 'npm', 'git reflog']) {
    assert.ok(html.includes(`<code>${code}</code>`), `缺少 <code>${code}</code>`);
  }
  assert.match(html, /<strong>保留<\/strong>/);
  // 屬性值本身保留原文（元件 JS 讀得到）；屬性以外的地方不能有反引號
  const outsideTags = html.replace(/<[^>]*>/g, '');
  assert.doesNotMatch(outsideTags, /`/);
});

test('填空題：空格在程式碼裡時不會多出空的 ``', () => {
  assert.deepEqual(clozeSegments('設定：`git config merge.conflictStyle ___`'), [
    { text: '設定：`git config merge.conflictStyle` ', code: true },
    { text: '', code: false },
  ]);
  assert.deepEqual(clozeSegments('`___`'), [{ text: '', code: true }, { text: '', code: false }]);
  assert.deepEqual(clozeSegments('`ip ___ get 1.2.3.4`。'), [
    { text: '`ip` ', code: true },
    { text: ' `get 1.2.3.4`。', code: false },
  ]);
  assert.deepEqual(clozeSegments('`a ___ b ___ c` 和 ___'), [
    { text: '`a` ', code: true },
    { text: ' `b` ', code: true },
    { text: ' `c` 和 ', code: false },
    { text: '', code: false },
  ]);
  assert.deepEqual(clozeSegments('沒有程式碼 ___ 的題目'), [{ text: '沒有程式碼 ', code: false }, { text: ' 的題目', code: false }]);
  // 每一段照行內 Markdown 渲染後都不會留下反引號
  for (const q of ['重建：`git branch experiment ___`', '`___`', '`dig ___192.168.77.254 web.lab`', 'x `___` y `z` ___', '`a ___ b ___ c` d']) {
    for (const seg of clozeSegments(q)) assert.doesNotMatch(inlineMd(seg.text), /`/, `${q} → ${seg.text}`);
  }
});

test('填空題：空格在程式碼的開頭、中間、結尾、連續兩格，都不會輸出空的或頭尾帶空白的 <code>', () => {
  const codes = (q) => clozeSegments(q).flatMap((seg) => [...inlineMd(seg.text).matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => m[1]));
  const cases = {
    // 中間（獨立驗收回報的題目）
    '讓主機的 8080 轉到容器的 80：`docker run -d -p ___ nginx:1.31`': ['docker run -d -p', 'nginx:1.31'],
    // 開頭
    '`___ run -d nginx` 的第一個字': ['run -d nginx'],
    '`___` 是指令': [],
    // 結尾
    '`docker run ___`': ['docker run'],
    // 連續兩格：中間那段只有空白，不輸出
    '`docker run ___ ___ nginx`': ['docker run', 'nginx'],
    '`docker ___ ___`': ['docker'],
    // 題目本來就有的程式碼不受影響（兩段程式碼之間的空白保留）
    '`a` `b` 和 `c ___`': ['a', 'b', 'c'],
  };
  for (const [q, want] of Object.entries(cases)) {
    const got = codes(q);
    assert.deepEqual(got, want, q);
    for (const c of got) assert.match(c, /^\S(.*\S)?$/, `${q} → <code>${c}</code> 不能是空的或頭尾帶空白`);
  }
  // 片段數仍是空格數＋1，空白留在程式碼外當間隔
  assert.deepEqual(clozeSegments('`docker run ___ ___ nginx`'), [
    { text: '`docker run` ', code: true },
    { text: ' ', code: true },
    { text: ' `nginx`', code: false },
  ]);
});

test('測驗各題型的題幹、選項、解說：行內 Markdown 渲染，靜態版沒有外露的反引號', () => {
  const data = {
    questions: [
      { type: 'single', q: '`git rebase` 會怎樣？', options: ['改寫 `commit`', '**不會**'], answer: 0, explain: '見 `git reflog`' },
      { type: 'multi', q: '哪些是 `git` 指令？', options: ['`log`', '`ls`'], answer: [0] },
      { type: 'fill', q: '設定：`git config merge.conflictStyle ___`', answers: [['zdiff3', 'diff3']], explain: '`zdiff3` 比較清楚' },
      { type: 'order', q: '排出 `rebase` 的順序', items: ['`fetch`', '`rebase`'] },
      { type: 'match', q: '對應 `reset` 模式', pairs: [['`--soft`', '只動 `HEAD`'], ['`--hard`', '全部']] },
    ],
  };
  const html = quizMeta.fallback({ attrs: { title: '小測驗：`rebase`' }, data, helpers: { escapeHtml: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), inlineMd } });
  const text = html.replace(/<code>[\s\S]*?<\/code>/g, '');
  assert.doesNotMatch(text, /`/);
  for (const code of ['git rebase', 'commit', 'git reflog', 'log', 'zdiff3', 'fetch', '--soft', 'HEAD']) {
    assert.ok(html.includes(`<code>${code}</code>`), `缺少 <code>${code}</code>`);
  }
});
