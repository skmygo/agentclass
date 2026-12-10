// Markdown 表格（.ac-table-wrap，本身可橫向捲動）：窄螢幕放不下時在左右緣顯示溢出提示，
// 讓讀者知道表格還有內容可以滑動（與程式碼區塊、實跑輸出相同的 .ac-ox 外框）。沒有 JS 時仍可捲動。
import { watchOverflow } from '../components/lib/wide.js';

export function enhanceTables(root = document) {
  for (const wrap of root.querySelectorAll('.ac-table-wrap:not([data-ac-enhanced])')) {
    wrap.setAttribute('data-ac-enhanced', '');
    const ctl = watchOverflow(wrap);
    ctl.box.classList.add('ac-ox--table');
  }
}
