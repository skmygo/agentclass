"""把舊課的 <style>（STYLE 常數）限縮到單元內文，並把寫死的淺色改成相容層變數。

- 每條選擇器前面加上 scope（預設 `.ac-legacy`，產生器在舊課單元的內文容器加這個 class）。
  `:root`／`html`／`body` 換成 scope 本身。
- @media／@supports／@container 遞迴處理；@keyframes／@font-face 原樣保留。
- 顏色：`background: #fff` 之類的白底換成 `var(--panel)`；在「深墨色底」或「語義色底」（var(--c1) 等）的規則裡，
  `color: #fff` 換成 `var(--panel)`（深色模式下這些底色變亮，白字會看不見）。
- 色票：舊 `:root` 宣告的語義色（--c1…--cut 等）保留，另外產生深色模式用的提亮版本；
  規則裡寫死的同一個色碼換成對應的變數，舊色票的淺色底（#E8F0F7 等）換成「語義色＋面板色」的混色。
"""
import colorsys
import re

WHITE = r'(?:#fff\b|#ffffff\b|white\b)'

# 舊共用色票（lesson.css）→ 相容層變數
HEX_VARS = {
    '#1c2b33': 'var(--ink)',
    '#52646e': 'var(--ink-soft)',
    '#fafbf8': 'var(--bg)',
    '#e4e9e2': 'var(--grid)',
    '#f0f4ee': 'var(--chip-bg)',
    '#fffdf9': 'var(--panel)',
}


# 舊色票的標準值與深色模式的提亮版本（與 site/components/legacy/style.css 的相容層一致）
STD_PALETTE = {'--c1': '#4c72b0', '--c2': '#dd8452', '--c3': '#55a868', '--c4': '#8172b2', '--c5': '#937860', '--cut': '#c44e52'}
STD_DARK = {'#4c72b0': '#7EA2DB', '#dd8452': '#E9A177', '#55a868': '#74C287', '#8172b2': '#A99BDB', '#8172b3': '#A99BDB',
            '#937860': '#BFA287', '#c44e52': '#E57C80'}
# 舊色票的淺色底與深色字 → (基準色, 比例)：換成 color-mix(基準色變數 比例, 面板色或墨色)
TINTS = {'#e8f0f7': ('#4c72b0', 12), '#fbeaea': ('#c44e52', 12), '#e4f2e7': ('#55a868', 14), '#fff4e0': ('#dd8452', 14),
         '#fbf5f5': ('#c44e52', 6)}
INKS = {'#2e7042': ('#55a868', 60), '#1e5c30': ('#55a868', 60), '#9a5b00': ('#dd8452', 60)}
NEUTRALS = {'#eef0f2': 'var(--chip-bg)', '#eef1f4': 'var(--chip-bg)', '#7a8791': 'var(--ink-soft)'}


def _norm_hex(h):
    h = h.lower()
    return '#' + ''.join(c * 2 for c in h[1:]) if len(h) == 4 else h


def palette_from_css(css):
    """舊 :root 宣告的色票：{變數名: 色碼（小寫 6 碼）}"""
    pal = {}
    for b in re.finditer(r'(?:^|[}\s,]):root\s*\{([^}]*)\}', css):
        for k, v in re.findall(r'(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b)', b.group(1)):
            pal.setdefault(k, _norm_hex(v))
    return pal


def _var_for(hexv, palette):
    """色碼 → 這一課代表它的變數（課程自己的 :root 優先，否則用標準色票）"""
    for k, v in (palette or {}).items():
        if v == hexv:
            return f'var({k})'
    for k, v in STD_PALETTE.items():
        # 課程把同名變數改成別的顏色時（例如 --c2 改成青綠），不能退回標準名稱
        if v == hexv and k not in (palette or {}):
            return f'var({k})'
    return None


def map_color(value, palette=None):
    """單一色碼 → 相容層變數或混色；認不得就回傳 None"""
    h = _norm_hex(value.strip())
    if h in HEX_VARS:
        return HEX_VARS[h]
    if h in NEUTRALS:
        return NEUTRALS[h]
    if h in TINTS:
        base, pct = TINTS[h]
        return f'color-mix(in srgb, {_var_for(base, palette) or base} {pct}%, var(--panel))'
    if h in INKS:
        base, pct = INKS[h]
        return f'color-mix(in srgb, {_var_for(base, palette) or base} {pct}%, var(--ink))'
    return _var_for(h, palette)


def dark_variant(hexv):
    """深色模式用的版本：標準色票用相容層的值；其他中間調提亮，淺色底改成同色相的深色底"""
    h = _norm_hex(hexv)
    if h in STD_DARK:
        return STD_DARK[h]
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
    hh, ll, ss = colorsys.rgb_to_hls(r, g, b)
    if ll >= 0.8:
        ll, ss = 0.16 + (1 - ll) * 0.6, ss * 0.5
    else:
        ll = ll + (1 - ll) * 0.36
    r, g, b = colorsys.hls_to_rgb(hh, min(ll, 0.9), ss)
    return '#%02X%02X%02X' % (round(r * 255), round(g * 255), round(b * 255))


