// Mathlib 的成長：先猜「哪一年 commit 最多」，再拖年份看兩個版本（Lean 3 版 mathlib、Lean 4 版 Mathlib）
// 每年的 commit 數、作者名字數，以及那一年發生的事；拖到 2022、2023 會顯示每個月的「搬家」commit。
// 數字全部從 runs/history.json 解析（依指令找步驟），畫面和紀錄必然一致。
import { KIT_CSS, ask } from '../../_shared/leankit.js';

const CSS = `
.gr { display: grid; gap: .7rem; }
.gr-ctl { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .8rem; justify-content: space-between; }
.gr-chart { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .4rem .5rem .2rem; }
.gr-chart svg { display: block; width: 100%; height: auto; }
.gr-grid { stroke: var(--ac-border); stroke-width: 1; }
.gr-ax { fill: var(--ac-fg-muted); font: 12px var(--ac-font-sans); }
.gr-yr { fill: var(--ac-fg-muted); font: 13px var(--ac-font-sans); }
.gr-yr.is-cur { fill: var(--ac-fg); font-weight: 700; }
.gr-b3 { fill: var(--ac-cat-1); }
.gr-b4 { fill: var(--ac-cat-2); }
.gr-dim { opacity: .35; }
.gr-band { fill: var(--ac-warn-soft); }
.gr-bandt { fill: var(--ac-fg-muted); font: 11px var(--ac-font-sans); }
.gr-sel { fill: none; stroke: var(--ac-accent); stroke-width: 2; rx: 4; }
.gr-legend { display: flex; flex-wrap: wrap; gap: .3rem .9rem; font-size: .85rem; margin: .1rem .2rem .3rem; }
.gr-legend i { display: inline-block; width: .8rem; height: .8rem; border-radius: 2px; margin-right: .3rem; vertical-align: -.1rem; }
.gr-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .5rem; align-items: center; }
.gr-slide input { width: 100%; accent-color: var(--ac-accent); min-height: 36px; }
.gr-slide .ac-btn { min-width: 40px; min-height: 36px; justify-content: center; }
.gr-read { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); padding: .6rem .75rem; display: grid; gap: .45rem; }
.gr-read h4 { margin: 0; font-size: 1.05rem; }
.gr-nums { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
@container (max-width: 480px) { .gr-nums { grid-template-columns: minmax(0, 1fr); } }
.gr-num { border-left: 4px solid var(--gr-c); padding: .2rem .55rem; }
.gr-num b { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.gr-num span { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.gr-ev { margin: 0; padding-left: 1.1rem; font-size: .93rem; }
.gr-ev li + li { margin-top: .15rem; }
.gr-port { display: grid; gap: .2rem; }
.gr-port p { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.gr-prow { display: grid; grid-template-columns: 4.2rem minmax(0, 1fr) 2.6rem; gap: .4rem; align-items: center; font: .8rem var(--ac-font-mono); }
.gr-prow > span:nth-child(2) { height: 10px; background: var(--ac-surface-2); border-radius: 3px; overflow: hidden; }
.gr-prow > span:nth-child(2) > span { display: block; height: 100%; background: var(--ac-cat-2); }
.gr-prow > span:last-child { text-align: right; }
.gr-foot { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
`;

const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
// 每年發生的事：日期都來自 runs/history.json 的 git 輸出
const EVENTS = {
  2017: ['07-21　mathlib（Lean 3 版）建立'],
  2020: ['11-30　Liquid Tensor Experiment 專案建立'],
  2021: ['01-04　Lean 4 第一個里程碑版本 `v4.0.0-m1`', '05-09　Lean 4 版 Mathlib（mathlib4）第一個 commit'],
  2022: ['07-14　Liquid Tensor Experiment 寫下 `DONE`', '10 月起　大搬家：一個檔一個檔搬到 Lean 4'],
  2023: ['06 月　搬家最忙的一個月（654 個）', '07 月　最後一大批搬家 commit', '09-08　Lean 4.0.0 正式版', '10-30　Lean 3 版 mathlib 最後一個 commit'],
  2026: ['11-16　Mathlib `v4.36.0`（本課用的版本）', '只算到 12 月 16 日'],
};

const Q = {
  q: '把兩個版本加起來，哪一年進 Mathlib 的 commit 最多？',
  options: [{ t: '2022 年（大搬家開始）' }, { t: '2023 年（大搬家最忙）' }, { t: '2025 年', ok: true }, { t: '2026 年' }],
};

