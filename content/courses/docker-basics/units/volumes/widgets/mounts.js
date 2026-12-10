// 「資料去哪了」：同一個 nginx 容器、不同的掛法，看容器寫入的檔案、在主機上改的檔案各自落在哪一區，
// 刪掉容器再開一個新的之後哪些還在。兩種用法（<ac-widget data-variant="…">）：
// - basic（預設）：不掛／具名 volume／bind mount。按「刪掉容器再開新的」之前，先猜 built-at.txt 還在不在。
// - full：七種寫法（空資料夾、少寫 ./、路徑打錯、--mount、:ro…）。按 docker run 之前，先猜首頁會是什麼。
// 規則都對照實跑紀錄；對得上的情境直接顯示那一步的指令與真實輸出（ctx.runs），沒錄過的組合只用文字說明：
//   bind.json（主機改檔立即生效、容器 root 寫的檔案屬於 UID 0）、empty-mount.json（空資料夾蓋住映像內容 → 403；
//   空 volume 先複製映像內容 → 200）、typo.json（-v site: 變成 volume）、options.json（:ro 寫入失敗、-v 自動建立
//   不存在的路徑、--mount 直接報錯）、lost.json（不掛：每次都是新的）、volume.json（volume 跨容器保存）。
// 不產生假的終端機輸出：模擬結果只用文字與檔案清單呈現。

const CSS = `
.mt { display: grid; gap: .7rem; font-size: .92rem; padding: .85rem; }
@container (max-width: 420px) { .mt { padding: .6rem; } }
.mt-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.mt-lbl { font-size: .8rem; color: var(--ac-fg-muted); }
.mt-sc .ac-btn, .mt-acts .ac-btn { min-height: 36px; font-size: .82rem; }
.mt-sc.is-code .ac-btn { font-family: var(--ac-font-mono); font-size: .78rem; }
.mt-sc .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.mt-sc .mt-ok { color: var(--ac-ok); font-weight: 700; }
.mt-sc .ac-btn[aria-pressed="true"] .mt-ok { color: inherit; }
.mt-acts .ac-btn { font-family: var(--ac-font-mono); }
.mt-cmd { margin: 0; padding: .45rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.mt-cmd .p { color: var(--ac-term-prompt); }
.mt-cmd .m { color: var(--ac-ansi-3); font-weight: 600; }
.mt-ask { border: 2px solid var(--ac-accent); border-radius: var(--ac-radius-sm); padding: .6rem .75rem; display: grid; gap: .55rem; background: var(--ac-surface); }
.mt-ask[hidden] { display: none; }
.mt-ask p { margin: 0; font-weight: 600; line-height: 1.6; }
.mt-ask .ac-btn { white-space: normal; text-align: left; min-height: 36px; }
.mt-body { display: grid; gap: .7rem; }
.mt-zones { display: grid; gap: .5rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 660px) { .mt-zones { grid-template-columns: repeat(3, minmax(0, 1fr)); order: -1; } }
.mt-zone { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; display: grid; gap: .35rem; align-content: start; min-width: 0; background: var(--ac-surface); }
.mt-anim .mt-zone { transition: border-color .35s, background-color .35s; }
.mt-zone.is-hit { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.mt-zone.is-off { opacity: .62; }
@container (max-width: 659px) { .mt-zone.is-off { padding-block: .35rem; } .mt-zone.is-off > :not(h4) { display: none; } }
.mt-zone h4 { margin: 0; font-size: .88rem; }
.mt-zone h4 small { display: block; font-weight: 400; font-family: var(--ac-font-mono); font-size: .75rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.mt-files { list-style: none; margin: 0; padding: 0; display: grid; gap: .25rem; }
.mt-files li { display: flex; flex-wrap: wrap; gap: .15rem .45rem; align-items: baseline; font-size: .8rem; padding: .2rem .35rem; border-radius: 5px; background: var(--ac-surface-2); }
.mt-files li code { font-size: .78rem; }
.mt-files li .d { color: var(--ac-fg-muted); font-size: .76rem; overflow-wrap: anywhere; min-width: 0; }
.mt-files li .o { margin-left: auto; font-family: var(--ac-font-mono); font-size: .75rem; color: var(--ac-fg-muted); }
.mt-files li .o.is-root { color: var(--ac-danger); font-weight: 600; }
.mt-empty { font-size: .8rem; color: var(--ac-fg-muted); }
.mt-sub { font-size: .76rem; font-weight: 600; color: var(--ac-fg-muted); margin-top: .2rem; }
.mt-tag { display: inline-block; padding: 0 .35rem; border-radius: 4px; font-size: .75rem; line-height: 1.5; border: 1px solid var(--ac-border-strong); color: var(--ac-fg-muted); }
.mt-tag.t-rw { border-color: var(--ac-warn); color: var(--ac-warn); }
.mt-tag.t-vol { border-color: var(--ac-info); color: var(--ac-info); }
.mt-tag.t-host { border-color: var(--ac-ok); color: var(--ac-ok); }
.mt-hidden { font-size: .76rem; color: var(--ac-fg-muted); }
.mt-hidden s { color: var(--ac-fg-subtle); }
.mt-flag { font-size: .76rem; color: var(--ac-warn); font-weight: 600; }
.mt-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; display: grid; gap: .4rem; min-width: 0; }
.mt-note.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.mt-note.is-good { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.mt-note p { margin: 0; }
.mt-note code { overflow-wrap: anywhere; }
.mt-do { font-family: var(--ac-font-mono); font-size: .78rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.mt-verdict { font-weight: 700; }
.mt-verdict.is-ok { color: var(--ac-ok); }
.mt-verdict.is-no { color: var(--ac-danger); }
.mt-real { display: grid; gap: .25rem; min-width: 0; }
.mt-real b { font-size: .78rem; color: var(--ac-fg-muted); font-weight: 600; }
.mt-real pre { margin: 0; padding: .45rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.mt-real pre .p { color: var(--ac-term-prompt); }
.mt-foot { display: flex; flex-wrap: wrap; gap: .3rem 1.2rem; font-size: .8rem; color: var(--ac-fg-muted); }
.mt-foot strong { color: var(--ac-fg); font-family: var(--ac-font-mono); }
.mt-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
`;

