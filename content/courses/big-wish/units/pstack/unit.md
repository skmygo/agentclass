---
title: 把願望存成按鈕：pstack 入門
summary: 打開 Lauren Tan 的工具包 pstack，會發現好用的工具常常只是一句存起來的好願望。最後替自己做一個。
duration: 15
objectives:
  - 說得出 skill 是什麼：存起來、下次叫得出來的一段願望
  - 看不懂、怕它聽錯、說不清楚的時候，知道該按哪個按鈕
  - 把自己的願望存成按鈕，不安裝任何東西也能用
  - 帶走一份從明天開始的五天小計畫
---

你手上有一張願望卡了。可是每次要用，都得找出來重貼一遍。

Lauren Tan 的做法，是把常對 AI 說的話存成按鈕。她把這些按鈕放進一個公開的工具包，叫做 <ac-term def="Lauren Tan 公開分享的工具包，裡面是她常用的提示詞和工作方法。">pstack</ac-term>。〈[說你要什麼](../goal-vs-steps/)〉那句「說人話」，就是從裡面的 `/bro` 翻譯來的。打開 `/bro`，全部就這三句話：

> “Restate your last message. Stop using jargon and speak coherently. State it more simply and concisely, like one human talking to another.”
>
> 把你上一則訊息重說一遍。不要用術語，話要講得清楚。說簡單一點、短一點，像一個人在跟另一個人講話。
>
> —— Lauren Tan，[pstack 的 /bro](https://github.com/cursor/plugins/blob/main/pstack/skills/bro/SKILL.md)

就這樣，沒有別的了。**工具，就是把一句好願望存起來。**

下面有六種你遲早會碰到的狀況。選一個按鈕按下去，看對話會怎麼變，再把按鈕翻開。

<ac-widget id="pstack-cards" src="./widgets/cards.js" title="遇到這種狀況，按哪個按鈕？" height="620">

（沒有 JavaScript 時的替代內容）六種狀況，各有一段話可以貼。〔〕裡換成你自己的：

1. **它說了一大段，你看不懂。** 按 `/bro`（說人話），或直接貼：「把你上一則訊息重說一遍。不要用術語，話要講得清楚。說簡單一點、短一點，像一個人在跟另一個人講話。」
2. **還沒開始做，你怕它聽錯。** 按 `/in-your-own-words`（先說一遍給我聽），或直接貼：「用你自己的話說一遍：你認為我的目標是什麼？我想解決的是什麼問題？」
3. **知道自己要什麼，可是說不出來。** 按 `/reframe`（教我內行的詞），或直接貼：「我想做的是〔用你自己的話說〕。教我 8 個內行人會用的詞，每個用一句白話解釋，再用這些詞把我的描述重寫一遍。」
4. **願望寫好了，可是你覺得太淺。** 按 `/sharpen`（把願望問深），或直接貼：「這是我的願望〔貼上〕。我要的是更深，不是更大。這一行最厲害的人會怎麼要求？有什麼能證明結果是對的？照這樣重寫一遍，先不要動手做。」
5. **它要做很久，你不會在旁邊看。** 按 `/show-me-your-work`（留下紀錄），或直接貼：「每做一個決定就記一行：做了什麼決定、為什麼、證據在哪裡、結果怎樣。證據要是我查得到的東西。」
6. **裝了 pstack，不知道按哪一個。** 按 `/poteto-help`（不知道按哪個），或直接貼：「我卡在這裡〔說說你的狀況〕。先不要動手做。告訴我，我應該對你說哪一段話。」

</ac-widget>

## 一個按鈕，就是一個文字檔

這種按鈕的正式名稱叫 <ac-term def="存起來、下次叫得出來的一段願望。它是一個叫 SKILL.md 的純文字檔。">skill</ac-term>。說是「按」，其實是在對話框打一個斜線，再打它的名字。

每個 skill 都是一個文字檔，檔名固定叫 `SKILL.md`，用記事本就打得開。這是 `/bro` 的檔案，從頭到尾就這麼長：

<ac-code wrap>

```yaml title="bro/SKILL.md"
---
name: bro
description: Restate the last message in plain human language, with no jargon.
disable-model-invocation: true
---

Restate your last message. Stop using jargon and speak coherently. State it more simply and concisely, like one human talking to another.
```

</ac-code>

從上往下看：

- `name` 是按鈕的名字。打 `/bro` 就是在叫它。
- `description` 用一句話說它是做什麼的。
- `disable-model-invocation: true` 的意思是：你按了，它才會動。AI 不會自己跑去用它。
- 最下面那三句，就是你按下去的時候，交給 AI 的話。**這就是願望。**

有的按鈕長得多。`/show-me-your-work` 大約有 1,000 個英文字，還附了一支幫忙記錄的小程式。不過打開來，大部分還是寫給 AI 看的話。

<ac-callout type="warning" title="別人做的按鈕，先翻開再用">

按鈕裡寫什麼，AI 就會照著做。用之前先打開看一眼：它會不會刪東西、寄東西、花錢？看不懂英文，就把內容貼給 AI，請它用白話說給你聽。

</ac-callout>

## 同一段話貼了第二次，再存

剛剛的「先說一遍給我聽」，背後有個小故事。2026 年 9 月 29 日，Lauren Tan [發文說](https://x.com/poteto/status/2104744961904394699)，這句話成了她最近最常用的<ac-term def="你交給 AI 的那段要求。這門課也叫它「願望」。">提示詞</ac-term>之一。兩個星期後，10 月 13 日，她才[把它做成按鈕](https://x.com/poteto/status/2110047236369547621)。

先是常常用到，後來才存起來。pstack 的新手指南也這樣建議：

> “You don't need many skills on day one, or even this whole plugin. Prompt plainly, watch where agents fail, and add a skill or a check when the same failure shows up twice.”
>
> 第一天不需要一大堆 skill，連 pstack 這一整包都不一定需要。先用平常的話提出要求，看 AI 在哪裡出錯。同一種錯出現第二次，再加一個 skill 或一個檢查。
>
> —— [pstack 指南：Make it yours](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/09-make-it-yours.md)（Lauren Tan 的 pstack）

**用白話說：** 先別忙著存。等你發現自己在貼同一段話，而且是第二次了，那段話就值得存。

<ac-compare>
<ac-pane label="先不用存">

「幫我想三個週年慶的活動名稱。」

這件事一年一次。直接問就好。

</ac-pane>
<ac-pane label="值得存" tone="good">

「幫我回這封客人的信。他提到的每一件事都要回答到。只寫草稿，不要寄出。」

天天都有信要回。要求每次都一樣，不同的只有那封信。

</ac-pane>
</ac-compare>

## 換你做一個

填三格，按鈕就做好了。在〈[學更多詞](../more-words/)〉做過願望卡的話，它會自動帶進來；沒做過，就拿「打烊日報」來改。

存之前，記得把**只有這一次才對的東西**拿掉。願望卡寫著「上個月 1,240 張訂單」，存成按鈕，下個月就錯了。改成「我這次給你的訂單」，每個月都能按。

<ac-widget id="pstack-make" src="./widgets/make-skill.js" title="做自己的按鈕" height="900">

（沒有 JavaScript 時的替代內容）照著下面這個樣子，換成你自己的名字、說明和願望：

```yaml title="closing-report/SKILL.md"
---
name: closing-report
description: "每天打烊後，把當天的訂單整理成日報。"
disable-model-invocation: true
---

目標：把我這次給你的訂單，整理成店長三十秒看得完的日報。
驗收：列出總杯數和總金額，寫出你是怎麼加的，我要拿來對收銀機。
界線：看不懂的訂單先列出來問我，不要自己猜。
回報：最多五行。最後一行寫明天要注意什麼。
```

- 不裝任何工具：把最下面四行存進備忘錄，標題用中文也可以。要用的時候貼進 ChatGPT。
- 要放進下面兩個工具，名字只能用英文小寫、數字和 `-`，而且要跟資料夾的名字一樣。
- 用 Claude Code：放在 `~/.claude/skills/closing-report/SKILL.md`。
- 用 Cursor（現在改名叫 Grok Build）：放在 `~/.cursor/skills/closing-report/SKILL.md`。

路徑開頭的 `~` 是你電腦裡自己的資料夾。位置出自 [Claude Code](https://code.claude.com/docs/en/skills) 與 [Grok Build（原本的 Cursor）](https://docs.grok.com/build/agents-window/skills) 的官方文件。

</ac-widget>

## 不裝任何東西，也有按鈕可以按

真正有用的是那段話，軟體只是幫你少打幾個字。下面三個地方都能存：

1. **備忘錄。** 標題寫 `/打烊日報`，內容貼整段願望。要用的時候搜尋這個名字，複製，貼上。
2. **iPhone 的「替代文字」。** 打開「設定」，依序點「一般」「鍵盤」「替代文字」。把整段話貼進上面那一格（「詞句」或「字詞」），在「輸入碼」填 `bro`。以後打 `bro`，它就會換成那段話。步驟出自 [Apple 的使用手冊](https://support.apple.com/zh-tw/guide/iphone/iph6d01d862/ios)，適合像 `/bro` 這種短的。Android 各家鍵盤的做法不同，用鍵盤的名字加「個人字典」去搜尋。
3. **ChatGPT 裡的 Skills。** 2026 年 12 月的[官方說明](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)寫著，目前開放給符合資格的 Business、Enterprise、Healthcare、Edu 帳號。你的帳號裡找不到，用前兩種就好。

## 想裝 pstack 的話（選修）

pstack 是一個<ac-term def="裝進 AI 工具裡，讓它多出新功能的一包東西。">外掛</ac-term>，要裝進 Claude Code 或 Cursor（現在改名叫 Grok Build）才能用。這兩個都是 <ac-term def="會自己動手做事的 AI，例如能讀檔案、改檔案、執行程式。">AI 代理</ac-term>，會自己讀檔案、改檔案。你的電腦上沒有它們的話，直接跳到下一節，前面那些話照樣能用。

<ac-tabs label="你用的是哪一個">
<ac-tab label="Claude Code">

在對話框輸入這兩行，一次一行：

<ac-code wrap>

```text title="在 Claude Code 的對話框輸入"
/plugin marketplace add cursor/plugins
/plugin install pstack@cursor-plugins
```

</ac-code>

在 Claude Code 裡，名字前面要多打 `pstack:`。例如 `/bro` 要打成 `/pstack:bro`。

</ac-tab>
<ac-tab label="Cursor（Grok Build）">

在對話框輸入這一行：

```text title="在 Cursor（Grok Build）的對話框輸入"
/add-plugin pstack
```

裝好之後直接打 `/bro`。這一行要登入才能試，我們沒有跑過，是照 pstack 的說明頁抄下來的。

</ac-tab>
</ac-tabs>

兩種裝法都出自 [pstack 的說明頁](https://github.com/cursor/plugins/blob/main/pstack/README.md)。Claude Code 的部分，我們在一台全新的機器上真的裝過一次，用的是<ac-term def="用打字來操作電腦的視窗。">終端機</ac-term>版的指令。`claude plugin` 和對話框裡的 `/plugin` 做的是同一件事：

<ac-run src="./runs/install-claude-code.json" focus='["Version: 0.15.51", "Restate your last message."]'></ac-run>

第 3 步看得到版本是 0.15.51。第 4 步打開 `/bro`，就是你在最前面看過的那三句話。有些指令最後面多了 `| cat`，那只是讓紀錄好讀，你不用打。

自己做的按鈕，我們也放進去試過：

<ac-reveal prompt="把自己寫的檔案放進資料夾，沒有安裝、也沒有登入，Claude Code 認得這個按鈕嗎？">

認得。按鈕就是一個檔案，放對位置就行。我們把「打烊日報」放進去，請 Claude Code 檢查格式，再看它列出來的按鈕名單。

<ac-run src="./runs/my-button.json" focus='["Validation passed", "closing-report"]'></ac-run>

</ac-reveal>

到這裡都不用登入。真的按下去、看 AI 怎麼回答，才要登入自己的帳號。這一段我們沒有錄。

裝好之後，先按 `/poteto-help`，說說你的狀況，它會告訴你該用哪一個。你可能還會看到 `/poteto-mode`、`/arena`、`/swarm` 這幾個名字。它們主要是寫程式的人在用，會一次找好幾個 AI 一起做，用量也比較多。晚一點再碰就好。

## 她說，這個工具會慢慢消失

12 月初有人在 X 上跟 Lauren Tan 聊到 pstack，她這樣回：

> “pstack is a disappearing plugin … you can think of it as a temporary patch until the models naturally do these things”
>
> pstack 是一個會慢慢消失的外掛……你可以把它當成暫時的補丁，用到 AI 自己就會做這些事為止。
>
> —— Lauren Tan，2026-12-06，[X 貼文](https://x.com/poteto/status/2129623012693725272)

所以不用急著背按鈕的名字。這一版的 pstack 有 60 個，下一版可能就不一樣了。

值得帶走的是後面的習慣：看不懂，就叫它說人話。怕它聽錯，就請它先說一遍。它說做好了，就請它拿證據出來。這幾句話，換哪一個 AI 都能說。

## 小測驗

<ac-quiz id="pstack-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "朋友說：「我不會寫程式，沒辦法做自己的 skill。」哪一句回答最對？",
      "options": [
        "對，skill 是一種程式，要先學會寫",
        "最簡單的 skill 就是一個名字、一句說明，再加上你想對 AI 說的話",
        "要先裝好 pstack，才能做自己的"
      ],
      "answer": 1,
      "explain": "`/bro` 就是這樣，願望的部分只有三句話。有些 skill 會附上小程式，但那不是必要的。"
    },
    {
      "type": "match",
      "q": "遇到這些事，該對 AI 說哪一句？",
      "pairs": [
        ["保險公司的信看不懂，AI 解釋完，你更看不懂", "說簡單一點，像一個人在跟另一個人講話"],
        ["你交代了一大串搬家的事，它回「好的」", "用你自己的話說一遍，我要什麼？"],
        ["你想要房間「看起來比較大」，不知道怎麼跟設計師說", "教我內行人會用的詞"],
        ["它要花一整晚整理五年的照片，你要去睡了", "每做一個決定，就記一行"]
      ],
      "explain": "照順序是 `/bro`、`/in-your-own-words`、`/reframe`、`/show-me-your-work`。名字忘了沒關係，記得有這幾句話可以說就好。"
    },
    {
      "type": "multi",
      "q": "這張願望卡要存成按鈕，每個月都要用。哪幾句要先改？（可以選不只一個）",
      "options": [
        "把上個月的 1,240 張訂單全部算完",
        "兩邊的總金額都寫出來，要一樣",
        "寄給名單上的 300 位會員",
        "寄出之前先讓我看過"
      ],
      "answer": [0, 2],
      "explain": "「1,240 張」和「300 位」只有這一次才對。改成「我這次給你的訂單」「我這次給你的名單」，下個月按下去才不會錯。驗收和界線每次都一樣，留著。"
    },
    {
      "type": "single",
      "q": "你許了一個大願望。AI 回你：「完成！比原本快 1000 倍。」接下來呢？",
      "options": [
        "太好了，收下來用",
        "這個數字太誇張，下次把願望說小一點",
        "請它給你看是怎麼量的、前後各是多少，再自己抽幾個結果來對"
      ],
      "answer": 2,
      "explain": "願望可以大，數字也可能是真的。要看過證據才知道。看完對得上，就放心用。"
    }
  ]
}
</script>
</ac-quiz>

## 整門課，收成一句話

**願望要大，驗收要硬。**

願望說得大，AI 就不能做一點點交差。驗收夠硬，它說「做好了」，你才查得出是不是真的。我們自己跑的小實驗裡，[小願望就做得很好，大願望多榨出約 2 倍](../first-wish/)，同時[多抄了捷徑，原本的檢查沒抓到](../hard-check/)。

> “throughput without quality is not a goal i aspire to. if you want to go fast, go deep first.”
>
> 做得很多、品質卻不好，這不是我想追求的。想走得快，先走得深。
>
> —— Lauren Tan，[pstack 的說明頁](https://github.com/cursor/plugins/blob/main/pstack/README.md)

六個單元，濃縮成一張表。可以截圖留著：

| 你遇到的事 | 這樣說 | 哪裡學的 |
|---|---|---|
| 想了半天，只打得出「幫我優化一下」 | 放一個大到有點不好意思的數字 | [第一個大願望](../first-wish/) |
| 它都照做了，卻不是你要的 | 「我要的是〔結果〕，看到〔這個〕才算完成。」 | [說你要什麼](../goal-vs-steps/) |
| 它說「做好了」 | 「給我看證據。」 | [驗收要硬](../hard-check/) |
| 檢查都過了，你還是不放心 | 「找出沒寫明的規則，給我一個反例。」 | [一萬個機器人](../ten-thousand-bots/) |
| 覺得怪，說不出哪裡怪 | 「內行人怎麼說這件事？」 | [學更多詞](../more-words/) |
| 同一段話貼了第二次 | 存成按鈕 | 這裡 |

## 從明天開始，一天一件小事

<ac-checklist id="pstack-five-days" title="五天小計畫">

- [ ] **第 1 天：許一個大一點的願望。** 挑一件本來就要請 AI 做的事，把要求說大一號，最後加一句「我看到什麼，才算做好」。應該看到：回覆裡真的有你指定要看的東西。
- [ ] **第 2 天：先聽它說一遍。** 開始之前，貼「用你自己的話說一遍：你認為我的目標是什麼？」應該看到：它說出你的目標，還沒有動手。哪一句不對，當場改掉。
- [ ] **第 3 天：不收「做好了」。** 它說完成的時候，回它「給我看證據」，再自己抽一個來對。應該看到：一個你查得到的數字、清單或連結。對不上的話，你剛剛擋下了一個錯。
- [ ] **第 4 天：學一個詞。** 遇到說不清楚的事，問它「內行人怎麼說這件事」。應該看到：一個你沒聽過的詞，拿去搜尋也找得到。
- [ ] **第 5 天：存一個按鈕。** 翻翻這幾天的對話，找出貼過兩次的那段話，用上面的「做自己的按鈕」存起來。應該看到：備忘錄裡有一則斜線開頭的標題，搜尋名字就找得到。

</ac-checklist>

<ac-glossary>

- **skill**：存起來、下次叫得出來的一段願望。它是一個叫 SKILL.md 的純文字檔，這門課叫它「按鈕」。
- **pstack**：Lauren Tan 公開分享的工具包，裡面是她常用的提示詞和工作方法。
- **外掛（plugin）**：裝進 AI 工具裡，讓它多出新功能的一包東西。pstack 就是一個外掛。
- **AI 代理（agent）**：會自己動手做事的 AI，例如能讀檔案、改檔案、執行程式的 Claude Code。
- **終端機（terminal）**：用打字來操作電腦的視窗。

</ac-glossary>

這個單元的 pstack 內容，依 2026 年 12 月 16 日的 0.15.51 版整理，中文是本課翻譯或縮短的。pstack 採 MIT 授權，Copyright (c) 2026 Lauren Tan。

課就上到這裡。關掉這一頁之前，先想好明天要許的那個願望。說大一點沒關係，反正你會驗收。
