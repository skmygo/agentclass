---
title: "Qdrant：向量資料庫，記憶體裡就能跑"
summary: "一行 QdrantClient(\":memory:\") 起一個完整的向量資料庫。用人看得懂的 3 維口味向量玩最近鄰、過濾、三種距離，再換成真的 1024 維 embedding 用自然語言查菜單。"
video: https://youtu.be/G0Nm5rbhAbY
legacy_lab:
  path: content/llm-apps/qdrant-basics/qdrant-basics_ext.py
  kind: external
  note: "這份 notebook 寫死了舊版網站自架的 LLM 閘道（LiteLLM gateway）網址與一把教學用金鑰；那個閘道不保證繼續提供，呼叫模型的格子可能失敗。要自己跑，請把 notebook 開頭的 `BASE_URL`、`API_KEY` 換成你自己的 OpenAI 相容端點（例如自架的 LiteLLM）。不呼叫模型的格子不受影響。"
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/qdrant-basics（tag legacy-2026-12-10）轉換而來。 -->

一般資料庫回答「**等於**什麼」：`WHERE name = '紅茶'`。向量資料庫回答「**最像**什麼」：給一個向量，找出最近的幾筆。RAG、推薦、語意搜尋的核心都是這個問題。先用人看得懂的 3 維「口味向量」體會一下——拉桿組出你想吃的口味，看它推薦什麼：

<ac-legacy>
<div class="hero-demo" id="vq-demo">
  <div class="ctrls">
    <label>sweet 甜 <span id="vq-sw-v">0.20</span><input type="range" id="vq-sw" min="0" max="1" step="0.05" value="0.2"></label>
    <label>sour 酸 <span id="vq-so-v">0.70</span><input type="range" id="vq-so" min="0" max="1" step="0.05" value="0.7"></label>
    <label>spicy 辣 <span id="vq-sp-v">0.90</span><input type="range" id="vq-sp" min="0" max="1" step="0.05" value="0.9"></label>
  </div>
  <div class="opts">
    <label><input type="checkbox" id="vq-drink"> 只看飲料（payload 過濾）</label>
    <span style="color:var(--ink-soft)">距離：Cosine（只看方向）</span>
  </div>
  <svg id="vq-svg" viewBox="0 0 520 300" role="img" aria-label="taste space"></svg>
  <div class="top" id="vq-top"></div>
</div>
</ac-legacy>

<ac-callout type="note">

notebook 裡這八道菜會真的存進 Qdrant——`QdrantClient(":memory:")` 一行起一個完整的向量資料庫，API 跟正式伺服器一模一樣；最後一節再把口味向量換成真的 embedding。

</ac-callout>

## 01 · Collection、Point、Upsert

```python
from qdrant_client import QdrantClient
from qdrant_client.models import VectorParams, Distance, PointStruct

qdrant = QdrantClient(":memory:")                      # 整個資料庫在記憶體裡
qdrant.create_collection("dishes",
    vectors_config=VectorParams(size=3, distance=Distance.COSINE))   # 幾維、什麼距離
qdrant.upsert("dishes", points=[
    PointStruct(id=0, vector=[0.9, 0.1, 0.0], payload={"name": "珍珠奶茶", "kind": "drink", "price": 60}),
    ...
])
hits = qdrant.query_points("dishes", query=[0.2, 0.7, 0.9], limit=3).points   # 最近的 3 個
```

**Collection** 是一張表，建立時就要說定向量幾維、用什麼距離；**Point** 是一筆資料＝ `id`＋`vector`＋`payload`（任意 JSON，放原始資訊）；**Upsert** 寫入、同 id 覆蓋。查詢用 `query_points`，每個命中帶 `score`（Cosine 模式 1.0＝方向完全相同）。實測查「酸辣」`[0.2, 0.7, 0.9]`：酸辣粉 0.995、泰式酸辣湯 0.982、麻辣鍋 0.898。把 `":memory:"` 換成 `"http://localhost:6333"` 就是連正式伺服器，其他一個字不用改。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/qdrant-basics/qdrant-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–3️⃣ 節：口味向量、建庫、拉桿查詢</a>

## 02 · 相似度＋條件同時成立；三種「像」的算法

「我想喝酸酸辣辣的**飲料**」——向量負責酸辣，payload 過濾負責飲料：`query_filter=Filter(must=[FieldCondition(key="kind", match=MatchValue(value="drink"))])`。Qdrant 是**先篩再排**，不是撈前 k 名再丟掉不合的（那樣可能一筆都不剩）。實測結果：檸檬紅茶 0.60、蜂蜜檸檬 0.50、珍珠奶茶 0.24——沒有飲料真的辣，所以分數都不高，但在「飲料」子集合裡檸檬紅茶確實最接近。**分數是相對的，門檻要看資料**。

