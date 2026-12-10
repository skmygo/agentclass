// 三方合併實驗台：改 base／ours／theirs 三個版本，看 Git 會自動合併還是衝突，並練習選擇怎麼解。
// 演算法是以「行」為單位的 diff3（LCS 對齊 → 找三邊都對得上的穩定行 → 中間的區塊依規則決定），
// 並和 Git 預設一樣把衝突兩邊相同的開頭／結尾行移出衝突區。預設案例會和 runs/cases.json 的真機結果逐字比對。
// 設定（ctx.data）：{ presets: [{ id, label, step, base, ours, theirs }] }，step 是 cases.json 的第幾步。

const CSS = `
.m3 { display: grid; gap: .8rem; font-size: .92rem; }
.m3-presets { display: flex; flex-wrap: wrap; gap: .4rem; }
.m3-presets .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.m3-inputs { display: grid; gap: .6rem; grid-template-columns: 1fr; }
@container (min-width: 700px) { .m3-inputs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.m3-col { display: grid; gap: .25rem; min-width: 0; }
.m3-col label { font-weight: 700; font-size: .85rem; display: flex; gap: .4rem; align-items: baseline; flex-wrap: wrap; }
.m3-col label small { font-weight: 400; color: var(--ac-fg-muted); }
.m3-col textarea { width: 100%; box-sizing: border-box; min-height: 8.2em; resize: vertical; padding: .45rem .55rem; border: 1px solid var(--ac-border-strong); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.55; }
.m3-col textarea:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.m3-col.is-base textarea { border-left-color: var(--ac-fg-subtle); }
.m3-col.is-ours textarea { border-left-color: var(--ac-cat-1); }
.m3-col.is-theirs textarea { border-left-color: var(--ac-cat-2); }
.m3-chg { margin: 0; font-size: .78rem; color: var(--ac-fg-muted); min-height: 1.3em; }
.m3-status { margin: 0; padding: .55rem .8rem; border-radius: var(--ac-radius-sm); font-weight: 700; }
.m3-status.is-ok { background: var(--ac-ok-soft); color: var(--ac-fg); border-left: 4px solid var(--ac-ok); }
.m3-status.is-bad { background: var(--ac-danger-soft); color: var(--ac-fg); border-left: 4px solid var(--ac-danger); }
.m3-out { margin: 0; padding: .5rem 0; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.6; overflow-x: auto; }
.m3-out div { padding: 0 .7rem; white-space: pre; border-left: 4px solid transparent; min-height: 1.6em; }
.m3-out .src-ours { border-left-color: var(--ac-cat-1); }
.m3-out .src-theirs { border-left-color: var(--ac-cat-2); }
.m3-out .is-mark { color: var(--ac-danger); font-weight: 700; background: var(--ac-danger-soft); }
.m3-out .in-ours { background: color-mix(in srgb, var(--ac-cat-1) 14%, transparent); }
.m3-out .in-theirs { background: color-mix(in srgb, var(--ac-cat-2) 14%, transparent); }
.m3-out .in-base { background: var(--ac-surface-2); color: var(--ac-fg-muted); }
.m3-legend { display: flex; flex-wrap: wrap; gap: .3rem 1rem; font-size: .78rem; color: var(--ac-fg-muted); margin: 0; }
.m3-legend span::before { content: ""; display: inline-block; width: .8em; height: .8em; margin-right: .3em; vertical-align: -.05em; border-radius: 2px; background: var(--c); }
.m3-opts { display: flex; flex-wrap: wrap; gap: .4rem 1rem; align-items: center; font-size: .85rem; color: var(--ac-fg-muted); }
.m3-opts label { display: inline-flex; gap: .35rem; align-items: center; min-height: 36px; cursor: pointer; }
.m3-opts input { width: 1.05rem; height: 1.05rem; accent-color: var(--ac-accent); }
.m3-real { margin: 0; font-size: .85rem; line-height: 1.6; }
.m3-real.is-ok { color: var(--ac-ok); }
.m3-real.is-warn { color: var(--ac-warn); }
.m3-resolve { display: grid; gap: .6rem; padding: .7rem .8rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.m3-resolve h4 { margin: 0; font-size: .95rem; }
.m3-hunk { display: grid; gap: .35rem; }
.m3-hunk p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.m3-hunk .m3-choices { display: flex; flex-wrap: wrap; gap: .35rem; }
.m3-hunk .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.m3-final { width: 100%; box-sizing: border-box; min-height: 8em; resize: vertical; padding: .45rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.55; }
.m3-final:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.m3-check { margin: 0; font-size: .88rem; }
.m3-check code { font-family: var(--ac-font-mono); }
`;

const MAX_LINES = 60;

