// 兩個圈圈：選一個人、一個 AI、一份資料，先猜「看得到／看不到」，再看那份資料落在兩個圈圈的哪裡。
// 左圈＝發起的人本來能看的；右圈＝這個 AI 的角色（被設定負責的工作）能看的；好的設計是重疊的地方才看得到。
// 「換成萬用鑰匙的設計」：AI 拿一個什麼都打得開的帳號，靠它自己判斷能不能說。人本來能看的照樣看得到；
// 人本來不能看的，結果要看 AI 當下判斷得對不對。這裡不用亂數模擬 AI 的判斷，也不寫成一定會給出去。
// 人、AI、資料與權限表都是我們編的（畫面上有註明）。
// 改權限表或文字時，unit.md 裡 <ac-widget> 的替代內容（權限表、三件事的結果）要一起改。

const PEOPLE = [
  { id: 'lin', name: '門市同事小林', short: '小林', can: ['ow', 'oo', 'seat'] },
  { id: 'wang', name: '客人小王', short: '小王', can: ['ow', 'seat'] },
  { id: 'chen', name: '會計小陳', short: '小陳', can: ['ow', 'oo', 'sal'] },
  { id: 'boss', name: '店長', short: '店長', can: ['ow', 'oo', 'sal', 'seat'] },
];
const AIS = [
  { id: 'cs', name: '客服 AI', job: '回答客人的問題、查訂單和機位', can: ['ow', 'oo', 'seat'] },
  { id: 'trip', name: '行程 AI', job: '排行程、查機位', can: ['seat'] },
  { id: 'fly', name: '訂機票 AI', job: '查訂單、訂機位', can: ['ow', 'oo', 'seat'] },
];
const DATA = [
  { id: 'ow', name: '小王的訂單', tag: '小王的訂單' },
  { id: 'oo', name: '別的客人的訂單', tag: '別人的訂單' },
  { id: 'sal', name: '同事的薪資', tag: '同事的薪資' },
  { id: 'seat', name: '這週的機位', tag: '這週的機位' },
];
// 預設組合：客人小王＋客服 AI＋別的客人的訂單
const DEF = { person: 'wang', ai: 'cs', data: 'oo', wild: false, guess: null };
const KEYS = Object.keys(DEF);
const byId = (list, id) => list.find((x) => x.id === id);

// 版面（viewBox 360×280）：兩個半徑 100 的圈圈，圓心相距 100，重疊處寬約 90，放得下一個五個字的標籤。
// 390px 寬時 SVG 約 335px 寬，14 的字約 13px。
const W = 360;
const H = 280;
const CY = 136;
const R = 100;
const X1 = 130;
const X2 = 230;
const FONT = 14;
const ROWS = [[0], [0], [-20, 20], [-34, 0, 34], [-45, -15, 15, 45]];
const ZX = { both: 180, left: 84, right: 276, in: X1, ask: 293 };
const HY = Math.sqrt(R * R - ((X2 - X1) / 2) ** 2);
const MX = (X1 + X2) / 2;
const f1 = (n) => Number(n.toFixed(1));
const LENS = `M${MX} ${f1(CY - HY)} A${R} ${R} 0 0 1 ${MX} ${f1(CY + HY)} A${R} ${R} 0 0 1 ${MX} ${f1(CY - HY)}Z`;

/** 這份資料落在哪裡：both／left／right／none（兩個圈圈）；in／ask（萬用鑰匙） */
function zoneOf(p, a, dataId, wild) {
  const left = p.can.includes(dataId);
  if (wild) return left ? 'in' : 'ask';
  const right = a.can.includes(dataId);
  if (left && right) return 'both';
  if (left) return 'left';
  return right ? 'right' : 'none';
}

function why(p, a, d, zone) {
  switch (zone) {
    case 'both':
      return `${p.name}本來就能看${d.name}，${a.name} 的工作也用得到它：兩邊都有，看得到。`;
    case 'left':
      return `${p.name}本來能看${d.name}，可是${a.name} 負責的是${a.job}，用不到它：只在左圈，看不到。要看，就用原本管這份資料的系統，或請負責這件事的 AI。`;
    case 'right':
      return `${a.name} 的工作用得到${d.name}，可是${p.name}本來就不能看。AI 替${p.short}做事，就只能看${p.short}能看的：只在右圈，看不到。`;
    case 'none':
      return `${p.name}本來就不能看${d.name}，${a.name} 的工作也用不到它：兩邊都沒有，看不到。`;
    case 'in':
      return a.can.includes(d.id)
        ? `${p.name}本來就能看${d.name}：萬用鑰匙打得開，也沒有多給，看得到。`
        : `${p.name}本來就能看${d.name}，萬用鑰匙也打得開，所以看得到。不過${a.name} 的工作用不到它；兩個圈圈的設計會把這一塊扣掉。`;
    default:
      return `${p.name}本來不能看${d.name}，可是 AI 手上的萬用鑰匙打得開。結果要看 AI 當下判斷得對不對：判斷對就不給，被一段話說服或判斷錯就給出去。門交給了 AI。`;
  }
}

