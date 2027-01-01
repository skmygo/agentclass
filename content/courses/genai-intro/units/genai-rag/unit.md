---
title: "RAG 與向量資料庫：先查再答"
summary: "沒給手冊，模型一本正經教你把咖啡機「裝滿咖啡液體」；給了手冊，句句有據——先查再答的全部數學，就是第 1 課那個 cosine。"
video: https://youtu.be/768XfMSREV8
legacy_lab:
  path: content/genai-intro/genai-rag/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-rag（tag legacy-2026-12-10）轉換而來。 -->

同一個模型、同一個問題、同一個 temperature=0——唯一的差別是**有沒有先查手冊**。下面是真實紀錄：一份模型絕不可能背過的虛構咖啡機手冊，四個問題，紅色是它**編出來**的、綠色是**手冊裡真有**的。點問題切換：

<ac-legacy>
<div class="hero-demo" id="rag-demo">
  <div class="picks" id="rag-picks"></div>
  <div class="cols" id="rag-cols"></div>
  <div class="verdict" id="rag-verdict"></div>
  <div class="src">實測紀錄（qwen3.5-2b，temperature=0，2026-08）；「拿鐵大師 LM-500」手冊為本課虛構教材。</div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。手冊 12 段的**真向量**已打包在裡面，檢索是現場算的——玩壞了重新開啟就復原。

</ac-callout>

## 01 · RAG：先檢索，再生成

<ac-callout type="key" title="一句話重點">

RAG ＝ 回答前先從你的資料庫**檢索**相關段落、塞進 prompt 再生成——企業落地最常見的 LLM 架構。

</ac-callout>

開場那四組對照值得各看一眼，它們是三種不同的失敗：

| 問題 | 無 RAG 發生了什麼 |
|---|---|
| Q1 首次使用／Q2 除垢 | **整套流程都是編的**（裝咖啡液體、倒白醋跑 15–30 分鐘）——語氣自信、格式漂亮，全錯。這叫**幻覺**。 |
| Q3 磨太細 | 咖啡通識大多講對了——但答不出「防堵塞保護自動停機」這種**只在你手冊裡**的規格。 |
| Q4 保固 | 「2 年」矇對了（常見值），細節全編——**矇對的和編造的長得一模一樣**，你無法分辨哪句可信。 |

模型的知識來自訓練語料：有截止日期、沒看過你的私有資料、記憶又是模糊的統計。要它回答「你家的事」，就得把資料**在提問當下**遞給它——這就是 RAG 解的問題。有 RAG 的版本不只答對，還會**指出處**（「根據手冊段落【段落 3】…」），答不了的說「手冊中沒有提到」——可信度是這樣來的。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-rag/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 並排讀四組對照的完整回答</a>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-rag/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 親手跑一次真向量檢索</a>

## 02 · 向量資料庫：存 embedding、查最近鄰

<ac-callout type="key" title="一句話重點">

向量資料庫（Chroma、Qdrant…）專門存 **embedding 向量**、做高速的「誰跟它最像」查詢——RAG 的檢索層。

</ac-callout>

第 1 課你算過 cosine 最近鄰；文件只有 12 段時用 numpy 就夠（實驗場 1️⃣ 正是這樣做的）。但文件變成十萬段，就需要專門的資料庫：建索引加速查詢、管理增刪、存 metadata。入門首選 `chromadb`——兩行就能開始，內建預設 embedding 模型：

```python
import chromadb

client = chromadb.Client()
manual = client.create_collection("lm500-manual")
manual.add(
    documents=chunks,                       # 12 段手冊文字
    ids=[f"c{i}" for i in range(len(chunks))],
)                                           # 自動算好 embedding 存起來

hits = manual.query(
    query_texts=["除垢燈亮了該怎麼處理？"],
    n_results=3,                            # top-3
)
print(hits["documents"][0])                 # 檢索到的段落
```

正式環境常見 **Qdrant**（獨立服務、支援過濾與分片）——本站 [llm-apps 系列的 Qdrant 課](../../llm-apps/qdrant-basics/)有完整實作，學完這課想動真格的可以接著上。

## 03 · 拆開管線：沒有魔法，只有五步

檢索到的段落是怎麼「進到」模型的？答案樸素到令人安心：**貼進 prompt**。

| 步驟 | 做什麼 | 本課對應 |
|---|---|---|
| 1 切塊 chunking | 文件切成段，一段講一件事 | 手冊 12 段 |
| 2 向量化 embed | 每段算 embedding 存入向量庫 | jina-embed 1024 維 |
| 3 檢索 retrieve | 問題算向量、cosine 排序取 top-k | 實驗場 1️⃣ |
| 4 組裝 augment | top-k 段落＋規則貼進 prompt | 實驗場 3️⃣ 印給你看 |
| 5 生成 generate | 模型照段落回答、查無則明說 | 實驗場 2️⃣ 的綠卡 |

