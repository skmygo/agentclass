# NOTES：uv-flask-first-api

## 受眾與先備

第一次自己架 API 的人。只會用 App 和聊天式 AI，可能沒開過終端機、沒寫過 Python。這是**操作課**：讀者自己在終端機跟著打一遍。

## 素材與依據

- 唯一素材：擁有者附的影片操作紀錄〈4 個指令做出第一支 Flask API：uv init、add、run，再用 curl 測試〉，
  https://youtu.be/CMdaub4gvBs（片長 1 分 50 秒；單元 frontmatter 的 `video`）。
- **這次的工作環境沒有 `sbx`**，所以沒有 `runs/*.json`。課文每個指令後面的輸出是照素材裡的實際操作紀錄
  （Linux、bash、uv 0.11.15、CPython 3.12.13、Flask 3.1.3）原樣貼成 `text` 程式碼區塊，標題寫「輸出（素材紀錄）」。
  之後有 sbx 時，建議在 `ubuntu:24.04`＋uv 重錄一份，改用 `<ac-run>`／`<ac-terminal>`。
- 第 3 輪起，寫 app.py 改成照影片的做法：用內建文字編輯程式（Mac「文字編輯」設成純文字／Windows「記事本」存到 WSL 的 hello 資料夾）
  新增檔案，不在終端機下指令，也不放 `cat app.py`（沒有紀錄可貼）。存對了沒由第 4 步的 curl 回話判斷。
  原本的 `echo '…' > app.py` 因為 K2（每個指令要貼實際輸出）、又沒有 sbx 可錄而拿掉。
- 查證連結：uv 安裝頁、uv 自動下載 Python、Flask Quickstart（字典轉 JSON、Debug Mode）、curl 錯誤碼表、微軟 WSL 安裝頁。

## 課綱決策

- 一個單元（擁有者要求）。步驟照素材順序：建專案 → 裝 Flask → 寫 app.py → 啟動並 curl → 關掉再 curl。
- **安裝放在先備，不在步驟裡**（品質關卡第 1 輪）：K2 要求每個讀者執行的指令都貼實際輸出，這次沒有 sbx 錄不到 uv／WSL 安裝輸出，
  所以單元從「uv 已裝好（Windows 另需 WSL）」開始，只附官方安裝頁連結，`prereqs` 也寫明。之後有 sbx 或擁有者提供 Windows 紀錄時，
  可以補一個「安裝 uv」的步驟並附輸出（含 `uv --version`）。
- 名詞瘦身（第 1–3 輪）：拿掉虛擬環境、PowerShell、Spotlight、字典、curl 錯誤代號、程式編號、Python、Linux、`.venv`、`server.log`、套件、背景執行等說明，只留判斷用得到的。WSL 在準備段第一次出現就解釋。
- 「改了程式要重開伺服器」放在主線（〈之後請 AI 幫你加功能〉的「驗收照這個順序」），ac-reveal 只當先猜再看。
- **Windows 走 WSL**：素材用 bash 的背景執行、`kill %1`、curl；Windows PowerShell 5.1 不支援結尾 `&`，`curl` 又是 Invoke-WebRequest 的別名，
  輸出會和紀錄完全不同。WSL 安裝只用文字描述步驟並連到微軟官方頁，不在課文裡放安裝指令（沒有輸出紀錄可貼）。uv 安裝也一樣連到官方頁。
- Mac（zsh）關掉背景工作的提示字樣和 bash 不同，沒有紀錄，課文只說「字會略有不同」。
- 「卡住時怎麼問 AI」放在準備段（第 1 步之前），第 4 步遇到連不上時往回指，不叫讀者跳到後面。
- 第 4 步就先解釋 `Couldn't connect to server`，因為互動放在第 5 步之後，但讀者在第 4 步就可能遇到。
- 最後一節帶到③：請 AI 加 `/bye` 的交代範本＋ac-reveal（改了程式要重開伺服器才生效，依 Flask Quickstart）。不寫 AI 做錯的情境。

## 互動

- `widgets/guess-reply.js`「API 會回什麼？」：讀者選伺服器開／關、選網址（`/`、Amy、Bob、沒帶名字），先選預測的回應，再送出看終端機畫面與解說。
  來源標籤分三種：素材實錄（`/`、Amy、關著時打 `/`）、依實錄推得（關著時打其他網址）、依 app.py 推得（Bob、friend）。
  干擾選項 `Hi, ! Nice…` 針對「沒帶名字會空白」的誤解。
- 測驗 4 題：uv add 的角色、`Couldn't connect` 的意思、沒帶名字回什麼、改程式後要重開伺服器。

## 可以加深的方向

- 用 sbx 重錄全部步驟（含 Mac 以外的 zsh 驗證），換成 `<ac-terminal>` 回放。
- 第二個單元：請 AI 加新網址並驗收（真的錄一次 `/bye` 的修改與 curl 結果）。
- 把 API 開給同網路的另一台裝置連（涉及 `host="0.0.0.0"` 與安全提醒）。
