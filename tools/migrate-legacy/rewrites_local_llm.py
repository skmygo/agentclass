"""主題 local-llm（個人地端大語言模型實作，8 課）的逐課改寫規則：搬遷審稿時補上。

格式見 rewrites.py：PRE／SCRIPT／STYLE 是字面替換（找不到會報錯），EXTRA_CSS 附加在 legacy.css 最後。
這個主題 8 課都是「純瀏覽器課」（舊版右欄是瀏覽器內執行的 notebook，現在改在 molab 開啟）。

這個主題的共通修正：
- 版面用語：「右邊第 N 張圖」「右邊那格」「右邊最下面有一格你的實驗區」「右邊的拉桿」這類指舊版右欄 notebook 的說法，
  改成實驗場的說法；指互動示範或圖表本身左右兩側的（「最右邊那根柱子」、表格左欄右欄）保留。
- 實際是上下排列、文字卻寫「左邊／右邊」的地方（kv-cache 開場示範的兩排格子；prompt-caching、speculative-decoding
  實驗場第 4 節的兩張圖是 plt.subplots(2, 1) 上下排），改成上排／下排、上圖／下圖。
- 舊版的區段眉標（「03 · 核心差異」）沒有搬過來，正文裡「第 N 節」「03 節」指向頁面區段的地方改成指名該節標題。
- 表格裡用 class 上色、正文又依賴那個顏色的（kv-cache 的紅色三列、speculative-decoding 的驗證對照表），
  加上 id 讓它原樣保留成 <ac-legacy>，不轉成 Markdown 表格（Markdown 表格會丟掉 class）。
- 深色模式：舊色票寫死的淺色底（#EDF2F9、#FDF3EC…）改用 color-mix 從相容層的語義色調出來；
  彩色底上的白字（color: #fff）改成 var(--panel)；互動腳本與 SVG 裡寫死的色票改成相容層變數。
- 程式碼語言自動判斷錯的用 CODE_LANG 修。
"""

# 舊色票淺色底 → 由語義色調出的色調（淺色模式下接近原色，深色模式下是深底）
TINT_C1 = 'color-mix(in srgb, var(--c1) 12%, var(--panel))'    # 原 #EDF2F9
TINT_C2 = 'color-mix(in srgb, var(--c2) 12%, var(--panel))'    # 原 #FDF3EC
TINT_C3 = 'color-mix(in srgb, var(--c3) 12%, var(--panel))'    # 原 #EEF6EC
TINT_CUT = 'color-mix(in srgb, var(--cut) 12%, var(--panel))'  # 原 #FAEDED
INK_C2 = 'color-mix(in srgb, var(--c2) 60%, var(--ink))'        # 原 #A95A2A／#9A5F17（淺底上的深橘字）
INK_C3 = 'color-mix(in srgb, var(--c3) 60%, var(--ink))'        # 原 #2F6B3E（淺底上的深綠字）


