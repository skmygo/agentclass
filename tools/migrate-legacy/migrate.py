#!/usr/bin/env python3
"""舊課（marimo 時代的 47 堂課）→ 新內容格式的轉換腳本。可重跑、冪等。

用法（repo 根目錄）：
    python3 tools/migrate-legacy/migrate.py               # 從 tag legacy-2026-12-10 讀舊內容，寫到 content/
    python3 tools/migrate-legacy/migrate.py --only kv-cache --stdout   # 只轉一課、印出 unit.md
    python3 tools/migrate-legacy/migrate.py --src <舊 content 目錄>      # 改從資料夾讀

讀：tag 裡的 content/<主題>/{index.html, <課>/page_content.py, <課>/lesson.py 或 <課>_ext.py}。
寫：content/courses/<主題>/{course.yaml, NOTES.md, units/<課>/{unit.md, legacy.css, legacy.js}}、
    content/redirects.yaml。

轉換規則（細節見 docs/legacy-migration.md）：
- 教學頁正文（WRAP）：標題、段落、清單、簡單表格、程式碼區塊轉成 Markdown；
  「一句話重點」→ <ac-callout type="key">、.note → <ac-callout type="note">、課末測驗 → <ac-quiz>；
  互動示範與其他自訂區塊原樣放進 <ac-legacy>（舊樣式由相容層與單元的 legacy.css 提供）。
- STYLE → legacy.css（選擇器限縮到 .ac-legacy、白底改成相容層變數）；SCRIPT → legacy.js（原樣）。
- 右側 notebook → frontmatter 的 legacy_lab（產生器統一呈現「實驗場」區塊與 molab 連結）。
- 依賴舊版面的句子用 rewrites.py 的規則改寫。
"""
import argparse
import sys as _sys
_sys.dont_write_bytecode = True
import html
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import tarfile
import tempfile
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import htmltree as ht  # noqa: E402
from htmltree import Node, Text, Comment  # noqa: E402
import cssscope  # noqa: E402
import rewrites  # noqa: E402
import config  # noqa: E402

ROOT = HERE.parent.parent
TAG = config.TAG
WARN = []


def warn(lesson, msg):
    WARN.append(f'{lesson}: {msg}')


# ---------------------------------------------------------------------------
# 讀舊內容

def extract_tag(dest):
    data = subprocess.run(['git', 'archive', '--format=tar', TAG, 'content'], cwd=ROOT, check=True, capture_output=True).stdout
    with tarfile.open(fileobj=io.BytesIO(data)) as tf:
        tf.extractall(dest, filter='data')
    return Path(dest) / 'content'


