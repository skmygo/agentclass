// 這句話放哪一格？七句像新聞會寫的說法，讀者分成「AI 做的／人做的／推測或不知道」。
// 每句的正解都照單元裡用到的來源：新加坡政府開發團隊的檢討、CrowdStrike 的分析、
// 雲端安全聯盟的整理與 PHP 基金會。選錯可以改選；每句選完顯示出處為什麼只能到那一格。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const AI = 'ai';
const HUMAN = 'human';
const UNSURE = 'unsure';
const BINS = [
  { id: AI, label: 'AI 做的' },
  { id: HUMAN, label: '人做的' },
  { id: UNSURE, label: '推測或不知道' },
];

const ITEMS = [
  { id: 'breach', t: '「這波攻擊攻破了約 290 個組織。」', ans: UNSURE,
    why: 'CrowdStrike 寫的是「鎖定」約 290 個組織。實際被攻破多少，沒有公開；寫成「攻破」就說過頭了。' },
  { id: 'tasks', t: '「AI 代理拆任務、查漏洞、寫攻擊程式、寫回報。」', ans: AI,
    why: 'CrowdStrike 從攻擊者主機上的對話紀錄看到的：操作者定目標，其餘幾乎都是代理做的。' },
  { id: 'one', t: '「這波行動只有一名操作者在指揮。」', ans: UNSURE,
    why: 'CrowdStrike 的原句是「很可能」只有一名操作者，這是推測。把「很可能」拿掉，推測就變成了事實。' },
  { id: 'targets', t: '「挑目標、提供外洩的帳號密碼和攻擊程式。」', ans: HUMAN,
    why: 'CrowdStrike 寫明：操作者提供目標名單、帳密、攻擊程式與攻擊指引。' },
  { id: 'signup', t: '「停車 App 後台的那個帳號，是 AI 自己註冊的。」', ans: UNSURE,
    why: '官方檢討只列出攻擊者用的是一套 AI 攻擊工具，沒有說哪些步驟由 AI 自動完成、人介入多少。是 AI 還是人註冊的，不知道。' },
  { id: 'found', t: '「AI 協助研究人員找到 PHP 的重大漏洞。」', ans: AI,
    why: '這是確定的：其中一家回報漏洞的資安公司說，他們用 AI 工具輔助找到它（雲端安全聯盟整理）。修補由 PHP 團隊的人來做。' },
  { id: 'early', t: '「PHP 漏洞公開前 4 天那次攻擊嘗試，是 AI 做的。」', ans: UNSURE,
    why: '沒有人這樣說，也沒有證據和 AI 有關。記錄到這次嘗試的單位也說，不清楚對方是怎麼提早知道這個漏洞的。' },
];

const CSS = `
.cl { display: grid; gap: .85rem; line-height: 1.6; }
.cl p { margin: 0; }
.cl-lead { font-size: .95rem; }
.cl-list { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.cl-item { margin: 0; padding: .65rem .8rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.cl-item[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.cl-item[data-state="miss"] { border-left: 4px solid var(--ac-warn); }
.cl-head { display: flex; justify-content: space-between; align-items: baseline; gap: .6rem; }
.cl-text { font-weight: 700; }
.cl-tag { flex: none; font-size: .82rem; font-weight: 700; }
[data-state="ok"] .cl-tag { color: var(--ac-ok); }
[data-state="miss"] .cl-tag { color: var(--ac-warn); }
.cl-bins { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem; margin-top: .5rem; }
.cl .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; padding: .35rem .4rem; font-size: .9rem; line-height: 1.3; }
.cl .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.cl-why { margin-top: .5rem; font-size: .95rem; }
.cl-why:empty { display: none; }
.cl-end { display: grid; gap: .45rem; padding: .75rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.cl-end[hidden] { display: none; }
.cl-end h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.cl-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.cl-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.cl-foot .ac-btn { flex: none; }
`;

const valid = (v) => v && typeof v === 'object'
  && Object.entries(v).every(([k, x]) => ITEMS.some((it) => it.id === k) && BINS.some((b) => b.id === x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('bins', { default: {}, validate: valid });

  const views = ITEMS.map((it) => {
    const tag = h('span', { class: 'cl-tag' });
    const why = h('p', { class: 'cl-why', 'aria-live': 'polite' });
    const btns = BINS.map((b) => h('button', {
      type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
      onclick: () => { store.set({ ...store.get(), [it.id]: b.id }); render(); },
    }, b.label));
    const li = h('li', { class: 'cl-item' },
      h('div', { class: 'cl-head' }, h('p', { class: 'cl-text' }, it.t), tag),
      h('div', { class: 'cl-bins', role: 'group', 'aria-label': `${it.t} 放哪一格` }, btns),
      why);
    return { it, tag, why, btns, li };
  });

  const score = h('p', { role: 'status' });
  const end = h('div', { class: 'cl-end', hidden: true },
    h('h4', {}, '七句裡，四句只能放「推測或不知道」'),
    score,
    h('p', {}, '讀 AI 攻擊的新聞，先找出處怎麼寫：寫「很可能」的是推測，寫「鎖定」的不是「攻破」，沒有說哪一步是 AI 做的，就是不知道。'));
  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); render(); views[0].btns[0].focus({ preventScroll: true }); },
  }, '重來');

  el.append(h('div', { class: 'cl' },
    h('p', { class: 'cl-lead' }, '下面七句，像新聞會寫的說法。照這個單元用到的來源，每一句該放哪一格？'),
    h('ol', { class: 'cl-list' }, views.map((v) => v.li)),
    end,
    h('div', { class: 'cl-foot' }, h('small', {}, '七句是我們照三件事改寫的說法，正解依各自的來源。'), reset)));

  function render() {
    const picks = store.get();
    let n = 0;
    let right = 0;
    for (const v of views) {
      const pick = picks[v.it.id];
      v.btns.forEach((b, i) => b.setAttribute('aria-pressed', String(pick === BINS[i].id)));
      if (!pick) {
        v.li.dataset.state = '';
        v.tag.textContent = '';
        v.why.textContent = '';
        continue;
      }
      n += 1;
      const ok = pick === v.it.ans;
      if (ok) right += 1;
      v.li.dataset.state = ok ? 'ok' : 'miss';
      v.tag.textContent = ok ? '✓ 對' : '再想想';
      const label = BINS.find((b) => b.id === v.it.ans).label;
      v.why.replaceChildren(h('strong', {}, ok ? '對。' : `這句應該放「${label}」。`), v.it.why);
    }
    end.hidden = n < ITEMS.length;
    score.textContent = `七句裡，你放對了 ${right} 句。${right < ITEMS.length ? '標著「再想想」的，可以改選一次。' : ''}`;
    reset.disabled = n === 0;
  }

  render();
}
