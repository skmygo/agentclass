---
title: "KV Cache 分層：LMCache 與 SSD 卸載"
summary: "KV cache 放不下就往 SSD 丟，划算嗎？實測最高快 2.3 倍——但算完你可能會鬆一口氣：省下的是一筆採購。"
legacy_lab:
  path: content/local-llm/kv-offload/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 local-llm/kv-offload（tag legacy-2026-12-10）轉換而來。 -->

上一課你算的是「同一段前綴重複送，命中快取就便宜」。這一課把同一筆帳搬回自己的機器：快取**放不下**的時候，能不能往 CPU RAM、甚至往 SSD 一層層丟，下次再撈回來就不用重算？先點點看這四層各是什麼角色——右邊那欄是**把一段 10k token 的前綴從那一層拿回 GPU**要多久。

<ac-legacy>
<div class="hero-demo" id="kv-tiers">
  <div class="stack" id="kv-stack"></div>
  <div class="detail" id="kv-detail"></div>
  <div class="base" id="kv-base"></div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。這一課只有兩筆帳要算：**KV 有多大**、**載回來比重算快多少**——兩筆都在實驗場真的算，玩壞了重新開啟就復原。

</ac-callout>

## 01 · 首 token 的延遲，幾乎全是 prefill

使用者感受到的「它怎麼還不開始講話」＝ TTFT（time to first token），而 TTFT 幾乎等於 **prefill**：把整段輸入的 K/V 算出來。長文件、長 system prompt、RAG 的固定知識前綴——每來一次就從頭算一次。前綴越長，等越久。

vLLM 內建的 prefix cache 會幫你省掉重複的部分，但它有三個天生的限制：

| 限制 | 後果 |
|---|---|
| **只活在 GPU 記憶體** | 容量就是扣掉模型權重之後剩下的那點 VRAM，通常是 GB 級 |
| **大家互相擠壓** | 多使用者、長上下文同時在線，LRU 隨時把你的前綴逐出去 |
| **沒有任何持久層** | server 一重啟全部歸零，熱門前綴又得從頭 prefill 一輪 |

所以第一件事不是急著裝東西，是**先算你的 KV 到底有多大**——這個數字決定它應該待在哪一層。公式就是[第 3 課](../kv-cache/)那條：每個 token 的 KV 只跟架構有關，跟你問什麼無關。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-offload/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 算你的模型每 token 要多少 KV</a>

## 02 · LMCache：GPU 放不下的 KV，往下收

