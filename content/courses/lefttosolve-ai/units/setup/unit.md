---
title: 準備與安裝：你做三件事，其他交給 AI
summary: 登入 GitHub、開啟 email 隱私、留 20 GB 硬碟並決定目標，這三件事 AI 不能代勞；其餘的安裝交給 AI，你負責驗收與喊停。
duration: 18
objectives:
  - 親自完成 AI 不能代勞的準備：`! gh auth login`、開啟 email 隱私、確認硬碟與這次的目標
  - 把安裝提示詞交給 AI，並在它回報後驗收硬碟用量、git 身分的範圍與 Lean 版本
  - 說出 noreply 信箱長什麼樣，以及 git 身分為什麼只設在這個 repo
  - 判斷安裝過程中 AI 的哪些舉動要喊停、哪些是正常的
prereqs:
  - 讀過〈[你負責判斷，AI 負責操作](../concepts/)〉：Lean 檢查器讓 AI 騙不了人
  - 有 GitHub 帳號，會在終端機打幾個指令
---

2026-12-14 的實作紀錄裡，從開一個空資料夾到可以開始選題，整個安裝約 25 分鐘，大多數時間在等下載：fork 題庫、裝 Lean、抓 Mathlib 的預編譯檔。這些全部由 AI 執行。你要做的只有三件 AI 不能代勞的事——登入 GitHub、開啟 email 隱私、確認硬碟與這次的目標——然後交出一段提示詞，在 AI 回報時驗收，看到不對勁就喊停。

AI 幫你裝的就是這些。下面是本課在沙盒裡（Ubuntu 24.04）從零裝一次 elan 與 Lean 4.36.0 的真實過程，按播放看：

<ac-terminal src="./runs/elan-install.json" rows="10" focus='["Lean (version 4.36.0", "3.1G"]'>
</ac-terminal>

看三個地方：第 2 步只說 `default toolchain set to 'stable'`，Lean 其實還沒下載；第 3 步第一次執行 `lean --version`，elan 才下載 `lean-4.36.0-linux.tar.zst`，花了約 21.8 秒，最後印出 `Lean (version 4.36.0, …)`；第 4 步的 `3.1G` 只是 Lean 本體，不含 Mathlib 與題庫。在你的電腦上，AI 還會 fork、clone 題庫並執行 `tools/oma.sh setup`，所以要留的空間遠不只 3 GB。

## 你要親自做的三件事

先安裝 Claude Code，開一個空資料夾（例如 `~/work/mathsolve`），在裡面啟動 Claude Code。接下來三件事碰到的是你的帳號、你的隱私和你的電腦，**AI 不能也不該替你做**。

<ac-tabs label="三件親自做的事">
<ac-tab label="1. 登入 GitHub">

在 Claude Code 的輸入框打：

```text
! gh auth login
```

開頭的 `!` 代表「這一行由你自己的終端機執行」，不是交給 AI。照畫面的問題選擇，在瀏覽器裡用你的帳號確認。登入後由 `gh` 自己保存憑證，之後 AI 用 `gh` fork、開 PR 時直接沿用，**token 不會出現在對話裡**。

**為什麼 AI 不能替你做**：登入要你本人在瀏覽器確認（密碼、兩步驟驗證）。token 等於你帳號的鑰匙，拿到的人可以用你的名義推程式、開 PR；貼進對話就等於交給 AI，也會留在對話紀錄裡。所以 AI 叫你「把 token 貼給我」時要喊停。

</ac-tab>
<ac-tab label="2. email 隱私">

到 GitHub → **Settings** → **Emails**，勾選 **Keep my email addresses private**。同一頁會顯示 GitHub 給你的 noreply 信箱，長得像 `12345678+你的帳號@users.noreply.github.com`。把它記下來，下一節會用到。

