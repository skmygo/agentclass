// 「這一包要放什麼？」勾選要交給 AI 的東西，當場看到：框裡的份量、這封信要回答的三件事答不答得出來、
// 以及提醒（缺了、錯了、打架、太多、還沒確認、不該給）。放對了，產生一段可以直接貼給 AI 的交代。
// 所有後果都從「框裡有什麼」推出來，不預測 AI 會怎麼寫。情境與數字是課程編的例子。
import { makeTray } from '../../_shared/tray.js';

const ITEMS = [
  { id: 'letter', label: '王小姐的來信', sub: '說水壺底部漏水，問能不能退、運費誰出、怎麼寄回', pages: 1 },
  { id: 'order', label: '她的訂單紀錄', sub: '電熱水壺一台，12 月 20 日到貨', pages: 1 },
  { id: 'rule26', label: '退貨規定（2026 年 11 月版）', sub: '現在有效。到貨 30 天內可退；有瑕疵，運費公司出；用超商寄件代碼寄回', pages: 2 },
  { id: 'rule24', label: '退貨規定（2024 年版）', sub: '已經作廢。到貨 7 天內可退；運費一律客人出；自行寄回', pages: 2 },
  { id: 'mailbox', label: '客服信箱全部 312 封信', sub: '王小姐的那一封也在裡面', pages: 400 },
  { id: 'catalog', label: '產品型錄', sub: '180 頁，所有商品的規格', pages: 180 },
  { id: 'rumor', label: '同事在群組說的一句話', sub: '「聽說退貨期限改成 14 天了？」', pages: 0 },
  { id: 'others', label: '其他客人的姓名電話名單', sub: '上個月所有退貨的客人', pages: 3 },
  { id: 'sample', label: '一封寫得好的舊回信', sub: '給它看你們回信的口氣', pages: 1 },
];
const NEED = ['letter', 'order', 'rule26'];
const BAD = ['rule24', 'mailbox', 'catalog', 'rumor', 'others'];
// 勾選後在那一項旁邊立刻顯示的判定（窄螢幕上，框和三件事在清單下面，這裡先給就近的回饋）
const VERDICT = {
  letter: ['需要', 'ok'], order: ['需要', 'ok'], rule26: ['需要', 'ok'],
  rule24: ['錯了：已作廢', 'bad'], mailbox: ['太多', 'warn'], catalog: ['太多', 'warn'],
  rumor: ['還沒確認', 'bad'], others: ['不該給', 'bad'], sample: ['可給可不給', null],
};
const SHORT = { letter: '來信', order: '訂單紀錄', rule26: '2026 年 11 月版', rule24: '2024 年版', rumor: '群組那句' };

