// 先猜再敲門：五張情境卡，讀者先猜 curl 會拿到什麼，再按「敲門」看結果與解說；最後一格輸入自己的名字看那句招呼。
// 第 1、2、4 張的結果逐字取自素材的操作紀錄（第 4、5 步）；第 3、5 張與「換成你的名字」是照 app.py 推得，畫面上明寫沒有實際跑過。
// 改內容時，unit.md 裡的替代說明與測驗要一起對。

const HELLO = '{"message":"Hello from Flask!"}';
const AMY = '{"reply":"Hi, Amy! Nice to meet you."}';
const FRIEND = '{"reply":"Hi, friend! Nice to meet you."}';
const NOCONN = '連不上（Couldn\'t connect to server）';

const CARDS = [
  {
    id: 'home',
    state: '伺服器開著（第 4 步放到背景之後）',
    cmd: 'curl 127.0.0.1:8800/',
    options: [HELLO, AMY, NOCONN],
    answer: 0,
    source: { kind: 'record', label: '操作紀錄第 4 步的輸出' },
    result: HELLO,
    explain: '網址最後只有一個 /，是首頁。app.py 裡首頁交給 home 那一段，它回那句歡迎詞。',
  },
  {
    id: 'amy',
    state: '伺服器開著',
    cmd: 'curl "127.0.0.1:8800/hello?name=Amy"',
    options: [FRIEND, AMY, HELLO],
    answer: 1,
    source: { kind: 'record', label: '操作紀錄第 4 步的輸出' },
    result: AMY,
    explain: '網址是 /hello，交給 hello 那一段；問號後面的 name=Amy 就是帶過去的名字，它把 Amy 放進招呼裡。',
  },
  {
    id: 'noname',
    state: '伺服器開著',
    cmd: 'curl "127.0.0.1:8800/hello"',
    options: ['{"reply":"Hi, ! Nice to meet you."}', NOCONN, FRIEND],
    answer: 2,
    source: { kind: 'inferred', label: '照 app.py 推得，這一條我們沒有實際跑過' },
    result: FRIEND,
    explain: '網址沒有帶名字。app.py 讀名字時寫了「沒帶就用 friend」，所以招呼的是 friend。伺服器開著，所以不會連不上。',
  },
  {
    id: 'stopped',
    state: '伺服器已經關掉（第 5 步 kill %1 之後）',
    cmd: 'curl 127.0.0.1:8800/',
    options: [HELLO, '什麼都沒印出來，畫面空白', NOCONN],
    answer: 2,
    source: { kind: 'record', label: '操作紀錄第 5 步的輸出（最後一行）' },
    result: "curl: (7) Failed to connect to 127.0.0.1 port 8800 after 0 ms: Couldn't connect to server",
    explain: '8800 這個埠上已經沒有程式在等，curl 敲門沒人應，就說連不上。看到這句，先確認伺服器還開著。',
  },
  {
    id: 'wrongport',
    state: '伺服器開著，可是埠號打成 8880',
    cmd: 'curl 127.0.0.1:8880/',
    options: [HELLO, NOCONN, FRIEND],
    answer: 1,
    source: { kind: 'inferred', label: '照 app.py 推得，這一條我們沒有實際跑過' },
    result: '一樣是連不上（Couldn\'t connect to server），只是訊息裡的埠號是 8880。',
    explain: '伺服器在 8800 等，你去敲 8880 的門，那裡沒有程式。所以連不上不一定是伺服器沒開，也可能是網址打錯：兩個都要查。',
  },
];

const CSS = `
.kn { display: grid; gap: .8rem; }
.kn-muted { color: var(--ac-fg-muted); font-size: .9em; margin: 0; }
.kn-score { font-weight: 600; margin: 0; }
.kn-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; background: var(--ac-surface); display: grid; gap: .55rem; }
.kn-card h4 { margin: 0; font-size: 1em; }
.kn-state { margin: 0; color: var(--ac-fg-muted); font-size: .92em; }
.kn-cmd { margin: 0; font-family: var(--ac-font-mono); font-size: .9em; padding: .4rem .55rem; border-radius: var(--ac-radius-sm); background: var(--ac-code-bg, var(--ac-bg)); border: 1px solid var(--ac-border); overflow-wrap: anywhere; }
.kn-q { margin: 0; font-size: .92em; }
.kn-opts { display: grid; gap: .35rem; }
.kn-opt { text-align: left; min-height: 2.4rem; font-family: var(--ac-font-mono); font-size: .88em; overflow-wrap: anywhere; white-space: normal; justify-content: flex-start; }
.kn-opt[aria-pressed="true"] { border-color: var(--ac-accent); box-shadow: inset 3px 0 0 var(--ac-accent); }
.kn-opt[data-right="true"] { border-color: var(--ac-ok); }
.kn-row { display: flex; gap: .5rem; flex-wrap: wrap; }
.kn-row .ac-btn { min-height: 2.4rem; }
.kn-out { display: grid; gap: .35rem; padding: .6rem .7rem; border-radius: var(--ac-radius-sm); }
.kn-out[hidden] { display: none; }
.kn-out[data-tone="ok"] { background: var(--ac-ok-soft); }
.kn-out[data-tone="bad"] { background: var(--ac-danger-soft); }
.kn-out p { margin: 0; }
.kn-src { font-size: .85em; color: var(--ac-fg-muted); }
.kn-res { margin: 0; font-family: var(--ac-font-mono); font-size: .88em; padding: .35rem .5rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); border: 1px solid var(--ac-border); overflow-wrap: anywhere; white-space: pre-wrap; }
.kn-res[data-kind="inferred"] { border-style: dashed; }
.kn-name { display: grid; gap: .45rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; }
.kn-name label { font-weight: 600; }
.kn-name input { font: inherit; font-size: 1rem; min-height: 2.4rem; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); max-width: 100%; }
`;

