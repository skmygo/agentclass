---
title: widget 共用工具
summary: 用實跑紀錄做一個逐步回放器：情境切換、播放器、終端機輸出框、說明框都用共用工具，只寫主題特有的部分。
duration: 10
objectives:
  - 知道 `ctx.lib` 與 `ctx` 上有哪些共用工具可以直接用
  - 看懂一個 widget 怎麼只寫「主題特有的邏輯」
---

這一頁示範 widget 的共用工具（完整清單見手冊「widget 共用工具」）。下面的回放器讀兩份真機實跑紀錄，
讀者可以切換紀錄、逐步播放、點進度點跳到某一步；每一步顯示指令、輸出、結束碼與耗時。

## 實跑紀錄回放器

<ac-widget src="./widgets/replay.js" title="實跑紀錄回放器（`ctx.lib.termFromStep`＋`ctx.stepper`）" height="420">

（沒有 JavaScript 時：這個回放器逐步顯示「互動元件展示」課〈真機實跑〉單元的兩份紀錄——
`git-branch.json`（建立 repository、開分支、合併、看線圖，共 5 步）與 `http-headers.json`（用 `wget -S` 看 200 與 404 的回應標頭，共 2 步）。
兩份紀錄的完整內容在那個單元裡可以直接閱讀。）

</ac-widget>

## 這個 widget 用了哪些工具

| 工具 | 做什麼 | 取代的重複實作 |
|---|---|---|
| `ctx.loadRuns([...])` | 一次讀多份紀錄，讀不到給 `null` | 每個 widget 各寫一段 `try { await ctx.runs() } catch {}` |
| `ctx.persist(key, {default, validate})` | 記住讀者選的情境，讀回來的值不合法就回到預設 | 各自的「驗證形狀＋深拷貝」 |
| `lib.choiceGroup(items, {onChange})` | 情境切換按鈕組，方向鍵可切換 | 9 份按鈕組、5 份幾乎相同的膠囊樣式 |
| `ctx.stepper({count, render})` | 播放／暫停、上一步、下一步、重來、步數，←→ 鍵 | 3 份各自的播放器與計時器 |
| `lib.termFromStep(step, opts)` | 終端機樣式的輸出框（提示字元、ANSI、結束碼、耗時、複製） | 11 份終端機框 CSS 與字串拼接 |
| `lib.note()`、`lib.dl()` | 說明／回饋框、鍵值列表 | 14 份說明框、5 份 `row(k, v)` |
| `lib.svg()` | 建立 SVG 元素 | 4 份 `sv()`／`s()` |
| `ctx.css(text)` | 樣式只插一次、卸載時移除 | 每個實例各插一份 `<style>` |

主題特有的部分只有「把步驟畫成進度點」與「每一步的說明文字從哪裡來」，大約 30 行。

<ac-callout type="tip">

這些工具都是**選用的**：要做完全不同的版面或互動，照樣用 `ctx.lib.h()` 自己組。工具產生的元素都有固定的
class（`.ac-wterm`、`.ac-choice`、`.ac-wnote`、`.ac-stepper`），需要時可以在自己的樣式裡微調。

</ac-callout>