function toLines(text) {
  const t = text.replace(/\r\n?/g, '\n');
  const ls = t.split('\n');
  if (ls.length && ls[ls.length - 1] === '') ls.pop();
  return ls;
}

/** LCS 對齊：回傳 a 每一行在 b 的對應索引（沒有對應就是 undefined） */
export function lcsMap(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const map = new Array(n);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { map[i] = j; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return map;
}

const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);

/**
 * 三方合併。回傳區段陣列：
 *   { type: 'ok', lines, src: 'base'|'ours'|'theirs'|'both' }
 *   { type: 'conflict', ours, base, theirs }
 */
export function merge3(o, a, b) {
  const ma = lcsMap(o, a);
  const mb = lcsMap(o, b);
  const out = [];
  const push = (lines, src) => { if (lines.length) out.push({ type: 'ok', lines, src }); };
  let io = 0;
  let ia = 0;
  let ib = 0;
  const chunk = (oc, ac, bc) => {
    if (same(ac, oc)) push(bc, same(bc, oc) ? 'base' : 'theirs');
    else if (same(bc, oc)) push(ac, 'ours');
    else if (same(ac, bc)) push(ac, 'both');
    else {
      // 和 Git 預設（zealous）一樣：兩邊相同的開頭、結尾移出衝突區
      let p = 0;
      while (p < ac.length && p < bc.length && ac[p] === bc[p]) p++;
      let s = 0;
      while (s < ac.length - p && s < bc.length - p && ac[ac.length - 1 - s] === bc[bc.length - 1 - s]) s++;
      push(ac.slice(0, p), 'both');
      out.push({ type: 'conflict', ours: ac.slice(p, ac.length - s), theirs: bc.slice(p, bc.length - s), base: oc });
      push(ac.slice(ac.length - s), 'both');
    }
  };
  for (;;) {
    let k = 0;
    while (io + k < o.length && ma[io + k] === ia + k && mb[io + k] === ib + k) k++;
    if (k > 0) { push(o.slice(io, io + k), 'base'); io += k; ia += k; ib += k; continue; }
    let j = io;
    while (j < o.length && (ma[j] === undefined || mb[j] === undefined)) j++;
    if (j >= o.length) {
      if (io < o.length || ia < a.length || ib < b.length) chunk(o.slice(io), a.slice(ia), b.slice(ib));
      break;
    }
    chunk(o.slice(io, j), a.slice(ia, ma[j]), b.slice(ib, mb[j]));
    io = j; ia = ma[j]; ib = mb[j];
  }
  // 合併相鄰同來源的區段
  const merged = [];
  for (const seg of out) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === 'ok' && seg.type === 'ok' && prev.src === seg.src) prev.lines = prev.lines.concat(seg.lines);
    else merged.push(seg);
  }
  return merged;
}

/** 依 Git 的衝突標記格式輸出 */
export function render(segs, { diff3 = false, ours = 'HEAD', theirs = 'theirs', baseLabel = 'base' } = {}) {
  const rows = [];
  for (const s of segs) {
    if (s.type === 'ok') { for (const l of s.lines) rows.push({ text: l, cls: s.src === 'ours' ? 'src-ours' : s.src === 'theirs' ? 'src-theirs' : '' }); continue; }
    rows.push({ text: `<<<<<<< ${ours}`, cls: 'is-mark' });
    for (const l of s.ours) rows.push({ text: l, cls: 'in-ours' });
    if (diff3) {
      rows.push({ text: `||||||| ${baseLabel}`, cls: 'is-mark' });
      for (const l of s.base) rows.push({ text: l, cls: 'in-base' });
    }
    rows.push({ text: '=======', cls: 'is-mark' });
    for (const l of s.theirs) rows.push({ text: l, cls: 'in-theirs' });
    rows.push({ text: `>>>>>>> ${theirs}`, cls: 'is-mark' });
  }
  return rows;
}

/** 用一句話描述 x 相對 base（o）改了什麼：修改、新增、刪除 */
function describeChange(o, x) {
  const map = lcsMap(o, x);
  const parts = [];
  let io = 0;
  let ix = 0;
  const flush = (oEnd, xEnd) => {
    const del = o.slice(io, oEnd);
    const add = x.slice(ix, xEnd);
    if (del.length && add.length) parts.push(`把「${del.join('／')}」改成「${add.join('／')}」`);
    else if (add.length) parts.push(`新增「${add.join('／')}」`);
    else if (del.length) parts.push(`刪掉「${del.join('／')}」`);
  };
  for (let i = 0; i < o.length; i++) {
    if (map[i] === undefined) continue;
    flush(i, map[i]);
    io = i + 1;
    ix = map[i] + 1;
  }
  flush(o.length, x.length);
  return parts.length ? parts.join('；') : '和 base 一樣，沒有修改';
}