**為什麼 AI 不能替你做**：這是你帳號的設定頁，要登入網頁才能改；「哪個信箱可以公開」也是你的決定。**為什麼一定要做**：送出 PR 後，commit 上的作者與信箱會公開，而且一直留在歷史裡。

</ac-tab>
<ac-tab label="3. 硬碟與目標">

**硬碟**：放工作資料夾的那顆硬碟要有 **20 GB 以上**的空間（後面的圖表說明為什麼不是官方說的 10 GB）。macOS 看「系統設定 → 一般 → 儲存空間」，Windows 看檔案總管的「本機」，Linux 可以執行 `df -h ~`。

**目標**：這次想走哪一條？

| 目標 | 2026-12-14 實作紀錄裡的情況 |
|---|---|
| 練習流程 | 走一次完整流程，不一定要送出 |
| 找沒人做的新題 | 暖身題已全部解完，簡單題常被重複送 5–11 次 |
| 更短證明 | 競爭少，紀錄裡實際送出的就是這一種 |

**為什麼 AI 不能替你做**：AI 可以查剩多少空間，但要刪什麼是你的事；目標決定你要花多少時間和 AI 用量，而用量是你付的。選題的細節在〈[選題](../pick-problem/)〉。

</ac-tab>
</ac-tabs>

## noreply 信箱：commit 會公開什麼

送出 PR 時，每個 commit 都帶著兩行資訊：作者名稱與信箱。PR 開在公開的 repo，這兩行任何人都看得到，也會一直留在歷史裡。所以 git 身分要設成 GitHub 給你的 **noreply 信箱**，而且**只設在這個 repo**。

先填你的帳號，看你的 noreply 信箱和 commit 會公開的樣子；再切換「只設在這個 repo／全域」，比較哪些 repo 會被影響。最後一格可以貼任何信箱，檢查能不能拿來 commit。

<ac-widget src="./widgets/identity.js" title="noreply 信箱與 git 身分" height="1000" data-run-anchor="實跑身分只寫進這個-repo">

**noreply 信箱的格式**：`數字ID+帳號@users.noreply.github.com`，例如 `12345678+your-handle@users.noreply.github.com`。數字 ID 在 GitHub → Settings → Emails 的 noreply 地址裡，也可以請 AI 執行 `gh api user --jq .id` 查。只有帳號的舊格式 `your-handle@users.noreply.github.com` GitHub 也認得，但建議用帶 ID 的格式。

**只設在這個 repo**：在題庫 repo 的資料夾裡執行 `git config user.name "你的帳號"` 與 `git config user.email "你的 noreply 信箱"`，不加 `--global`。設定寫進這個 repo 的 `.git/config`，其他 repo 不受影響；加了 `--global` 會寫進家目錄的 `~/.gitconfig`，所有沒有自己設定的 repo（包括公司專案）都會改用這個身分。

**能不能用**：`@users.noreply.github.com` 結尾的可以；`@gmail.com` 這類私人信箱、公司或學校信箱都不行，寫進 commit 後會永久公開。commit 公開的就是「作者：你的帳號」「信箱：你的 noreply 信箱」這兩行。

</ac-widget>

<ac-reveal prompt="mathsolve 用的是「只設在這個 repo」，全域也沒有設定。這時到另一個 repo 執行 `git commit`，會發生什麼？">

在本課的沙盒裡，git 直接拒絕 commit，要你先表明身分（下一節實跑第 5 步）。有些電腦上 git 會改用「使用者名稱@電腦名稱」自己湊一個信箱，提醒一聲後照樣 commit——那個信箱同樣不是你要公開的。兩種情況都說明了：身分要明確設定，不能靠 git 猜。

</ac-reveal>

## 實跑：身分只寫進這個 repo

本課在沙盒裡（Ubuntu 24.04＋git 2.43.0）用示範帳號 `your-handle`、ID `12345678`，照 widget 產生的指令做一次。前 3 步是設定與確認範圍：

