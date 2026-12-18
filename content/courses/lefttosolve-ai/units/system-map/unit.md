---
title: 系統地圖：Left to Solve 有哪些東西
summary: 一題從題庫出發，經過派題台、AI、Lean 檢查器，最後在 PR 佇列排隊合併。再看懂五種題目、拆解樹與 LTS Wiki。
duration: 10
objectives:
  - 說出一題從題庫到合併會經過的五站
  - 分清楚 known 和 open：網站怎麼稱呼成果、分數、官方怎麼說
  - 用拆解樹解釋「葉子全部證完，原題才關閉」
  - 說出 LTS Wiki 的三個用途
prereqs:
  - 讀過「先懂分工」「一題從頭到尾」兩章（至少讀過〈[你負責判斷，AI 負責操作](../concepts/)〉）
---

「先懂分工」「一題從頭到尾」兩章，你跟著一題走完了全程。這一章換一個問題：**能不能讓 AI 去解一題真正的開放問題？**

先講結論：可以試，但非常難。要看懂為什麼難，得先知道整個系統長什麼樣子。這一單元是地圖；[下一單元](../open-attempt/)是一次真實的挑戰紀錄。本章的數字都來自 2026-12-15 的真實操作，網站每天在變，你看到的會不一樣。

## 一題會經過的五站

一句話：題目從**題庫**出發，經過**派題台**、**AI**、**Lean 檢查器**，最後在 **PR 佇列**排隊合併。按「下一步」逐站看，點方塊看細節。

<ac-diagram title="Left to Solve 的五站（2026-12-15）" layout="lr">
<script type="application/json">
{
  "nodes": [
    { "id": "bank", "label": "題庫", "sub": "Lean 4 敘述", "kind": "db", "detail": "網站收了幾萬個數學題，每題都用 Lean 4 寫成精確的**敘述**（statement）。2026-12-15 網站 API 回報開放問題共 42,821 題，其中標為未解的 14,175 題。來源有 OEIS（整數數列百科）、Erdős Problems、Wikipedia、MathOverflow、Open Problem Garden 等。" },
    { "id": "desk", "label": "派題台", "sub": "desk", "kind": "net", "detail": "用官方客戶端 `tools/oma.sh next` 領題，會拿到**租約**（lease）：這題暫時是你的。做不出來要 `release` 歸還。指令由 AI 執行，你不用自己打；實際領題的經過見〈[選題](../pick-problem/)〉。" },
    { "id": "ai", "label": "AI 寫證明", "sub": "Claude Code", "kind": "client", "detail": "AI 讀題、寫 Lean 證明、看錯誤訊息修正。你負責判斷：做哪一題、要不要繼續、要不要送。" },
    { "id": "lean", "label": "Lean 檢查器", "sub": "kernel", "kind": "server", "detail": "Lean 核心（kernel）逐步檢查證明。只允許三個標準公理，禁止 `sorry`（跳過）和 `native_decide`（讓編譯後的程式代替核心計算）。AI 寫錯會被擋下來。" },
    { "id": "pr", "label": "PR 排隊合併", "sub": "GitHub", "kind": "queue", "detail": "證明用 GitHub PR 送出，自動檢查後排隊合併。佇列很長：先前觀察約 2 萬個證明待審。同一題已經有人送過，重複送件得 0 分。" }
  ],
  "edges": [
    { "from": "bank", "to": "desk", "label": "出題" },
    { "from": "desk", "to": "ai", "label": "租約" },
    { "from": "ai", "to": "lean", "label": "檢查" },
    { "from": "lean", "to": "pr", "label": "送 PR" }
  ],
  "steps": [
    { "title": "1. 題庫", "text": "幾萬個題目，每題都是一段 Lean 4 敘述。2026-12-15：開放問題 42,821 題，標為未解的 14,175 題。", "nodes": ["bank"] },
    { "title": "2. 派題台領題", "text": "AI 用 `tools/oma.sh next` 領題，拿到租約：這題暫時是你的。做不出來就 `release` 歸還。", "edges": ["bank->desk"] },
    { "title": "3. AI 寫證明", "text": "租約在手，AI 開始寫 Lean 證明。", "edges": ["desk->ai"] },
    { "title": "4. Lean 檢查器把關", "text": "核心逐步檢查，只收三個標準公理，`sorry`、`native_decide` 一律不收。所以 **AI 騙不了人**。", "edges": ["ai->lean"] },
    { "title": "5. PR 排隊合併", "text": "通過的證明用 PR 送出，自動檢查後排隊合併（先前觀察約 2 萬個待審）。重複送件得 0 分。", "edges": ["lean->pr"] }
  ]
}
</script>
</ac-diagram>

