// 狀態碼比較器：選兩個狀態碼並排比較意義、curl 行為與實跑輸出（步驟來自 runs/codes.json）。
export async function mount(el, ctx) {
  const { h } = ctx.lib;
  const run = await ctx.runs('codes');
  // step：實跑紀錄第幾步（1 起算）
  const C = {
    200: { n: 'OK', cls: '2xx 成功', step: 1, what: '請求成功，本文在回應裡。', follow: '不需要', retry: '不需要', fail: '成功' },
    201: { n: 'Created', cls: '2xx 成功', step: 2, what: '資源已建立（常見於 POST）。', follow: '不需要', retry: '不要重送（會重複建立）', fail: '成功' },
    204: { n: 'No Content', cls: '2xx 成功', step: 3, what: '成功，但刻意沒有本文。', follow: '不需要', retry: '不需要', fail: '成功' },
    301: { n: 'Moved Permanently', cls: '3xx 轉址', step: 4, what: '永久搬家，新位置在 Location。', follow: '加 -L 才會跟', retry: '改用新網址', fail: '成功（curl 不當錯誤）' },
    302: { n: 'Found', cls: '3xx 轉址', step: 5, what: '暫時轉址，下次仍可用原網址。', follow: '加 -L 才會跟', retry: '之後仍用原網址', fail: '成功（curl 不當錯誤）' },
    403: { n: 'Forbidden', cls: '4xx 用戶端錯誤', step: 6, what: '伺服器懂你要什麼，但不讓你拿。', follow: '不適用', retry: '重試沒用，要先處理權限', fail: '預設仍算成功；--fail 時結束碼 22' },
    404: { n: 'Not Found', cls: '4xx 用戶端錯誤', step: 7, what: '這個網址沒有資源。', follow: '不適用', retry: '重試沒用，先檢查網址', fail: '預設仍算成功；--fail 時結束碼 22' },
    500: { n: 'Internal Server Error', cls: '5xx 伺服器錯誤', step: 8, what: '伺服器自己出錯。', follow: '不適用', retry: '可稍後重試', fail: '預設仍算成功；--fail 時結束碼 22' },
  };
  const mk = (def) => {
    const s = h('select', { class: 'cc-sel', 'aria-label': '選擇狀態碼' },
      ...Object.keys(C).map((k) => h('option', { value: k }, `${k} ${C[k].n}`)));
    s.value = def;
    return s;
  };
  const a = mk(ctx.props.a || '301'), b = mk(ctx.props.b || '404');
  const colA = h('div', { class: 'cc-col' }), colB = h('div', { class: 'cc-col' });
  el.append(h('style', {}, `.cc-grid{display:grid;grid-template-columns:1fr 1fr;gap:.8rem}
@container (max-width:520px){.cc-grid{grid-template-columns:1fr}}
.cc-col{border:1px solid var(--ac-border);border-radius:8px;padding:.6rem;background:var(--ac-surface);min-width:0}
.cc-sel{min-height:36px;width:100%;background:var(--ac-bg);color:var(--ac-fg);border:1px solid var(--ac-border);border-radius:6px;padding:0 .4rem}
.cc-big{font-size:1.6rem;font-weight:700;color:var(--ac-accent);margin:.4rem 0 0}
.cc-cls{color:var(--ac-fg-muted);font-size:13px;margin:0 0 .4rem}
.cc-dl{margin:0;font-size:14px}.cc-dl dt{font-weight:600;margin-top:.4rem}.cc-dl dd{margin:0}
.cc-pre{margin:.5rem 0 0;padding:.4rem;border:1px solid var(--ac-border);border-radius:6px;font-size:12.5px;overflow-x:auto;white-space:pre-wrap}`),
    h('div', { class: 'cc-grid', 'aria-live': 'polite' }, colA, colB));
  function fill(col, sel) {
    const c = C[sel.value], st = run.steps[c.step - 1];
    col.replaceChildren(sel,
      h('p', { class: 'cc-big' }, sel.value), h('p', { class: 'cc-cls' }, `${c.n}・${c.cls}`),
      h('dl', { class: 'cc-dl' },
        h('dt', {}, '意思'), h('dd', {}, c.what),
        h('dt', {}, 'curl 會自己跟嗎？'), h('dd', {}, c.follow),
        h('dt', {}, '要重試嗎？'), h('dd', {}, c.retry),
        h('dt', {}, 'curl 的結束碼'), h('dd', {}, c.fail)),
      h('pre', { class: 'cc-pre' }, `$ ${st.cmd}\n${st.output.trim()}`));
    sel.focus && 0;
  }
  const render = () => { fill(colA, a); fill(colB, b); };
  [a, b].forEach((s) => s.addEventListener('change', () => { render(); s.focus(); }, { signal: ctx.signal }));
  render();
}
