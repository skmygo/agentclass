// <ac-code>：程式碼分頁／標頭列／註解圓點。內容是 Markdown 程式碼區塊，沒有 JS 時本身就可讀。
export default {
  name: 'ac-code',
  attrs: ['labels', 'group', 'wrap'],
  content: 'markdown',
  validate({ attrs, inner }) {
    const out = [];
    const fences = (String(inner || '').match(/^[ \t]*(```|~~~)[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm) || []).length;
    if (!fences) out.push({ level: 'error', message: '<ac-code> 裡至少要有一個 ``` 程式碼區塊' });
    if (attrs.labels != null) {
      const n = attrs.labels.split('|').length;
      if (fences && n !== fences) out.push({ level: 'warning', message: `<ac-code> labels 有 ${n} 個名稱，但有 ${fences} 個程式碼區塊` });
    }
    if (attrs.group != null && !/^[\w-]+$/.test(attrs.group)) out.push({ level: 'error', message: `<ac-code> group 只能用英數字、- 和 _（目前是 "${attrs.group}"）` });
    if (attrs.group != null && fences < 2) out.push({ level: 'warning', message: '<ac-code> 只有一個程式碼區塊時 group 沒有作用' });
    return out;
  },
};
