// 「更短證明計算器」：貼上 Lean 證明，去掉註解（-- 到行尾、/- … -/ 可巢狀）與所有空白後數字元，
// 再和原證明長度比較兩道門檻：短 5%（新 ≤ 舊×0.95）且短 20 字元（新 ≤ 舊−20）。
// 計算規則和單元 assets/prooflen.py 一致（本課自製的示意計算；官方以 tools/oma.sh check 印出的 shorter <新> <舊> 為準）。
// 小圖：橫軸原證明長度 0–1000，縱軸「至少要短幾字元」，兩條門檻線在 400 交會；滑桿移動目前位置。

// 2026-12-14 實作紀錄送出的證明（assets/short.lean，原文 116 字元、去掉空白後 105）
const RECORD_SRC = 'import OMAReductions.R_mo_458116_R1\n\ntheorem OMA.solution : OMA.R_mo_458116_R1.H1 :=\n  OMA.R_mo_458116_R1.proved_H1\n';
// 沙盒實跑第 3 步的「加上註解」版本（原文 198 字元、去掉註解與空白後還是 105）
const COMMENTED_SRC = '-- 更短證明：reduction 檔已經證明了 H1，直接引用\nimport OMAReductions.R_mo_458116_R1\n\n'
  + '/- 原本 main 上的證明把 H1 重新證明了一遍（5016 字元） -/\ntheorem OMA.solution : OMA.R_mo_458116_R1.H1 :=\n'
  + '  OMA.R_mo_458116_R1.proved_H1  -- 一行就夠\n';