const CSS = `
.cp { display: grid; gap: .9rem; }
.cp p { margin: 0; }
.cp-task { border-left: 4px solid var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); padding: .55rem .75rem; border-radius: var(--ac-radius-sm); }
.cp-task strong { display: block; font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; margin-bottom: .15rem; }
.cp-grid { display: grid; gap: .9rem; }
@container (min-width: 660px) { .cp-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; } }
.cp-side { display: grid; gap: .8rem; }
.cp-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .35rem; }
.cp-list li { margin: 0; }
.cp-list label { display: grid; grid-template-columns: auto 1fr; gap: .15rem .55rem; align-items: start; padding: .5rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; min-height: 44px; color: var(--ac-fg); }
.cp-list label:hover { border-color: var(--ac-accent); }
.cp-list input { width: 1.15rem; height: 1.15rem; margin: .2rem 0 0; accent-color: var(--ac-accent); }
.cp-list input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.cp-list .cp-name { font-weight: 600; }
.cp-list small { grid-column: 2; color: var(--ac-fg-muted); font-size: .82rem; line-height: 1.45; }
.cp-list label.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.cp-verdict { display: inline-block; font-size: .76rem; font-weight: 700; border: 1px solid currentColor; border-radius: 999px; padding: 0 .5rem; margin-left: .15rem; color: var(--ac-fg-muted); white-space: nowrap; vertical-align: .05em; }
.cp-verdict[hidden] { display: none; }
.cp-verdict[data-tone="ok"] { color: var(--ac-ok); }
.cp-verdict[data-tone="warn"] { color: var(--ac-warn); }
.cp-verdict[data-tone="bad"] { color: var(--ac-danger); }
.cp-meter { display: grid; gap: .25rem; }
.cp-bar { height: 10px; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.cp-bar span { display: block; height: 100%; background: var(--ac-accent); border-radius: 999px; transition: width .25s var(--ac-ease); }
.cp-bar.is-heavy span { background: var(--ac-warn); }
@media (prefers-reduced-motion: reduce) { .cp-bar span { transition: none; } }
.cp-qs { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .6rem .7rem; background: var(--ac-bg); display: grid; gap: .45rem; }
.cp-qs__t { margin: 0; font-size: .95rem; font-weight: 700; color: var(--ac-fg); }
.cp-qs ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; }
.cp-qs li { margin: 0; display: grid; grid-template-columns: 1.4rem 1fr; gap: .4rem; font-size: .9rem; color: var(--ac-fg); line-height: 1.5; }
.cp-qs li b { font-weight: 700; }
.cp-ic { font-weight: 700; text-align: center; }
.cp-ic[data-s="ok"] { color: var(--ac-ok); }
.cp-ic[data-s="bad"] { color: var(--ac-danger); }
.cp-ic[data-s="warn"] { color: var(--ac-warn); }
.cp-alerts ul { margin: .3rem 0 0; padding-left: 1.2rem; }
.cp-alerts li { margin: .2rem 0; }
.cp-prompt { display: grid; gap: .5rem; }
.cp-prompt[hidden] { display: none; }
.cp-prompt pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-family: var(--ac-font-mono); font-size: .86rem; line-height: 1.6; background: var(--ac-code-bg); color: var(--ac-code-fg); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; }
.cp-acts { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.cp-acts .ac-btn { min-height: 44px; }
`;

