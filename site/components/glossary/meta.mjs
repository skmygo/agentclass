// <ac-term def="定義">詞</ac-term>：行內術語，滑過／聚焦／點一下顯示定義。
// <ac-glossary>：本頁詞彙表（Markdown 清單，每項以 **詞** 開頭）；沒有 def 的 ac-term 會到這裡查定義。
export default [
  {
    name: 'ac-term',
    attrs: ['def', 'ref'],
    content: 'raw',
    inline: true,
    validate({ attrs }) {
      const out = [];
      if (attrs.def != null && !attrs.def.trim()) out.push({ level: 'error', message: '<ac-term> 的 def 是空的' });
      if (attrs.def && attrs.def.length > 160) out.push({ level: 'warning', message: `<ac-term> 的定義有 ${attrs.def.length} 字，提示框太長；超過 160 字請放進 <ac-glossary> 或正文` });
      return out;
    },
  },
  {
    name: 'ac-glossary',
    attrs: ['title'],
    content: 'markdown',
    validate({ inner }) {
      const items = String(inner || '').match(/^[ \t]*[-*+] /gm) || [];
      const terms = String(inner || '').match(/^[ \t]*[-*+] \*\*[^*]+\*\*/gm) || [];
      if (!items.length) return [{ level: 'error', message: '<ac-glossary> 的內容要是清單，每一項寫成 "- **詞**：定義"' }];
      if (terms.length < items.length) return [{ level: 'warning', message: '<ac-glossary> 有清單項目不是以 **詞** 開頭，這些項目查不到' }];
      return [];
    },
    head({ attrs, helpers }) {
      return `<p class="ac-glossary__title">${attrs.title ? helpers.inlineMd(attrs.title) : '名詞解釋'}</p>\n`;
    },
  },
];
