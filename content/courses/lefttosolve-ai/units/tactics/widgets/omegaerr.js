// 把第 6 行的 linarith 換成 omega 的沙盒實跑結果（runs/steps.json 的同一步，依指令找）。
// 和 <ac-run> 顯示的是同一份已簽章的紀錄，只是長行在框內自動換行：
// 手機（390px）不用橫捲，就看得到標亮的「No usable constraints found」。紀錄本身不改。
import { KIT_CSS, outBox } from '../../_shared/leankit.js';

const CSS = `
.oe { display: grid; gap: .45rem; }
.oe-note { margin: 0; font-size: .92rem; }
.oe-term { margin: 0; border-radius: var(--ac-radius-sm); overflow: hidden; }
.oe-cmd { margin: 0; padding: .5rem .65rem 0; background: var(--ac-term-bg); color: var(--ac-term-fg);
  font: .8rem/1.55 var(--ac-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.oe-cmd .oe-ps { color: var(--ac-ansi-2); user-select: none; }
.oe-term .lk-out { border-radius: 0; }
.oe-env { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
`;

export async function mount(el, ctx) {
  const { h, inlineMd, findStep } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('steps');
  const hit = findStep(run, (s) => /6s\/linarith\/omega\//.test(String(s.cmd)));
  if (!hit) throw new Error('runs/steps.json 找不到把第 6 行換成 omega 的那一步');
  const s = hit.step;
  const tools = run.env?.tools || {};
  const envBits = [
    tools.lean ? `Lean ${tools.lean}` : '',
    tools.mathlib ? `Mathlib ${tools.mathlib}` : '',
    run.env?.image || '',
  ].filter(Boolean).join('＋');
  const kids = [];
  if (s.note) kids.push(h('p', { class: 'oe-note', html: inlineMd(s.note) }));
  kids.push(h('figure', { class: 'oe-term' },
    h('pre', { class: 'oe-cmd', 'aria-label': '指令' }, h('span', { class: 'oe-ps', 'aria-hidden': 'true' }, '$ '), String(s.cmd)),
    outBox(ctx, s.output, { hl: ['No usable constraints found'], exit: s.exit_code, label: 'Lean 的輸出' })));
  if (envBits) kids.push(h('p', { class: 'oe-env' }, `沙盒實跑（${envBits}），長行在框內自動換行。`));
  el.append(h('div', { class: 'oe' }, ...kids));
}
