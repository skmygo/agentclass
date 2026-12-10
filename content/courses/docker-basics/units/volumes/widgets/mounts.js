// 「資料去哪了」：同一個 nginx 容器，三種掛法（不掛／具名 volume／bind mount），
// 看容器寫入的檔案、主機上改的檔案各自落在哪一區，刪掉容器再開一個新的，哪些還在。
// 規則對照實跑紀錄：empty-mount.json（空資料夾蓋住映像內容→403；空 volume 先複製映像內容→200）、
// bind.json（主機改檔立即生效、容器 root 寫的檔案在主機上屬於 UID 0）、volume.json、lost.json、typo.json。
// 對得上實跑的情境會直接顯示那一步的指令與輸出（用 ctx.runs 讀）。

const CSS = `
.mt { display: grid; gap: .75rem; font-size: .92rem; }
.mt-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.mt-row .ac-btn { min-height: 36px; font-size: .82rem; }
.mt-mode .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.mt-acts .ac-btn { font-family: var(--ac-font-mono); }
.mt-opt { display: inline-flex; gap: .45rem; align-items: center; min-height: 36px; font-size: .86rem; color: var(--ac-fg-muted); cursor: pointer; }
.mt-opt input { width: 1.05rem; height: 1.05rem; accent-color: var(--ac-accent); }
.mt-opt.is-off { opacity: .55; cursor: default; }
.mt-cmd { margin: 0; padding: .45rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .8rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.mt-cmd span { color: var(--ac-term-prompt); }
.mt-zones { display: grid; gap: .5rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 660px) { .mt-zones { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.mt-zone { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; display: grid; gap: .35rem; align-content: start; min-width: 0; background: var(--ac-surface); }
.mt-anim .mt-zone { transition: border-color .35s, background-color .35s; }
.mt-zone.is-hit { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.mt-zone.is-off { opacity: .6; }
.mt-zone h4 { margin: 0; font-size: .88rem; }
.mt-zone h4 small { display: block; font-weight: 400; font-family: var(--ac-font-mono); font-size: .75rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.mt-files { list-style: none; margin: 0; padding: 0; display: grid; gap: .25rem; }
.mt-files li { display: flex; flex-wrap: wrap; gap: .2rem .45rem; align-items: baseline; font-size: .8rem; padding: .2rem .35rem; border-radius: 5px; background: var(--ac-surface-2); }
.mt-files li code { font-size: .78rem; }
.mt-files li .d { color: var(--ac-fg-muted); font-size: .76rem; overflow-wrap: anywhere; }
.mt-files li .o { margin-left: auto; font-family: var(--ac-font-mono); font-size: .72rem; color: var(--ac-fg-muted); }
.mt-files li .o.is-root { color: var(--ac-danger); font-weight: 600; }
.mt-empty { font-size: .8rem; color: var(--ac-fg-subtle); }
.mt-sub { font-size: .76rem; font-weight: 600; color: var(--ac-fg-muted); margin-top: .2rem; }
.mt-tag { display: inline-block; padding: 0 .35rem; border-radius: 4px; font-size: .7rem; border: 1px solid var(--ac-border); color: var(--ac-fg-muted); }
.mt-tag.t-img { border-color: var(--ac-border-strong); }
.mt-tag.t-rw { border-color: var(--ac-warn); color: var(--ac-warn); }
.mt-tag.t-vol { border-color: var(--ac-info); color: var(--ac-info); }
.mt-tag.t-host { border-color: var(--ac-ok); color: var(--ac-ok); }
.mt-hidden { font-size: .76rem; color: var(--ac-fg-subtle); text-decoration: line-through; }
.mt-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.mt-note.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.mt-note.is-good { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.mt-real { display: grid; gap: .25rem; }
.mt-real b { font-size: .78rem; color: var(--ac-fg-muted); font-weight: 600; }
.mt-real pre { margin: 0; padding: .45rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-family: var(--ac-font-mono); font-size: .78rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.mt-real pre .p { color: var(--ac-term-prompt); }
`;

const DESC = {
  welcome: 'nginx 歡迎頁',
  err: '錯誤頁',
  v1: '<h1>我的網站 v1</h1>',
  v2: '<h1>我的網站 v2（在主機上改的）</h1>',
  stamp: '容器裡 date 寫的時間',
};
const IMG_FILES = [{ name: '50x.html', what: 'err', owner: '0' }, { name: 'index.html', what: 'welcome', owner: '0' }];
const MODES = {
  none: { label: '不掛', opt: null },
  volume: { label: '具名 volume', opt: 'volume 一開始是空的（全新建立）' },
  bind: { label: 'bind mount', opt: '主機資料夾是空的（改用 ./empty）' },
};

