"""搬遷設定：四門課的中繼資料、章節名稱、實驗場備註、轉址。"""
import json
import os
import re
from pathlib import Path

TAG = 'legacy-2026-12-10'
UPDATED = '2026-12-10'

LEGACY_NOTE = (
    '這門課從舊版網站搬過來：教學頁的文字、圖解與互動示範照原樣保留；舊版頁面右側的 marimo notebook，'
    '現在是每個單元上的「實驗場」區塊，按下就在 molab（marimo 官方的免費雲端 notebook）開啟。'
)

# 主題 → 課程。章節依舊主題頁的分組順序（.lessons 區塊）。
COURSES = {
    'genai-intro': {
        'title': '生成式 AI 導論',
        'summary': '給新手的 LLM 名詞地圖：Token、LoRA、量化、CoT、Agent、MCP、RAG，每個名詞一句話講到重點，配真實工具程式碼與互動實驗；再加六堂進階補充。',
        'level': '入門',
        'tags': ['生成式 AI', 'LLM', 'RAG', 'Agent', 'MCP'],
        'description': (
            '新聞和文件裡那些名詞——Token、LoRA、量化、CoT、Agent、MCP、RAG——七堂課一次講懂。'
            '每個名詞一句話重點、一段真實工具的程式碼、一個可以親手玩的實驗；示範全部來自真實執行，不畫大餅。'
            '不用數學背景。上完主線，再用六堂**進階補充**往下挖：父子檢索與 Rerank、微調工具、Claude Agent SDK、'
            'MCP 新版協定、Agent Skills、Vibe Coding 的回饋迴圈。'
        ),
        'chapters': [
            ('main', '主線：七堂課一張名詞地圖', '依序上完，30 個常見名詞都會碰到一次'),
            ('advanced', '進階補充', '上完主線再來（A→F）'),
        ],
    },
    'llm-apps': {
        'title': '學 LLM 應用開發',
        'summary': 'LiteLLM、FastMCP 4、Qdrant、RAG：六堂主線串成一條管線，最後接成一台會自己查資料的客服；四堂 FastMCP 4 補充課把認證、狀態加密、4.0 專屬功能與 MCP 生態系補齊。',
        'level': '基礎',
        'tags': ['LiteLLM', 'MCP', 'FastMCP', 'Qdrant', 'RAG'],
        'description': (
            '六堂主線、一條管線：從一把 key 打遍八家模型開始，到讓模型做事、把函式變成 AI 工具、向量資料庫、RAG——'
            '最後接成一台會自己查資料的客服。有程式背景、工具新手，照順序上。'
            '上完第 3 課（或整條主線）之後，四堂 **FastMCP 4 補充系列**把認證、狀態、4.0 專屬功能與生態系一次補齊。'
        ),
        'chapters': [
            ('main', '主線：六堂課一條管線', '從 LiteLLM 到 RAG 變成 AI 的工具'),
            ('fastmcp4', '補充系列：FastMCP 4 深入', '上完第 3 課再來'),
        ],
    },
    'local-llm': {
        'title': '個人地端大語言模型實作',
        'summary': '在自己的機器上跑開源 LLM：引擎選型、取樣參數、KV Cache、快取計費、SSD 卸載、投機解碼、可觀測性、LoRA 微調，原理與取捨用互動模擬一次看懂。',
        'level': '進階',
        'tags': ['地端 LLM', 'vLLM', 'Ollama', 'KV Cache', 'LoRA'],
        'description': (
            '想在自己的電腦或自家 GPU 上跑開源大模型？八堂課把整條路走一遍：先選對推理引擎，'
            '看懂 KV Cache 這條貫穿選型、計費、加速的主線，再學會把服務看好、把模型調成你的。'
            '原理與取捨全部用互動模擬呈現，不用先買顯卡。'
        ),
        'chapters': [
            ('main', '八堂課：從選引擎到微調', '照順序上，KV Cache 是貫穿全課的主線'),
        ],
    },
    'mlops': {
        'title': 'MLOps 自動化技術',
        'summary': 'MLflow 與 Dagster 兩大工具詳解：實驗追蹤、模型註冊與 alias 上線、軟體定義資產、排程與感測器，最後串成一條會自己訓練、評估、把關、上線的管線。',
        'level': '進階',
        'tags': ['MLOps', 'MLflow', 'Dagster', '模型部署', '模型監控'],
        'description': (
            '模型訓好只是開始：怎麼記住每一次實驗、怎麼把「最好的那版」變成「線上那版」、怎麼讓資料一更新就自動重訓、'
            '怎麼擋下不合格的模型。這條主線用 **MLflow**（實驗追蹤、模型註冊）與 **Dagster**（資產管線、排程、感測器）'
            '兩大熱門工具，每課都在 molab 免費環境真的跑一遍，最後串成一條會自己運轉的管線。'
            '有 Python 與基礎 ML 背景即可，照順序上；主線之後的**補充系列**把上線後會遇到的事一件件補齊：'
            '模型服務、監控、自動調參、資料驗證、LLM 追蹤、特徵倉、資料版本、模型測試、可解釋性。'
        ),
        'chapters': [
            ('main', '主線：從實驗追蹤到自動化管線', 'MLflow 與 Dagster，照順序上'),
            ('after-launch', '補充系列：上線之後', '上完主線再來'),
        ],
    },
}

