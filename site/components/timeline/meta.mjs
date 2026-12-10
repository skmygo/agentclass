// ac-timeline 建置期設定：屬性白名單、資料驗證、靜態時間軸（沒有 JS 時就是完整內容）。
import { checkData, timelineHtml } from './shared.js';

export default {
  name: 'ac-timeline',
  attrs: ['src', 'title', 'layout'],
  content: 'json',
  dataSrc: true,
  validate({ attrs, data }) {
    const out = [];
    if (attrs.layout != null && !['auto', 'vertical'].includes(attrs.layout)) {
      out.push({ level: 'error', message: `layout 只能是 auto（預設：寬螢幕橫排、窄螢幕直排）或 vertical（一律直排），目前是「${attrs.layout}」` });
    }
    if (!data) {
      if (!attrs.src) out.push({ level: 'error', message: '缺少資料：請給 src="./x.json" 或內嵌 <script type="application/json">' });
      return out;
    }
    return out.concat(checkData(data));
  },
  fallback({ attrs, data }) {
    if (!data) return '';
    return timelineHtml(data, { title: attrs.title, layout: attrs.layout });
  },
};