其中第 4 步的 system prompt 有一句關鍵咒語：<strong>「手冊裡沒有的資訊，要說『手冊中沒有提到』」</strong>——它把模型從「編一個答案」的預設行為扳成「承認查不到」。實驗場 3️⃣ 印出了實測時真正送給模型的完整 prompt，一個字都沒藏。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-rag/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 看組裝好的完整 prompt</a>

## 04 · 進階流派：GraphRAG 與多模態 RAG

<ac-callout type="key" title="一句話重點">

GraphRAG 把文件先建成**知識圖譜**再檢索、多模態 RAG 把**圖片表格**也向量化——都是為了回答「單靠幾段文字接不起來」的問題。

</ac-callout>

基本 RAG 的弱點：問題的答案**散在很多段、要先把關係接起來**時（「這家公司過去三年的策略轉變是什麼？」），top-k 段落各自為政、接不出全貌。**GraphRAG**（微軟開源）先用 LLM 把文件抽成「實體－關係」圖譜＋社群摘要，檢索時沿著圖找、用摘要答全域問題：

```bash
pip install graphrag
graphrag init --root ./my-project        # 建設定
graphrag index --root ./my-project       # 用 LLM 抽實體關係、建圖譜（要花錢，語料大時不便宜）
graphrag query --root ./my-project \
  --method global "這批文件的主要主題是什麼？"
```

**多模態 RAG**則是把「文件」的定義擴大：簡報的圖表、掃描的表格、產品照片也用多模態 embedding 模型向量化，跟文字一起檢索。兩者都屬「知道有這回事」的延伸——先把基本 RAG 做穩，真的撞到牆再升級。想在真環境把 RAG 完整做一遍，本站 [llm-apps 系列的 RAG 課](../../llm-apps/rag-zh/)是下一站。

## 05 · 本課名詞速查卡

發講義用的濃縮版——一個名詞一句話：

- **RAG**：**先檢索再生成**：回答前把相關段落塞進 prompt——企業落地最常見架構，治「編造」與「不知道你家的事」。
- **向量資料庫 Vector DB**：存 embedding、查最近鄰的資料庫（Chroma／Qdrant）——RAG 的檢索層。
- **幻覺 Hallucination**：模型**自信地編造**不存在的事實——RAG＋「查無則明說」規則是最常用的解法。
- **GraphRAG / 多模態 RAG**：融合**知識圖譜**與**圖像表格**的進階檢索——答案散在多處、接得起關係才答得了時用。

## 06 · 六個情境：取幾段、靠什麼擋、能不能收

前面幾節講的事，請 AI 幫你做手冊問答的時候，會變成一個個小判斷：檢索要取回幾段、只取一段什麼問題答不完整、手冊沒寫的事靠什麼擋住編造、怎麼交代 AI 做、附了出處的回答怎麼收、什麼時候才需要 GraphRAG。下面六個情境，每一題先想一下你會怎麼判斷，再點選項，點下去就看得到為什麼；選錯可以直接改選。

<ac-widget src="./widgets/situations.js" title="六個情境，各選一個" height="1400">

（互動載入失敗時的文字版）

