"""主題 genai-intro（生成式 AI 導論，13 課）的逐課改寫規則：搬遷審稿時補上。

格式見 rewrites.py：PRE／SCRIPT／STYLE 是字面替換（找不到會報錯），EXTRA_CSS 附加在 legacy.css 最後。

這個主題的共通修正：
- 版面用語：通用規則沒涵蓋到的「右邊」「在你的瀏覽器裡」改成實驗場／notebook 的說法。
- 深色模式：舊色票寫死的淺色底（#E8F0F7、#FBEAEA、#E4F2E7…）改用 color-mix 從相容層的語義色調出來，
  淺色模式下的色調與原本相近、深色模式下變成深底；配對的深色字（#2E7042…）改成語義色與 --ink 的混色。
  彩色按鈕／標籤上的白字（color: #fff）改成 var(--panel)：淺色模式仍是白字，深色模式的語義色變亮後改用深字。
- 互動腳本裡寫死的舊色票（#4C72B0、#DD8452、#55A868、#8172B2、#C44E52、#1C2B33）一律用來當 CSS 值，
  改成相容層變數，深色模式才會換成提高亮度的版本。
"""

# 舊色票淺色底 → 由語義色調出的色調（淺色模式下接近原色，深色模式下是深底）
TINT_C1 = 'color-mix(in srgb, var(--c1) 12%, var(--panel))'   # 原 #E8F0F7
TINT_C2 = 'color-mix(in srgb, var(--c2) 14%, var(--panel))'   # 原 #FFF4E0
TINT_C3 = 'color-mix(in srgb, var(--c3) 15%, var(--panel))'   # 原 #E4F2E7
TINT_CUT = 'color-mix(in srgb, var(--cut) 12%, var(--panel))'  # 原 #FBEAEA
INK_C2 = 'color-mix(in srgb, var(--c2) 60%, var(--ink))'       # 原 #9A5B00（淺底上的深橘字）
INK_C3 = 'color-mix(in srgb, var(--c3) 60%, var(--ink))'       # 原 #2E7042／#1E5C30（淺底上的深綠字）


def _palette(*names):
    """腳本裡以字串常值出現的舊色票 → 相容層變數（只用在當 CSS 值的地方）"""
    table = {'#4C72B0': 'var(--c1)', '#DD8452': 'var(--c2)', '#55A868': 'var(--c3)',
             '#8172B2': 'var(--c4)', '#C44E52': 'var(--cut)', '#1C2B33': 'var(--ink)'}
    return [(f'"{h}"', f'"{table[h]}"') for h in names]


PRE = {
    'genai-training': [
        ('同事跑了右邊實驗場的參數帳', '同事跑了實驗場的參數帳'),
    ],
    'genai-devstyle': [
        ('這一課右邊只有兩個實驗', '這一課實驗場只有兩個實驗'),
    ],
    'genai-rag-advanced': [
        # 程式碼裡的下載網址（URL_RULES 只改連結）：舊 repo 的 main 已改成新架構，釘在 tag
        ('https://raw.githubusercontent.com/skmygo/agentclass/main/content/genai-intro/_spikes/',
         'https://raw.githubusercontent.com/skmygo/agentclass/legacy-2026-12-10/content/genai-intro/_spikes/'),
    ],
    'genai-vibecoding': [
        # 通用規則只會刪掉「首次載入」那句，剩下的說明沒交代實驗場在哪裡開：
        # 換成其他課的標準開場句，再交給 rewrites.BROWSER_TEXT_RULES 改成統一的 molab 說法
        ('實驗場首次載入約需 30–60 秒，正好夠你讀完第 1 節。裡面有',
         '實驗場是真的 Python（在你的瀏覽器裡跑，不用安裝任何東西）。裡面有'),
        ('在你的瀏覽器裡重跑一遍', '在 notebook 裡重跑一遍'),
    ],
}

SCRIPT = {
    'genai-training': _palette('#4C72B0', '#DD8452', '#8172B2'),
    'genai-inference': [
        ('const color = fits ? (tight ? "#DD8452" : "#55A868") : "#C44E52";',
         'const color = fits ? (tight ? "var(--c2)" : "var(--c3)") : "var(--cut)";'),
    ],
    'genai-agents': _palette('#4C72B0', '#DD8452', '#55A868'),
    'genai-devstyle': [
        ('右邊 2️⃣ 算給你看', '實驗場 2️⃣ 算給你看'),
    ] + _palette('#4C72B0', '#DD8452', '#55A868', '#8172B2'),
    'genai-finetune': [
        # loss 圖的格線：舊色是淺灰綠，深色模式下太亮
        ('stroke="#E4E9E2"', 'style="stroke:var(--grid)"'),
    ],
    'genai-agent-sdk': _palette('#DD8452', '#55A868', '#8172B2', '#C44E52', '#1C2B33'),
    'genai-mcp-fastmcp': _palette('#8172B2', '#DD8452', '#4C72B0'),
    'genai-skills': _palette('#55A868', '#C44E52') + [
        ('<span style="color:#55A868">', '<span style="color:var(--c3)">'),
    ],
    'genai-vibecoding': _palette('#55A868', '#4C72B0', '#8172B2', '#C44E52') + [
        ('style="--tc:#C44E52"', 'style="--tc:var(--cut)"'),
    ],
}