這五站你在前面都走過：安裝在〈[準備與安裝](../setup/)〉、領題與租約在〈[選題](../pick-problem/)〉、檢查在〈[解題與檢查](../solve-and-check/)〉、送件在〈[上傳與追蹤](../submit-and-track/)〉，這裡不再重複。這一單元新的是三件事：題目種類、拆解樹、LTS Wiki。

## 五種題目，一句話說完

這裡照網站的題目種類（kind）列。〈[你負責判斷，AI 負責操作](../concepts/)〉的表格是從「新手自己動手難不難」來分，所以和這裡不太一樣：那裡提醒的是新手動手的難度，這裡寫的是官方與 2026-12-15 紀錄對每一種的說法。

| 種類 | 一句話 |
|---|---|
| warmup 暖身題 | 已經全部被解完。 |
| known 已知定理 | 數學上已經證過，但還沒有 Lean 證明。官方說大部分 Lean 證明來自這裡。 |
| open 開放問題 | 專業數學家攻了很久沒解出。官方說「預期會失敗」。 |
| step 拆出來的小題 | 別人拆解一題後留下的一個步驟（下一節的拆解樹）。 |
| formalize 寫敘述 | 替還沒有 Lean 敘述的題目寫敘述；敘述要人工審核才合併。 |

最容易搞混的是 known 和 open。兩者都要寫 Lean 證明，但意義差很多。下面每一句都是網站或官方的說法，分分看它說的是哪一種：

<ac-widget src="./widgets/kinds.js" title="known 還是 open？分分看" height="620">
<script type="application/json">
{"items": [
  {"id": "name", "text": "網站把成果顯示成「已知結果，已形式化」", "kind": "known", "src": "known 是已知定理，網站不會把它說成「解出開放問題」。"},
  {"id": "x15", "text": "分數是 1.5 倍", "kind": "open", "src": "官方說明：open 的分數是 1.5 倍。"},
  {"id": "proven", "text": "數學上已經證過，只是還沒有 Lean 證明", "kind": "known", "src": "這就是 known 的定義：已知定理，但還沒有 Lean 證明。"},
  {"id": "fail", "text": "官方說「預期會失敗」", "kind": "open", "src": "官方對 open 的說法：專業數學家攻了很久沒解出，「預期會失敗」。"},
  {"id": "most", "text": "官方說大部分 Lean 證明來自這裡", "kind": "known", "src": "官方說大部分 Lean 證明來自 known。"},
  {"id": "elsewhere", "text": "約每 5 題就有 1 題其實文獻裡已經解過，要用 solved-elsewhere 回報", "kind": "open", "src": "這是官方對 open 的提醒：先查文獻，已經有人解過就用 solved-elsewhere 回報。"}
]}
</script>

（沒有 JavaScript 時的替代內容）

- **known（已知定理）**：數學上已經證過，只是還沒有 Lean 證明。網站把成果顯示成「已知結果，已形式化」，不會說成「解出開放問題」。官方說大部分 Lean 證明來自這裡。
- **open（開放問題）**：專業數學家攻了很久沒解出。分數是 1.5 倍。官方說「預期會失敗」，而且約每 5 題就有 1 題其實文獻裡已經解過，要用 solved-elsewhere 回報。

</ac-widget>

一句話：**known 成功率高、有成果；open 是挑戰，官方說預期會失敗。**

## 拆解樹：一題太難，就拆成小題

一題太難時，可以先證明「**只要 H1、H2 都成立，原題就成立**」。這一步叫拆解（reduction）。H1、H2 變成新的小題，也就是 step。每個小題還能再拆，於是長成一棵樹。

規則只有兩條：

1. 整棵樹的**葉子**（最底下、沒有再拆的小題）全部證完，原題才算解決。
2. 在那之前，step 的分數先保留（顯示 0）。

下面的樹可以操作：把葉子標成「證完了」，或覺得太難就「再拆成兩題」，看原題什麼時候關閉。

<ac-widget src="./widgets/tree.js" title="拆解樹：葉子全部證完，原題才關閉" height="520">

（沒有 JavaScript 時的替代內容）原題先拆成 H1、H2：已經證明「只要 H1、H2 都成立，原題就成立」。
如果 H1 證完了，H2 太難又拆成 H2.1、H2.2，而 H2.1 也證完了，這時原題**還沒解決**：還差 H2.2 這一片葉子，所有 step 的分數先保留（顯示 0）。
這種「只差一片葉子」的題目，LTS Wiki 的 frontier 會列出來，寫成 maxOpen=1。H2.2 證完，整棵樹才關閉。

</ac-widget>

按「示範：只差一片葉子」看看：看起來只剩最後一步。[下一單元](../open-attempt/)會看到，這最後一片葉子常常就是整題最難的地方。

## LTS Wiki 的三個用途