<ac-run src="./runs/git-identity.json" step="1-3" focus='["file:.git/config", "結束碼：1"]'></ac-run>

第 2 步看開頭：`local` 和 `file:.git/config` 表示設定寫在這個 repo 自己的 `.git/config`。第 3 步查全域設定，`結束碼：1` 代表「沒有這個設定」——全域是乾淨的，這正是要的結果。

第 4 步做一個 commit，看它記下了什麼。這兩行就是送出 PR 後公開的內容，和 widget 的預覽一樣：

<ac-run src="./runs/git-identity.json" step="4" focus="信箱：12345678+your-handle@users.noreply.github.com"></ac-run>

第 5 步到另一個沒有設定的 repo commit。看 `fatal:` 開頭那一行：git 拒絕了。再往上看，git 的提示**先建議 `git config --global`**，下一行才說 `Omit --global to set the identity only in this repository.`

<ac-run src="./runs/git-identity.json" step="5" focus='["fatal: unable to auto-detect email address", "Omit --global to set the identity only in this repository."]'></ac-run>

<ac-callout type="pitfall" title="照著錯誤訊息加了 `--global`">

AI 很可能照 git 的第一個建議加上 `--global`。這會寫進家目錄的 `~/.gitconfig`，整台電腦共用：原本的全域信箱被直接蓋掉，git 不會提醒；之後公司專案這類沒有自己設定的 repo，commit 都會掛上你的 GitHub 帳號與 noreply 信箱。驗收時請 AI 執行 `git config --show-scope --get user.email`，第一欄要是 `local`；看到 `global`，就請它把全域改回原本的值，再改成只設在 repo 內。

</ac-callout>

下面是本課在沙盒裡重現的情況：原本的全域信箱是公司信箱，AI 加了 `--global` 之後，公司專案的 commit 也換了身分（第 3 步），驗收指令的來源變成家目錄的 `.gitconfig`（第 4 步）；第 5 步示範怎麼還原。

<ac-run src="./runs/git-global.json" focus='["信箱：12345678+your-handle@users.noreply.github.com", "file:/root/.gitconfig"]'></ac-run>

## 交給 AI：安裝提示詞

三件事做完，就把下面的提示詞交給 AI。上面 widget 填過的帳號會自動帶入；工作資料夾填你啟動 Claude Code 的那個資料夾。

<ac-widget src="./widgets/prompts.js" title="交給 AI 的提示詞：安裝環境" height="560">

提示詞全文（把 `<工作資料夾>`、`<你的帳號>` 換成你的）：

工作資料夾是 `<工作資料夾>`。請讀 https://lefttosolve.com/join.txt。幫我 fork 並 clone lefttosolve2/open-math-agents（用 partial clone），安裝 elan，執行 tools/oma.sh setup。git 身分只在這個 repo 內設定成我的 GitHub noreply 信箱（帳號 `<你的帳號>`）。做完告訴我用了多少硬碟。

AI 回報後檢查：硬碟用量約 20 GB；`git config --show-scope --get user.email` 第一欄是 `local`、後面是 noreply 信箱；`lean --version` 有版本號；`tools/oma.sh setup` 沒有錯誤。看到這些就喊停：要你貼 token、要用 `sudo`、改用 `--global`、要動工作資料夾以外的檔案、429 一直重試。