STYLE = {
    'genai-tokens': [
        ('background: #E8F0F7; border: 1.5px solid var(--c1);', f'background: {TINT_C1}; border: 1.5px solid var(--c1);'),
        ('#tok-demo .chip.byte { background: #FBEAEA;', f'#tok-demo .chip.byte {{ background: {TINT_CUT};'),
    ],
    'genai-inference': [
        ('#fit-demo .gauge { height: 14px; background: #EEF1F4;', '#fit-demo .gauge { height: 14px; background: var(--grid);'),
    ],
    'genai-reasoning': [
        ('#cot-demo .go.on-a { border-color: var(--cut); background: #FBEAEA;', f'#cot-demo .go.on-a {{ border-color: var(--cut); background: {TINT_CUT};'),
        ('#cot-demo .go.on-b { border-color: var(--c1); background: #E8F0F7;', f'#cot-demo .go.on-b {{ border-color: var(--c1); background: {TINT_C1};'),
    ],
    'genai-agents': [
        ('#agent-demo .step-btn { font: inherit; font-size: 14px; font-weight: 800; color: #fff;',
         '#agent-demo .step-btn { font: inherit; font-size: 14px; font-weight: 800; color: var(--panel);'),
    ],
    'genai-rag': [
        ('#rag-demo mark.b { background: #FBEAEA;', f'#rag-demo mark.b {{ background: {TINT_CUT};'),
        ('#rag-demo mark.g { background: #E4F2E7; color: #2E7042;', f'#rag-demo mark.g {{ background: {TINT_C3}; color: {INK_C3};'),
    ],
    'genai-rag-advanced': [
        ('#sw-demo .sw.on { color: #fff;', '#sw-demo .sw.on { color: var(--panel);'),
        ('#sw-demo ol.hits li.g { color: #2E7042;', f'#sw-demo ol.hits li.g {{ color: {INK_C3};'),
        ('border-radius: 8px; background: #E4F2E7; color: #2E7042; }', f'border-radius: 8px; background: {TINT_C3}; color: {INK_C3}; }}'),
        ('border-radius: 8px; background: #FBEAEA; color: var(--cut); }', f'border-radius: 8px; background: {TINT_CUT}; color: var(--cut); }}'),
        ('#sw-demo .fact.y { background: #E4F2E7; color: #2E7042; }', f'#sw-demo .fact.y {{ background: {TINT_C3}; color: {INK_C3}; }}'),
        ('#sw-demo .fact.n { background: #FBEAEA;', f'#sw-demo .fact.n {{ background: {TINT_CUT};'),
        ('#sw-demo .fact.w { background: #FFF4E0; color: #9A5B00; }', f'#sw-demo .fact.w {{ background: {TINT_C2}; color: {INK_C2}; }}'),
        ('table.cmp tr.best td { background: #E4F2E7; }', f'table.cmp tr.best td {{ background: {TINT_C3}; }}'),
        ('background: #FBF5F5;', 'background: color-mix(in srgb, var(--cut) 6%, var(--panel));'),
    ],
    'genai-finetune': [
        ('.mask .off { background: #EEF0F2; color: #7A8791; }', '.mask .off { background: var(--chip-bg); color: var(--ink-soft); }'),
        ('.mask .on { background: #E4F2E7; color: #1E5C30;', f'.mask .on {{ background: {TINT_C3}; color: {INK_C3};'),
    ],
    'genai-agent-sdk': [
        ('#sdk-demo .btn.go { color: #fff;', '#sdk-demo .btn.go { color: var(--panel);'),
    ],
    'genai-mcp-fastmcp': [
        ('#era-demo .pill.on { color: #fff;', '#era-demo .pill.on { color: var(--panel);'),
        ('#era-demo .tag { font-size: 10.5px; font-weight: 800; color: #fff;', '#era-demo .tag { font-size: 10.5px; font-weight: 800; color: var(--panel);'),
    ],
}

EXTRA_CSS = {
    # 舊版三張小圖固定 84px 高（svg 的 height 屬性）；相容層的 svg { height: auto } 讓它們隨寬度放大，
    # 390 寬時第三張獨佔一列、被放大到三倍高
    'genai-reasoning': '.ac-legacy .tot-fig svg { height: 84px; }',
}

CODE_LANG = {
    'genai-agents': {5: 'markdown'},           # SKILL.md（frontmatter＋內文）
    'genai-devstyle': {2: 'markdown', 3: 'markdown'},   # CLAUDE.md、OpenSpec 規格檔
    'genai-finetune': {4: 'text'},             # 錯誤訊息（被誤判成 yaml）
    'genai-mcp-fastmcp': {1: 'http'},          # HTTP 請求原文
    'genai-skills': {2: 'markdown'},           # SKILL.md
}
SCRIPT_TEXT = set()