PRE = {
    'ollama-vs-vllm': [
        # 通用規則只認「首次載入約需」；這課寫的是「首次載入約」
        ('右邊的實驗場會把這件事真的算給你看。首次載入約 30–60 秒，正好夠你讀完第 1 節。',
         '實驗場會把這件事真的算給你看。'),
        ('右邊第三張圖模擬一段時間內', '實驗場的第三張圖模擬一段時間內'),
        # 區段眉標「03 · 核心差異」沒有搬過來
        ('（回頭看 03 節那條水平線）', '（回頭看「包廂制 vs 拼桌制」那一節的水平線）'),
        ('右邊實驗場最後一節是你的沙盒', '實驗場最後一節是你的沙盒'),
    ],
    'sampling-params': [
        ('右邊第 1 節可以真的擲', '實驗場第 1 節可以真的擲'),
        ('核的邊界比你想的還敏感，右邊的拉桿一動就看得到。', '核的邊界比你想的還敏感，實驗場的拉桿一動就看得到。'),
        ('右邊第 5 節真的跑生成迴圈', '實驗場第 5 節真的跑生成迴圈'),
        ('右邊還有一張掃描圖', '實驗場還有一張掃描圖'),
        # 公式裡的換行原本顯示成空白；轉換時「−」被當成中文字併掉了
        ('出現次數\n    − <b style="color:var(--c3)">', '出現次數 − <b style="color:var(--c3)">'),
    ],
    'kv-cache': [
        # 開場示範的兩排格子是上下排列（舊版就是如此），不是左右
        ('下面是同一句話生成兩次，左邊沒有快取、右邊有。', '下面是同一句話生成兩次，上排沒有快取、下排有。'),
        ('右邊第一張圖把每一步', '實驗場的第一張圖把每一步'),
        ('右邊第二張圖是真的算出來的', '實驗場的第二張圖是真的算出來的'),
        ('右邊第三張圖把兩條線畫在一起', '實驗場的第三張圖把兩條線畫在一起'),
        ('右邊那格真的跑了兩遍', '實驗場裡那格真的跑了兩遍'),
        ('右邊第四張圖統計整趟生成', '實驗場的第四張圖統計整趟生成'),
        ('右邊第五張圖用兩段話驗證', '實驗場的第五張圖用兩段話驗證'),
        ('右邊第六張圖是可以拉的估算器', '實驗場的第六張圖是可以拉的估算器'),
        ('右邊最下面有一格「你的實驗區」', '實驗場最下面有一格「你的實驗區」'),
        ('右邊第五張圖量過', '實驗場的第五張圖量過'),
        ('右欄那張圖就是答案', '實驗場那張圖就是答案'),
        # 正文說「紅色那三列就是放不下的那一邊」：紅色靠 tr.over，轉成 Markdown 表格會丟掉 → 原樣保留
        ('<table class="cmp">', '<table class="cmp" id="kv-mem-table">'),
    ],
    'prompt-caching': [
        ('右邊的三根拉桿', '實驗場的三根拉桿'),
        # 實驗場第 4 節的兩張圖是上下排（plt.subplots(2, 1)）
        ('左邊是每輪的 input <b>token 數量</b>、\n    右邊是每輪的<b>花費</b>',
         '上圖是每輪的 input <b>token 數量</b>、\n    下圖是每輪的<b>花費</b>'),
        ('左邊那塊代表歷史的綠色越疊越高，右邊卻幾乎貼在地上', '上圖那塊代表歷史的綠色越疊越高，下圖卻幾乎貼在地上'),
        ('把右邊的選單切到', '把實驗場的選單切到'),
    ],
    'speculative-decoding': [
        ('右邊會把同一件事跑三萬輪', '實驗場會把同一件事跑三萬輪'),
        ('期望值有閉式解——右邊直接算給你看', '期望值有閉式解——實驗場直接算給你看'),
        # 驗證對照表靠 td 的 class 上色（草稿／大模型／接受／拒絕），原樣保留
        ('<table class="vtab">', '<table class="vtab" id="sd-vtab">'),
        ('這也是為什麼右邊的模擬只需要', '這也是為什麼實驗場的模擬只需要'),
        ('這就是右邊直方圖最左邊那根紅柱的意義', '這就是實驗場直方圖最左邊那根紅柱的意義'),
        # 實驗場第 4 節的兩張圖是上下排（plt.subplots(2, 1)），後文也寫「4️⃣ 的上圖／下圖」
        ('左邊是<b>每個人的速度</b>（使用者的體感），\n    右邊是<b>總產能</b>',
         '上圖是<b>每個人的速度</b>（使用者的體感），\n    下圖是<b>總產能</b>'),
        # 區段眉標「08 · 調參」沒有搬過來
        ('要用第 8 節的方法實測', '要用後面「單人快 vs 多人穩」那一節的方法實測'),
        ('（＝右邊 1️⃣ 那條曲線）', '（＝實驗場 1️⃣ 那條曲線）'),
        ('<b>不是</b>右邊 notebook 的輸出', '<b>不是</b>實驗場 notebook 的輸出'),
        ('右邊給你的是「為什麼會是這個量級」', '實驗場給你的是「為什麼會是這個量級」'),
        ('<b>這就是右邊那根 K 拉桿</b>', '<b>這就是實驗場那根 K 拉桿</b>'),
        ('那個數字就是右邊的 α', '那個數字就是實驗場的 α'),
        ('num_speculative_tokens 就是右邊的 K', 'num_speculative_tokens 就是實驗場的 K'),
        ('右邊最下面有一格「你的實驗區」', '實驗場最下面有一格「你的實驗區」'),
        ('右邊的實驗區會替你掃過', '實驗場的實驗區會替你掃過'),
        ('右邊的實驗區算出來是這樣', '實驗場的實驗區算出來是這樣'),
    ],
    'llm-observability': [
        ('右邊四條 trace 換著看', '實驗場的四條 trace 換著看'),
        ('右邊那批合成的 600 筆請求', '實驗場那批合成的 600 筆請求'),
        ('右邊的模擬器藏了 3 次無害抖動', '實驗場的模擬器藏了 3 次無害抖動'),
        ('右邊有這兩台機器的對照圖', '實驗場有這兩台機器的對照圖'),
        ('右邊三個函式都可以直接呼叫', '實驗場裡三個函式都可以直接呼叫'),
        ('右邊模擬器裡，抖動是', '實驗場的模擬器裡，抖動是'),
        # 「閉環才叫 Ops」表格的「本課對應」：區段眉標（03 · 請求層、05 · 機器層）沒有搬過來
        ('（第 3 節、1️⃣）', '（trace 判讀那一節、1️⃣）'),
        ('本地模型當裁判（第 3 節）', '本地模型當裁判（trace 判讀那一節）'),
        ('讚／倒讚記回 trace（第 3 節）', '讚／倒讚記回 trace（trace 判讀那一節）'),
        ('Prometheus ＋ Grafana（第 5 節）', 'Prometheus ＋ Grafana（「誰產、誰收、誰看、誰叫」那一節）'),
        ('（第 5 節、3️⃣4️⃣）', '（「誰產、誰收、誰看、誰叫」那一節、3️⃣4️⃣）'),
    ],
    'lora-basics': [
        ('右邊那格會用真的矩陣算給你看', '實驗場裡那格會用真的矩陣算給你看'),
        ('右邊把兩個 64×64 的矩陣擺在一起', '實驗場把兩個 64×64 的矩陣擺在一起'),
        ('右邊那格會讓你拉著它看分布', '實驗場裡那格會讓你拉著它看分布'),
        ('右邊最下面有一格「你的實驗區」', '實驗場最下面有一格「你的實驗區」'),
        # 箭頭後的換行原本顯示成空白；轉換時「→」被當成中文字併掉了
        ('與格式 →\n    由人工', '與格式 → 由人工'),
        ('（chosen / rejected）→\n    在 SFT', '（chosen / rejected）→ 在 SFT'),
        # 開場 SVG 寫死的淺色底與深色字：深色模式下是一塊白板、標籤看不見
        ('fill="#EAEFF4" stroke="#3D6B8F"', f'style="fill:{TINT_C1};stroke:var(--c1)"'),
        ('font-weight="800" fill="#3D6B8F">W</text>', 'font-weight="800" style="fill:var(--c1)">W</text>'),
        ('font-size="13">🔒</text>', 'font-size="13" style="fill:var(--ink)">🔒</text>'),
        ('fill="#3D6B8F">教科書（凍結不動）', 'style="fill:var(--c1)">教科書（凍結不動）'),
        ('fill="#9A5F17">B（4096×r）', f'style="fill:{INK_C2}">B（4096×r）'),
        ('fill="#9A5F17">A（r×4096）', f'style="fill:{INK_C2}">A（r×4096）'),
        ('fill="#9A5F17">便利貼：只訓練這兩張', f'style="fill:{INK_C2}">便利貼：只訓練這兩張'),
        ('fill="#E0913C" stroke="#1C2B33"', 'style="fill:var(--c2);stroke:var(--ink)"'),
    ],
}

