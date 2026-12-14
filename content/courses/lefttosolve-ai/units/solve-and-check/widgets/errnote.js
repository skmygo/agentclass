// 讀 Lean 錯誤訊息：上方切換「2026-12-14 實作紀錄原文」與「本課沙盒重現（Lean 4.36.0）」。
// 錯誤訊息拆成可點的片段（位置、error、哪個 tactic、展開失敗的定義、當時的目標、公理、判決），
// 點了在旁邊顯示「哪裡錯／為什麼／怎麼修」。下方切換修正前後的證明最後幾行（assets/try1.lean、try2.lean），
// 並標出錯誤位置指到的那個字。沙盒的訊息讀自 runs/lean-check.json 第 2 步（迷你檢查器的輸出）。

const RECORD_MSG = "error: Tactic 'unfold' failed to unfold 'S_mo_191593.Orthogonal'";
const FIRST_LINE = 42;   // 證明從第 42 行開始（theorem main …）

const CSS = `
.en { display: grid; gap: .8rem; font-size: .95rem; line-height: 1.6; }
.en-src .ac-choice__btn { min-height: 38px; white-space: normal; text-align: left; }
.en-about { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.en-msgbox { border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg); padding: .6rem .7rem; overflow-x: auto; }
.en-msgbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .3rem .6rem; margin: 0 0 .35rem;
  font-size: .78rem; color: var(--ac-term-muted); font-family: var(--ac-font-sans); }
.en-msgbar .ac-btn { min-height: 32px; background: transparent; color: var(--ac-term-fg); border-color: var(--ac-term-muted); }
.en-msgbar .ac-btn:hover { background: var(--ac-term-bar); }
.en-msg { margin: 0; font: 13.5px/2.3 var(--ac-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.en-err + .en-err { margin-top: .35rem; padding-top: .35rem; border-top: 1px dashed color-mix(in srgb, var(--ac-term-muted) 50%, transparent); }
.en-plain { color: var(--ac-term-muted); }
.en-tok { -webkit-appearance: none; appearance: none; font: inherit; line-height: 1.5; color: inherit; cursor: pointer; margin: 0;
  padding: .28em .3em; border-radius: 4px; border: 1px solid color-mix(in srgb, var(--ac-ansi-3) 55%, transparent);
  background: color-mix(in srgb, var(--ac-ansi-3) 14%, transparent); text-align: left; white-space: pre-wrap; overflow-wrap: anywhere; }
.en-tok:hover { background: color-mix(in srgb, var(--ac-ansi-3) 26%, transparent); }
.en-tok:focus-visible { outline: 2px solid var(--ac-ansi-6); outline-offset: 1px; }
.en-tok[aria-pressed="true"] { background: var(--ac-ansi-3); color: var(--ac-term-bg); border-color: var(--ac-ansi-3); font-weight: 700; }
.en-tok.is-sev { color: var(--ac-ansi-9); }
.en-tok.is-sev[aria-pressed="true"] { color: var(--ac-term-bg); background: var(--ac-ansi-9); border-color: var(--ac-ansi-9); }
.en-tok.is-goal { display: block; width: 100%; box-sizing: border-box; margin: .15rem 0 0; padding: .25rem .5rem; line-height: 1.55; }
.en-tok.is-in { padding: .28em .4em; }

.en-explain { display: grid; gap: .55rem; }
.en-explain[hidden] { display: none; }
.en-picked { margin: 0; font-size: .9rem; }
.en-picked code { overflow-wrap: anywhere; }
.en-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(12.5rem, 1fr)); gap: .55rem; }
.en-col { border: 1px solid var(--ac-border); border-top-width: 4px; border-radius: var(--ac-radius-sm); padding: .5rem .65rem; background: var(--ac-bg); }
.en-col h4 { margin: 0 0 .25rem; font-size: .88rem; }
.en-col p { margin: 0; font-size: .9rem; }
.en-col.is-where { border-top-color: var(--ac-danger); }
.en-col.is-where h4 { color: var(--ac-danger); }
.en-col.is-why { border-top-color: var(--ac-info); }
.en-col.is-why h4 { color: var(--ac-info); }
.en-col.is-fix { border-top-color: var(--ac-ok); }
.en-col.is-fix h4 { color: var(--ac-ok); }
.en-empty { margin: 0; padding: .6rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); font-size: .9rem; }

.en-code { display: grid; gap: .45rem; }
.en-code-head { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .8rem; }
.en-code-head .ac-choice__btn { min-height: 38px; }
.en-code-cap { font-size: .85rem; color: var(--ac-fg-muted); }
.en-src-code { position: relative; margin: 0; padding: .45rem 0; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-code-bg);
  color: var(--ac-code-fg); font: 13.5px/1.7 var(--ac-font-mono); overflow-x: auto; }
.en-line { display: grid; grid-template-columns: 2.6rem max-content; min-width: max-content; padding-right: .7rem; }
.en-ln { position: sticky; left: 0; color: var(--ac-fg-subtle); background: var(--ac-code-bg); text-align: right; padding-right: .7rem; user-select: none; }
.en-line.is-bad { background: var(--ac-code-remove); box-shadow: inset 3px 0 0 var(--ac-danger); }
.en-line.is-good { background: var(--ac-code-add); box-shadow: inset 3px 0 0 var(--ac-ok); }
.en-line mark { background: var(--ac-danger); color: var(--ac-bg); border-radius: 3px; padding: 0 .1em; font-weight: 700; }
.en-code-note { margin: 0; font-size: .88rem; }
.en-final { margin: 0; padding: .6rem .75rem; border-left: 4px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: var(--ac-radius-sm); font-size: .93rem; }
`;

