// 三個單元共用：小巷咖啡的網頁菜單（一張小小的網頁）。
// page(h, { where, lines, xmas, tone })
//   where：網頁上方的說明（「客人看到的」「分支上的」）
//   lines：[{ t: 品項或文字, p: 價格（選填）, s: 'new'｜'off'｜'gone'｜'bad'（選填：新的、照你說的拿掉、不該不見卻不見、有問題）, tag: 小標籤（選填） }]
//   xmas：聖誕配色；tone：外框顏色 'ok'｜'bad'（選填）

export const PAGE_CSS = `
.cf-page { min-width: 0; margin: 0; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); overflow: hidden; background: var(--ac-bg); }
.cf-page.is-ok { border-color: var(--ac-ok); }
.cf-page.is-bad { border-color: var(--ac-danger); }
.cf-bar { padding: .35rem .6rem; border-bottom: 1px solid var(--ac-border); background: var(--ac-surface); color: var(--ac-fg-muted); font-size: .8rem; font-weight: 600; line-height: 1.4; }
.cf-body { padding: .5rem .6rem .6rem; }
.cf-name { margin: 0 0 .25rem; font-size: .95rem; font-weight: 700; line-height: 1.4; }
.cf-page.is-xmas .cf-body { border-top: 6px solid var(--ac-danger); background: var(--ac-ok-soft); }
.cf-page.is-xmas .cf-name { color: var(--ac-danger); }
.cf-list { margin: 0; padding: 0; list-style: none; }
.cf-list li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .4rem; margin: 0 -.3rem; padding: .12rem .3rem; border-radius: 4px; font-size: .875rem; line-height: 1.55; }
.cf-t { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.cf-p { flex: none; font-variant-numeric: tabular-nums; }
.cf-tag { flex: none; font-size: .75rem; font-weight: 600; }
.cf-list li.is-new { background: var(--ac-accent-soft); }
.cf-list li.is-new .cf-tag { color: var(--ac-accent); }
.cf-list li.is-bad { background: var(--ac-danger-soft); }
.cf-list li.is-bad .cf-tag { color: var(--ac-danger); }
.cf-list li:is(.is-gone, .is-off) :is(.cf-t, .cf-p) { color: var(--ac-fg-muted); text-decoration: line-through; }
.cf-list li.is-gone .cf-tag { color: var(--ac-danger); }
.cf-list li.is-off .cf-tag { color: var(--ac-ok); }
.cf-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; align-items: start; }
.cf-w { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
.cf-w p { margin: 0; }
.cf-w .ac-btn, .cf-w .ac-choice__btn { min-height: 44px; }
.cf-w .ac-wnote { margin: 0; }
.cf-k { font-size: .85rem; color: var(--ac-fg-muted); }
.cf-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.cf-w [hidden] { display: none !important; }
`;

export function page(h, { where, lines, xmas = false, tone = null }) {
  return h('div', { role: 'group', 'aria-label': where, class: `cf-page${xmas ? ' is-xmas' : ''}${tone ? ` is-${tone}` : ''}` },
    h('div', { class: 'cf-bar' }, where),
    h('div', { class: 'cf-body' },
      h('p', { class: 'cf-name' }, '小巷咖啡'),
      h('ul', { class: 'cf-list' }, lines.map((l) => h('li', { class: l.s ? `is-${l.s}` : null },
        h('span', { class: 'cf-t' }, l.t),
        l.p ? h('span', { class: 'cf-p' }, l.p) : null,
        l.tag ? h('span', { class: 'cf-tag' }, l.tag) : null)))));
}