// 和 Python 的 \s（str 模式）一致：Unicode 空白，含 \x1c–\x1f、\x85，不含 U+FEFF（JS 的 \s 剛好相反）
const WS = /[\t\n\v\f\r \x1c-\x1f\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/;
const MAX_SRC = 200000;

/** 逐字（code point）分類：k＝留下、c＝註解、w＝空白。規則與 prooflen.py 的 strip_comments 相同。 */
export function analyze(src) {
  const ch = Array.from(src);
  const n = ch.length;
  const kind = new Array(n);
  const at = (i, a, b) => ch[i] === a && ch[i + 1] === b;
  let i = 0;
  let depth = 0;
  while (i < n) {
    if (at(i, '/', '-')) { depth += 1; kind[i] = 'c'; kind[i + 1] = 'c'; i += 2; continue; }
    if (depth && at(i, '-', '/')) { depth -= 1; kind[i] = 'c'; kind[i + 1] = 'c'; i += 2; continue; }
    if (depth) { kind[i] = 'c'; i += 1; continue; }
    if (at(i, '-', '-')) { while (i < n && ch[i] !== '\n') { kind[i] = 'c'; i += 1; } continue; }
    kind[i] = WS.test(ch[i]) ? 'w' : 'k';
    i += 1;
  }
  let c = 0;
  let w = 0;
  for (const k of kind) { if (k === 'c') c += 1; else if (k === 'w') w += 1; }
  return { ch, kind, total: n, afterComments: n - c, final: n - c - w, unclosed: depth > 0 };
}

/** 兩道門檻（整數運算，避免浮點誤差） */
export function judge(newLen, oldLen) {
  const pass5 = newLen * 100 <= oldLen * 95;
  const pass20 = newLen <= oldLen - 20;
  const max5 = Math.floor((oldLen * 95) / 100);
  const max20 = oldLen - 20;
  const maxOk = Math.min(max5, max20);            // 新證明最多幾字元
  const need = oldLen - maxOk;                    // 至少要短幾字元
  return { pass5, pass20, ok: pass5 && pass20, max5, max20, maxOk, need,
    lim5: fmtNum((oldLen * 95) / 100), lim20: max20, saved: oldLen - newLen, pct: ((oldLen - newLen) / oldLen) * 100 };
}
function fmtNum(x) { return String(Number(x.toFixed(4))); }

function parsePosInt(raw) {
  const s = String(raw ?? '').trim().replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  if (!s) return { err: '請輸入長度（正整數，例如 5016）。' };
  if (!/^\d+$/.test(s)) return { err: '長度要是正整數：不要有小數點、逗號、負號或單位（例如 5016）。' };
  const n = Number(s);
  if (n < 1) return { err: '長度至少是 1 字元。' };
  if (n > 10000000) return { err: '超過 1000 萬字元，應該是打錯了。' };
  return { n };
}

const CSS = `
.pl { display: grid; gap: .8rem; }
.pl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: .8rem 1rem; align-items: start; }
.pl-col { display: grid; gap: .5rem; min-width: 0; }
.pl-lab { font-size: .9rem; font-weight: 600; }
.pl-sub { font-weight: 400; color: var(--ac-fg-muted); font-size: .85rem; }
.pl-ta { width: 100%; box-sizing: border-box; min-height: 9rem; resize: vertical; font: .86rem/1.55 var(--ac-font-mono);
  padding: .5rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.pl-ta:focus-visible, .pl-in:focus-visible, .pl-range:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.pl-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.pl-row .ac-btn { min-height: 36px; }
.pl-pipe { display: flex; flex-wrap: wrap; align-items: baseline; gap: .25rem .4rem; font-size: .92rem; margin: 0; }
.pl-pipe b { font: 700 1.05rem var(--ac-font-mono); color: var(--ac-fg); }
.pl-pipe .pl-final b { font-size: 1.3rem; color: var(--ac-accent); }
.pl-pipe .pl-arrow { color: var(--ac-fg-subtle); }
.pl-proc { margin: 0; max-height: 16rem; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font: .84rem/1.6 var(--ac-font-mono);
  background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; color: var(--ac-fg); }
.pl-proc .pl-c { color: var(--ac-fg-subtle); text-decoration: line-through; text-decoration-color: var(--ac-danger); }
.pl-proc .pl-w { color: var(--ac-fg-subtle); }
.pl-proc .pl-k { color: var(--ac-fg); font-weight: 600; }
.pl-legend { display: flex; flex-wrap: wrap; gap: .2rem 1rem; font-size: .82rem; color: var(--ac-fg-muted); margin: 0; }
.pl-legend .pl-c { text-decoration: line-through; text-decoration-color: var(--ac-danger); }
.pl-warn { margin: 0; font-size: .86rem; color: var(--ac-warn); }
.pl-warn:empty { display: none; }
.pl-field { display: grid; gap: .25rem; }
.pl-in { font: 1rem var(--ac-font-mono); min-height: 38px; padding: .3rem .55rem; width: 100%; max-width: 12rem; box-sizing: border-box;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.pl-in[aria-invalid="true"] { border-color: var(--ac-danger); }
.pl-err { font-size: .84rem; color: var(--ac-danger); }
.pl-err:empty { display: none; }
.pl-range { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.pl-tbl { width: 100%; border-collapse: collapse; font-size: .9rem; }
.pl-tbl th, .pl-tbl td { padding: .35rem .4rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.pl-tbl th { font-weight: 600; color: var(--ac-fg-muted); font-size: .82rem; }
.pl-tbl td.pl-num { font-family: var(--ac-font-mono); white-space: nowrap; }
.pl-yes { color: var(--ac-ok); font-weight: 700; }
.pl-no { color: var(--ac-danger); font-weight: 700; }
.pl-strict { display: inline-block; font-size: .75rem; padding: 0 .35rem; border-radius: 999px; border: 1px solid var(--ac-warn); color: var(--ac-fg); background: var(--ac-warn-soft); margin-left: .25rem; }
.pl-chart { display: grid; gap: .3rem; }
.pl-svg { display: block; width: 100%; max-width: 420px; height: auto; margin: 0 auto; }
.pl-grid-l { stroke: var(--ac-border); stroke-width: 1; }
.pl-axis { stroke: var(--ac-fg-subtle); stroke-width: 1; }
.pl-tick { fill: var(--ac-fg-muted); font: 13px var(--ac-font-sans); }
.pl-pass { fill: var(--ac-ok-soft); }
.pl-l5 { stroke: var(--ac-cat-4); stroke-width: 2; fill: none; }
.pl-l20 { stroke: var(--ac-cat-3); stroke-width: 2; stroke-dasharray: 6 4; fill: none; }
.pl-lab5, .pl-lab20, .pl-labx { fill: var(--ac-fg); font: 600 13px var(--ac-font-sans); }
.pl-cross { fill: var(--ac-bg); stroke: var(--ac-fg); stroke-width: 1.5; }
.pl-cur { stroke: var(--ac-fg-muted); stroke-width: 1.2; stroke-dasharray: 3 3; }
.pl-need { fill: var(--ac-accent); stroke: var(--ac-bg); stroke-width: 2; }
.pl-needt { fill: var(--ac-fg); font: 700 13px var(--ac-font-sans); }
.pl-dot-ok { fill: var(--ac-ok); stroke: var(--ac-bg); stroke-width: 2; }
.pl-dot-bad { fill: var(--ac-danger); stroke: var(--ac-bg); stroke-width: 2; }
.pl-keys { display: flex; flex-wrap: wrap; gap: .3rem 1rem; justify-content: center; font-size: .82rem; color: var(--ac-fg-muted); margin: 0; }
.pl-sw { display: inline-block; width: 1.6rem; height: 0; vertical-align: middle; margin-right: .3rem; border-top: 2px solid var(--ac-cat-4); }
.pl-sw.is-20 { border-top: 2px dashed var(--ac-cat-3); }
.pl-sw.is-pass { height: .7rem; border: 0; background: var(--ac-ok-soft); outline: 1px solid var(--ac-border); }
.pl-sw.is-need { width: .7rem; height: .7rem; border: 0; border-radius: 50%; background: var(--ac-accent); }
.pl-chartnote { margin: 0; font-size: .86rem; text-align: center; color: var(--ac-fg-muted); }
.pl-foot { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, svg, note, inlineMd, escapeHtml } = ctx.lib;
  ctx.css(CSS);

  const DEF = { src: RECORD_SRC, mode: 'text', newN: '284', old: '5016', proc: true };
  const store = ctx.persist('v', {
    default: DEF,
    validate: (v) => v && typeof v.src === 'string' && (v.mode === 'text' || v.mode === 'num') && typeof v.old === 'string' && typeof v.newN === 'string',
    version: 1,
  });
  const S = { ...store.get() };
  const save = () => store.set({ ...S });

  // ---- 左：貼上證明 ----
  const uid = Math.random().toString(36).slice(2, 7);
  const ta = h('textarea', { class: 'pl-ta', id: `pl-ta-${uid}`, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', rows: '7' });
  ta.value = S.src;
  const bRec = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '載入紀錄的證明');
  const bCmt = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '加上註解的版本');
  const bClr = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '清空');
  const pipe = h('p', { class: 'pl-pipe', 'aria-live': 'polite' });
  const warn = h('p', { class: 'pl-warn' });
  const bProc = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-expanded': String(S.proc), 'aria-controls': `pl-proc-${uid}` }, '看計算過程');
  const proc = h('pre', { class: 'pl-proc', id: `pl-proc-${uid}`, tabindex: '0', 'aria-label': '計算過程：刪除線是註解、灰色符號是空白，都不算' });
  const legend = h('p', { class: 'pl-legend' },
    h('span', {}, h('span', { class: 'pl-c' }, '刪除線'), '＝註解（不算）'),
    h('span', {}, '灰色 · ↵ →＝空格、換行、Tab（不算）'),
    h('span', {}, h('b', {}, '粗體'), '＝算進長度'));
  const procBox = h('div', { class: 'pl-col' }, proc, legend);
  const left = h('div', { class: 'pl-col' },
    h('label', { class: 'pl-lab', for: ta.id }, '新證明（貼上 Lean 原文）'),
    ta, h('div', { class: 'pl-row' }, bRec, bCmt, bClr), pipe, warn,
    h('div', { class: 'pl-row' }, bProc), procBox);

  // ---- 右：長度與門檻 ----
  const exRec = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '紀錄：105 vs 5016');
  const ex284 = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '284 vs 300');
  const ex970 = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '970 vs 1000');
  const modePick = ctx.lib.choiceGroup([{ id: 'text', label: '用貼上的證明計算' }, { id: 'num', label: '直接輸入長度' }], {
    label: '新證明長度從哪裡來', value: S.mode, variant: 'seg',
    onChange: (id) => { if (id) { S.mode = id; render(); } },
  });
  const inNew = h('input', { class: 'pl-in', type: 'text', inputmode: 'numeric', id: `pl-new-${uid}`, autocomplete: 'off', 'aria-describedby': `pl-new-err-${uid}` });
  inNew.value = S.newN;
  const errNew = h('span', { class: 'pl-err', id: `pl-new-err-${uid}`, 'aria-live': 'polite' });
  const newField = h('div', { class: 'pl-field' }, h('label', { class: 'pl-lab', for: inNew.id }, '新證明長度', h('span', { class: 'pl-sub' }, '（字元，不算註解與空白）')), inNew, errNew);
  const inOld = h('input', { class: 'pl-in', type: 'text', inputmode: 'numeric', id: `pl-old-${uid}`, autocomplete: 'off', 'aria-describedby': `pl-old-err-${uid}` });
  inOld.value = S.old;
  const errOld = h('span', { class: 'pl-err', id: `pl-old-err-${uid}`, 'aria-live': 'polite' });
  const range = h('input', { class: 'pl-range', type: 'range', min: '20', max: '1000', step: '1', 'aria-label': '原證明長度（滑桿，20 到 1000 字元）' });
  const table = h('div');
  const verdict = note({ tone: 'info', html: '' });
  const right = h('div', { class: 'pl-col' },
    h('div', { class: 'pl-lab' }, '範例'),
    h('div', { class: 'pl-row', role: 'group', 'aria-label': '範例' }, exRec, ex284, ex970),
    h('div', { class: 'pl-lab' }, '新證明長度從哪裡來'), modePick.el, newField,
    h('div', { class: 'pl-field' }, h('label', { class: 'pl-lab', for: inOld.id }, '原證明長度', h('span', { class: 'pl-sub' }, '（已合併的那份）')), inOld, errOld, range),
    table, verdict);

  // ---- 圖 ----
  const chartBox = h('div', { class: 'pl-chart' });
  const chartNote = h('p', { class: 'pl-chartnote', 'aria-live': 'polite' });
  const keys = h('p', { class: 'pl-keys' },
    h('span', {}, h('span', { class: 'pl-sw' }), '短 5%（舊 × 0.05）'),
    h('span', {}, h('span', { class: 'pl-sw is-20' }), '短 20 字元'),
    h('span', {}, h('span', { class: 'pl-sw is-pass' }), '兩道都過的區域'),
    h('span', {}, h('span', { class: 'pl-sw is-need' }), '目前位置：至少要短幾字元'));
  const foot = h('p', { class: 'pl-foot', html: inlineMd('本課自製的示意計算（規則和 `prooflen.py` 相同）；官方以 `tools/oma.sh check` 印出的 `shorter <新> <舊>` 為準。') });

  el.append(h('div', { class: 'pl' }, h('div', { class: 'pl-grid' }, left, right), chartBox, keys, chartNote, foot));

  // 圖的座標：x 0–1000、y 0–60
  const W = 360; const H = 220; const X0 = 44; const X1 = 344; const Y0 = 186; const Y1 = 20;
  const px = (x) => X0 + (x / 1000) * (X1 - X0);
  const py = (y) => Y0 - (y / 60) * (Y0 - Y1);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pl-svg', role: 'img' });
  root.append(svg('polygon', { class: 'pl-pass', points: [[0, 20], [400, 20], [1000, 50], [1000, 60], [0, 60]].map(([x, y]) => `${px(x)},${py(y)}`).join(' ') }));
  for (const y of [0, 20, 40, 60]) {
    root.append(svg('line', { class: y ? 'pl-grid-l' : 'pl-axis', x1: X0, x2: X1, y1: py(y), y2: py(y) }),
      svg('text', { class: 'pl-tick', x: X0 - 6, y: py(y) + 4, 'text-anchor': 'end' }, String(y)));
  }
  for (const x of [0, 200, 400, 600, 800, 1000]) {
    root.append(svg('text', { class: 'pl-tick', x: px(x), y: Y0 + 16, 'text-anchor': x === 1000 ? 'end' : x === 0 ? 'start' : 'middle' }, String(x)));
  }
  root.append(
    svg('text', { class: 'pl-tick', x: X1, y: H - 2, 'text-anchor': 'end' }, '原證明長度（字元）→'),
    svg('text', { class: 'pl-tick', x: 4, y: 12 }, '至少要短幾字元'),
    svg('line', { class: 'pl-l20', x1: px(0), y1: py(20), x2: px(1000), y2: py(20) }),
    svg('line', { class: 'pl-l5', x1: px(0), y1: py(0), x2: px(1000), y2: py(50) }),
    svg('text', { class: 'pl-lab5', x: px(780), y: py(31) }, '短 5%'),
    svg('text', { class: 'pl-lab20', x: px(30), y: py(20) - 7 }, '短 20 字元'),
    svg('circle', { class: 'pl-cross', cx: px(400), cy: py(20), r: 4 }),
    svg('text', { class: 'pl-labx', x: px(400) + 6, y: py(20) + 17 }, '400 交會'),
  );
  const curLine = svg('line', { class: 'pl-cur', y1: Y1, y2: Y0 });
  const dot = svg('circle', { r: 5.5 });
  const needDot = svg('circle', { class: 'pl-need', r: 6 });
  const needT = svg('text', { class: 'pl-needt' });
  root.append(curLine, dot, needDot, needT);
  chartBox.append(root);

  // ---- 計算與顯示 ----
  function renderProc(a) {
    if (!S.proc) { procBox.hidden = true; return; }
    procBox.hidden = false;
    if (a.total > MAX_SRC) { proc.textContent = '內容太長，不顯示計算過程（長度照樣計算）。'; return; }
    let html = '';
    let i = 0;
    while (i < a.total) {
      const k = a.kind[i];
      let j = i;
      while (j < a.total && a.kind[j] === k) j += 1;
      const run = a.ch.slice(i, j);
      if (k === 'w') {
        html += `<span class="pl-w">${run.map((c) => (c === '\n' ? '↵\n' : c === '\t' ? '→' : c === ' ' ? '·' : '␣')).join('')}</span>`;
      } else {
        html += `<span class="pl-${k}">${escapeHtml(run.join(''))}</span>`;
      }
      i = j;
    }
    proc.innerHTML = html || '<span class="pl-w">（空的）</span>';
  }

  function render() {
    S.src = ta.value;
    S.newN = inNew.value;
    S.old = inOld.value;
    save();
    bProc.setAttribute('aria-expanded', String(S.proc));
    bProc.textContent = S.proc ? '收起計算過程' : '看計算過程';

    const a = analyze(ta.value);
    pipe.innerHTML = `<span>原文 <b>${a.total}</b> 字元</span><span class="pl-arrow" aria-hidden="true">→</span>`
      + `<span>去掉註解 <b>${a.afterComments}</b></span><span class="pl-arrow" aria-hidden="true">→</span>`
      + `<span class="pl-final">去掉空白 <b>${a.final}</b> 字元</span>`;
    warn.innerHTML = a.unclosed ? inlineMd('區塊註解沒有結束（少了 `-/`）：從 `/-` 開始到檔案結尾都被當成註解。') : '';
    renderProc(a);

    // 新證明長度
    newField.hidden = S.mode !== 'num';
    let newLen = null;
    if (S.mode === 'text') {
      newLen = a.final > 0 ? a.final : null;
      errNew.textContent = '';
      inNew.removeAttribute('aria-invalid');
    } else {
      const r = parsePosInt(inNew.value);
      errNew.textContent = r.err || '';
      inNew.setAttribute('aria-invalid', String(!!r.err));
      newLen = r.err ? null : r.n;
    }
    // 原證明長度
    const ro = parsePosInt(inOld.value);
    errOld.textContent = ro.err || '';
    inOld.setAttribute('aria-invalid', String(!!ro.err));
    const oldLen = ro.err ? null : ro.n;
    if (oldLen != null && document.activeElement !== range) range.value = String(Math.min(1000, Math.max(20, oldLen)));

    drawChart(oldLen, newLen);

    if (oldLen == null) { table.replaceChildren(); verdict.say(inlineMd('先填好**原證明長度**（正整數）。'), 'warn'); return; }
    const j = judge(newLen ?? 0, oldLen);
    const strict = oldLen < 400 ? '20' : oldLen > 400 ? '5' : 'both';
    const mark = (ok) => (newLen == null ? '—' : ok ? '<span class="pl-yes">✓ 過</span>' : '<span class="pl-no">✗ 沒過</span>');
    const tag = (k) => (strict === k || strict === 'both' ? '<span class="pl-strict">比較嚴</span>' : '');
    table.innerHTML = `<table class="pl-tbl"><thead><tr><th scope="col">門檻</th><th scope="col">新證明要</th><th scope="col">結果</th></tr></thead><tbody>`
      + `<tr><td>短 5%${tag('5')}</td><td class="pl-num">≤ ${j.lim5}</td><td>${mark(j.pass5)}</td></tr>`
      + `<tr><td>短 20 字元${tag('20')}</td><td class="pl-num">≤ ${j.lim20}</td><td>${mark(j.pass20)}</td></tr></tbody></table>`;

    const why = strict === 'both'
      ? '原長度剛好 400：兩道門檻一樣嚴（都是 ≤ 380）。'
      : strict === '5'
        ? `原長度 ${oldLen} 大於 400：5% 門檻比較嚴（舊 × 0.05 = ${fmtNum(oldLen * 0.05)} 大於 20）。`
        : `原長度 ${oldLen} 小於 400：20 字元門檻比較嚴（舊 × 0.05 = ${fmtNum(oldLen * 0.05)} 不到 20）。`;
    if (j.maxOk < 1) {
      verdict.say(inlineMd(`${why}原證明只有 ${oldLen} 字元，不可能再短 20 字元，這題做不了更短證明。`), 'warn');
      return;
    }
    if (newLen == null) {
      verdict.say(inlineMd(`${why}新證明最多 **${j.maxOk}** 字元（至少要短 ${j.need} 字元）。${S.mode === 'text' ? '貼上新證明就能比較。' : ''}`), 'info');
      return;
    }
    const saved = j.saved >= 0
      ? `新證明 ${newLen} 字元，短了 ${j.saved} 字元（${j.pct.toFixed(1)}%）。`
      : `新證明 ${newLen} 字元，比原證明還長 ${-j.saved} 字元。`;
    if (j.ok) {
      verdict.say(inlineMd(`**結論：符合更短證明的條件。**${saved}上限是 ${j.maxOk} 字元，還有 ${j.maxOk - newLen} 字元的餘裕。${why}`), 'ok');
    } else {
      const fails = [!j.pass5 ? '5% 門檻' : null, !j.pass20 ? '20 字元門檻' : null].filter(Boolean).join('和');
      verdict.say(inlineMd(`**結論：不符合，送了也不會取代原證明。**${saved}${fails}沒過：新證明要 ≤ ${j.maxOk} 字元，還要再短 **${newLen - j.maxOk}** 字元。${why}`), 'bad');
    }
  }

  function drawChart(oldLen, newLen) {
    if (oldLen == null) {
      for (const n of [curLine, dot, needDot, needT]) n.setAttribute('visibility', 'hidden');
      chartNote.textContent = '';
      root.setAttribute('aria-label', '門檻圖：兩條門檻線在原長度 400 字元處交會。');
      return;
    }
    const need = judge(0, oldLen).need;
    const xIn = Math.min(oldLen, 1000);
    const yNeed = Math.max(xIn * 0.05, 20);
    for (const n of [curLine, needDot, needT]) n.removeAttribute('visibility');
    curLine.setAttribute('x1', px(xIn)); curLine.setAttribute('x2', px(xIn));
    needDot.setAttribute('cx', px(xIn)); needDot.setAttribute('cy', py(yNeed));
    const leftSide = xIn > 640;
    needT.setAttribute('x', px(xIn) + (leftSide ? -10 : 10));
    needT.setAttribute('y', py(yNeed) - 10);
    needT.setAttribute('text-anchor', leftSide ? 'end' : 'start');
    needT.textContent = oldLen > 1000 ? `→ ${oldLen}：要短 ${need}` : `要短 ${need} 字元`;

    const saved = newLen == null ? null : oldLen - newLen;
    let dotNote = '';
    if (saved != null && oldLen <= 1000 && saved >= 0 && saved <= 60) {
      const ok = judge(newLen, oldLen).ok;
      dot.removeAttribute('visibility');
      dot.setAttribute('cx', px(xIn)); dot.setAttribute('cy', py(saved));
      dot.setAttribute('class', ok ? 'pl-dot-ok' : 'pl-dot-bad');
      dotNote = `你的新證明短了 ${saved} 字元（${ok ? '綠點，落在過關區' : '紅點，在門檻線下面'}）。`;
    } else {
      dot.setAttribute('visibility', 'hidden');
      if (saved != null && saved > 60) dotNote = `你的新證明短了 ${saved} 字元，高過圖的上緣，遠遠超過門檻。`;
      else if (saved != null && saved < 0) dotNote = '新證明比原證明還長。';
    }
    const range0 = oldLen > 1000 ? `原證明 ${oldLen} 字元超出圖的範圍（0–1000），標在右緣。` : `原證明 ${oldLen} 字元。`;
    chartNote.textContent = `${range0}至少要短 ${need} 字元。${dotNote}`;
    root.setAttribute('aria-label', `門檻圖：兩條門檻線在原長度 400 字元處交會。${chartNote.textContent}`);
  }

  // ---- 事件 ----
  const setAll = (o) => {
    if (o.src != null) ta.value = o.src;
    if (o.mode) { S.mode = o.mode; modePick.set(o.mode); }
    if (o.newN != null) inNew.value = o.newN;
    if (o.old != null) inOld.value = o.old;
    render();
  };
  ta.addEventListener('input', render);
  inNew.addEventListener('input', render);
  inOld.addEventListener('input', render);
  range.addEventListener('input', () => { inOld.value = range.value; render(); });
  bRec.addEventListener('click', () => setAll({ src: RECORD_SRC, mode: 'text' }));
  bCmt.addEventListener('click', () => setAll({ src: COMMENTED_SRC, mode: 'text' }));
  bClr.addEventListener('click', () => { setAll({ src: '' }); ta.focus(); });
  bProc.addEventListener('click', () => { S.proc = !S.proc; render(); });
  exRec.addEventListener('click', () => setAll({ src: RECORD_SRC, mode: 'text', old: '5016' }));
  ex284.addEventListener('click', () => setAll({ mode: 'num', newN: '284', old: '300' }));
  ex970.addEventListener('click', () => setAll({ mode: 'num', newN: '970', old: '1000' }));

  render();
}