export async function mount(el, ctx) {
  const { h, svg, inlineMd, findStep, outputLines, choiceGroup } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('history');
  const blocks = (re) => {
    const hit = findStep(run, re);
    if (!hit) throw new Error(`runs/history.json 找不到步驟：${re}`);
    const res = {};
    let cur = null;
    for (const l of outputLines(hit.step.output)) {
      const m = l.match(/^== (\S+)/);
      if (m) { cur = m[1]; res[cur] = {}; continue; }
      const n = l.trim().match(/^(\d+)\s+(\S+)$/);
      if (n && cur) res[cur][n[2]] = Number(n[1]);
    }
    return res;
  };
  const commits = blocks(/--date=format:%Y \| sort \| uniq -c/);
  const authors = blocks(/"%cd %an"/);
  const portHit = findStep(run, /feat: port/);
  const port = {};
  for (const l of outputLines(portHit?.step.output || '')) { const m = l.trim().match(/^(\d+)\s+(\d{4}-\d{2})$/); if (m) port[m[2]] = Number(m[1]); }
  if (!commits.mathlib || !commits.mathlib4 || !authors.mathlib4) throw new Error('runs/history.json 的輸出格式和預期不同');
  const val = (src, repo, y) => src[repo]?.[String(y)] ?? null;
  const fmt = (n) => (n == null ? '—' : n.toLocaleString('en-US'));

  const store = ctx.persist('v1', {
    default: { q: null, year: 2023, metric: 'commits' },
    validate: (v) => v && YEARS.includes(v.year) && ['commits', 'authors'].includes(v.metric),
  });
  let st = { ...store.get() };
  const save = () => store.set(st);

  const root = h('div', { class: 'gr' });
  el.append(root);

  function render() {
    const kids = [ask(ctx, {
      ...Q, picked: st.q, onPick: (i) => { st.q = i; save(); render(); },
      explain: `2025 年 ${fmt(val(commits, 'mathlib4', 2025))} 個。2026 年只算到 12 月 16 日（${fmt(val(commits, 'mathlib4', 2026))} 個），可是作者名字最多：${fmt(val(authors, 'mathlib4', 2026))} 個。下面拖年份自己看。`,
    })];
    if (st.q != null) kids.push(...explore());
    root.replaceChildren(...kids);
  }

  function explore() {
    const metric = choiceGroup([{ id: 'commits', label: 'commit 數' }, { id: 'authors', label: '作者名字數' }], {
      label: '要看哪一種數字', value: st.metric, variant: 'seg',
      onChange: (id) => { if (!id) return; st.metric = id; save(); draw(); },
    });
    const range = h('input', { type: 'range', min: YEARS[0], max: YEARS[YEARS.length - 1], step: 1, value: st.year, 'aria-label': '年份' });
    const prev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '前一年', onclick: () => setYear(st.year - 1) }, '←');
    const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '後一年', onclick: () => setYear(st.year + 1) }, '→');
    range.addEventListener('input', () => setYear(Number(range.value)));
    const chartBox = h('div', { class: 'gr-chart' });
    const read = h('div', { class: 'gr-read', 'aria-live': 'polite' });
    function setYear(y) {
      st.year = Math.min(YEARS[YEARS.length - 1], Math.max(YEARS[0], y));
      range.value = st.year; save(); draw();
    }
    function draw() {
      const src = st.metric === 'commits' ? commits : authors;
      const max = Math.max(...YEARS.flatMap((y) => [val(src, 'mathlib', y) || 0, val(src, 'mathlib4', y) || 0]));
      const step = max > 2000 ? 4000 : max > 400 ? 200 : 40;
      const top = Math.ceil(max / step) * step;
      const W = 600; const H = 230; const L = 44; const R = 8; const T = 22; const B = 30;
      const gw = (W - L - R) / YEARS.length;
      const y = (v) => T + (H - T - B) * (1 - v / top);
      const kids = [];
      // 大搬家（2022-10 → 2023-07）的底色
      const bx = L + gw * (YEARS.indexOf(2022) + 0.75);
      const bw = gw * 1.33;
      kids.push(svg('rect', { x: bx, y: T - 16, width: bw, height: H - B - T + 16, class: 'gr-band' }));
      kids.push(svg('text', { x: bx + bw / 2, y: T - 5, 'text-anchor': 'middle', class: 'gr-bandt' }, '大搬家'));
      for (let k = 0; k <= 4; k++) {
        const v = (top / 4) * k;
        kids.push(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'gr-grid' }));
        kids.push(svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'gr-ax' }, v >= 1000 ? `${v / 1000}K` : String(v)));
      }
      YEARS.forEach((yr, i) => {
        const x0 = L + gw * i;
        const cur = yr === st.year;
        const bwid = Math.min(18, gw * 0.36);
        const v3 = val(src, 'mathlib', yr); const v4 = val(src, 'mathlib4', yr);
        if (cur) kids.push(svg('rect', { x: x0 + 2, y: T - 2, width: gw - 4, height: H - B - T + 4, class: 'gr-sel' }));
        if (v3) kids.push(svg('rect', { x: x0 + gw / 2 - bwid - 1, y: y(v3), width: bwid, height: y(0) - y(v3), class: `gr-b3${cur ? '' : ' gr-dim'}` }));
        if (v4) kids.push(svg('rect', { x: x0 + gw / 2 + 1, y: y(v4), width: bwid, height: y(0) - y(v4), class: `gr-b4${cur ? '' : ' gr-dim'}` }));
        kids.push(svg('text', { x: x0 + gw / 2, y: H - 10, 'text-anchor': 'middle', class: `gr-yr${cur ? ' is-cur' : ''}` }, `'${String(yr).slice(2)}`));
      });
      const label = st.metric === 'commits' ? '每年進庫的 commit 數' : '每年的作者名字數';
      chartBox.replaceChildren(
        h('div', { class: 'gr-legend' }, h('span', {}, h('i', { style: { background: 'var(--ac-cat-1)' } }), 'Lean 3 版 mathlib'), h('span', {}, h('i', { style: { background: 'var(--ac-cat-2)' } }), 'Lean 4 版 Mathlib')),
        svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}，目前選 ${st.year} 年` }, ...kids));
      // 讀數
      const yr = st.year;
      const nums = h('div', { class: 'gr-nums' },
        h('div', { class: 'gr-num', style: { '--gr-c': 'var(--ac-cat-1)' } }, h('b', {}, fmt(val(commits, 'mathlib', yr))), h('span', {}, `Lean 3 版：commit（作者名字 ${fmt(val(authors, 'mathlib', yr))} 個）`)),
        h('div', { class: 'gr-num', style: { '--gr-c': 'var(--ac-cat-2)' } }, h('b', {}, fmt(val(commits, 'mathlib4', yr))), h('span', {}, `Lean 4 版：commit（作者名字 ${fmt(val(authors, 'mathlib4', yr))} 個）`)));
      const parts = [h('h4', {}, `${yr} 年`), nums];
      const both = val(commits, 'mathlib', yr) && val(commits, 'mathlib4', yr);
      if (both) parts.push(h('p', { class: 'gr-foot', html: inlineMd('這一年**兩個版本同時有人在寫**：舊版還在更新，新版一邊搬家一邊長大。') }));
      const ev = EVENTS[yr];
      if (ev) parts.push(h('ul', { class: 'gr-ev' }, ev.map((t) => h('li', { html: inlineMd(t) }))));
      const months = Object.keys(port).filter((m) => m.startsWith(`${yr}-`) && port[m] >= 10);
      if (months.length) {
        const pmax = Math.max(...Object.values(port));
        parts.push(h('div', { class: 'gr-port' }, h('p', {}, `這一年每個月的「feat: port」搬家 commit：`),
          ...months.map((m) => h('div', { class: 'gr-prow' }, h('span', {}, m), h('span', {}, h('span', { style: { width: `${(port[m] / pmax) * 100}%` } })), h('span', {}, String(port[m]))))));
      }
      read.replaceChildren(...parts);
    }
    draw();
    return [
      h('div', { class: 'gr-ctl' }, metric.el),
      chartBox,
      h('div', { class: 'gr-slide' }, prev, range, next),
      read,
      h('p', { class: 'gr-foot' }, '資料：本課沙盒 2026-12-16 對兩個 repo 執行 git log（實跑紀錄第 9、10、7 步）。作者名字是「同一年不同的 commit 作者名字」，同一個人換了名字寫法會被算兩次，所以是人數的上限估計。'),
      h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { q: null, year: 2023, metric: 'commits' }; store.reset(); render(); } }, '重來')),
    ];
  }
  render();
}
