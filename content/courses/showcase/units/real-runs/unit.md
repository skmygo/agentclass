---
title: 實跑紀錄與終端機回放
summary: ac-run 顯示真機實跑紀錄，ac-terminal 把同一份紀錄回放成操作過程。
duration: 6
objectives:
  - 認識 `<ac-run>` 的環境徽章、結束碼、耗時與摺疊長輸出
  - 用 `<ac-terminal>` 回放多步驟操作，並用 note 說明每一步
---

這頁的紀錄都是在拋棄式容器裡用 `site/dev/record-run.mjs` 實際錄下來的（Alpine 3.20 ＋ Git、
nginx:alpine）。教材作者在工作室裡用 `sbx` 產生同樣格式的檔案。

## ac-run：看結果

一份紀錄可以有很多步；`step` 屬性只挑其中幾步。下面只顯示 Git 示範的最後兩步：合併與看歷史。
`git log --graph` 的顏色來自真實輸出的 ANSI 色碼。

<ac-run src="./runs/git-branch.json" step="4-5"></ac-run>

錯誤也照實記錄。請求不存在的路徑時，伺服器回 404，`wget` 以非 0 的結束碼結束：

<ac-run src="./runs/http-headers.json" title="HTTP 回應標頭：200 與 404"></ac-run>

## ac-terminal：看過程

多步驟的流程適合回放：指令逐字打出、輸出依錄製時的節奏出現，下方顯示每一步的說明。
可以播放、暫停、單步、調速，或從步驟清單直接跳到某一步。

<ac-terminal src="./runs/git-branch.json" title="開分支、合併、看歷史"></ac-terminal>

<ac-callout type="tip" title="什麼時候用哪一個">

讀者需要**對照結果**（版本號、欄位、錯誤訊息）時用 `ac-run`；需要**理解操作順序**（先做什麼再做什麼）時用 `ac-terminal`。
同一份 `runs/*.json` 兩個元件都能用。

</ac-callout>
