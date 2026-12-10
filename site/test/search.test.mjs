import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepare, search, bigrams, highlight, makeSnippet } from '../client/search-core.js';

const index = {
  v: 1,
  docs: [
    { k: 'c', u: 'c/docker/', t: 'Docker 入門', s: '從映像到容器', g: ['docker', '容器'], p: 'Docker 與 Kubernetes', h: [], x: '' },
    { k: 'u', u: 'c/docker/net/', t: '容器的網路', s: 'bridge 與 host 網路模式', g: [], p: 'Docker 入門', h: [['port-mapping', '連接埠對應']], x: '容器之間透過 bridge 網路互相連線，對外則要做連接埠對應。' },
    { k: 'u', u: 'c/net/subnet/', t: '子網路切割', s: 'CIDR 與遮罩', g: [], p: '網路基礎', h: [['cidr', 'CIDR 表示法']], x: '192.168.1.0/24 代表前 24 位元是網路位址。' },
  ],
};
const idx = prepare(index);

test('中文子字串：只打部分詞也找得到', () => {
  const r = search(idx, '網路');
  assert.deepEqual(r.map((x) => x.doc.u).sort(), ['c/docker/net/', 'c/net/subnet/']);
  // 標題符合的排前面
  assert.equal(search(idx, '子網')[0].doc.u, 'c/net/subnet/');
});

test('多個詞要全部符合（AND），大小寫不分', () => {
  assert.deepEqual(search(idx, 'BRIDGE 容器').map((x) => x.doc.u), ['c/docker/net/']);
  assert.equal(search(idx, 'bridge 子網路').length, 0);
});

test('bigram：詞中間多了字也能部分符合', () => {
  // 「容器網路」不是任何欄位的子字串，但「容器」「器網」「網路」大多出現
  const r = search(idx, '容器網路');
  assert.ok(r.length >= 1);
  assert.equal(r[0].doc.u, 'c/docker/net/');
});

test('命中小標時回傳錨點，摘錄包含關鍵字並可標記', () => {
  const r = search(idx, '連接埠');
  assert.equal(r[0].heading.id, 'port-mapping');
  assert.match(r[0].snippet, /連接埠/);
  assert.equal(highlight('a &lt;b&gt; 連接埠', ['連接埠']), 'a &lt;b&gt; <mark>連接埠</mark>');
  assert.match(makeSnippet('x'.repeat(100) + '關鍵' + 'y'.repeat(100), ['關鍵']), /^….*關鍵.*…$/);
  assert.deepEqual([...bigrams('容器網路')], ['容器', '器網', '網路']);
});

test('空查詢沒有結果', () => {
  assert.deepEqual(search(idx, '   '), []);
});

test('指令欄位：只在實跑紀錄的指令裡出現也搜得到，摘錄顯示那一行指令', async () => {
  const { prepare: prep, search: find } = await import('../client/search-core.js');
  const idx = { v: 1, docs: [
    { k: 'u', u: 'c/x/a/', t: '路由表', s: '看懂預設閘道', g: [], p: '網路', h: [], x: '這一段講路由', c: ['ip route get 1.1.1.1', 'ping -c 1 8.8.8.8'] },
    { k: 'u', u: 'c/x/b/', t: '其他', s: '', g: [], p: '網路', h: [], x: '沒有相關內容', c: [] },
  ] };
  const r = find(prep(idx), 'ip route');
  assert.equal(r.length, 1);
  assert.equal(r[0].snippet, '$ ip route get 1.1.1.1');
});

test('標亮：只標完整的查詢詞，不標英數詞的部分字串（rebase 的 as 不會標到 fast-forward）', async () => {
  const { markTerms, highlight: hl, normalize: norm, tokenize: tok } = await import('../client/search-core.js');
  const title = 'fast-forward 與三方合併';
  const terms = tok('git rebase');
  const marks = markTerms(terms, norm(`${title} 兩條線分岔時 git merge 會做三方合併`));
  assert.deepEqual(marks, ['git']);
  assert.equal(hl(title, marks), title);
  assert.doesNotMatch(hl(title, markTerms(terms, norm(title))), /<mark>/);
  // 完整出現的詞照常標，大小寫不分
  assert.equal(hl('Git Rebase 互動模式', markTerms(terms, norm('Git Rebase 互動模式'))), '<mark>Git</mark> <mark>Rebase</mark> 互動模式');
});

test('標亮：部分符合時，中文標完整出現的片段（至少 2 字），英數詞要至少 3 字且完整出現', async () => {
  const { markTerms } = await import('../client/search-core.js');
  // 「容器網路」沒有完整出現：標「容器」「網路」，不標「器網」這種跨詞片段（貪婪取最長）
  assert.deepEqual(markTerms(['容器網路'], '容器的網路'), ['容器', '網路']);
  // 單一個中文字不標
  assert.deepEqual(markTerms(['容器網路'], '容 器 網 路'), []);
  // 中英混合的詞：英數部分要完整且至少 3 字
  assert.deepEqual(markTerms(['docker網路'], 'docker 的網路模式'), ['網路', 'docker']);
  assert.deepEqual(markTerms(['ip網路'], 'ip 與網路'), ['網路']);
  assert.deepEqual(markTerms(['dockerfile'], 'docker 與 file'), []);
  // 查詢詞完整出現：整個詞標，不拆
  assert.deepEqual(markTerms(['網'], '網路'), ['網']);
  assert.deepEqual(markTerms(['', 'abc'], 'xabcx'), ['abc']);
});
