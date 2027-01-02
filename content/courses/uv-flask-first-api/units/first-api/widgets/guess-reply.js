// 先猜再看：API 會回什麼？
// 讀者選伺服器狀態與要打的網址，先選自己預測的回應，再按「送出」看終端機畫面與解說。
// 「/」、「Amy」與「伺服器關著時打 /」三種畫面取自素材的實際操作紀錄；其他是照 app.py 的程式推得，畫面上分開標示。

const ERR = "curl: (7) Failed to connect to 127.0.0.1 port 8800 after 0 ms: Couldn't connect to server";

const URLS = [
  { id: 'home', label: '/', cmd: 'curl 127.0.0.1:8800/' },
  { id: 'amy', label: '/hello?name=Amy', cmd: 'curl "127.0.0.1:8800/hello?name=Amy"' },
  { id: 'bob', label: '/hello?name=Bob', cmd: 'curl "127.0.0.1:8800/hello?name=Bob"' },
  { id: 'none', label: '/hello（沒帶名字）', cmd: 'curl 127.0.0.1:8800/hello' },
];

const ANSWERS = [
  { id: 'home', text: '{"message":"Hello from Flask!"}' },
  { id: 'amy', text: '{"reply":"Hi, Amy! Nice to meet you."}' },
  { id: 'bob', text: '{"reply":"Hi, Bob! Nice to meet you."}' },
  { id: 'friend', text: '{"reply":"Hi, friend! Nice to meet you."}' },
  { id: 'blank', text: '{"reply":"Hi, ! Nice to meet you."}' },
  { id: 'err', text: "curl: (7) … Couldn't connect to server" },
];

// 每個情況的正解、來源與解說
function outcome(server, url) {
  if (server === 'off') {
    return {
      answer: 'err', out: ERR,
      source: url === 'home' ? 'rec' : 'derived-err',
      why: '伺服器關著，8800 這個埠上沒有程式在聽，curl 根本敲不到門。不管打哪個網址都一樣，先回去用 `uv run app.py` 把伺服器開起來。',
    };
  }
  switch (url) {
    case 'home':
      return { answer: 'home', out: ANSWERS[0].text, source: 'rec',
        why: '首頁 `/` 交給程式裡的第一段，它回 `{"message": "Hello from Flask!"}`，Flask 把它轉成 JSON 送回來。' };
    case 'amy':
      return { answer: 'amy', out: ANSWERS[1].text, source: 'rec',
        why: '`/hello` 交給程式裡的第二段。網址裡 `?name=Amy` 帶了名字，程式讀到 Amy，填進 `Hi, {name}!` 那句話。' };
    case 'bob':
      return { answer: 'bob', out: ANSWERS[2].text, source: 'derived',
        why: '和 Amy 同一段程式，只是網址帶的名字換成 Bob，回話裡的名字就跟著換。' };
    default:
      return { answer: 'friend', out: ANSWERS[3].text, source: 'derived',
        why: '網址沒帶 `name`。程式寫的是「讀 name，讀不到就用 friend」，所以回 `Hi, friend!`，不會空一格。' };
  }
}