const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');

export async function mount(el, ctx) {
  const { h } = ctx.lib;
  const presets = ctx.data?.presets || [];
  el.append(h('style', {}, CSS));
  let run = null;
  try { run = await ctx.runs('cases'); } catch { run = null; }

  const saved = ctx.state.get('v1', null);
  let current = saved?.preset ?? presets[0]?.id ?? 'custom';
  let diff3 = !!saved?.diff3;
  let choices = [];

  const presetBtns = presets.map((p) => h('button', { type: 'button', class: 'ac-btn', 'data-id': p.id, 'aria-pressed': 'false', onclick: () => loadPreset(p.id) }, p.label));
  const col = (cls, label, hint) => {
    const ta = h('textarea', { spellcheck: 'false', 'aria-label': `${label}（每行一項）` });
    const chg = h('p', { class: 'm3-chg', 'aria-live': 'polite' });
    return { box: h('div', { class: `m3-col ${cls}` }, h('label', {}, label, h('small', {}, hint)), ta, chg), ta, chg };
  };
  const B = col('is-base', 'base', '共同祖先');
  const O = col('is-ours', 'ours', 'HEAD（目前的 main）');
  const T = col('is-theirs', 'theirs', '要合併進來的分支');
  const status = h('p', { class: 'm3-status', 'aria-live': 'polite' });
  const outBox = h('pre', { class: 'm3-out', 'aria-label': 'git merge 之後的 menu.txt' });
  const diff3Box = h('input', { type: 'checkbox', checked: diff3 });
  const real = h('p', { class: 'm3-real', 'aria-live': 'polite' });
  const resolveBox = h('div', { class: 'm3-resolve' });
  const finalTa = h('textarea', { class: 'm3-final', spellcheck: 'false', 'aria-label': '解完衝突的 menu.txt（可以直接編輯）' });
  const finalCheck = h('p', { class: 'm3-check', 'aria-live': 'polite' });

  el.append(h('div', { class: 'm3' },
    h('div', { class: 'm3-presets', role: 'group', 'aria-label': '預設案例' }, presetBtns,
      h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { current = 'custom'; update(); B.ta.focus(); } }, '自己改')),
    h('div', { class: 'm3-inputs' }, B.box, O.box, T.box),
    h('div', { class: 'm3-opts' },
      h('label', {}, diff3Box, '顯示共同祖先段（merge.conflictStyle=zdiff3）')),
    status,
    outBox,
    h('p', { class: 'm3-legend' },
      h('span', { style: { '--c': 'var(--ac-cat-1)' } }, '來自 ours'),
      h('span', { style: { '--c': 'var(--ac-cat-2)' } }, '來自 theirs'),
      h('span', { style: { '--c': 'var(--ac-danger)' } }, '衝突標記')),
    real,
    resolveBox));

  function loadPreset(id) {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    current = id;
    B.ta.value = p.base;
    O.ta.value = p.ours;
    T.ta.value = p.theirs;
    update(true);
  }

  function realResult(step) {
    const s = run?.steps?.[step - 1];
    if (!s) return null;
    const txt = stripAnsi(s.output).replace(/\r\n/g, '\n');
    const k = txt.indexOf('--- 合併後的 menu.txt\n');
    return k < 0 ? null : txt.slice(k + '--- 合併後的 menu.txt\n'.length);
  }

  let segs = [];
  function update(fromPreset = false) {
    for (const b of presetBtns) b.setAttribute('aria-pressed', String(b.dataset.id === current));
    const o = toLines(B.ta.value);
    const a = toLines(O.ta.value);
    const t = toLines(T.ta.value);
    if ([o, a, t].some((x) => x.length > MAX_LINES)) {
      status.className = 'm3-status is-bad';
      status.textContent = `每一欄最多 ${MAX_LINES} 行。`;
      return;
    }
    B.chg.textContent = '兩邊都從這個版本改起';
    O.chg.textContent = describeChange(o, a);
    T.chg.textContent = describeChange(o, t);
    segs = merge3(o, a, t);
    const conflicts = segs.filter((s) => s.type === 'conflict');
    if (fromPreset || choices.length !== conflicts.length) choices = conflicts.map(() => null);
    status.className = `m3-status ${conflicts.length ? 'is-bad' : 'is-ok'}`;
    status.textContent = conflicts.length
      ? `CONFLICT：${conflicts.length} 處衝突。Git 會停在「合併中」，等你把檔案改好再 git add。`
      : '自動合併成功：沒有任何一處是「兩邊改成不同內容」，Git 直接做出合併 commit。';
    outBox.textContent = '';
    for (const r of render(segs, { diff3 })) outBox.append(h('div', { class: r.cls }, r.text || ' '));

    const p = presets.find((x) => x.id === current);
    const edited = p && (B.ta.value !== p.base || O.ta.value !== p.ours || T.ta.value !== p.theirs);
    if (p && !edited && run) {
      const r = realResult(p.step);
      const mine = render(segs, { diff3: false }).map((x) => x.text).join('\n') + '\n';
      if (r == null) { real.className = 'm3-real'; real.textContent = ''; }
      else if (r === mine) {
        real.className = 'm3-real is-ok';
        real.textContent = `✓ 和真機實跑一致：同樣的三個版本在容器裡用 git 2.49.1 合併（cases.json 第 ${p.step} 步），得到的檔案和上面（不勾 zdiff3 時）逐字相同。`;
      } else {
        real.className = 'm3-real is-warn';
        real.textContent = `這個案例的推算和真機結果（cases.json 第 ${p.step} 步）不同，請以真機為準。`;
      }
    } else {
      real.className = 'm3-real';
      real.textContent = '你改過內容了：這個結果是依三方合併規則推算的，沒有對應的真機紀錄。少數情況（例如很多重複行）Git 的對齊方式可能不同。';
    }
    if (current === 'custom' || edited) for (const b of presetBtns) b.setAttribute('aria-pressed', 'false');
    renderResolve(conflicts);
    ctx.state.set('v1', { preset: current, diff3 });
  }

  function finalText(conflicts) {
    const lines = [];
    let ci = 0;
    for (const s of segs) {
      if (s.type === 'ok') { lines.push(...s.lines); continue; }
      const c = choices[ci++];
      if (c === 'ours') lines.push(...s.ours);
      else if (c === 'theirs') lines.push(...s.theirs);
      else if (c === 'both') lines.push(...s.ours, ...s.theirs);
      else if (c === 'both-r') lines.push(...s.theirs, ...s.ours);
      else lines.push('<<<<<<< HEAD', ...s.ours, ...(diff3 ? ['||||||| base', ...s.base] : []), '=======', ...s.theirs, '>>>>>>> theirs');
    }
    void conflicts;
    return lines.join('\n') + (lines.length ? '\n' : '');
  }

  function checkFinal() {
    const marks = toLines(finalTa.value).filter((l) => /^(<{7}|={7}|>{7}|\|{7})( |$)/.test(l));
    finalCheck.innerHTML = marks.length
      ? `還有 ${marks.length} 行衝突標記。把它們刪掉、留下你要的內容，才能 <code>git add menu.txt</code>。`
      : '✓ 沒有衝突標記了。接下來 <code>git add menu.txt</code>，再 <code>git commit</code> 完成合併。';
  }

  function renderResolve(conflicts) {
    resolveBox.textContent = '';
    if (!conflicts.length) {
      resolveBox.append(h('h4', {}, '解衝突練習'), h('p', { class: 'm3-check' }, '目前沒有衝突。選「改同一行」或「改相鄰兩行」試試看。'));
      return;
    }
    resolveBox.append(h('h4', {}, `解衝突練習：每一處選一個做法（共 ${conflicts.length} 處）`));
    conflicts.forEach((c, i) => {
      const opts = [['ours', '用 HEAD 的'], ['theirs', '用 theirs 的'], ['both', '兩邊都留（HEAD 在前）'], ['both-r', '兩邊都留（theirs 在前）']];
      const btns = opts.map(([v, label]) => h('button', {
        type: 'button', class: 'ac-btn', 'aria-pressed': String(choices[i] === v),
        onclick: () => { choices[i] = choices[i] === v ? null : v; renderResolve(conflicts); },
      }, label));
      const show = (ls) => (ls.length ? ls.map((l) => `「${l}」`).join('') : '（空的）');
      resolveBox.append(h('div', { class: 'm3-hunk' },
        h('p', {}, `第 ${i + 1} 處：HEAD ${show(c.ours)}，theirs ${show(c.theirs)}`),
        h('div', { class: 'm3-choices', role: 'group', 'aria-label': `第 ${i + 1} 處衝突的解法` }, btns)));
    });
    finalTa.value = finalText(conflicts);
    resolveBox.append(h('p', { class: 'm3-check' }, '最後的檔案（也可以直接在這裡改，就像在編輯器裡解衝突）：'), finalTa, finalCheck);
    checkFinal();
  }

  for (const ta of [B.ta, O.ta, T.ta]) ta.addEventListener('input', () => update(), { signal: ctx.signal });
  finalTa.addEventListener('input', checkFinal, { signal: ctx.signal });
  diff3Box.addEventListener('change', () => { diff3 = diff3Box.checked; update(); }, { signal: ctx.signal });

  if (presets.some((p) => p.id === current)) loadPreset(current);
  else if (presets[0]) loadPreset(presets[0].id);
}