const DST = '/usr/share/nginx/html';
const DESC = {
  welcome: 'nginx 歡迎頁（Welcome to nginx!）',
  err: 'nginx 的錯誤頁',
  v1: '<h1>我的網站 v1</h1>',
  v2: '<h1>我的網站 v2（在主機上改的）</h1>',
  stamp: '容器裡 date 寫入的時間',
};
// 情境：kind＝掛法；host＝bind mount 的主機路徑；vol＝volume 名稱；meant＝少寫 ./ 時本來想掛的主機路徑
const SC = {
  none: { kind: 'none', basic: '不掛' },
  html: { kind: 'volume', vol: 'html', basic: '具名 volume', full: '-v html:…' },
  site: { kind: 'bind', host: './site', basic: 'bind mount', full: '-v ./site:…' },
  empty: { kind: 'bind', host: './empty', full: '-v ./empty:…' },
  typo: { kind: 'volume', vol: 'site', meant: './site', full: '-v site:…' },
  nope: { kind: 'bind', host: './nope', full: '-v ./nope:…' },
  mnope: { kind: 'bind', host: './nope', mount: true, full: '--mount …src=./nope' },
  ro: { kind: 'bind', host: './site', ro: true, full: '-v ./site:…:ro' },
};
const VARIANTS = { basic: ['none', 'html', 'site'], full: ['site', 'empty', 'html', 'typo', 'nope', 'mnope', 'ro'] };
const TIPS = {
  basic: {
    none: '不掛任何東西。依序按 <strong>docker run</strong> → <strong>容器寫入 built-at.txt</strong> → <strong>刪掉容器再開新的</strong>（會先請你猜），看檔案還在不在。',
    html: '掛一個具名 volume <code>html</code>（還不存在，第一次 <code>docker run</code> 時自動建立）。一樣依序按 docker run → 容器寫入 → 刪掉容器再開新的。',
    site: '把主機的 <code>./site</code> 資料夾（裡面有一個 <code>index.html</code>）接進容器。除了讓容器寫入，也試試「在主機改 index.html」再看首頁。',
  },
  full: {
    site: '主機的 <code>./site</code> 資料夾裡有一個 <code>index.html</code>（v1）。',
    empty: '主機的 <code>./empty</code> 是一個空資料夾。',
    html: '<code>html</code> 是一個還不存在的 volume 名稱。',
    typo: '想把主機的 <code>./site</code>（裡面有 index.html v1）掛進去，卻少寫了 <code>./</code>。',
    nope: '想掛 <code>./site</code>，卻打成主機上不存在的 <code>./nope</code>。',
    mnope: '一樣打錯成 <code>./nope</code>，但這次用 <code>--mount</code> 的寫法。',
    ro: '主機的 <code>./site</code>（有 index.html v1），加上 <code>:ro</code> 唯讀掛載。',
  },
};
const HOME_OPTS = [['v1', '我自己的網頁'], ['welcome', 'nginx 歡迎頁'], ['403', '403 Forbidden'], ['error', 'docker run 直接失敗']];
const KEEP_OPTS = [['keep', '還看得到'], ['gone', '看不到了']];
const EXEC_WRITE = `docker exec web sh -c 'date > ${DST}/built-at.txt'`;
const EXEC_CURL = 'docker exec web curl -s http://localhost/';

const file = (name, what, owner, copied) => (copied ? { name, what, owner, copied: true } : { name, what, owner });
const IMG = () => [file('50x.html', 'err', '0'), file('index.html', 'welcome', '0')];
const sortFiles = (list) => list.sort((a, b) => a.name.localeCompare(b.name));
const put = (list, f) => { const i = list.findIndex((x) => x.name === f.name); if (i >= 0) list[i] = f; else list.push(f); sortFiles(list); };

