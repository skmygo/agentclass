// 「找到的一條路」路線圖：從找到題目到發分的每一站，標出已完成、目前在這裡、還沒到。
// 點任一站（或用播放器逐站走）看那一站發生的事；有 ask 的站（申請例外、送出）先問讀者「你會怎麼做？」。
// 事實來源：擁有者附件 earn-points-facts.md 第四節（2026-12-17～18）與 earn-points-result-facts.md（2026-12-18～23）。
// 資料放在 <ac-widget> 內嵌 JSON：
// {stages: [{id, label, state: 'done'|'now'|'todo', title, items: [行內 Markdown…], ask?: {q, options: [{t, ok}], explain}}], risk, nowTag?}
// nowTag：「目前在這裡」那一站的狀態標籤文字（例如帶日期）；沒給時用「目前在這裡」。

import { KIT_CSS, ask } from '../../_shared/leankit.js';

const CSS = `
.rt { display: grid; gap: .7rem; }
.rt-track { --rt-n: 9; display: grid; grid-template-columns: repeat(var(--rt-n), minmax(0, 1fr)); margin: 0; padding: 1.5rem 0 0; list-style: none; position: relative; }
.rt-step { position: relative; display: flex; flex-direction: column; align-items: center; min-width: 0; }
.rt-step::before { content: ''; position: absolute; top: 17px; left: -50%; width: 100%; height: 3px; background: var(--ac-border-strong); z-index: 0; }
.rt-step:first-child::before { display: none; }
.rt-step.is-done::before, .rt-step.is-now::before { background: var(--ac-ok); }
.rt-btn { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: .25rem; background: none; border: 0; padding: 0 .1rem; cursor: pointer;
  color: var(--ac-fg); font: inherit; min-width: 0; width: 100%; border-radius: var(--ac-radius-sm); }
.rt-btn:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.rt-dot { width: 36px; height: 36px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: .9rem;
  border: 2px dashed var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg-muted); flex: none; }
.rt-step.is-done .rt-dot { border-style: solid; border-color: var(--ac-ok); background: var(--ac-ok); color: var(--ac-bg); }
.rt-step.is-now .rt-dot { border-style: solid; border-color: var(--ac-accent); background: var(--ac-bg); color: var(--ac-accent); box-shadow: 0 0 0 4px var(--ac-accent-soft); }
.rt-step.is-sel .rt-dot { outline: 3px solid var(--ac-fg); outline-offset: 2px; }
.rt-lab { font-size: .78rem; line-height: 1.3; text-align: center; overflow-wrap: anywhere; color: var(--ac-fg-muted); }
.rt-step.is-sel .rt-lab { color: var(--ac-fg); font-weight: 700; }
.rt-here { position: absolute; top: -1.45rem; left: 50%; transform: translateX(-50%); white-space: nowrap; font-size: .74rem; font-weight: 700;
  color: var(--ac-bg); background: var(--ac-accent); padding: .05rem .45rem; border-radius: 999px; z-index: 2; }
@keyframes rt-pulse { 0%, 100% { box-shadow: 0 0 0 4px var(--ac-accent-soft); } 50% { box-shadow: 0 0 0 8px var(--ac-accent-soft); } }
.rt-step.is-now .rt-dot { animation: rt-pulse 2.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .rt-step.is-now .rt-dot { animation: none; } }
@container (max-width: 600px) {
  .rt-track { grid-template-columns: minmax(0, 1fr); padding: 0; gap: .15rem; }
  .rt-step { flex-direction: row; align-items: stretch; }
  .rt-step::before { top: -50%; left: 16.5px; width: 3px; height: 100%; }
  .rt-btn { flex-direction: row; justify-content: flex-start; gap: .6rem; padding: .2rem 0; min-height: 40px; }
  .rt-lab { text-align: left; font-size: .9rem; }
  .rt-here { position: static; transform: none; margin-left: auto; align-self: center; order: 2; }
}
.rt-panel { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .65rem .8rem; display: grid; gap: .5rem; }
.rt-panel h4 { margin: 0; font-size: 1.05rem; display: flex; flex-wrap: wrap; gap: .3rem .6rem; align-items: baseline; }
.rt-tag { font-size: .78rem; font-weight: 700; border-radius: 999px; padding: .05rem .5rem; border: 1px solid var(--ac-border-strong); color: var(--ac-fg-muted); }
.rt-tag.is-done { border-color: var(--ac-ok); color: var(--ac-ok); }
.rt-tag.is-now { border-color: var(--ac-accent); color: var(--ac-accent); }
.rt-panel ul { margin: 0; padding-left: 1.15rem; display: grid; gap: .2rem; }
.rt-risk { margin: 0; padding: .45rem .6rem; border-left: 3px solid var(--ac-danger); background: var(--ac-danger-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; }
.rt-jump { justify-self: start; }
`;

