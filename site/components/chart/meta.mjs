// ac-chart 建置期設定：屬性白名單、資料驗證、沒有 JS 時的資料表。
import { checkData, normalize, tableHtml } from './shared.js';

export default {
  name: 'ac-chart',
  attrs: ['src', 'title', 'height'],
  content: 'json',
  dataSrc: true,
  validate({ attrs, data }) {
    const out = [];
    if (!data) {
      if (!attrs.src) out.push({ level: 'error', message: '<ac-chart> 缺少資料：請給 src="./x.json" 或內嵌 <script type="application/json">' });
      return out;
    }
    if (attrs.height != null && !(Number(attrs.height) >= 120)) {
      out.push({ level: 'warning', message: `height「${attrs.height}」要是 120 以上的數字（單位 px）` });
    }
    return out.concat(checkData(data));
  },
  fallback({ attrs, data, helpers }) {
    if (!data) return '';
    const d = normalize(data);
    if (attrs.title) d.title = attrs.title;
    const note = d.note ? `<p class="ac-chart__note">${helpers.inlineMd(d.note)}</p>` : '';
    return `<div class="ac-chart__tablewrap">${tableHtml(d)}</div>${note}`;
  },
};
