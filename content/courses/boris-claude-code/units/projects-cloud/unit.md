---
title: 工作交給 Project，放在雲端跑（第 1、2 則）
summary: Boris Cherny 大部分的工作放在 Projects，而且都在雲端跑。先弄懂這兩件事在解決什麼，再決定你的哪些事適合。
duration: 10
objectives:
  - 說出 Project 和單獨交代一件事差在哪裡，為什麼 Boris 不再一直切換視窗
  - 判斷一件事該放 Project、單獨交給雲端，還是留在自己的電腦
  - 把一批事情一次交代清楚，並看得出哪件做完、哪件在等你
---

你請三個 AI 同時做三件事，開了三個視窗。第一個問了你一個問題，停在那裡，你沒看到。切過去回答完，第二個又停了。一天下來，你沒做什麼事，都在切視窗。

這是 Boris Cherny 說的舊日子。Boris 在 2024 年做出 Claude Code（Anthropic 的 AI 工具，會自己動手寫程式、改檔案），2026 年 12 月 23 日在 X 上連發貼文，一共 12 則，說明自己現在怎麼用它。開場有一句：

> “The way I use it now is different than how I used it a year ago.”
>
> 我現在用它的方式，和一年前不一樣了。
>
> —— Boris Cherny，2026-12-23，[X 貼文開場](https://x.com/bcherny/status/2135821781680509089)

這門課一個單元講兩則，照原本的編號。每一則都把三種話分開：

- **Boris 說的**：原貼文的內容。提到數字或公司內部做法的，是 Boris 與 Anthropic 自己的說法。
- **官方文件說的**：Anthropic 的說明文件，我們在 2026-12-24 查的。功能常改，動手前點連結再看一次。
- **課程補充**：我們加的說明、例子，和可以直接貼上的話。

整門課用同一個我們編的例子：小安替社區共讀室做了一個借書網站，程式放在 GitHub。GitHub 是存放程式的網站，每次改了什麼都留著；放在上面的一個專案叫 **repo**，想成一個有修改紀錄的資料夾就好。

## 第 1 則：大部分工作放在 Projects

> “I do 95% of my work in Projects, and 5% in Tag”
>
> 我 95% 的工作在 Projects 裡做，5% 在 Tag。
>
> —— Boris Cherny，2026-12-23，[X 貼文第 1 則](https://x.com/bcherny/status/2135821783450460597)

### 這是什麼，為什麼這樣做

**Project** 是一個長期的對話。你把事情丟進去，Claude 像組長一樣分工：每件事交給一個**子代理**（subagent，Claude 另外派出去、專心做一件事的分身），在**雲端**做，也就是用 Anthropic 準備的電腦，不佔你的。做完回報，需要你時才來找你。（官方文件把 Project 派出去的叫 thread，意思差不多：各做各的，再回來報告。）

剩下的 5% 是 **Tag**：住在 Slack（公司用的聊天軟體）裡的 Claude，同事在聊天時叫它一聲，就能把事情交給它。

**Boris 說的**：以前要開很多視窗，輪流去看哪個 Claude 卡住了。

> “it fragments your attention, and you spend all your time switching between tabs rather than doing the work.”
>
> 它把你的注意力切碎，你的時間都花在切換分頁，而不是做事。
>
> —— Boris Cherny，[第 1 則](https://x.com/bcherny/status/2135821783450460597)

有了組長，你只要看一個地方。

<ac-diagram title="示意圖：一個 Project 怎麼運作（課程自製，不是產品畫面）">
<script type="application/json">
{
  "nodes": [
    { "id": "you", "label": "你", "sub": "說要什麼、做決定", "kind": "user", "detail": "你只在一個對話裡交代和回答，不用輪流切視窗。" },
    { "id": "lead", "label": "Project", "sub": "Claude 當組長", "kind": "box", "detail": "把你丟進來的事分出去，記得誰在做什麼。" },
    { "id": "a", "label": "修預約按鈕", "sub": "雲端", "kind": "server", "detail": "一件事一個分身，彼此不會互相等。" },
    { "id": "b", "label": "改開放時間", "sub": "雲端", "kind": "server", "detail": "先做完的先回報。" },
    { "id": "c", "label": "整理常見問題", "sub": "雲端", "kind": "server", "detail": "遇到要你決定的事，回到組長那裡，再由組長來問你。" }
  ],
  "edges": [
    { "from": "you", "to": "lead", "label": "一批事情" },
    { "from": "lead", "to": "a", "both": true },
    { "from": "lead", "to": "b", "both": true },
    { "from": "lead", "to": "c", "both": true }
  ],
  "steps": [
    { "title": "你一次交代", "text": "三件事寫在同一段話裡，丟進 Project。", "edges": ["you->lead"] },
    { "title": "組長分工", "text": "Claude 把三件事分給三個分身，同時進行。", "edges": ["lead->a", "lead->b", "lead->c"] },
    { "title": "需要你時才來找你", "text": "做完的、卡住的都回到同一個對話，你在這裡看結果、做決定。", "nodes": ["you", "lead"], "edges": ["you->lead"] }
  ]
}
</script>
</ac-diagram>

Boris 也提醒，這不是唯一的做法，很多同事用別的方式：

> “There's no one size fits all approach -- everyone is different.”
>
> 沒有一種做法適合所有人，每個人都不一樣。
>
> —— Boris Cherny，[第 1 則](https://x.com/bcherny/status/2135821783450460597)

### 官方文件說的：怎麼開、誰能用

| 要知道的 | 官方說法（2026-12-24 查） |
|---|---|
| 從哪裡進去 | [claude.ai/code](https://claude.ai/code)，或 Claude 桌面版 App 的 Code 分頁，左側選 Projects；沒看到就點 More |
| 誰能用 | Pro、Max、Ultra、Team、Enterprise 方案，目前是**公開測試版**。個人方案分批開放，看不到可以[登記候補](https://claude.com/form/projects)；公司方案要請管理者打開 |
| 要先準備 | 要改程式，程式得放在 GitHub；只處理文件，可以直接上傳 |
| 要留意 | 比單獨交代一件事更快用掉方案的額度，Pro 特別明顯 |

出處：[Projects 說明](https://code.claude.com/docs/en/claude-projects)。Tag 只有 Team 和 Enterprise 方案能用，在頻道裡的用量另外計費（[Claude Tag 說明](https://claude.com/docs/claude-tag/overview)）。

### 怎麼開始用

點 New project，取個名字，選你的 repo 或上傳檔案，再把這段貼進去，〔〕裡換成你的：

<ac-code wrap>

```text title="給 Project 的第一段話（課程補充）"
這個 Project 的目標：〔社區共讀室的借書網站，讀者用手機也能順利借到書〕。

這次有三件事，請分開進行：
1. 〔讀者說預約按鈕按了沒反應，找出原因並修好〕
2. 〔首頁的開放時間改成週二到週日〕
3. 〔把讀者常問的問題整理成一頁〕

能自己決定的就直接做。需要我決定的，一次講清楚有哪些選擇、你建議哪一個。
每件做完，告訴我：改了什麼、你怎麼確認是好的、我要去哪裡看。
```

</ac-code>

**還看不到 Projects 怎麼辦？** 把三件事拆開，一次交代一件，同一段話只留那一件；怎麼交代，第 2 則會示範。官方文件也說，一次就做得完的單一件事，直接開一個雲端工作比較合適。

### 怎麼知道有沒有做對

- 不用一件一件點開，你就說得出哪件做完、哪件在等你。
- 做完的每一件都有東西可以看，不是只有一句「好了」。
- 它來找你，是為了真的要你決定的事。一直問小事，多半是目標沒講清楚，把答案補進 Project 的目標裡。

## 第 2 則：全部放在雲端跑

> “I run everything in the cloud”
>
> 我所有東西都在雲端跑。
>
> —— Boris Cherny，2026-12-23，[X 貼文第 2 則](https://x.com/bcherny/status/2135821785723757018)

### 這是什麼，為什麼這樣做

第 1 則說過，**雲端**是 Anthropic 準備的電腦。Boris 不只 Project，幾乎所有工作都放在那裡。

**Boris 說的**：以前在自己的筆電上跑，筆電得一直開著，同一份程式要存好幾份，同時跑太多還會當機。大約六個月前全部搬到雲端：

> “After a bit of setup, the pain was gone, and Claude could run for hours, days, and weeks unattended without me having to babysit it.”
>
> 花一點時間設定之後，這些麻煩就沒了；Claude 可以連續跑幾小時、幾天、幾星期，不用我在旁邊顧著。
>
> —— Boris Cherny，[第 2 則](https://x.com/bcherny/status/2135821785723757018)

也有例外。只跟自己電腦有關的事，還是在自己的電腦上做：

> “I still use local sessions for local-only tasks (eg. debugging slow wifi, cleaning up my hard drive), but everything else happens in the cloud.”
>
> 只跟這台電腦有關的事，我還是在自己的電腦上做（例如查 Wi-Fi 為什麼慢、清理硬碟），其他全部在雲端。
>
> —— Boris Cherny，[第 2 則](https://x.com/bcherny/status/2135821785723757018)

### 官方文件說的：怎麼開、誰能用

| 要知道的 | 官方說法（2026-12-24 查） |
|---|---|
| 從哪裡進去 | [claude.ai/code](https://claude.ai/code)，連上 GitHub、選一個 repo，直接說要做什麼。Claude 手機 App 也能看進度 |
| 誰能用 | Pro、Max、Ultra、Team 方案；Enterprise 要有包含 Claude Code 的席次 |
| 費用 | 算在方案的用量裡，雲端的電腦不另外收費 |
| 要留意 | 它拿到的是 GitHub 上那一份。只存在你電腦裡的檔案和設定，它預設看不到（另有把電腦接上雲端的設定，要自己打開） |

出處：[雲端工作的快速上手](https://code.claude.com/docs/en/web-quickstart)、[詳細說明](https://code.claude.com/docs/en/claude-code-on-the-web)。

### 怎麼開始用

它做完，會把修改放在旁邊等你看，這份申請叫 **PR**（pull request）：「我改了這些，請看過再收進正式版。」PR 還沒收進去之前，正式版不會變。想更保險，請 Claude 教你在 GitHub 打開「主分支保護」，讓任何修改都得先經過 PR（[說明](https://code.claude.com/docs/en/routines#repositories-and-branch-permissions)）。

<ac-code wrap>

```text title="交給雲端的一件事（課程補充）"
請做這件事：〔讀者說預約按鈕按了沒反應，找出原因並修好〕。

開始前先告訴我：這件事需要的東西，你在這裡都看得到嗎？缺什麼就列出來，不要用猜的。
都有的話，不用等我，直接做完。
做完開一份 PR，寫清楚：改了什麼、你怎麼確認修好了、還有什麼沒確認到。
```

</ac-code>

### 怎麼知道有沒有做對

- 闔上筆電，過一陣子用手機打開，工作還在往前走。
- PR 裡只有你要的那件事，沒有順手改別的。
- 「還有什麼沒確認到」有寫。整份都說沒問題、又看不到它怎麼確認的，先請它補。

## 換你分：這件事放哪裡做

小安手上有六件事（我們編的）。選完會看到理由。

<ac-widget src="./widgets/sort.js" title="這件事放哪裡做？" height="430">
<script type="application/json">
{
  "ask": "這件事放哪裡做？",
  "buckets": [
    { "id": "project", "name": "放進 Project", "sub": "會一直有新的事進來" },
    { "id": "cloud", "name": "單獨交給雲端", "sub": "一件事，做完就結束" },
    { "id": "local", "name": "留在自己的電腦", "sub": "只跟這台電腦有關" }
  ],
  "cards": [
    { "t": "接下來一個月，讀者的問題和小修改會一直進來。", "a": "project", "why": "事情會一直來，放在同一個對話，規則講一次就好，也看得到哪件在等你。", "no": { "cloud": "一件一件單獨開，過幾天你又回到到處找哪件做到哪裡。", "local": "這跟你這台電腦沒有關係，筆電闔上就停了。" } },
    { "t": "首頁的開放時間寫錯了，改成週二到週日，就這一件。", "a": "cloud", "why": "一次就做得完，單獨交代最省事，也比較省額度。", "no": { "project": "可以，但只有一件小事，不必為它開一個長期的 Project。", "local": "程式在 GitHub 上，雲端拿得到，不用佔你的電腦。" } },
    { "t": "筆電的 Wi-Fi 突然變很慢，想找出原因。", "a": "local", "why": "問題在這台電腦上，雲端的電腦看不到。這正是 Boris 舉的例子。", "no": { "project": "Project 預設在雲端跑，看不到你家的 Wi-Fi。", "cloud": "它在雲端，看不到你家的 Wi-Fi。" } },
    { "t": "共讀室和兩個友館各有一個網站，三個都要換成新的電話號碼。", "a": "project", "why": "同一個目標、好幾個地方要改，可以同時分頭做，再一起看結果。", "no": { "cloud": "也做得到，但三個分開顧，又要輪流去看。", "local": "三個網站的程式都在 GitHub 上，不需要你的電腦。" } },
    { "t": "硬碟快滿了，找出用不到的大檔案。", "a": "local", "why": "檔案在你的電腦裡，只有在這台電腦上才看得到。", "no": { "project": "Project 預設在雲端跑，看不到你硬碟裡的檔案。", "cloud": "雲端看不到你硬碟裡的檔案。" } },
    { "t": "有讀者說搜尋書名找不到書，要查原因並修好。", "a": "cloud", "why": "單獨一件事，交代清楚就讓它跑完，做好再看那份 PR。", "no": { "project": "如果你已經有這個網站的 Project，丟進去也很好；單看這一件，直接交代就夠。", "local": "網站的程式在 GitHub 上，不需要你的電腦。" } }
  ],
  "end": "先問兩個問題就好：需要的東西在不在 GitHub 上（或能不能上傳）？後面還會不會一直有同類的事？"
}
</script>

（沒有 JavaScript 時的替代內容）六件事可以這樣分：

| 這件事 | 放哪裡 | 為什麼 |
|---|---|---|
| 接下來一個月，問題和小修改會一直進來 | Project | 事情一直來，放在同一個對話好追蹤 |
| 只改首頁的開放時間 | 單獨交給雲端 | 一次就做得完 |
| 筆電的 Wi-Fi 變慢 | 自己的電腦 | 雲端看不到這台電腦 |
| 三個網站都要換電話號碼 | Project | 同一個目標，分頭進行 |
| 找出硬碟裡用不到的大檔案 | 自己的電腦 | 檔案只在這台電腦裡 |
| 搜尋書名找不到書，要修好 | 單獨交給雲端 | 單獨一件事 |

</ac-widget>

## 小測驗

<ac-quiz id="projects-cloud-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "Boris 說，以前開很多視窗輪流看，問題出在哪裡？",
      "options": [
        "視窗開太多，每個 Claude 都會變笨",
        "注意力被切碎，時間花在切換，不是做事",
        "每個視窗都要另外付一次錢",
        "同事看不到你在做什麼"
      ],
      "answer": 1,
      "hint": "回到第 1 則的第二句引文：時間都花在哪裡？",
      "explain": "原文說注意力被切碎，時間都花在切換分頁。Project 把分工交給 Claude，需要你時才來找你，你只要看一個地方。"
    },
    {
      "type": "single",
      "q": "小安只想把網站上寫錯的一個電話號碼改掉，之後也沒有別的事。怎麼交代最合適？",
      "options": [
        "開一個 Project，寫好長期目標，再把這件事丟進去",
        "等累積到十件事，再一起交代",
        "單獨交給雲端做，做完看那份 PR",
        "一定要在自己的筆電上做，雲端改不了網站"
      ],
      "answer": 2,
      "hint": "想一想：這是一次就做得完的事，還是會一直有新的事進來？",
      "explain": "一次就做得完的單一件事，直接開一個雲端工作比較合適；Project 適合會一直產生新工作的事，也比較快用掉額度。"
    },
    {
      "type": "single",
      "q": "小安昨晚在筆電上改了借書規則的檔案，還沒放上 GitHub，就請雲端的 Claude「照新規則改網站」。會怎樣？",
      "options": [
        "它看不到那個檔案，要先放上去或直接貼給它",
        "它會自動連到小安的筆電去拿",
        "它會等筆電打開，再繼續做",
        "沒有影響，雲端和筆電是同一份"
      ],
      "answer": 0,
      "hint": "回到第 2 則的表格「要留意」：雲端拿到的是哪一份？",
      "explain": "雲端拿到的是 GitHub 上那一份，只存在你電腦裡的檔案它看不到。所以那段話才會請它開始前先說缺什麼。"
    },
    {
      "type": "single",
      "q": "雲端的 Claude 開了一份 PR 給小安。這時候，正式的借書網站怎麼樣了？",
      "options": [
        "已經換成新的了，讀者馬上看得到",
        "暫時關閉，等小安看完才會打開",
        "舊的已經刪掉，新的還沒放上去",
        "還是原來的樣子，等小安點頭才會收進去"
      ],
      "answer": 3,
      "hint": "PR 是一份申請：它在請你做什麼？",
      "explain": "PR 的意思是「我改了這些，請看過再收進正式版」。你沒有點頭，正式的網站不會變。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="projects-cloud-practice" title="把一批事情一次交出去">

- [ ] 寫下你這星期想請 Claude 做的三件事，用剛才的兩個問題分一分。應該看到：每一件都說得出該放 Project、單獨交給雲端，還是留在自己的電腦。
- [ ] 把「給 Project 的第一段話」換成你的內容，貼給 Claude；還看不到 Projects，就挑一件用「交給雲端的一件事」那段。應該看到：它先說缺什麼，或直接開始做。
- [ ] 去做別的事，過一陣子再回來。應該看到：不用逐件點開，就知道哪件做完、哪件在等你。
- [ ] 挑一件做完的，看它寫的「怎麼確認」。應該看到：有畫面或結果可以看；只有一句「好了」，就請它補。

</ac-checklist>

## 小結

Project 解決的是「你一直切來切去」，雲端解決的是「你的電腦得一直開著」。兩個都要付費方案，Projects 還是測試版；用不到時，把事情拆成一件一件交代，效果也不差。

可是讓它自己跑幾個小時，中間不會一直停下來問你嗎？下一個單元〈[讓它自己跑，也讓它自己檢查](../auto-verify/)〉講這件事。
