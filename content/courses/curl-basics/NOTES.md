# curl-basics 製作筆記
- 受眾：會開終端機的新手；一個單元 `flags`（願望只要一個單元）。
- 實跑環境：alpine:3.20、curl 8.14.1；容器內以 Python http.server 腳本（301 /old→/new、200 /new）當目標；各步以 `sbx exec --tty` 錄製，輸出才與真實終端機一致（非 tty 時 curl 會多印進度表）。
- widget `flagpicker.js`：旗標組合對應 `runs/flags.json` 的步驟；未錄製的組合會明說。
- 可加深：-X/-d/-H（POST 與標頭）、-w 更多變數、--fail、重試與逾時。

## 第二次願望：status-codes 單元
- 加了「狀態碼怎麼讀」：`widgets/codecompare.js`（雙欄比較 8 種狀態碼，右側貼 `runs/codes.json` 實跑輸出）＋ 5 題測驗（single/match/multi/fill）。
- 實跑：alpine:3.20、curl 8.14.1，容器內 Python 小伺服器回指定狀態碼（200/201/204/301/302/403/404/500/503）；含 `--fail` 結束碼 22 對照。
- 可加深：-w 的計時變數、重試與逾時（--retry、--max-time）。