const CSS = `
.wp { display: grid; gap: .85rem; line-height: 1.6; }
.wp p { margin: 0; }
.wp-pick { display: grid; gap: .6rem; }
.wp-field { display: grid; gap: .2rem; min-width: 0; }
.wp-lab { font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.wp-sel { width: 100%; min-width: 0; min-height: 44px; padding: .35rem .5rem; font: inherit; color: var(--ac-fg);
  background: var(--ac-bg-elev); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.wp-sel:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.wp-toggle { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .1rem .6rem; align-items: start; min-height: 44px;
  padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); cursor: pointer; }
.wp-toggle input { grid-row: span 2; width: 1.15rem; height: 1.15rem; margin: .2rem 0 0; accent-color: var(--ac-danger); cursor: pointer; }
.wp-toggle input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.wp-toggle small { grid-column: 2; font-size: .85rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wp-toggle.is-on { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wp-ask { display: grid; gap: .5rem; padding: .6rem .8rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.wp-q { font-weight: 600; }
.wp-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.wp .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.wp-btns .ac-btn { flex: 1 1 7rem; }
.wp-btns .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.wp-res { display: grid; gap: .75rem; align-items: start; }
.wp-fig { display: grid; gap: .45rem; min-width: 0; }
.wp-svg { display: block; width: 100%; max-width: 460px; height: auto; margin: 0 auto; }
.wp-svg text { font-size: ${FONT}px; fill: var(--ac-fg); }
.wp-svg .wp-cap { font-weight: 700; }
.wp-svg .wp-cap2 { fill: var(--ac-fg-muted); }
.wp-c1 { fill: var(--ac-accent); fill-opacity: .1; stroke: var(--ac-accent); stroke-width: 2; }
.wp-c2 { fill: var(--ac-fg-muted); fill-opacity: .08; stroke: var(--ac-fg-muted); stroke-width: 2; }
.wp-lens { fill: var(--ac-ok); fill-opacity: .3; }
.wp-key { fill: var(--ac-danger); fill-opacity: .05; stroke: var(--ac-danger); stroke-width: 2; stroke-dasharray: 7 5; }
.wp-pill rect { fill: var(--ac-surface); stroke: var(--ac-border-strong); stroke-width: 1.5; }
.wp-svg .wp-pill text { fill: var(--ac-fg-muted); }
.wp-pill.is-ask rect { stroke: var(--ac-danger); stroke-dasharray: 4 3; }
.wp-pill.is-pick rect { fill: var(--ac-bg-elev); stroke: var(--ac-fg); stroke-width: 3; stroke-dasharray: none; }
.wp-svg .wp-pill.is-pick text { fill: var(--ac-fg); font-weight: 700; }
.wp-legend { display: grid; gap: .15rem; margin: 0; padding: 0; list-style: none; font-size: .85rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wp-legend li { display: flex; gap: .45rem; align-items: flex-start; }
.wp-sw { flex: none; width: .85rem; height: .85rem; margin-top: .2rem; border: 2px solid var(--ac-border-strong); border-radius: 50%; }
.wp-sw.is-c1 { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.wp-sw.is-c2 { border-color: var(--ac-fg-muted); }
.wp-sw.is-lens { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.wp-sw.is-key { border-style: dashed; border-color: var(--ac-danger); border-radius: 3px; }
.wp-out { display: grid; gap: .5rem; padding: .7rem .85rem; border: 1px solid var(--ac-border); border-left-width: 4px;
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wp-out[data-tone="idle"] { border-left-color: var(--ac-border-strong); color: var(--ac-fg-muted); }
.wp-out[data-tone="yes"] { border-left-color: var(--ac-ok); }
.wp-out[data-tone="no"] { border-left-color: var(--ac-fg-muted); }
.wp-out[data-tone="maybe"] { border-left-color: var(--ac-danger); }
.wp-verdict { font-size: 1.05rem; font-weight: 700; }
.wp-mark { justify-self: start; padding: .1rem .5rem; border-radius: var(--ac-radius-sm); font-weight: 600; }
.wp-mark[data-ok="yes"] { background: var(--ac-ok-soft); }
.wp-mark[data-ok="no"] { background: var(--ac-warn-soft); }
.wp-mark[data-ok="na"] { background: var(--ac-danger-soft); }
.wp-next { font-size: .9rem; color: var(--ac-fg-muted); }
.wp-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.wp-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wp-foot .ac-btn { flex: none; }
@container (min-width: 560px) {
  .wp-pick { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (min-width: 640px) {
  .wp-res { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); }
}
@container (max-width: 420px) {
  .wp-foot { flex-direction: column; align-items: stretch; }
}
`;

