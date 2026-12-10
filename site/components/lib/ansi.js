// ANSI SGR 色碼 → HTML（同構：瀏覽器與建置期都用這支）。
// 支援：重設、粗體、暗淡、斜體、底線、反白、30–37/90–97 前景、40–47/100–107 背景、
// 38;5;n / 48;5;n（256 色）、38;2;r;g;b / 48;2;r;g;b（全彩）。其他控制序列（游標移動、清行）直接去掉。
// 16 色用 class（ansi-fg-N / ansi-bg-N），顏色由 CSS 變數 --ac-ansi-N 決定，跟主題走。
import { escapeHtml } from './dom.js';

const CSI_RE = /\x1b\[([0-9;?]*)([A-Za-z])/g;
// 其他 escape：OSC（\x1b]…\x07 或 \x1b\\）、單字元 escape
const OTHER_ESC_RE = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Za-z0-9]|\x1b[=>78DEHMc]/g;

function color256(n) {
  if (n < 16) return { cls: n };
  if (n < 232) {
    const i = n - 16;
    const r = Math.floor(i / 36), g = Math.floor((i % 36) / 6), b = i % 6;
    const c = (v) => (v === 0 ? 0 : 55 + v * 40);
    return { rgb: `rgb(${c(r)},${c(g)},${c(b)})` };
  }
  const v = 8 + (n - 232) * 10;
  return { rgb: `rgb(${v},${v},${v})` };
}

/** 去掉所有 ANSI 控制碼，回傳純文字（給複製、搜尋用） */
export function stripAnsi(text) {
  return String(text ?? '').replace(OTHER_ESC_RE, '').replace(CSI_RE, '');
}

/**
 * 處理 \r（回到行首覆寫）：進度條這類輸出只保留每行最後一次的內容。
 * \r\n 視為換行。
 */
export function collapseCarriageReturns(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      if (!line.includes('\r')) return line;
      const parts = line.split('\r');
      return parts.filter((p) => p !== '').pop() ?? '';
    })
    .join('\n');
}

/** ANSI 文字 → 安全的 HTML 字串 */
export function ansiToHtml(text) {
  const src = collapseCarriageReturns(String(text ?? '').replace(OTHER_ESC_RE, ''));
  const st = { bold: false, dim: false, italic: false, underline: false, inverse: false, fg: null, bg: null };
  let out = '';
  let last = 0;
  let open = false;

  const styleOf = () => {
    const cls = [];
    const style = [];
    let fg = st.fg, bg = st.bg;
    if (st.inverse) { const t = fg; fg = bg ?? { cls: 'bg' }; bg = t ?? { cls: 'fg' }; }
    if (fg) { if (fg.cls === 'bg') cls.push('ansi-inv-fg'); else if (fg.cls != null) cls.push(`ansi-fg-${fg.cls}`); else style.push(`color:${fg.rgb}`); }
    if (bg) { if (bg.cls === 'fg') cls.push('ansi-inv-bg'); else if (bg.cls != null) cls.push(`ansi-bg-${bg.cls}`); else style.push(`background-color:${bg.rgb}`); }
    if (st.bold) cls.push('ansi-bold');
    if (st.dim) cls.push('ansi-dim');
    if (st.italic) cls.push('ansi-italic');
    if (st.underline) cls.push('ansi-underline');
    if (!cls.length && !style.length) return '';
    return `<span${cls.length ? ` class="${cls.join(' ')}"` : ''}${style.length ? ` style="${style.join(';')}"` : ''}>`;
  };

  const emit = (s) => { if (s) out += escapeHtml(s); };

  CSI_RE.lastIndex = 0;
  let m;
  while ((m = CSI_RE.exec(src))) {
    emit(src.slice(last, m.index));
    last = CSI_RE.lastIndex;
    if (m[2] !== 'm') continue; // 非 SGR 的控制碼直接丟掉
    const codes = m[1] === '' ? [0] : m[1].split(';').map((x) => Number(x || 0));
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (c === 0) Object.assign(st, { bold: false, dim: false, italic: false, underline: false, inverse: false, fg: null, bg: null });
      else if (c === 1) st.bold = true;
      else if (c === 2) st.dim = true;
      else if (c === 3) st.italic = true;
      else if (c === 4) st.underline = true;
      else if (c === 7) st.inverse = true;
      else if (c === 22) { st.bold = false; st.dim = false; }
      else if (c === 23) st.italic = false;
      else if (c === 24) st.underline = false;
      else if (c === 27) st.inverse = false;
      else if (c >= 30 && c <= 37) st.fg = { cls: c - 30 };
      else if (c === 39) st.fg = null;
      else if (c >= 40 && c <= 47) st.bg = { cls: c - 40 };
      else if (c === 49) st.bg = null;
      else if (c >= 90 && c <= 97) st.fg = { cls: c - 90 + 8 };
      else if (c >= 100 && c <= 107) st.bg = { cls: c - 100 + 8 };
      else if ((c === 38 || c === 48) && codes[i + 1] === 5) {
        const v = color256(codes[i + 2] ?? 0);
        if (c === 38) st.fg = v; else st.bg = v;
        i += 2;
      } else if ((c === 38 || c === 48) && codes[i + 1] === 2) {
        const v = { rgb: `rgb(${codes[i + 2] ?? 0},${codes[i + 3] ?? 0},${codes[i + 4] ?? 0})` };
        if (c === 38) st.fg = v; else st.bg = v;
        i += 4;
      }
    }
    if (open) { out += '</span>'; open = false; }
    const tag = styleOf();
    if (tag) { out += tag; open = true; }
  }
  emit(src.slice(last));
  if (open) out += '</span>';
  return out;
}
