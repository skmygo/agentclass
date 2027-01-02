# 用 uv 做出你的第一支 Flask API（操作課，1 個單元，草稿）

課程 id：`uv-flask-first-api`　單元 id：`first-api`　分類：programming　狀態：draft

## 讀者

- 第一次自己架 API 的人。會用 App、會用聊天式 AI，可能沒打開過終端機、沒寫過 Python。
- 讀完能：照著四個步驟在自己的電腦上做出一支會回話的 API；看輸出分辨「這一步成功了」還是「要停下來」；
  卡住時把指令和畫面完整交給 AI；之後請 AI 幫忙加功能時，知道怎麼確認它真的加好了。

## 素材與依據

- 素材：擁有者附的影片操作紀錄〈4 個指令做出第一支 Flask API：uv init、add、run，再用 curl 測試〉，
  出處 https://youtu.be/CMdaub4gvBs（片長 1 分 50 秒，放進單元 `video`）。指令、程式（`app.py` 15 行）與輸出一律照素材。
- 這次的工作環境沒有沙盒工具 `sbx`，無法重錄。課文裡的輸出全部引用素材裡的實際操作紀錄（Linux、bash、uv 0.11.15、Flask 3.1.3），
  並在課文寫明出處；不自己編輸出。寫 `app.py` 照影片的做法用內建文字編輯程式存檔，不在終端機下指令；存對了沒由第 4 步的 curl 回話判斷。
  安裝 uv／WSL 列為先備（沒有安裝輸出的紀錄可貼）。
- 查證來源：uv 官方〈Working on projects〉https://docs.astral.sh/uv/guides/projects/ （init／add／run 做什麼）、
  uv 安裝頁 https://docs.astral.sh/uv/getting-started/installation/ 、uv 會自動下載需要的 Python https://docs.astral.sh/uv/guides/install-python/ 、
  Flask Quickstart（回傳字典會變成 JSON）https://flask.palletsprojects.com/en/stable/quickstart/#apis-with-json 、
  curl 錯誤碼 7 https://curl.se/libcurl/c/libcurl-errors.html 、Microsoft WSL 安裝 https://learn.microsoft.com/windows/wsl/install 。

## 平台取捨

素材是在 Linux 的 bash 錄的，裡面用到「背景執行」「`kill %1`」「`curl`」，Windows 內建的 PowerShell 跑起來結果不同。
所以：Mac 用內建的「終端機」；Windows 先照微軟官方頁面裝好 WSL（Windows 內建的 Linux 環境），再打開「Ubuntu」視窗跟著做，
畫面會和紀錄一樣。兩邊都要先照 uv 官方頁面裝好 uv（準備步驟，附連結）。Mac 的終端機在關掉伺服器時那行提示字樣不同，課文會註明。

## 單元 1：`first-api`〈四個指令，做出會回話的 API〉（約 15 分鐘）

**四件事**：主要是①這是什麼（API、伺服器、埠是什麼，跟著做一遍看到它回話）與④怎麼判斷結果能不能信（每一步看哪一行算成功、
`Couldn't connect to server` 代表什麼）；最後一節帶到③怎麼交代 AI（卡住時怎麼問、請它加功能時怎麼驗收）。

**學習目標**

- 說出 uv、Flask、curl 在這四個步驟裡各負責什麼。
- 判斷每一步的輸出是成功還是該停下來（看 `+ flask==`、回來的 JSON、`Couldn't connect to server`）。
- 交代 AI 幫忙時附上指令與完整畫面，並確認它改完的程式真的會回話（重開伺服器、用 curl 打新網址）。

**名詞清單（8 個）**

| 名詞 | 白話 |
|---|---|
| 終端機 | 用打字下指令給電腦的視窗 |
| uv | 幫 Python 專案建資料夾、裝套件、執行程式的工具 |
| Flask | 用 Python 寫網站與 API 的套件，幾行就能讓程式接收網址、回話 |
| API | 讓程式跟程式說話的窗口：你打一個網址，它回你一段資料 |
| 伺服器 | 一直開著、等別人來連的程式 |
| 埠（port） | 同一台電腦上區分不同程式的門牌號碼，這次用 8800 |
| curl | 在終端機裡打網址、把回應印出來的工具，像不用畫面的瀏覽器 |
| JSON | 用大括號包「名稱：內容」的資料格式，程式之間交換資料常用 |

（`pyproject.toml` 與 `.venv` 以「專案設定檔」「專案專用的套件資料夾」在步驟裡當場說明，不另外當概念教。）

**情境與依據**

- 開場：你想讓自己的小程式「被別人用網址叫得到」，例如做一個會打招呼的服務。
- 不寫 AI 做錯的情境。會出錯的只有「伺服器沒開就去連」，這是素材第 5 步真的錄到的輸出（人為關掉伺服器）。
- 「改了程式要重開伺服器才生效」依 Flask Quickstart（沒開除錯模式時不會自動重新載入），不說 AI 會忘記，只當成收貨時要做的檢查。

**結構**

1. 開場（兩三句）＋影片出處與片長。
2. 先認識三個工具與 API（短表）。
3. 準備：打開終端機（Windows／Mac 分頁，K1）、裝好 uv（連結）。
4. 四個步驟，每一步：做什麼、為什麼、指令、素材紀錄的輸出（K2）、看哪一行算成功。
   第 3 步 `app.py` 用程式碼區塊逐行註記兩個網址在做什麼。
5. 互動：〈先猜再看：API 會回什麼〉widget（見下）。
6. 看懂錯誤：關掉伺服器、`Couldn't connect to server` 的意思；卡住時貼給 AI 的一段話。
7. 之後請 AI 加功能：可貼給 AI 的交代＋`ac-reveal`「它說加好了，你先做哪件事？」（重開伺服器再 curl）。
8. 測驗 4 題＋小結。

**互動構想**：自寫 widget「API 會回什麼？」。讀者切換「伺服器開著／關著」、選要打的網址
（`/`、`/hello?name=Amy`、`/hello?name=Bob`、`/hello`），先選自己預測的回應，再按「送出」看終端機畫面與解說。
回應依 `app.py` 的邏輯產生（`/`、Amy、連不上三種直接用素材的輸出；Bob 與沒帶名字是照程式換字），
讓讀者練習「看程式說了什麼 → 預期回什麼 → 跟實際比對」。

**測驗（4 題）**：①哪一步把 Flask 裝進專案並記在設定檔（uv add）②`Couldn't connect to server` 代表什麼、先做什麼（伺服器沒開，回去啟動）
③`/hello` 沒帶名字會回什麼（friend）④請 AI 加了新網址後，curl 前要先做什麼（重開伺服器）。

**篇幅**：正文約 4500–5500 字。
