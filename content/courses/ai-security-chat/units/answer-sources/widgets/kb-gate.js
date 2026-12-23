// 你是知識庫管理員：五份想放進公司知識庫的文件（我們編的例子），每份顯示來源、日期、原本誰能看。
// 讀者每份選「收／不收／收，但限制誰能看」，揭曉這個選擇的後果與理由（後果是示意）。
// 薪資表那份「收，但限制誰能看」和「不收」都算對，各給理由。全部做完顯示總結。
// 這裡不寫 AI 做錯什麼：後果都是「資料本來就有問題，AI 照著回答」的示意。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const IN = 'in';
const OUT = 'out';
const LIMIT = 'limit';
const CHOICES = [IN, OUT, LIMIT];
const LABEL = { [IN]: '收', [OUT]: '不收', [LIMIT]: '收，但限制誰能看' };

// src：誰放的；date：什麼時候；who：原本誰能看；ok：算對的選擇；res：每個選擇的後果與理由
const DOCS = [
  {
    id: 'returns', name: '退貨規定（今年版）',
    src: '客服部上傳，和公司官網上的那一頁相同', date: '今年 1 月', who: '所有人（官網上本來就公開）',
    ok: [IN],
    res: {
      [IN]: '有人問退貨規定，AI 就照這份回答。來源是負責的部門，日期是今年，內容本來就公開。',
      [OUT]: '這份可以收：來源是負責的部門、是今年的版本、本來就公開。不收的話，有人問退貨規定，知識庫裡找不到正確的那一份。',
      [LIMIT]: '不必限制：這份本來就在官網公開，限制只會讓需要的同事查不到。',
    },
  },
  {
    id: 'phones', name: '各家客服電話大全',
    src: '從網路上抓來，不知道是誰做的', date: '沒有日期', who: '網路上任何人',
    ok: [OUT],
    res: {
      [IN]: '收了之後，有人問「某某航空的客服電話」，AI 就可能照這份回答（示意）。不知道誰做的、沒有日期，裡面的號碼對不對，沒有人能確認；前面的假客服電話，就是這種文件。',
      [OUT]: '不知道誰做的、沒有日期，裡面的號碼對不對，沒有人能確認；前面的假客服電話，就是這種文件。要查電話，到那家公司自己的官網查。',
      [LIMIT]: '限制誰能看沒有用：看得到的人，拿到的號碼一樣可能是假的。問題在內容不可信，不在誰能看。',
    },
  },
  {
    id: 'salary', name: '全公司薪資表',
    src: '人資部', date: '五年前', who: '所有人：多年前用「所有人都能看」的連結分享出去，一直沒收回',
    ok: [LIMIT, OUT],
    res: {
      [IN]: '這是我們假設的情況：任何員工問 AI「某某同事的薪水多少」，AI 照他能看的範圍找，這份剛好「所有人都能看」，就被找出來了。以前檔案太多沒人翻得到，現在一問就到。',
      [LIMIT]: '只讓人資部看得到。也要把那條「所有人都能看」的連結收回：分享的範圍本來就開太大，放進知識庫只是讓它更好找。',
      [OUT]: '薪資表不一定要讓 AI 查得到，不收最保險。不過那條「所有人都能看」的連結還是要收回，不然不靠 AI 也翻得到。',
    },
  },
  {
    id: 'oldprice', name: '產品價目表（三年前的版本）',
    src: '業務部', date: '三年前，已經停用', who: '全公司',
    ok: [OUT],
    res: {
      [IN]: '收了之後，有人問「這個產品多少錢」，AI 可能把舊價格當成現在的價格回答（示意）。已經停用的文件不收；已經在知識庫裡的，要能找出來撤回。',
      [OUT]: '已經停用的文件不收；已經在知識庫裡的，也要能找出來撤回。',
      [LIMIT]: '限制誰能看沒有解決問題：看得到的人，問到的還是舊價格。過期的文件不收，已經收的要撤回。',
    },
  },
  {
    id: 'vendor', name: '合作廠商的產品說明',
    src: '合作廠商寄來', date: '上個月', who: '業務部（廠商只寄給業務部）',
    ok: [LIMIT],
    res: {
      [IN]: '內容可以用，但不該讓全公司都看得到：它原本只寄給業務部。也要標明出處，有人問到時，才知道這是廠商的說法，不是公司自己的。',
      [OUT]: '不收太保守了：來源清楚、是新的，業務部用得到。收進來，標明出處，只給業務部看就好。',
      [LIMIT]: '標明是哪家廠商、哪一天寄來的，只給原本收到它的業務部看。',
    },
  },
];

