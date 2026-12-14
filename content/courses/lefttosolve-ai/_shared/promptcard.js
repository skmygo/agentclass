// 提示詞卡片：每個步驟「交給 AI 的提示詞」。讀者先填自己的值（GitHub 帳號、題號、PR 編號…），
// 卡片即時代入並標亮，一鍵複製；卡片下方列出「AI 回報後你要檢查的事」與「看到就喊停的訊號」。
// 填過的值存在讀者瀏覽器，整門課共用（在單元 2 填的帳號，單元 5 的卡片也會帶入）。
//
// 用法（單元的 widgets/prompts.js 只寫一行）：export { mount } from '../../_shared/promptcard.js';
// <ac-widget src="./widgets/prompts.js"> 內嵌 JSON：
// { "cards": [ { "id": "setup", "step": "步驟 1", "title": "安裝環境", "when": "什麼時候用（行內 Markdown）",
//                "prompt": "提示詞全文，可用 {{handle}}、{{problem}}、{{pr}}、{{folder}}",
//                "checks": ["AI 回報後要檢查的事（行內 Markdown）"], "stop": ["看到就喊停的訊號"] } ] }

const VARS = {
  handle: {
    label: 'GitHub 帳號', placeholder: '你的帳號', example: '例：octocat',
    re: /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/,
    bad: '帳號只能有英數字與連字號（-），不能以連字號開頭或結尾，最多 39 字。',
  },
  problem: {
    label: '題號', placeholder: '題號', example: '例：mo-458116.R1.H1',
    re: /^[a-z][a-z0-9]*-[A-Za-z0-9._-]{1,80}$/,
    bad: '題號像 `mo-191593` 或 `mo-458116.R1.H1`：小寫字頭、一個連字號，後面是英數字與 `.`。',
  },
  pr: {
    label: 'PR 編號', placeholder: 'PR 編號', example: '例：293031',
    re: /^[1-9][0-9]{0,8}$/,
    bad: 'PR 編號是純數字（網址最後那一段），例如 `293031`。',
  },
  folder: {
    label: '工作資料夾', placeholder: '工作資料夾', example: '例：~/work/mathsolve',
    re: /^[~./A-Za-z0-9_][~./A-Za-z0-9_ -]{0,120}$/,
    bad: '請用英數字路徑（例如 `~/work/mathsolve`），避免中文與特殊符號，AI 在終端機裡比較不會出錯。',
  },
};
const STORE = 'ac:lefttosolve-ai:vars';

const CSS = `
.pc { display: grid; gap: .75rem; }
.pc-vars { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: .5rem .75rem; }
.pc-var { display: grid; gap: .2rem; font-size: .9rem; }
.pc-var > span { color: var(--ac-fg-muted); font-size: .85rem; }
.pc-var input { font: inherit; font-family: var(--ac-font-mono); font-size: .9rem; min-height: 38px; padding: .3rem .55rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); width: 100%; box-sizing: border-box; }
.pc-var input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.pc-var input[aria-invalid="true"] { border-color: var(--ac-danger); }
.pc-var small { color: var(--ac-danger); font-size: .8rem; }
.pc-var small:empty { display: none; }
.pc-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); overflow: hidden; }
.pc-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: .35rem .6rem; padding: .6rem .8rem; border-bottom: 1px solid var(--ac-border); }
.pc-step { font-size: .78rem; font-weight: 600; color: var(--ac-accent-fg); background: var(--ac-accent); border-radius: 999px; padding: .1rem .55rem; }
.pc-title { font-weight: 700; }
.pc-when { flex-basis: 100%; color: var(--ac-fg-muted); font-size: .88rem; }
.pc-body { position: relative; padding: .7rem .8rem; }
.pc-prompt { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: var(--ac-font-mono); font-size: .86rem; line-height: 1.65;
  background: var(--ac-bg); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .65rem .75rem; color: var(--ac-fg); }
.pc-v { border-radius: 4px; padding: 0 .2em; background: var(--ac-ok-soft); color: var(--ac-fg); font-weight: 600; box-shadow: inset 0 -2px 0 var(--ac-ok); }
.pc-v.is-empty { background: var(--ac-warn-soft); box-shadow: inset 0 -2px 0 var(--ac-warn); font-weight: 400; }
.pc-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-top: .55rem; }
.pc-actions .ac-btn { min-height: 38px; }
.pc-status { font-size: .86rem; color: var(--ac-fg-muted); }
.pc-status.is-warn { color: var(--ac-warn); }
.pc-status.is-ok { color: var(--ac-ok); }
.pc-lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: .6rem; padding: 0 .8rem .8rem; }
.pc-list { border-radius: var(--ac-radius-sm); padding: .5rem .7rem; font-size: .9rem; }
.pc-list h4 { margin: 0 0 .3rem; font-size: .86rem; }
.pc-list ul { margin: 0; padding-left: 1.1rem; }
.pc-list li { margin: .15rem 0; }
.pc-list.is-check { background: var(--ac-info-soft); }
.pc-list.is-stop { background: var(--ac-danger-soft); }
.pc-list.is-stop h4 { color: var(--ac-danger); }
`;

