import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMarkdown, slugify, parseFenceInfo } from '../lib/markdown.mjs';
import { ansiToHtml, stripAnsi } from '../components/lib/ansi.js';
import { inlineMd } from '../components/lib/inline-md.js';
import { parseAttrs } from '../lib/html-attrs.mjs';

const reg = new Map([
  ['ac-box', { name: 'ac-box', content: 'markdown', attrs: [] }],
  ['ac-data', { name: 'ac-data', content: 'json', attrs: ['src'], fallback: ({ data }) => `<p>n=${data?.n}</p>` }],
]);

test('ac-* 區塊：內容裡有空行也不會被切斷，可以巢狀', async () => {
  const { render } = await createMarkdown({ registry: reg });
  const r = render('<ac-box>\n\n## 小標\n\n<ac-box>\n\n內層 **粗體**\n\n</ac-box>\n\n</ac-box>\n\n後面的段落');
  assert.match(r.html, /<ac-box>\n<h2 id="小標">小標/);
  assert.match(r.html, /<ac-box>\n<p>內層 <strong>粗體<\/strong><\/p>\n<\/ac-box>\n<\/ac-box>/);
  assert.match(r.html, /<p>後面的段落<\/p>/);
  assert.deepEqual(r.headings, [], '元件內的小標不進本頁目錄');
});

test('json 元件：內容原樣輸出並附上建置期後備內容', async () => {
  const { render } = await createMarkdown({ registry: reg });
  const src = '<ac-data>\n<script type="application/json">\n{"n": 3,\n\n "s": "<b>"}\n</script>\n</ac-data>';
  const r = render(src, { loadData: ({ inner }) => JSON.parse(/<script[^>]*>([\s\S]*?)<\/script>/.exec(inner)[1]) });
  assert.match(r.html, /"s": "<b>"/);
  assert.match(r.html, /<div class="ac-fallback"><p>n=3<\/p><\/div><\/ac-data>/);
});

test('程式碼區塊：shiki 上色、檔名、重點行、行內註解', async () => {
  const { render } = await createMarkdown({ registry: reg });
  const r = render('```js title="a.js" {2} ln\nconst a = 1;\nconst b = 2; // [!note 重點]\n```');
  assert.match(r.html, /<figure class="ac-codeblock" data-lang="js" data-title="a\.js" data-ln="1"/);
  assert.match(r.html, /class="line highlighted has-note"/);
  assert.match(r.html, /<span class="ac-anno__text">重點<\/span>/);
  assert.ok(!r.html.includes('[!note'));
  const opts = parseFenceInfo('python title="x y.py" {1,3-4} ln=10 screen');
  assert.deepEqual([opts.lang, opts.title, opts.highlight, opts.ln, opts.flags.has('screen')], ['python', 'x y.py', '1,3-4', 10, true]);
});

test('中文換行、標題錨點、表格包裝、任務清單', async () => {
  const { render } = await createMarkdown({ registry: reg });
  const r = render('第一行\n第二行\nEnglish\nwords\n\n## Hello 世界！\n\n## Hello 世界！\n\n| a |\n|---|\n| 1 |\n\n- [x] 完成\n- [ ] 未完成');
  assert.match(r.html, /第一行第二行English\nwords/);
  assert.deepEqual(r.headings.map((h) => h.id), ['hello-世界', 'hello-世界-2']);
  assert.match(r.html, /<div class="ac-table-wrap"><table>/);
  assert.match(r.html, /<input type="checkbox" class="ac-task" disabled checked> 完成/);
  assert.equal(slugify('什麼是 TCP/IP？'), '什麼是-tcpip');
});

test('ANSI 轉 HTML：16 色、256 色、粗體、重設、跳脫', () => {
  assert.equal(ansiToHtml('\x1b[1;32mok\x1b[0m <x>'), '<span class="ansi-fg-2 ansi-bold">ok</span> &lt;x&gt;');
  assert.equal(ansiToHtml('\x1b[38;5;196mred\x1b[39m'), '<span style="color:rgb(255,0,0)">red</span>');
  assert.equal(stripAnsi('\x1b[01;34mdir\x1b[0m'), 'dir');
  assert.equal(ansiToHtml('10%\r50%\r100%\n'), '100%\n');
});

