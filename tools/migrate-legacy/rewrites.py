"""改寫規則：依賴舊版面（左教學頁＋右 notebook）的句子、舊網址、不能公開的字樣。

- GLOBAL_PRE：對 WRAP 與 SCRIPT 原始字串做的正規式替換（所有課）。
- TEXT_RULES：對每個文字節點（含原樣保留的舊 HTML）做的正規式替換（所有課）。
- BROWSER_TEXT_RULES：只對「純瀏覽器課」（舊版右欄是瀏覽器內執行的 notebook）套用。
- URL_RULES：連結網址的正規式替換。
- PRE：各課 WRAP 的字面替換（找不到會報錯，確保規則沒有失效）。
- SCRIPT：各課 SCRIPT 的字面替換；SCRIPT_TEXT 列出的課會對 SCRIPT 也套 TEXT_RULES。
- CODE_LANG：{課程 id: {第幾個程式碼區塊: 語言}}，覆寫自動判斷的程式語言。
- STYLE：各課 STYLE 的字面替換（限縮選擇器之前）；EXTRA_CSS：附加在 legacy.css 最後的 CSS（自己寫好 .ac-legacy 範圍）。
"""

GLOBAL_PRE = [
    # 舊站自架的 LLM 閘道網址與教學金鑰不能出現在新 repo（舊 MIGRATION.md 的「執行期依賴」）。
    # 用形狀比對（正規式），規則本身也不寫出實際的主機名與金鑰。
    (r'https://litellm\.[a-z0-9.-]+/v1', 'https://<你的 gateway>/v1'),
    (r'\bsk-(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Z])[A-Za-z0-9]{16,}\b', 'sk-xxxx'),
]

TEXT_RULES = [
    (r'右邊的實驗場', '實驗場'),
    (r'右欄的 notebook', '實驗場的 notebook'),
    (r'右邊的 notebook', '實驗場的 notebook'),
    (r'到右邊', '到實驗場'),
    (r'在右邊', '在實驗場'),
    (r'回右邊', '回實驗場'),
    (r'右邊(?=\s*\d️⃣)', '實驗場'),
    (r'右邊(?=\s*[0-9０-９]+[️⃣]?\s*節)', '實驗場'),
]

BROWSER_TEXT_RULES = [
    # 舊版右欄是瀏覽器內的 Python（Pyodide）；現在改在 molab 開啟
    (r'實驗場是真的 Python（在你的瀏覽器裡跑，不用安裝任何東西(、不需要任何帳號或金鑰|，也不用任何帳號或金鑰)?）。',
     '實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。'),
    (r'實驗場是真的 Python，在你的瀏覽器裡跑、不用安裝。',
     '實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。'),
    (r'這一課的實驗場是真的 Python（在你的瀏覽器裡跑，不用安裝任何東西）。',
     '這一課的實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。'),
    (r'實驗場在你的瀏覽器裡跑，不用安裝任何東西、也不連任何伺服器——',
     '實驗場是一份 Python notebook（在 molab 開啟），不連任何伺服器——'),
    (r'\s*首次載入約需 30–60 秒[^。]*。', ''),
    (r'實驗場首次載入約需 30–60 秒，正好夠你讀完第 1 節。', ''),
    (r'玩壞了重新整理就復原', '玩壞了重新開啟就復原'),
    (r'玩壞了重新整理即可復原', '玩壞了重新開啟就復原'),
    (r'重新整理就復原', '重新開啟就復原'),
]

URL_RULES = [
    # 舊 repo 的 main 已改成新架構，指到舊檔案的連結一律釘在 tag
    (r'^https://github\.com/skmygo/agentclass/blob/main/', 'https://github.com/skmygo/agentclass/blob/legacy-2026-12-10/'),
    (r'^https://raw\.githubusercontent\.com/skmygo/agentclass/main/', 'https://raw.githubusercontent.com/skmygo/agentclass/legacy-2026-12-10/'),
    (r'^https://molab\.marimo\.io/github/skmygo/agentclass/blob/main/', 'https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/'),
]

PRE = {}
SCRIPT = {}
STYLE = {}
EXTRA_CSS = {}
CODE_LANG = {}   # {課程 id: {第幾個程式碼區塊（1 起算）: 語言}}：覆寫自動判斷的語言
SCRIPT_TEXT = set()

# 各主題的逐課規則放在 rewrites_<主題>.py（審稿時各自維護，避免互相覆蓋）
for _mod in ('rewrites_genai_intro', 'rewrites_llm_apps', 'rewrites_local_llm', 'rewrites_mlops'):
    try:
        m = __import__(_mod)
    except ModuleNotFoundError:
        continue
    for k, v in getattr(m, 'PRE', {}).items():
        PRE.setdefault(k, []).extend(v)
    for k, v in getattr(m, 'SCRIPT', {}).items():
        SCRIPT.setdefault(k, []).extend(v)
    for k, v in getattr(m, 'STYLE', {}).items():
        STYLE.setdefault(k, []).extend(v)
    for k, v in getattr(m, 'EXTRA_CSS', {}).items():
        EXTRA_CSS[k] = (EXTRA_CSS.get(k, '') + '\n' + v).strip()
    for k, v in getattr(m, 'CODE_LANG', {}).items():
        CODE_LANG.setdefault(k, {}).update(v)
    SCRIPT_TEXT |= set(getattr(m, 'SCRIPT_TEXT', ()))