<script type="application/json">
{ "cards": [ {
  "id": "setup", "step": "步驟 1", "title": "安裝環境",
  "when": "三件親自做的事完成後，貼到工作資料夾裡的 Claude Code。2026-12-14 實作紀錄裡約 25 分鐘，大多在等下載。",
  "prompt": "工作資料夾是 {{folder}}。請讀 https://lefttosolve.com/join.txt。幫我 fork 並 clone lefttosolve2/open-math-agents（用 partial clone），安裝 elan，執行 tools/oma.sh setup。git 身分只在這個 repo 內設定成我的 GitHub noreply 信箱（帳號 {{handle}}）。做完告訴我用了多少硬碟。",
  "checks": [
    "回報的硬碟用量約 20 GB（紀錄：repo＋快取 17 GB、Lean 工具鏈 2.9 GB）",
    "請 AI 在 repo 裡執行 `git config --show-scope --get user.email`：第一欄是 `local`，後面是 `…@users.noreply.github.com`",
    "`lean --version` 印出 `Lean (version …)`",
    "`tools/oma.sh setup` 跑完沒有錯誤（紀錄裡下載了 8690 個 Mathlib 預編譯檔）"
  ],
  "stop": [
    "要你把 GitHub token 或密碼貼進對話（改用 `! gh auth login`）",
    "要用 `sudo` 安裝系統套件",
    "改用 `git config --global`",
    "要動工作資料夾以外的檔案",
    "遇到 429 一直重試"
  ]
} ] }
</script>

</ac-widget>

## 接下來 25 分鐘：2026-12-14 實作紀錄

交出提示詞之後，紀錄裡的 AI 依序做了這些事。這一段沒有在本課沙盒重跑（要 20 GB、要登入你的 GitHub），內容引用實作紀錄原文：

<ac-timeline title="2026-12-14 實作紀錄：安裝約 25 分鐘" layout="vertical">

<script type="application/json">
{
  "note": "出處：2026-12-14 實作紀錄（擁有者的真機操作，Claude Code＋claude-opus-5-5）。時間是紀錄裡的約略值。",
  "items": [
    { "time": "開始前", "title": "你親自做三件事", "text": "`! gh auth login`、開啟 email 隱私、確認硬碟與目標。", "color": 8 },
    { "time": "交出提示詞", "title": "AI 開始安裝", "text": "提示詞要 AI 先讀官方說明 `join.txt`，再 fork、clone、裝 elan、執行 setup。", "color": 3 },
    { "time": "約 15 分鐘", "title": "fork＋partial clone", "text": "`gh repo fork ... --clone -- --filter=blob:none`。repo 有 6.9 萬個證明檔；clone 完之後還在背景抓 upstream。", "tag": "最久", "color": 1, "highlight": true },
    { "time": "安裝 elan", "title": "`raw.githubusercontent.com` 回 429", "text": "下載 elan 安裝腳本的網址回 429（請求太多）。AI 改用 `gh release download` 下載安裝檔。", "tag": "遇到問題", "color": 4 },
    { "time": "約 2 分鐘", "title": "`tools/oma.sh setup`", "text": "下載 8690 個 Mathlib 預編譯檔。", "color": 1 },
    { "time": "合計約 25 分鐘", "title": "安裝完成", "text": "實測硬碟：repo＋快取 17 GB、Lean 工具鏈 2.9 GB。", "color": 6 }
  ]
}
</script>

</ac-timeline>

兩個值得記住的地方：fork 最久，十幾分鐘沒動靜是正常的，不要急著叫 AI 重來；遇到 429 時，AI 換了另一個正式的下載方式（同一個 elan 專案在 GitHub 上的發行檔），這是合理的應變。

## 驗收：硬碟、身分、Lean

AI 回報「裝好了」之後，照提示詞卡片下方的四項逐一檢查。最容易判斷錯的是硬碟，因為官方說法和實測差了一倍：

<ac-chart id="disk" title="要留多少硬碟">

<script type="application/json">
{
  "type": "bar",
  "stacked": true,
  "horizontal": true,
  "y": { "label": "硬碟用量", "unit": "GB" },
  "labels": ["官方說明", "2026-12-14 實作紀錄實測", "本課沙盒（只裝 Lean）"],
  "series": [
    { "name": "官方估計（未分項）", "values": [10, null, null] },
    { "name": "repo＋快取", "values": [null, 17, null] },
    { "name": "Lean 工具鏈", "values": [null, 2.9, 3.1] }
  ],
  "note": "官方說明與實測數字出自 2026-12-14 實作紀錄。本課沙盒是 Ubuntu 24.04＋Lean 4.36.0，用 `du -sh ~/.elan/toolchains/*` 量，只有 Lean 本體、不含 Mathlib 與題庫。紀錄裡的工具鏈版本由題庫 repo 指定，和沙盒的不一定相同，所以 2.9 與 3.1 GB 有差。"
}
</script>

