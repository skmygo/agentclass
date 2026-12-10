// 映像與容器模擬器：一個 nginx:1.31 映像（7 層唯讀層）可以開好幾個容器，
// 每個容器只多一層自己的可寫層。改檔案會「複製到可寫層」再改；刪容器時可寫層一起消失；
// 還有容器在用時刪不掉映像。層的內容與大小取自實跑紀錄 runs/pull.json（docker history），
// rmi 被拒的訊息取自 runs/cleanup.json 第 1 步。

const CSS = `
.lv { display: grid; gap: .8rem; font-size: .92rem; }
.lv-bar { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.lv-bar .ac-btn { font-family: var(--ac-font-mono); font-size: .82rem; min-height: 36px; }
.lv-ctrs { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); }
.lv-empty { padding: .7rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); text-align: center; }
.lv-ctr { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; display: grid; gap: .4rem; background: var(--ac-surface); min-width: 0; }
.lv-ctr h4 { margin: 0; font-size: .9rem; display: flex; justify-content: space-between; gap: .3rem; align-items: baseline; flex-wrap: wrap; }
.lv-ctr h4 small { font-weight: 400; color: var(--ac-fg-muted); font-family: var(--ac-font-mono); font-size: .75rem; }
.lv-rw { border: 1px dashed var(--ac-accent); border-radius: 6px; padding: .3rem .45rem; background: var(--ac-accent-soft); font-size: .8rem; min-height: 2.2em; }
.lv-rw b { display: block; font-size: .75rem; color: var(--ac-fg-muted); font-weight: 600; }
.lv-rw code { font-size: .78rem; overflow-wrap: anywhere; }
.lv-ctr .lv-acts { display: flex; flex-wrap: wrap; gap: .3rem; }
.lv-ctr .ac-btn { font-size: .78rem; min-height: 36px; padding-inline: .55rem; }
.lv-ctr.is-hit .lv-rw { outline: 2px solid var(--ac-accent); }
.lv-img { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); overflow: hidden; }
.lv-img-h { display: flex; justify-content: space-between; gap: .5rem; flex-wrap: wrap; padding: .35rem .6rem; background: var(--ac-surface-2); font-weight: 600; font-size: .85rem; }
.lv-img-h small { font-weight: 400; color: var(--ac-fg-muted); }
.lv-layer { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr) auto; gap: .4rem; align-items: center; padding: .3rem .6rem; border-top: 1px solid var(--ac-border); font-size: .82rem; transition: background-color .3s; }
.lv-layer .n { color: var(--ac-fg-subtle); font-family: var(--ac-font-mono); font-size: .75rem; }
.lv-layer .t { min-width: 0; overflow-wrap: anywhere; }
.lv-layer .t small { display: block; color: var(--ac-fg-muted); font-size: .75rem; }
.lv-layer .s { font-family: var(--ac-font-mono); font-size: .78rem; color: var(--ac-fg-muted); white-space: nowrap; }
.lv-layer.is-hit { background: var(--ac-mark-soft); }
.lv-lock { font-size: .75rem; color: var(--ac-fg-muted); padding: .3rem .6rem; border-top: 1px solid var(--ac-border); }
.lv-sum { display: flex; flex-wrap: wrap; gap: .4rem 1.2rem; font-size: .84rem; color: var(--ac-fg-muted); }
.lv-sum strong { color: var(--ac-fg); font-family: var(--ac-font-mono); }
.lv-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.lv-note.is-err { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lv-note code { overflow-wrap: anywhere; }
.lv-note pre { margin: .4rem 0 0; padding: .45rem .6rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-size: .78rem; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

// 由下而上：docker history 的有大小的層（runs/pull.json 第 3 步）
const LAYERS = [
  { t: 'Debian 13（trixie）基底', d: '整個作業系統的使用者空間：/bin、/etc、/usr/lib…', size: '78.8MB' },
  { t: 'RUN 安裝 nginx 套件', d: '/usr/sbin/nginx、/etc/nginx/、/usr/share/nginx/html/index.html…', size: '92.6MB', index: true },
  { t: 'COPY docker-entrypoint.sh', d: '容器啟動時先跑的腳本', size: '1.62kB' },
  { t: 'COPY 10-listen-on-ipv6-by-default.sh', d: '啟動腳本：開啟 IPv6', size: '2.14kB' },
  { t: 'COPY 15-local-resolvers.envsh', d: '啟動腳本：DNS 設定', size: '389B' },
  { t: 'COPY 20-envsubst-on-templates.sh', d: '啟動腳本：套用設定範本', size: '3.03kB' },
  { t: 'COPY 30-tune-worker-processes.sh', d: '啟動腳本：調整 worker 數', size: '4.62kB' },
];
const RMI_ERR = 'Error response from daemon: conflict: unable to remove repository reference "nginx:1.31" (must force) - container efed6dae3747 is using its referenced image 6bbe1989cba4';
const INDEX = '/usr/share/nginx/html/index.html';

export function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));

  let ctrs = []; // { name, id, modified }
  let seq = 0;
  let hit = null; // { ctr, layer }

  const runBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, 'docker run -d nginx:1.31');
  const rmiBtn = h('button', { type: 'button', class: 'ac-btn' }, 'docker rmi nginx:1.31');
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重來');
  const ctrBox = h('div', { class: 'lv-ctrs', role: 'list', 'aria-label': '容器' });
  const layerEls = LAYERS.map((l, i) => h('div', { class: 'lv-layer' },
    h('span', { class: 'n', 'aria-hidden': 'true' }, String(i + 1)),
    h('span', { class: 't' }, l.t, h('small', {}, l.d)),
    h('span', { class: 's' }, l.size)));
  const img = h('div', { class: 'lv-img', 'aria-label': '映像 nginx:1.31 的唯讀層（由上而下：最後加的在上面）' },
    h('div', { class: 'lv-img-h' }, '映像 nginx:1.31', h('small', {}, '7 層唯讀層・共 171MB・所有容器共用')),
    ...layerEls.slice().reverse(),
    h('div', { class: 'lv-lock' }, '唯讀：容器裡怎麼改，這幾層都不會變。'));
  const sum = h('div', { class: 'lv-sum', 'aria-live': 'polite' });
  const note = h('p', { class: 'lv-note', 'aria-live': 'polite' });

  el.append(h('div', { class: 'lv' },
    h('div', { class: 'lv-bar', role: 'group', 'aria-label': '指令' }, runBtn, rmiBtn, resetBtn),
    ctrBox, note, sum, img));

  const say = (html, err = false) => { note.className = `lv-note${err ? ' is-err' : ''}`; note.innerHTML = html; };
  const hex = () => Array.from({ length: 12 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

  function save() { ctx.state.set('s', { ctrs, seq }); }

  function run() {
    if (ctrs.length >= 4) { say('模擬器最多開 4 個容器。真實的 Docker 沒有這個限制——再多容器也共用同一個映像。'); return; }
    seq += 1;
    const c = { name: `web${seq}`, id: hex(), modified: false };
    ctrs.push(c);
    hit = null;
    say(`建立並啟動容器 <code>${c.name}</code>。它沒有複製映像：只在映像上面多疊一層<strong>空的可寫層</strong>（虛線框）。看下面的磁碟用量：映像還是只算一次。`);
    render();
  }

  function edit(c) {
    hit = { ctr: c.name, layer: null };
    if (c.modified) {
      say(`<code>${c.name}</code> 的可寫層已經有自己的 <code>index.html</code>，這次直接改那一份。`);
    } else {
      c.modified = true;
      say(`在 <code>${c.name}</code> 裡改 <code>${INDEX}</code>：這個檔案原本在映像第 2 層（唯讀），Docker 先把它<strong>複製</strong>到 ${c.name} 的可寫層再改（copy-on-write）。映像本身沒被動到，其他容器完全不受影響。`);
    }
    render();
  }

  function read(c) {
    if (c.modified) {
      hit = { ctr: c.name, layer: null };
      say(`<code>${c.name}</code> 讀 <code>index.html</code>：可寫層裡有這個檔案，就用可寫層的版本（你改過的首頁）。上面的層裡的同名檔案被「蓋住」了。`);
    } else {
      hit = { ctr: null, layer: 1 };
      say(`<code>${c.name}</code> 讀 <code>index.html</code>：可寫層裡沒有，就往下一層一層找，在映像第 2 層找到原本的 nginx 歡迎頁（<code>Welcome to nginx!</code>）。`);
    }
    render();
  }

  function rm(c) {
    ctrs = ctrs.filter((x) => x !== c);
    hit = null;
    say(`<code>docker rm -f ${c.name}</code>：容器和它的可寫層一起刪掉${c.modified ? '，<strong>你在裡面改的首頁也跟著消失</strong>' : ''}。映像還在，隨時可以用它再開一個新的容器——但那會是全新的、沒改過的容器。`);
    render();
  }

  function rmi() {
    hit = null;
    if (ctrs.length) {
      say(`還有 ${ctrs.length} 個容器用著這個映像，Docker 拒絕刪除。實跑時的訊息（<code>runs/cleanup.json</code>）：<pre>${RMI_ERR.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>先把容器都 <code>docker rm</code> 掉，映像才刪得掉。`, true);
    } else {
      say('沒有容器在用了，這時 <code>docker rmi nginx:1.31</code> 才會成功（模擬器到這裡為止，不真的刪掉映像）。刪掉之後要再用，<code>docker run</code> 會重新下載。');
    }
    render();
  }

  function render() {
    ctrBox.textContent = '';
    if (!ctrs.length) ctrBox.append(h('div', { class: 'lv-empty', role: 'listitem' }, '還沒有容器。按上面的 docker run 開一個。'));
    for (const c of ctrs) {
      ctrBox.append(h('div', { class: `lv-ctr${hit && hit.ctr === c.name ? ' is-hit' : ''}`, role: 'listitem' },
        h('h4', {}, `容器 ${c.name}`, h('small', {}, c.id)),
        h('div', { class: 'lv-rw' }, h('b', {}, '可寫層（只屬於這個容器）'),
          c.modified ? h('code', {}, `C ${INDEX}`) : h('span', {}, '（空的）')),
        h('div', { class: 'lv-acts' },
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => edit(c) }, '改首頁'),
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => read(c) }, '看首頁'),
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => rm(c), 'aria-label': `刪除容器 ${c.name}` }, 'docker rm -f'))));
    }
    layerEls.forEach((l, i) => l.classList.toggle('is-hit', !!hit && hit.layer === i));
    const rw = ctrs.filter((c) => c.modified).length;
    sum.textContent = '';
    sum.append(
      h('span', {}, '映像：', h('strong', {}, '171MB'), '（只存一份）'),
      h('span', {}, '容器：', h('strong', {}, String(ctrs.length)), ' 個'),
      h('span', {}, '可寫層裡改過的檔案：', h('strong', {}, String(rw)), ' 個'));
    save();
  }

  runBtn.addEventListener('click', run, { signal: ctx.signal });
  rmiBtn.addEventListener('click', rmi, { signal: ctx.signal });
  resetBtn.addEventListener('click', () => {
    ctrs = []; seq = 0; hit = null;
    say('按 <strong>docker run</strong> 開兩個容器，在其中一個按「改首頁」，再分別按「看首頁」比較；最後試試刪容器、刪映像。');
    render();
  }, { signal: ctx.signal });

  const saved = ctx.state.get('s', null);
  if (saved && Array.isArray(saved.ctrs)) { ctrs = saved.ctrs.slice(0, 4); seq = saved.seq || ctrs.length; }
  say(ctrs.length
    ? '接續你上次的狀態。按「重來」可以從頭開始。'
    : '按 <strong>docker run</strong> 開兩個容器，在其中一個按「改首頁」，再分別按「看首頁」比較；最後試試刪容器、刪映像。');
  render();
}