test('行內 Markdown 與屬性解析', () => {
  assert.equal(inlineMd('用 `ls -la` 看**隱藏檔**'), '用 <code>ls -la</code> 看<strong>隱藏檔</strong>');
  assert.equal(inlineMd('[x](javascript:alert(1))'), 'x)');
  assert.deepEqual(parseAttrs('<ac-run src="./a.json" collapsed title=\'a > b\'>'), { src: './a.json', collapsed: '', title: 'a > b' });
});

test('docs/AUTHORING.md 與來源同步（npm run docs）', async () => {
  const { compose } = await import('../dev/compose-authoring.mjs');
  const { readFile } = await import('node:fs/promises');
  const path = await import('node:path');
  const { ROOT } = await import('./helpers.mjs');
  const cur = await readFile(path.join(ROOT, 'docs/AUTHORING.md'), 'utf8').catch(() => '');
  assert.equal(cur, await compose(), 'docs/AUTHORING.md 不是最新的：請執行 npm run docs');
});

test('行尾 [!code ++/--/focus]：不依賴語法的註解辨識（Dockerfile 行尾 # 也可以）', async () => {
  const { render } = await createMarkdown({ registry: reg });
  const r = render('```dockerfile\nFROM x\nRUN a  # [!code ++]\nUSER b # [!code --]\n```\n\n```js\nf() // [!code focus]\n```');
  assert.match(r.html, /class="line diff add"/);
  assert.match(r.html, /class="line diff remove"/);
  assert.match(r.html, /has-diff/);
  assert.match(r.html, /class="line focused"/);
  assert.ok(!r.html.includes('[!code'), '標記本身不能出現在輸出');
});

test('meta.head()：建置期標頭放在元素最前面（沒有 JS 也看得到）', async () => {
  const registry = new Map([['ac-note', { name: 'ac-note', content: 'markdown', attrs: ['title'],
    head: ({ attrs, helpers }) => `<p class="h">${helpers.inlineMd(attrs.title)}</p>\n` }]]);
  const { render } = await createMarkdown({ registry });
  const r = render('<ac-note title="看 `a`">\n\n內容\n\n</ac-note>');
  assert.match(r.html, /<ac-note title="看 `a`">\n<p class="h">看 <code>a<\/code><\/p>\n<p>內容<\/p>/);
});

test('元件的建置期工具：檔案樹解析、逐步變數解析', async () => {
  const { parseTree, matchPath } = await import('../components/filetree/tree.js');
  const a = parseTree('app/\n  main.py   # 進入點\n  *Dockerfile\n  lib/\n    util.py\n');
  assert.deepEqual(a.map((e) => [e.depth, e.path, e.dir]), [[0, 'app', true], [1, 'app/main.py', false], [1, 'app/Dockerfile', false], [1, 'app/lib', true], [2, 'app/lib/util.py', false]]);
  assert.equal(a[1].comment, '進入點');
  assert.equal(a[2].highlight, true);
  assert.equal(matchPath(a, 'lib/util.py')?.path, 'app/lib/util.py');
  assert.equal(matchPath(a, './app/main.py')?.path, 'app/main.py');
  const b = parseTree('.\n├── a.js\n└── src\n    └── b.js');
  assert.deepEqual(b.map((e) => [e.depth, e.path]), [[0, '.'], [1, 'a.js'], [1, 'src'], [2, 'src/b.js']]);
  const steps = (await import('../components/steps/meta.mjs'));
  assert.deepEqual(steps.parseVars('lo=0; hi = 6 ;nums[mid]=21;flag'), [['lo', '0'], ['hi', '6'], ['nums[mid]', '21'], ['flag', '']]);
});
