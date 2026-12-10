// 所有 .ac-codeblock（Markdown 程式碼區塊）加上複製按鈕；行內註解標記可點開。
import { copyButton } from '../components/lib/clipboard.js';

/** 取出程式碼區塊的原始文字（略過註解標記與 diff 刪除行） */
export function codeTextOf(figure) {
  const lines = figure.querySelectorAll('pre code > .line');
  if (!lines.length) return figure.querySelector('pre')?.textContent || '';
  return Array.from(lines)
    .filter((l) => !l.classList.contains('remove'))
    .map((l) => {
      const c = l.cloneNode(true);
      c.querySelectorAll('.ac-anno').forEach((a) => a.remove());
      return c.textContent.replace(/\s+$/, '');
    })
    .join('\n');
}

export function enhanceCodeblocks(root = document) {
  for (const fig of root.querySelectorAll('.ac-codeblock:not([data-ac-enhanced])')) {
    fig.setAttribute('data-ac-enhanced', '');
    // ac-code、ac-playground 自己處理複製；其他元件裡的程式碼區塊照常加按鈕
    if (fig.closest('[data-no-copy], ac-code, ac-playground') || (fig.dataset.flags || '').split(' ').includes('nocopy')) continue;
    fig.append(copyButton(() => codeTextOf(fig), { label: '複製程式碼' }));
  }
}