def dark_palette_css(palette, scope='.ac-legacy'):
    """舊 :root 色票的深色版本（data-theme="dark"，以及沒有 JS 時的系統深色偏好）"""
    if not palette:
        return ''
    decl = ' '.join(f'{k}: {dark_variant(v)};' for k, v in palette.items())
    return (f':root[data-theme="dark"] {scope} {{ {decl} }}\n'
            f'@media (prefers-color-scheme: dark) {{ :root:not([data-theme]) {scope} {{ {decl} }} }}')


_SKIP_BG_VARS = {'--panel', '--bg', '--chip-bg', '--grid'}


def fix_decls(block, palette=None, is_root=False):
    """宣告區塊（不含大括號）的顏色修正"""
    m = re.search(r'background(?:-color)?\s*:\s*var\((--[\w-]+)', block)
    colored_hex = re.search(r'background(?:-color)?\s*:\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b', block)
    dark_bg = (m and m.group(1) not in _SKIP_BG_VARS) or (
        colored_hex and _var_for(_norm_hex(colored_hex.group(1)), palette) is not None)
    # 白底 → 面板色
    block = re.sub(r'(background(?:-color)?\s*:\s*)' + WHITE, r'\1var(--panel)', block, flags=re.I)
    block = re.sub(r'(fill\s*:\s*)' + WHITE, r'\1var(--panel)', block, flags=re.I)
    block = re.sub(r'(--[\w-]*bg\s*:\s*)' + WHITE, r'\1var(--panel)', block, flags=re.I)
    block = re.sub(r'(border(?:-color)?\s*:[^;]*?)' + WHITE, r'\1var(--panel)', block, flags=re.I)
    if dark_bg:
        block = re.sub(r'((?<![-\w])color\s*:\s*)' + WHITE, r'\1var(--panel)', block, flags=re.I)
    for hx, var in HEX_VARS.items():
        block = re.sub(re.escape(hx) + r'\b', var, block, flags=re.I)
    if is_root:
        return block  # :root 的色票宣告本身不換（另外產生深色版本）

    def sub(mm):
        return map_color(mm.group(0), palette) or mm.group(0)
    return re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])', sub, block)


def _split_selectors(prelude):
    out, depth, cur = [], 0, ''
    for ch in prelude:
        if ch in '([':
            depth += 1
        elif ch in ')]':
            depth -= 1
        if ch == ',' and depth == 0:
            out.append(cur)
            cur = ''
        else:
            cur += ch
    out.append(cur)
    return [s.strip() for s in out if s.strip()]


def scope_selector(sel, scope):
    s = sel.strip()
    m = re.match(r'^(?::root|html|body)(?![\w-])', s)
    if m:
        rest = s[m.end():]
        # html body x / :root x
        rest = re.sub(r'^\s*body(?![\w-])', '', rest)
        return scope + rest
    return f'{scope} {s}'


def _match_brace(css, i):
    """css[i] == '{'，回傳對應 '}' 的位置"""
    depth = 0
    j = i
    n = len(css)
    while j < n:
        ch = css[j]
        if ch in '"\'':
            q = ch
            j += 1
            while j < n and css[j] != q:
                j += 2 if css[j] == '\\' else 1
        elif css.startswith('/*', j):
            e = css.find('*/', j + 2)
            j = n if e < 0 else e + 1
        elif ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                return j
        j += 1
    raise ValueError('CSS 大括號不成對')


def scope_css(css, scope='.ac-legacy', palette=None, _top=True):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    if palette is None:
        palette = palette_from_css(css)
    out = []
    i, n = 0, len(css)
    while i < n:
        while i < n and css[i].isspace():
            i += 1
        if i >= n:
            break
        j = css.find('{', i)
        semi = css.find(';', i)
        if css[i] == '@' and (j < 0 or (0 <= semi < j)):
            out.append(css[i:semi + 1].strip())  # @import／@charset 之類
            i = semi + 1
            continue
        if j < 0:
            break
        prelude = css[i:j].strip()
        end = _match_brace(css, j)
        body = css[j + 1:end]
        if prelude.startswith('@'):
            name = re.match(r'@([\w-]+)', prelude).group(1).lower()
            if name in ('media', 'supports', 'container', 'layer'):
                out.append(f'{prelude} {{\n{scope_css(body, scope, palette, _top=False)}\n}}')
            else:
                out.append(f'{prelude} {{{body}}}')
        else:
            raw_sels = _split_selectors(prelude)
            is_root = all(re.match(r'^(?::root|html|body)\s*$', x) for x in raw_sels)
            sels = ', '.join(scope_selector(x, scope) for x in raw_sels)
            out.append(f'{sels} {{{fix_decls(body, palette, is_root)}}}')
        i = end + 1
    if _top and palette:
        out.append(dark_palette_css(palette, scope))
    return '\n'.join(out)


def fix_inline_style(style, palette=None):
    return fix_decls(style, palette)
