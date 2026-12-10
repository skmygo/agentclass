"""主題 mlops（MLOps 自動化技術）的逐課改寫規則：搬遷審稿時補上的修正。

格式見 rewrites.py 開頭的說明；這裡只放 mlops 的 16 課。
主要修的是深色模式：cssscope 只處理「同一條規則裡有語義色底」的白字，底色寫在別條規則（例如 .stat.ok .code）、
寫死的深灰底、白色斜紋、固定色階上的字，要在這裡逐條改成 var(--panel)／var(--ink) 或補深色規則。
"""


def _dark(sels, decls):
    """深色模式專用的規則（同時涵蓋 data-theme="dark" 與沒有 JS 時的系統深色偏好）；sels 可以是多個選擇器"""
    sels = [sels] if isinstance(sels, str) else sels
    on = ', '.join(f':root[data-theme="dark"] {s}' for s in sels)
    auto = ', '.join(f':root:not([data-theme]) {s}' for s in sels)
    return f'{on} {{ {decls} }}\n@media (prefers-color-scheme: dark) {{ {auto} {{ {decls} }} }}'


PRE = {}

SCRIPT = {}

STYLE = {
    'mlflow-tracking': [
        # .four 卡片的標題 <b> 是區塊；內文裡的 <b>只能記一次</b>、<b>模型本身</b> 原本也被當成區塊而斷行
        ('.four b { display: block;', '.four b:first-child { display: block;'),
        ('.four .p b { color: var(--c1); } .four .m b { color: var(--c2); } .four .t b { color: var(--c3); } .four .a b { color: var(--cut); }',
         '.four .p b:first-child { color: var(--c1); } .four .m b:first-child { color: var(--c2); } '
         '.four .t b:first-child { color: var(--c3); } .four .a b:first-child { color: var(--cut); }'),
    ],
    'dagster-automation': [
        # 同 mlflow-tracking 的 .four：內文的 <b>不用 job</b> 被當成區塊而斷行
        ('.three b { display: block;', '.three b:first-child { display: block;'),
        ('.three .s b { color: var(--c1); } .three .n b { color: var(--c2); } .three .a b { color: var(--c3); }',
         '.three .s b:first-child { color: var(--c1); } .three .n b:first-child { color: var(--c2); } '
         '.three .a b:first-child { color: var(--c3); }'),
    ],
    'mlops-pipeline': [
        # 被跳過的步驟：白色斜紋在深色模式下很刺眼
        ('repeating-linear-gradient(135deg, #fff, #fff 6px,', 'repeating-linear-gradient(135deg, var(--panel), var(--panel) 6px,'),
    ],
    'model-serving': [
        # HTTP 狀態碼徽章：白字放在 --c3／--cut 底上
        ('#sv-demo .stat .code { padding: 1px 7px; border-radius: 999px; color: #fff;',
         '#sv-demo .stat .code { padding: 1px 7px; border-radius: 999px; color: var(--panel);'),
    ],
    'mlflow-tracing': [
        # span 類型徽章：白字放在語義色底上；CHAIN 寫死的深灰在深色模式下幾乎看不見
        ('border-radius: 999px; color: #fff; white-space: nowrap; }', 'border-radius: 999px; color: var(--panel); white-space: nowrap; }'),
        ('#tr-demo .ty.CHAIN { background: #3b3a36; }', '#tr-demo .ty.CHAIN { background: var(--ink); }'),
        ('#tr-demo .track i.CHAIN { background: #3b3a36; }', '#tr-demo .track i.CHAIN { background: var(--ink); }'),
    ],
    'feature-store': [
        # 沒有快照的日子：白色斜紋在深色模式下很刺眼
        ('repeating-linear-gradient(135deg, #fff, #fff 4px,', 'repeating-linear-gradient(135deg, var(--panel), var(--panel) 4px,'),
    ],
    'ml-testing': [
        # 通過／失敗圓點與 exit code 徽章：白字放在語義色底上
        ('font-size: 10px; line-height: 15px; text-align: center; color: #fff; font-weight: 800; }',
         'font-size: 10px; line-height: 15px; text-align: center; color: var(--panel); font-weight: 800; }'),
        ('#mt-panel .code { font-family: var(--mono); font-size: 12px; font-weight: 800; color: #fff;',
         '#mt-panel .code { font-family: var(--mono); font-size: 12px; font-weight: 800; color: var(--panel);'),
    ],
}

EXTRA_CSS = {
    'mlops-pipeline': '\n'.join([
        # 品質閘結論寫死深綠／深紅字，深色模式改用提亮的語義色
        _dark('.ac-legacy #pl-demo .verdict.ok', 'color: var(--c3);'),
        _dark('.ac-legacy #pl-demo .verdict.no', 'color: var(--cut);'),
    ]),
    'dagster-assets': (
        # 窄螢幕改直排時，箭頭被拉成整列寬再旋轉 90 度，變成一條疊在上下節點上的直條，吃掉點擊（舊版就有）。
        # 箭頭縮成自身大小置中，並且不接收點擊
        '@media (max-width: 620px) { .ac-legacy #dg-demo .arrow { align-self: center; width: 14px; pointer-events: none; } }'
    ),
    'optuna-hpo': (
        # 熱圖格子的底色是固定色階（不隨主題變），淺色格子上的試驗編號要固定用深色字；
        # 原本的 var(--ink) 在深色模式是淺色，字會消失
        '.ac-legacy #hpo-demo .cell.hit.dark { color: #1c2b33; }'
    ),
}

# 自動判斷錯的程式碼語言：錯誤訊息、執行輸出、公式被當成 YAML／Python
CODE_LANG = {
    'dagster-assets': {3: 'text'},
    'dagster-automation': {3: 'text'},
    'data-validation': {2: 'text'},
    'mlflow-tracing': {4: 'text'},
    'model-explainability': {1: 'text', 3: 'text', 8: 'text'},
    'onnx-export': {2: 'text', 6: 'text'},
}

SCRIPT_TEXT = set()
