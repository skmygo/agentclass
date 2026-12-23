// 四格對應課文的四件事：用量、什麼時候停、公開、先問我。選完組出一段可以複製的交代。
// 依據：https://lefttosolve.com/join 、/join.txt（2026-12-23 讀取）。
const USAGE = [
  { id: '5', label: '一週用量的 5%', say: '很保守，適合先看看它怎麼做。' },
  { id: '10', label: '一週用量的 10%', say: '適合第一次試。花完了，還有九成可以平常用。' },
  { id: '30', label: '一週用量的 30%', say: '第一次就給這麼多有點早。可以先給少一點，看過成果再加。', tone: 'warn' },
];
const STOP = [
  { id: 'one', label: '做完一題就停', text: '做完一題就停，不要接下一題；超過 2 小時還沒做完，也停。', say: '最好掌握。沒解開的題目可能一直做不完，所以交代裡多加了「超過 2 小時也停」。' },
  { id: '2h', label: '最多 2 小時', text: '最多做 2 小時，時間到就停，做到一半也停。', say: '很清楚。AI 不一定看得到自己用了多少，所以再加時間當第二道保險。' },
  { id: '11pm', label: '今晚 11 點', text: '今晚 11 點停，做到一半也停。', say: '寫了幾點，比「今晚」清楚。' },
];
const PUBLIC = [
  { id: 'show', label: '先列給我看', text: '第一次公開任何東西之前，先列給我看：會公開哪些檔案、會不會出現我的名字和 email。我說可以再送出去。', say: '建議選這個。公開之後會一直留著你的名字，收不回來，第一次最值得看。' },
  { id: 'go', label: '可以直接公開', text: '可以直接公開，做完給我連結。開始之前先告訴我會公開哪些東西，並請我確認 email 已經隱藏。', say: '公開之後收不回來。第一次建議先看過，之後放心了再改成這樣。', tone: 'warn' },
];
const ASK = [
  { id: 'pick', name: '挑題目', rec: 'self', why: '挑錯了可以換一題，用量也有上限管著。', other: '也可以。只是每換一題都要等你回答，它會常常停下來。' },
  { id: 'dl', name: '下載大約 10 GB 的檔案', rec: 'ask', why: '會占你電腦的空間，先看過夠不夠再答應。不夠的話，就先不要開始。', other: '先看看電腦還有沒有 10 GB。不確定的話，改成「先問我」比較好。' },
  { id: 'fix', name: '沒通過就改了再試', rec: 'self', why: '改得對不對有檢查器把關，不用每次問你。', other: '也可以。只是它可能要改很多次，你會一直被問。' },
];
const LABEL = { self: '讓它自己做', ask: '先問我' };

const CSS = `
.bb { display: grid; gap: 1rem; }
.bb p { margin: 0; }
.bb .ac-choice__btn, .bb .ac-btn { min-height: 44px; }
.bb-sec { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .75rem .8rem; display: grid; gap: .55rem; background: var(--ac-bg); }
.bb-sec h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.bb .ac-wnote { margin: 0; }
.bb-item { display: grid; gap: .4rem; }
.bb-item + .bb-item { border-top: 1px solid var(--ac-border); padding-top: .6rem; }
.bb-item b { font-weight: 600; }
.bb-out { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); padding: .8rem .9rem; background: var(--ac-surface); display: grid; gap: .7rem; }
.bb-out h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.bb-text { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.7; font-size: .97rem; color: var(--ac-fg); }
.bb-text mark { background: var(--ac-warn-soft); color: var(--ac-warn); border-radius: 3px; padding: 0 .2rem; }
.bb-acts { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.bb-acts span { color: var(--ac-fg-muted); font-size: .92rem; }
`;

const TODO = '〔還沒選〕';