[LMCache](https://github.com/lmcache/lmcache) 以 **KV connector** 的形式掛進 vLLM engine，把單層的 GPU KV pool 變成一疊：GPU 逐出的 KV 先收進 CPU RAM，再往下收進本機 SSD，還可以再往外接遠端後端。同一段前綴下次出現時，**從下層把算好的 KV 撈回 GPU，直接跳過 prefill**。

本質很單純：**拿 IO 換計算**。搬運要花時間，但只要搬運比重算便宜，你就賺。所以模型計算越重、前綴越長，這筆交換就越划算——這是全課的主軸，實驗場 2️⃣ 會把兩條線畫給你看。

vLLM 自己也做了一部分，分工大致是這樣：

| 能力 | vLLM 原生 | LMCache |
|---|---|---|
| KV 從 prefill 端傳給 decode 端 | ✅（靠 connector） | ✅ |
| CPU RAM KV offload | ✅ | ✅ |
| **本機 SSD KV offload** | ❌ 原生沒有 | ✅ |
| Redis / S3 等遠端 KV | ❌ | ✅ |
| KV sharing（跨請求、跨副本共用同一份） | 部分靠 connector | ✅ 核心功能 |
| 快取的持久化層 | ❌ | ✅ |

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-offload/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 看「載回」與「重算」兩條線怎麼分岔</a>

## 03 · 兩件事：掛 connector、選層

第一件事在啟動參數，把 LMCache 掛成 KV connector：

```bash
vllm serve <model> \
  --kv-transfer-config '{"kv_connector":"LMCacheConnectorV1","kv_role":"kv_both"}'
```

`kv_role=kv_both` 是同時「存」與「取」——只存不取或只取不存都是有意義的角色，做 prefill／decode 分離時會用到。

第二件事在環境變數，決定 KV 往下收到哪一層：

| 環境變數 | 作用 | 示範值 |
|---|---|---|
| LMCACHE\_CHUNK\_SIZE | 幾個 token 切成一塊（快取的對齊單位） | 256 |
| LMCACHE\_LOCAL\_CPU | 開／關 CPU RAM 層 | False |
| LMCACHE\_LOCAL\_DISK | 磁碟層路徑（`file://` URI） | file:///lmcache-disk/ |
| LMCACHE\_MAX\_LOCAL\_DISK\_SIZE | 磁碟層上限（GB，滿了 LRU 逐出） | 20 |
| LMCACHE\_PRE\_CACHING\_HASH\_ALGORITHM | chunk 檔名的雜湊，**務必固定** | sha256 |

<ac-legacy>
<p class="src">
  上表那組值是一份公開實測的 SSD-only 設定：刻意把 <span class="kbd">LMCACHE_LOCAL_CPU</span> 關掉，好讓「從磁碟撈回來」這件事單獨被觀察到。正式服務通常兩層都開。
</p>
</ac-legacy>

三個上線前要先想過的地雷：

| 地雷 | 怎麼避 |
|---|---|
| **雜湊沒固定** | chunk 是用內容雜湊當檔名找回來的。演算法一飄，舊 chunk 全部對不上，等於白存——明確釘 `sha256` |
| **請求被中途 abort** | `stop` 參數提早收尾、串流中途斷線，都會走到中止路徑。上線前先壓測這條路徑，別等使用者幫你測 |
| **磁碟無限長大** | 用 `MAX_LOCAL_DISK_SIZE` 給上限，並想好清理策略；快取是高頻寫入，SSD 的 TBW 會被吃掉 |

## 04 · 三種情境，一行日誌，三個數字

要證明「SSD 真的有救到你」，得設計得讓快取**非命中不可**。一份公開實測是這樣設計的：把 GPU 的 KV pool 壓到只剩約 2.7k tokens（容易觀察逐出），每個情境跑三次取中位數。

| 情境 | 做什麼 | 意義 |
|---|---|---|
| a 冷啟動 | 文件第一次出現 → 全量 prefill（同時 LMCache 把 KV 寫進 SSD） | 基準 1.0x |
| b GPU 命中 | 同一份文件馬上再問一次 → vLLM 自己的 prefix cache 命中 | 速度上限 |
| c SSD 複用 | 先灌兩份別的文件把它擠出 GPU pool，再回頭問 → 從 SSD 撈回 | 本課重點 |

沒有 LMCache 的話，情境 c 會直接退化成 a——全量重算。那就是磁碟層的全部價值。而「真的命中了」不是用感覺判斷的，server 端的日誌會講得很白：

```text
Inference Engine computed tokens: 0, LMCache hit tokens: 1280, need to load: 1280
```

`computed tokens: 0` ＝ 引擎**一個 token 都沒重算**；`need to load: 1280` ＝ 這 1280 個 token 的 KV 全部是從下層載回來的。調參數之後先看這一行，再看碼表。

三個模型跑同一套流程，冷啟動 vs SSD 複用的 TTFT 加速比：

| 模型 | 加速比 | 為什麼是這個幅度 |
|---|---|---|
| Qwen3-0.6B（bf16） | 1.1x | prefill 太便宜了，重算跟載入一樣快 |
| Qwen3-1.7B（FP8） | 1.2x | kernel 很快，計算仍然太便宜 |
| Qwen3-4B-AWQ（int4） | 2.3x | 反量化讓 prefill 變重、KV 又相對小，分子分母同時往好的方向走 |

<ac-legacy>
<p class="src">實測（RTX 4090、vLLM + LMCache 0.5.0、2026-07）。</p>
</ac-legacy>

這三個數字最值得記的不是大小，是**排序**：計算越重越賺。同一個道理往上推——4B 級模型配 10k tokens 的前綴，冷 prefill 是**秒級**的事，倍率沒變、但省下的**絕對時間**整個放大一個數量級。加速比也吃 SSD 的實際頻寬與 OS page cache（第二次跑常常特別快，因為根本沒碰到碟）。

實驗場 3️⃣ 用純頻寬算出「上限加速比」，你會發現它比這三個實測數字大得多——**那個差額就是這一課最該帶走的東西**：模型告訴你誰有機會贏，實測告訴你實際贏多少。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-offload/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 看加速比曲線與損益平衡點</a>

## 05 · 先確認你真的需要——多數人不需要

這一節可能會省下你一筆錢。判斷準則只有一句：<strong>先看 CPU RAM 是不是已經不夠用；沒到那個門檻，就不需要 SSD 層。</strong>

把數字擺出來就很清楚。8B 級 GQA 模型每個 token 的 KV 是 128 KB（實驗場 1️⃣ 算給你看），於是：

| 場景 | KV 需求 | 該放哪一層 |
|---|---|---|
| 單人 32k 上下文（讀論文） | 4 GB | VRAM 就夠 |
| 10 個人各 8k | 10 GB | CPU RAM |
| 單人 128k 上下文（整本書） | 16 GB | CPU RAM |
| 單人 1M 上下文 | 122 GB | 這才輪到 SSD |

看出來了嗎——常見的那張「超過可用 VRAM 就需要 SSD」的表，**跳過了中間那一層**。VRAM 和 SSD 之間還有 CPU RAM，而一台 64 GB 記憶體的個人機，128k 上下文只用掉它的四分之一。另一份公開實測也是同一個結論：14B 級模型即使塞進一整本長篇小說份量的上下文，KV 也**不到 20 GB**，CPU RAM 根本用不完。

**SSD 層真正的主場是多人共用的伺服器**：大量並發 × 長上下文同時存在，把 GPU 和 CPU RAM 一起塞爆，這時候再往下卸載才有意義。個人／小模型場景很難觸發到那個門檻。

<strong>那什麼時候值得開？</strong>把兩個條件同時滿足才算：**KV 大到 CPU RAM 裝不下**，而且**同一段長前綴會被重複使用**。第二個條件常被忽略——每次都是全新的 prompt 時，快取層完全無效，每一發都是冷啟動。賺最多的是這三種流量：

<ac-legacy>
<table class="cmp">
  <tr><td>🔁 <b>RAG 的固定知識前綴</b></td><td>同一份文件被反覆檢索、反覆送進來</td></tr>
  <tr><td>🔁 <b>多人共用的長 system prompt</b></td><td>一段幾千 token 的規則，每個人每一發都帶著</td></tr>
  <tr><td>🔁 <b>多輪 agent 對話</b></td><td>歷史越滾越長，而前面那一大段每輪都一樣</td></tr>
</table>
</ac-legacy>

**成本直覺**：同樣容量，NVMe SSD 的每 GB 價格比 VRAM 低了兩個數量級，功耗差距也是同一個量級（多一顆碟是個位數瓦特，換一張大 VRAM 的卡是幾百瓦）。所以「真的需要容量」的時候，SSD 是壓倒性划算的選項——但「真的需要」這四個字要先用上面的表確認過，不然買了只會閒置。

<strong>也別把它當成「反正裝得下就全塞」的許可證。</strong>把幾百篇文章整段塞進前綴快取起來，雜訊變多反而更容易答錯；精準檢索 top-k 的答案品質通常更好。快取層解決的是「同一段前綴重複用的成本」，不是「上下文塞越多越聰明」。

最後是**定位**：這一版的本機 SSD 層是<strong>「服務存活期間的擴容」，不是持久化</strong>——它把 prefix cache 的容量從 GB 級擴到數十 GB，但 server 重啟後別預期它自己認得舊 chunk。真的要跨重啟、跨機共享，走遠端後端（Redis / S3 / P2P）。還有一個很多人踩的認知落差：**這一層只加速 prefill，decode 一點都不會變快**——長回答慢是記憶體頻寬的問題，快取救不了。

<ac-legacy>
<p class="src">
  decode 那一半怎麼加速？那是下一課的事：讓一個小模型先猜一串 token，大模型一次驗完。
</p>
</ac-legacy>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-offload/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 用你自己的數字跑一次判斷器</a>

## 06 · 訓練也能卸載到 SSD：ZeRO-Infinity

同一個「往下卸載」的想法，在訓練側也有一套：DeepSpeed 的 **ZeRO-Infinity**。訓練時 GPU 上要放的東西比推論多得多——模型參數 ＋ 梯度 ＋ 優化器狀態，7B 級模型全參數訓練動輒 100 GB 起跳，單卡 VRAM 完全不夠。ZeRO-Infinity 把「這一刻暫時用不到」的狀態卸載到 NVMe，要算的時候才搬回來：

| 層 | 放什麼 | 頻寬量級 |
|---|---|---|
| **GPU VRAM**（數十 GB） | 正在計算的參數分片 | \~1000 GB/s |
| **CPU RAM**（數百 GB） | 優化器狀態、梯度 | \~50 GB/s |
| **NVMe SSD**（數 TB） | 放不下的全部 | \~5–7 GB/s |

關鍵技巧和 KV 卸載一樣：**預先讀取 ＋ 非同步 I/O**，把搬運藏在計算後面，讓 GPU 盡量不停等。但代價很誠實——**會慢 5～20 倍**。它是「跑得動 vs 跑不動」的方案，**不是加速方案**。硬體也有條件：必須是 PCIe NVMe（SATA 太慢不可行），而且高頻寫入很吃 SSD 壽命。

所以優先順序是固定的：**純 GPU → CPU offload → NVMe offload**，能停在前面就別往後走。而在往後走之前還有一步更划算的：**微調先試 LoRA**——用可調的參數量直接把記憶體需求壓下來，常常整個卸載需求就消失了，順便避開全參數微調的災難性遺忘。那是[第 8 課](../lora-basics/)的主題。

<ac-legacy>
<p class="src">
  這一節是延伸整理，不是本課的實測——真的要用 ZeRO-Infinity，請以官方文件為準並自己跑過一輪。
</p>
</ac-legacy>

## 07 · 先猜再算：放哪一層、上限多少、划不划算

三題各對應一個判斷：KV 壓成一半之後該放哪一層、算出來的加速比和實測差很多時怎麼看、給你一組重算速度與 SSD 速度時往 SSD 丟划不划算。先選你覺得會怎樣，選完馬上告訴你對不對（第一次答錯先給提示，可以再選一次），答對或看過答案後，再把那個情況算出來；每題下面的試算工具也可以自己拉。

<ac-widget src="./widgets/offload-judge.js" title="先猜再算：KV 該放哪、撈回來划不划算" height="680">

（互動載入不了時的文字版）三題都用 8B 級模型（每 token 的 KV 128 KB），顯示卡扣掉模型後剩 10 GB 能放 KV、CPU RAM 64 GB：

- **KV 壓成一半**：單人 128k 上下文原樣要 16 GB，要開 CPU RAM 層；每 token 壓成 64 KB 後只要 8 GB，顯示卡就放得下，什麼卸載層都不用開。10 個人各 8k 也從 10 GB 變 5 GB，1M 從 122 GB 變 61 GB（從 SSD 層回到 CPU RAM 層）。規劃卸載之前，先請 AI 算 KV 一共多大、能不能先把 KV 變小或把上下文縮短。
- **上限與實測**：每秒能 prefill 2,000 token、SSD 每秒 6 GB 時，10k 前綴重算要 5.00 秒、從 SSD 搬回只要 0.20 秒，上限約 24.6 倍；重算要快到每秒 49,152 token 才會打平，所以上限幾乎總是大於 1。實測只快 1.2 倍，代表一次撈回其實花了約 4.17 秒，多出來的時間都不在搬資料。上限只說明 SSD 有機會贏，驗收時要看實測的 TTFT。
- **這組數字划不划算**：每秒能 prefill 20,000 token、SSD 實際每秒只讀 2 GB 時，打平點是每秒 16,384 token，重算比它快，上限只有 0.82 倍：從 SSD 搬回來比重算還慢，不值得。換成每秒 6 GB 的 SSD 是 2.46 倍、KV 壓成一半是 1.64 倍、改放 CPU RAM 層是 20.5 倍。請 AI 用實際量到的重算速度與 SSD 讀取速度算出打平點再決定。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-offload/lesson.py" target="_blank" rel="noopener">到實驗場 5️⃣ 的實驗區開工</a>

## 08 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你的服務每週重啟一次做模型更新，重啟後前十分鐘特別慢——熱門的長 system prompt 全部要重新 prefill。你已經開了 `LMCACHE_LOCAL_DISK`，磁碟上也還留著上一輪的 chunk 檔。最合適的做法是？",
   "options": [
    "把 `LMCACHE_MAX_LOCAL_DISK_SIZE` 調大，讓 chunk 不要被 LRU 清掉",
    "換一個更快的雜湊演算法，加速重啟後的 chunk 查表",
    "認清本機 SSD 層是「存活期間擴容」而非持久化：要跨重啟／跨機復用就走遠端後端，或在重啟後主動打幾發熱門前綴把快取暖起來",
    "重啟前把 chunk 目錄備份，重啟後再複製回原位"
   ],
   "answer": 2,
   "explain": "這一版本機磁碟層的定位是「把 prefix cache 的容量從 GB 級擴到數十 GB」，在服務存活期間有效；真的要跨重啟、跨副本共享同一份 KV，是遠端後端（Redis / S3 / P2P）的工作。搞錯定位就會一直去調錯的旋鈕：A 只是讓檔案留在碟上，服務重啟後不會因此就認得它們；B 剛好反了——雜湊要**固定**成 sha256，chunk 檔名才可重現，換演算法會讓舊 chunk 全部對不上；D 的檔案本來就在原位，問題從來不是檔案在不在。務實的短解是重啟後主動暖機，長解是升級到遠端後端。"
  },
  {
   "type": "single",
   "q": "同事說「LMCache 我開好了，但完全沒感覺變快」，並貼出 server 日誌。他的結論是「hit tokens 有數字＝快取沒問題，一定是別的地方慢」。他哪裡看錯了？",
   "options": [
    "`need to load: 1280` 表示 1280 個 token 還「等著被載入」，其實沒載成功",
    "雜湊沒固定，所以每次都重存一份新的 chunk，命中數是假的",
    "日誌是對的、命中也是真的（`computed tokens: 0` ＝一個 token 都沒重算）；沒感覺變快是因為他的模型 prefill 太便宜，載回和重算差不多快",
    "`LMCACHE_CHUNK_SIZE` 設太小，1280 個 token 被切得太碎，查表成本吃掉了收益"
   ],
   "answer": 2,
   "code": "Inference Engine computed tokens: 0, LMCache hit tokens: 1280, need to load: 1280",
   "explain": "這行日誌是**完美命中**的樣子：`computed tokens: 0` 代表引擎一個 token 都沒重算，1280 個 token 的 KV 全部從下層載回。他讀對了日誌，錯在期待——加速比 ＝ 該層頻寬 ÷（prefill 吞吐 × 每 token 的 KV），模型小、計算便宜的時候這個比值本來就接近 1（實測 0.6B bf16 只有 1.1x，4B-AWQ 才有 2.3x）。要有感，得是計算更重的模型或更長的前綴。A 誤讀了欄位語意，`need to load` 是「需要從下層載回的量」不是待辦；B 若成立，`hit tokens` 會是 0 而不是 1280；D 是憑空猜參數，日誌裡沒有任何支持它的訊號。"
  },
  {
   "type": "single",
   "q": "同事用判斷器算完自己的機器，得到這段輸出，結論是「16 GB 超過我的 10 GB 可用 VRAM，所以要買 SSD 開 `LMCACHE_LOCAL_DISK`」。他的診斷錯在哪？",
   "options": [
    "沒錯，16 GB 確實超過可用 VRAM，SSD 層是唯一解",
    "輸出已經說了要放在 CPU RAM——VRAM 和 SSD 之間還有一層，64 GB 的 RAM 裝 16 GB 綽綽有餘，而且比 SSD 快一個數量級",
    "這個數字算錯了，128k 上下文的 KV 不可能到 16 GB",
    "把 `LMCACHE_CHUNK_SIZE` 調大就能把 16 GB 壓下來，不用加任何硬體"
   ],
   "answer": 1,
   "code": "每 token KV = 128 KB\n131072 tokens x 1 人 → 16.00 GB → 放在 CPU RAM\n損益平衡 prefill 吞吐 = 49,152 tokens/s",
   "explain": "這是本課最容易犯的錯：把「超過 VRAM」直接等於「需要 SSD」，跳過了中間的 CPU RAM 層。判斷準則是**先確認 CPU RAM 是不是真的不夠用**——128k × 1 人 ＝ 16 GB，在一台 64 GB 的機器上連四分之一都不到，開 `LMCACHE_LOCAL_CPU` 就結束了，還比 SSD 快一個數量級。A 就是那個跳過中間層的錯誤結論；C 的算術沒問題（2 × 32 層 × 8 個 KV head × 128 維 × 2 bytes ＝ 128 KB／token，乘上 131072 個 token 正好是 16 GB）；D 搞混了對象——chunk size 只是快取的對齊單位，改它不會讓 KV 本身變小，真要壓小 KV 得靠 KV 量化或縮短上下文。"
  },
  {
   "type": "single",
   "q": "你的 RAG 客服目前把檢索到的 top-5 段落貼進提示詞，效果不錯。你想：「反正 SSD 層裝得下，乾脆把整個知識庫幾百篇文章都做成固定前綴快取起來，一次命中永遠命中。」最好的判斷是？",
   "options": [
    "可行，固定前綴越長，每次命中省下的絕對時間就越多",
    "可行，但要先把 `LMCACHE_MAX_LOCAL_DISK_SIZE` 調大到裝得下",
    "不要——塞進大量無關文章會讓答案品質變差，精準檢索 top-k 通常答得更準；快取解決的是重複前綴的成本，不是「上下文塞越多越聰明」",
    "不要——SSD 頻寬太慢，幾百篇文章的 KV 載回來會比重算還久"
   ],
   "answer": 2,
   "explain": "快取層優化的是**成本**，不是**品質**；這兩件事被混在一起就會做出「反正裝得下就全塞」的決定。實務上一直塞文章不是好做法，雜訊變多反而更容易答錯——檢索 top-k 的品質通常更好。A 講的省時是真的，但它只回答了成本、沒回答品質，而品質才是這個決定會壞掉的地方；B 同樣只處理容量；D 的方向反了——載回時間 ＝ KV ÷ 頻寬，通常仍遠快於重算（本課的模型算出來的上限就遠大於 1x），問題不在載得慢。"
  }
 ]
}
</script>
</ac-quiz>
