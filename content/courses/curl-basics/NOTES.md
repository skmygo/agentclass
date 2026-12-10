# curl-basics 製作筆記
- 受眾：會開終端機的新手；一個單元 `flags`（願望只要一個單元）。
- 實跑環境：alpine:3.20、curl 8.14.1；容器內以 Python http.server 腳本（301 /old→/new、200 /new）當目標；各步以 `sbx exec --tty` 錄製，輸出才與真實終端機一致（非 tty 時 curl 會多印進度表）。
- widget `flagpicker.js`：旗標組合對應 `runs/flags.json` 的步驟；未錄製的組合會明說。
- 可加深：-X/-d/-H（POST 與標頭）、-w 更多變數、--fail、重試與逾時。
