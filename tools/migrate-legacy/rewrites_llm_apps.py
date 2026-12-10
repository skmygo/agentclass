"""主題 llm-apps（學 LLM 應用開發）的逐課改寫規則：搬遷審稿時補上的修正。

格式見 rewrites.py 開頭的說明；這裡只放這個主題的課。

審稿時處理的三類問題：
1. 依賴舊站環境的句子：舊站自架的 LLM 閘道與教學金鑰已不提供，改成「需要自己的 OpenAI 相容端點與 key」的中性說法。
2. 深色模式：舊樣式在彩色底（var(--c1..c3)、var(--cut)）上寫死白字；相容層在深色模式把這些色調亮，
   白字就看不清楚。改用 var(--panel)（淺色模式是白、深色模式是深底色）。
3. 自訂色票：舊課的 :root 若重新定義 --c1…（例如綠＝成功、紅＝失敗），轉換後只作用在單元容器，
   <ac-legacy> 區塊內會被相容層的預設色票蓋掉，語義色就對調了。用 EXTRA_CSS 在區塊上重新宣告（含深色版）。
"""


def _panel_text(*frags):
    """彩色底上的白字 → var(--panel)（淺色模式仍是白字，深色模式變成深色字）"""
    return [(f, f.replace('color: #fff', 'color: var(--panel)')) for f in frags]


def _palette(light, dark):
    """在單元容器與 <ac-legacy> 區塊上重新宣告舊課的色票（深色模式用調亮的版本）"""
    decl = lambda d: '; '.join(f'--{k}: {v}' for k, v in d.items())
    return (
        f'.ac-legacy, .ac-legacy ac-legacy {{ {decl(light)}; }}\n'
        f':root[data-theme="dark"] .ac-legacy, :root[data-theme="dark"] .ac-legacy ac-legacy {{ {decl(dark)}; }}'
    )


PRE = {
    'litellm-basics': [
        # 舊站提供的教學金鑰已不存在
        ('右欄的 notebook 會<b>真的</b>打這個 gateway——課程提供一把教學用 key（只開免費模型，\n'
         '    課後會撤銷），不用申請任何帳號。',
         '右欄的 notebook 會<b>真的</b>呼叫 gateway——需要你自己的 OpenAI 相容端點與 key（設定方式見上方實驗場區塊的說明）。'),
        ('# 教學用 virtual key', '# 你的 virtual key'),
        ('正式專案請到 gateway 管理介面自己發一把 key，別用教學用的。',
         '正式專案請到 gateway 管理介面自己發一把 key。'),
        # 測驗選項：新站沒有「教學 key」，改用 LiteLLM 本來的說法
        ('教學 key 額度用完', 'virtual key 額度用完'),
        ('教學 key 的上游後台不在你手上', 'gateway 的上游後台不一定在你手上'),
    ],
    'litellm-tools': [
        ('同一段程式、同一個問題，掃遍教學 key 能用的對話模型。',
         '同一段程式、同一個問題，掃遍 gateway 上能用的對話模型。'),
        ('教學 key 在這家的額度用完了', 'virtual key 在這家的額度用完了'),
    ],
}

SCRIPT = {
    'litellm-basics': [
        # 封包飛到被選中的來源左邊；原本寫死「舞台寬 − 165」，窄螢幕來源節點變窄時會停在閘道上
        ('pkt.style.left = (stage.clientWidth - 165) + "px";', 'pkt.style.left = (target.offsetLeft - 15) + "px";'),
    ],
    'fastmcp4': [
        # 窄欄裡長字串會在最後一個字母斷行（「initialize / d」）；在斜線後給一個斷行點
        ('{ m: "POST notifications/initialized", sid: "session" }',
         '{ m: "POST notifications/<wbr>initialized", sid: "session" }'),
    ],
}

STYLE = {
    'litellm-basics': _panel_text(
        '#gw-demo button { padding: 7px 14px; border: 2px solid var(--ink); border-radius: 10px; background: var(--c1); color: #fff;',
        '#gw-demo .gate { left: 150px; top: 44px; width: 120px; padding: 12px 10px; background: var(--c1); color: #fff; }',
        '#gw-demo .prov.hit { background: var(--c2); color: #fff;',
    ),
    'litellm-tools': _panel_text(
        '#tc-demo button.q.active { background: var(--c1); color: #fff; }',
    ),
    'fastmcp4': _panel_text(
        '#st-demo .req .sid { font-size: 10.5px; font-weight: 800; color: #fff; background: var(--cut);',
        '#st-demo .req .srv { font-size: 10.5px; font-weight: 800; border-radius: 5px; padding: 1px 6px; background: var(--c3); color: #fff; }',
    ),
    'qdrant-basics': _panel_text(
        '#vq-demo .top span:first-child { background: var(--c2); color: #fff; }',
    ),
    'rag-mcp-agent': _panel_text(
        '#ag-demo .box.lit.llm { border-color: var(--c1); background: var(--c1); color: #fff; }',
        '#ag-demo .box.lit.mcp { border-color: var(--c2); background: var(--c2); color: #fff; }',
        '#ag-demo .box.lit.qd { border-color: var(--c3); background: var(--c3); color: #fff; }',
    ) + [
        ('#ag-demo .box.lit small { color: rgba(255,255,255,.85); }',
         '#ag-demo .box.lit small { color: color-mix(in srgb, var(--panel) 85%, transparent); }'),
    ],
    'fastmcp4-auth': _panel_text(
        '#au-demo .req .resp { font-weight: 800; padding: 1px 8px; border-radius: 6px; color: #fff; }',
        'border-radius: 50%; background: var(--c3); color: #fff;',
    ),
    'fastmcp4-state': _panel_text(
        '#rs-lab .token .flip { background: var(--cut); color: #fff;',
    ),
    'fastmcp4-features': _panel_text(
        '#tk-demo .req .st { font-size: 10.5px; font-weight: 800; color: #fff;',
    ),
    'mcp-servers': _panel_text(
        '#sv-demo .badge { display: inline-block; font-family: var(--mono); font-size: 11px; font-weight: 800; padding: 1px 8px; border-radius: 6px; color: #fff; }',
    ),
}

EXTRA_CSS = {
    # 390 寬：閘道節點與右側來源節點重疊、閘道文字被蓋住；縮窄節點讓三欄排得下
    'litellm-basics': '''@media (max-width: 560px) {
  .ac-legacy #gw-demo .client { width: 84px; padding: 6px 6px; }
  .ac-legacy #gw-demo .gate { left: 98px; width: 92px; padding: 10px 6px; }
  .ac-legacy #gw-demo .prov { width: 108px; }
}''',
    # 舊課色票：綠＝通過、紅＝拒絕、藍＝資訊、橘＝第 0 步
    'fastmcp4-auth': _palette(
        {'c1': '#55A868', 'c2': '#C44E52', 'c3': '#4C72B0', 'c4': '#DD8452'},
        {'c1': '#74C287', 'c2': '#E57C80', 'c3': '#7EA2DB', 'c4': '#E9A177'},
    ),
    # 舊課色票：紫＝stdio、青＝HTTP（與表示協定新舊的藍／橘徽章區分）
    'mcp-servers': _palette(
        {'c1': '#7B5EA7', 'c2': '#2A9D8F'},
        {'c1': '#A88FD6', 'c2': '#4FC1B3'},
    ) + '''
:root[data-theme="dark"] .ac-legacy #sv-demo .badge.old { background: #E9A177; }
:root[data-theme="dark"] .ac-legacy #sv-demo .badge.new { background: #7EA2DB; }''',
}

CODE_LANG = {}
SCRIPT_TEXT = set()