def load_page_content(path):
    spec = importlib.util.spec_from_file_location(f'pc_{path.parent.name.replace("-", "_")}', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def parse_topic_index(path):
    """主題頁：依 .lessons 群組回傳 [[(課程 id, 卡片簡介), …], …]"""
    root = ht.parse(path.read_text(encoding='utf-8'))
    groups = []
    for n in root.iter():
        if n.tag == 'div' and n.has_class('lessons'):
            items = []
            for a in n.elements():
                if a.tag != 'a':
                    continue
                lid = a.attrs['href'].strip('/').split('/')[-1]
                p = next((c for c in a.elements() if c.tag == 'p'), None)
                items.append((lid, norm_ws(join_cjk_breaks(p.text())) if p else ''))
            groups.append(items)
    return groups


# ---------------------------------------------------------------------------
# 文字工具

def norm_ws(s):
    return re.sub(r'\s+', ' ', s).strip()


def is_cjk(ch):
    return '⺀' <= ch <= '鿿' or '豈' <= ch <= '﫿' or '＀' <= ch <= '￯' or '　' <= ch <= '〿'


def is_cjk_punct(ch):
    """中文標點（全形）與破折號、刪節號：前後的原始換行不留空白"""
    return bool(ch) and ((is_cjk(ch) and unicodedata.category(ch).startswith('P')) or ch in '—…')


def join_cjk_breaks(s):
    """兩側都是中日韓字（含全形標點、破折號、刪節號）的斷行直接併起來；其他斷行留給之後的空白正規化"""
    return re.sub(r'(?<=(.))[ \t]*\n[ \t]*(?=(.))',
                  lambda m: '' if _cjkish(m.group(1)) and _cjkish(m.group(2)) else m.group(0), s)


def _cjkish(ch):
    return is_cjk(ch) or ch in '—…'


def is_word(ch):
    """Markdown 強調的分界判斷用：字母、數字、中日韓字（不含標點）"""
    if not ch:
        return False
    cat = unicodedata.category(ch)
    if cat.startswith('P') or cat.startswith('S') or cat.startswith('Z') or ch.isspace():
        return False
    return True


MD_ESC = re.compile(r'([\\`*_\[\]~|])')


def esc_md(s):
    return MD_ESC.sub(r'\\\1', s)


def apply_text_rewrites(s, kind):
    for pat, rep in rewrites.TEXT_RULES:
        s = re.sub(pat, rep, s)
    if kind == 'browser':
        for pat, rep in rewrites.BROWSER_TEXT_RULES:
            s = re.sub(pat, rep, s)
    return s


# ---------------------------------------------------------------------------
# 網址

NEUTRAL_VARS = {'--panel', '--bg', '--chip-bg', '--grid', '--ink', '--ink-soft', '--mono', '--sans'}


def colored_classes(style):
    """STYLE 裡用語義色（var(--c1) 等、非中性色碼）設定文字或底色的 class：這種表格靠顏色傳達意思"""
    out = set()
    for sel, body in re.findall(r'([^{}]+)\{([^{}]*)\}', re.sub(r'/\*.*?\*/', '', style, flags=re.S)):
        vals = re.findall(r'(?:^|[;\s])(?:color|background(?:-color)?)\s*:\s*([^;]+)', body)
        colorful = False
        for v in vals:
            for var in re.findall(r'var\((--[\w-]+)', v):
                colorful |= var not in NEUTRAL_VARS
            for hx in re.findall(r'#[0-9a-fA-F]{3,6}\b', v):
                h = cssscope._norm_hex(hx)
                colorful |= h not in cssscope.HEX_VARS and h not in cssscope.NEUTRALS and h not in ('#ffffff', '#000000')
        if not colorful:
            continue
        # 只算掛在表格元素（或沒指定元素）上的 class：b.n 之類別的元素同名 class 不算
        for comp in re.split(r'[\s>+~,]+', sel):
            tag = re.match(r'[a-zA-Z][\w-]*', comp)
            if tag and tag.group(0).lower() not in ('table', 'thead', 'tbody', 'tr', 'th', 'td'):
                continue
            out.update(re.findall(r'\.([\w-]+)', comp))
    return out


class Ctx:
    def __init__(self, topic, lesson, kind, lab_url, lesson_topic, style=''):
        self.topic = topic
        self.style = style  # 該課的 STYLE（判斷表格的 class 有沒有被上色）
        self.palette = cssscope.palette_from_css(style)  # 該課 :root 的色票（色碼 → 變數）
        self.colored_classes = colored_classes(style)
        self.lesson = lesson
        self.kind = kind
        self.lab_url = lab_url
        self.lesson_topic = lesson_topic  # {課程 id: 主題}
        self.ncode = 0  # 第幾個程式碼區塊（rewrites.CODE_LANG 用）
        self.eyebrow = None  # 上一個眉標的節號（加在下一個 h2 前面）


def _site_url():
    m = re.search(r'^url:\s*(\S+)', (ROOT / 'content' / 'site.yaml').read_text(encoding='utf-8'), re.M)
    return m.group(1).rstrip('/') if m else None


SITE_URL = _site_url()


def rewrite_url(url, ctx):
    u = url.strip()
    if u == '__NB__':
        return ctx.lab_url
    for old, new in rewrites.URL_RULES:
        u = re.sub(old, new, u)
    if SITE_URL and u.startswith(SITE_URL + '/'):
        u = u[len(SITE_URL):]   # 指向舊站本身的完整網址 → 站內路徑
    if u.startswith('/') and not u.startswith('//'):
        path, _, frag = u.partition('#')
        parts = [p for p in path.split('/') if p]
        tail = f'#{frag}' if frag else ''
        if not parts:
            return '../../../' + tail
        first = parts[0]
        if first in config.COURSES:
            return ('../' if first == ctx.topic else f'../../{first}/') + tail
        if first in ctx.lesson_topic:
            t = ctx.lesson_topic[first]
            base = f'../{first}/' if t == ctx.topic else f'../../{t}/{first}/'
            return base + tail
        warn(ctx.lesson, f'不認得的站內連結 {url}')
    return u


def fix_node_urls(root, ctx):
    for n in root.iter():
        if not isinstance(n, Node) or n.tag == '#root':
            continue
        for attr in ('href', 'src'):
            v = n.attrs.get(attr)
            if v is None:
                continue
            nv = rewrite_url(v, ctx)
            if nv != v:
                ht.set_attr(n, attr, nv)
        st = n.attrs.get('style')
        if st:
            nst = cssscope.fix_inline_style(st, ctx.palette)
            if nst != st:
                ht.set_attr(n, 'style', nst)
        for attr in ('fill', 'stroke'):
            v = n.attrs.get(attr)
            if v and v.lower() in ('#fff', '#ffffff', 'white'):
                ht.set_attr(n, attr, 'var(--panel)')
            elif v and re.fullmatch(r'#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}', v.strip()):
                nv = cssscope.map_color(v, ctx.palette)
                if nv:
                    ht.set_attr(n, attr, nv)


def is_code_node(n):
    return n.tag in ('pre', 'code', 'script', 'style', 'textarea') or n.has_class('codeblock') or n.has_class('kbd')


def rewrite_text_nodes(node, ctx):
    """文字節點：中文之間的斷行併起來、套用版面用語改寫；程式碼不動"""
    if is_code_node(node):
        return
    for c in node.children:
        if isinstance(c, Text):
            raw = join_cjk_breaks(c.raw)
            raw = apply_text_rewrites(raw, ctx.kind)
            # 舊頁面裡誤寫成 Markdown 的 **粗體**（原本會顯示成星號）
            raw = re.sub(r'\*\*([^*<>\n]{1,40})\*\*', r'<b>\1</b>', raw)
            c.raw = raw
        elif isinstance(c, Node):
            rewrite_text_nodes(c, ctx)


# ---------------------------------------------------------------------------
# 行內 → Markdown

INLINE_PASS = {'sub', 'sup', 'small', 'mark', 'u', 's', 'del', 'ins', 'abbr', 'q', 'kbd', 'var', 'samp', 'span', 'em', 'i', 'b', 'strong', 'a', 'code', 'br', 'wbr', 'img', 'svg'}
BLOCKISH = {'p', 'div', 'ul', 'ol', 'li', 'table', 'h1', 'h2', 'h3', 'h4', 'section', 'details', 'figure', 'pre', 'blockquote', 'button', 'input', 'select', 'textarea', 'canvas', 'form', 'label'}


def inline_ok(node):
    """節點內只有行內內容（可以轉成 Markdown 段落）"""
    for c in node.children:
        if isinstance(c, Node):
            if c.tag in BLOCKISH or c.attrs.get('id') or c.tag == 'svg':
                return False
            if not inline_ok(c):
                return False
    return True


def code_span(s):
    s = s.replace('\n', ' ')
    ticks = '`'
    while ticks in s:
        ticks += '`'
    pad = ' ' if s.startswith('`') or s.endswith('`') or (s.startswith(' ') and s.endswith(' ') and s.strip()) else ''
    return f'{ticks}{pad}{s}{pad}{ticks}'


def raw_inline(node, inner):
    return f'{node.start}{inner}</{node.tag}>' if not node.selfclose and node.tag not in ht.VOID else node.start


def emph(marker, tag, inner_md, inner_raw_node):
    """**粗體**：內容頭尾是標點時，CommonMark 的分界規則會失效（中文常見），改用 HTML 標籤"""
    t = inner_md
    if not t.strip():
        return t
    if not is_word(t[0]) or not is_word(t[-1]) or '\n' in t:
        return f'<{tag}>{t}</{tag}>'
    return f'{marker}{t}{marker}'


NL = '\x00'  # 原始 HTML 裡的換行：之後依前後字元決定要不要變成空白


def _neighbor(text, backward):
    """換行旁邊第一個「文字」字元：略過強調記號、反引號與 HTML 標籤"""
    t = re.sub(r'<[^<>]*>', '', text)
    seq = reversed(t) if backward else iter(t)
    return next((c for c in seq if c not in '*`' + NL), '')


def resolve_nl(s):
    """原始換行：兩側都是中文、或一側是中文標點時不留空白；其他（中英之間、英數之間）換成一個空白"""
    out = []
    for i, ch in enumerate(s):
        if ch != NL:
            out.append(ch)
            continue
        prev = _neighbor(''.join(out), backward=True)
        nxt = _neighbor(s[i + 1:], backward=False)
        if not prev or not nxt or prev == ' ' or nxt == ' ':
            continue
        if (is_cjk(prev) and is_cjk(nxt)) or is_cjk_punct(prev) or is_cjk_punct(nxt):
            continue
        out.append(' ')
    return ''.join(out)


def norm_text(raw):
    s = re.sub(r'[ \t]*\n\s*', NL, raw)
    return re.sub(r'[ \t\r\f\v]+', ' ', s)


def inline_md(node, ctx, in_table=False, mode='md'):
    out = []
    for c in node.children:
        if isinstance(c, Text):
            s = norm_text(c.raw)
            if mode == 'md':
                s = esc_md(s)
            else:
                s = html.unescape(s)
            out.append(s)
        elif isinstance(c, Comment):
            continue
        else:
            out.append(inline_node(c, ctx, in_table, mode))
    return ''.join(out)


def inline_node(n, ctx, in_table=False, mode='md'):
    tag = n.tag
    cls = n.cls()
    plain = not cls and not n.attrs.get('style')
    if tag == 'br':
        return '<br>' if mode == 'md' else '\n'
    if tag in ('b', 'strong') and (plain or mode == 'json'):
        inner = inline_md(n, ctx, in_table, mode)
        if mode == 'json':
            return f'**{inner}**' if inner.strip() else inner
        return emph('**', 'strong', inner, n)
    if tag in ('em', 'i') and (plain or mode == 'json'):
        inner = inline_md(n, ctx, in_table, mode)
        if mode == 'json':
            return f'*{inner}*' if inner.strip() else inner
        return emph('*', 'em', inner, n)
    if (tag == 'code' and not cls) or (tag == 'span' and 'kbd' in cls) or (mode == 'json' and tag in ('code', 'kbd')):
        if all(isinstance(c, Text) for c in n.children):
            txt = html.unescape(''.join(c.raw for c in n.children))
            txt = re.sub(r'\s+', ' ', txt)
            if in_table:
                txt = txt.replace('|', '\\|')
            if txt.strip():
                return code_span(txt)
        inner = inline_md(n, ctx, in_table, mode)
        return f'<code>{inner}</code>' if mode == 'md' else inner
    if tag == 'a' and n.attrs.get('href') and not n.attrs.get('id') and (not cls or mode == 'json'):
        href = n.attrs['href']
        text = inline_md(n, ctx, in_table, mode)
        if not text.strip() or re.search(r'[\s()<>]', href):
            return raw_inline(n, text) if mode == 'md' else text
        return f'[{text}]({href})'
    if mode == 'json':
        return inline_md(n, ctx, in_table, mode)
    # 其他行內元素：原樣保留標籤，內容照樣轉
    if tag in ('img', 'wbr', 'input') or n.selfclose:
        return n.start
    return raw_inline(n, inline_md(n, ctx, in_table, mode))


def finish_inline(s):
    return resolve_nl(s).strip()


def para_md(node, ctx):
    s = finish_inline(inline_md(node, ctx))
    s = re.sub(r'(<br>)\s*', r'\1', s)
    # 段落開頭不能被當成清單、標題、引用、HTML 區塊
    if re.match(r'^(\d+[.)]\s|[-+]\s|#{1,6}\s|>|=+\s*$)', s):
        s = '\\' + s
    if re.match(r'^<(div|p|table|section|details|figure|ul|ol|pre|h\d|svg)\b', s, re.I):
        s = '&#8203;' + s
    return s


# ---------------------------------------------------------------------------
# 區塊

LANG_HINTS = [
    ('json', lambda s: s.lstrip()[:1] in '{[' and _is_json(s)),
    ('bash', lambda s: re.match(r'^\s*(\$ |#!|uvx? |pip3? |npm |npx |curl |git |docker |ollama |vllm |export |cd |mkdir |brew |apt |sudo |claude |dvc |dagster |mlflow |pytest |python3? -m |python3? \S+\.py|marimo |wget |echo |ls |cat |kubectl |huggingface-cli |hf )', s) is not None),
    ('yaml', lambda s: re.match(r'^\s*[\w-]+:\s*(\n|\S)', s) is not None and not re.search(r'^\s*(def|import|from|class|return)\b|\w\(', s, re.M) and re.search(r'^\s*[\w-]+:', s, re.M)),
    ('python', lambda s: re.search(r'^\s*(import |from \S+ import|def |class |@\w|print\(|async def|await |with |for .+ in |if .+:|return\b|try:|except\b)|^\s*[\w.\[\]"\']+\s*=\s*\S|\w+\(.*\)', s, re.M) is not None),
]


def _is_json(s):
    try:
        json.loads(s)
        return True
    except Exception:
        return False


def guess_lang(code):
    for lang, test in LANG_HINTS:
        try:
            if test(code):
                return lang
        except Exception:
            pass
    return 'text'


def code_text(node):
    """.codeblock 的內容：去掉標記、解實體、保留換行"""
    parts = []

    def walk(n):
        for c in n.children:
            if isinstance(c, Text):
                parts.append(html.unescape(c.raw))
            elif isinstance(c, Node):
                if c.tag == 'br':
                    parts.append('\n')
                else:
                    walk(c)
    walk(node)
    s = ''.join(parts)
    s = s.strip('\n')
    # 去掉共同縮排
    lines = s.split('\n')
    return '\n'.join(l.rstrip() for l in lines)


def fence(code, lang):
    f = '```'
    while f in code:
        f += '`'
    return f'{f}{lang}\n{code}\n{f}'


def list_md(node, ctx, depth=0):
    ordered = node.tag == 'ol'
    start = int(node.attrs.get('start', '1') or 1) if ordered else 1
    lines = []
    k = start
    for li in node.elements():
        if li.tag != 'li':
            return None
        # 清單項目裡可以有一層巢狀清單
        inline_children = Node('li')
        nested = []
        for c in li.children:
            if isinstance(c, Node) and c.tag in ('ul', 'ol'):
                nested.append(c)
            else:
                inline_children.children.append(c)
        if not inline_ok(inline_children):
            return None
        text = para_md(inline_children, ctx)
        marker = f'{k}.' if ordered else '-'
        k += 1
        lines.append('  ' * depth + f'{marker} {text}')
        for sub in nested:
            s = list_md(sub, ctx, depth + 1)
            if s is None:
                return None
            lines.append(s)
    return '\n'.join(lines)


def table_md(node, ctx):
    rows = []
    for c in node.iter():
        if c is not node and c.tag == 'tr':
            rows.append(c)
    if not rows:
        return None
    # 表格、列、格帶 inline style，或帶著該課 STYLE 有上色的 class：轉成 Markdown 會丟掉顏色，原樣保留
    for c in node.iter():
        if c.tag in ('table', 'thead', 'tbody', 'tr', 'th', 'td'):
            if c.attrs.get('style'):
                return None
            for k in (c.attrs.get('class') or '').split():
                if k in ctx.colored_classes:
                    return None
    grid = []
    for r in rows:
        cells = [c for c in r.elements() if c.tag in ('td', 'th')]
        for c in cells:
            if c.attrs.get('colspan') or c.attrs.get('rowspan') or not inline_ok(c):
                return None
        grid.append(cells)
    head = grid[0]
    if not head or any(c.tag != 'th' for c in head) and not all(c.tag == 'th' for c in head):
        return None
    if any(c.tag != 'th' for c in head):
        return None
    ncol = len(head)
    if any(len(r) != ncol for r in grid):
        return None

    def cell(c):
        s = finish_inline(inline_md(c, ctx, in_table=True))
        s = re.sub(r'\s*<br>\s*', '<br>', s)
        return s or ' '
    out = ['| ' + ' | '.join(cell(c) for c in head) + ' |', '|' + '---|' * ncol]
    for r in grid[1:]:
        out.append('| ' + ' | '.join(cell(c) for c in r) + ' |')
    return '\n'.join(out)


def cheat_md(node, ctx):
    """速查表（兩欄：名詞＋說明，沒有表頭）→ 清單"""
    items = []
    for r in node.iter():
        if r.tag != 'tr':
            continue
        cells = [c for c in r.elements() if c.tag in ('td', 'th')]
        if len(cells) != 2 or not all(inline_ok(c) for c in cells):
            return None
        desc = finish_inline(inline_md(cells[1], ctx))
        term_txt = norm_ws(cells[0].text())
        items.append(f'- {emph("**", "strong", esc_md(term_txt), None)}：{desc}')
    return '\n'.join(items) if items else None


def quiz_md(node, ctx):
    qs = []
    for q in node.iter():
        if not (q.tag == 'div' and q.has_class('quiz-q')):
            continue
        ans = q.attrs.get('data-answer')
        h3 = next((c for c in q.iter() if c.tag == 'h3'), None)
        opts = [c for c in q.iter() if c.tag == 'button' and c.has_class('quiz-opt')]
        fb = next((c for c in q.iter() if c.tag == 'div' and c.has_class('quiz-fb')), None)
        if not (ans and h3 and opts):
            raise ValueError('測驗結構不符')
        keys = [o.attrs.get('data-k') for o in opts]
        options = []
        for o in opts:
            t = finish_inline(inline_md(o, ctx, mode='json'))
            t = re.sub(r'^[A-H][.．、]\s*', '', t)
            options.append(t)
        explain = ''
        if fb:
            ps = [c for c in fb.elements() if c.tag == 'p'] or [fb]
            explain = '\n'.join(finish_inline(inline_md(p, ctx, mode='json')) for p in ps)
        codes = [code_text(c) for c in q.iter() if c.tag == 'div' and c.has_class('codeblock')]
        others = [c for c in q.elements() if not (c.has_class('quiz-tag') or c.tag == 'h3' or c.has_class('quiz-opts') or c.has_class('quiz-fb') or c.has_class('codeblock'))]
        if others:
            raise ValueError(f'題目裡有沒處理的元素：{others}')
        item = {'type': 'single', 'q': finish_inline(inline_md(h3, ctx, mode='json')), 'options': options, 'answer': keys.index(ans)}
        if codes:
            item['code'] = '\n\n'.join(codes)
        if explain:
            item['explain'] = explain
        qs.append(item)
    if not qs:
        raise ValueError('沒有題目')
    data = json.dumps({'questions': qs}, ensure_ascii=False, indent=1)
    return f'<ac-quiz id="quiz" title="情境測驗">\n<script type="application/json">\n{data}\n</script>\n</ac-quiz>'


def callout(kind, body, title=None):
    t = f' title="{title}"' if title else ''
    return f'<ac-callout type="{kind}"{t}>\n\n{body}\n\n</ac-callout>'


def island(nodes):
    """原樣保留的舊 HTML（互動示範、自訂版面）"""
    raw = ''.join(ht.serialize(n) for n in nodes).strip('\n')
    # 去掉共同縮排，避免縮排看起來像程式碼（ac-legacy 是原樣輸出，這只是為了好讀）
    lines = raw.split('\n')
    ind = min((len(l) - len(l.lstrip(' ')) for l in lines[1:] if l.strip()), default=0)
    if ind:
        lines = [lines[0]] + [l[ind:] if l[:ind].strip() == '' else l for l in lines[1:]]
    raw = '\n'.join(lines)
    return f'<ac-legacy>\n{raw}\n</ac-legacy>'


# ---------------------------------------------------------------------------

def convert_block(n, ctx, pending, out):
    """把一個區塊節點轉成 Markdown；不能轉的累積到 pending（之後合併成一個 ac-legacy）"""
    def flush():
        if pending:
            out.append(island(pending))
            pending.clear()

    tag, cls = n.tag, n.cls()
    has_id = bool(n.attrs.get('id'))
    if tag == 'span' and 'eyebrow' in cls:
        # 眉標（「03 · 加總等式」）本身不搬，但節號留給下一個 h2：正文常用「第 3 節」指它
        m = re.match(r'\s*(\d{1,2})\s*·', n.text())
        ctx.eyebrow = m.group(1) if m else None
        return
    if tag == 'h1':
        return
    if tag in ('h2', 'h3', 'h4') and not has_id and inline_ok(n):
        flush()
        level = {'h2': '##', 'h3': '###', 'h4': '####'}[tag]
        txt = finish_inline(inline_md(n, ctx))
        txt = re.sub(r'\s*<br>\s*', '', txt)
        if tag == 'h2' and ctx.eyebrow:
            txt = f'{ctx.eyebrow} · {txt}'
        if tag == 'h2':
            ctx.eyebrow = None
        out.append(f'{level} {txt}')
        return
    if tag == 'p' and not has_id and not (set(cls) - {'note'}) and inline_ok(n):
        flush()
        text = para_md(n, ctx)
        if not text:
            return
        if 'note' in cls:
            out.append(callout('note', text))
        else:
            out.append(text)
        return
    if tag == 'div' and 'tldr' in cls and not has_id and inline_ok(n):
        flush()
        body = finish_inline(inline_md(n, ctx))
        body = re.sub(r'^(\*\*一句話重點\*\*|<strong>一句話重點</strong>)\s*[：:]\s*', '', body)
        out.append(callout('key', body, '一句話重點'))
        return
    if tag == 'div' and 'codeblock' in cls and not has_id:
        flush()
        code = code_text(n)
        ctx.ncode += 1
        lang = rewrites.CODE_LANG.get(ctx.lesson, {}).get(ctx.ncode) or guess_lang(code)
        out.append(fence(code, lang))
        return
    if tag in ('ul', 'ol') and not has_id and not cls:
        s = list_md(n, ctx)
        if s is not None:
            flush()
            out.append(s)
            return
    if tag == 'table' and not has_id:
        s = cheat_md(n, ctx) if 'cheat' in cls else table_md(n, ctx)
        if s is not None:
            flush()
            out.append(s)
            return
    if tag == 'div' and 'data-quiz' in n.attrs:
        flush()
        try:
            out.append(quiz_md(n, ctx))
        except ValueError as e:
            warn(ctx.lesson, f'測驗沒有轉成 ac-quiz：{e}')
            pending.append(n)
        return
    if tag == 'div' and ('data-score' in n.attrs or 'quiz-score' in cls):
        return
    if tag in ('a', 'button') and 'golab' in cls:
        flush()
        label = norm_ws(n.text())
        label = html.escape(label, quote=False)
        out.append(f'<a class="golab" href="{html.escape(ctx.lab_url)}" target="_blank" rel="noopener">{label}</a>')
        return
    pending.append(n)


def endnav_md(n, ctx, next_id):
    items = []
    for a in n.elements():
        if a.tag != 'a':
            continue
        href = a.attrs.get('href', '')
        tagspan = next((c for c in a.elements() if c.has_class('tag')), None)
        b = next((c for c in a.elements() if c.tag == 'b'), None)
        label = norm_ws(tagspan.text()) if tagspan else ''
        title = norm_ws(b.text()) if b else norm_ws(a.text())
        title = re.sub(r'\s*[→›]\s*$', '', re.sub(r'^[‹↺]\s*', '', title))
        if label == '主題':
            continue
        if label == '下一課' and href.strip('/').split('/')[-1] == next_id:
            continue
        url = rewrite_url(href, ctx)
        items.append(f'- {esc_md(label)}：[{esc_md(title)}]({url})')
    if not items:
        return None
    return '## 接下來\n\n' + '\n'.join(items)


def convert_wrap(wrap, ctx, next_id):
    root = ht.parse(wrap)
    fix_node_urls(root, ctx)
    rewrite_text_nodes(root, ctx)
    out = []
    for n in root.children:
        if not isinstance(n, Node):
            if isinstance(n, Text) and n.raw.strip():
                warn(ctx.lesson, f'頂層文字：{n.raw.strip()[:40]}')
            continue
        if n.tag == 'div' and n.has_class('endnav'):
            s = endnav_md(n, ctx, next_id)
            if s:
                out.append(s)
            continue
        if n.tag != 'section':
            out.append(island([n]))
            continue
        pending = []
        for c in n.children:
            if isinstance(c, Text):
                if c.raw.strip():
                    pending.append(c)
                continue
            if isinstance(c, Comment):
                continue
            convert_block(c, ctx, pending, out)
        if pending:
            out.append(island(pending))
    return '\n\n'.join(out)


# ---------------------------------------------------------------------------

def yaml_str(s):
    return json.dumps(s, ensure_ascii=False)


def migrate_lesson(src, topic, lid, card_summary, next_id, lesson_topic):
    d = src / topic / lid
    pc = load_page_content(d / 'page_content.py')
    if (d / 'lesson.py').exists():
        kind, labfile = 'browser', 'lesson.py'
    elif (d / f'{lid}_ext.py').exists():
        kind, labfile = 'external', f'{lid}_ext.py'
    else:
        raise SystemExit(f'{lid}: 找不到 notebook')
    lab_path = f'content/{topic}/{lid}/{labfile}'
    lab_url = f'https://molab.marimo.io/github/skmygo/agentclass/blob/{TAG}/{lab_path}'
    ctx = Ctx(topic, lid, kind, lab_url, lesson_topic, getattr(pc, 'STYLE', '') or '')

    wrap = pc.WRAP
    for old, new in rewrites.PRE.get(lid, []):
        if old not in wrap:
            raise SystemExit(f'{lid}: rewrites.PRE 找不到要改的片段：{old[:60]!r}')
        wrap = wrap.replace(old, new)
    for old, new in rewrites.GLOBAL_PRE:
        wrap = re.sub(old, new, wrap)
    body = convert_wrap(wrap, ctx, next_id)

    style = getattr(pc, 'STYLE', '') or ''
    for old, new in rewrites.STYLE.get(lid, []):
        if old not in style:
            raise SystemExit(f'{lid}: rewrites.STYLE 找不到要改的片段：{old[:60]!r}')
        style = style.replace(old, new)
    css = cssscope.scope_css(style)
    if rewrites.EXTRA_CSS.get(lid):
        css += '\n/* 搬遷審稿補上的樣式（tools/migrate-legacy/rewrites_*.py 的 EXTRA_CSS） */\n' + rewrites.EXTRA_CSS[lid].strip()
    script = getattr(pc, 'SCRIPT', '') or ''
    for old, new in rewrites.GLOBAL_PRE:
        script = re.sub(old, new, script)
    for old, new in rewrites.SCRIPT.get(lid, []):
        if old not in script:
            raise SystemExit(f'{lid}: rewrites.SCRIPT 找不到要改的片段：{old[:60]!r}')
        script = script.replace(old, new)
    script = apply_text_rewrites(script, kind) if lid in rewrites.SCRIPT_TEXT else script

    fm = ['---', f'title: {yaml_str(pc.TITLE)}', f'summary: {yaml_str(card_summary or pc.DESCRIPTION)}']
    video = getattr(pc, 'VIDEO', None)
    if video:
        fm.append(f'video: {video}')
    fm.append('legacy_lab:')
    fm.append(f'  path: {lab_path}')
    fm.append(f'  kind: {kind}')
    note = config.LAB_NOTES.get(lid)
    if note:
        fm.append(f'  note: {yaml_str(note)}')
    assets = []
    if css.strip():
        assets.append('legacy.css')
    if script.strip():
        assets.append('legacy.js')
    if assets:
        fm.append(f'legacy_assets: [{", ".join(assets)}]')
    fm.append('---')
    header = f'<!-- 由 tools/migrate-legacy 從舊課 {topic}/{lid}（tag {TAG}）轉換而來。 -->'
    md = '\n'.join(fm) + '\n\n' + header + '\n\n' + body.strip() + '\n'
    # 移除會洩漏的字樣：最後一道防線
    for pat in config.forbidden_patterns(ROOT):
        if pat.search(md) or pat.search(script) or pat.search(css):
            raise SystemExit(f'{lid}: 輸出仍含禁用字樣（{pat.pattern[:30]}…）')
    css_out = f'/* 由 tools/migrate-legacy 從舊課 {lid} 的 STYLE 轉換：選擇器限縮在 .ac-legacy（單元內文）。 */\n{css}\n' if css.strip() else ''
    js_out = f'/* 由 tools/migrate-legacy 從舊課 {lid} 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */\n{script.strip()}\n' if script.strip() else ''
    meta = {'id': lid, 'topic': topic, 'kind': kind, 'labfile': labfile, 'video': bool(video), 'title': pc.TITLE,
            'quiz': '<ac-quiz' in md, 'tldr': md.count('title="一句話重點"'), 'notes': md.count('<ac-callout type="note"'),
            'code': len(re.findall(r'^```', md, re.M)) // 2, 'islands': md.count('<ac-legacy>'),
            'cheat': bool(re.search(r'<table[^>]*class="[^"]*\bcheat\b', pc.WRAP)), 'note': bool(note)}
    return md, css_out, js_out, meta


def write_if_changed(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_text(encoding='utf-8') == text:
        return False
    path.write_text(text, encoding='utf-8')
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', help='舊 content/ 目錄（預設從 tag 解出）')
    ap.add_argument('--only', help='只轉這幾課（舊課程 id，逗號分隔）')
    ap.add_argument('--course', help='只轉這個主題的課')
    ap.add_argument('--stdout', action='store_true')
    ap.add_argument('--report', help='把每課的轉換摘要寫成 JSON')
    args = ap.parse_args()

    tmp = None
    if args.src:
        src = Path(args.src)
    else:
        tmp = tempfile.TemporaryDirectory()
        src = extract_tag(tmp.name)

    plan = {}
    lesson_topic = {}
    for topic in config.COURSES:
        groups = parse_topic_index(src / topic / 'index.html')
        plan[topic] = groups
        for g in groups:
            for lid, _ in g:
                lesson_topic[lid] = topic

    out_root = ROOT / 'content' / 'courses'
    metas = []
    changed = 0
    for topic, groups in plan.items():
        order = [lid for g in groups for lid, _ in g]
        cdir = out_root / topic
        for g in groups:
            for lid, summ in g:
                if args.only and lid not in args.only.split(','):
                    continue
                if args.course and topic != args.course:
                    continue
                i = order.index(lid)
                next_id = order[i + 1] if i + 1 < len(order) else None
                md, css, js, meta = migrate_lesson(src, topic, lid, summ, next_id, lesson_topic)
                metas.append(meta)
                if args.stdout:
                    print(md)
                    continue
                udir = cdir / 'units' / lid
                changed += write_if_changed(udir / 'unit.md', md)
                for name, text in (('legacy.css', css), ('legacy.js', js)):
                    p = udir / name
                    if text:
                        changed += write_if_changed(p, text)
                    elif p.exists():
                        p.unlink()
        if args.only or args.course or args.stdout:
            continue
        changed += write_if_changed(cdir / 'course.yaml', config.course_yaml(topic, groups))
        changed += write_if_changed(cdir / 'NOTES.md', config.course_notes(topic))
    if not args.only and not args.course and not args.stdout:
        changed += write_if_changed(ROOT / 'content' / 'redirects.yaml', config.redirects_yaml(plan))
    if args.report:
        Path(args.report).write_text(json.dumps(metas, ensure_ascii=False, indent=1), encoding='utf-8')
    for w in WARN:
        print('警告', w, file=sys.stderr)
    if not args.stdout:
        print(f'完成：{len(metas)} 課，{changed} 個檔案有變動', file=sys.stderr)


if __name__ == '__main__':
    main()
