// ac-flow 的建置期設定：屬性、資料驗證、沒有 JS 時的靜態後備內容
import { KINDS, KIND_LABELS } from './layout.js';

export default {
  name: 'ac-flow',
  attrs: ['src', 'title', 'interval', 'autoplay'],
  content: 'json',
  dataSrc: true,

  validate({ data }) {
    const out = [];
    const err = (message) => out.push({ level: 'error', message });
    const warn = (message) => out.push({ level: 'warning', message });
    if (!data) { err('缺少流程資料：請給 src="./x.json" 或內嵌 <script type="application/json">'); return out; }
    if (!Array.isArray(data.actors) || !data.actors.length) { err('actors 必須是非空陣列'); return out; }
    const ids = new Set();
    data.actors.forEach((a, i) => {
      if (!a || typeof a.id !== 'string' || !a.id) { err(`actors[${i}] 缺少 id`); return; }
      if (ids.has(a.id)) err(`角色 id 重複：${a.id}`);
      ids.add(a.id);
      if (!a.label) warn(`角色 ${a.id} 沒有 label，會直接顯示 id`);
    });
    if (data.actors.length > 6) warn(`角色有 ${data.actors.length} 個，手機上會需要橫向捲動；建議 5 個以內`);
    if (!Array.isArray(data.messages) || !data.messages.length) { err('messages 必須是非空陣列'); return out; }
    data.messages.forEach((m, i) => {
      if (!ids.has(m?.from)) err(`messages[${i}] 的 from「${m?.from}」不是已定義的角色 id`);
      if (m?.to != null && !ids.has(m.to)) err(`messages[${i}] 的 to「${m.to}」不是已定義的角色 id`);
      if (!m?.label) err(`messages[${i}] 缺少 label`);
      if (m?.kind && !KINDS.includes(m.kind)) warn(`messages[${i}] 的 kind「${m.kind}」不認得（可用：${KINDS.join('、')}），以 req 顯示`);
      if (m?.label && String(m.label).length > 40) warn(`messages[${i}] 的 label 太長（${String(m.label).length} 字），細節請放 note`);
    });
    return out;
  },

  fallback({ attrs, data, helpers }) {
    if (!data || !Array.isArray(data.actors) || !Array.isArray(data.messages)) return '';
    const { inlineMd } = helpers;
    const name = new Map(data.actors.map((a) => [a.id, a.label || a.id]));
    const title = attrs.title || data.title;
    let html = title ? `<p class="ac-flow__fb-title">${inlineMd(title)}</p>` : '';
    html += '<ol class="ac-flow__fb-list">';
    for (const m of data.messages) {
      const to = m.to ?? m.from;
      const a = inlineMd(name.get(m.from) ?? m.from);
      let route;
      if (m.kind === 'note') route = `<strong>${KIND_LABELS.note}</strong>（${a}${to !== m.from ? `–${inlineMd(name.get(to) ?? to)}` : ''}）`;
      else if (to === m.from) route = `<strong>${a}</strong>（內部處理）`;
      else route = `<strong>${a} → ${inlineMd(name.get(to) ?? to)}</strong>`;
      const label = `<span class="ac-flow__fb-label${m.kind === 'err' ? ' ac-flow__fb-err' : ''}">${inlineMd(m.label ?? '')}</span>`;
      html += `<li>${route}：${label}${m.kind === 'err' ? '（錯誤）' : ''}${m.note ? `<span class="ac-flow__fb-note"> — ${inlineMd(m.note)}</span>` : ''}</li>`;
    }
    html += '</ol>';
    return html;
  },
};