export async function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));

  const R = {};
  await Promise.all(['bind', 'empty-mount', 'typo', 'lost', 'volume'].map(async (n) => {
    try { R[n] = await ctx.runs(n); } catch { R[n] = null; }
  }));

  let s = fresh('none', false);
  const saved = ctx.state.get('s', null);
  if (saved && MODES[saved.mode] && Array.isArray(saved.host)) s = saved;

  function fresh(mode, empty) {
    return {
      mode, empty,
      host: mode === 'bind' && !empty ? [{ name: 'index.html', what: 'v1', owner: '1000' }] : [],
      vol: mode === 'volume' && !empty ? [{ name: 'index.html', what: 'v1', owner: '0' }] : null,
      ctr: null,
      hit: null,
    };
  }

  // ---- 版面
  const modeBtns = Object.entries(MODES).map(([k, m]) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-k': k }, m.label));
  const emptyBox = h('input', { type: 'checkbox' });
  const emptyText = h('span', {});
  const emptyLabel = h('label', { class: 'mt-opt' }, emptyBox, emptyText);
  const cmd = h('pre', { class: 'mt-cmd', 'aria-label': '目前情境的 docker run 指令' });
  const B = {
    run: h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, 'docker run'),
    write: h('button', { type: 'button', class: 'ac-btn' }, '容器寫入 built-at.txt'),
    edit: h('button', { type: 'button', class: 'ac-btn' }, '在主機改 index.html'),
    curl: h('button', { type: 'button', class: 'ac-btn' }, '看首頁（curl）'),
    rm: h('button', { type: 'button', class: 'ac-btn' }, 'docker rm -f web'),
    reset: h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重來'),
  };
  const zHost = h('section', { class: 'mt-zone', 'aria-label': '主機資料夾' });
  const zVol = h('section', { class: 'mt-zone', 'aria-label': 'Docker 管理的 volume' });
  const zCtr = h('section', { class: 'mt-zone', 'aria-label': '容器' });
  const note = h('div', { class: 'mt-note', 'aria-live': 'polite' });

  el.append(h('div', { class: `mt${ctx.reducedMotion ? '' : ' mt-anim'}` },
    h('div', { class: 'mt-row mt-mode', role: 'group', 'aria-label': '掛載方式' }, h('span', { class: 'mt-empty' }, '掛載方式：'), modeBtns),
    h('div', { class: 'mt-row' }, emptyLabel),
    cmd,
    h('div', { class: 'mt-row mt-acts', role: 'group', 'aria-label': '動作' }, Object.values(B)),
    h('div', { class: 'mt-zones' }, zHost, zVol, zCtr),
    note));

  // ---- 小工具
  const srcName = () => (s.mode === 'bind' ? (s.empty ? './empty' : './site') : 'data');
  const runCmd = () => {
    if (s.mode === 'none') return 'docker run -d --name web nginx:1.31';
    return `docker run -d --name web -v ${srcName()}:/usr/share/nginx/html nginx:1.31`;
  };
  const put = (list, f) => { const i = list.findIndex((x) => x.name === f.name); if (i >= 0) list[i] = f; else list.push(f); list.sort((a, b) => a.name.localeCompare(b.name)); };
  function view() {
    if (s.mode === 'volume') return (s.vol || []).map((f) => ({ ...f, from: 'vol' }));
    if (s.mode === 'bind') return s.host.map((f) => ({ ...f, from: 'host' }));
    const out = IMG_FILES.map((f) => ({ ...f, from: 'img' }));
    for (const f of s.ctr ? s.ctr.rw : []) { const i = out.findIndex((x) => x.name === f.name); const v = { ...f, from: 'rw' }; if (i >= 0) out[i] = v; else out.push(v); }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  function step(run, n) {
    const r = R[run];
    const st = r && r.steps && r.steps[n - 1];
    if (!st) return null;
    return { run, n, cmd: st.cmd, out: st.output };
  }
  function say(html, tone, reals = []) {
    note.className = `mt-note${tone ? ` is-${tone}` : ''}`;
    note.innerHTML = html;
    const ok = reals.filter(Boolean);
    if (ok.length) {
      const box = h('div', { class: 'mt-real' });
      for (const r of ok) {
        box.append(h('b', {}, `對照實跑：runs/${r.run}.json 第 ${r.n} 步`),
          h('pre', {}, h('span', { class: 'p' }, `$ ${r.cmd}\n`), r.out.trim() ? r.out.replace(/\n+$/, '') : '（沒有輸出）'));
      }
      note.append(box);
    }
  }

  // ---- 動作
  function doRun() {
    if (s.ctr) { s.hit = 'ctr'; say('已經有一個叫 <code>web</code> 的容器了，名稱不能重複（第 2 單元的名稱衝突）。先 <code>docker rm -f web</code> 再開新的。', 'bad'); return render(); }
    s.ctr = { rw: [] };
    if (s.mode === 'none') {
      s.hit = 'ctr';
      say('容器開好了。沒有掛任何東西：容器看到的 <code>/usr/share/nginx/html</code> 就是映像裡的兩個檔案，之後寫入的東西都會落在容器自己的<strong>可寫層</strong>。');
    } else if (s.mode === 'volume') {
      s.hit = 'vol';
      if (!s.vol || s.vol.length === 0) {
        s.vol = IMG_FILES.map((f) => ({ ...f, copied: true }));
        say('volume <code>data</code> 不存在，Docker 自動建立一個空的；因為它是<strong>空的</strong>，掛上去之前 Docker 先把映像在 <code>/usr/share/nginx/html</code> 的檔案<strong>複製進 volume</strong>。所以容器裡看得到 <code>index.html</code>、<code>50x.html</code>。', 'good', [step('empty-mount', 5), step('empty-mount', 6)]);
      } else {
        say('volume <code>data</code> 裡已經有檔案，Docker <strong>不會</strong>再複製映像的內容，容器直接看到 volume 裡原有的東西（這個情境沒有錄實跑，依同樣的規則推算）。');
      }
    } else {
      s.hit = 'host';
      if (!s.host.length) {
        say('主機的 <code>./empty</code> 是空資料夾，bind mount 直接把它接到 <code>/usr/share/nginx/html</code>：映像原本在那裡的檔案被<strong>蓋住</strong>看不到，Docker 也<strong>不會</strong>幫你複製任何東西。容器裡的網頁目錄是空的。', 'bad', [step('empty-mount', 1), step('empty-mount', 2)]);
      } else {
        say('主機的 <code>./site</code> 直接接進容器：容器看到的就是主機資料夾裡的檔案，映像原本的 <code>index.html</code> 被蓋住看不到。', null, [step('bind', 1)]);
      }
    }
    render();
  }

  function doWrite() {
    if (!s.ctr) { say('沒有執行中的容器。先按 <strong>docker run</strong>。', 'bad'); return; }
    const f = { name: 'built-at.txt', what: 'stamp', owner: '0' };
    if (s.mode === 'none') {
      put(s.ctr.rw, f); s.hit = 'ctr';
      say('<code>built-at.txt</code> 寫進了容器的<strong>可寫層</strong>。主機上找不到它，也沒有任何 volume 存著它——它的命運和這個容器綁在一起。');
    } else if (s.mode === 'volume') {
      put(s.vol, f); s.hit = 'vol';
      say('寫進 <code>/usr/share/nginx/html</code> 就是寫進 volume <code>data</code>，實際存放在 Docker 管理的 <code>/var/lib/docker/volumes/data/_data</code>，和容器的可寫層無關。');
    } else {
      put(s.host, f); s.hit = 'host';
      say('寫進 <code>/usr/share/nginx/html</code> 就是直接寫進<strong>主機</strong>的資料夾。注意擁有者：容器裡的程式以 root 身分寫入，主機上這個檔案也屬於 UID 0（root），之後你在主機上想改它會被擋。', null, [step('bind', 4)]);
    }
    render();
  }

  function doEdit() {
    if (s.mode !== 'bind') {
      s.hit = 'host';
      say(`這個掛法和主機資料夾沒有任何關係：你在主機上怎麼改 <code>site/index.html</code>，容器都看不到。${s.mode === 'volume' ? 'volume 的內容要透過容器（或掛同一個 volume 的另一個容器）去改。' : '要改容器裡的檔案只能 <code>docker exec</code> 進去改，或重做映像。'}`);
      return render();
    }
    const had = s.host.some((f) => f.name === 'index.html');
    put(s.host, { name: 'index.html', what: 'v2', owner: '1000' });
    s.hit = 'host';
    say(`在主機上用編輯器${had ? '把' : '新增'} <code>${srcName()}/index.html</code>${had ? '改成' : '，內容是'} <code>${DESC.v2.replace(/</g, '&lt;')}</code>。不用重啟容器——容器和主機看到的是<strong>同一份檔案</strong>，下一次請求就是新內容。`);
    render();
  }

  function doCurl() {
    if (!s.ctr) { say('沒有執行中的容器，連不到 nginx。先按 <strong>docker run</strong>。', 'bad'); return; }
    s.hit = 'ctr';
    const idx = view().find((f) => f.name === 'index.html');
    if (!idx) {
      say('<strong>403 Forbidden</strong>：網頁目錄裡沒有 <code>index.html</code>，nginx 又不允許列出目錄內容。', 'bad', [step('empty-mount', 3), step('empty-mount', 4)]);
    } else if (idx.what === 'welcome') {
      const reals = s.mode === 'volume' ? [step('empty-mount', 7), step('typo', 2)] : [];
      say(`<strong>200</strong>，nginx 歡迎頁（<code>Welcome to nginx!</code>）。${s.mode === 'volume' ? '檔案是建立 volume 時從映像複製進來的那份。' : '來自映像的唯讀層（第 1 單元有實跑）。'}`, 'good', reals);
    } else if (idx.what === 'v1') {
      say('<strong>200</strong>，你自己的頁面 <code>&lt;h1&gt;我的網站 v1&lt;/h1&gt;</code>。', 'good', s.mode === 'bind' ? [step('bind', 2)] : []);
    } else {
      say('<strong>200</strong>，在主機上改過的 v2，容器沒有重啟就看到了。', 'good', s.mode === 'bind' && !s.empty ? [step('bind', 3)] : []);
    }
    render();
  }

  function doRm() {
    if (!s.ctr) { say('沒有容器可以刪。', 'bad'); return; }
    const lost = s.ctr.rw.length;
    s.ctr = null;
    if (s.mode === 'none') {
      s.hit = 'ctr';
      say(`容器連同可寫層一起刪掉${lost ? '：<strong><code>built-at.txt</code> 永遠不見了</strong>' : ''}。再開一個新容器，看到的又是映像原本的樣子。`, lost ? 'bad' : null, lost ? [step('lost', 1), step('lost', 2)] : []);
    } else if (s.mode === 'volume') {
      s.hit = 'vol';
      say('容器刪掉了，volume <code>data</code> <strong>不受影響</strong>：刪容器不會刪具名 volume。再 <code>docker run</code> 掛同一個 volume，資料都還在。', 'good', [step('volume', 3), step('volume', 4)]);
    } else {
      s.hit = 'host';
      say('容器刪掉了，主機資料夾裡的檔案本來就在主機上，<strong>一個都沒少</strong>。', 'good', s.host.some((f) => f.name === 'built-at.txt') && !s.empty ? [step('bind', 5), step('bind', 6)] : [step('bind', 5)]);
    }
    render();
  }

  // ---- 畫面
  function fileList(files, opts = {}) {
    if (!files.length) return h('div', { class: 'mt-empty' }, opts.emptyText || '（空的）');
    const TAG = { img: ['t-img', '映像・唯讀'], rw: ['t-rw', '可寫層'], vol: ['t-vol', 'volume'], host: ['t-host', '主機'] };
    return h('ul', { class: 'mt-files' }, files.map((f) => h('li', {},
      h('code', {}, f.name),
      h('span', { class: 'd' }, DESC[f.what] + (f.copied ? '（從映像複製）' : '')),
      opts.tags && f.from ? h('span', { class: `mt-tag ${TAG[f.from][0]}` }, TAG[f.from][1]) : null,
      opts.owner ? h('span', { class: `o${f.owner === '0' ? ' is-root' : ''}`, title: f.owner === '0' ? '擁有者 root（UID 0）' : `擁有者 UID ${f.owner}` }, f.owner === '0' ? 'root' : `uid ${f.owner}`) : null)));
  }

  function render() {
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === s.mode)));
    const opt = MODES[s.mode].opt;
    emptyBox.disabled = !opt;
    emptyBox.checked = !!opt && s.empty;
    emptyText.textContent = opt || '（不掛載時沒有「來源」）';
    emptyLabel.classList.toggle('is-off', !opt);
    cmd.textContent = '';
    cmd.append(h('span', {}, '$ '), runCmd());

    // 主機
    const useHost = s.mode === 'bind';
    zHost.className = `mt-zone${s.hit === 'host' ? ' is-hit' : ''}${useHost ? '' : ' is-off'}`;
    zHost.textContent = '';
    zHost.append(h('h4', {}, '主機資料夾', h('small', {}, useHost ? `${srcName()}/（你的專案目錄裡）` : './site/（這個掛法沒用到）')),
      useHost ? fileList(s.host, { owner: true, emptyText: '（空資料夾）' }) : h('div', { class: 'mt-empty' }, '容器和主機的檔案系統是隔離的。'));

    // volume
    const useVol = s.mode === 'volume';
    zVol.className = `mt-zone${s.hit === 'vol' ? ' is-hit' : ''}${useVol ? '' : ' is-off'}`;
    zVol.textContent = '';
    zVol.append(h('h4', {}, 'Docker 管理的 volume', h('small', {}, useVol ? '/var/lib/docker/volumes/data/_data' : '（這個掛法沒用到 volume）')),
      useVol ? (s.vol ? fileList(s.vol, { owner: true }) : h('div', { class: 'mt-empty' }, '（volume data 還不存在：第一次 docker run 時自動建立）')) : h('div', { class: 'mt-empty' }, '—'));

    // 容器
    zCtr.className = `mt-zone${s.hit === 'ctr' ? ' is-hit' : ''}`;
    zCtr.textContent = '';
    zCtr.append(h('h4', {}, s.ctr ? '容器 web（執行中）' : '容器 web', h('small', {}, s.ctr ? '映像 nginx:1.31 + 可寫層' : '（不存在：按 docker run）')));
    if (s.ctr) {
      zCtr.append(h('div', { class: 'mt-sub' }, '容器看到的 /usr/share/nginx/html'), fileList(view(), { tags: true, emptyText: '（空目錄）' }));
      if (s.mode !== 'none') zCtr.append(h('div', { class: 'mt-hidden' }, '映像原本的 index.html、50x.html（被掛載蓋住）'));
      zCtr.append(h('div', { class: 'mt-sub' }, '可寫層'), fileList(s.ctr.rw, { emptyText: s.mode === 'none' ? '（空的）' : '（空的：這個路徑的寫入都進了掛載點）' }));
    }
    ctx.state.set('s', { ...s, hit: null });
  }

  function setMode(mode, empty) {
    s = fresh(mode, empty);
    const tip = {
      none: '不掛任何東西：先 <strong>docker run</strong>、<strong>容器寫入</strong>，再 <strong>docker rm -f</strong>、重新 <strong>docker run</strong>，看檔案還在不在。',
      volume: s.empty
        ? '全新的空 volume：按 <strong>docker run</strong>，注意 volume 區多了什麼。接著寫入、刪容器、再開一個，看資料還在不在。'
        : '這個 volume 之前已經存了一份你的 <code>index.html</code>：按 <strong>docker run</strong> 再看首頁。',
      bind: s.empty
        ? '把空資料夾 <code>./empty</code> 掛上去：按 <strong>docker run</strong> 再看首頁，然後試試在主機上新增 <code>index.html</code>。'
        : '把 <code>./site</code> 掛上去：按 <strong>docker run</strong>、看首頁、在主機改檔案再看一次首頁，最後讓容器寫一個檔案看擁有者。',
    }[mode];
    say(tip);
    render();
  }

  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.k, false), { signal: ctx.signal }));
  emptyBox.addEventListener('change', () => setMode(s.mode, emptyBox.checked), { signal: ctx.signal });
  B.run.addEventListener('click', doRun, { signal: ctx.signal });
  B.write.addEventListener('click', doWrite, { signal: ctx.signal });
  B.edit.addEventListener('click', doEdit, { signal: ctx.signal });
  B.curl.addEventListener('click', doCurl, { signal: ctx.signal });
  B.rm.addEventListener('click', doRm, { signal: ctx.signal });
  B.reset.addEventListener('click', () => setMode(s.mode, s.empty), { signal: ctx.signal });

  if (saved && MODES[saved.mode] && Array.isArray(saved.host)) {
    say('接續你上次的狀態。切換掛載方式或按「重來」會從頭開始。');
    render();
  } else {
    setMode('none', false);
  }
}