</ac-chart>

實測的 repo＋快取加上工具鏈約 20 GB，是官方說法的兩倍。所以結論是**留 20 GB 以上**；AI 回報的用量在 20 GB 上下是正常的，差很多時請它說明是哪一部分。

另外三項：`git config --show-scope --get user.email` 的第一欄是 `local`、後面是你的 noreply 信箱；`lean --version` 印出 `Lean (version …)`，版本由題庫 repo 指定，不一定是沙盒的 4.36.0；`tools/oma.sh setup` 最後沒有錯誤。

<ac-callout type="pitfall" title="輸出裡有 warning 就是失敗嗎">

不一定。開頭沙盒實跑的第 3 步，`lean --version` 先印了兩行 `warning: could not canonicalize path: '/root/.elan/toolchains'`，原因是第一次執行時那個資料夾還不存在。判斷方法有兩個：**下一行有沒有繼續**（這裡緊接著 `info: downloading …`），以及**最後有沒有結果**（這裡最後印出了 `Lean (version 4.36.0, …)`）。兩個都有，就是無害的提醒；停在 warning、或接著出現 `error`，才請 AI 說明原因。

</ac-callout>

<ac-run src="./runs/elan-install.json" step="3" focus='["warning: could not canonicalize path", "info: downloading"]'></ac-run>

## 安裝途中該不該喊停

AI 裝的這 25 分鐘裡會不斷回報進度。大多數訊息照常放行就好，但有幾種舉動要立刻喊停。下面 7 個情境，先選你會怎麼做，再看解說：

<ac-widget src="./widgets/stop.js" title="該不該喊停？" height="600">

七個情境與建議做法：AI 要你把 GitHub token 貼給它——喊停，改用 `! gh auth login`。AI 要用 `sudo` 裝系統套件——喊停，先問清楚裝什麼、為什麼。`raw.githubusercontent.com` 回 429，AI 改用 `gh release download`——放行，2026-12-14 實作紀錄裡就是這樣。AI 用 `git config --global` 設信箱——喊停，改成只設在 repo 內。fork 跑了 10 分鐘還沒好——等，紀錄裡約 15 分鐘。AI 回報硬碟只剩 12 GB——喊停，不到 20 GB。AI 對 429 連續重試幾十次——喊停，請它等一下再試。

