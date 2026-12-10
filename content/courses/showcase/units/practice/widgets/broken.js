// 錯誤邊界示範：mount 時故意丟出錯誤，頁面其他部分應該不受影響。
export function mount(el) {
  el.textContent = '準備中…';
  throw new Error('示範用：這個 widget 故意在 mount 時失敗');
}
