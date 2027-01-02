---
title: 四個步驟，做出會回話的 API
summary: 用 uv 建專案、裝 Flask、寫 15 行程式、啟動後用 curl 敲門，再故意關掉伺服器，看懂連不上時的訊息。
duration: 15
objectives:
  - 說出 uv、Flask、curl 在這幾個步驟裡各負責什麼
  - 判斷每一步的輸出是成功還是該停下來：看 `+ flask==` 那一行、回來的 JSON、`Couldn't connect to server`
  - 卡住或請 AI 加功能時，交代清楚狀況，並確認改完的程式真的會回話（先重開伺服器，再用 curl 打新網址）
prereqs:
  - 電腦已經裝好 uv（Windows 要先裝好 WSL，再在 Ubuntu 視窗裡裝 uv）
video: https://youtu.be/CMdaub4gvBs
---

## 讓你的程式被網址叫得到

你用過很多「打一個網址、拿回一段資料」的服務：天氣 App 問氣象局今天幾度，訂餐 App 問店家還有沒有位子。
這一課要你自己做一個最小的版本：在你的電腦上開一支小程式，你用網址跟它打招呼，它回你一句話。

整個過程照一支 1 分 50 秒的實際操作影片（上方可以播放）。做出來是四個步驟：建專案、裝 Flask、寫程式、啟動並測試；
第五步故意把它關掉，看看連不上時畫面長什麼樣子。

