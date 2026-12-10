// 監聽位址 × 連線來源：選服務聽在哪個位址（0.0.0.0／127.0.0.1／192.168.88.20），
// 對三種連線（web 連自己的 127.0.0.1、web 連自己的 192.168.88.20、client 連 192.168.88.20）先猜「連得上／被拒絕」，
// 再看真機的 `nc -zv` 輸出與 `ss -tlnp` 那一行。九種組合全部取自 runs/listen.json。
const CSS = `
.lw { display: grid; gap: .8rem; }
.lw :is(button):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.lw-lbl { margin: 0 0 .3rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.lw code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
.lw-box { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .5rem; padding: .6rem; border: 2px solid var(--ac-border-strong);
  border-radius: var(--ac-radius); background: var(--ac-surface); position: relative; }
.lw-box > h4 { grid-column: 1 / -1; margin: 0; font-size: .85rem; }
.lw-door { display: grid; gap: .2rem; padding: .45rem .55rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.lw-door b { font-family: var(--ac-font-mono); font-size: .82rem; }
.lw-door small { font-size: .76rem; color: var(--ac-fg-muted); }
.lw-door.is-open { border: 2px solid var(--ac-ok); }
.lw-door .lw-sock { font-size: .78rem; font-weight: 700; color: var(--ac-fg-subtle); }
.lw-door.is-open .lw-sock { color: var(--ac-ok); }
.lw-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
.lw.is-narrow .lw-cards { grid-template-columns: minmax(0, 1fr); }
.lw-card { display: grid; gap: .4rem; align-content: start; padding: .55rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); min-width: 0; }
.lw-card.is-ok { border-color: var(--ac-ok); }
.lw-card.is-bad { border-color: var(--ac-danger); }
.lw-card h5 { margin: 0; font-size: .86rem; }
.lw-card .lw-path { margin: 0; font-size: .78rem; color: var(--ac-fg-muted); }
.lw-btns { display: flex; flex-wrap: wrap; gap: .35rem; }
.lw-btns .ac-btn { min-height: 36px; }
.lw-pk { margin: 0; font-family: var(--ac-font-mono); font-size: .8rem; font-weight: 700; }
.lw-card.is-ok .lw-pk { color: var(--ac-ok); }
.lw-card.is-bad .lw-pk { color: var(--ac-danger); }
.lw-why { margin: 0; font-size: .82rem; line-height: 1.6; }
.lw-mark { font-size: .76rem; font-weight: 700; }
.lw-mark.is-hit { color: var(--ac-ok); } .lw-mark.is-miss { color: var(--ac-warn); }
.lw-score { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; font-size: .86rem; }
.lw-matrix { width: 100%; border-collapse: collapse; font-size: .8rem; table-layout: fixed; }
.lw-matrix th, .lw-matrix td { padding: .3rem .25rem; border: 1px solid var(--ac-border); text-align: center; overflow-wrap: anywhere; }
.lw-matrix th { font-weight: 700; color: var(--ac-fg-muted); font-size: .74rem; }
.lw-matrix td.y { color: var(--ac-ok); font-weight: 700; } .lw-matrix td.n { color: var(--ac-danger); font-weight: 700; } .lw-matrix td.u { color: var(--ac-fg-subtle); }
.lw-matrix td.is-cur, .lw-matrix th.is-cur { background: var(--ac-accent-soft); }
`;

