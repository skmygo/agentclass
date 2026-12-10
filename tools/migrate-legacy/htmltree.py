"""極簡 HTML 樹：給舊課 WRAP（手寫、結構規整的 HTML 片段）用。

只依賴標準函式庫。保留原始開始標籤文字（get_starttag_text）與實體參照（convert_charrefs=False），
原樣輸出的區塊才不會被改寫（SVG 屬性大小寫、實體、屬性順序都維持原狀）。
"""
from html.parser import HTMLParser
import html as _html
import re

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
# SVG 裡自我關閉的元素（<path ... />）
RAWTEXT = {'script', 'style'}


class Node:
    __slots__ = ('tag', 'attrs', 'children', 'parent', 'start', 'selfclose')

    def __init__(self, tag, attrs=None, parent=None, start='', selfclose=False):
        self.tag = tag
        self.attrs = dict(attrs or {})
        self.children = []
        self.parent = parent
        self.start = start          # 原始開始標籤文字
        self.selfclose = selfclose

    def cls(self):
        return (self.attrs.get('class') or '').split()

    def has_class(self, c):
        return c in self.cls()

    def elements(self):
        return [c for c in self.children if isinstance(c, Node)]

    def iter(self):
        yield self
        for c in self.children:
            if isinstance(c, Node):
                yield from c.iter()

    def text(self):
        """純文字（實體解碼、空白不處理）"""
        out = []
        for c in self.children:
            if isinstance(c, Node):
                out.append(c.text())
            elif isinstance(c, Text):
                out.append(_html.unescape(c.raw))
        return ''.join(out)

    def __repr__(self):
        return f'<{self.tag} {self.attrs}>'


class Text:
    __slots__ = ('raw',)

    def __init__(self, raw):
        self.raw = raw  # 原始 HTML 文字（含實體參照）


class Comment:
    __slots__ = ('raw',)

    def __init__(self, raw):
        self.raw = raw


class _Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.root = Node('#root')
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur, self.get_starttag_text())
        self.cur.children.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        n = Node(tag, attrs, self.cur, self.get_starttag_text(), selfclose=True)
        self.cur.children.append(n)

    def handle_endtag(self, tag):
        c = self.cur
        while c is not self.root and c.tag != tag:
            c = c.parent
        if c is not self.root:
            self.cur = c.parent

    def _text(self, raw):
        ch = self.cur.children
        if ch and isinstance(ch[-1], Text):
            ch[-1].raw += raw
        else:
            ch.append(Text(raw))

    def handle_data(self, d):
        self._text(d)

    def handle_entityref(self, name):
        self._text(f'&{name};')

    def handle_charref(self, name):
        self._text(f'&#{name};')

    def handle_comment(self, d):
        self.cur.children.append(Comment(d))


def parse(src):
    b = _Builder()
    b.feed(src)
    b.close()
    return b.root


def serialize(node):
    """把節點輸出回 HTML（開始標籤用原始文字）"""
    if isinstance(node, Text):
        return node.raw
    if isinstance(node, Comment):
        return f'<!--{node.raw}-->'
    if node.tag == '#root':
        return ''.join(serialize(c) for c in node.children)
    inner = ''.join(serialize(c) for c in node.children)
    if node.selfclose or node.tag in VOID:
        return node.start
    return f'{node.start}{inner}</{node.tag}>'


def set_attr(node, name, value):
    """改寫開始標籤裡的某個屬性（保留其他部分原樣）"""
    node.attrs[name] = value
    esc = value.replace('&', '&amp;').replace('"', '&quot;')
    pat = re.compile(r'(\s' + re.escape(name) + r'\s*=\s*)("[^"]*"|\'[^\']*\'|[^\s>]+)', re.I)
    if pat.search(node.start):
        node.start = pat.sub(lambda m: f'{m.group(1)}"{esc}"', node.start, count=1)
    else:
        node.start = re.sub(r'\s*(/?>)$', lambda m: f' {name}="{esc}"{m.group(1)}', node.start, count=1)


def del_attr(node, name):
    node.attrs.pop(name, None)
    node.start = re.sub(r'\s' + re.escape(name) + r'(\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+))?', '', node.start, count=1, flags=re.I)
