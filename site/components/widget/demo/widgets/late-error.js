// 掛載成功，但按鈕的事件處理函式會丟錯：示範執行期錯誤也會被這個 widget 的錯誤邊界接住。
export function mount(el, ctx) {
  const { h } = ctx.lib;
  const btn = h('button', { type: 'button', class: 'ac-btn' }, '按下會觸發執行期錯誤');
  btn.addEventListener('click', () => { throw new RangeError('故意的執行期錯誤：封包大小超過 MTU'); });
  el.append(h('div', { style: { padding: '1rem' } }, btn));
}
