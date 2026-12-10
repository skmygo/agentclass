// unit.md 的 Markdown 管線：markdown-it ＋ ac-* 區塊規則 ＋ shiki 建置期上色 ＋ data-src 來源對應。
//
// 重點設計：
// - 行號：frontmatter 的行換成空行後整份交給 markdown-it，所以 token.map 就是檔案的實際行號（0 起算）。
// - <ac-*> 區塊：自己的 block rule 找到成對的結束標籤（不受空行影響）。
//   元件 meta.content === 'markdown' → 內容照 Markdown 解析（可巢狀其他 ac-*）；
//   'json' / 'raw' → 原樣輸出，並由 meta.fallback() 在建置期產生沒有 JS 時看得懂的靜態內容。
// - 中文段落內的換行不變成空白。
import MarkdownIt from 'markdown-it';
import { createHighlighter } from 'shiki';
import { transformerMetaHighlight, transformerMetaWordHighlight } from '@shikijs/transformers';
import { escapeHtml } from '../components/lib/dom.js';
import { ansiToHtml, stripAnsi } from '../components/lib/ansi.js';
import { inlineMd } from '../components/lib/inline-md.js';
import { parseAttrs, scanTagEnd } from './html-attrs.mjs';
import { publicRunData } from '../components/run/shared.js';

const INLINE_JSON_RE = /(<script\s+type=["']application\/json["'][^>]*>)([\s\S]*?)(<\/script>)/i;

/** 內嵌 JSON 裡的實跑紀錄：env 只留公開欄位（同建置輸出的 runs/*.json）；沒有要拿掉的欄位就原樣輸出 */
function publicInlineJson(inner) {
  return String(inner ?? '').replace(INLINE_JSON_RE, (m, open, body, close) => {
    let obj;
    try { obj = JSON.parse(body); } catch { return m; }
    const { data, changed } = publicRunData(obj);
    return changed ? `${open}${JSON.stringify(data).replace(/</g, '\\u003c')}${close}` : m;
  });
}

export const SHIKI_LANGS = [
  'bash', 'shellscript', 'shellsession', 'powershell', 'bat', 'python', 'javascript', 'typescript', 'jsx', 'tsx',
  'json', 'jsonc', 'json5', 'yaml', 'toml', 'ini', 'dotenv', 'html', 'css', 'scss', 'sql', 'go', 'rust', 'java',
  'kotlin', 'c', 'cpp', 'csharp', 'php', 'ruby', 'swift', 'docker', 'nginx', 'make', 'diff', 'markdown',
  'xml', 'graphql', 'hcl', 'terraform', 'lua', 'r', 'regex', 'vue', 'svelte', 'proto', 'http', 'cmake', 'perl',
  'scala', 'dart', 'elixir', 'haskell', 'nix', 'csv', 'log', 'mermaid', 'asm', 'vim', 'fish', 'zsh', 'awk', 'jinja',
];
const LANG_ALIAS = {
  sh: 'bash', shell: 'bash', console: 'shellsession', terminal: 'shellsession', js: 'javascript', mjs: 'javascript',
  cjs: 'javascript', ts: 'typescript', py: 'python', yml: 'yaml', dockerfile: 'docker', makefile: 'make',
  'c++': 'cpp', 'c#': 'csharp', cs: 'csharp', rb: 'ruby', rs: 'rust', golang: 'go', md: 'markdown', tf: 'terraform',
  ps1: 'powershell', ps: 'powershell', psql: 'sql', mysql: 'sql', postgres: 'sql', kt: 'kotlin', env: 'dotenv',
  conf: 'ini', cfg: 'ini', htm: 'html', svg: 'xml', patch: 'diff', proto3: 'proto',
};
const PLAIN_LANGS = new Set(['', 'text', 'txt', 'plain', 'plaintext', 'output', 'out', 'tree']);

let highlighterPromise = null;
export function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({ themes: ['github-light', 'github-dark'], langs: SHIKI_LANGS });
  }
  return highlighterPromise;
}

const CJK_RE = /[⺀-⿟　-〿぀-ヿ㄀-ㄯ㈀-㏿㐀-䶿一-鿿豈-﫿＀-￯]/;

