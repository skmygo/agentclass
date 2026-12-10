// localStorage 包裝：所有鍵都加 "ac:" 前綴；無痕模式或容量滿時靜默失敗。
const PREFIX = 'ac:';

export function getJSON(key, def = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? def : JSON.parse(raw);
  } catch {
    return def;
  }
}

export function setJSON(key, value) {
  try {
    if (value === undefined) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* 無痕模式或容量滿：忽略 */ }
}

export function remove(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* 忽略 */ }
}

/** 目前頁面的路徑（去掉 index.html），當作元件狀態鍵的一部分 */
export function pageKey() {
  return location.pathname.replace(/index\.html$/, '');
}

/**
 * 給一個元件實例的狀態儲存區。鍵＝頁面路徑＋標籤名＋（id 屬性，沒有就用同名元件的出現順序）。
 * 建議作者替有狀態的元件（測驗、清單）加 id，內容改版時狀態才不會錯位。
 */
export function elementStore(el) {
  const tag = el.tagName.toLowerCase();
  let ident = el.id;
  if (!ident) {
    const all = Array.from(document.querySelectorAll(tag));
    ident = `#${all.indexOf(el)}`;
  }
  const base = `el:${pageKey()}:${tag}:${ident}`;
  return {
    key: base,
    get: (k, def = null) => getJSON(`${base}:${k}`, def),
    set: (k, v) => setJSON(`${base}:${k}`, v),
    remove: (k) => remove(`${base}:${k}`),
  };
}
