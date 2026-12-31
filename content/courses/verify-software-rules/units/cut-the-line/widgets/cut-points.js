// 斷在哪一刻，工單會永遠卡住：資料是實驗紀錄裡某一舊版（修正前）在「一張工單、合併後自動上線」情境的單一意外結果。
// 每個時間點只出一次意外；STUCK 逐點照抄紀錄裡「停在沒有人會再動它的狀態」的點，其他點在紀錄裡沒有違反任何規則。
// 紀錄沒有存這個情境的時間點總數，所以只畫到最後一個會卡住的點（存檔第 68 次、連線第 44 次）。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const MODES = [
  {
    id: 'server', label: '伺服器重新開機', unit: '次存檔', max: 68,
    sides: [{ id: 'before', label: '存檔前一刻' }, { id: 'after', label: '存檔後一刻' }],
    stuck: { before: [27, 28, 57, 58, 67, 68], after: [26, 27, 56, 57, 66, 67] },
    say: (k, s) => `伺服器在第 ${k} 次存檔${s === 'before' ? '的前一刻' : '的後一刻'}重新開機`,
  },
  {
    id: 'worker', label: '工作機斷線', unit: '次連線', max: 44,
    sides: [{ id: 'cut', label: '開始斷線' }],
    stuck: { cut: [14, 19, 21, 23, 25, 28, 29, 32, 33, 35, 44] },
    say: (k) => `工作機在第 ${k} 次連線時開始斷線`,
  },
];
const total = (m) => m.max * m.sides.length;
const stuckCount = (m) => m.sides.reduce((n, s) => n + m.stuck[s.id].length, 0);

const CSS = `
.cp { display: grid; gap: .85rem; line-height: 1.6; }
.cp p { margin: 0; }
.cp-row { display: flex; flex-wrap: wrap; gap: .45rem; }
.cp .ac-btn { min-height: 44px; white-space: normal; }
.cp .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.cp-pick { display: grid; gap: .5rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.cp-pick label { font-weight: 600; }
.cp-pick output { font-variant-numeric: tabular-nums; }
.cp-pick input[type="range"] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.cp-res { padding: .6rem .8rem; border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .96rem; }
.cp-res[data-state="ok"] { border-left-color: var(--ac-ok); }
.cp-res[data-state="bad"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.cp-lane { display: grid; gap: .25rem; }
.cp-lane small { font-size: .82rem; color: var(--ac-fg-muted); }
.cp-strip { display: grid; gap: 1px; height: 30px; }
.cp-strip i { display: block; min-width: 0; border-radius: 1px; background: var(--ac-surface-2); }
.cp-strip i[data-s="ok"] { background: var(--ac-ok); align-self: end; height: 60%; }
.cp-strip i[data-s="bad"] { background: var(--ac-danger); }
.cp-strip i[data-here="true"] { outline: 2px solid var(--ac-fg); outline-offset: 0; }
.cp-legend { display: flex; flex-wrap: wrap; gap: .3rem 1rem; font-size: .84rem; color: var(--ac-fg-muted); }
.cp-legend span { display: inline-flex; align-items: center; gap: .35rem; }
.cp-legend i { width: 9px; height: 18px; border-radius: 1px; background: var(--ac-surface-2); }
.cp-legend i[data-s="ok"] { background: var(--ac-ok); height: 11px; }
.cp-legend i[data-s="bad"] { background: var(--ac-danger); }
.cp-sum { font-weight: 600; }
`;