const ADDRS = [
  { id: '0.0.0.0', base: 0, desc: '所有位址' },
  { id: '127.0.0.1', base: 6, desc: '只有迴路位址' },
  { id: '192.168.88.20', base: 12, desc: '只有 eth0 的位址' },
];
// off：listen.json 裡相對於 base 的步驟；dst：SYN 的目的位址
const SRCS = [
  { id: 'web-lo', off: 3, title: 'web 連自己的 127.0.0.1', short: 'web→127.0.0.1', dst: '127.0.0.1', path: '在 web 上：`nc -zv 127.0.0.1 9000`（走 lo）' },
  { id: 'web-eth', off: 4, title: 'web 連自己的 192.168.88.20', short: 'web→.88.20', dst: '192.168.88.20', path: '在 web 上：`nc -zv 192.168.88.20 9000`（目的地是自己網卡的位址）' },
  { id: 'client', off: 5, title: 'client 連 192.168.88.20', short: 'client→.88.20', dst: '192.168.88.20', path: '在 client 上：`nc -zv 192.168.88.20 9000`（經過 router 進來）' },
];
const accepts = (listen, dst) => listen === '0.0.0.0' || listen === dst;

export async function mount(el, ctx) {
  const { h, choiceGroup, runStep, termFromStep, inlineMd, note } = ctx.lib;
  ctx.css(CSS);
  const run = await ctx.runs('listen');
  const st = ctx.persist('lw', { default: { addr: '127.0.0.1', guess: {} }, validate: (v) => v && ADDRS.some((a) => a.id === v.addr) && typeof v.guess === 'object', version: 1 });
  let s = st.get();

  const root = h('div', { class: 'lw' });
  const pick = choiceGroup(ADDRS.map((a) => ({ id: a.id, label: a.id })), {
    label: '服務的監聽位址', value: s.addr, variant: 'seg', onChange: (id) => { s = { ...s, addr: id }; st.set(s); render(); },
  });
  const body = h('div', { class: 'lw' });
  root.append(h('div', {}, h('p', { class: 'lw-lbl' }, '1. 選測試服務聽在哪個位址（python3 -m http.server 9000 --bind …）'), pick.el), body);
  el.append(root);
  ctx.onResize(({ width }) => root.classList.toggle('is-narrow', width < 600));

  const result = (addr, src) => {
    const a = ADDRS.find((x) => x.id === addr);
    const step = runStep(run, a.base + src.off);
    return { step, ok: step ? step.exit_code === 0 : accepts(addr, src.dst) };
  };

  function why(addr, src, ok) {
    if (addr === '0.0.0.0') return `\`0.0.0.0\` 表示「這台機器的每一個位址」：目的地 \`${src.dst}\` 也算，核心找得到這個 socket，回 SYN-ACK。`;
    if (ok) return `SYN 的目的地正好是 \`${addr}\`，和 socket 綁的位址相同，核心回 SYN-ACK。${src.id === 'client' ? '從哪台機器來的不重要。' : ''}`;
    return `SYN 的目的地是 \`${src.dst}\`，但服務只聽 \`${addr}\`。核心找不到聽 \`${src.dst}:9000\` 的 socket，直接回 RST——${src.id === 'client' ? '和服務沒開時一模一樣。' : '連 web 自己都進不來：看的是**目的位址**，不是來源。'}`;
  }

  function render() {
    const a = ADDRS.find((x) => x.id === s.addr);
    const ss = runStep(run, a.base + 2);
    const doors = [['lo', '127.0.0.1', '迴路介面：只有這台機器自己用'], ['eth0', '192.168.88.20', 'dmz 網段的網卡：別台機器從這裡進來']].map(([ifc, ip, d]) => {
      const open = accepts(s.addr, ip);
      return h('div', { class: `lw-door${open ? ' is-open' : ''}` }, h('b', {}, `${ifc}  ${ip}`), h('small', {}, d),
        h('span', { class: 'lw-sock' }, open ? `✓ ${ip}:9000 有人在聽` : `✗ ${ip}:9000 沒人聽`));
    });
    const box = h('div', { class: 'lw-box', role: 'group', 'aria-label': 'web 的兩個位址' }, h('h4', {}, `web（服務聽 ${s.addr}:9000，${a.desc}）`), ...doors);

    const cards = SRCS.map((src) => {
      const key = `${s.addr}|${src.id}`;
      const g = s.guess[key];
      const r = result(s.addr, src);
      const card = h('div', { class: `lw-card${g ? (r.ok ? ' is-ok' : ' is-bad') : ''}` }, h('h5', {}, src.title), h('p', { class: 'lw-path', html: inlineMd(src.path) }));
      if (!g) {
        const mk = (id, label) => {
          const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, label);
          b.addEventListener('click', () => { s = { ...s, guess: { ...s.guess, [key]: id } }; st.set(s); render(); body.querySelectorAll('.lw-card')[SRCS.indexOf(src)]?.querySelector('button, .lw-pk')?.focus?.(); });
          return b;
        };
        card.append(h('p', { class: 'lw-path' }, '先猜：'), h('div', { class: 'lw-btns' }, mk('y', '連得上'), mk('n', '被拒絕')));
      } else {
        const hit = (g === 'y') === r.ok;
        card.append(
          h('span', { class: `lw-mark ${hit ? 'is-hit' : 'is-miss'}` }, hit ? '✓ 猜對了' : '✗ 沒猜中'),
          h('p', { class: 'lw-pk', tabindex: '-1' }, r.ok ? 'SYN → SYN-ACK：連上了' : 'SYN → RST：Connection refused'),
          termFromStep(r.step, { prompt: src.id === 'client' ? 'client$' : 'web$' }),
          h('p', { class: 'lw-why', html: inlineMd(why(s.addr, src, r.ok)) }));
      }
      return card;
    });

    const total = ADDRS.length * SRCS.length;
    const guessed = Object.keys(s.guess).filter((k) => ADDRS.some((x) => k.startsWith(`${x.id}|`)));
    const hits = guessed.filter((k) => { const [ad, sid] = k.split('|'); return (s.guess[k] === 'y') === result(ad, SRCS.find((x) => x.id === sid)).ok; }).length;
    const matrix = h('table', { class: 'lw-matrix' },
      h('caption', { class: 'ac-sr-only' }, '監聽位址與連線來源的結果（猜過的才顯示）'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '聽在'), SRCS.map((x) => h('th', { scope: 'col' }, x.short)))),
      h('tbody', {}, ADDRS.map((ad) => h('tr', {}, h('th', { scope: 'row', class: ad.id === s.addr ? 'is-cur' : '' }, ad.id), SRCS.map((x) => {
        const g = s.guess[`${ad.id}|${x.id}`];
        const ok = result(ad.id, x).ok;
        return h('td', { class: `${g ? (ok ? 'y' : 'n') : 'u'}${ad.id === s.addr ? ' is-cur' : ''}` }, g ? (ok ? '✓ 連上' : '✗ RST') : '？');
      })))));
    const score = h('div', { class: 'lw-score' }, h('span', {}, `九種組合已猜 ${guessed.length}／${total}，猜中 ${hits}。`));
    if (guessed.length) {
      const clr = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '全部重猜');
      clr.addEventListener('click', () => { s = { ...s, guess: {} }; st.set(s); render(); });
      score.append(clr);
    }
    const parts = [
      box,
      h('div', {}, h('p', { class: 'lw-lbl' }, '在 web 上 `ss -tlnp` 看到的那一行（真機）'.replace(/`/g, '')), termFromStep(ss, { prompt: 'web$' })),
      h('div', {}, h('p', { class: 'lw-lbl' }, '2. 三種連線，各會怎樣？'), h('div', { class: 'lw-cards' }, cards)),
      score, matrix,
    ];
    if (guessed.length === total) {
      parts.push(note({ tone: 'ok', html: inlineMd('九種都看過了。規則只有一條：核心收到 SYN，看它的**目的位址:埠**，找聽在那個位址（或 `0.0.0.0`）的 socket；找不到就回 RST。所以 `ss -tlnp` 的 Local Address 欄，直接告訴你哪些目的位址進得來。') }));
    }
    body.replaceChildren(...parts);
  }

  render();
}