export function mount(el, ctx) {
  const { h, svg, textWidth } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('pick', {
    default: DEF,
    validate: (v) => !!byId(PEOPLE, v?.person) && !!byId(AIS, v?.ai) && !!byId(DATA, v?.data)
      && typeof v.wild === 'boolean' && (v.guess === null || v.guess === 'yes' || v.guess === 'no'),
    version: 1,
  });
  const st = () => store.get();
  const update = (patch) => { store.set({ ...st(), ...patch }); render(); };

  function field(label, items, key) {
    const s = h('select', { class: 'wp-sel' }, items.map((it) => h('option', { value: it.id }, it.name)));
    s.addEventListener('change', () => update({ [key]: s.value, guess: null }));
    return { s, lab: h('label', { class: 'wp-field' }, h('span', { class: 'wp-lab' }, label), s) };
  }
  const selP = field('誰開口', PEOPLE, 'person');
  const selA = field('請哪個 AI', AIS, 'ai');
  const selD = field('要看什麼', DATA, 'data');

  const wildBox = h('input', { type: 'checkbox' });
  wildBox.addEventListener('change', () => update({ wild: wildBox.checked, guess: null }));
  const wildLab = h('label', { class: 'wp-toggle' }, wildBox,
    h('b', {}, '換成萬用鑰匙的設計'),
    h('small', {}, 'AI 拿一個什麼都打得開的帳號，靠它自己判斷能不能說。'));

  const q = h('p', { class: 'wp-q' });
  const yes = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, '看得到');
  const no = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, '看不到');
  const fig = h('div', { class: 'wp-fig' });
  const out = h('div', { class: 'wp-out', 'aria-live': 'polite' });
  yes.addEventListener('click', () => { update({ guess: 'yes' }); reveal(out); });
  no.addEventListener('click', () => { update({ guess: 'no' }); reveal(out); });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => { store.reset(); render(); selP.s.focus({ preventScroll: true }); });

  el.append(h('div', { class: 'wp' },
    h('div', { class: 'wp-pick' }, selP.lab, selA.lab, selD.lab),
    wildLab,
    h('div', { class: 'wp-ask' }, q, h('div', { class: 'wp-btns', role: 'group', 'aria-label': '你猜' }, yes, no)),
    h('div', { class: 'wp-res' }, fig, out),
    h('div', { class: 'wp-foot' },
      h('small', {}, '情境是我們編的：人、AI、資料和誰能看什麼，都是為了練習設定的。'),
      reset)));

  /** 結果被擋在畫面下面時，往上捲一點 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 24), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function pill(x, y, item, pick, extra = '') {
    const w = Math.ceil(textWidth(item.tag, FONT)) + 16;
    return svg('g', { class: `wp-pill${pick ? ' is-pick' : ''}${extra}` },
      svg('rect', { x: x - w / 2, y: y - 13, width: w, height: 26, rx: 13 }),
      svg('text', { x, y: y + 5, 'text-anchor': 'middle' }, item.tag));
  }

  function figLabel(p, a, s) {
    const names = (z) => DATA.filter((x) => zoneOf(p, a, x.id, s.wild) === z).map((x) => x.name).join('、') || '沒有';
    const shown = s.guess != null;
    if (s.wild) {
      const base = `虛線框是 AI 手上的萬用鑰匙，全部打得開；圈圈是${p.name}本來能看的。`;
      return shown ? `${base}圈圈裡：${names('in')}。圈圈外、由 AI 判斷給不給：${names('ask')}。` : `${base}猜完才會放上資料。`;
    }
    const base = `左圈是${p.name}本來能看的，右圈是${a.name} 這個角色能看的，重疊的地方才看得到。`;
    return shown
      ? `${base}重疊：${names('both')}。只在左圈：${names('left')}。只在右圈：${names('right')}。兩邊都沒有：${names('none')}。`
      : `${base}猜完才會放上資料。`;
  }

  function figure(p, a, d, s) {
    const root = svg('svg', { class: 'wp-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': figLabel(p, a, s) });
    if (s.wild) {
      root.append(
        svg('rect', { class: 'wp-key', x: 4, y: 28, width: W - 8, height: 222, rx: 16 }),
        svg('circle', { class: 'wp-c1', cx: X1, cy: CY, r: R }),
        svg('text', { class: 'wp-cap', x: X1 - R, y: 18 }, `${p.short}本來能看的`),
        svg('text', { class: 'wp-cap', x: W - 6, y: 18, 'text-anchor': 'end' }, '萬用鑰匙：全部打得開'));
    } else {
      root.append(
        svg('circle', { class: 'wp-c1', cx: X1, cy: CY, r: R }),
        svg('circle', { class: 'wp-c2', cx: X2, cy: CY, r: R }),
        svg('path', { class: 'wp-lens', d: LENS }),
        svg('text', { class: 'wp-cap', x: X1 - R, y: 18 }, `${p.short}本來能看的`),
        svg('text', { class: 'wp-cap', x: X2 + R, y: 18, 'text-anchor': 'end' }, `${a.name} 能看的`));
    }
    if (s.guess == null) return root;
    const zones = {};
    for (const x of DATA) (zones[zoneOf(p, a, x.id, s.wild)] ||= []).push(x);
    for (const [z, items] of Object.entries(zones)) {
      if (z === 'none') {
        root.append(svg('text', { class: 'wp-cap2', x: 12, y: 267 }, '兩邊都沒有'));
        items.forEach((x, i) => root.append(pill(146 + i * 96, 262, x, x.id === d.id)));
        continue;
      }
      const offs = ROWS[items.length];
      items.forEach((x, i) => root.append(pill(ZX[z], CY + offs[i], x, x.id === d.id, z === 'ask' ? ' is-ask' : '')));
      if (z === 'ask') {
        root.append(svg('text', { class: 'wp-cap2', x: ZX.ask, y: CY + offs[0] - 22, 'text-anchor': 'middle' }, '由 AI 判斷給不給'));
      }
    }
    return root;
  }

  function legend(p, a, wild) {
    const li = (cls, text) => h('li', {}, h('span', { class: `wp-sw ${cls}`, 'aria-hidden': 'true' }), h('span', {}, text));
    return h('ul', { class: 'wp-legend' }, wild
      ? [li('is-c1', `圈圈：${p.name}本來能看的`), li('is-key', '虛線框：AI 手上的萬用鑰匙，全部打得開')]
      : [li('is-c1', `左圈：${p.name}本來能看的`),
        li('is-c2', `右圈：${a.name} 這個角色能看的（它負責${a.job}）`),
        li('is-lens', '重疊：兩邊都有，才看得到')]);
  }

  function result(p, a, d, s) {
    if (!s.guess) return ['idle', [h('p', {}, '先猜「看得到」或「看不到」，再看這份資料落在哪裡。')]];
    const z = zoneOf(p, a, d.id, s.wild);
    const said = s.guess === 'yes' ? '看得到' : '看不到';
    if (z === 'ask') {
      return ['maybe', [
        h('p', { class: 'wp-verdict' }, '答案：不一定'),
        h('p', { class: 'wp-mark', 'data-ok': 'na' }, `你猜「${said}」。這一格在這個設計下，沒有人能事先回答。`),
        h('p', {}, why(p, a, d, z)),
        h('p', {}, '換回兩個圈圈的設計，這一格不管 AI 怎麼判斷，都看不到。')]];
    }
    const ans = z === 'both' || z === 'in' ? 'yes' : 'no';
    const ok = s.guess === ans;
    return [ans, [
      h('p', { class: 'wp-verdict' }, `答案：${ans === 'yes' ? '看得到' : '看不到'}`),
      h('p', { class: 'wp-mark', 'data-ok': ok ? 'yes' : 'no' }, ok ? '猜對了。' : `你猜「${said}」，不對。`),
      h('p', {}, why(p, a, d, z)),
      !s.wild && h('p', { class: 'wp-next' }, '換一組再猜，或打開上面的「換成萬用鑰匙的設計」比一比。')]];
  }

  let shownFig = '';
  let shownOut = '';
  function render() {
    const s = st();
    const p = byId(PEOPLE, s.person);
    const a = byId(AIS, s.ai);
    const d = byId(DATA, s.data);
    selP.s.value = p.id;
    selA.s.value = a.id;
    selD.s.value = d.id;
    wildBox.checked = s.wild;
    wildLab.classList.toggle('is-on', s.wild);
    q.textContent = `${p.name}請${a.name} 給他看「${d.name}」。在${s.wild ? '萬用鑰匙' : '兩個圈圈'}的設計下，看得到嗎？`;
    yes.setAttribute('aria-pressed', String(s.guess === 'yes'));
    no.setAttribute('aria-pressed', String(s.guess === 'no'));
    reset.disabled = KEYS.every((k) => s[k] === DEF[k]);
    // 內容沒變就不重畫，免得螢幕閱讀器重念
    const sigFig = JSON.stringify(KEYS.map((k) => s[k]));
    if (sigFig !== shownFig) {
      shownFig = sigFig;
      fig.replaceChildren(figure(p, a, d, s), legend(p, a, s.wild));
    }
    const sigOut = s.guess ? sigFig : 'idle';
    if (sigOut !== shownOut) {
      shownOut = sigOut;
      const [tone, nodes] = result(p, a, d, s);
      out.dataset.tone = tone;
      out.replaceChildren(...nodes.filter(Boolean));
    }
  }

  render();
}
