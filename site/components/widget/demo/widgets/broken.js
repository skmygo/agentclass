// 故意在 mount 時丟錯：示範錯誤邊界（只有這一塊顯示錯誤，頁面其他部分照常）。
export function mount(el, ctx) {
  const cfg = ctx.data.settings.speed; // ctx.data 是 null：TypeError
  el.textContent = String(cfg);
}
