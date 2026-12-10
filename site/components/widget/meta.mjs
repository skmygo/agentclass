// <ac-widget>：單元專屬的 ES module 互動元件。元素內容（Markdown）是沒有 JS 時的說明。
export default {
  name: 'ac-widget',
  attrs: ['src', 'height', 'title', 'pad'],
  content: 'markdown',
  validate({ attrs, inner }) {
    const out = [];
    const err = (message) => out.push({ level: 'error', message: `<ac-widget> ${message}` });
    const src = attrs.src;
    if (!src) err('缺少 src 屬性（例如 src="./widgets/tcp.js"）');
    else if (/^[a-z]+:|^\/\//i.test(src)) err(`src 不能是外部網址：${src}`);
    else if (src.startsWith('/')) err(`src 請用相對路徑（./widgets/x.js）：${src}`);
    else if (!/\.m?js(\?.*)?$/i.test(src)) err(`src 必須是 .js 或 .mjs 模組：${src}`);
    if (attrs.height != null && !/^\d+$/.test(attrs.height)) err(`height 必須是像素整數（目前是 "${attrs.height}"）`);
    if (attrs.pad != null && attrs.pad !== '0') err(`pad 目前只接受 "0"（退出外框預設內距；目前是 "${attrs.pad}"）`);
    const text = String(inner || '').replace(/<script[\s\S]*?<\/script>/gi, '').trim();
    if (!text) out.push({ level: 'warning', message: '<ac-widget> 建議在元素裡寫一段說明（沒有 JS 或載入失敗時讀者看到的內容）' });
    const m = /<script\s+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i.exec(inner || '');
    if (m) { try { JSON.parse(m[1]); } catch (e) { err(`內嵌 JSON 解析失敗：${e.message}`); } }
    return out;
  },
};
