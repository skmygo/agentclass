---
title: "RAG：讓模型先翻手冊再回答"
summary: "一份虛構貓咪咖啡廳的繁中手冊：沒 RAG 它自信地編出 Wi-Fi 密碼，有 RAG 7 題全對、範圍外的問題會說「手冊裡沒有寫」。切段→向量→檢索→生成→評測，每一步都量化。"
video: https://youtu.be/2DDSvqyZmG0
legacy_lab:
  path: content/llm-apps/rag-zh/rag-zh_ext.py
  kind: external
  note: "這份 notebook 寫死了舊版網站自架的 LLM 閘道（LiteLLM gateway）網址與一把教學用金鑰；那個閘道不保證繼續提供，呼叫模型的格子可能失敗。要自己跑，請把 notebook 開頭的 `BASE_URL`、`API_KEY` 換成你自己的 OpenAI 相容端點（例如自架的 LiteLLM）。不呼叫模型的格子不受影響。"
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/rag-zh（tag legacy-2026-12-10）轉換而來。 -->

LLM 什麼都懂一點，唯獨**不懂你的資料**。問它你店裡的 Wi-Fi 密碼，它不會說不知道——它會**自信地編一個**。RAG 的解法很樸素：回答前先從你的資料找出最相關的幾段，貼進提示詞，再請模型只根據這些回答。下面是一間虛構的貓咪咖啡廳，切換開關看差別（內容是 notebook 的實測紀錄）：

<ac-legacy>
<div class="hero-demo" id="rg-demo">
  <div class="qs" id="rg-qs"></div>
  <div class="sw"><span>RAG</span><div class="tog" id="rg-tog" role="switch" aria-checked="false" tabindex="0"></div><span id="rg-state">關——模型只靠自己</span></div>
  <div class="ctx" id="rg-ctx"></div>
  <div class="ans" id="rg-ans"></div>
</div>
</ac-legacy>

<ac-callout type="note">

資料是一份十小節的繁體中文店務手冊；向量用第 1 課 gateway 的 `qwen3-embedding-0.6b`，索引用上一課的記憶體 Qdrant，生成用 `nemotron-3.5-lightning`。notebook 從切段到評測每一步都量化。

</ac-callout>

## 01 · 先看它怎麼瞎掰，再決定怎麼切

notebook 第一格就問「Wi-Fi 密碼是多少？」——模型會給一個煞有介事的密碼（實測拿過 `sakura2024`、`camelliahouse`），問「哪隻貓最怕生」要嘛發明一隻叫「豆漿」的貓、要嘛打太極說每隻貓都有個性。這不是模型壞，是它**沒有你的資料**。

RAG 的第一個設計決策是**怎麼切**：切太大帶進無關內容，切太小失去上下文。這份手冊結構乾淨，用最自然的切法——一個 `##` 小標＝一段，切出 10 段、每段 59–91 字：