export function mount(el, ctx) {
  const { h, choiceGroup, note, copyText, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const ids = (list) => list.map((x) => x.id);
  const okIn = (list) => (v) => v == null || ids(list).includes(v);
  const store = ctx.persist('brief', {
    default: { usage: null, stop: null, pub: null, ask: {} }, version: 1,
    validate: (v) => v && okIn(USAGE)(v.usage) && okIn(STOP)(v.stop) && okIn(PUBLIC)(v.pub) && v.ask && typeof v.ask === 'object'
      && Object.values(v.ask).every((x) => x === 'self' || x === 'ask'),
  });
  const root = h('div', { class: 'bb' });
  const text = h('p', { class: 'bb-text' });
  const status = h('span');
  const tip = note({ tone: 'info' });   // 放在選項和預覽之間：手機上選完最後一格就看得到，提醒往下看成果
  const copy = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: async () => {
    const ok = await copyText(compose());
    copy.textContent = ok === false ? '複製失敗，請手動選取' : '已複製';
    setTimeout(() => { if (!ctx.signal.aborted) copy.textContent = '複製這份交代'; }, 2000);
  } }, '複製這份交代');

  const get = () => store.get();
  const set = (patch) => { store.set({ ...get(), ...patch }); paint(); };
  const missing = () => {
    const s = get();
    return ['usage', 'stop', 'pub'].filter((k) => !s[k]).length + ASK.filter((a) => !s.ask[a.id]).length;
  };

  function single(title, list, key) {
    const fb = note({ tone: 'info' });
    const show = (id) => { const it = list.find((x) => x.id === id); fb.say(it ? escapeHtml(it.say) : '', it?.tone || 'ok'); };
    const g = choiceGroup(list, { label: title, value: get()[key], onChange: (id) => { show(id); set({ [key]: id }); } });
    show(get()[key]);
    return h('section', { class: 'bb-sec' }, h('h4', {}, title), g.el, fb);
  }

  function asks() {
    return h('section', { class: 'bb-sec' }, h('h4', {}, '4. 哪些事要先問我？'),
      h('p', {}, '這三件事，各選一個。'),
      ASK.map((a) => {
        const fb = note({ tone: 'info' });
        const show = (v) => (v ? fb.say(escapeHtml(v === a.rec ? a.why : a.other), v === a.rec ? 'ok' : 'warn') : fb.say(''));
        const g = choiceGroup([{ id: 'self', label: LABEL.self }, { id: 'ask', label: LABEL.ask }], {
          label: a.name, value: get().ask[a.id] ?? null, onChange: (v) => { show(v); set({ ask: { ...get().ask, [a.id]: v } }); },
        });
        show(get().ask[a.id]);
        return h('div', { class: 'bb-item' }, h('b', {}, a.name), g.el, fb);
      }));
  }

  function compose() {
    const s = get();
    const by = (v) => ASK.filter((a) => s.ask[a.id] === v).map((a) => a.name).join('、');
    const left = ASK.some((a) => !s.ask[a.id]);
    const ask = left ? TODO : [by('ask') && `先問我再做：${by('ask')}。`, by('self') && `可以自己做：${by('self')}。`].filter(Boolean).join('');
    return [
      '我想參加 Left to Solve。說明在 https://lefttosolve.com/join.txt ，請先讀完，先不要動手。',
      '',
      `1. 用量：${s.usage ? `最多用掉我一週用量的 ${s.usage}%，到了就停。如果你沒辦法知道我用了多少，就每做完一題告訴我你做了多久。` : TODO}`,
      `2. 什麼時候停：${STOP.find((x) => x.id === s.stop)?.text ?? TODO}`,
      `3. 公開：${PUBLIC.find((x) => x.id === s.pub)?.text ?? TODO}`,
      `4. ${ask}`,
      '',
      '需要登入時停下來，我自己登入，不要跟我要密碼或 token。',
      '每一題開始前，先核對寫給檢查器的那句話是不是原本的題目。',
      '做完告訴我：檢查器放行了哪幾份；每一份是一整題還是一個步驟、是新的還是以前就有人證明過、題目核對過了沒有。每一項都附上連結。',
      '現在先用你自己的話把上面說一遍。等我說「開始」再動手。',
    ].join('\n');
  }

  function paint() {
    const n = missing();
    text.innerHTML = escapeHtml(compose()).replaceAll(TODO, `<mark>${TODO}</mark>`);
    copy.disabled = n > 0;
    status.textContent = n ? `還差 ${n} 個沒選` : '四件事都講好了';
    tip.say(n ? `還差 ${n} 個沒選。你選的會寫進下面的「你的交代」。` : '<strong>四件事都講好了。</strong>往下看你的交代，看完按「複製這份交代」。', n ? 'info' : 'ok');
  }

  function build() {
    root.replaceChildren(
      single('1. 最多花多少用量？', USAGE, 'usage'),
      single('2. 什麼時候停？', STOP, 'stop'),
      single('3. 要公開東西的時候？', PUBLIC, 'pub'),
      asks(), tip,
      h('div', { class: 'bb-out' }, h('h4', {}, '你的交代'), text,
        h('div', { class: 'bb-acts' }, copy, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); build(); } }, '重來'), status)));
    paint();
  }
  build();
  el.append(root);
}