function runParts(id) {
  const c = SC[id];
  if (c.kind === 'none') return ['docker run -d --name web ', '', 'nginx:1.31'];
  if (c.mount) return ['docker run -d --name web ', `--mount type=bind,src=${c.host},dst=${DST}`, ' nginx:1.31'];
  return ['docker run -d --name web ', `-v ${c.kind === 'volume' ? c.vol : c.host}:${DST}${c.ro ? ':ro' : ''}`, ' nginx:1.31'];
}
const runCmd = (id) => runParts(id).join('');

export async function mount(el, ctx) {
  const { h } = ctx.lib;
  const variant = ctx.props.variant === 'full' ? 'full' : 'basic';
  const IDS = VARIANTS[variant];
  el.append(h('style', {}, CSS));

  const R = {};
  await Promise.all(['bind', 'empty-mount', 'typo', 'lost', 'volume', 'options'].map(async (n) => {
    try { R[n] = await ctx.runs(n); } catch { R[n] = null; }
  }));

  // ---- 狀態（每個情境一個小世界；切換情境就重來）
  function fresh(id) {
    const c = SC[id];
    const hp = c.host || c.meant;
    return {
      sc: id,
      host: hp === './site' ? [file('index.html', 'v1', '1000')] : hp === './empty' ? [] : null, // null＝主機上不存在
      madeByDocker: false,
      vol: null, // null＝volume 還不存在
      ctr: false,
      gen: 0,
      rw: [],
      ran: false,
    };
  }
  const WHATS = new Set(Object.keys(DESC));
  const okFiles = (v) => Array.isArray(v) && v.length <= 4 && v.every((f) => f && typeof f.name === 'string'
    && /^[\w.-]{1,20}$/.test(f.name) && WHATS.has(f.what) && (f.owner === '0' || f.owner === '1000'));
  function restore(v) {
    if (!v || typeof v !== 'object' || !IDS.includes(v.sc)) return null;
    if (!(v.host === null || okFiles(v.host)) || !(v.vol === null || okFiles(v.vol)) || !okFiles(v.rw)) return null;
    const gen = Number.isInteger(v.gen) && v.gen >= 0 && v.gen < 1000 ? v.gen : 0;
    return { sc: v.sc, host: v.host, madeByDocker: !!v.madeByDocker, vol: v.vol, ctr: !!v.ctr, gen: v.ctr ? Math.max(gen, 1) : gen, rw: v.rw, ran: !!v.ran };
  }
  const savedMeta = ctx.state.get('meta', null);
  const meta = { ok: 0, n: 0, done: [] };
  if (savedMeta && Number.isInteger(savedMeta.ok) && Number.isInteger(savedMeta.n) && savedMeta.ok >= 0 && savedMeta.ok <= savedMeta.n && Array.isArray(savedMeta.done)) {
    meta.ok = savedMeta.ok; meta.n = savedMeta.n; meta.done = savedMeta.done.filter((x) => IDS.includes(x));
  }
  const restored = restore(ctx.state.get('s', null));
  let s = restored || fresh(IDS[0]);
  let hit = null;
  let asking = false;

  // ---- 版面
  const scBtns = IDS.map((id) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-k': id },
    SC[id][variant], h('span', { class: 'mt-ok', hidden: true }, ' ✓', h('span', { class: 'mt-sr' }, '（已試過）'))));
  const cmd = h('pre', { class: 'mt-cmd', 'aria-label': '目前情境的 docker run 指令' });
  const B = {
    run: h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, 'docker run'),
    write: h('button', { type: 'button', class: 'ac-btn' }, '容器寫入 built-at.txt'),
    edit: h('button', { type: 'button', class: 'ac-btn' }, '在主機改 index.html'),
    curl: h('button', { type: 'button', class: 'ac-btn' }, '看首頁（curl）'),
    again: h('button', { type: 'button', class: 'ac-btn' }, '刪掉容器再開新的'),
    reset: h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重來'),
  };
  const askBox = h('div', { class: 'mt-ask', role: 'group', 'aria-label': '先猜猜看', hidden: true });
  const zHost = h('section', { class: 'mt-zone', 'aria-label': '主機資料夾' });
  const zVol = h('section', { class: 'mt-zone', 'aria-label': 'Docker 管理的 volume' });
  const zCtr = h('section', { class: 'mt-zone', 'aria-label': '容器' });
  const note = h('div', { class: 'mt-note', 'aria-live': 'polite' });
  const foot = h('div', { class: 'mt-foot', 'aria-live': 'polite' });

  el.append(h('div', { class: `mt${ctx.reducedMotion ? '' : ' mt-anim'}` },
    h('div', { class: `mt-row mt-sc${variant === 'full' ? ' is-code' : ''}`, role: 'group', 'aria-label': variant === 'full' ? '寫法' : '掛載方式' },
      h('span', { class: 'mt-lbl' }, variant === 'full' ? '寫法：' : '掛法：'), scBtns),
    cmd,
    h('div', { class: 'mt-row mt-acts', role: 'group', 'aria-label': '動作' }, Object.values(B)),
    askBox,
    h('div', { class: 'mt-body' }, note, h('div', { class: 'mt-zones' }, zHost, zVol, zCtr)),
    foot));

  // ---- 小工具
  const cfg = () => SC[s.sc];
  function real(run, n, cap) {
    const st = R[run] && Array.isArray(R[run].steps) ? R[run].steps[n - 1] : null;
    if (!st || typeof st.cmd !== 'string') return null;
    return { run, n, cmd: st.cmd, out: String(st.output || ''), exit: st.exit_code, cap };
  }
  function say({ tone = null, verdict = null, cmds = [], html = '', reals = [] }) {
    note.className = `mt-note${tone ? ` is-${tone}` : ''}`;
    note.textContent = '';
    if (verdict) note.append(h('p', { class: `mt-verdict ${verdict.ok ? 'is-ok' : 'is-no'}` }, verdict.text));
    for (const c of cmds) note.append(h('div', { class: 'mt-do' }, `$ ${c}`));
    for (const para of [].concat(html)) note.append(h('p', { html: para }));
    for (const r of reals.filter(Boolean)) {
      const out = r.out.replace(/\n+$/, '');
      note.append(h('div', { class: 'mt-real' },
        h('b', {}, `對照實跑：runs/${r.run}.json 第 ${r.n} 步${r.exit ? `（結束碼 ${r.exit}）` : ''}${r.cap ? `——${r.cap}` : ''}`),
        h('pre', {}, h('span', { class: 'p' }, `$ ${r.cmd}\n`), out.trim() ? out : '（沒有輸出）')));
    }
  }
  const flash = (html) => { hit = null; say({ tone: 'bad', html }); render(); };
  function view() {
    const c = cfg();
    if (!s.ctr) return [];
    if (c.kind === 'volume') return (s.vol || []).map((f) => ({ ...f, from: 'vol' }));
    if (c.kind === 'bind') return (s.host || []).map((f) => ({ ...f, from: 'host' }));
    const out = IMG().map((f) => ({ ...f, from: 'img' }));
    for (const f of s.rw) put(out, { ...f, from: 'rw' });
    return out;
  }
  const home = () => { const idx = view().find((f) => f.name === 'index.html'); return idx ? idx.what : '403'; };
  const hasStamp = () => view().some((f) => f.name === 'built-at.txt');
  function verdictOf(guess, answer, opts) {
    if (guess == null) return null;
    const text = Object.fromEntries(opts);
    meta.n += 1;
    if (guess === answer) { meta.ok += 1; return { ok: true, text: `你猜「${text[guess]}」：猜對了。` }; }
    return { ok: false, text: `你猜「${text[guess]}」：不對，答案是「${text[answer]}」。` };
  }
  function markDone(id) { if (!meta.done.includes(id)) meta.done.push(id); }

  function ask(q, opts, onPick, from) {
    asking = true;
    askBox.textContent = '';
    const btns = opts.map(([k, label]) => h('button', { type: 'button', class: 'ac-btn', onclick: () => finish(k) }, label));
    askBox.append(h('p', { html: q }), h('div', { class: 'mt-row' }, btns,
      h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => finish(null) }, '不猜，直接看')));
    askBox.hidden = false;
    setBusy(true);
    btns[0].focus();
    function finish(k) {
      if (!asking) return;
      cancelAsk();
      onPick(k);
      if (from && from.isConnected) from.focus();
    }
  }
  function cancelAsk() { asking = false; askBox.hidden = true; askBox.textContent = ''; setBusy(false); }
  function setBusy(on) { for (const b of Object.values(B)) b.disabled = on; }

  // ---- 開容器（docker run 與「再開新的」共用）
  function startCtr() {
    const c = cfg();
    if (c.mount && s.host === null) {
      s.ran = true;
      return { ok: false, tone: 'bad', html: '<strong>docker run 直接失敗</strong>：<code>--mount</code> 遇到主機上不存在的路徑，不會幫你建立，而是回報 <code>bind source path does not exist</code>（結束碼 125），容器根本沒有建立。打錯字當場就知道。',
        reals: [real('options', 3, '實跑用的是 alpine 映像、路徑 ./typo，錯誤相同')] };
    }
    s.ctr = true; s.gen += 1; s.rw = []; s.ran = true;
    if (c.kind === 'none') {
      hit = 'ctr';
      return { ok: true, html: '容器開好了。沒有掛任何東西：容器看到的 <code>/usr/share/nginx/html</code> 就是映像裡的 <code>index.html</code>、<code>50x.html</code>，之後寫進去的東西都會落在這個容器自己的<strong>可寫層</strong>。' };
    }
    if (c.kind === 'volume') {
      hit = 'vol';
      const pre = c.meant ? '冒號前面的 <code>site</code> 不是以 <code>./</code> 或 <code>/</code> 開頭，Docker 把它當成 <strong>volume 的名字</strong>，沒有報錯。' : '';
      if (!s.vol || !s.vol.length) {
        const created = !s.vol;
        s.vol = IMG().map((f) => ({ ...f, copied: true }));
        return { ok: true,
          html: `${pre}volume <code>${c.vol}</code> ${created ? '還不存在，Docker 自動建立了一個' : '是'}空的；因為它是<strong>空的</strong>，Docker 先把映像在 <code>${DST}</code> 的檔案<strong>複製進 volume</strong>，再掛上去。${c.meant ? '你主機上的 <code>./site</code> 完全沒被用到。' : ''}`,
          reals: c.meant ? [real('typo', 1), real('typo', 3, '多出來的 site 就是它；html、notes 是本單元其他例子建立的')] : [real('empty-mount', 5), real('empty-mount', 6)] };
      }
      return { ok: true, html: `volume <code>${c.vol}</code> 裡已經有檔案，Docker <strong>不會</strong>再從映像複製，直接掛上去：新容器看到的就是 volume 裡原有的東西。` };
    }
    hit = 'host';
    if (s.host === null) {
      s.host = []; s.madeByDocker = true;
      return { ok: true, tone: 'bad',
        html: `主機上沒有 <code>${c.host}</code>，但 <code>-v</code> 不報錯：Docker <strong>自動建立</strong>一個空資料夾（擁有者 root）掛進去。映像原本在 <code>${DST}</code> 的檔案被這個空目錄蓋住了。`,
        reals: [real('options', 2, '實跑時掛到 alpine 的 /data')] };
    }
    if (!s.host.length) {
      return { ok: true, tone: 'bad',
        html: `主機的 <code>${c.host}</code> 是空資料夾，bind mount 直接把它接到 <code>${DST}</code>：映像原本在那裡的檔案被<strong>蓋住</strong>，Docker 也<strong>不會</strong>幫你複製任何東西。容器裡的網頁目錄是空的。`,
        reals: s.sc === 'empty' && s.gen === 1 ? [real('empty-mount', 1), real('empty-mount', 2)] : [] };
    }
    return { ok: true,
      html: `主機的 <code>${c.host}</code> 直接接進容器：容器看到的就是主機資料夾裡的檔案，映像原本的 <code>index.html</code> 被蓋住了。${c.ro ? '加了 <code>:ro</code>，容器對這個目錄<strong>只能讀</strong>。' : ''}`,
      reals: s.sc === 'site' && s.gen === 1 ? [real('bind', 1)] : [] };
  }

  function curlInfo() {
    const c = cfg();
    const k = home();
    if (k === '403') {
      return { k, tone: 'bad',
        html: `<strong>403 Forbidden</strong>：網頁目錄裡沒有 <code>index.html</code>，nginx 又不會列出目錄內容，只好拒絕。${s.sc === 'nope' ? '（這個組合沒有用 nginx 錄實跑；目錄一樣是空的，結果和 <code>./empty</code> 的情境相同。）' : ''}`,
        reals: s.sc === 'empty' ? [real('empty-mount', 3), real('empty-mount', 4)] : [] };
    }
    if (k === 'welcome') {
      return { k, tone: c.meant ? 'bad' : 'good',
        html: `<strong>200</strong>，nginx 歡迎頁（<code>Welcome to nginx!</code>）。${c.kind === 'volume' ? '這份是建立 volume 時從映像複製進去的。' : '來自映像的唯讀層。'}${c.meant ? '你本來想放上去的網頁<strong>不在這裡</strong>。' : ''}`,
        reals: s.sc === 'html' ? [real('empty-mount', 7)] : c.meant ? [real('typo', 2)] : [] };
    }
    if (k === 'v1') {
      return { k, tone: 'good', html: '<strong>200</strong>，你自己的網頁 <code>&lt;h1&gt;我的網站 v1&lt;/h1&gt;</code>。',
        reals: s.sc === 'site' ? [real('bind', 2)] : [] };
    }
    return { k, tone: 'good', html: '<strong>200</strong>，在主機上改過的 v2：容器沒有重啟就看到了。',
      reals: s.sc === 'site' ? [real('bind', 3)] : [] };
  }

  // ---- 動作
  function doRun() {
    if (s.ctr) return flash('已經有一個叫 <code>web</code> 的容器在跑，同名的容器不能再開一個。要換新容器，按「刪掉容器再開新的」。');
    const go = (guess) => {
      const r = startCtr();
      const html = [r.html];
      let tone = r.tone || null;
      let reals = r.reals || [];
      let answer = 'error';
      if (r.ok && variant === 'full') {
        const ci = curlInfo();
        answer = ci.k === 'v2' ? 'v1' : ci.k;
        html.push(`接著看首頁：${ci.html}`);
        tone = ci.tone;
        reals = reals.concat(ci.reals);
      }
      const verdict = verdictOf(guess, answer, HOME_OPTS);
      if (variant === 'full') markDone(s.sc);
      say({ tone, verdict, cmds: r.ok && variant === 'full' ? [runCmd(s.sc), EXEC_CURL] : [runCmd(s.sc)], html, reals });
      render();
    };
    if (variant === 'full' && !s.ran) {
      ask(`先猜：用 <code>${runParts(s.sc)[1]}</code> 開出來的 nginx，首頁會是什麼？`, HOME_OPTS, go, B.run);
    } else go(null);
  }

  function doWrite() {
    if (!s.ctr) return flash('沒有執行中的容器。先按 <strong>docker run</strong>。');
    const c = cfg();
    const f = file('built-at.txt', 'stamp', '0');
    if (c.ro) {
      hit = 'ctr';
      say({ tone: 'bad', cmds: [EXEC_WRITE], html: '寫入失敗：<code>Read-only file system</code>。加了 <code>:ro</code>，容器對這個掛載點只能讀；主機那一邊不受影響。',
        reals: [real('options', 1, '實跑時直接用 docker run 寫入，錯誤相同')] });
      return render();
    }
    let html;
    let reals = [];
    if (c.kind === 'none') {
      put(s.rw, f); hit = 'ctr';
      html = '<code>built-at.txt</code> 寫進了容器的<strong>可寫層</strong>。主機上找不到它，也沒有任何 volume 存著它。';
    } else if (c.kind === 'volume') {
      put(s.vol, f); hit = 'vol';
      html = `寫進 <code>${DST}</code> 就是寫進 volume <code>${c.vol}</code>（實際放在 Docker 管理的 <code>/var/lib/docker/volumes/${c.vol}/_data</code>），和容器的可寫層無關。${c.meant ? '注意：檔案進了 volume <code>site</code>，不是你主機上的 <code>./site</code> 資料夾。' : ''}`;
    } else {
      put(s.host, f); hit = 'host';
      html = `寫進 <code>${DST}</code> 就是直接寫進<strong>主機</strong>的 <code>${c.host}</code>。容器裡的程式以 root 身分寫入，所以主機上這個檔案也屬於 UID 0（root）。`;
      if (s.sc === 'site') reals = [real('bind', 4)];
    }
    say({ cmds: [EXEC_WRITE], html, reals });
    render();
  }

  function doEdit() {
    const c = cfg();
    const hp = c.host || c.meant;
    if (!hp) {
      hit = null;
      say({ html: `這個掛法和主機資料夾沒有關係：你在主機上怎麼改檔案，容器都看不到。${c.kind === 'volume' ? 'volume 裡的檔案要透過掛著它的容器去改。' : '要改容器裡的檔案只能 <code>docker exec</code> 進去改，或重做映像。'}` });
      return render();
    }
    if (s.host === null) return flash(`主機上還沒有 <code>${hp}</code> 這個資料夾。`);
    if (s.madeByDocker) {
      hit = 'host';
      say({ tone: 'bad', html: `<code>${hp}</code> 是 Docker 以 root 身分建立的資料夾（權限 <code>drwxr-xr-x</code>、擁有者 root）：在 Linux 上，你的帳號不能在裡面新增檔案，要加 <code>sudo</code>。路徑打錯時，正確的做法是刪掉這個多出來的資料夾、改正指令再開容器。`,
        reals: [real('options', 2)] });
      return render();
    }
    const had = s.host.some((f) => f.name === 'index.html');
    put(s.host, file('index.html', 'v2', '1000'));
    hit = 'host';
    let html = `在主機上用編輯器${had ? '把' : '新增'} <code>${hp}/index.html</code>${had ? '改成' : '，內容是'} <code>&lt;h1&gt;我的網站 v2（在主機上改的）&lt;/h1&gt;</code>。`;
    let reals = [];
    if (c.meant && s.ran) {
      html += '可是容器掛的是 volume <code>site</code>，不是這個資料夾：<strong>首頁不會變</strong>。少寫 <code>./</code> 最常見的症狀就是「改了檔案，網頁卻沒反應」。';
      if (s.ctr) reals = [real('typo', 2, '錄製時主機的 site/index.html 已經是 v2，容器回的仍是歡迎頁')];
    } else if (s.ctr) {
      html += `不用重啟容器：容器和主機看到的是<strong>同一份檔案</strong>，下一個請求就是新內容。${c.ro ? '<code>:ro</code> 只限制容器，主機這邊照樣可以改。' : ''}按「看首頁」確認。`;
    } else {
      html += c.meant ? '容器還沒開。' : '容器還沒開；開起來之後看到的就是這一份。';
    }
    say({ html, reals });
    render();
  }

  function doCurl() {
    if (!s.ctr) return flash('沒有執行中的容器，連不到 nginx。先按 <strong>docker run</strong>。');
    const r = curlInfo();
    hit = 'ctr';
    say({ tone: r.tone, cmds: [EXEC_CURL], html: r.html, reals: r.reals });
    render();
  }

  function doAgain() {
    if (!s.ctr) return flash('沒有容器可以刪。先按 <strong>docker run</strong>。');
    const had = hasStamp();
    const go = (guess) => {
      const c = cfg();
      const lost = s.rw.length > 0;
      s.ctr = false; s.rw = [];
      startCtr();
      const keep = hasStamp();
      let html; let tone = 'good'; let reals;
      if (c.kind === 'none') {
        html = `容器連同<strong>可寫層</strong>一起刪掉${lost ? '，<code>built-at.txt</code> 也跟著消失' : ''}。新容器從映像重新開始，網頁目錄裡又只有映像原本的兩個檔案。`;
        tone = lost ? 'bad' : null;
        reals = [real('lost', 1), real('lost', 2, '實跑用 alpine：每次都是新容器，log.txt 永遠只有一行')];
        hit = 'ctr';
      } else if (c.kind === 'volume') {
        html = `容器刪掉了，volume <code>${c.vol}</code> <strong>不受影響</strong>：刪容器不會刪具名 volume。新容器掛同一個 volume，${had ? '<code>built-at.txt</code> 還在' : '內容和剛才一樣'}，Docker 也不會再從映像複製一次。${c.meant ? '這個 volume 是少寫 <code>./</code> 多出來的，清理時要另外 <code>docker volume rm site</code>。' : ''}`;
        reals = c.meant ? [real('typo', 4), real('typo', 5)] : [real('volume', 3), real('volume', 4, '實跑用 alpine 與 volume notes：第二個容器看得到第一個寫的那一行')];
        hit = 'vol';
      } else {
        html = `容器刪掉了，主機 <code>${c.host}</code> 裡的檔案本來就在主機上，<strong>一個都沒少</strong>。新容器掛同一個資料夾，看到的還是它們。`;
        reals = s.sc === 'site' ? (had ? [real('bind', 5), real('bind', 6, '注意擁有者：built-at.txt 是 0（root）、index.html 是 1000')] : [real('bind', 5)]) : [];
        hit = 'host';
      }
      if (!had) html = `（容器還沒寫入任何檔案；先按「容器寫入 built-at.txt」再刪，比較看得出差別。）${html}`;
      const verdict = verdictOf(guess, keep ? 'keep' : 'gone', KEEP_OPTS);
      if (variant === 'basic' && had) markDone(s.sc);
      say({ tone, verdict, cmds: ['docker rm -f web', runCmd(s.sc)], html, reals });
      render();
    };
    if (had) ask('先猜：刪掉容器、用同一行指令再開一個新的，新容器裡還看得到 <code>built-at.txt</code> 嗎？', KEEP_OPTS, go, B.again);
    else go(null);
  }

  // ---- 畫面
  const TAG = { img: ['', '映像・唯讀'], rw: ['t-rw', '可寫層'], vol: ['t-vol', 'volume'], host: ['t-host', '主機'] };
  function fileList(files, opts = {}) {
    if (!files.length) return h('div', { class: 'mt-empty' }, opts.emptyText || '（空的）');
    return h('ul', { class: 'mt-files' }, files.map((f) => h('li', {},
      h('code', {}, f.name),
      h('span', { class: 'd' }, DESC[f.what] + (f.copied ? '（從映像複製）' : '')),
      opts.tags && f.from ? h('span', { class: `mt-tag ${TAG[f.from][0]}` }, TAG[f.from][1]) : null,
      opts.owner ? h('span', { class: `o${f.owner === '0' ? ' is-root' : ''}`, title: f.owner === '0' ? '擁有者 root（UID 0）' : `擁有者 UID ${f.owner}` },
        f.owner === '0' ? 'root' : `uid ${f.owner}`) : null)));
  }

  function render() {
    const c = cfg();
    scBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.k === s.sc));
      b.querySelector('.mt-ok').hidden = !meta.done.includes(b.dataset.k);
    });
    const [p0, p1, p2] = runParts(s.sc);
    cmd.textContent = '';
    cmd.append(h('span', { class: 'p' }, '$ '), p0);
    if (p1) cmd.append(h('span', { class: 'm' }, p1));
    cmd.append(p2);

    // 主機、volume。full 版在第一次 docker run（先猜）之前不透露掛載結果，只列出主機上原本有什麼。
    const hp = c.host || c.meant;
    const pre = variant === 'full' && !s.ran;
    const mounted = c.kind === 'bind';
    zHost.className = `mt-zone${hit === 'host' ? ' is-hit' : ''}${pre || (hp && (mounted || c.meant)) ? '' : ' is-off'}`;
    zHost.textContent = '';
    if (pre) {
      zHost.append(h('h4', {}, hp ? `主機資料夾 ${hp}/` : '主機資料夾', h('small', {}, '你的專案目錄裡')),
        !hp ? h('div', { class: 'mt-empty' }, '（這個寫法沒有指名主機資料夾）')
          : s.host === null ? h('div', { class: 'mt-empty' }, '（不存在）')
            : fileList(s.host, { owner: true, emptyText: '（空資料夾）' }));
    } else if (!hp) {
      zHost.append(h('h4', {}, '主機資料夾', h('small', {}, '這個掛法沒用到主機資料夾')),
        h('div', { class: 'mt-empty' }, '容器和主機的檔案系統是隔離的。'));
    } else {
      zHost.append(h('h4', {}, `主機資料夾 ${hp}/`, h('small', {}, mounted ? `→ 容器的網頁目錄${c.ro ? '（唯讀）' : ''}` : '沒有掛進容器')));
      if (c.meant) zHost.append(h('div', { class: 'mt-flag' }, '-v site:… 的 site 被當成 volume 名稱了'));
      if (s.madeByDocker) zHost.append(h('div', { class: 'mt-flag' }, '原本不存在：Docker 自動建立，擁有者 root'));
      zHost.append(s.host === null
        ? h('div', { class: 'mt-empty' }, c.mount ? '（不存在：--mount 不會自動建立）' : '（不存在）')
        : fileList(s.host, { owner: true, emptyText: '（空資料夾）' }));
    }

    const useVol = c.kind === 'volume';
    zVol.className = `mt-zone${hit === 'vol' ? ' is-hit' : ''}${useVol || pre ? '' : ' is-off'}`;
    zVol.textContent = '';
    if (pre) {
      zVol.append(h('h4', {}, 'Docker 管理的 volume', h('small', {}, '按 docker run 之後再看')), h('div', { class: 'mt-empty' }, '—'));
    } else if (!useVol) {
      zVol.append(h('h4', {}, 'Docker 管理的 volume', h('small', {}, '這個掛法沒用到 volume')), h('div', { class: 'mt-empty' }, '—'));
    } else {
      zVol.append(h('h4', {}, `volume ${c.vol}`, h('small', {}, `/var/lib/docker/volumes/${c.vol}/_data`), h('small', {}, '→ 容器的網頁目錄')),
        s.vol ? fileList(s.vol, { owner: true }) : h('div', { class: 'mt-empty' }, '（還不存在：第一次 docker run 時自動建立）'));
    }

    // 容器
    zCtr.className = `mt-zone${hit === 'ctr' ? ' is-hit' : ''}`;
    zCtr.textContent = '';
    zCtr.append(h('h4', {}, s.ctr ? `容器 web（第 ${s.gen} 個，執行中）` : '容器 web',
      h('small', {}, s.ctr ? '映像 nginx:1.31＋自己的可寫層' : (s.gen ? '（已刪除）' : '（還沒建立：按 docker run）'))));
    if (s.ctr) {
      zCtr.append(h('div', { class: 'mt-sub' }, `容器看到的 ${DST}`), fileList(view(), { tags: true, emptyText: '（空目錄）' }));
      if (c.kind !== 'none') {
        zCtr.append(h('div', { class: 'mt-hidden' }, '被掛載點蓋住、看不到：映像原本的 ', h('s', {}, 'index.html'), '、', h('s', {}, '50x.html')));
      }
      zCtr.append(h('div', { class: 'mt-sub' }, '可寫層'),
        fileList(s.rw, { emptyText: c.kind === 'none' ? '（空的）' : '（空的：寫進這個路徑的東西都進了掛載點）' }));
    }

    foot.textContent = '';
    foot.append(
      h('span', {}, '你的預測：猜對 ', h('strong', {}, String(meta.ok)), '／', h('strong', {}, String(meta.n))),
      h('span', {}, `試過的${variant === 'full' ? '寫法' : '掛法'}：`, h('strong', {}, String(meta.done.length)), '／', h('strong', {}, String(IDS.length))));
    hit = null;
    ctx.state.set('s', s);
    ctx.state.set('meta', meta);
  }

  function setScenario(id) {
    cancelAsk();
    s = fresh(id);
    hit = null;
    say({ html: variant === 'full'
      ? `${TIPS.full[id]}按 <strong>docker run</strong> 之前，先預測首頁會是什麼。`
      : TIPS.basic[id] });
    render();
  }

  scBtns.forEach((b) => b.addEventListener('click', () => setScenario(b.dataset.k), { signal: ctx.signal }));
  B.run.addEventListener('click', doRun, { signal: ctx.signal });
  B.write.addEventListener('click', doWrite, { signal: ctx.signal });
  B.edit.addEventListener('click', doEdit, { signal: ctx.signal });
  B.curl.addEventListener('click', doCurl, { signal: ctx.signal });
  B.again.addEventListener('click', doAgain, { signal: ctx.signal });
  B.reset.addEventListener('click', () => setScenario(s.sc), { signal: ctx.signal });

  if (restored) {
    say({ html: '接續你上次的狀態。切換上面的情境或按「重來」會從頭開始。' });
    render();
  } else {
    setScenario(IDS[0]);
  }
}
