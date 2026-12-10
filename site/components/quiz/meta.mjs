// <ac-quiz>：測驗。沒有 JS 時列出題目與選項，答案與解說摺在 <details>。
import { validateQuiz, blanksOf, seededOrder, TYPE_LABEL } from './shared.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export default {
  name: 'ac-quiz',
  attrs: ['src', 'title'],
  content: 'json',
  dataSrc: true,
  validate({ attrs, data }) {
    const out = [];
    if (!attrs.src && data == null) {
      out.push({ level: 'error', message: '<ac-quiz> 缺少資料：請給 src="./quiz.json" 或內嵌 <script type="application/json">' });
      return out;
    }
    if (data != null) out.push(...validateQuiz(data));
    if (!attrs.id) out.push({ level: 'warning', message: '<ac-quiz> 建議加上 id 屬性（作答狀態用它當鍵；沒有 id 時同頁測驗增減會讓狀態錯位）' });
    return out;
  },
  fallback({ attrs, data, helpers }) {
    if (!data || !Array.isArray(data.questions)) return '';
    const { escapeHtml: esc, inlineMd: md } = helpers;
    const title = attrs.title || data.title || '小測驗';
    const qs = data.questions.map((q, i) => {
      const type = q.type || 'single';
      let body = '';
      let ans = '';
      if (type === 'single' || type === 'multi') {
        body = `<ol class="ac-quiz__fbopts" type="A">${(q.options || []).map((o) => `<li>${md(o)}</li>`).join('')}</ol>`;
        const a = type === 'single' ? [q.answer] : (q.answer || []);
        ans = a.map((k) => `${LETTERS[k] ?? '?'}. ${md(q.options?.[k] ?? '')}`).join('；');
      } else if (type === 'fill') {
        ans = blanksOf(q).map((a, k) => `${blanksOf(q).length > 1 ? `第 ${k + 1} 格：` : ''}${a.map((x) => `<code>${esc(x)}</code>`).join(' 或 ')}`).join('；');
      } else if (type === 'order') {
        const items = q.items || [];
        body = `<ul class="ac-quiz__fbopts">${seededOrder(items.length, `${i}:${q.q}`).map((k) => `<li>${md(items[k])}</li>`).join('')}</ul>`;
        ans = `<ol>${items.map((x) => `<li>${md(x)}</li>`).join('')}</ol>`;
      } else if (type === 'match') {
        const pairs = q.pairs || [];
        const right = seededOrder(pairs.length, `m${i}:${q.q}`).map((k) => md(String(pairs[k]?.[1] ?? '')));
        body = `<div class="ac-quiz__fbmatch"><ul>${pairs.map((p) => `<li>${md(String(p[0]))}</li>`).join('')}</ul><ul>${right.map((r) => `<li>${r}</li>`).join('')}</ul></div>`;
        ans = pairs.map((p) => `${md(String(p[0]))} → ${md(String(p[1]))}`).join('；');
      }
      const qhtml = md(String(q.q ?? '').replace(/_{3,}/g, '＿＿＿＿'));
      const code = typeof q.code === 'string' && q.code ? `<pre class="ac-quiz__code" tabindex="0"><code>${esc(q.code)}</code></pre>` : '';
      return `<li class="ac-quiz__fbq"><p><span class="ac-quiz__type">${esc(TYPE_LABEL[type] || type)}</span> ${qhtml}</p>${code}${body}`
        + `<details class="ac-quiz__fbans"><summary>看答案</summary><p><strong>答案：</strong>${ans}</p>${q.explain ? `<p>${md(q.explain)}</p>` : ''}</details></li>`;
    }).join('');
    return `<div class="ac-quiz__frame ac-quiz--static"><div class="ac-quiz__head"><span class="ac-quiz__badge">測驗</span><span class="ac-quiz__title">${md(title)}</span></div><ol class="ac-quiz__fblist">${qs}</ol></div>`;
  },
};