function loadVars() {
  try { const v = JSON.parse(localStorage.getItem(STORE) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function saveVars(v) {
  try { localStorage.setItem(STORE, JSON.stringify(v)); } catch { /* 無痕模式等：不保存也能用 */ }
  window.dispatchEvent(new CustomEvent('pc-vars'));   // 同一頁的其他卡片也更新（storage 事件只通知其他分頁）
}

export function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, copyText, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const cards = (ctx.data?.cards || []).filter((c) => c && c.prompt);
  if (!cards.length) throw new Error('提示詞卡片沒有資料（內嵌 JSON 的 cards）');

  const used = [...new Set(cards.flatMap((c) => [...c.prompt.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])))].filter((k) => VARS[k]);
  const vals = loadVars();
  const root = h('div', { class: 'pc' });
  el.append(root);

  // 讀者要填的值
  const inputs = {};
  if (used.length) {
    const box = h('div', { class: 'pc-vars' });
    for (const k of used) {
      const spec = VARS[k];
      const err = h('small', { id: `${ctx.el.id || 'pc'}-${k}-err-${Math.random().toString(36).slice(2, 7)}` });
      const inp = h('input', {
        type: 'text', value: vals[k] || '', placeholder: spec.example, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off',
        'aria-describedby': err.id,
      });
      inp.addEventListener('input', () => {
        const v = inp.value.trim();
        const ok = !v || spec.re.test(v);
        inp.setAttribute('aria-invalid', String(!ok));
        err.innerHTML = ok ? '' : inlineMd(spec.bad);
        const all = loadVars();
        if (ok && v) all[k] = v; else delete all[k];
        saveVars(all);
        renderCard();
      });
      inputs[k] = inp;
      box.append(h('label', { class: 'pc-var' }, h('span', {}, spec.label), inp, err));
    }
    root.append(box);
  }

  const value = (k) => {
    const v = inputs[k]?.value.trim();
    return v && VARS[k]?.re.test(v) ? v : '';
  };

  // 卡片（多張時用按鈕切換）
  let cur = 0;
  if (cards.length > 1) {
    const pick = choiceGroup(cards.map((c, i) => ({ id: String(i), label: `${c.step ? `${c.step}　` : ''}${c.title}` })), {
      label: '選擇提示詞卡片', value: '0', onChange: (id) => { if (id != null) { cur = Number(id); renderCard(); } },
    });
    root.append(pick.el);
  }
  const cardBox = h('div');
  root.append(cardBox);

  function fill(c) {
    const missing = new Set();
    const text = c.prompt.replace(/\{\{(\w+)\}\}/g, (m, k) => {
      if (!VARS[k]) return m;
      const v = value(k);
      if (!v) { missing.add(k); return `<${VARS[k].placeholder}>`; }
      return v;
    });
    const html = escapeHtml(c.prompt).replace(/\{\{(\w+)\}\}/g, (m, k) => {
      if (!VARS[k]) return m;
      const v = value(k);
      return v ? `<mark class="pc-v">${escapeHtml(v)}</mark>` : `<mark class="pc-v is-empty">&lt;${escapeHtml(VARS[k].placeholder)}&gt;</mark>`;
    });
    return { text, html, missing };
  }

  function renderCard() {
    const c = cards[cur];
    const { text, html, missing } = fill(c);
    const status = h('span', { class: `pc-status ${missing.size ? 'is-warn' : ''}`, 'aria-live': 'polite' },
      missing.size ? `還有 ${missing.size} 個空格沒填：${[...missing].map((k) => VARS[k].label).join('、')}（複製時會保留 <…> 讓你自己改）` : '已代入你填的值');
    const btn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '複製提示詞');
    btn.addEventListener('click', async () => {
      const ok = await copyText(text);
      status.className = `pc-status ${ok ? 'is-ok' : 'is-warn'}`;
      status.textContent = ok ? '已複製。貼到 Claude Code 的輸入框，送出前再看一眼。' : '複製失敗：請手動選取上面的文字複製。';
    });
    const lists = [];
    if (c.checks?.length) lists.push(h('div', { class: 'pc-list is-check' }, h('h4', {}, 'AI 回報後，你要檢查'), h('ul', {}, c.checks.map((t) => h('li', { html: inlineMd(t) })))));
    if (c.stop?.length) lists.push(h('div', { class: 'pc-list is-stop' }, h('h4', {}, '看到這些就喊停'), h('ul', {}, c.stop.map((t) => h('li', { html: inlineMd(t) })))));
    cardBox.replaceChildren(h('article', { class: 'pc-card', 'aria-label': `提示詞卡片：${c.title}` },
      h('div', { class: 'pc-head' },
        c.step ? h('span', { class: 'pc-step' }, c.step) : null,
        h('span', { class: 'pc-title', html: inlineMd(c.title) }),
        c.when ? h('span', { class: 'pc-when', html: inlineMd(c.when) }) : null),
      h('div', { class: 'pc-body' },
        h('pre', { class: 'pc-prompt', tabindex: '0', 'aria-label': '提示詞全文', html }),
        h('div', { class: 'pc-actions' }, btn, status)),
      lists.length ? h('div', { class: 'pc-lists' }, lists) : null));
  }
  renderCard();
  // 其他單元或同頁另一張卡片改了值：重新讀
  const sync = () => {
    const v = loadVars();
    for (const k of used) if (document.activeElement !== inputs[k]) inputs[k].value = v[k] || '';
    renderCard();
  };
  ctx.on(window, 'storage', (e) => { if (e.key === STORE) sync(); });
  ctx.on(window, 'pc-vars', sync);
}
