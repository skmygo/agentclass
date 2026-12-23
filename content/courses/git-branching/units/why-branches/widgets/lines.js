// 三件事，各放哪裡做？讀者替每件事選「正式版」或「另開一條線」，再看客人打開網頁看到什麼。
// 全放對了，才出現「收進正式版」：燕麥拿鐵併進去，聖誕配色留在自己的線上，不受影響。
import { PAGE_CSS, page } from '../../_shared/page.js';

const JOBS = [
  { id: 'latte', name: '拿鐵改成 85 元', short: '拿鐵 85 元', why: '老闆：「今天起就是這個價。」', ok: 'main',
    no: '拿鐵還是 80 元。老闆說今天就要改，放在旁邊的線，客人看不到。' },
  { id: 'oat', name: '加上燕麥拿鐵', short: '燕麥拿鐵', why: '介紹還沒寫完，要不要賣也還沒決定。', ok: 'side',
    no: '燕麥拿鐵寫到一半就公開了。還沒決定要不要賣，客人已經會來點。' },
  { id: 'xmas', name: '整頁換成聖誕配色', short: '聖誕配色', why: '老闆：「先做出來，好看再說。」', ok: 'side',
    no: '整頁已經變成聖誕配色。老闆只是想先看看，客人卻先看到了。' },
];
const PLACES = [{ id: 'main', label: '正式版' }, { id: 'side', label: '另開一條線' }];

const CSS = `
.ln-jobs { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.ln-job { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; margin: 0; padding: .55rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.ln-job > div:first-child { flex: 1 1 14rem; min-width: 0; }
.ln-job strong { display: block; line-height: 1.5; }
.ln-job span.ln-why { font-size: .875rem; color: var(--ac-fg-muted); }
.ln-out { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
@container (min-width: 600px) { .ln-see { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: center; } }
.ln-see > * + * { margin-top: .6rem; }
@container (min-width: 600px) { .ln-see > * + * { margin-top: 0; } }
.ln-svg { display: block; width: 100%; max-width: 380px; height: auto; margin-inline: auto; }
.ln-svg text { font-size: 13px; fill: var(--ac-fg); }
.ln-svg .ln-mut { fill: var(--ac-fg-muted); }
.ln-svg path, .ln-svg line { fill: none; stroke-width: 3; }
.ln-main { stroke: var(--ac-accent); } .ln-svg circle.ln-main { fill: var(--ac-accent); }
.ln-side { stroke: var(--ac-cat-3); } .ln-svg circle.ln-side { fill: var(--ac-cat-3); }
.ln-svg path.ln-merge { stroke-dasharray: 5 4; }
`;