const blank = () => ({ mode: 'server', at: { server: 10, worker: 10 }, tried: [], all: { server: false, worker: false } });
const okState = (s) => s && typeof s === 'object' && MODES.some((m) => m.id === s.mode) && s.at && s.all && Array.isArray(s.tried)
  && MODES.every((m) => Number.isInteger(s.at[m.id]) && s.at[m.id] >= 1 && s.at[m.id] <= m.max);

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('cuts', { default: blank(), validate: okState, version: 1 });
  let last = null;

  const modeBtns = MODES.map((m) => ({ m, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => { last = null; store.set({ ...store.get(), mode: m.id }); render(); } }, m.label) }));
  const out = h('output', {});
  const slider = h('input', { type: 'range', min: 1, step: 1, id: `cp-${Math.random().toString(36).slice(2, 8)}`, oninput: () => { const s = store.get(); store.set({ ...s, at: { ...s.at, [s.mode]: Number(slider.value) } }); last = null; render(); } });
  const label = h('label', { for: slider.id }, '在第 ', out);
  const go = h('div', { class: 'cp-row' });
  const res = h('div', { class: 'cp-res', role: 'status', 'aria-live': 'polite' });
  const lanes = h('div', { class: 'cp', style: { gap: '.6rem' } });
  const sum = h('p', { class: 'cp-sum' });
  const allBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { const s = store.get(); store.set({ ...s, all: { ...s.all, [s.mode]: true } }); render(); } });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { last = null; store.set(blank()); render(); } }, '重來');
  const key = (s, text) => h('span', {}, h('i', { 'data-s': s, 'aria-hidden': 'true' }), text);

  el.append(h('div', { class: 'cp' },
    h('p', {}, h('strong', {}, '先選要出什麼意外'), '，再挑一個時間點。先在心裡猜會不會出事，再按按鈕。'),
    h('div', { class: 'cp-row', role: 'group', 'aria-label': '出什麼意外' }, modeBtns.map((x) => x.b)),
    h('div', { class: 'cp-pick' }, label, slider, go),
    res, lanes,
    h('div', { class: 'cp-legend' }, key('bad', '永遠卡住'), key('ok', '沒事'), key('', '還沒試')),
    sum,
    h('div', { class: 'cp-row' }, allBtn, reset),
    h('p', { class: 'cp-legend' }, '結果照實驗紀錄逐點列出，不是現場計算。紀錄裡還有別種意外，這裡只放兩種，也只畫到最後一個會卡住的點。')));

  const mode = () => MODES.find((m) => m.id === store.get().mode);
  const isStuck = (m, side, k) => m.stuck[side].includes(k);
  const tag = (m, side, k) => `${m.id}:${side}:${k}`;

  function tryAt(side) {
    const s = store.get();
    const m = mode();
    const k = s.at[m.id];
    const t = tag(m, side, k);
    if (!s.tried.includes(t)) store.set({ ...s, tried: [...s.tried, t] });
    last = { side, k };
    render();
  }

  function render() {
    const s = store.get();
    const m = mode();
    const k = s.at[m.id];
    modeBtns.forEach((x) => x.b.setAttribute('aria-pressed', String(x.m === m)));
    slider.max = m.max;
    slider.value = k;
    slider.setAttribute('aria-valuetext', `第 ${k} ${m.unit}`);
    out.textContent = `${k} ${m.unit}（1 到 ${m.max}）`;
    if (go.dataset.mode !== m.id) {
      go.dataset.mode = m.id;
      go.replaceChildren(...m.sides.map((side) => h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => tryAt(side.id) }, m.id === 'server' ? `在${side.label}重開機` : '在這裡斷線')));
    }
    if (last) {
      const bad = isStuck(m, last.side, last.k);
      res.dataset.state = bad ? 'bad' : 'ok';
      res.replaceChildren(h('strong', {}, bad ? '✗ 永遠卡住。' : '✓ 沒事。'), ` ${m.say(last.k, last.side)}，${bad ? '機器都回來之後，這張工單還是沒有人會再動它。' : '之後接著做完，沒有違反規則。'}`);
    } else {
      res.removeAttribute('data-state');
      res.replaceChildren('拉動上面的滑桿挑一個時間點，再按按鈕。');
    }
    const seen = (side, i) => s.all[m.id] || s.tried.includes(tag(m, side, i));
    lanes.replaceChildren(...m.sides.map((side) => {
      const strip = h('div', { class: 'cp-strip', role: 'img', style: { gridTemplateColumns: `repeat(${m.max}, minmax(0, 1fr))` } },
        Array.from({ length: m.max }, (_, i) => h('i', { 'data-s': seen(side.id, i + 1) ? (isStuck(m, side.id, i + 1) ? 'bad' : 'ok') : '', 'data-here': String(i + 1 === k) })));
      const shown = m.stuck[side.id].filter((i) => seen(side.id, i));
      strip.setAttribute('aria-label', `${side.label}：${shown.length ? `第 ${shown.join('、')} ${m.unit}會永遠卡住` : '目前沒有看到會卡住的點'}`);
      return h('div', { class: 'cp-lane' }, h('small', {}, `${m.id === 'server' ? side.label : '每一次連線'}（第 1 到 ${m.max} ${m.unit}）`), strip);
    }));
    const mine = s.tried.filter((t) => t.startsWith(`${m.id}:`));
    const hit = mine.filter((t) => { const [, side, i] = t.split(':'); return isStuck(m, side, Number(i)); }).length;
    sum.textContent = s.all[m.id]
      ? `這裡畫出來的 ${total(m)} 個點裡，有 ${stuckCount(m)} 個會永遠卡住。${mine.length ? `你自己挑的 ${mine.length} 個點，碰到 ${hit} 個。` : ''}`
      : `你試了 ${mine.length} 個點，碰到 ${hit} 個會卡住的。這裡畫出來的有 ${total(m)} 個點。`;
    allBtn.textContent = `把這 ${total(m)} 個點全部試一次`;
    allBtn.disabled = s.all[m.id];
  }

  render();
}