SCRIPT = {
    'kv-cache': [
        # 兩排格子是上下排列
        ('hero：逐字生成，左邊每輪全部重算、右邊只亮新的一格', 'hero：逐字生成，上排每輪全部重算、下排只亮新的一格'),
        ('按按鈕，看左邊每一輪紅什麼', '按按鈕，看上排每一輪紅什麼'),
        ('`10 個字寫完：左邊算了 ', '`10 個字寫完：上排算了 '),
        ('`右邊只算了 ', '`下排只算了 '),
        ('句子每長一倍，左邊的浪費就變四倍', '句子每長一倍，上排的浪費就變四倍'),
        ('」：左邊把前面 ', '」：上排把前面 '),
        ('`右邊只算新的 ', '`下排只算新的 '),
    ],
    'kv-offload': [
        ('用的是右邊實驗場同一組數字', '用的是實驗場同一組數字'),
        # 四層的代表色寫死舊色票：改成相容層變數，深色模式才會換成提高亮度的版本
        ('c: "#4C72B0"', 'c: "var(--c1)"'),
        ('c: "#DD8452"', 'c: "var(--c2)"'),
        ('c: "#55A868"', 'c: "var(--c3)"'),
        ('c: "#8172B2"', 'c: "var(--c4)"'),
    ],
    'prompt-caching': [
        ('公式與右邊 notebook 的 run_chat() 一致', '公式與實驗場 notebook 的 run_chat() 一致'),
    ],
    'sampling-params': [
        ('與右邊 notebook 同一組 logit', '與實驗場 notebook 同一組 logit'),
    ],
}