export function mount(el, ctx) {
  const { h, svg, choiceGroup, note } = ctx.lib;
  ctx.css(PAGE_CSS);
  ctx.css(CSS);
  const store = ctx.persist('lines', {
    default: { pick: {}, shown: false, merged: false },
    validate: (v) => v && typeof v.pick === 'object' && Object.entries(v.pick).every(([k, x]) => JOBS.some((j) => j.id === k) && PLACES.some((p) => p.id === x)),
  });
  const S = () => store.get();
  const all = () => JOBS.every((j) => S().pick[j.id]);
  const good = () => JOBS.every((j) => S().pick[j.id] === j.ok);

  const groups = JOBS.map((j) => choiceGroup(PLACES, { label: `「${j.name}」放在哪裡做`, value: S().pick[j.id] ?? null, variant: 'seg',
    onChange: (id) => { S().pick[j.id] = id; S().merged = false; store.save(); render(); } }));
  const jobs = h('ul', { class: 'ln-jobs' }, JOBS.map((j, i) => h('li', { class: 'ln-job' },
    h('div', {}, h('strong', {}, j.name), h('span', { class: 'ln-why' }, j.why)), groups[i].el)));
  const see = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { S().shown = true; store.save(); render(); out.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); } }, '看客人會看到什麼');
  const hint = h('span', { class: 'cf-k' });
  const seeBox = h('div', { class: 'cf-acts', style: { alignItems: 'center' } }, see, hint);
  const pic = h('div', { class: 'ln-see' });
  const fb = note({ tone: 'info' });
  const merge = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { S().merged = true; store.save(); render(); reset.focus({ preventScroll: true }); } }, '老闆說燕麥拿鐵可以賣了，收進正式版');
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); groups.forEach((g) => g.set(null)); render(); groups[0].el.querySelector('button').focus({ preventScroll: true }); } }, '重來');
  const out = h('div', { class: 'ln-out' }, fb, pic, h('div', { class: 'cf-acts' }, merge, reset));
  el.append(h('div', { class: 'cf-w' }, jobs, seeBox, out));

  function draw() {
    const { pick, merged } = S();
    const side = JOBS.filter((j) => pick[j.id] === 'side').reverse();   // 燕麥拿鐵畫在靠近正式版的那一條，收進去時不會跨過別條線
    const main = JOBS.filter((j) => pick[j.id] === 'main');
    const Y = 24 + side.length * 44;
    const W = 320;
    const root = svg('svg', { class: 'ln-svg', viewBox: `0 0 ${W} ${Y + 58}`, role: 'img',
      'aria-label': `正式版這條線上有：${['原本的菜單', ...main.map((j) => j.short), ...(merged ? ['燕麥拿鐵'] : [])].join('、')}。另開的線：${side.map((j) => j.short).join('、') || '沒有'}。` });
    side.forEach((j, i) => {
      const y = 24 + i * 44;
      const done = merged && j.id === 'oat';
      root.append(svg('path', { class: 'ln-side', d: `M24 ${Y} C 44 ${Y}, 40 ${y}, 66 ${y} L ${done ? 180 : 226} ${y}` }));
      if (done) root.append(svg('path', { class: 'ln-side ln-merge', d: `M180 ${y} C 226 ${y}, 208 ${Y}, 232 ${Y}` }));
      root.append(svg('circle', { class: 'ln-side', cx: 150, cy: y, r: 6 }),
        svg('text', { x: 72, y: y - 9 }, j.short),
        done ? null : svg('text', { class: 'ln-mut', x: W - 4, y: y + 5, 'text-anchor': 'end' }, '客人看不到'));
    });
    root.append(svg('line', { class: 'ln-main', x1: 24, y1: Y, x2: W - 8, y2: Y }), svg('circle', { class: 'ln-main', cx: 24, cy: Y, r: 6 }),
      svg('text', { class: 'ln-mut', x: 10, y: Y + 22 }, '原本'));
    main.forEach((j, i) => root.append(svg('circle', { class: 'ln-main', cx: 112 + i * 82, cy: Y, r: 6 }), svg('text', { x: 112 + i * 82, y: Y + 22, 'text-anchor': 'middle' }, j.short)));
    if (merged) root.append(svg('circle', { class: 'ln-main', cx: 232, cy: Y, r: 6 }), svg('text', { x: 232, y: Y + 22, 'text-anchor': 'middle' }, '收進燕麥拿鐵'));
    root.append(svg('text', { class: 'ln-mut', x: 10, y: Y + 46 }, side.length ? '最下面這條是正式版，客人看到的就是它' : '只有正式版這一條，改了什麼客人都看得到'));
    return root;
  }

  function customer() {
    const { pick, merged } = S();
    const latte = pick.latte === 'main';
    const oat = pick.oat === 'main';
    return page(h, {
      where: '客人打開網頁看到的', xmas: pick.xmas === 'main', tone: good() ? 'ok' : 'bad',
      lines: [
        { t: '每天 8:00 到 18:00' },
        { t: '美式', p: '60 元' },
        latte ? { t: '拿鐵', p: '85 元', s: 'new', tag: '新價格' } : { t: '拿鐵', p: '80 元', s: 'bad', tag: '還沒改' },
        { t: '摩卡', p: '90 元' },
        { t: '熱可可', p: '70 元' },
        oat ? { t: '燕麥拿鐵：這款是用……', s: 'bad', tag: '寫到一半' } : merged ? { t: '燕麥拿鐵', p: '95 元', s: 'new', tag: '新品' } : null,
        pick.xmas === 'main' ? { t: '（整頁聖誕配色）', s: 'bad', tag: '還沒決定' } : null,
      ].filter(Boolean),
    });
  }

  function render() {
    const left = JOBS.filter((j) => !S().pick[j.id]).length;
    const open = S().shown && all();
    seeBox.hidden = open;
    see.disabled = left > 0;
    hint.textContent = left ? `還有 ${left} 件沒選` : '先猜猜看，再按';
    out.hidden = !open;
    if (!open) return;
    pic.replaceChildren(customer(), draw());
    if (S().merged) fb.say('<strong>只有燕麥拿鐵跟著出去。</strong>聖誕配色還在自己的線上，等老闆看過再說。', 'ok');
    else if (good()) fb.say('<strong>剛剛好。</strong>客人看到新價格；兩件還沒定案的事在旁邊慢慢做，誰也沒被誰拖住。', 'ok');
    else fb.say(`<ul style="margin:0;padding-left:1.1rem">${JOBS.filter((j) => S().pick[j.id] !== j.ok).map((j) => `<li>${j.no}</li>`).join('')}</ul><p style="margin:.3rem 0 0">在上面換個地方放，這裡會跟著變。</p>`, 'bad');
    merge.hidden = !good() || S().merged;
  }
  render();
}
