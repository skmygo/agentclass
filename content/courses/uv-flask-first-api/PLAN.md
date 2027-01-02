# uv-flask-first-api 課綱（PLAN）

> 給接手的 AI 看，不發布。課名：**用 uv 做出你的第一支 Flask API**。`status: draft`（擁有者要草稿）。
> 這是**操作課**，只有 1 個單元：照素材影片〈4 個指令做出第一支 Flask API〉真的做過的操作紀錄，帶讀者在自己電腦上做一遍。

## 讀者

- 第一次自己架 API 的人。會用 App 和聊天式 AI，沒寫過程式，願意打開終端機照著貼指令。
- 讀完能說出：API 是什麼（一支在等別人照網址來問、回一段資料的程式）；uv、Flask 各替你做了什麼；
  看到 `{"reply": …}` 或 `Couldn't connect to server` 時，分辨是「做對了」「伺服器沒開」還是「網址不對」。
- 讀完能交代 AI：要哪幾個網址、各帶什麼、回什麼、開在哪個埠，做完用 curl 打給我看，把指令和回應原樣貼回來。

## 素材與依據

- 唯一素材：影片〈4 個指令做出第一支 Flask API：uv init、add、run，再用 curl 測試〉，https://youtu.be/CMdaub4gvBs（片長 1 分 50 秒）。
  單元 frontmatter 放 `video`，課文寫出處連結。素材裡「實際操作的步驟」是真的做過的紀錄（uv 0.11.15、Flask 3.1.3、CPython 3.12.13）。
- **這次主機沒有 `sbx`**，不能重錄 `runs/*.json`、也不在主機上跑。指令與輸出**逐字照素材的操作紀錄**，用程式碼區塊呈現，
  標題寫「操作紀錄的輸出（第 n 步）」，課文寫明是影片製作時實際跑過、我們沒有重跑、沒改字（紀錄裡的使用者路徑照原樣是 `/home/demo/…`，示範帳號）。
- 查證過的事實（2027-01-02 讀原始頁面）：
  - uv 安裝指令（macOS／Linux 的 `curl … | sh`、Windows 的 PowerShell 版）：https://docs.astral.sh/uv/getting-started/installation/
  - uv 預設會在找不到 Python 時自動下載：https://docs.astral.sh/uv/concepts/python-versions/（「By default, uv will automatically download Python versions if they cannot be found on the system.」）→ 讀者不用先裝 Python。
  - `uv add` 記進 `pyproject.toml` 並更新環境；`uv run` 在專案環境裡執行：https://docs.astral.sh/uv/guides/projects/
  - 回傳字典會被 Flask 轉成 JSON：https://flask.palletsprojects.com/en/stable/quickstart/#apis-with-json
  - curl 錯誤碼 7 是連不上：https://curl.se/libcurl/c/libcurl-errors.html
- **情境不說 AI 做錯**：全課沒有「AI 寫錯了」的情境。錯誤訊息那一步是「伺服器被關掉了」，是人故意做的，紀錄裡照實錄下來。

## 單元 1：`first-flask-api`　用 uv 做出你的第一支 Flask API

- **四件事**：這是什麼（API、uv、Flask 各是什麼）＋怎麼判斷結果能不能信（curl 回來的東西代表什麼），最後一段接怎麼跟 AI 講。
  一句話：照紀錄做一遍，親手讓一支程式照網址回你一句話，並看懂成功和失敗各長什麼樣。
- **學習目標**
  - 說出四個指令各在做什麼：建專案、裝 Flask、執行、用 curl 測試，以及每一步做完應該看到什麼
  - 判斷 curl 的回應代表什麼：拿到預期的那段 JSON 是做對了，`Couldn't connect to server` 是伺服器沒開
  - 交代 AI 做一支 API 時要講清楚哪幾件事（網址、帶什麼、回什麼、埠），並要它把 curl 的結果原樣貼回來
- **名詞清單**（操作課，上限 16；品質關卡第 1 輪算出 17 個，已拿掉「套件」「虛擬環境」「專案的設定檔」三個名詞，改用白話描述：別人寫好的程式、專案專用的櫃子、pyproject.toml 記著要用到哪些程式）
  - 終端機：打指令給電腦的文字視窗。
  - API：一支一直開著、等別的程式照網址來問，再回一段資料的程式。
  - 伺服器：那支一直開著、等人來問的程式（這裡就是我們的 API 本身）。
  - Python：一種程式語言；這門課的 app.py 就是用它寫的。
  - Flask：用 Python 寫 API 的現成工具組，幫你處理「收到哪個網址就交給哪段程式」。
  - uv：替 Python 專案建資料夾、裝套件、執行程式的工具，一個指令做完。
  - 專案：放一個程式所有檔案的資料夾，這裡叫 hello。
  - 埠：同一台電腦上區分不同程式的門牌號碼，這支 API 開在 8800。
  - JSON：程式之間交換資料的格式，長得像 `{"message": "…"}`。
  - curl：在終端機裡照網址去「敲門」、把回應印出來的小工具。
- **情境與依據**：開場：你想讓自己的小程式能被別的程式或網頁來問，第一次要自己架一支 API。
  步驟 1–5 全部逐字照素材紀錄（見上）；app.py 照素材原文。第 5 步關掉伺服器再連一次，是故意的、照實錄下來的失敗。
- **步驟**（照紀錄順序）：準備（裝 uv、打開終端機；Windows 用 Git Bash）→ 1 建專案 → 2 裝 Flask → 3 用編輯器新增 app.py（存在 hello 資料夾、純文字、副檔名 .py）
  → 4 背景執行並用 curl 打兩個網址 → 5 關掉再打一次，看懂錯誤訊息。每一步寫做什麼、為什麼、應該看到什麼、哪些字會和你的不一樣（版本、路徑、程序編號）。
- **卡住時**：把指令和整段訊息原樣貼給 AI，加一句在做什麼、用什麼電腦；伺服器的訊息在 server.log，也可以請 AI 幫你看。
- **互動**：自製 widget「先猜再敲門」——5 張情境卡（伺服器開著／關著、不同網址），讀者先選「會拿到什麼」（成功的 JSON／連不上／別的），
  再按「敲門」看回應與解說。回應標明來源：紀錄裡有的（首頁、Amy、關掉後）寫「操作紀錄」，其他（沒帶名字 → friend、換成自己的名字、不存在的網址 → 找不到）
  寫「照 app.py 推得，不是操作紀錄」，不用終端機框。最後一張讓讀者輸入自己的名字，當場看到那句招呼（照程式推得）。
- **怎麼跟 AI 講**：一段可以貼給 AI 的交代（用 uv 建專案、Flask、哪幾個網址、帶什麼、回什麼、埠、做完用 curl 打給我看並原樣貼回回應），說明每一句為什麼要寫。
- **測驗**（4–5 題）：`uv add flask` 做了哪兩件事；curl 回 `Couldn't connect to server` 代表什麼、先做什麼；`/hello?name=Amy` 裡名字放在哪、沒帶名字會回什麼；
  AI 說「API 做好了」時最該要的證據；為什麼測試時伺服器要一直開著（背景執行的用意）。
- **篇幅**：正文約 5000 字，讀加做 15 分鐘。
