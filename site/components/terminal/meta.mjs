// <ac-terminal>：實跑紀錄的終端機回放。沒有 JS 時退化成與 <ac-run> 相同的靜態逐字稿。
import { transcriptHtml, validateRunAttrs } from '../run/meta.mjs';

const SPEEDS = ['0.5', '1', '2', '4'];

export default {
  name: 'ac-terminal',
  attrs: ['src', 'speed', 'autoplay', 'step', 'title', 'rows', 'focus'],
  content: 'json',
  dataSrc: true,
  validate({ attrs, data }) {
    const out = validateRunAttrs({ attrs, data }, 'ac-terminal');
    if (attrs.speed != null && !SPEEDS.includes(String(Number(attrs.speed)))) {
      out.push({ level: 'warning', message: `<ac-terminal> speed 只能是 0.5、1、2、4（目前是 "${attrs.speed}"，會取最接近的值）` });
    }
    if (attrs.rows != null && !(/^\d+$/.test(attrs.rows) && Number(attrs.rows) >= 4 && Number(attrs.rows) <= 60)) {
      out.push({ level: 'error', message: `<ac-terminal> rows 必須是 4–60 的整數（目前是 "${attrs.rows}"）` });
    }
    return out;
  },
  fallback({ attrs, data }) {
    if (!data) return '';
    return transcriptHtml(data, { title: attrs.title, step: attrs.step, focus: attrs.focus });
  },
};
