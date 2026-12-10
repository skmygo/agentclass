// 輸出「重點」標記（同構：建置期 fallback 與瀏覽器端共用；不碰 document / window）。
//
// focus 屬性的寫法：
//   focus="Index Cond"                         一段文字（完全相同才算，區分大小寫）
//   focus="/rows=\d+/"                          正規式（/…/旗標）
//   focus='["Index Cond", "/Rows Removed.*/"]'  多個：JSON 字串陣列（JSON 裡的反斜線要寫兩次）

const RE_ITEM = /^\/(.+)\/([a-z]*)$/s;

/**
 * 解析 focus 屬性。回傳 {items: [{text}|{re: RegExp}], errors: [訊息]}。
 * 空值回傳空的 items。
 */
export function parseFocus(value) {
  const errors = [];
  const v = String(value ?? '').trim();
  if (!v) return { items: [], errors };
  let raw;
  if (v.startsWith('[')) {
    try {
      raw = JSON.parse(v);
    } catch (e) {
      return { items: [], errors: [`focus 的 JSON 陣列格式不對：${e.message}`] };
    }
    if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string')) {
      return { items: [], errors: ['focus 的 JSON 陣列只能放字串'] };
    }
  } else {
    raw = [v];
  }
  const items = [];
  for (const s of raw) {
    if (!s) { errors.push('focus 不能有空字串'); continue; }
    const m = RE_ITEM.exec(s);
    if (m) {
      try {
        const flags = m[2].includes('g') ? m[2] : `${m[2]}g`;
        items.push({ re: new RegExp(m[1], flags), src: s });
      } catch (e) {
        errors.push(`focus 的正規式 ${s} 不合法：${e.message}`);
      }
    } else {
      items.push({ text: s, src: s });
    }
  }
  return { items, errors };
}

/** 純文字裡所有重點的範圍：[[起, 迄)]（已排序、合併重疊） */
export function focusRanges(text, items) {
  const s = String(text ?? '');
  const ranges = [];
  for (const it of items || []) {
    if (it.text) {
      let i = s.indexOf(it.text);
      while (i >= 0) { ranges.push([i, i + it.text.length]); i = s.indexOf(it.text, i + it.text.length); }
    } else if (it.re) {
      it.re.lastIndex = 0;
      let m;
      while ((m = it.re.exec(s))) {
        if (m[0].length) ranges.push([m.index, m.index + m[0].length]);
        else it.re.lastIndex += 1;
        if (ranges.length > 2000) break;
      }
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = [];
  for (const r of ranges) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const UNIT_RE = /&(?:amp|lt|gt|quot|#39);|[\s\S]/g;

/**
 * 在 HTML 字串（ansiToHtml 的輸出：只有 <span> 標籤與跳脫過的文字）的文字部分加上
 * <mark class="ac-focus">。重點跨過標籤時在標籤處先關再開，維持正確巢狀。
 * 回傳 {html, count, firstLine}（firstLine：第一個重點所在的行，0 起算；沒有重點為 -1）。
 */
export function markHtml(html, items) {
  const src = String(html ?? '');
  if (!items?.length || !src) return { html: src, count: 0, firstLine: -1 };
  const parts = src.split(/(<[^>]*>)/);
  // 文字段落拆成「單位」（一個字或一個實體），同時組出純文字
  const segs = [];
  let plain = '';
  for (let i = 0; i < parts.length; i += 2) {
    const units = parts[i].match(UNIT_RE) || [];
    segs.push({ start: plain.length, units });
    for (const u of units) plain += ENT[u] ?? u;
  }
  const ranges = focusRanges(plain, items);
  if (!ranges.length) return { html: src, count: 0, firstLine: -1 };
  const inside = new Uint8Array(plain.length);
  for (const [a, b] of ranges) inside.fill(1, a, b);
  const OPEN = '<mark class="ac-focus">';
  let out = '';
  segs.forEach((seg, k) => {
    let on = false;
    seg.units.forEach((u, j) => {
      const want = inside[seg.start + j] === 1;
      if (want !== on) { out += want ? OPEN : '</mark>'; on = want; }
      out += u;
    });
    if (on) out += '</mark>';
    if (2 * k + 1 < parts.length) out += parts[2 * k + 1];
  });
  const firstLine = plain.slice(0, ranges[0][0]).split('\n').length - 1;
  return { html: out, count: ranges.length, firstLine };
}