export function mount(el, ctx) {
  const { h, note, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('picked', {
    default: [],
    validate: (v) => Array.isArray(v) && v.every((x) => ITEMS.some((i) => i.id === x)),
    version: 1,
  });
  const on = new Set(store.get());

  const tray = makeTray(ctx, { title: '這一次交給它的東西', empty: '還是空的。從清單勾選要交給它的東西。' });
  const boxes = new Map();
  const list = h('ul', { class: 'cp-list', 'aria-label': '手邊的東西' }, ITEMS.map((it) => {
    const input = h('input', { type: 'checkbox', checked: on.has(it.id), onchange: () => toggle(it.id, input.checked) });
    const verdict = h('span', { class: 'cp-verdict', 'data-tone': VERDICT[it.id][1], hidden: true }, VERDICT[it.id][0]);
    const label = h('label', {}, input, h('span', { class: 'cp-name' }, it.label, ' ', verdict), h('small', {}, it.sub));
    boxes.set(it.id, { input, label, verdict });
    return h('li', {}, label);
  }));

  const meterText = h('span');
  const bar = h('div', { class: 'cp-bar', 'aria-hidden': 'true' }, h('span'));
  const meter = h('div', { class: 'cp-meter' }, meterText, bar);

  const qList = h('ul');
  const qs = h('div', { class: 'cp-qs', 'aria-live': 'polite' }, h('p', { class: 'cp-qs__t' }, '這封信要回答的三件事，答得出來嗎？'), qList);
  const alerts = note({ tone: 'info' });
  alerts.classList.add('cp-alerts');

  const pre = h('pre');
  const promptBox = h('div', { class: 'cp-prompt', hidden: true },
    h('p', {}, h('strong', {}, '可以直接貼給 AI 的交代：'), '（真的遇到時，貼上這段，再把那幾份附上去）'),
    pre,
    h('div', { class: 'cp-acts' }, copyButton(() => pre.textContent, { label: '複製這段交代', text: true })));

  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: reset }, '全部清掉重來');

  el.append(h('div', { class: 'cp' },
    h('p', { class: 'cp-task' }, h('strong', {}, '主管交代你'),
      '用 AI 回覆客人王小姐的信。今天是 1 月 2 日。她買的電熱水壺漏水，想退貨。下面九樣東西手邊都有，勾選你要交給它的。'),
    h('div', { class: 'cp-grid' },
      h('div', { class: 'cp-side' }, list, h('div', { class: 'cp-acts' }, resetBtn)),
      h('div', { class: 'cp-side' }, tray.el, qs, alerts, promptBox))));

  function toggle(id, checked) {
    if (checked) on.add(id); else on.delete(id);
    store.set([...on]);
    render();
  }

  function reset() {
    on.clear();
    store.reset();
    boxes.forEach(({ input }) => { input.checked = false; });
    render();
    boxes.get(ITEMS[0].id).input.focus();
  }

  // 三件事各自需要什麼、框裡有什麼，推出「答得出／答不出／打架」
  function questions() {
    const has = (id) => on.has(id);
    const rules = ['rule26', 'rule24', 'rumor'].filter(has);
    const out = [];
    if (!has('letter')) {
      const s = { s: 'bad', t: '它連客人問了什麼都不知道：少了來信。' };
      return [['能不能退？', s], ['運費誰出？', s], ['怎麼寄回？', s]];
    }
    // 能不能退
    const days = { rule26: '30 天', rule24: '7 天', rumor: '14 天' };
    let q1;
    if (!rules.length) q1 = { s: 'bad', t: '手上沒有退貨規定。' };
    else if (rules.length > 1) q1 = { s: 'warn', t: `說法打架：${rules.map((r) => `${SHORT[r]}說 ${days[r]}`).join('、')}。` };
    else if (!has('order')) q1 = { s: 'bad', t: '不知道她哪天收到貨：少了訂單紀錄。' };
    else if (rules[0] === 'rule26') q1 = { s: 'ok', t: '能退：12 月 20 日到貨，還在 30 天內（根據 2026 年 11 月版）。' };
    else if (rules[0] === 'rule24') q1 = { s: 'bad', t: '照作廢的 2024 年版：7 天內才能退，已經超過，變成「不能退」。' };
    else q1 = { s: 'bad', t: '手上只有一句沒人確認過的「14 天」。' };
    out.push(['能不能退？', q1]);
    // 運費、寄回：群組那句沒講到
    const r2 = ['rule26', 'rule24'].filter(has);
    const pick = (ok, old) => {
      if (!r2.length) return { s: 'bad', t: '手上沒有退貨規定。' };
      if (r2.length > 1) return { s: 'warn', t: `說法打架：新版說${ok}，舊版說${old}。` };
      if (r2[0] === 'rule26') return { s: 'ok', t: `${ok}（根據 2026 年 11 月版）。` };
      return { s: 'bad', t: `照作廢的 2024 年版：${old}。` };
    };
    out.push(['運費誰出？', pick('漏水算瑕疵，公司出', '客人出')]);
    out.push(['怎麼寄回？', pick('用超商寄件代碼寄回', '客人自行寄回')]);
    return out;
  }

  function render() {
    boxes.forEach(({ input, label, verdict }, id) => {
      label.classList.toggle('is-on', on.has(id));
      input.checked = on.has(id);
      verdict.hidden = !on.has(id);
    });
    const chosen = ITEMS.filter((it) => on.has(it.id));
    const tone = (id) => (NEED.includes(id) ? 'ok' : id === 'sample' ? null : id === 'rule24' || id === 'rumor' || id === 'others' ? 'bad' : 'warn');
    tray.set(chosen.map((it) => ({ label: it.label, tone: tone(it.id) })));

    const pages = chosen.reduce((n, it) => n + it.pages, 0);
    const useful = chosen.filter((it) => NEED.includes(it.id)).reduce((n, it) => n + it.pages, 0);
    meterText.textContent = chosen.length
      ? `份量：約 ${pages} 頁${pages > 10 ? `，其中跟這封信有關的約 ${useful} 頁` : ''}`
      : '份量：0 頁';
    bar.classList.toggle('is-heavy', pages > 10);
    bar.firstChild.style.width = `${Math.min(100, (pages / 590) * 100).toFixed(1)}%`;
    tray.setFoot(meter);

    qList.replaceChildren(...questions().map(([q, r]) => h('li', {},
      h('span', { class: 'cp-ic', 'data-s': r.s, 'aria-hidden': 'true' }, r.s === 'ok' ? '✓' : r.s === 'warn' ? '!' : '✗'),
      h('span', {}, h('b', {}, q), ' ', h('span', { class: 'ac-sr-only' }, r.s === 'ok' ? '答得出：' : r.s === 'warn' ? '打架：' : '答不出：'), r.t))));

    const msgs = [];
    const missing = NEED.filter((id) => !on.has(id));
    if (missing.length) msgs.push(`<strong>缺了：</strong>${missing.map((id) => ITEMS.find((i) => i.id === id).label).join('、')}。`);
    if (on.has('rule24') && on.has('rule26')) msgs.push('<strong>打架：</strong>新舊兩份退貨規定都在。只放現行那份；真的要放舊的，寫明「已作廢，以 2026 年 11 月版為準」。');
    else if (on.has('rule24')) msgs.push('<strong>錯了：</strong>2024 年版已經作廢。');
    if (on.has('rumor')) msgs.push('<strong>還沒確認：</strong>群組那句沒人確認過，跟現行規定也不一樣。要放，先去問清楚。');
    if (on.has('mailbox')) msgs.push('<strong>太多：</strong>312 封信裡，跟這件事有關的只有王小姐那一封，而那封已經在「來信」裡了。');
    if (on.has('catalog')) msgs.push('<strong>太多：</strong>180 頁型錄，這封信一頁都用不到。');
    if (on.has('others')) msgs.push('<strong>不該給：</strong>其他客人的姓名電話是別人的個人資料，跟這封信無關。不給，是為了保護他們。');

    const good = !missing.length && !BAD.some((id) => on.has(id));
    if (!chosen.length) alerts.say('先勾選看看。框裡的東西、份量和三件事，會跟著你勾的變。', 'info');
    else if (good) alerts.say(`<strong>這一包剛好。</strong>三件事都答得出來，每一件都只有一個說法。${on.has('sample') ? '舊回信可給可不給，它讓回信的口氣比較像你們。' : '想讓口氣像你們平常寫的，可以再加那封舊回信。'}`, 'ok');
    else alerts.say(`<ul>${msgs.map((m) => `<li>${m}</li>`).join('')}</ul>`, missing.length && msgs.length === 1 ? 'warn' : 'bad');

    promptBox.hidden = !good;
    if (good) pre.textContent = promptText();
  }

  function promptText() {
    const lines = ['客人王小姐的來信', '她的訂單紀錄', '退貨規定（2026 年 11 月版，現在有效的只有這一份）'];
    if (on.has('sample')) lines.push('一封我們以前寫的回信（只參考口氣，內容不要照抄）');
    return [
      `我要請你幫我回覆一封客人的退貨信。我附了 ${lines.length} 份資料：`,
      ...lines.map((l, i) => `${i + 1}. ${l}`),
      '請只根據這幾份資料回答。資料裡找不到的，就寫「資料裡沒有」，不要自己補。',
      '回信寫好後，另外列一張表：信裡每一個日期、天數、金額、寄回方式，各是根據哪一份資料，並把那一句原文貼出來。',
    ].join('\n');
  }

  render();
}