1. **檢索取回跟問題最像的 3 段，要不要改成一次取回很多段？** 不一定。排在後面的段落跟問題越來越不像，取夠回答的幾段就好；想確認時請 AI 把取回的每一段列出來看。取越多越好不對，貼進 prompt 的無關內容會變多；只取 1 段也不對，有些答案分在好幾段。
2. **只取 1 段時，「保固期多久」答得出來，「從第一次使用到日常除垢要做哪些事」只答出一部分，代表什麼？** 第二題的答案分在好幾段，只給一段就只接得起一部分，要多取幾段。這不是幻覺：它只回答拿到的段落、其他的明說查不到；手冊也不是沒寫。
3. **問手冊沒寫的事（冰滴咖啡），檢索會交回什麼？靠什麼擋住編造？** 檢索照樣會交回幾段最像但其實無關的段落；擋住編造靠的是 prompt 裡「手冊裡沒有的資訊，要說『手冊中沒有提到』」那條規則。檢索不會交回空的，多取幾段也找不到手冊沒寫的東西。
4. **怎麼請 AI 把產品手冊做成問答機器人？** 請它用 RAG：手冊切成一段講一件事存進向量資料庫，回答只能根據檢索到的段落、要標出處、查無則明說，做完用一題有寫、一題沒寫的問題各跑一次給你看。只叫它小心不要亂講擋不住編造；只說「存進去、做好告訴我」，你不知道該看哪裡。
5. **回答附了「根據手冊【段落 3】」，怎麼決定能不能信？** 打開那一段對一下，步驟是不是真的有寫、有沒有多出段落裡沒有的東西。語氣篤定、格式整齊不算數；再答一次一樣，只代表穩定。
6. **「除垢燈亮了怎麼辦」和「三年來的會議紀錄裡策略怎麼轉變」，哪一個才值得考慮 GraphRAG？** 後者：答案散在很多份紀錄、要先接起關係。前者查到一段就答得了，基本 RAG 就夠；GraphRAG 建圖譜不便宜，先把基本 RAG 做穩。

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-rag/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 的實驗區開工</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "公司要做內部規章問答機器人，試用時發現模型常把規定講錯、還講得很有自信。要讓回答可信，最該做的是？",
   "options": [
    "在 prompt 加一句「請不要幻覺、不確定就不要亂講」",
    "建 RAG：規章切塊入向量庫，回答時檢索相關段落塞進 prompt，並規定「只能根據段落回答、查無則明說」",
    "把全部規章每次都整份塞進 prompt——上下文窗夠大就好",
    "用公司規章微調（fine-tune）模型，把知識練進參數裡"
   ],
   "answer": 1,
   "explain": "可信要靠「有據」：RAG 讓每個回答都建立在當下檢索到的原文上，能指出處、能說查無，規章改了重新入庫即可——這正是它成為企業標配的原因。A 只是求它，擋不住本課 hero 那種自信編造（模型不知道自己在編）；C 短期可行但貴又慢，而且塞進大量無關條文會稀釋重點、答錯率反而上升（第 1 課的 context window 教訓）；D 成本高、更新慢（規章一改就要重練），而且微調改的是「行為風格」，對「精確記住條文」並不可靠——知識類需求先 RAG，是業界的預設順序。"
  },
  {
   "type": "single",
   "q": "同事看了無 RAG 的實測回答（節錄如下），說：「你看，連保固 2 年都答對了，模型本來就會，不用做 RAG。」他哪裡看錯了？",
   "options": [
    "沒看錯——答對了就是會，RAG 是多餘的工程",
    "模型偷偷上網查了手冊，所以才答對 2 年",
    "「2 年」是矇的（保固常見值），「合約」「水質過鹹」「強光直射」全是手冊沒有的編造——矇對與編造混在同一段裡無法分辨，這正是需要 RAG 的證據",
    "問題出在 temperature 沒設 0，設了就不會編"
   ],
   "answer": 2,
   "code": "根據我們與您的合約，「拿鐵大師 LM-500」的保固期為 2 年。\n若發生非人為因素（如電源斷電、水質過鹹、使用不當）造成的損壞，\n我們將提供免費維修或更換零件服務。……\n【外部損傷】：例如機身被撞擊、受潮、或受到強光直射。",
   "explain": "這段是實測紀錄：手冊只寫「2 年保固；人為損壞、摔落、未除垢的水垢堵塞不保固」——回答裡的「合約」「電源斷電」「水質過鹹」「強光直射」通通是生成的。危險不在錯，在**對錯混在一起且語氣一致**：使用者沒有手冊可對照，只能全信或全疑。B 無中生有，這個模型沒有上網能力，答對是因為「2 年」是家電保固的高頻值；D 是常見誤解——這次實測本來就是 temperature=0，決定性抽樣只是讓輸出穩定，**穩定地編造**還是編造。A 的結論建立在「恰好抽對的一個字」上。正解是讓回答有出處：RAG。"
  },
  {
   "type": "single",
   "q": "你把公司 200 頁的產品手冊做成 RAG，但偷懶把「整份 PDF 抽出來的全部文字」當成一個 chunk 存進向量庫。會發生什麼事、該怎麼切才對？",
   "options": [
    "沒問題——反正檢索一定會命中這個唯一的 chunk，資訊也最完整",
    "每次檢索都只會回同一大塊，整份手冊塞爆 prompt、重點被稀釋；應該按章節／段落切塊，一塊講一件事，檢索才有解析度",
    "向量資料庫會自動把大 chunk 切好，不用自己處理",
    "問題只在速度：一個 chunk 查起來比較慢，多切幾塊查得快"
   ],
   "answer": 1,
   "explain": "切塊（chunking）決定檢索的「解析度」：一個 chunk＝一次只能整塊給。全文一塊時，任何問題都命中同一塊，等於退化成「每次把整份手冊塞進 prompt」——token 爆炸、無關內容稀釋重點，而且一個向量要代表 200 頁的語意，跟任何具體問題的相似度都變得模糊。本課手冊切成 12 段、一段講一件事，Q2 檢索才能精準地把「除垢」那段排到 0.7；這是 A 想不到的代價。C 過度信任工具——切塊策略（大小、重疊、按語意或章節）是你要做的設計決策，庫只存你給的東西；D 搞錯了主要傷害，慢是小事，答不準才是大事。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 主線完 · 下一步：進階補充：[補充 A：進階 RAG——父子檢索、混合搜尋與 Rerank](../genai-rag-advanced/)