STYLE = {}

EXTRA_CSS = {
    'kv-cache': f'''
.ac-legacy #kv-demo .tok.kept {{ background: {TINT_C1}; }}
.ac-legacy #kv-demo .tok.hot, .ac-legacy #kv-demo .tok.fresh {{ color: var(--panel); }}
/* 原樣保留的記憶體估算表：相容層把 ac-legacy 裡的表格設成 display: block，寬度不會撐滿 */
.ac-legacy table#kv-mem-table {{ display: table; }}
''',
    'sampling-params': '''
.ac-legacy #dice .rolls span.rare { color: var(--panel); }
''',
    'speculative-decoding': f'''
.ac-legacy #sd-demo .tok.draft {{ background: {TINT_C2}; color: {INK_C2}; }}
.ac-legacy #sd-demo .tok.ok {{ background: {TINT_C3}; color: {INK_C3}; }}
.ac-legacy #sd-demo .tok.no {{ background: {TINT_CUT}; }}
.ac-legacy #sd-demo .tok.fix {{ background: {TINT_C1}; }}
.ac-legacy #sd-demo .tok.from-draft {{ background: color-mix(in srgb, var(--c3) 7%, var(--panel)); }}
.ac-legacy #sd-demo .tok.from-target {{ background: color-mix(in srgb, var(--c1) 7%, var(--panel)); }}
.ac-legacy table.vtab td.d {{ background: {TINT_C2}; color: {INK_C2}; }}
.ac-legacy table.vtab td.t {{ background: {TINT_C1}; }}
.ac-legacy table.vtab td.y {{ background: {TINT_C3}; color: {INK_C3}; }}
.ac-legacy table.vtab td.n {{ background: {TINT_CUT}; }}
/* 原樣保留的驗證對照表：補回舊共用樣式的格線與表頭底色，並撐滿寬度 */
.ac-legacy table.vtab {{ display: table; width: 100%; border-collapse: collapse; margin: 16px 0; }}
.ac-legacy table.vtab th, .ac-legacy table.vtab td {{ border: 1px solid var(--grid); }}
.ac-legacy table.vtab th {{ background: var(--chip-bg); }}
''',
    'llm-observability': '''
.ac-legacy #tc button.tc-case.on { color: var(--panel); }
.ac-legacy #tc .tc-row.bad .tc-step, .ac-legacy #tc .tc-row.key .tc-step { color: var(--panel); }
.ac-legacy .layer { color: var(--panel); }
''',
    'lora-basics': '''
.ac-legacy .steps li::before { color: var(--panel); }
''',
}

CODE_LANG = {
    'ollama-vs-vllm': {1: 'bash'},           # llama-server 啟動指令
    'speculative-decoding': {1: 'text', 7: 'bash'},   # 第 1 個是公式；第 7 個是 shell 的 for 迴圈
    'llm-observability': {4: 'text'},        # PromQL
}

SCRIPT_TEXT = set()