| distance | 怎麼算 | 查「酸辣」的前 3（實測） |
|---|---|---|
| Cosine | 只看方向、不看長度（文字 embedding 幾乎都用它） | 酸辣粉 0.995 → 泰式酸辣湯 0.982 → 麻辣鍋 0.898 |
| Euclid | 直線距離，**越小越近** | 酸辣粉 0.141 → 泰式酸辣湯 0.224 → 麻辣鍋 0.512 |
| Dot | 內積；向量都正規化成長度 1 時等於 Cosine | 酸辣粉 1.23 → 泰式酸辣湯 1.23 → 麻辣鍋 1.02 |

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/qdrant-basics/qdrant-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣–5️⃣ 節：Filter、Range、三種度量並排</a>

## 03 · 用自然語言查菜單

口味向量是手填的，真實應用的向量來自 embedding 模型。用第 1 課的 gateway 呼叫 `qwen3-embedding-0.6b`，八道菜的**名字**各變成 1024 維向量，存進一個新 collection（`size=1024`）。查詢也要先經過**同一個**模型變成向量，再丟給 Qdrant。沒有任何關鍵字比對——實測：

| 查詢 | top-3（score） |
|---|---|
| 想喝冰冰甜甜的飲料 | 珍珠奶茶 0.59 → 檸檬紅茶 0.56 → 泰式酸辣湯 0.49 |
| 辣的湯 | 泰式酸辣湯 0.78 → 麻辣鍋 0.70 → 檸檬紅茶 0.61 |
| 飯後甜點 | 焦糖布丁 0.65 → 檸檬紅茶 0.62 → 麻辣鍋 0.61 |

注意尺度變了：真實 embedding 的「相關」大約 0.5–0.8，「不相關」也有 0.3–0.5，不像口味向量那麼極端。做 RAG 時門檻要用自己的資料實測。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/qdrant-basics/qdrant-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：真 embedding、打你自己的句子</a>

## 04 · 選哪個、代表什麼、能不能收

前面三節講了向量資料庫找「最像」、條件過濾怎麼跟相似度一起用、真 embedding 的分數尺度。下面十張情境卡把它們拿來用：每張選一個你認為對的，選了馬上看到為什麼；選錯可以再選。

<ac-widget src="./widgets/judge.js" title="十張情境卡：先判斷，再看為什麼" height="480">