const NAME_RE = /^[A-Za-z0-9]{1,20}$/;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('knock', {
    default: { picks: {}, open: {}, name: 'Amy' },
    validate: (v) => v && typeof v.picks === 'object' && typeof v.open === 'object' && typeof v.name === 'string',
    version: 1,
  });

  const score = h('p', { class: 'kn-score', 'aria-live': 'polite' });
  const views = CARDS.map((c, idx) => {
    const optBtns = c.options.map((o, i) => h('button', {
      type: 'button', class: 'ac-btn kn-opt',
      onclick: () => { const s = store.get(); if (s.open[c.id]) return; s.picks[c.id] = i; store.set(s); render(); },
    }, o));
    const knock = h('button', {
      type: 'button', class: 'ac-btn ac-btn--primary',
      onclick: () => { const s = store.get(); s.open[c.id] = true; store.set(s); render(); out.focus(); },
    }, '敲門');
    const out = h('div', { class: 'kn-out', tabindex: '-1', hidden: true });
    const card = h('div', { class: 'kn-card' },
      h('h4', {}, `第 ${idx + 1} 張`),
      h('p', { class: 'kn-state' }, c.state),
      h('p', { class: 'kn-cmd', 'aria-label': '指令' }, c.cmd),
      h('p', { class: 'kn-q' }, '你猜會拿到什麼？先選一個，再按「敲門」。'),
      h('div', { class: 'kn-opts', role: 'group', 'aria-label': `第 ${idx + 1} 張的選項` }, optBtns),
      h('div', { class: 'kn-row' }, knock),
      out);
    return { c, card, optBtns, knock, out };
  });

  const nameInput = h('input', { type: 'text', id: `kn-name-${Math.random().toString(36).slice(2, 8)}`, maxlength: '20', autocomplete: 'off', spellcheck: 'false' });
  const nameCmd = h('p', { class: 'kn-cmd', 'aria-label': '指令' });
  const nameOut = h('p', { class: 'kn-res', 'data-kind': 'inferred', 'aria-live': 'polite' });
  nameInput.addEventListener('input', () => { const s = store.get(); s.name = nameInput.value; store.set(s); renderName(); }, { signal: ctx.signal });
  const nameBox = h('div', { class: 'kn-name' },
    h('label', { for: nameInput.id }, '換成你的名字（英文字母或數字）'),
    nameInput, nameCmd,
    h('p', { class: 'kn-src' }, '伺服器開著時會拿到（照 app.py 推得，不是操作紀錄）：'),
    nameOut);

  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); views[0].optBtns[0].focus(); } }, '全部重來');

  el.append(h('div', { class: 'kn' },
    h('p', { class: 'kn-muted' }, '每一張卡都是你在終端機打的一行 curl。框線是實線的結果取自操作紀錄；虛線的是照 app.py 推得、我們沒有實際跑過的。'),
    score, views.map((v) => v.card), nameBox, h('div', {}, reset)));

  function render() {
    const s = store.get();
    let done = 0; let right = 0;
    for (const v of views) {
      const { c } = v;
      const pick = s.picks[c.id];
      const open = !!s.open[c.id];
      v.optBtns.forEach((b, i) => {
        b.setAttribute('aria-pressed', String(pick === i));
        b.disabled = open;
        if (open && i === c.answer) b.dataset.right = 'true'; else delete b.dataset.right;
      });
      v.knock.disabled = open || pick === undefined;
      v.out.hidden = !open;
      if (!open) { v.out.replaceChildren(); continue; }
      done += 1;
      const ok = pick === c.answer;
      if (ok) right += 1;
      v.out.dataset.tone = ok ? 'ok' : 'bad';
      v.out.replaceChildren(
        h('p', {}, h('strong', {}, ok ? '猜中了。' : '沒猜中。'), ok ? '' : `會拿到的是：${c.options[c.answer]}`),
        h('p', { class: 'kn-src' }, c.source.label),
        h('p', { class: 'kn-res', 'data-kind': c.source.kind }, c.result),
        h('p', {}, c.explain));
    }
    score.textContent = done ? `已敲門 ${done}／${CARDS.length} 張，猜中 ${right} 張` : `共 ${CARDS.length} 張，還沒敲門`;
    if (nameInput.value !== s.name) nameInput.value = s.name;
    renderName();
  }

  function renderName() {
    const v = nameInput.value.trim();
    if (!v) {
      nameCmd.textContent = 'curl "127.0.0.1:8800/hello"';
      nameOut.textContent = `${FRIEND}（沒帶名字，所以用 friend）`;
    } else if (!NAME_RE.test(v)) {
      nameCmd.textContent = '（請只用英文字母或數字，最多 20 個）';
      nameOut.textContent = '名字裡有空白、中文或符號時，網址要另外轉換才能送，這裡先不示範。';
    } else {
      nameCmd.textContent = `curl "127.0.0.1:8800/hello?name=${v}"`;
      nameOut.textContent = `{"reply":"Hi, ${v}! Nice to meet you."}`;
    }
  }

  render();
}
