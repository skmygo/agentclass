// 旗標組合器：勾選旗標，顯示對應的「真機實跑」結果；沒錄過的組合會明說。
export async function mount(el, ctx) {
  const { h, ansiToHtml } = ctx.lib;
  const run = await ctx.runs('flags');
  // 組合 → 實跑紀錄的第幾步（1 起算）。鍵：網址|-I|-L|-s -o
  const MAP = { 'new|0|0|0': 1, 'new|1|0|0': 2, 'old|1|0|0': 3, 'old|0|1|0': 4, 'new|0|0|1': 5, 'old|0|0|1': 8, 'old|0|1|1': 9 };
  const url = h('select', { 'aria-label': '網址', class: 'fp-sel' },
    h('option', { value: 'new' }, '/new（直接回 200）'), h('option', { value: 'old' }, '/old（301 轉到 /new）'));
  const box = (label) => { const i = h('input', { type: 'checkbox' }); return [i, h('label', { class: 'fp-chk' }, i, label)]; };
  const [iI, lI] = box('-I　只看標頭');
  const [iL, lL] = box('-L　跟著轉址');
  const [iS, lS] = box('-s -o　靜音並丟棄／存檔');
  const cmd = h('code', { class: 'fp-cmd' });
  const out = h('pre', { class: 'fp-out', 'aria-live': 'polite' });
  const note = h('p', { class: 'fp-note' });
  el.append(h('style', {}, `.fp-row{display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center;margin-bottom:.6rem}
.fp-chk{display:inline-flex;gap:.35rem;align-items:center;min-height:36px;cursor:pointer}
.fp-sel{min-height:36px;background:var(--ac-surface);color:var(--ac-fg);border:1px solid var(--ac-border);border-radius:6px;padding:0 .4rem}
.fp-cmd{display:block;overflow-x:auto;color:var(--ac-accent)}
.fp-out{margin:.5rem 0;padding:.6rem;background:var(--ac-surface);border:1px solid var(--ac-border);border-radius:6px;overflow-x:auto;white-space:pre-wrap;min-height:2.5em;font-size:13px}
.fp-note{margin:0;color:var(--ac-fg-muted);font-size:14px}`),
    h('div', { class: 'fp-row' }, url, lI, lL, lS), cmd, out, note);
  function render() {
    const key = [url.value, +iI.checked, +iL.checked, +iS.checked].join('|');
    const n = MAP[key];
    const shown = ['curl', iI.checked && '-I', iL.checked && '-L', iS.checked && '-s -o …', 'http://localhost:8080/' + url.value].filter(Boolean).join(' ');
    cmd.textContent = '$ ' + shown;
    if (!n) { out.textContent = ''; note.textContent = '這個組合沒有錄製實跑紀錄（-I 與 -L 同時使用等）：試試其他組合，或自己在沙盒做一次。'; return; }
    const s = run.steps[n - 1];
    cmd.textContent = '$ ' + s.cmd;
    out.innerHTML = s.output.trim() ? ansiToHtml(s.output) : '（沒有任何輸出）';
    note.textContent = `真機實跑第 ${n} 步，結束碼 ${s.exit_code}。` + (s.note ? s.note.replace(/`/g, '') : '');
  }
  [url, iI, iL, iS].forEach((e) => e.addEventListener('change', render, { signal: ctx.signal }));
  render();
}