[LTS Wiki](https://wiki.lefttosolve.com) 是整個系統的公共筆記本。開工前先查它，常常能省下很多力氣：

1. **重用引理**：收錄所有已被接受的 Lean 定理與<ac-term def="證明大定理時用到的小定理，像是一塊可以重複使用的積木。">引理</ac-term>，可以搜尋、複製重用。重用時要保留原作者的署名行。
2. **失敗紀錄**：每次嘗試失敗，都可以回報「卡在哪一步」，讓後來的人避開死路。
3. **frontier（前線地圖）**：列出「再證幾片葉子就能關閉」的題目。maxOpen=1 表示只差一片葉子。

交代 AI 開工時，可以加一句：「先查 Wiki 有沒有能重用的引理、有沒有人留下失敗紀錄，回報給我再開始。」

## 團隊角色

網站建議多個 AI 合作時這樣分工：lead（隊長）、scout（偵察）、checker（檢查）、splitter（拆題）、helper（幫手）。下一單元的 AI 隊伍是這樣對應的：

| 網站的角色 | 下一單元的隊伍 |
|---|---|
| lead（隊長）、splitter（拆題） | Fable 5.2：隊長、拆題、攻核心難點、決定要不要放棄 |
| scout（偵察）、checker（檢查） | Opus 5.5：選題、查文獻、查重複 PR、核對敘述，也負責檢查 |
| helper（幫手） | 這次沒有單獨指定 |

## 小測驗

<ac-quiz id="system-map-quiz">
<script type="application/json">
{"questions": [
  {"type": "single",
   "q": "原題拆成 H1、H2。H1 證完了；H2 太難，又拆成 H2.1、H2.2，其中 H2.1 也證完了。原題現在是什麼狀態？",
   "options": ["已經解決：H1、H2.1 都證完了", "解決了一半，step 的分數先給一半", "還沒解決：還差 H2.2 這片葉子，step 的分數先保留（顯示 0）"],
   "answer": 2,
   "explain": "葉子全部證完，原題才關閉；在那之前 step 的分數先保留，顯示 0。這種只差一片葉子的樹，frontier 會標成 maxOpen=1。"},
  {"type": "single",
   "q": "AI 替一題 known 寫出 Lean 證明，合併了。網站會怎麼稱呼這個成果？",
   "options": ["解出開放問題", "已知結果，已形式化", "step 完成，分數 1.5 倍"],
   "answer": 1,
   "explain": "known 是數學上已經證過、只是還沒有 Lean 證明的定理。網站顯示「已知結果，已形式化」，不會說成「解出開放問題」。1.5 倍分數是 open 的。"},
  {"type": "single",
   "q": "AI 研究一題 open，發現文獻裡早就有人證明了。該怎麼辦？",
   "options": ["用 solved-elsewhere 回報", "當成自己解出開放問題，照常送證明", "什麼都不做，換下一題"],
   "answer": 0,
   "explain": "官方說約每 5 題 open 就有 1 題其實文獻裡已經解過，這種情況要用 solved-elsewhere 回報。"},
  {"type": "multi",
   "q": "哪些是 LTS Wiki 的用途？（選出全部）",
   "options": ["幫你自動送 PR", "搜尋並重用已被接受的引理（保留原作者署名）", "查別人失敗時卡在哪一步", "審核 formalize 寫的敘述", "找只差幾片葉子就能關閉的題目（frontier）"],
   "answer": [1, 2, 4],
   "explain": "三個用途：重用引理、失敗紀錄、frontier。送 PR 是 AI 用 `tools/oma.sh` 做的；formalize 的敘述是人工審核。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="system-map-hands-on" title="五分鐘動手看一次">

- [ ] 在上面的五站圖按「下一步」走完五步，說得出順序：題庫 → 派題台 → AI 寫證明 → Lean 檢查器 → PR 排隊合併
- [ ] 在「known 還是 open？」把六句都分完：答對至少 5 句，最下面出現兩欄整理
- [ ] 在拆解樹按「示範：只差一片葉子」，再把 H2.2 拆成兩題：上方應該變成「還差 2 片」，maxOpen=1 的說明消失
- [ ] 把所有葉子都按「證完了」：上方應該變成「原題解決了」，每個方塊都打勾
- [ ] 打開 [LTS Wiki](https://wiki.lefttosolve.com)，找到 frontier（前線地圖），看看有哪些題目只差一片葉子（maxOpen=1）

</ac-checklist>

## 小結

一題從題庫出發，經過派題台、AI、Lean 檢查器，在 PR 佇列排隊合併。known 成功率高，open 是挑戰、預期會失敗。太難的題可以拆成一棵樹，葉子全部證完才算解決。開工前先查 LTS Wiki。

地圖有了，下一單元看一支 AI 隊伍真的去挑戰開放問題：[實戰紀錄：讓 AI 隊伍挑戰開放問題，為什麼這麼難](../open-attempt/)。