/** 子目標的名稱：看「in」後面的目標內容判斷是哪一個 */
function goalName(goal) {
  if (/Orthogonal/.test(goal)) return { n: 3, text: '第 3 個子目標「L、M 正交」' };
  if (/\bM i j\b/.test(goal)) return { n: 2, text: '第 2 個子目標「M 是拉丁方」' };
  return { n: 1, text: '第 1 個子目標「L 是拉丁方」' };
}

/** 迷你檢查器的輸出 → 錯誤區塊與其他行 */
function parseSandbox(output) {
  const lines = String(output || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  const blocks = [];
  let cur = null;
  const re = /^(\S+?):(\d+):(\d+): (error|warning): (Tactic `(\w+)`) (failed to unfold `([^`]+)`) in$/;
  for (const line of lines) {
    const m = line.match(re);
    if (m) {
      cur = { type: 'err', file: m[1], line: Number(m[2]), col: Number(m[3]), sev: m[4], tactic: m[5], tacticName: m[6], what: m[7], name: m[8], goal: [] };
      blocks.push(cur);
    } else if (cur && /^\s/.test(line)) {
      cur.goal.push(line);
    } else {
      cur = null;
      blocks.push({ type: 'plain', text: line });
    }
  }
  return blocks;
}

export async function mount(el, ctx) {
  const { h, choiceGroup, escapeHtml, inlineMd, copyText, findStep, runStep } = ctx.lib;
  ctx.css(CSS);

  const runs = await ctx.loadRuns(['lean-check']);
  const run = runs['lean-check'];
  const step = findStep(run, /minicheck\.sh try1\.lean/)?.step || runStep(run, 2);
  const fetchText = async (p) => {
    try {
      const res = await fetch(ctx.asset(p), { signal: ctx.signal });
      return res.ok ? await res.text() : null;
    } catch { return null; }
  };
  const [try1, try2] = await Promise.all([fetchText('./assets/try1.lean'), fetchText('./assets/try2.lean')]);
  const sandbox = step ? parseSandbox(step.output) : null;
  const sandboxErrs = sandbox ? sandbox.filter((b) => b.type === 'err') : [];

  const saved = ctx.state.get('en', null);
  let src = saved?.src === 'sandbox' && sandbox ? 'sandbox' : 'record';
  let picked = typeof saved?.tok === 'string' ? saved.tok : null;
  let codeView = saved?.code === 'after' ? 'after' : 'before';

  const root = h('div', { class: 'en' });
  el.append(root);

  const srcPick = choiceGroup([
    { id: 'record', label: '2026-12-14 實作紀錄原文' },
    { id: 'sandbox', label: '本課沙盒重現（Lean 4.36.0）', disabled: !sandbox },
  ], { label: '錯誤訊息的來源', value: src, onChange: (id) => { if (id) { src = id; picked = defaultTok(); save(); render(); } } });
  srcPick.el.classList.add('en-src');
  const about = h('p', { class: 'en-about' });
  const msg = h('div', { class: 'en-msg', role: 'group', 'aria-label': '錯誤訊息：每個標亮的片段都可以點' });
  const copyBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '複製錯誤訊息原文');
  const copyStatus = h('span', { 'aria-live': 'polite' });
  copyBtn.addEventListener('click', async () => {
    const ok = await copyText(src === 'record' ? RECORD_MSG : String(step?.output || '').replace(/\n+$/, ''));
    copyStatus.textContent = ok ? '已複製，可以貼給 AI' : '複製失敗，請手動選取';
  });
  const msgBox = h('div', { class: 'en-msgbox' },
    h('div', { class: 'en-msgbar' }, h('span', {}, '點標亮的片段看說明'), h('span', {}, copyStatus, ' ', copyBtn)), msg);
  const picked1 = h('p', { class: 'en-picked' });
  const cols = h('div', { class: 'en-cols' });
  const explain = h('div', { class: 'en-explain', 'aria-live': 'polite' }, picked1, cols);
  const empty = h('p', { class: 'en-empty' }, '點上面錯誤訊息裡任一個標亮的片段，這裡會顯示「哪裡錯／為什麼／怎麼修」。');

  const codePick = choiceGroup([{ id: 'before', label: '修正前 try1.lean' }, { id: 'after', label: '修正後 try2.lean' }], {
    label: '證明的最後幾行', value: codeView, variant: 'seg', onChange: (id) => { if (id) { codeView = id; save(); renderCode(); } },
  });
  const codeCap = h('span', { class: 'en-code-cap' }, '本課簡化版的最後幾行（namespace Demo；和題庫原檔寫法不同，檢查的是同一件事）');
  const codePre = h('pre', { class: 'en-src-code', tabindex: '0', 'aria-label': '證明的最後幾行' });
  const codeNote = h('p', { class: 'en-code-note' });
  const final = h('p', { class: 'en-final', html: inlineMd('你要做的不是自己修，而是**把錯誤訊息原文交給 AI，請它說明原因再修**；不要叫它用 `sorry` 或 `native_decide` 繞過。') });

  root.append(srcPick.el, about, msgBox, empty, explain,
    h('div', { class: 'en-code' }, h('div', { class: 'en-code-head' }, codePick.el, codeCap), codePre, codeNote), final);

  function save() { ctx.state.set('en', { src, tok: picked, code: codeView }); }
  function defaultTok() { return src === 'record' ? 'r:what' : 's0:what'; }
  if (!picked || (src === 'record' ? !picked.startsWith('r:') : !picked.startsWith('s'))) picked = defaultTok();

  // ---- 每個片段的說明 ----
  function explainFor(id) {
    if (id.startsWith('r:')) {
      const t = id.slice(2);
      if (t === 'sev') {
        return {
          label: 'error',
          where: '官方的 `tools/oma.sh check` 回報的是 `error`（錯誤），不是 `warning`（警告）。',
          why: '只要有一個 error，Lean 就不承認這份證明，檢查結果不可能是 `ACCEPTED`。',
          fix: '一個 error 都不能留。交回給 AI 修，修到檢查顯示 `ACCEPTED` 為止。',
        };
      }
      if (t === 'tactic') {
        return {
          label: "Tactic 'unfold'",
          where: '失敗的是 `unfold` 這一步。tactic（策略）是證明裡的一個操作；`unfold X` 是「把目標裡的 X 換成它的定義內容」。',
          why: '出錯的不是 `decide +kernel`（逐格檢查），也不是方陣本身，而是檢查之前「展開定義」這個準備動作。',
          fix: '方陣不用重找、搜尋程式不用重跑，只要改證明的寫法。',
        };
      }
      return {
        label: "failed to unfold 'S_mo_191593.Orthogonal'",
        where: '`unfold` 想展開 `S_mo_191593.Orthogonal`（「正交」的定義），在目標裡卻找不到它。',
        why: '題庫原檔把定義放在 `S_mo_191593` 這個命名空間（名稱前綴）裡，所以全名比較長。原因是一行 `unfold IsLatin Orthogonal` 套到三個子目標，但「是拉丁方」的子目標裡只有 `IsLatin`，沒有 `Orthogonal`。',
        fix: 'AI 改成每個子目標分開展開，第二次檢查 `ACCEPTED`（8.6 秒）。切到「本課沙盒重現」可以看到完整的錯誤長什麼樣。',
      };
    }
    const m = id.match(/^s(\d+):(\w+)$/);
    if (m) {
      const e = sandboxErrs[Number(m[1])];
      if (!e) return null;
      const t = m[2];
      const g = goalName(e.goal.join('\n'));
      if (t === 'pos') {
        return {
          label: `${e.file}:${e.line}:${e.col}`,
          where: `檔案 \`${e.file}\` 第 ${e.line} 行、第 ${e.col} 欄（欄從 0 起算），指到 \`unfold IsLatin Orthogonal\` 裡的 \`${e.name}\`——下方程式碼標紅的那個字。`,
          why: 'Lean 會把錯誤釘在出問題的那個字上，而不是只說整個檔案錯了。第 44 行被 `all_goals` 套到三個子目標，所以同一行出現三個錯誤。',
          fix: '先找到這一行。AI 修改的應該是這附近的證明步驟，不是上面的定義、方陣或題目陳述。',
        };
      }
      if (t === 'sev') {
        return {
          label: 'error',
          where: '嚴重度是 `error`（錯誤），不是 `warning`（警告）。',
          why: '有 error，`lean` 的結束碼就是 1；迷你檢查器的關卡 1 看到結束碼 1，直接判 `REJECTED`。',
          fix: '一個 error 都不能留。不要因為「只是 unfold 這種小地方」就讓 AI 略過。',
        };
      }
      if (t === 'tactic') {
        return {
          label: 'Tactic `unfold`',
          where: '失敗的是 `unfold` 這一步。tactic（策略）是證明裡的一個操作；`unfold X` 是「把目標裡的 X 換成它的定義內容」。',
          why: '出錯的不是 `decide +kernel`（逐格檢查），也不是方陣本身，而是檢查之前「展開定義」這個準備動作。',
          fix: '方陣不用重找、搜尋程式不用重跑，只要改證明的寫法。',
        };
      }
      if (t === 'what') {
        return {
          label: `failed to unfold \`${e.name}\``,
          where: `\`unfold\` 想展開 \`${e.name}\`，可是${g.text}裡沒有這個定義。`,
          why: g.n === 3
            ? '`unfold IsLatin Orthogonal` 先試 `IsLatin`；「正交」這個子目標裡只有 `Orthogonal`，沒有 `IsLatin`，所以停在第 20 欄報錯。'
            : '`IsLatin` 已經順利展開了，接著要展開 `Orthogonal`——但「是拉丁方」的子目標裡根本沒有它。要展開的東西不在目標裡，`unfold` 就報錯。',
          fix: '每個子目標只展開自己用到的定義：前兩個 `unfold IsLatin`，第三個 `unfold Orthogonal`（看下方「修正後」）。',
        };
      }
      if (t === 'goal') {
        return {
          label: 'in …（當時的目標）',
          where: `\`in\` 後面是 Lean 當時手上的目標：${g.text}。`,
          why: g.n === 3
            ? '`Orthogonal L M` 還沒展開，整個目標裡只有 `Orthogonal` 這個名字，找不到 `IsLatin`。'
            : '這是 `IsLatin` 展開之後的樣子：三個條件（每格小於 10、同一列不重複、同一行不重複）用 `∧` 連起來，裡面確實沒有 `Orthogonal`。',
          fix: g.n === 3 ? '讀目標就知道該展開什麼：這個子目標只需要 `unfold Orthogonal`。' : '讀目標就知道該展開什麼：這個子目標只需要 `unfold IsLatin`。',
        };
      }
    }
    if (id === 's:sorryAx') {
      return {
        label: 'sorryAx',
        where: '關卡 2 的公理清單多了 `sorryAx`，可是沒有人寫 `sorry`。',
        why: '證明裡出錯的地方，Lean 會自動先用 sorry 補上，繼續檢查後面的部分；所以失敗的證明也會帶著 `sorryAx`。',
        fix: '修好 error 之後它就會消失：第二次檢查的公理只剩 `propext`。',
      };
    }
    if (id === 's:REJECTED') {
      return {
        label: 'REJECTED',
        where: '迷你檢查器（本課自製，模仿官方的兩道關卡，不是官方的 `tools/oma.sh check`）的判決：沒過。',
        why: '關卡 1 的 `lean` 結束碼是 1（有 error）。',
        fix: '把上面的錯誤訊息原文交給 AI，請它先說明原因再修；改完重新檢查，直到 `ACCEPTED`。',
      };
    }
    return null;
  }

  // ---- 錯誤訊息 ----
  const tok = (id, text, cls = '', attrs = {}) => h('button', {
    type: 'button', class: `en-tok ${cls}`.trim(), 'aria-pressed': String(picked === id), 'data-tok': id,
    onclick: () => { picked = id; save(); paintPicked(); renderCode(); }, ...attrs,
  }, text);

  function renderMsg() {
    if (src === 'record') {
      about.innerHTML = inlineMd('紀錄只記下這一行（題庫原檔、官方 `tools/oma.sh check`）：沒有檔名、行號，也沒有「in …」後面的目標。');
      msg.replaceChildren(h('div', { class: 'en-err' },
        tok('r:sev', 'error', 'is-sev'), ': ', tok('r:tactic', "Tactic 'unfold'"), ' ', tok('r:what', "failed to unfold 'S_mo_191593.Orthogonal'")));
      return;
    }
    about.innerHTML = inlineMd('本課在沙盒裡（Ubuntu 24.04＋Lean 4.36.0）用簡化版陳述重現同一個錯誤，下面是迷你檢查器的完整輸出。Lean 4.36.0 用反引號標名稱（紀錄裡是單引號）、簡化版的定義放在 `Demo` 裡，所以措辭和紀錄略有不同，但是同一種錯誤：三個錯誤是同一行套到三個子目標，各失敗一次。');
    let i = -1;
    msg.replaceChildren(...sandbox.map((b) => {
      if (b.type === 'err') {
        i += 1;
        const n = i;
        return h('div', { class: 'en-err' },
          tok(`s${n}:pos`, `${b.file}:${b.line}:${b.col}`), ': ', tok(`s${n}:sev`, b.sev, 'is-sev'), ': ',
          tok(`s${n}:tactic`, b.tactic), ' ', tok(`s${n}:what`, b.what), ' ',
          tok(`s${n}:goal`, 'in', 'is-in', { 'aria-label': 'in：當時的目標' }),
          tok(`s${n}:goal`, b.goal.join('\n'), 'is-goal', { 'aria-label': `目標：${b.goal.join(' ').replace(/\s+/g, ' ').trim()}` }));
      }
      const parts = b.text.split(/(sorryAx|REJECTED)/);
      return h('div', { class: 'en-plain' }, parts.map((p) => (p === 'sorryAx' || p === 'REJECTED' ? tok(`s:${p}`, p) : p || null)));
    }));
  }

  function paintPicked() {
    msg.querySelectorAll('.en-tok').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tok === picked)));
    const x = picked ? explainFor(picked) : null;
    explain.hidden = !x;
    empty.hidden = !!x;
    if (!x) return;
    picked1.innerHTML = `你點的是 <code>${escapeHtml(x.label)}</code>`;
    cols.replaceChildren(
      h('div', { class: 'en-col is-where' }, h('h4', {}, '哪裡錯'), h('p', { html: inlineMd(x.where) })),
      h('div', { class: 'en-col is-why' }, h('h4', {}, '為什麼'), h('p', { html: inlineMd(x.why) })),
      h('div', { class: 'en-col is-fix' }, h('h4', {}, '怎麼修'), h('p', { html: inlineMd(x.fix) })));
  }

  // ---- 修正前後的證明 ----
  function renderCode() {
    const text = codeView === 'before' ? try1 : try2;
    if (!text) {
      codePre.textContent = '（讀不到檔案，請直接下載 assets 裡的 try1.lean、try2.lean 對照。）';
      codeNote.textContent = '';
      return;
    }
    const all = text.replace(/\n+$/, '').split('\n');
    // 錯誤位置：沙盒的錯誤有行、欄；紀錄原文沒有位置，標出 Orthogonal
    let mark = null;
    const m = picked?.match(/^s(\d+):/);
    if (codeView === 'before') {
      if (m && sandboxErrs[Number(m[1])]) { const e = sandboxErrs[Number(m[1])]; mark = { line: e.line, col: e.col }; }
      else if (picked?.startsWith('r:')) mark = { line: 44, word: 'Orthogonal' };
    }
    const rows = [];
    for (let n = FIRST_LINE; n <= all.length; n++) {
      const line = all[n - 1];
      const bad = codeView === 'before' && /all_goals/.test(line);
      const good = codeView === 'after' && /^\s*·/.test(line);
      let html = escapeHtml(line);
      if (mark && mark.line === n) {
        const col = mark.col ?? line.indexOf(mark.word);
        const word = (line.slice(col).match(/^[\w.]+/) || [''])[0];
        if (col >= 0 && word) html = `${escapeHtml(line.slice(0, col))}<mark>${escapeHtml(word)}</mark>${escapeHtml(line.slice(col + word.length))}`;
      }
      rows.push(`<span class="en-line${bad ? ' is-bad' : ''}${good ? ' is-good' : ''}"><span class="en-ln">${n}</span><span>${html || ' '}</span></span>`);
    }
    codePre.innerHTML = rows.join('');
    // 窄螢幕時程式碼要橫向捲動：把標紅的字捲到看得見的位置（只捲這個框，不動頁面）
    const hit = codePre.querySelector('mark');
    codePre.scrollLeft = hit ? Math.max(0, hit.offsetLeft - codePre.clientWidth / 2) : 0;
    if (codeView === 'before') {
      const where = mark?.col != null ? `第 ${mark.line} 行第 ${mark.col} 欄（從 0 起算）是標紅的那個字。` : '';
      codeNote.innerHTML = inlineMd(`${where}第 44 行用 \`all_goals\` 把同一句 \`unfold IsLatin Orthogonal\` 套到三個子目標，每個子目標都會缺其中一個定義。`);
    } else {
      codeNote.innerHTML = inlineMd('`·` 開頭的每一行處理一個子目標：前兩個（L、M 是拉丁方）只展開 `IsLatin`，第三個（正交）只展開 `Orthogonal`，再交給 `decide +kernel` 逐格檢查。');
    }
  }

  function render() {
    renderMsg();
    paintPicked();
    renderCode();
  }
  render();
}