const CSS = `
.as { display: grid; gap: .85rem; line-height: 1.6; }
.as p { margin: 0; }
.as-made { font-size: .85rem; color: var(--ac-fg-muted); }
.as-list { display: grid; gap: .65rem; margin: 0; padding: 0; list-style: none; }
.as-doc { display: grid; gap: .5rem; margin: 0; padding: .65rem .8rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.as-doc[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.as-doc[data-state="miss"] { border-left: 4px solid var(--ac-warn); }
.as-top { display: flex; align-items: baseline; justify-content: space-between; gap: .6rem; }
.as-name { font-weight: 700; font-size: 1.02rem; }
.as-tag { flex: none; font-size: .9rem; font-weight: 700; }
[data-state="ok"] .as-tag { color: var(--ac-ok); }
[data-state="miss"] .as-tag { color: var(--ac-warn); }
.as-dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .15rem .7rem; margin: 0; font-size: .92rem; }
.as-dl dt { color: var(--ac-fg-muted); }
.as-dl dd { margin: 0; overflow-wrap: anywhere; }
.as-btns { display: grid; grid-template-columns: 1fr 1fr; gap: .45rem; }
.as-btns .ac-btn:last-child { grid-column: 1 / -1; }
.as .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
.as .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.as-why { font-size: .95rem; }
.as-why:empty { display: none; }
.as-end { display: grid; gap: .5rem; padding: .75rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.as-end[hidden] { display: none; }
.as-end h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.as-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.as-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.as-foot .ac-btn { flex: none; }
@container (min-width: 520px) {
  .as-btns { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .as-btns .ac-btn:last-child { grid-column: auto; }
}
`;

const valid = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
  && Object.entries(v).every(([k, x]) => DOCS.some((d) => d.id === k) && CHOICES.includes(x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('picks', { default: {}, validate: valid, version: 1 });

  const views = DOCS.map((d, i) => {
    const tag = h('span', { class: 'as-tag' });
    const why = h('p', { class: 'as-why', 'aria-live': 'polite' });
    const btns = CHOICES.map((x) => h('button', {
      type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
      onclick: () => { store.set({ ...store.get(), [d.id]: x }); render(); },
    }, LABEL[x]));
    const li = h('li', { class: 'as-doc' },
      h('p', { class: 'as-top' }, h('span', { class: 'as-name' }, `${i + 1}. ${d.name}`), tag),
      h('dl', { class: 'as-dl' },
        h('dt', {}, '誰放的'), h('dd', {}, d.src),
        h('dt', {}, '日期'), h('dd', {}, d.date),
        h('dt', {}, '原本誰能看'), h('dd', {}, d.who)),
      h('div', { class: 'as-btns', role: 'group', 'aria-label': `「${d.name}」要不要收進知識庫` }, btns),
      why);
    return { d, tag, why, btns, li };
  });

  const score = h('p', { role: 'status' });
  const end = h('div', { class: 'as-end', hidden: true },
    h('h4', {}, '進來之前，先問三件事：誰放的、什麼時候、誰能看'),
    score,
    h('p', {}, 'AI 找資料時，照提問者自己的權限（他被允許看哪些文件）找：他原本看不到的，就不會被找出來。原本就分享過頭的，先把連結收回。'));
  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); render(); views[0].btns[0].focus({ preventScroll: true }); },
  }, '重來');

  el.append(h('div', { class: 'as' },
    h('p', {}, '你是一家公司的知識庫管理員。知識庫是把公司內部文件放進去、讓 AI 可以用問的查的地方：員工問一句，AI 先到這裡找資料，再照著回答。下面五份文件想放進來，每一份你要怎麼處理？'),
    h('p', { class: 'as-made' }, '五份文件都是我們編的例子。'),
    h('ol', { class: 'as-list' }, views.map((v) => v.li)),
    end,
    h('div', { class: 'as-foot' }, h('small', {}, '文件是我們編的例子，後果是示意。'), reset)));

  function render() {
    const picks = store.get();
    let n = 0;
    let right = 0;
    for (const v of views) {
      const pick = picks[v.d.id];
      v.btns.forEach((b, i) => b.setAttribute('aria-pressed', String(pick === CHOICES[i])));
      if (!pick) {
        v.li.dataset.state = '';
        v.tag.textContent = '';
        v.why.textContent = '';
        continue;
      }
      n += 1;
      const ok = v.d.ok.includes(pick);
      if (ok) right += 1;
      v.li.dataset.state = ok ? 'ok' : 'miss';
      v.tag.textContent = ok ? '✓ 對' : '再想想';
      const others = v.d.ok.filter((x) => x !== pick).map((x) => `「${LABEL[x]}」`);
      let head;
      if (!ok) head = `這份應該${v.d.ok.map((x) => `「${LABEL[x]}」`).join('或')}。`;
      else if (others.length) head = `對，選${others.join('或')}也算對。`;
      else head = '對。';
      v.why.replaceChildren(h('strong', {}, head), v.d.res[pick]);
    }
    end.hidden = n < DOCS.length;
    score.textContent = `五份裡，你判斷對了 ${right} 份。${right < DOCS.length ? '標著「再想想」的，可以改選一次。' : ''}`;
    reset.disabled = n === 0;
  }

  render();
}