/** 標題 → 錨點 id（保留中文，去標點） */
export function slugify(text) {
  return String(text)
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[\s　]+/g, '-')
    .replace(/[!-,./:-@[-^`{-~、-〃〈-】！-／：-＠‘-‟…]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

/** fence 的 info 字串：```js title="app.js" {1,3-5} ln=10 screen */
export function parseFenceInfo(info) {
  const s = String(info || '').trim();
  const m = s.match(/^([^\s{]+)?\s*(.*)$/s);
  const lang = (m?.[1] || '').toLowerCase();
  const rest = m?.[2] || '';
  const opts = { lang, meta: rest, title: null, highlight: null, ln: null, flags: new Set() };
  const t = rest.match(/(?:title|file|filename)=(?:"([^"]*)"|'([^']*)'|(\S+))/);
  if (t) opts.title = t[1] ?? t[2] ?? t[3];
  const hl = rest.match(/\{([\d,\s-]+)\}/);
  if (hl) opts.highlight = hl[1].replace(/\s+/g, '');
  const ln = rest.match(/(?:^|\s)(?:ln|showLineNumbers|line-numbers)(?:=(\d+))?(?=\s|$)/);
  if (ln) opts.ln = Number(ln[1] || 1);
  const stripped = rest.replace(/(?:title|file|filename)=(?:"[^"]*"|'[^']*'|\S+)/g, '').replace(/\{[^}]*\}/g, '').replace(/\/[^/]+\//g, '');
  for (const w of stripped.split(/\s+/)) if (/^[a-z][a-z-]*$/.test(w)) opts.flags.add(w);
  return opts;
}

const NOTE_RE = /\s*(?:\/\/|#|--|;|%|<!--|\/\*)\s*\[!note\s+([^\]]+)\]\s*(?:-->|\*\/)?\s*$/;
// 行尾標記 [!code ++] [!code --] [!code highlight] [!code focus]：自己處理（不依賴語法把它認成註解，
// 例如 Dockerfile 的行尾 # 不是註解）
const CODE_MARK_RE = /\s*(?:\/\/|#|--|;|%|<!--|\/\*)\s*\[!code\s+(\+\+|--|highlight|hl|focus)\]\s*(?:-->|\*\/)?\s*$/;
const CODE_MARK_CLASS = { '++': ['diff', 'add'], '--': ['diff', 'remove'], highlight: ['highlighted'], hl: ['highlighted'], focus: ['focused'] };

/** 建置期程式碼上色。回傳 <figure class="ac-codeblock"> 的 HTML。 */
export function highlightCode(highlighter, code, info, { dataSrc = '', onProblem } = {}) {
  const opts = typeof info === 'string' ? parseFenceInfo(info) : info;
  let lang = LANG_ALIAS[opts.lang] || opts.lang;
  const loaded = highlighter.getLoadedLanguages();
  if (PLAIN_LANGS.has(lang)) lang = 'text';
  else if (!loaded.includes(lang)) {
    onProblem?.({ level: 'warning', rule: 'code-lang', message: `不支援的程式語言標記「${opts.lang}」，以純文字顯示` });
    lang = 'text';
  }
  // 行內註解 [!note 說明]：從程式碼拿掉，記在對應行
  const notes = new Map();
  const marks = new Map();
  const lines = code.replace(/\n$/, '').split('\n').map((line, i) => {
    const cm = line.match(CODE_MARK_RE);
    if (cm) { marks.set(i + 1, CODE_MARK_CLASS[cm[1]]); line = line.replace(CODE_MARK_RE, ''); }
    const nm = line.match(NOTE_RE);
    if (nm) { notes.set(i + 1, nm[1].trim()); return line.replace(NOTE_RE, ''); }
    return line;
  });
  const markKinds = new Set([...marks.values()].flat());
  const clean = lines.join('\n');
  let noteCounter = 0;
  const transformers = [
    transformerMetaHighlight(),
    transformerMetaWordHighlight(),
    {
      name: 'ac-code-marks',
      pre(node) {
        if (markKinds.has('diff')) this.addClassToHast(node, 'has-diff');
        if (markKinds.has('focused')) this.addClassToHast(node, 'has-focused');
        if (markKinds.has('highlighted')) this.addClassToHast(node, 'has-highlighted');
      },
      line(node, line) {
        for (const c of marks.get(line) || []) this.addClassToHast(node, c);
      },
    },
    {
      name: 'ac-notes',
      line(node, line) {
        const note = notes.get(line);
        if (!note) return;
        noteCounter += 1;
        this.addClassToHast(node, 'has-note');
        node.children.push({
          type: 'element', tagName: 'span',
          properties: { class: 'ac-anno', 'data-n': String(noteCounter) },
          children: [{ type: 'element', tagName: 'span', properties: { class: 'ac-anno__text' }, children: [{ type: 'text', value: note }] }],
        });
      },
    },
  ];
  let html = highlighter.codeToHtml(clean, {
    lang,
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
    meta: { __raw: opts.highlight ? `{${opts.highlight}} ${opts.meta}` : opts.meta },
    transformers,
  });
  if (!/^<pre[^>]*tabindex/.test(html)) html = html.replace(/^<pre /, '<pre tabindex="0" ');
  const attrs = [
    'class="ac-codeblock"',
    `data-lang="${escapeHtml(opts.lang || 'text')}"`,
    opts.title ? `data-title="${escapeHtml(opts.title)}"` : '',
    opts.ln ? `data-ln="${opts.ln}" style="--ac-ln-start:${opts.ln - 1}"` : '',
    opts.highlight ? `data-highlight="${escapeHtml(opts.highlight)}"` : '',
    opts.flags.size ? `data-flags="${escapeHtml([...opts.flags].join(' '))}"` : '',
    dataSrc,
  ].filter(Boolean).join(' ');
  const cap = opts.title
    ? `<figcaption class="ac-codeblock__title"><span class="ac-codeblock__name">${escapeHtml(opts.title)}</span></figcaption>`
    : '';
  return `<figure ${attrs}>${cap}${html}</figure>\n`;
}

/**
 * 建立 unit.md 渲染器。
 * registry：Map<tag, meta>（site/components/<name>/meta.mjs 的預設輸出）
 */
export async function createMarkdown({ registry = new Map(), preview = false } = {}) {
  const highlighter = await getHighlighter();
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false, breaks: false });
  // 只自動連結帶 http(s):// 的網址：不然 lesson.py、model.onnx 這類檔名會被當成網域（.py、.ai 是頂級網域）
  md.linkify.set({ fuzzyLink: false });

  md.block.ruler.before('html_block', 'ac_block', acBlockRule(registry), { alt: ['paragraph', 'reference', 'blockquote', 'list'] });
  md.core.ruler.after('inline', 'ac_tasklist', taskListRule);

  // ---- data-src：每個區塊層級元素帶 "<檔案>:<起>-<迄>" ----
  const srcAttr = (env, map) => {
    if (!preview || !map || !env.file) return '';
    const [a, b] = trimMap(env, map);
    return ` data-src="${escapeHtml(env.file)}:${a}-${b}"`;
  };
  const BLOCK_OPEN = ['paragraph_open', 'heading_open', 'bullet_list_open', 'ordered_list_open', 'list_item_open',
    'blockquote_open', 'hr'];
  for (const type of BLOCK_OPEN) {
    const orig = md.renderer.rules[type];
    md.renderer.rules[type] = (tokens, idx, options, env, self) => {
      const tok = tokens[idx];
      if (preview && tok.map && env.file && !tok.hidden) {
        const [a, b] = trimMap(env, tok.map);
        tok.attrSet('data-src', `${env.file}:${a}-${b}`);
      }
      if (type === 'heading_open') decorateHeading(tokens, idx, env);
      return orig ? orig(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options);
    };
  }

  // 標題後面加錨點連結
  const origHeadingClose = md.renderer.rules.heading_close;
  md.renderer.rules.heading_close = (tokens, idx, options, env, self) => {
    const open = tokens[idx - 2];
    const id = open?.attrGet('id');
    const anchor = id && (open.tag === 'h2' || open.tag === 'h3')
      ? `<a class="ac-anchor" href="#${escapeHtml(id)}" aria-label="本節連結">#</a>` : '';
    return anchor + (origHeadingClose ? origHeadingClose(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options));
  };

  // 表格包一層可橫向捲動的容器（手機不撐破版面）
  md.renderer.rules.table_open = (tokens, idx, options, env, self) =>
    `<div class="ac-table-wrap"${srcAttr(env, tokens[idx].map)}>` + self.renderToken(tokens, idx, options);
  md.renderer.rules.table_close = (tokens, idx, options, env, self) => self.renderToken(tokens, idx, options) + '</div>\n';

  // 程式碼區塊
  md.renderer.rules.fence = (tokens, idx, options, env) => {
    const tok = tokens[idx];
    return highlightCode(highlighter, tok.content, tok.info, {
      dataSrc: srcAttr(env, tok.map).trim(),
      onProblem: (p) => env.problems?.push({ ...p, line: lineOf(env, tok.map) }),
    });
  };
  md.renderer.rules.code_block = (tokens, idx, options, env) =>
    highlightCode(highlighter, tokens[idx].content, 'text', { dataSrc: srcAttr(env, tokens[idx].map).trim() });

  // 一般 HTML 區塊：把 data-src 塞進第一個開始標籤
  md.renderer.rules.html_block = (tokens, idx, options, env) => {
    const tok = tokens[idx];
    const s = srcAttr(env, tok.map);
    if (!s || /^\s*<(script|style|template)\b/i.test(tok.content)) return tok.content;
    return tok.content.replace(/^(\s*<[a-zA-Z][\w:-]*)/, `$1${s}`);
  };

  // 中文段落內的換行：兩側任一是中日韓字元就不輸出空白
  md.renderer.rules.softbreak = (tokens, idx) => {
    const prev = tokens[idx - 1]?.content || '';
    const next = tokens[idx + 1]?.content || '';
    if (CJK_RE.test(prev.slice(-1)) || CJK_RE.test(next.slice(0, 1))) return '';
    return '\n';
  };

  // 圖片延遲載入
  const origImage = md.renderer.rules.image;
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    tokens[idx].attrSet('loading', 'lazy');
    tokens[idx].attrSet('decoding', 'async');
    return origImage(tokens, idx, options, env, self);
  };

  // 外部連結開新分頁
  const origLinkOpen = md.renderer.rules.link_open || ((t, i, o, e, s) => s.renderToken(t, i, o));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet('href') || '';
    if (/^https?:\/\//.test(href)) {
      tokens[idx].attrSet('target', '_blank');
      tokens[idx].attrSet('rel', 'noopener noreferrer');
      tokens[idx].attrJoin('class', 'ac-ext');
    }
    return origLinkOpen(tokens, idx, options, env, self);
  };

  // ---- ac-* 區塊 ----
  md.renderer.rules.ac_open = (tokens, idx, options, env) => {
    const tok = tokens[idx];
    const s = srcAttr(env, tok.map);
    // meta.head()：建置期放在元素最前面的靜態標頭（例如 callout 的圖示與標題），沒有 JS 時也看得到
    const meta = registry.get(tok.meta.name);
    let head = '';
    if (meta?.head) {
      try {
        head = meta.head({ attrs: parseAttrs(tok.meta.openTag), inner: tok.meta.inner, helpers: helpersFor(env) }) || '';
      } catch (err) {
        env.problems?.push({ level: 'warning', rule: 'component-fallback', line: lineOf(env, tok.map),
          message: `<${tok.meta.name}> 的靜態標頭產生失敗：${err.message}` });
      }
    }
    return injectAttr(tok.meta.openTag, s) + '\n' + head;
  };
  // Markdown 內容的元件也可以有 fallback（例如資料放在內嵌 JSON 的模式）
  md.renderer.rules.ac_close = (tokens, idx, options, env) => {
    const { name, open, map } = tokens[idx].meta;
    const meta = registry.get(name);
    let fb = '';
    if (meta?.fallback && open) fb = runFallback(meta, name, open.openTag, open.inner, env, map);
    return `${fb}</${name}>\n`;
  };
  function runFallback(meta, name, openTag, inner, env, map) {
    try {
      const attrs = parseAttrs(openTag);
      const data = env.loadData ? env.loadData({ name, attrs, inner, meta, line: lineOf(env, map) }) : null;
      const fb = meta.fallback({ attrs, data, inner, helpers: helpersFor(env) });
      return fb ? `<div class="ac-fallback">${fb}</div>` : '';
    } catch (err) {
      env.problems?.push({ level: 'warning', rule: 'component-fallback', line: lineOf(env, map),
        message: `<${name}> 的靜態後備內容產生失敗：${err.message}` });
      return '';
    }
  }
  md.renderer.rules.ac_inline_body = (tokens, idx, options, env) => md.renderInline(tokens[idx].content, env);
  md.renderer.rules.ac_raw = (tokens, idx, options, env) => {
    const tok = tokens[idx];
    const { name, openTag, inner } = tok.meta;
    const meta = registry.get(name);
    const s = srcAttr(env, tok.map);
    const fallbackHtml = meta?.fallback ? runFallback(meta, name, openTag, inner, env, tok.map) : '';
    const out = meta?.content === 'json' ? publicInlineJson(inner) : inner;
    return `${injectAttr(openTag, s)}${out}${fallbackHtml}</${name}>\n`;
  };

  function helpersFor(env) {
    return {
      escapeHtml,
      ansiToHtml,
      stripAnsi,
      inlineMd,
      md: (s) => md.render(String(s ?? ''), { ...env, file: null, headings: [] }),
      mdInline: (s) => md.renderInline(String(s ?? ''), { ...env, file: null }),
      highlight: (code, info = 'text') => highlightCode(highlighter, String(code ?? ''), info),
    };
  }

  function decorateHeading(tokens, idx, env) {
    const tok = tokens[idx];
    const inline = tokens[idx + 1];
    const text = inline?.children?.filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('') || inline?.content || '';
    if (!env.slugs) env.slugs = new Map();
    let id = tok.attrGet('id') || slugify(text);
    const n = env.slugs.get(id) || 0;
    env.slugs.set(id, n + 1);
    if (n) id = `${id}-${n + 1}`;
    tok.attrSet('id', id);
    if (env.headings && (tok.tag === 'h2' || tok.tag === 'h3') && !tok.meta?.inComponent) {
      env.headings.push({ level: Number(tok.tag.slice(1)), id, text });
    }
  }

  /**
   * 渲染一份 unit.md。
   * file：repo 相對路徑（data-src 用）；fmLines：frontmatter 佔的行數；body：frontmatter 之後的內容。
   */
  function render(body, { file, fmLines = 0, loadData } = {}) {
    const source = '\n'.repeat(fmLines) + body;
    const env = { file, problems: [], headings: [], slugs: new Map(), sourceLines: source.split('\n'), loadData };
    const tokens = md.parse(source, env);
    markComponentHeadings(tokens);
    const html = md.renderer.render(tokens, md.options, env);
    const text = extractText(tokens);
    return { html, headings: env.headings, problems: env.problems, text, tokens };
  }

  return { md, render, highlighter, highlight: (code, info) => highlightCode(highlighter, code, info) };
}

// 元件內的標題不進本頁目錄
function markComponentHeadings(tokens) {
  let depth = 0;
  for (const t of tokens) {
    if (t.type === 'ac_open') depth++;
    else if (t.type === 'ac_close') depth--;
    else if (t.type === 'heading_open' && depth > 0) t.meta = { ...(t.meta || {}), inComponent: true };
  }
}

/** 給搜尋索引的純文字（段落、標題、清單、表格；略過程式碼與原樣元件） */
function extractText(tokens) {
  const parts = [];
  for (const t of tokens) {
    if (t.type === 'inline') {
      const s = (t.children || []).filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('');
      if (s.trim()) parts.push(s.trim());
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ');
}

function lineOf(env, map) {
  return map ? map[0] + 1 : undefined;
}

/** map → [起, 迄]（1 起算、含尾），去掉尾端空行 */
function trimMap(env, map) {
  const a = map[0] + 1;
  let b = map[1];
  const lines = env.sourceLines || [];
  while (b > a && (lines[b - 1] ?? '').trim() === '') b--;
  return [a, Math.max(a, b)];
}

function injectAttr(openTag, attr) {
  if (!attr) return openTag;
  return openTag.replace(/^(<[a-zA-Z][\w-]*)/, `$1${attr}`);
}

// ---- block rule ----
function acBlockRule(registry) {
  return function acBlock(state, startLine, endLine, silent) {
    if (state.sCount[startLine] - state.blkIndent >= 4) return false;
    const pos = state.bMarks[startLine] + state.tShift[startLine];
    const src = state.src;
    if (src.charCodeAt(pos) !== 0x3c) return false;
    const head = /^<(ac-[a-z0-9-]+)(?=[\s>/]|$)/.exec(src.slice(pos, pos + 80));
    if (!head) return false;
    const name = head[1];
    const meta = registry.get(name);
    if (meta?.inline) return false;
    const limit = state.eMarks[endLine - 1] ?? src.length;
    const openEnd = scanTagEnd(src, pos, limit);
    if (openEnd < 0) return false;
    const openTag = src.slice(pos, openEnd);
    const selfClosing = /\/>$/.test(openTag);

    let closeStart = -1;
    let closeEnd = -1;
    if (!selfClosing) {
      const re = new RegExp(`<(/?)${name}(?=[\\s>/])`, 'g');
      re.lastIndex = openEnd;
      let depth = 1;
      let m;
      while ((m = re.exec(src)) && m.index < limit) {
        if (m[1] === '/') {
          depth--;
          if (depth === 0) {
            closeStart = m.index;
            const gt = src.indexOf('>', m.index);
            closeEnd = gt < 0 ? src.length : gt + 1;
            break;
          }
        } else {
          const e = scanTagEnd(src, m.index, limit);
          if (e > 0 && !/\/>$/.test(src.slice(m.index, e))) depth++;
          if (e > 0) re.lastIndex = e;
        }
      }
      if (closeStart < 0) {
        state.env.problems?.push({ level: 'error', rule: 'component-unclosed', line: startLine + 1,
          message: `<${name}> 沒有對應的 </${name}> 結束標籤` });
        return false;
      }
    } else {
      closeStart = openEnd;
      closeEnd = openEnd;
    }
    if (silent) return true;

    const lineAt = (index) => {
      let lo = startLine;
      let hi = endLine - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (state.bMarks[mid] <= index) lo = mid; else hi = mid - 1;
      }
      return lo;
    };
    const openLine = lineAt(openEnd - 1);
    const closeLine = lineAt(Math.max(closeEnd - 1, 0));
    const after = src.slice(closeEnd, state.eMarks[closeLine]);
    if (after.trim()) {
      state.env.problems?.push({ level: 'warning', rule: 'component-trailing', line: closeLine + 1,
        message: `</${name}> 後面同一行的文字會被忽略，請換行` });
    }

    const content = meta?.content || 'markdown';
    if (content !== 'markdown' || selfClosing) {
      const tok = state.push('ac_raw', name, 0);
      tok.block = true;
      tok.map = [startLine, closeLine + 1];
      tok.meta = { name, openTag: selfClosing ? openTag.replace(/\s*\/>$/, '>') : openTag, inner: src.slice(openEnd, closeStart) };
      state.line = closeLine + 1;
      return true;
    }

    const open = state.push('ac_open', name, 1);
    open.block = true;
    open.map = [startLine, closeLine + 1];
    open.meta = { name, openTag, inner: src.slice(openEnd, closeStart) };

    if (openLine === closeLine) {
      // 單行：<ac-callout type="tip">一句話</ac-callout>
      const inl = state.push('ac_inline_body', '', 0);
      inl.content = src.slice(openEnd, closeStart).trim();
    } else {
      const before = src.slice(openEnd, state.eMarks[openLine]).trim();
      const lastLineText = src.slice(state.bMarks[closeLine] + state.tShift[closeLine], closeStart).trim();
      if (before || lastLineText) {
        state.env.problems?.push({ level: 'error', rule: 'component-tag-line', line: (before ? openLine : closeLine) + 1,
          message: `<${name}> 的開始與結束標籤要各自獨立一行（標籤所在行的其他文字會遺失）` });
      }
      const oldParent = state.parentType;
      const oldLineMax = state.lineMax;
      state.parentType = 'ac';
      state.lineMax = closeLine;
      state.md.block.tokenize(state, openLine + 1, closeLine);
      state.parentType = oldParent;
      state.lineMax = oldLineMax;
    }
    const close = state.push('ac_close', name, -1);
    close.block = true;
    close.meta = { name, open: open.meta, map: open.map };
    state.line = closeLine + 1;
    return true;
  };
}

// ---- 任務清單 - [ ] / - [x] ----
function taskListRule(state) {
  const tokens = state.tokens;
  for (let i = 2; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== 'inline' || tokens[i - 1].type !== 'paragraph_open' || tokens[i - 2].type !== 'list_item_open') continue;
    const m = /^\[([ xX])\]\s+/.exec(t.content);
    if (!m) continue;
    const checked = m[1] !== ' ';
    const first = t.children[0];
    if (first?.type === 'text') first.content = first.content.replace(/^\[[ xX]\]\s+/, '');
    const box = new state.Token('html_inline', '', 0);
    box.content = `<input type="checkbox" class="ac-task" disabled${checked ? ' checked' : ''}> `;
    t.children.unshift(box);
    tokens[i - 2].attrJoin('class', 'ac-task-item');
  }
}