const CSS = `
.gr-row { display: grid; gap: .35rem; margin: 0 0 .8rem; }
.gr-label { font-size: .9rem; color: var(--ac-fg-muted); font-weight: 600; }
.gr-opts { display: grid; gap: .4rem; }
.gr-opt { display: flex; align-items: flex-start; gap: .5rem; padding: .5rem .65rem; min-height: 36px;
  border: 1px solid var(--ac-border); border-radius: .5rem; background: var(--ac-surface); color: var(--ac-fg);
  font: .88rem/1.45 var(--ac-font-mono); text-align: left; cursor: pointer; overflow-wrap: anywhere; }
.gr-opt:hover { border-color: var(--ac-accent); }
.gr-opt[aria-pressed="true"] { border-color: var(--ac-accent); box-shadow: inset 0 0 0 1px var(--ac-accent); }
.gr-opt.is-right { border-color: var(--ac-ok); box-shadow: inset 0 0 0 1px var(--ac-ok); }
.gr-opt.is-wrong { border-color: var(--ac-danger); box-shadow: inset 0 0 0 1px var(--ac-danger); }
.gr-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin: .2rem 0 .8rem; }
.gr-src { display: inline-block; font-size: .8rem; padding: .15rem .55rem; border-radius: .5rem; margin: 0 0 .35rem;
  border: 1px solid var(--ac-border); color: var(--ac-fg-muted); }
.gr-src[data-kind="rec"] { border-color: var(--ac-ok); color: var(--ac-ok); }
.gr-result[hidden] { display: none; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, term, note, inlineMd } = ctx.lib;
  ctx.css(CSS);

  let server = 'on';
  let url = 'home';
  let guess = null;
  let shown = false;

  const serverPick = choiceGroup([{ id: 'on', label: '伺服器開著' }, { id: 'off', label: '伺服器關著' }], {
    label: '伺服器狀態', value: server, variant: 'seg',
    onChange: (id) => { if (id) { server = id; resetGuess(); } },
  });
  const urlPick = choiceGroup(URLS.map((u) => ({ id: u.id, label: u.label })), {
    label: '要打的網址', value: url,
    onChange: (id) => { if (id) { url = id; resetGuess(); } },
  });

  const optBtns = ANSWERS.map((a) => h('button', {
    type: 'button', class: 'gr-opt', 'aria-pressed': 'false',
    onclick: () => { guess = a.id; shown = false; paint(); },
  }, a.text));
  const opts = h('div', { class: 'gr-opts', role: 'group', 'aria-label': '你猜會回什麼' }, optBtns);

  const send = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', disabled: true,
    onclick: () => { shown = true; paint(); } }, '送出，看實際畫面');
  const again = h('button', { type: 'button', class: 'ac-btn', onclick: () => resetGuess() }, '換一題');
  const hint = note({ tone: 'info', text: '先在上面選一個你猜的回應，才能送出。' });

  const src = h('span', { class: 'gr-src' });
  const screen = term([]);
  const verdict = note({ tone: 'info' });
  const result = h('div', { class: 'gr-result', hidden: true }, src, screen, verdict);

  el.append(
    h('div', { class: 'gr-row' }, h('span', { class: 'gr-label' }, '1. 伺服器現在'), serverPick.el),
    h('div', { class: 'gr-row' }, h('span', { class: 'gr-label' }, '2. 用 curl 打哪個網址'), urlPick.el),
    h('div', { class: 'gr-row' }, h('span', { class: 'gr-label' }, '3. 你猜終端機會印出什麼'), opts),
    h('div', { class: 'gr-actions' }, send, again),
    hint, result,
  );

  function resetGuess() { guess = null; shown = false; paint(); }

  function paint() {
    const o = outcome(server, url);
    optBtns.forEach((b, i) => {
      const id = ANSWERS[i].id;
      b.setAttribute('aria-pressed', String(id === guess));
      b.classList.toggle('is-right', shown && id === o.answer);
      b.classList.toggle('is-wrong', shown && id === guess && id !== o.answer);
    });
    send.disabled = guess == null;
    hint.hidden = guess != null;
    result.hidden = !shown;
    if (!shown) return;
    const cmd = URLS.find((u) => u.id === url).cmd;
    screen.update([{ cmd, prompt: '$' }, { out: o.out }]);
    if (o.source === 'rec') {
      src.dataset.kind = 'rec';
      src.textContent = '素材的實際操作紀錄';
    } else if (o.source === 'derived-err') {
      src.dataset.kind = 'derived';
      src.textContent = '依實錄推得：紀錄裡錄的是打 /，連不上時換哪個網址都是這一行';
    } else {
      src.dataset.kind = 'derived';
      src.textContent = '依 app.py 的程式推得（不是錄到的輸出），格式和 Amy 那次的實錄相同';
    }
    const right = guess === o.answer;
    verdict.say(`<strong>${right ? '猜對了。' : '和你猜的不一樣。'}</strong>${inlineMd(o.why)}`, right ? 'ok' : 'warn');
  }

  paint();
}