這裡是十張可以點選的情境卡，需要 JavaScript 才能操作。十個情境與答案：依訂單編號找一筆訂單是「等於」的問題，交給一般資料庫；一句「想吃暖暖的、有點辣的」要找最接近的菜，才交給向量資料庫。加兩道新菜要給還沒用過的 id，因為同 id 會覆蓋原本那道菜。真 embedding 的菜單要回答「100 元以內」，價格放進 payload、查詢時用過濾，向量只負責像不像。之後加的新菜，要用當初建庫的同一個模型算向量，查詢也一樣。查「想喝冰冰甜甜的飲料」第一名是名字裡沒有這些字的珍珠奶茶，代表比的是意思，不是字面。口味向量第一名 0.995、真 embedding 第一名 0.78，是兩種向量的分數尺度不同，不能直接比。加上「只看飲料」後分數變低是正常的：飲料裡本來就沒有真的辣的，第一名仍是飲料裡最接近的。加了新菜，要用口味很接近它的查詢去查、看它出現在前幾名，才算確認。要收「150 元以內的食物」這種結果，每一筆都要附上 payload 裡的類別和價格，而且都合條件、照分數排。改成連正式伺服器後，要看同一句查詢在正式伺服器上得到和原本一樣的前幾名與分數。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/qdrant-basics/qdrant-basics_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 05 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你用 `QdrantClient(\":memory:\")` 把菜單搜尋的雛形做完了，現在要上正式環境，Qdrant 伺服器已經用 Docker 起好。程式該怎麼改？",
   "options": [
    "把查詢程式改寫成伺服器版的 API——記憶體模式只是模擬，介面不一樣",
    "把 `\":memory:\"` 換成 `\"http://localhost:6333\"`，其他程式一個字不用改",
    "先把記憶體裡的資料匯出成 JSON，逐筆轉成伺服器格式再匯入",
    "不用改——`\":memory:\"` 在正式環境也能用，把機器記憶體加大就好"
   ],
   "answer": 1,
   "explain": "記憶體模式的賣點就是 API 跟正式伺服器一模一樣——換掉連線字串那一行，建庫、upsert、查詢的程式原封不動重跑一次就上線。A 是誤解，不存在「兩套 API」；C 多此一舉，沒有什麼「伺服器格式」要轉，重跑 upsert 就是匯入；D 有致命副作用：記憶體模式的資料活在 Python 行程裡，行程一結束就消失，只適合學習、測試、demo。"
  },
  {
   "type": "single",
   "q": "使用者要「酸酸辣辣的**飲料**」。八道菜已經存在 `dishes` collection，payload 裡有 `kind` 欄位。最佳做法是？",
   "options": [
    "查詢時多撈一點（`limit=10`），拿回來後自己把不是 drink 的丟掉",
    "先把所有 `kind == \"drink\"` 的點撈出來，自己用 numpy 算 cosine 排序",
    "飲料和食物分成兩個 collection，要查哪類就查哪個庫",
    "`query_points` 時同時給 `query_filter`（`must` 裡放 `kind == \"drink\"` 的條件）——向量管口味、過濾管類別"
   ],
   "answer": 3,
   "explain": "向量負責「像不像」、payload 過濾負責「是不是」，而且 Qdrant 是先篩再排——在飲料子集合裡找最接近酸辣的。實測第一名是檸檬紅茶 0.60：沒有飲料真的辣，分數不高，但確實是子集合裡最近的。A 正是「先排再篩」的陷阱：酸辣的前三名（0.995／0.982／0.898）全是食物，撈回來一過濾可能一筆不剩；B 做得到，但把向量資料庫的本職（算距離、排序）搬回自己手上，資料一多就慢；C 能動但有副作用——類別一多 collection 就爆增，跨類別查詢還得自己合併。"
  },
  {
   "type": "single",
   "q": "你把 collection 改用 `Distance.EUCLID` 重建，同樣查「酸辣」。Cosine 時酸辣粉是 0.995，現在只剩 0.141——資料壞了嗎？",
   "options": [
    "沒壞：Euclid 的 score 是「距離」，越小越近，0.141 正代表最近——排序跟 Cosine 一致",
    "upsert 時向量存壞了，重新 upsert 一次就會恢復",
    "查詢向量忘了正規化成長度 1，分數被壓低了",
    "Euclid 的分數要自己換算成 0–1 才能跟 Cosine 比，0.141 換算後就是 0.99"
   ],
   "answer": 0,
   "code": "query = [0.2, 0.7, 0.9]\n酸辣粉 (0.141) → 泰式酸辣湯 (0.224) → 麻辣鍋 (0.512)",
   "explain": "建 collection 時選的 `distance` 決定 score 的意義：Cosine 是相似度（1 ＝ 同方向）、Euclid 是直線距離（0 ＝ 同一點、**越小越近**）。排序一致、數字方向相反，完全正常。B 症狀不符——向量存壞的話排序也會亂，這裡前三名跟 Cosine 一模一樣；C 想到別的度量去了——正規化是 Dot 的事（向量都正規化成長度 1 時 Dot ＝ Cosine），解釋不了這個數字；D 沒有這種換算，把不同度量的分數拿來互比本身就是誤用。"
  },
  {
   "type": "single",
   "q": "你的 `dishes_real` 是用 `qwen3-embedding-0.6b`（1024 維）建的。改用 `nemotron-3-embed-1b` 算查詢向量，一查就炸。最可能的原因與正確修法是？",
   "options": [
    "記憶體模式不支援 2048 維的大向量——連正式伺服器就不會炸",
    "查詢向量截掉後半、留前 1024 維，維度就對上了",
    "新模型回 2048 維、collection 是 1024 維；要換 embedding 模型，就得用新模型把整個 collection 重建，查詢也全走新模型",
    "維度不合沒錯——換一個同樣輸出 1024 維的模型來算查詢向量，就能繼續用舊的 collection"
   ],
   "answer": 2,
   "code": "ValueError: shapes (8,1024) and (2048,) not aligned",
   "explain": "維度對不上只是最先炸出來的症狀（正式伺服器一樣擋，回 400 `Wrong input: Vector dimension error`）。根本原因是：**索引用哪個模型，查詢就必須用同一個模型**——不同模型的座標軸意義完全不同。B 截斷後查得動，但距離毫無意義；D 是最危險的陷阱：就算維度剛好相同，兩個模型的向量空間也對不起來，查出來的「最近鄰」等於亂數；A 方向錯了，這不是記憶體模式的限制。換模型的正確代價，就是整個 collection 用新模型重新 embedding 重建。"
  },
  {
   "type": "single",
   "q": "你把真 embedding 的菜單搜尋接進客服機器人，想設一個 score 門檻把「不相關」的結果擋掉。最佳做法是？",
   "options": [
    "設 0.9——Cosine 滿分是 1.0，低於 0.9 就當不相關",
    "拿自己的資料實測：分別看「相關」與「不相關」查詢的分數分佈，把門檻定在兩群之間",
    "不設門檻，永遠取 top-3——排序對了就好",
    "改用 Euclid 距離，用「距離」設門檻比「相似度」直覺"
   ],
   "answer": 1,
   "explain": "分數尺度跟資料、模型綁在一起：本課實測「相關」約 0.5–0.8、「不相關」也有 0.3–0.5，門檻只能從自己的分數分佈量出來。A 會把所有結果全部擋掉——實測最高分也才 0.78；C 能動但有副作用：庫裡根本沒有相關內容時，top-3 照樣把不相關的端出來（「飯後甜點」的第三名是麻辣鍋 0.61）；D 換度量只是換一把尺，尺度一樣要實測，而且文字 embedding 幾乎都用 Cosine。"
  }
 ]
}
</script>
</ac-quiz>