出處：[4 個指令做出第一支 Flask API：uv init、add、run，再用 curl 測試](https://youtu.be/CMdaub4gvBs)。
下面每個指令後面的輸出，都取自這支影片製作時真的跑過的紀錄。那次用的是 uv 0.11.15、Flask 3.1.3。

## 先認識會用到的幾樣東西

| 名詞 | 白話 | 這次用來做什麼 |
|---|---|---|
| API | 讓程式跟程式說話的窗口：打一個網址，它回你一段資料 | 你要做出來的東西 |
| 伺服器 | 一直開著、等別人來連的程式 | 你的 API 要一直開著才叫得到 |
| 埠 | 同一台電腦上區分不同程式的門牌號碼 | 這次的伺服器開在 8800 號 |
| uv | 幫你建專案資料夾、把要用的程式裝進來、執行程式的工具 | 建專案、裝 Flask、啟動程式 |
| Flask | 別人寫好、拿來就能用的一組程式，專門做網站和 API | 讓你的程式聽得懂網址 |
| curl | 在終端機裡打網址、把回應原樣印出來的工具，像沒有畫面的瀏覽器 | 測試 API 有沒有回話 |
| JSON | 用大括號把「名稱：內容」包起來的資料格式，程式之間交換資料常用 | API 回給你的內容 |

## 準備：打開終端機

這一課從「工具已經裝好」開始，安裝不在下面的步驟裡。Mac 要先裝好 uv；Windows 要先裝好 WSL（微軟提供的功能，讓 Windows 也能照影片裡的方式下指令；裝好後會多一個叫「Ubuntu」的視窗，這一課的指令都打在那裡），再在 Ubuntu 視窗裡裝好 uv。
安裝說明在 uv 官方的 [安裝頁](https://docs.astral.sh/uv/getting-started/installation/) 和微軟的 [安裝 WSL](https://learn.microsoft.com/windows/wsl/install) 頁面；
不熟的話，請會的人或你平常用的 AI 陪你裝好再回來。
有沒有裝好，第 1 步的輸出就看得出來。

**終端機**是用打字下指令給電腦的視窗。這一課的指令都打在這裡。

<ac-tabs group="os" label="作業系統">
<ac-tab label="Mac">

按 <kbd>Command</kbd>＋<kbd>空白鍵</kbd> 叫出搜尋框，輸入「終端機」，按 <kbd>Enter</kbd>。
出現一個可以打字的視窗，游標停在最後一行，就是打開了。

</ac-tab>
<ac-tab label="Windows">

按開始選單，搜尋「Ubuntu」打開（就是上面裝好 WSL 後多出來的那個視窗），出現一個可以打字的視窗，這個視窗就是你的終端機，畫面會和紀錄一樣。

</ac-tab>
</ac-tabs>

<ac-callout type="tip" title="卡住時，這樣交給 AI">

每一步後面都會告訴你「看到哪一行就算成功」。沒看到那一行，先停下來，把下面這段貼給你平常用的 AI，空格換成你的狀況：

> 我第一次照教學做 Flask API，用的是 Mac（或：Windows 的 Ubuntu 視窗）。我在第 ＿ 步，打了這個指令：＿＿。
> 畫面出現下面這些字（整段貼上）：＿＿。請告訴我這代表什麼、問題出在哪；下一步一次只給我一個指令，並告訴我成功的話會看到什麼。

要整段貼，不要只貼最後一行，也不要自己改寫錯誤訊息：AI 判斷靠的就是原文。照它的建議做完，還是回到同一個證據：
那一步「該看到的那一行」有沒有出現。

</ac-callout>

<ac-callout type="note" title="你的畫面會有幾處不一樣">

下面的輸出是影片那台電腦上的紀錄。你的電腦上，資料夾路徑、版本號、秒數這些數字多半不同，
第一次用 uv 也可能多幾行下載東西的訊息。對照時看每一步指出的關鍵字就好。

</ac-callout>

## 第 1 步：建一個叫 hello 的專案

**做什麼**：請 uv 開一個叫 hello 的新資料夾，放好一個程式專案需要的基本檔案。
**為什麼**：之後裝進來的東西、寫的程式都放在這個資料夾裡，不會和電腦上其他東西混在一起。

```bash
uv init hello
```

```text title="輸出（素材紀錄）"
Initialized project `hello` at `/home/demo/hello`
```

接著走進這個資料夾（`cd` 就是「換到某個資料夾」），這個指令成功時不會印出任何東西：

```bash
cd hello
```

再列出資料夾裡有哪些檔案：

```bash
ls
```

```text title="輸出（素材紀錄）"
README.md  main.py  pyproject.toml
```

**看到什麼算成功**：第一行出現 `Initialized project`，`ls` 列得出 `pyproject.toml`。
`pyproject.toml` 是這個專案的設定檔，記著專案叫什麼、要用到哪些別人寫好的程式。
如果畫面說找不到 uv 這個指令，代表 uv 還沒裝好，或裝完還沒把終端機關掉重開；用上面〈卡住時〉那段話問 AI。

## 第 2 步：把 Flask 裝進專案

**做什麼**：請 uv 下載 Flask，裝進這個專案，並記進設定檔。
**為什麼**：Flask 是讓程式聽得懂網址的那一塊，沒有它，第 3 步的程式跑不起來。

```bash
uv add flask
```

```text title="輸出（素材紀錄）"
Using CPython 3.12.13 interpreter at: /home/demo/.local/bin/python3
Creating virtual environment at: .venv
Resolved 8 packages in 1.24s
Prepared 7 packages in 222ms
Installed 7 packages in 4ms
 + blinker==1.9.0
 + click==8.5.1
 + flask==3.1.3
 + itsdangerous==2.2.0
 + jinja2==3.1.6
 + markupsafe==3.0.4
 + werkzeug==3.1.9
```

下面一排加號開頭的是這次裝進來的東西：Flask 本身，加上它用得到的另外六個。

再打開設定檔確認有沒有記下來（`cat` 是把檔案內容印出來）：

```bash
cat pyproject.toml
```

```text title="輸出（素材紀錄）"
[project]
name = "hello"
version = "0.1.0"
description = "Add your description here"
readme = "README.md"
requires-python = ">=3.12"
dependencies = [
    "flask>=3.1.3",
]
```

**看到什麼算成功**：安裝的清單裡有 `+ flask==` 那一行（版本號可能比 3.1.3 新），
設定檔最後那個清單裡多了 flask。記在這裡的好處是：把專案交給別人或 AI，uv 看得出要裝哪些東西。

## 第 3 步：寫 15 行程式，存成 app.py

**做什麼**：寫一支有兩個網址的小程式。首頁回一句歡迎詞；`/hello` 讀你在網址裡帶的名字，回一句招呼。
**為什麼**：這就是你的 API 本體：網址進來，它決定回什麼。

先看懂程式在說什麼（點行尾的圓點看說明）：

```python title="app.py" ln
from flask import Flask, request

app = Flask(__name__)

@app.get("/")  # [!note 有人打首頁 / 時，交給下面這一段]
def home():
    return {"message": "Hello from Flask!"}  # [!note 回一段「名稱：內容」的資料，Flask 會自動轉成 JSON 送回去]

@app.get("/hello")  # [!note 有人打 /hello 時，交給下面這一段]
def hello():
    name = request.args.get("name", "friend")  # [!note 讀網址裡 ?name= 後面的名字；沒帶就用 friend]
    return {"reply": f"Hi, {name}! Nice to meet you."}  # [!note 把名字填進這句話]

if __name__ == "__main__":
    app.run(port=8800)  # [!note 伺服器開在 8800 號埠]
```

「這樣回傳的資料會自動變成 JSON」是 Flask 官方的說法，見 [Flask 官方說明](https://flask.palletsprojects.com/en/stable/quickstart/#apis-with-json)。

接著照影片的做法，用電腦內建的文字編輯程式新增一個檔案，把下面這 15 行整段複製貼上，存進 hello 資料夾，檔名叫 `app.py`：

```python title="app.py（複製這一段）"
from flask import Flask, request

app = Flask(__name__)

@app.get("/")
def home():
    return {"message": "Hello from Flask!"}

@app.get("/hello")
def hello():
    name = request.args.get("name", "friend")
    return {"reply": f"Hi, {name}! Nice to meet you."}

if __name__ == "__main__":
    app.run(port=8800)
```

<ac-tabs group="os" label="作業系統">
<ac-tab label="Mac">

打開「文字編輯」App，開一份新文件，先按選單的「格式」→「製作純文字」，這樣存出來才是程式讀得懂的檔案。
貼上程式後存檔：檔名打 `app.py`，位置選有你名字的那個使用者資料夾裡的 hello 資料夾。如果它問要不要用 .py 結尾，選用 .py。

</ac-tab>
<ac-tab label="Windows">

打開「記事本」，貼上程式，選「另存新檔」。在左邊欄最下面找到標著「Linux」的那一項（裝好 WSL 才會出現），依序點「Ubuntu」→「home」→ 你的使用者名稱 →「hello」資料夾；
「存檔類型」選「所有檔案」，檔名打 `app.py`，再按存檔。

</ac-tab>
</ac-tabs>

這一步不用在終端機打指令。**存對了沒，第 4 步看得出來**：curl 拿回程式裡寫的那兩句話，就代表檔案存對了；
如果第 4 步不是這樣，先確認檔名是 `app.py`、放在 hello 資料夾裡，再用上面〈卡住時〉那段話問 AI。

## 第 4 步：啟動伺服器，用 curl 敲門

**做什麼**：讓 app.py 開始執行，變成一直開著的伺服器，再用 curl 打兩個網址。
**為什麼**：API 要有程式在 8800 號埠等著，打網址才有人回話。

```bash
uv run app.py > server.log 2>&1 &
```

```text title="輸出（素材紀錄）"
[1] 1055228
```

這一行分三段看：`uv run app.py` 是用這個專案裝好的東西執行 app.py；
中間那一段是把伺服器自己印的訊息存進一個檔案，不佔畫面；最後的 `&` 是讓它在後面一直跑，終端機還能繼續打字。
輸出的 `[1]` 是這件在後面跑的工作的編號，第 5 步關它時用得到；後面的長數字每次都不同，不用管它。

等 2 秒讓伺服器開好，再打首頁。`127.0.0.1` 指的是「這台電腦自己」，冒號後面的 8800 是門牌號碼：

```bash
sleep 2; curl 127.0.0.1:8800/
```

```text title="輸出（素材紀錄）"
{"message":"Hello from Flask!"}
```

再帶上名字打 `/hello`（網址裡有問號，要用雙引號包起來）：

```bash
curl "127.0.0.1:8800/hello?name=Amy"
```

```text title="輸出（素材紀錄）"
{"reply":"Hi, Amy! Nice to meet you."}
```

**看到什麼算成功**：兩次都回來一行大括號包住的 JSON，內容就是程式裡寫的那兩句話。你的 API 會回話了。

如果這裡看到的是一行 `Couldn't connect to server`（連不上伺服器），意思是 8800 號埠上**沒有程式在聽**：
伺服器沒開起來，或還沒開好。先等幾秒再打一次；還是一樣，就用上面〈卡住時〉那段話問 AI，把這一步的指令和畫面都貼上。

## 第 5 步：關掉伺服器，再敲一次門

**做什麼**：把在後面跑的伺服器關掉，再打一次首頁。
**為什麼**：親眼看一次「伺服器沒開」時的畫面，以後看到就認得。

`kill %1` 的意思是「關掉第 1 號工作」，也就是剛才在後面跑的伺服器：

```bash
kill %1
```

這個指令當下不印東西。等 1 秒再打首頁：

```bash
sleep 1; curl 127.0.0.1:8800/
```

```text title="輸出（素材紀錄）"
[1]+  Exit 143                uv run app.py > server.log 2>&1
curl: (7) Failed to connect to 127.0.0.1 port 8800 after 0 ms: Couldn't connect to server
```

第一行是終端機在通知你：第 1 號工作（伺服器）結束了。Mac 上這一行的字會略有不同，只要看得出第 1 號工作停了就算成功。
第二行是 curl 說的話，重點在最後的 `Couldn't connect to server`：連不上伺服器。同一個網址，伺服器開著就回話、關掉就連不上：看到這行，第一件事就是回去把伺服器開起來。

## 先猜再看：API 會回什麼？

你已經看過程式，也看過開著和關著的樣子。換幾種網址試試：先猜，再送出看畫面。

<ac-widget src="./widgets/guess-reply.js" title="API 會回什麼？" height="560">

（沒有 JavaScript 時的說明）伺服器開著時：打 `/` 回 `{"message":"Hello from Flask!"}`；
打 `/hello?name=Amy` 回 `{"reply":"Hi, Amy! Nice to meet you."}`；以上兩行取自素材的實際操作紀錄。
照程式推得：`/hello?name=Bob` 回 `{"reply":"Hi, Bob! Nice to meet you."}`；沒帶名字的 `/hello` 回 `{"reply":"Hi, friend! Nice to meet you."}`，
因為程式寫著「讀不到 name 就用 friend」。伺服器關著時，不管打哪個網址，curl 都印出 `Couldn't connect to server`。

</ac-widget>

## 之後請 AI 幫你加功能

會回話之後，下一步通常是多加一個網址。這種事交給 AI 很適合，但要講清楚三件事：改哪個檔、新網址要回什麼、怎麼讓你驗收。
例如把下面這段連同你的 app.py 貼給 AI：

> 這是我的 Flask 程式 app.py（貼在下面）。請幫我加一個網址 `/bye`：帶 `name` 時回 `{"reply": "Bye, 名字!"}`，沒帶時名字用 friend。
> 原本的兩個網址不要動。改完請給我完整的 app.py，讓我整份換掉；
> 再告訴我用哪一行 curl 測試、應該看到什麼。

最後一句最重要：你事先知道「應該看到什麼」，才有東西可以對照。AI 說「加好了」不算數，curl 印出來的那一行才算。

<ac-reveal prompt="你把 AI 給的新 app.py 存好了。伺服器從剛才開到現在都沒關過。這時直接打 `/bye`，會拿到新的回應嗎？">

不會。伺服器還在用它啟動那一刻讀到的舊程式，檔案改了它也不知道。

</ac-reveal>

**驗收照這個順序**：存好新的 app.py 之後，正在跑的伺服器還在用它啟動那一刻讀到的舊程式，不會自己換新
（照這一課的方式啟動時就是這樣，見 [Flask 官方說明](https://flask.palletsprojects.com/en/stable/quickstart/#debug-mode)）。
所以先用 `kill %1` 關掉，再用第 4 步的 `uv run` 重新啟動，然後用 curl 打 `/bye` 並帶上名字，和 AI 說的預期結果對照；
最後再打一次 `/` 和 `/hello`，確認原本的兩個網址還會回話。

## 小測驗

<ac-quiz id="first-api-quiz">
<script type="application/json">
{"questions": [
  {"type": "single",
   "q": "哪一步把 Flask 裝進專案，並記進 `pyproject.toml`？",
   "options": ["`uv init hello`", "`uv add flask`", "`uv run app.py`", "`curl 127.0.0.1:8800/`"],
   "answer": 1,
   "hint": "回去看第 2 步：裝完之後，我們打開了哪個檔案確認？",
   "explain": "`uv add flask` 會把 Flask 裝進這個專案，並記進設定檔。`uv init` 只是建專案，`uv run` 是執行程式，curl 是測試。"},
  {"type": "single",
   "q": "你用 curl 打自己的 API，畫面出現下面這行。最可能的原因是什麼？",
   "code": "curl: (7) Failed to connect to 127.0.0.1 port 8800 after 0 ms: Couldn't connect to server",
   "options": ["程式裡的歡迎詞寫錯了", "8800 號埠上沒有程式在聽，伺服器沒開", "網址裡忘了帶名字", "Flask 的版本太新"],
   "answer": 1,
   "hint": "第 5 步是在什麼情況下看到這一行的？",
   "explain": "第 5 步關掉伺服器後就看到這一行。`Couldn't connect to server` 代表連不上：門後沒有程式在聽。先回去用 `uv run app.py` 把伺服器開起來。程式內容寫錯或沒帶名字，伺服器還是會回話，只是內容不同。"},
  {"type": "single",
   "q": "伺服器開著，你打 `curl 127.0.0.1:8800/hello`（沒帶名字）。會回什麼？",
   "options": ["`{\"reply\":\"Hi, ! Nice to meet you.\"}`", "`{\"reply\":\"Hi, friend! Nice to meet you.\"}`", "`{\"message\":\"Hello from Flask!\"}`", "`Couldn't connect to server`"],
   "answer": 1,
   "hint": "看第 3 步程式裡讀名字的那一行：讀不到時用什麼？",
   "explain": "程式寫的是 `request.args.get(\"name\", \"friend\")`：讀網址裡的 name，讀不到就用 friend。伺服器開著，所以不會是連不上；打的是 `/hello`，所以也不是首頁的歡迎詞。"},
  {"type": "single",
   "q": "AI 幫你在 app.py 加了 `/bye`，你也存好了。伺服器從一開始就開著沒關。用 curl 驗收之前，要先做什麼？",
   "options": ["什麼都不用做，直接打 `/bye`", "重新執行 `uv add flask`", "把伺服器關掉，再用 `uv run` 重新啟動", "把 `pyproject.toml` 刪掉"],
   "answer": 2,
   "hint": "回去看〈之後請 AI 幫你加功能〉裡「驗收照這個順序」那一段。",
   "explain": "伺服器只會用啟動那一刻讀到的程式，改了檔案不會自己換新。先 `kill %1` 關掉、再 `uv run` 啟動，打 `/bye` 看到的才是新程式的回應。Flask 已經裝好，不用再 add。"}
]}
</script>
</ac-quiz>

## 小結

API 就是一支一直開著、在某個埠等網址進來的程式：uv 幫你建專案、裝 Flask、啟動它，curl 幫你敲門。
每一步都有一行「看到就算成功」的證據：`Initialized project`、`+ flask==`、回來的 JSON；看到 `Couldn't connect to server` 就先確認伺服器有沒有開。
之後請 AI 加功能時，先講好「應該看到什麼」，重開伺服器後用 curl 對照，對上了才算數。
