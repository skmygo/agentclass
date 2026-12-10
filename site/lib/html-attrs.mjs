// 開始標籤的掃描與屬性解析（建置期用；不依賴 DOM）

/** 從 src[pos] 的 '<' 開始，找到開始標籤結尾 '>' 之後的位置；引號內的 '>' 不算。找不到回傳 -1。 */
export function scanTagEnd(src, pos, limit = src.length) {
  let quote = null;
  for (let i = pos + 1; i < limit; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '>') {
      return i + 1;
    } else if (c === '<') {
      return -1;
    }
  }
  return -1;
}

const ATTR_RE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** '<ac-run src="./x.json" collapsed>' → {src: './x.json', collapsed: ''}（保留順序） */
export function parseAttrs(openTag) {
  const m = /^<[a-zA-Z][\w-]*/.exec(openTag);
  const body = openTag.slice(m ? m[0].length : 0).replace(/\/?>\s*$/, '');
  const out = {};
  ATTR_RE.lastIndex = 0;
  let a;
  while ((a = ATTR_RE.exec(body))) {
    const name = a[1].toLowerCase();
    const v = a[2] ?? a[3] ?? a[4];
    out[name] = v == null ? '' : decodeEntities(v);
  }
  return out;
}

/** 找出一段 HTML 裡所有 ac-* 開始標籤：[{name, attrs, index}] */
export function findAcTags(html) {
  const out = [];
  const re = /<(ac-[a-z0-9-]+)(?=[\s>/])/g;
  let m;
  while ((m = re.exec(html))) {
    const end = scanTagEnd(html, m.index);
    if (end < 0) continue;
    out.push({ name: m[1], attrs: parseAttrs(html.slice(m.index, end)), index: m.index, end });
  }
  return out;
}