# 依賴舊站自架 LLM 閘道的課（舊 MIGRATION.md「執行期依賴」）：實驗場區塊加註
_GATEWAY = (
    '這份 notebook 寫死了舊版網站自架的 LLM 閘道（LiteLLM gateway）網址與一把教學用金鑰；'
    '那個閘道不保證繼續提供，呼叫模型的格子可能失敗。要自己跑，請把 notebook 開頭的 `BASE_URL`、`API_KEY` '
    '換成你自己的 OpenAI 相容端點（例如自架的 LiteLLM）。不呼叫模型的格子不受影響。'
)
LAB_NOTES = {
    'litellm-basics': _GATEWAY,
    'litellm-tools': _GATEWAY,
    'qdrant-basics': _GATEWAY,
    'rag-zh': _GATEWAY,
    'rag-mcp-agent': _GATEWAY,
}

def forbidden_patterns(root):
    """轉換結果裡絕對不能出現的字樣：舊閘道網址、閘道金鑰的形狀，加上執行環境提供的禁用字
    （環境變數 AC_FORBIDDEN_WORDS 與 repo 根的 .forbidden-words，與 npm run check 同一套；/…/ 為正規式）。"""
    pats = [re.compile(r'https?://litellm\.(?!<)'), re.compile(r'\bsk-(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Z])[A-Za-z0-9]{16,}\b')]
    words = os.environ.get('AC_FORBIDDEN_WORDS', '').split(',')
    f = Path(root) / '.forbidden-words'
    if f.exists():
        words += f.read_text(encoding='utf-8').split('\n')
    for w in words:
        w = w.strip()
        if not w or w.startswith('#'):
            continue
        m = re.fullmatch(r'/(.+)/([a-z]*)', w)
        pats.append(re.compile(m.group(1)) if m else re.compile(re.escape(w), re.I))
    return pats


def course_yaml(topic, groups):
    c = COURSES[topic]
    if len(groups) != len(c['chapters']):
        raise SystemExit(f'{topic}: 主題頁有 {len(groups)} 組課，config 寫了 {len(c["chapters"])} 章')
    lines = [
        '# 由 tools/migrate-legacy 產生（舊版主題 → 課程）。',
        f'title: {c["title"]}',
        f'summary: {c["summary"]}',
        'category: ai',
        f'tags: [{", ".join(c["tags"])}]',
        f'level: {c["level"]}',
        'status: published',
        f'updated: {UPDATED}',
        'legacy: true',
        'description: |',
        f'  {c["description"]}',
        '',
        f'  {LEGACY_NOTE}',
        'chapters:',
    ]
    for (cid, title, summ), g in zip(c['chapters'], groups):
        lines += [f'  - id: {cid}', f'    title: {title}', f'    summary: {summ}', f'    units: [{", ".join(l for l, _ in g)}]']
    return '\n'.join(lines) + '\n'


def course_notes(topic):
    c = COURSES[topic]
    return f'''# {c["title"]}（舊版課程）製作筆記

- 來源：tag `{TAG}` 的 `content/{topic}/`（舊版「左教學頁＋右 marimo notebook」課）。
- 由 `tools/migrate-legacy/migrate.py` 轉換；轉換規則、每課的處理與丟掉的東西見 `docs/legacy-migration.md`。
- 搬遷已完成，`units/<id>/unit.md` 是正本：改內容直接改它，不要重跑轉換腳本（會蓋掉手改的內容）。
- `legacy.css`／`legacy.js` 是舊課的樣式與互動示範（選擇器限縮在 `.ac-legacy`），
  改了要在淺色、深色、390px 寬各看一次。
- 實驗場（`legacy_lab`）連到 tag 裡的 notebook，那份檔案不會再更新；notebook 內提到「左邊」「右邊」的說明是舊版面的用語。
- 舊網址 `/<課程id>/`、`/<課程id>/nb/*`、`/{topic}/` 由 `content/redirects.yaml` 轉到新網址。
'''


def redirects_yaml(plan):
    lines = [
        '# 舊網址轉址（產生 Cloudflare Pages 的 _redirects）。',
        '# 格式：',
        '#   - from: /舊課程id/          # 以 / 開頭；也可用 * 萬用字元：/old/*',
        '#     to: /c/新課程id/單元id/    # 站內路徑（建置時自動加上 --base）或完整網址',
        '#     status: 301               # 選填，預設 301',
        '# 上限 2000 筆。',
        '#',
        '# 以下由 tools/migrate-legacy 產生：舊版（tag legacy-2026-12-10）的主題頁與課程頁。',
    ]
    for topic, groups in plan.items():
        lines += [f'- from: /{topic}/', f'  to: /c/{topic}/']
        for g in groups:
            for lid, _ in g:
                lines += [
                    f'- from: /{lid}/', f'  to: /c/{topic}/{lid}/',
                    f'- from: /{lid}/nb/*', f'  to: /c/{topic}/{lid}/',
                ]
    return '\n'.join(lines) + '\n'
