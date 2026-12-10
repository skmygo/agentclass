// ac-diagram 的建置期設定：屬性、資料驗證、沒有 JS 時的靜態後備內容
import { KINDS, parseEdgeRef, edgeMatches } from './layout.js';

export default {
  name: 'ac-diagram',
  attrs: ['src', 'title', 'layout', 'interval', 'autoplay'],
  content: 'json',
  dataSrc: true,

  validate({ attrs, data }) {
    const out = [];
    const err = (message) => out.push({ level: 'error', message });
    const warn = (message) => out.push({ level: 'warning', message });
    if (attrs.layout && !['lr', 'tb', 'manual'].includes(attrs.layout)) err(`layout 只能是 lr、tb、manual：${attrs.layout}`);
    if (!data) { err('缺少圖解資料：請給 src="./x.json" 或內嵌 <script type="application/json">'); return out; }
    if (data.layout && !['lr', 'tb', 'manual'].includes(data.layout)) err(`layout 只能是 lr、tb、manual：${data.layout}`);
    if (!Array.isArray(data.nodes) || !data.nodes.length) { err('nodes 必須是非空陣列'); return out; }
    const ids = new Set();
    data.nodes.forEach((n, i) => {
      if (!n || typeof n.id !== 'string' || !n.id) { err(`nodes[${i}] 缺少 id`); return; }
      if (ids.has(n.id)) err(`節點 id 重複：${n.id}`);
      ids.add(n.id);
      if (!n.label) err(`節點 ${n.id} 缺少 label`);
      if (n.kind && !KINDS.includes(n.kind)) warn(`節點 ${n.id} 的 kind「${n.kind}」不認得（可用：${KINDS.join('、')}），以 box 顯示`);
      if ((data.layout || attrs.layout) === 'manual' && (!Number.isFinite(Number(n.x)) || !Number.isFinite(Number(n.y)))) warn(`layout 為 manual 時節點 ${n.id} 應有 x、y 格座標`);
    });
    const edges = Array.isArray(data.edges) ? data.edges : [];
    if (data.edges != null && !Array.isArray(data.edges)) err('edges 必須是陣列');
    edges.forEach((e, i) => {
      if (!ids.has(e?.from)) err(`edges[${i}] 的 from「${e?.from}」不是已定義的節點 id`);
      if (!ids.has(e?.to)) err(`edges[${i}] 的 to「${e?.to}」不是已定義的節點 id`);
      if (e?.from === e?.to) warn(`edges[${i}] 起訖是同一個節點（${e?.from}），不會畫出來`);
    });
    const steps = Array.isArray(data.steps) ? data.steps : [];
    steps.forEach((st, i) => {
      if (!st?.title && !st?.text) warn(`steps[${i}] 沒有 title 也沒有 text`);
      for (const id of st?.nodes || []) if (!ids.has(id)) err(`steps[${i}].nodes 參照了不存在的節點「${id}」`);
      for (const ref of st?.edges || []) {
        const r = parseEdgeRef(ref);
        if (!r) { err(`steps[${i}].edges 的「${ref}」格式要是 "from->to"`); continue; }
        if (!edges.some((e) => edgeMatches(e, ref))) err(`steps[${i}].edges 參照了不存在的連線「${ref}」`);
      }
    });
    return out;
  },

  fallback({ attrs, data, helpers }) {
    if (!data || !Array.isArray(data.nodes)) return '';
    const { escapeHtml, inlineMd } = helpers;
    const name = new Map(data.nodes.map((n) => [n.id, n.label || n.id]));
    const title = attrs.title || data.title;
    let html = title ? `<p class="ac-diagram__fb-title">${inlineMd(title)}</p>` : '';
    html += '<p class="ac-diagram__fb-h">節點</p><ul class="ac-diagram__fb-list">';
    for (const n of data.nodes) {
      html += `<li><strong>${inlineMd(n.label || n.id)}</strong>${n.sub ? `<span class="ac-diagram__fb-sub">（${inlineMd(n.sub)}）</span>` : ''}${n.detail ? `：${inlineMd(n.detail)}` : ''}</li>`;
    }
    html += '</ul>';
    const edges = Array.isArray(data.edges) ? data.edges : [];
    if (edges.length) {
      html += '<p class="ac-diagram__fb-h">連線</p><ul class="ac-diagram__fb-list">';
      for (const e of edges) {
        html += `<li>${inlineMd(name.get(e.from) ?? e.from)} ${e.both ? '↔' : '→'} ${inlineMd(name.get(e.to) ?? e.to)}${e.label ? `：${inlineMd(e.label)}` : ''}${e.dashed ? '<span class="ac-diagram__fb-sub">（虛線）</span>' : ''}</li>`;
      }
      html += '</ul>';
    }
    const steps = Array.isArray(data.steps) ? data.steps : [];
    if (steps.length) {
      html += '<p class="ac-diagram__fb-h">步驟</p><ol class="ac-diagram__fb-list">';
      for (const st of steps) {
        html += `<li>${st.title ? `<strong>${inlineMd(st.title)}</strong>` : ''}${st.title && st.text ? '：' : ''}${st.text ? inlineMd(st.text) : ''}</li>`;
      }
      html += '</ol>';
    }
    return html || `<p>${escapeHtml('（圖解）')}</p>`;
  },
};