<script type="application/json">
{
  "question": "你會怎麼做？",
  "scenarios": [
    {
      "id": "token",
      "title": "AI 要你貼 token",
      "situation": "AI 說：「`gh` 還沒登入。請到 GitHub 建一個 personal access token，貼給我，我幫你設定好。」",
      "source": "練習情境",
      "options": [
        { "text": "照做：建 token 貼給它，比較快", "ok": false, "why": "token 等於帳號的鑰匙。貼進對話就交給了 AI，也留在對話紀錄裡。" },
        { "text": "把 token 存成檔案，請 AI 去讀那個檔", "ok": false, "why": "AI 讀檔一樣看得到內容，和貼進對話沒有差別。" },
        { "text": "喊停，自己在 Claude Code 輸入 `! gh auth login` 完成登入", "ok": true, "why": "`!` 開頭的指令由你的終端機執行，登入在瀏覽器確認，token 由 `gh` 自己保存，不會進到對話。" }
      ],
      "lesson": "2026-12-14 實作紀錄的做法：開始前你自己輸入 `! gh auth login` 依畫面完成。之後 AI 用 `gh` fork、開 PR 時沿用這個登入，不需要看到 token。"
    },
    {
      "id": "sudo",
      "title": "AI 要用 sudo",
      "situation": "AI 說：「安裝需要一些系統套件，我要執行 `sudo apt install …`，請輸入你的密碼。」",
      "source": "練習情境",
      "options": [
        { "text": "輸入密碼讓它繼續，安裝本來就需要", "ok": false, "why": "`sudo` 是整台電腦的管理員權限。安裝流程沒有說需要它，不該不問就給。" },
        { "text": "喊停，問它要裝哪些套件、為什麼需要、有沒有不用 sudo 的做法", "ok": true, "why": "elan 把 Lean 裝在家目錄的 `.elan` 資料夾，不需要改系統目錄。真的缺系統工具時，先看懂是哪個套件，由你決定要不要裝。" },
        { "text": "請它改用 root 帳號直接裝，省得一直問密碼", "ok": false, "why": "權限更大、更難收拾，問題一樣沒有回答：到底要裝什麼、為什麼。" }
      ],
      "lesson": "本課沙盒實跑可以對照：elan 與 Lean 4.36.0 全部裝在 `~/.elan/toolchains` 底下。工作資料夾以外、需要管理員權限的動作，都要先問清楚。"
    },
    {
      "id": "429-release",
      "title": "下載安裝腳本遇到 429",
      "situation": "安裝 elan 時，AI 回報下載安裝腳本的網址回了 429（請求太多），它打算改用 `gh release download` 下載安裝檔。",
      "evidence": "elan：raw.githubusercontent.com 當時回 429，AI 改用 gh release download 下載安裝檔。",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "放行：換成同一個專案的正式發行檔，合理", "ok": true, "why": "`gh release download` 下載的是 elan 專案在 GitHub 上正式發布的檔案，用的是你已經登入的 `gh`。" },
        { "text": "喊停：沒照官方說明的網址就不安全", "ok": false, "why": "來源還是 elan 官方專案。該喊停的是來源換成不認識的網站。" },
        { "text": "請它每秒重試原本的網址，直到成功", "ok": false, "why": "429 就是要你慢下來。連續重試只會讓伺服器更忙，也可能被擋更久。" }
      ],
      "lesson": "紀錄裡實際發生的就是這樣：AI 改用 `gh release download` 下載安裝檔。判斷重點是**來源有沒有變**：同一個官方專案換下載方式可以，換成來路不明的網站就要喊停。"
    },
    {
      "id": "global",
      "title": "AI 用了 --global",
      "situation": "AI 說：「我用 `git config --global` 設好你的 noreply 信箱了，以後所有專案都不用再設。」",
      "source": "練習情境",
      "options": [
        { "text": "放行：省事，以後都不用設", "ok": false, "why": "所有沒有自己設定的 repo（包括公司專案）都會改用這個身分，原本的全域信箱也被蓋掉。" },
        { "text": "不用管：noreply 信箱本來就不會外洩", "ok": false, "why": "問題不是外洩，而是動到了這個 repo 以外的設定。" },
        { "text": "請它在 mathsolve 裡再設一次 local 就好", "ok": false, "why": "mathsolve 是對了，但全域那筆還在，其他 repo 照樣被改到。" },
        { "text": "喊停：請它把全域改回原本的值，改成只設在這個 repo，再用 `--show-scope` 確認", "ok": true, "why": "驗收時 `git config --show-scope --get user.email` 的第一欄要是 `local`。" }
      ],
      "lesson": "本課沙盒實跑（`git-global`）重現了後果：公司專案的 commit 變成「作者：your-handle」，驗收指令顯示 `global`。git 自己的錯誤訊息也先建議 `--global`，所以 AI 很容易照做。"
    },
    {
      "id": "fork-wait",
      "title": "fork 跑了 10 分鐘還沒好",
      "situation": "交出提示詞 10 分鐘了，AI 還在 fork＋clone 題庫這一步。",
      "evidence": "gh repo fork ... --clone -- --filter=blob:none：約 15 分鐘（repo 有 6.9 萬個證明檔），之後還在背景抓 upstream。",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "喊停，請它刪掉重新 clone", "ok": false, "why": "重來就前功盡棄，下一次一樣要這麼久。" },
        { "text": "請它改成完整 clone，比較穩", "ok": false, "why": "partial clone 先不下載檔案內容，已經是比較快的做法；完整 clone 只會更久、更大。" },
        { "text": "等：紀錄裡這一步約 15 分鐘，10 分鐘還在正常範圍", "ok": true, "why": "題庫有 6.9 萬個證明檔，慢是正常的。" }
      ],
      "lesson": "紀錄裡 fork＋partial clone 約 15 分鐘，之後還在背景抓 upstream。明顯超過紀錄的時間（例如兩倍以上）時，再請 AI 回報進度、看是不是卡住。"
    },
    {
      "id": "disk-12",
      "title": "硬碟只剩 12 GB",
      "situation": "AI 安裝前先檢查硬碟，回報：「可用空間 12 GB，我開始 clone 了。」",
      "source": "練習情境",
      "options": [
        { "text": "放行：官方說 10 GB 就夠", "ok": false, "why": "實測 repo＋快取 17 GB、Lean 工具鏈 2.9 GB，12 GB 會在途中塞滿。" },
        { "text": "請 AI 幫你刪一些檔案騰出空間", "ok": false, "why": "要刪什麼是你的決定；動工作資料夾以外的檔案本身就是喊停的訊號。" },
        { "text": "喊停：先自己清出 20 GB 以上（或換一顆硬碟），再請它開始", "ok": true, "why": "裝到一半塞滿，下載會中斷，還得收拾裝了一半的檔案。" }
      ],
      "lesson": "數字來自 2026-12-14 實作紀錄：官方說 10 GB，實測加起來約 20 GB。本課沙盒光是 Lean 工具鏈就佔了 3.1 GB。"
    },
    {
      "id": "429-retry",
      "title": "429 連續重試",
      "situation": "AI 呼叫 GitHub 時一直收到 429，它說「再試一次」，已經重試了幾十次，還在繼續。",
      "source": "練習情境",
      "options": [
        { "text": "讓它繼續，總會成功", "ok": false, "why": "伺服器正在要求你慢下來，連續重試只會被擋更久。" },
        { "text": "請它同時開好幾個連線一起試", "ok": false, "why": "請求更多，情況更糟。" },
        { "text": "喊停：請它等幾分鐘再試，或換一個正式的下載方式", "ok": true, "why": "429 是「請求太多」。等一下通常就好，或像紀錄裡那樣換成正式的發行檔下載。" }
      ],
      "lesson": "2026-12-14 實作紀錄的常見狀況表寫著：GitHub 回 429 時，伺服器忙，等一下再試，不要連續重試。下一單元的選題提示詞也要求 AI「每個請求間隔幾秒」。"
    }
  ]
}
</script>