```python
def chunk_by_heading(text):
    chunks = []
    for block in text.split("\n## ")[1:]:            # [0] 是 # 大標，不算一段
        lines = [ln.strip() for ln in block.strip().splitlines()]
        chunks.append({"title": lines[0], "text": "## " + "\n".join(lines)})
    return chunks
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-zh/rag-zh_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：瞎掰現場、切段</a>

## 02 · 十段變十個向量，問題也走同一條路

十段文字**一次 API 呼叫**批次變成 1024 維向量（`input` 給整個 list），存進記憶體 Qdrant，payload 放原文與標題——檢索回來要貼進提示詞的是**文字**，向量只是索引。問題也經過**同一個** embedding 模型變向量，問 Qdrant 最近的 `top_k` 段。

看 score 的**落差**：「哪一隻貓最怕生？」命中「店貓介紹：煤球」0.53，但另兩隻貓的段落也有 0.51——三段都在講貓，檢索分不太開，**靠模型讀內文判斷**；「Wi-Fi 密碼」則是 0.70 對 0.31，一段獨大。notebook 有輸入框與 `top_k` 拉桿，多試幾個問題感受分數的意義。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-zh/rag-zh_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣–4️⃣ 節：入庫、互動檢索</a>

## 03 · 三條規矩，少一條都不行

```python
SYSTEM_RAG = (
    "你是山茶屋貓咪咖啡廳的店員。只能根據下面的「參考資料」回答顧客問題，"
    "資料裡沒有的就說「手冊裡沒有寫」，不要編造。用繁體中文簡短回答。\n\n參考資料：\n{context}"
)
context = "\n\n".join(f"[{i+1}] {h.payload['text']}" for i, h in enumerate(hits))
```

**只根據參考資料**、**沒有就說沒寫**、**不要編造**——少了它們，模型會把參考資料和自己的想像混著講。notebook 的 `answer(question, use_rag=True/False)` 一個開關切換兩種模式，並排顯示同一題的兩個回答。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-zh/rag-zh_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：提示詞、並排對照</a>

## 04 · 數字說話，以及「會說不知道」才是好 RAG

一個例子不算證據。7 題有標準答案的問題，每題用一個關鍵字判斷答對與否，兩種模式各跑一輪。實測多次：**沒 RAG 只矇對 0–2 題**（例如「可以帶狗嗎」偶爾猜中「禁止」），**有 RAG 7 題全對**。這種關鍵字命中是最陽春的評測，但它便宜、客觀——每次動了切段、`top_k`、提示詞，都該重跑。

| 問題 | 沒 RAG（實測節錄） | 有 RAG |
|---|---|---|
| Wi-Fi 密碼是多少？ | ❌ 山茶屋的 Wi-Fi 密碼是：sakura2024 | ✅ meow2026 |
| 山茶屋週日幾點打烊？ | ❌ 週日 18:00 打烊 | ✅ 21:00 |
| 領養一隻貓要多少錢？ | ❌ 約新臺幣 2,000\~5,000 元，已包含疫苗… | ✅ 1500 元 |
| 你們有賣牛排嗎？（手冊沒有） | 沒有販售牛排（矇對，但無從分辨是知道還是猜） | ✅ 手冊裡沒有寫（檢索分數全部 &lt; 0.4） |

最後一列是 RAG 最被低估的價值：檢索永遠會回最近的幾段（哪怕都不相關），但提示詞的規矩讓模型老實說沒寫，而不是拿不相關的段落硬湊。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-zh/rag-zh_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣–7️⃣ 節：評測表、長條圖、範圍外問題</a>

## 05 · 拉一條線：哪些問題該在送出前擋下

前面的分數有個規律：手冊有寫的題，排第一那段的分數比較高；手冊沒寫的牛排，三段全部低於 0.4。假設你要在兩種做法裡選一個：只靠提示詞的規矩，或是再加一道保險——設一條線，分數低於這條線的段落不送給模型，一段都不剩就直接回「手冊裡沒有寫」。

下面用開頭那四題的實測分數試試看。先猜手冊有寫的三題裡，哪一題最先被誤擋（明明有寫卻被擋下），再拉線，看四題各自送出哪幾段、哪一題被擋下。

<ac-widget src="./widgets/line.js" title="拉一條線：分數低於線的段落不送給模型" height="900">

這是一個可以拉動的試算，需要 JavaScript 才能操作。它用開頭互動的實測分數，假設「低於線的段落不送、一段都不剩就直接回『手冊裡沒有寫』」（簡化的示意，不是實測的回答）：

- 四題排第一那段的分數：Wi-Fi 密碼 0.70、最怕生的貓 0.53、領養費用 0.72、牛排（手冊沒寫）0.37。
- 線在 0.37 以下：一題都擋不到，牛排照樣有段落送進去，只靠提示詞的規矩。
- 線在 0.38 到 0.53 之間：有寫的三題都送得進去，牛排被擋下。
- 線超過 0.53：「哪一隻貓最怕生？」也被擋掉，明明手冊有寫卻回「手冊裡沒有寫」；超過 0.70、0.72 再擋掉 Wi-Fi 和領養。
- 四題只是四個例子，正式用之前要多加幾題手冊有寫和沒寫的問題重跑評測。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-zh/rag-zh_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 06 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你要把公司的產品 FAQ（Markdown，每個問題一個 `##` 小標）做成 RAG 知識庫。切段應該怎麼切？",
   "options": [
    "整份文件當一段，反正模型的 context 夠大",
    "每個句子切一段，段越小檢索越精準",
    "一個 `##` 小標切一段，跟著文件既有的結構走",
    "固定每 100 字切一段，長度一致比較好處理"
   ],
   "answer": 2,
   "explain": "切段要在「太大帶進無關內容、太小失去上下文」之間取捨，文件結構乾淨時最自然的切法就是跟著小標——本課的手冊就是這樣切出 10 段、每段 59–91 字。A 讓檢索失去意義（永遠整份都命中），提示詞塞滿無關內容；B 切太小會失去上下文——「牠對雞肉凍乾沒有抵抗力」單獨一句，誰也不知道「牠」是麻糬；D 會把小節攔腰切斷，一段的前後文被拆散在兩個 chunk 裡。"
  },
  {
   "type": "single",
   "q": "你問「你們有賣牛排嗎？」（手冊裡完全沒有），檢索卻照樣回來 3 段，而且全是不相干的內容。這代表什麼？",
   "options": [
    "embedding 模型不擅長繁體中文，向量算歪了",
    "`top_k` 設太大，把不相關的段落也撈了進來",
    "入庫時 payload 跟向量對錯了位",
    "檢索沒壞——它永遠回最近的 `top_k` 段；資料裡沒有相關內容時，訊號是分數全部偏低"
   ],
   "answer": 3,
   "code": "檢索回來的段落（top_k=3）：\n店貓介紹：麻糬（0.37）、店貓介紹：奶蓋（0.35）、入場規定（0.32）",
   "explain": "檢索是「最近鄰」查詢，哪怕全部不相關也照樣回 `top_k` 段——範圍外問題的訊號不是「回不回」，是分數全部偏低（實測範圍內 top-1 至少 0.46，牛排最高只有 0.37）。所以要靠提示詞的「沒有就說沒寫」或分數門檻來擋。A 不成立：同一個模型把範圍內的問題都命中了（Wi-Fi 0.70）；B 搞混了——`top_k=3` 回 3 段是設計不是 bug，調小照樣回不相關的；C 的話範圍內的問題也會亂掉，但評測是 7 題全對。"
  },
  {
   "type": "single",
   "q": "同事的 RAG 客服檢索一切正常，但回答會混入手冊裡根本沒有的內容。最可能的原因是？",
   "options": [
    "提示詞少了「只根據參考資料、沒有就說沒寫、不要編造」的規矩，模型把資料和自己的常識混著講",
    "檢索抓錯段落，模型只好瞎掰",
    "模型太小，換 550B 的大模型就不會編了",
    "`top_k` 太小，漏掉了講菜單的段落"
   ],
   "answer": 0,
   "code": "問：你們有賣牛排嗎？\n答：目前菜單主要提供飲品和少量貓友好點心，未列有牛排。\n（手冊從頭到尾沒提過菜單內容——「飲品和點心」是模型自己腦補的）",
   "explain": "這正是實驗場裡那道挑戰題（刪掉「手冊裡沒有寫」那句，看牛排問題怎麼答）的實測結果：模型從「咖啡廳」自行腦補菜單，講得很像真的。修法是把三條規矩加回 system prompt——少一條都不行。B 症狀相似但題目已說檢索正常；C 搞錯層次——編造不是能力問題，是沒有被禁止，大模型一樣混著講；D 撈不到不存在的東西，手冊裡根本沒有菜單段落。"
  },
  {
   "type": "single",
   "q": "你把切段方式從「`##` 小標一段」改成固定 200 字一段，想知道整體有沒有變差。最佳做法是？",
   "options": [
    "挑「Wi-Fi 密碼」問一次，答對就算沒變差",
    "用一組有標準答案的問題做關鍵字命中評測，改動前後各跑一輪比較",
    "看檢索 top-1 分數的平均有沒有變高，分數高＝答得好",
    "直接上線，觀察有沒有使用者抱怨"
   ],
   "answer": 1,
   "explain": "關鍵字命中評測陽春但便宜、客觀、可重複——每次動了切段、`top_k`、提示詞都重跑一輪，課裡那 7 題就是幹這個用的。A 是一個例子不算證據，別題可能默默壞掉；C 分數只是檢索訊號，不等於答案正確（三隻貓 0.53／0.51／0.51 分不開時是靠模型讀內文救回來的），而且切段變了分數本來就會變、不可比；D 等於拿使用者當測試，發現時已經晚了。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 下一課（壓軸）：[RAG 變成 AI 的工具：LiteLLM × FastMCP × Qdrant](../rag-mcp-agent/)
