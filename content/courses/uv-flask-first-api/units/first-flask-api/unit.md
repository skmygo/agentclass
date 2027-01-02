---
title: 用 uv 做出你的第一支 Flask API
summary: 四個指令、十五行程式，讓自己電腦上的程式照網址回你一句話；再看懂成功和連不上各長什麼樣。
duration: 15
video: https://youtu.be/CMdaub4gvBs
objectives:
  - 說出四個指令各在做什麼：建專案、裝 Flask、執行、用 curl 測試，以及每一步做完應該看到什麼
  - 判斷 curl 拿回來的東西代表什麼：拿到預期的那段 JSON 是做對了，Couldn't connect to server 是伺服器沒開或網址不對
  - 交代 AI 做一支 API 時要講清楚哪幾件事（網址、帶什麼、回什麼、埠），並要它把測試結果原樣貼回來
---

你做了一個小工具，想讓別的程式或網頁也能來問它、拿到答案，例如輸入一個名字就回一句招呼。這時需要的就是一支 **API**：一支一直開著、等別的程式照網址來問，再回一段資料的程式。這個單元帶你在自己的電腦上從零做出一支，並看懂它做對時、連不上時各長什麼樣。

這一課跟著上方的影片走（片長 1 分 50 秒）。出處：[4 個指令做出第一支 Flask API（YouTube 影片）](https://youtu.be/CMdaub4gvBs)。下面每一步的指令和輸出，都逐字取自這支影片製作時實際跑過的操作紀錄；我們沒有另外重跑，輸出一個字都沒改。紀錄裡的 `/home/demo` 是錄製用的示範帳號資料夾，你看到的會是你自己的資料夾。

## 先認識這次會用到的三樣東西

- **Python**：一種程式語言。這次寫的十五行程式就是 Python。
- **Flask**：用 Python 做 API 的現成工具組。它負責「有人來問哪個網址，就交給哪一段程式回答」，你只要寫每個網址要回什麼。它是別人寫好的程式，裝進你的專案就能用。
- **uv**：替 Python 專案打雜的工具。建資料夾、把 Flask 這類別人寫好的程式裝進來、執行程式，都交給它，一個指令一件事。這裡的專案，就是放一個程式所有檔案的那個資料夾。

等一下讓程式開著等人來問，這支開著的程式叫**伺服器**；我們做的 API 就是一個伺服器。測試時用 **curl**：在終端機裡照網址去敲門、把對方的回答印出來的小工具。

## 準備：打開終端機、裝好 uv

這次要在**終端機**裡打指令：終端機是打指令給電腦的文字視窗。

- **Mac**：按 <kbd>Command</kbd>＋<kbd>空白鍵</kbd>，輸入「終端機」（或 Terminal），按 <kbd>Enter</kbd>。
- **Windows**：先安裝 [Git for Windows](https://git-scm.com/downloads/win)，它附一個叫 Git Bash 的終端機。後面的指令用到 Windows 內建的 PowerShell 不認得的寫法，所以第 1 步起請在 Git Bash 裡打。Windows 這條路（PowerShell 裝 uv、Git Bash 打其餘指令）我們沒有在 Windows 電腦上實際做過；哪一步和課文不一樣，就照下面「卡住時」的方式問 AI。

接著照 [uv 官方的安裝說明](https://docs.astral.sh/uv/getting-started/installation/)裝 uv。下面兩行安裝指令是 2027-01-02 對照官方說明抄下的，之後官方改了，以官方頁面為準。Mac 在終端機貼這一行，它是官方提供的安裝指令，會下載 uv 的安裝程式並直接執行：

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Windows 這一行要貼在 PowerShell 裡（按 <kbd>開始</kbd>鍵，輸入 PowerShell）：

```text
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

裝好後把終端機**整個關掉、重新打開**，新的視窗才找得到 uv。不用另外裝 Python：uv 需要時會自己下載一份（[uv 官方說明](https://docs.astral.sh/uv/concepts/python-versions/)：找不到 Python 時預設會自動下載）。

<ac-callout type="tip" title="卡住時">

每一步都寫了「應該看到什麼」。你看到的不一樣，例如跳出一段英文錯誤訊息、或說找不到 uv，不用自己猜。把你打的指令和終端機上的整段訊息原樣貼給你平常用的 AI，加一句：「我用的是 Mac（或 Windows 的 Git Bash），正在照教學用 uv 做一支 Flask API，這一步的結果和教學不一樣，哪裡不對？要怎麼改？」照它說的做完，再跑一次同一個指令。

第 4 步起有一個例外：伺服器自己的訊息不會印在畫面上，而是存進 server.log 這個檔案（第 4 步會說明）。伺服器開不起來時，真正的原因寫在那裡，要把它的內容一起貼給 AI。

</ac-callout>

## 第 1 步：建一個叫 hello 的專案

[影片 0:10 起](https://youtu.be/CMdaub4gvBs?t=10)

```bash
uv init hello
```

```text title="操作紀錄的輸出（第 1 步）"
Initialized project `hello` at `/home/demo/hello`
```

uv 建了一個 hello 資料夾，裡面放好專案的基本檔案。你的路徑會是你自己的資料夾，其餘應該一樣。接著進到這個資料夾，看看裡面有什麼：

```bash
cd hello
```

```bash
ls
```

```text title="操作紀錄的輸出（第 1 步）"
README.md  main.py  pyproject.toml
```

`cd hello` 打完沒有任何輸出是正常的，它只是走進資料夾。`ls` 列出三個檔案。pyproject.toml 記著這個專案叫什麼、要用到哪些別人寫好的程式，第 2 步會再看它一次；main.py 是 uv 附的範例程式，這次用不到。之後每一步都要在 hello 裡打；重開過終端機的話，先用 `cd hello` 走進來。

## 第 2 步：把 Flask 裝進專案

[影片 0:22 起](https://youtu.be/CMdaub4gvBs?t=22)

```bash
uv add flask
```

```text title="操作紀錄的輸出（第 2 步）"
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

這一個指令做了兩件事。第一，替這個專案準備一個專用的櫃子（第二行的 `.venv`，影片裡叫虛擬環境），裝進這裡的東西只給這個專案用，不會影響電腦上其他程式。第二，把 Flask 和它需要的其他程式一起裝進這個櫃子：`+ flask==3.1.3` 那一行就是 Flask，這次裝到 3.1.3 版。

你的輸出數字多半不一樣：版本號、秒數、Python 的位置都會隨時間和電腦變；電腦上原本沒有 Python 的話，前面還會多幾行下載 Python 的訊息。要對的是兩件事：有建出 `.venv`，清單裡有 `+ flask==`。

再看一次 pyproject.toml，確認 Flask 被記下來了（`cat` 會把檔案的內容整個印在畫面上）：

```bash
cat pyproject.toml
```

```text title="操作紀錄的輸出（第 2 步）"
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

最後幾行的 dependencies 就是「這個專案要用到的程式」清單，裡面多了 flask。記在這裡的好處是：把專案交給別人或 AI，它照這份清單就能裝出一樣的環境。

## 第 3 步：新增 app.py，寫十五行

[影片 0:43 起](https://youtu.be/CMdaub4gvBs?t=43)

這一步不用指令，用編輯器新增一個檔案：

1. 打開你的文字編輯器。有 VS Code 之類的程式編輯器最好；Mac 的「文字編輯」要先在「格式」選單選「製作純文字」；Windows 的「記事本」存檔時，存檔類型選「所有檔案」。
2. 把下面十五行整段貼上。
3. 存檔，檔名打 app.py，存進 hello 資料夾，和 main.py 放在一起。hello 資料夾在你打第 1 步時所在的位置；剛打開終端機沒有換過位置的話，它在你的個人資料夾（Mac 的 Finder 左邊有房子圖示的那一個；Windows 是 C 槽的「使用者」裡、你名字的那一個）。

<ac-code>

```python title="hello/app.py" ln
from flask import Flask, request

app = Flask(__name__)

@app.get("/")  # [!note 首頁 / 交給下面這段]
def home():
    return {"message": "Hello from Flask!"}

@app.get("/hello")  # [!note /hello 交給下面這段]
def hello():
    name = request.args.get("name", "friend")  # [!note 讀網址裡的 name；沒帶就用 friend]
    return {"reply": f"Hi, {name}! Nice to meet you."}

if __name__ == "__main__":
    app.run(port=8800)  # [!note 開在 8800 埠]
```

</ac-code>

不用看懂每個字，認得這三件事就好（點行尾的圓點看說明）：

- 兩個網址各有一段：首頁回一句歡迎詞；/hello 讀你在網址裡帶來的名字，回一句招呼，網址沒帶名字時就招呼 friend。
- 回傳的 `{…}` 會被 Flask 自動變成 **JSON**：程式之間交換資料的格式，一個名稱配一個值，例如 `{"message": "…"}`。（[Flask 官方說明](https://flask.palletsprojects.com/en/stable/quickstart/#apis-with-json)）
- 最後一行讓它開在 8800 這個**埠**：同一台電腦上區分不同程式的門牌號碼，來問的人要敲對門牌。

檔名照打 app.py，不要取名 flask.py，會和 Flask 自己撞名。想確認存對地方，在終端機再打一次 `ls`，清單裡應該多了 app.py。

## 第 4 步：把伺服器開起來，用 curl 敲門

[影片 1:04 起](https://youtu.be/CMdaub4gvBs?t=64)

```bash
uv run app.py > server.log 2>&1 &
```

```text title="操作紀錄的輸出（第 4 步）"
[1] 1055228
```

`uv run` 用這個專案專用的櫃子裡的東西執行 app.py。後面兩段是為了讓你能在同一個視窗繼續打字：`> server.log 2>&1` 把伺服器自己印出來的訊息都存進 server.log 這個檔案，不塞滿畫面；最後的 `&` 讓它**在背景執行**，一直開著、但不佔住終端機。

回來的這一行：`[1]` 是這個終端機裡第 1 個放到背景的工作，後面那串數字是電腦替這支執行中的程式編的號碼，每個人、每一次都不一樣。

接著敲首頁的門。`sleep 2` 是先等 2 秒，讓伺服器有時間開好：

```bash
sleep 2; curl 127.0.0.1:8800/
```

```text title="操作紀錄的輸出（第 4 步）"
{"message":"Hello from Flask!"}
```

127.0.0.1 指的是你自己這台電腦，8800 是剛剛的埠。拿回來的正是首頁那一段寫的歡迎詞。再帶一個名字去敲 /hello（網址裡有問號，要整段用引號包起來，照打就好）：

```bash
curl "127.0.0.1:8800/hello?name=Amy"
```

```text title="操作紀錄的輸出（第 4 步）"
{"reply":"Hi, Amy! Nice to meet you."}
```

問號後面的 name=Amy 就是帶過去的名字，它回了一句有 Amy 的招呼。這兩行你應該一字不差。看到這兩行，你的第一支 API 就做好了。

如果第一個 curl 就說 Couldn't connect to server，伺服器多半沒開起來，例如 app.py 貼漏了一段、或存錯地方。它為什麼沒開起來，寫在 server.log 裡。用第 2 步看 pyproject.toml 的同一個方法打開它：

```bash
cat server.log
```

把印出來的文字整段貼給 AI，照「卡住時」那句話問它。改好之後，再從這一步的第一行重新開一次。

## 第 5 步：關掉伺服器，看連不上長什麼樣

[影片 1:26 起](https://youtu.be/CMdaub4gvBs?t=86)

最後故意把伺服器關掉，再敲一次門，認得失敗的樣子：

```bash
kill %1
```

```bash
sleep 1; curl 127.0.0.1:8800/
```

```text title="操作紀錄的輸出（第 5 步）"
[1]+  Exit 143                uv run app.py > server.log 2>&1
curl: (7) Failed to connect to 127.0.0.1 port 8800 after 0 ms: Couldn't connect to server
```

`kill %1` 關掉這個終端機裡第 1 個背景工作，也就是伺服器；照打就好，不用換成那串號碼。第一行是終端機回報「那個背景工作結束了」。Exit 143 是程式結束時留下的號碼：正常做完是 0，這次伺服器是被我們自己關掉的，所以不是 0。這一行 Mac 上長得不太一樣，不用管。要認得的是最後的 **Couldn't connect to server**：這個埠上沒有程式在等，敲門沒人應。看到它，先確認網址和埠號有沒有打對，再確認伺服器有沒有開著：照第 4 步再開一次、再敲一次；還是連不上，就照第 4 步最後一段看 server.log。

如果第 4 步做了兩次，方括號裡可能是 `[2]`，就把 `%1` 換成 `%2`；如果中間關過終端機，背景的伺服器已經跟著關了，這一步會說找不到那個工作，直接打下一行就好。

## 先猜再敲門

換你判斷：每一張卡是一行 curl，先猜會拿到什麼，再按「敲門」看結果。最後可以換成你的名字。

<ac-widget src="./widgets/knock.js" title="先猜再敲門" height="900">

（沒有 JavaScript 時的替代說明）五種情況：伺服器開著時敲首頁，拿到 `{"message":"Hello from Flask!"}`；敲 /hello 並帶 name=Amy，拿到 `{"reply":"Hi, Amy! Nice to meet you."}`（這兩條取自操作紀錄第 4 步）。敲 /hello 沒帶名字，照 app.py 會拿到 `{"reply":"Hi, friend! Nice to meet you."}`。伺服器關掉後再敲首頁，拿到 Couldn't connect to server（操作紀錄第 5 步）。伺服器開著、埠號卻打成 8880，照程式推得也是連不上。後三條中沒標操作紀錄的，是我們照程式推得、沒有實際跑過。

</ac-widget>

## 請 AI 幫你做的時候，怎麼交代

以後多半是 AI 動手。下面這段可以貼給會在你電腦上動手的 AI（例如 Claude Code），方括號裡換成你要的：

```text title="請 AI 用 uv 做一支 Flask API"
請用 uv 建一個新專案〔hello〕，用 Flask 做一支 API，開在〔8800〕埠：
1. 首頁 / 回〔{"message": "Hello from Flask!"}〕
2. 〔/hello〕從網址讀〔name〕，回〔{"reply": "Hi, 名字! Nice to meet you."}〕；沒帶名字時用〔friend〕
做完請把伺服器開起來，用 curl 分別敲這兩個網址（一次帶 name=Amy），把你打的指令和拿回來的內容原樣貼給我。
```

- 網址、要帶什麼、要回什麼、沒帶時怎麼辦，都寫出來：少寫一項，AI 就得自己決定。
- 指定埠號，你之後才知道要敲哪個門。
- 要它把 curl 的指令和回應**原樣貼回來**。收貨時對兩件事：拿回來的內容和你要的一樣；沒有 Couldn't connect to server。AI 只說「做好了」卻沒有貼回應，就請它補。

換你判斷一次：

<ac-widget src="./widgets/receipt.js" title="哪一份回報可以收？" height="480">

（沒有 JavaScript 時的替代說明）三份示範回報，都是我們寫的，不是真的 AI 輸出。回報 A 只說「做好了，app.py 一共 15 行，開在 8800 埠」；回報 B 只列了 hello 資料夾裡的檔案和 Flask 的版本。兩份都沒有貼回 curl 的指令和回應，檔案在、Flask 裝好，不代表伺服器開得起來、回得對，先別收。回報 C 貼了兩行 curl，拿回來的是 `{"message":"Hello from Flask!"}` 和 `{"reply":"Hi, Amy! Nice to meet you."}`，和交代的一樣、沒有連不上，可以收。

</ac-widget>

## 小測驗

<ac-quiz id="first-flask-api-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "第 2 步打了 `uv add flask`，它替你做了哪兩件事？",
      "options": [
        "替專案準備一個專用的櫃子，把 Flask 和它需要的程式裝進去，並記進專案的清單",
        "把 app.py 寫好，並把伺服器開起來",
        "在網路上發布你的 API",
        "把電腦上所有 Python 程式都更新到最新版"
      ],
      "answer": 0,
      "hint": "回頭看第 2 步輸出底下的說明，以及再看一次 pyproject.toml 那一段。",
      "explain": "輸出裡建出 `.venv` 那一行就是準備專用的櫃子，`+ flask==` 那幾行是裝進去的程式；清單的 dependencies 裡也多了 flask。程式要到第 3 步才寫、第 4 步才開起來。"
    },
    {
      "type": "single",
      "q": "你敲 `curl 127.0.0.1:8800/`，拿到 Couldn't connect to server。最先該確認什麼？",
      "options": [
        "app.py 回的歡迎詞是不是打錯字",
        "伺服器有沒有開著，以及網址和埠號有沒有打對",
        "Flask 是不是最新版",
        "電腦有沒有連上網際網路"
      ],
      "answer": 1,
      "hint": "看第 5 步最後一段：這句話代表埠上怎麼了？",
      "explain": "Couldn't connect to server 表示那個埠上沒有程式在等。可能是伺服器沒開（第 5 步故意關掉就是這樣），也可能是埠號打錯，敲到沒人的門。歡迎詞打錯字的話，會拿到回應，只是內容不對。"
    },
    {
      "type": "single",
      "q": "伺服器開著，你敲 `curl \"127.0.0.1:8800/hello\"`，網址沒有帶名字。會拿到什麼？",
      "options": [
        "Couldn't connect to server",
        "`{\"reply\":\"Hi, friend! Nice to meet you.\"}`",
        "`{\"message\":\"Hello from Flask!\"}`",
        "什麼都不會回"
      ],
      "answer": 1,
      "hint": "看 app.py 讀名字那一行的說明：沒帶名字時用什麼？",
      "explain": "app.py 讀名字時寫了「沒帶就用 friend」，所以會招呼 friend。伺服器開著，所以不會連不上；敲的是 /hello，所以也不會是首頁的歡迎詞。"
    },
    {
      "type": "single",
      "q": "AI 說：「API 做好了，開在 8800 埠。」下面哪一個最能讓你確認它真的能用？",
      "options": [
        "AI 說它寫了十五行",
        "hello 資料夾裡有 app.py",
        "它貼回 curl 敲兩個網址的指令和回應，內容和你要的一樣",
        "它說裝好了 Flask 3.1.3"
      ],
      "answer": 2,
      "hint": "看「怎麼交代」最後一點：收貨時對哪兩件事？",
      "explain": "檔案存在、Flask 裝好，都不代表伺服器開得起來、回得對。真的敲門拿到你要的內容，才是它能用的證據。"
    },
    {
      "type": "single",
      "q": "第 4 步開伺服器時，最後加了 `&` 讓它在背景執行。為什麼要這樣？",
      "options": [
        "讓伺服器跑得比較快",
        "讓伺服器一直開著，同一個終端機還能繼續打 curl 去敲門",
        "讓別台電腦也能連進來",
        "讓 Flask 自動更新"
      ],
      "answer": 1,
      "hint": "看第 4 步第一段說明：`&` 讓它怎麼執行？",
      "explain": "伺服器要一直開著，curl 才敲得到門。放到背景，它開著等人來問，終端機也空出來讓你打下一行；第 5 步把它關掉，再敲就連不上了。"
    }
  ]
}
</script>
</ac-quiz>

## 小結

四個指令各做一件事：`uv init` 建專案、`uv add` 裝 Flask、`uv run` 把伺服器開起來、curl 去敲門看回應。拿到你要的那段 JSON，就是做對了；看到 Couldn't connect to server，先查伺服器開著沒、網址埠號對不對。之後交給 AI 做，就把網址、帶什麼、回什麼、埠號講清楚，並要它把 curl 的回應原樣貼回來。回[課程首頁](../)。