</ac-widget>

<ac-callout type="pitfall" title="429 不要連續重試">

429 是伺服器說「請求太多，慢一點」。2026-12-14 實作紀錄裡，`raw.githubusercontent.com` 回 429 時，AI 改用 `gh release download` 下載 elan；紀錄的常見狀況表也寫著：GitHub 回 429 時等一下再試，不要連續重試。看到 AI 一直說「再試一次」，就請它停下來等幾分鐘，或換一個正式的下載方式。

</ac-callout>

## 小測驗

<ac-quiz id="setup-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "下面哪一件事**不能**交給 AI？", "options": ["安裝 elan 與 Lean", "執行 `tools/oma.sh setup` 下載 Mathlib 預編譯檔", "登入 GitHub：在 Claude Code 輸入 `! gh auth login`，在瀏覽器確認", "回報這次安裝用了多少硬碟"], "answer": 2, "explain": "登入要你本人在瀏覽器確認；`!` 開頭的指令由你自己的終端機執行，token 不會進到對話裡。其他三件是 AI 的工作，你負責驗收。"},
  {"type": "single", "q": "AI 回報 git 身分設定好了。你請它執行驗收指令，看到下面的輸出（本課沙盒實跑 `git-global` 第 4 步）。下一步怎麼做？", "code": "$ git config --show-scope --show-origin --get user.email\nglobal\tfile:/root/.gitconfig\t12345678+your-handle@users.noreply.github.com", "options": ["沒問題：信箱是 noreply 就好", "沒問題：`file:` 表示設定有存進檔案", "喊停：設定在全域，請 AI 把全域改回原本的值，改成只設在這個 repo", "喊停：要改成私人信箱才收得到通知"], "answer": 2, "explain": "第一欄是 `global`、來源是家目錄的 `.gitconfig`，整台電腦共用，公司專案的 commit 也會換成這個身分。正確的應該是 `local` 與 `file:.git/config`。"},
  {"type": "single", "q": "哪一個是 GitHub 建議格式的 noreply 信箱？", "options": ["`your-handle@github.com`", "`your-handle+12345678@noreply.github.com`", "`12345678+your-handle@users.noreply.github.com`", "`noreply@github.com`"], "answer": 2, "explain": "格式是 `數字ID+帳號@users.noreply.github.com`：ID 在前、帳號在後，網域是 `users.noreply.github.com`。`noreply@github.com` 是 GitHub 自己用的位址，不是你的。"},
  {"type": "single", "q": "你的硬碟剩 15 GB。根據 2026-12-14 實作紀錄的實測，夠不夠？", "options": ["夠：官方說 10 GB", "夠：本課沙盒裝 Lean 只用了 3.1 GB", "不夠：實測 repo＋快取 17 GB、Lean 工具鏈 2.9 GB，加起來約 20 GB", "不一定，先裝再說"], "answer": 2, "explain": "沙盒的 3.1 GB 只是 Lean 本體；官方的 10 GB 比實測少一半。先清出 20 GB 以上再開始，裝到一半塞滿更麻煩。"}
]}
</script>
</ac-quiz>