const BASE_TAG = { done: '已完成', now: '目前在這裡', todo: '還沒到' };

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  ctx.css(KIT_CSS + CSS);
  const TAG = { ...BASE_TAG, ...(typeof ctx.data?.nowTag === 'string' && ctx.data.nowTag ? { now: ctx.data.nowTag } : {}) };
  const stages = (ctx.data?.stages || []).filter((s) => s && s.id && s.label && TAG[s.state]);
  if (stages.length < 3) throw new Error('路線圖的資料不完整（內嵌 JSON 的 stages）');
  const nowI = stages.findIndex((s) => s.state === 'now');

  const store = ctx.persist('route', { default: { asks: {} }, validate: (v) => v && typeof v.asks === 'object' });
  const st = structuredClone(store.get());

  const track = h('ol', { class: 'rt-track', style: { '--rt-n': String(stages.length) }, 'aria-label': '從找到題目到發分的每一站' });
  const panel = h('div', { class: 'rt-panel', 'aria-live': 'polite' });
  const btns = stages.map((s, i) => h('button', {
    type: 'button', class: 'rt-btn', 'aria-label': `第 ${i + 1} 站：${s.label}（${TAG[s.state]}）`,
    onclick: () => player.go(i),
  }, h('span', { class: 'rt-dot', 'aria-hidden': 'true' }, s.state === 'done' ? '✓' : String(i + 1)), h('span', { class: 'rt-lab' }, s.label)));
  track.append(...stages.map((s, i) => h('li', { class: `rt-step is-${s.state}` },
    s.state === 'now' ? h('span', { class: 'rt-here' }, '目前在這裡') : null, btns[i])));

  function show(i) {
    const s = stages[i];
    track.querySelectorAll('.rt-step').forEach((li, k) => li.classList.toggle('is-sel', k === i));
    btns.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'step' : 'false'));
    const kids = [
      h('h4', {}, h('span', {}, `${i + 1}. ${s.title || s.label}`), h('span', { class: `rt-tag is-${s.state}` }, TAG[s.state])),
    ];
    if (s.ask) {
      const box = ask(ctx, {
        ...s.ask, picked: st.asks[s.id] ?? null,
        onPick: (p) => { st.asks[s.id] = p; store.set(st); list.hidden = false; },
      });
      kids.push(box);
    }
    const list = h('ul', {}, ...(s.items || []).map((t) => h('li', { html: inlineMd(t) })));
    list.hidden = !!s.ask && st.asks[s.id] == null;
    kids.push(list);
    if (s.state === 'now' && ctx.data?.risk) kids.push(h('p', { class: 'rt-risk', html: inlineMd(ctx.data.risk) }));
    if (i !== nowI && nowI >= 0) {
      kids.push(h('button', { type: 'button', class: 'ac-btn ac-btn--sm rt-jump', onclick: () => { player.go(nowI); btns[nowI].focus(); } }, '跳到「目前在這裡」'));
    }
    panel.replaceChildren(...kids);
  }

  const player = ctx.stepper({ count: stages.length, render: (i) => show(i), interval: 3800, counter: (i, n) => `第 ${i + 1}／${n} 站` });
  el.append(h('div', { class: 'rt' }, track, player.el, panel));
}