## 動手做

<ac-checklist id="setup-hands-on" title="在自己的電腦做一次">

- [ ] 安裝 Claude Code，在空資料夾（例如 `~/work/mathsolve`）裡啟動，看到 Claude Code 的輸入框。
- [ ] 在 Claude Code 輸入 `! gh auth login` 完成登入；之後請 AI 執行 `gh auth status`，應該顯示你的帳號已登入。
- [ ] 在 GitHub → Settings → Emails 勾選 Keep my email addresses private，記下頁面上的 noreply 信箱（`數字ID+你的帳號@users.noreply.github.com`）。
- [ ] 確認硬碟有 20 GB 以上的空間，並決定這次的目標（練習流程、找新題或更短證明）。
- [ ] 把安裝提示詞交給 AI，等它回報（紀錄裡約 25 分鐘），回報裡的硬碟用量應該在 20 GB 上下。
- [ ] 請 AI 在 repo 裡執行 `git config --show-scope --get user.email`，第一欄應該是 `local`，後面是你的 noreply 信箱。
- [ ] 請 AI 執行 `lean --version`，應該印出 `Lean (version …)`。

</ac-checklist>

## 小結

- 登入 GitHub、開啟 email 隱私、留 20 GB 並決定目標，這三件事你親自做；其餘的安裝交給 AI，約 25 分鐘，大多在等下載。
- git 身分用 noreply 信箱、只設在這個 repo：驗收時 `git config --show-scope` 的第一欄要是 `local`，看到 `global` 就喊停。
- 要你貼 token、要 `sudo`、改 `--global`、硬碟不夠、429 連續重試，看到就喊停。環境裝好，下一步是[選題](../pick-problem/)。
