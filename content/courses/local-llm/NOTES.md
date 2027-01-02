# 個人地端大語言模型實作（舊版課程）製作筆記

- 來源：tag `legacy-2026-12-10` 的 `content/local-llm/`（舊版「左教學頁＋右 marimo notebook」課）。
- 由 `tools/migrate-legacy/migrate.py` 轉換；轉換規則、每課的處理與丟掉的東西見 `docs/legacy-migration.md`。
- 搬遷已完成，`units/<id>/unit.md` 是正本：改內容直接改它，不要重跑轉換腳本（會蓋掉手改的內容）。
- `legacy.css`／`legacy.js` 是舊課的樣式與互動示範（選擇器限縮在 `.ac-legacy`），
  改了要在淺色、深色、390px 寬各看一次。
- 實驗場（`legacy_lab`）連到 tag 裡的 notebook，那份檔案不會再更新；notebook 內提到「左邊」「右邊」的說明是舊版面的用語。
- 舊網址 `/<課程id>/`、`/<課程id>/nb/*`、`/local-llm/` 由 `content/redirects.yaml` 轉到新網址。

## 2027-01-02：前四課的「換你動手」改成頁面上的先猜再算（願望 w2701020327378fcf）

ollama-vs-vllm（08）、sampling-params（06）、kv-cache（07）、prompt-caching（06）原本的「換你動手」是叫讀者去實驗場做三個 LEVEL 挑戰，
頁面上不能操作。現在各換成一個 `<ac-widget>`：三題先猜再算，沿用原本三個 LEVEL 想練的東西，讀者選完（對或錯都有）馬上看到說明，
並由試算工具把那個情況算出來。標題改成「先猜再算：…」，編號不變；實驗場連結留在互動後面（「想自己動手跑，可以到實驗場」）。
其他章節、測驗（`id="quiz"`）都沒動。

- 共用：`_shared/predict.js`（題組：題目切換、選項、回饋、作答存在 `ctx.persist('predict')`；拉桿、橫條與樣式）、
  `_shared/slotcalc.js`（包廂制／拼桌制配置試算）。單元 widget 用 `../../_shared/…` 引用（以發布後的網址為準）。
- 每題有 `apply()`：作答後把試算工具設成那題的情況；重新打開頁面或切回已作答的題目時也會套用。
- 算法都照舊 notebook（tag `legacy-2026-12-10` 的 `lesson.py`）：
  - ollama-vs-vllm `slot-judge.js`：一格 4096、一塊 16 token；請求長度改用常態分位數排開（不抽亂數），
    所以預設情況算出 10.1 倍、9.8%／98.5%，和課文第 03 節引用的實驗場數字（10.8 倍、9.1%／98.1%）差一點，工具下方有註明。
    共用開頭 800 token 時拼桌制只存一份。三題：請求都很長（1.08 倍）、差距掉到 2 倍（約 2,000 token）、共用開頭＋人從 5 到 20（6.6 → 8.0 倍）。
  - sampling-params `dice-judge.js`：五個候選字的 logit、八個評論詞的機率照 notebook；penalty 題真的跑生成迴圈（200 條 × 80 步、固定種子），
    結果（無 0.423、frequency 0.160、presence 0.418）與 notebook 解答一致。
  - kv-cache `kv-judge.js`：原 LEVEL 1「KV 頭數 8 → 32 看 1M 那根柱子」改成判斷「10 GB 放得下幾人（9 人 → 2 人）」；
    LEVEL 2 照原題（99 倍 vs 1048 倍）；LEVEL 3 的「換句子找共用前綴」改成四塊內容排順序，看第二個請求能重用多少。
  - prompt-caching `bill-judge.js`：`runChat()` 照 notebook 的 `run_chat()`；三題數字（32%→18%、22/65/43/74%、換 2 次多付 $0.5750）與 notebook 解答一致。
- 可以再加深：ollama-vs-vllm 的第 04 節（冷啟動）也可以做成同樣的先猜再算；kv-cache 的題一（KV 頭數）對沒背景的讀者仍偏硬，
  可考慮改成「同一張卡、上下文從 8k 拉到 32k 還放得下幾人」。
- 品質關卡第 1 輪退回 9 項，都是舊章節裡第一次出現卻沒解釋的名詞，已在第一次出現處補白話：
  ollama-vs-vllm（開頭的 KV cache、API；第 01 節 PagedAttention、continuous batching、VRAM；第 02 節表格前補包廂制／拼桌制／Prefix Caching，
  表格兩格改成不用 slot／block 的說法；第 03 節 token，key/value 改成「筆記」）、kv-cache（第 06 節補 KV 頭數，拿掉 GQA）、
  sampling-params（「重新歸一化」改成「重新分配、加起來 100%」，含測驗第 3 題解說）、prompt-caching（價目表第一次出現 TTL 時就解釋）。
- 品質關卡第 2 輪只退 ollama-vs-vllm（11 個名詞）。這課術語太密，改成整段白話化第 01–07 節與開頭情境按鈕（`legacy.js` 的 SCENES）：
  CUDA／Python → 「一整套顯卡運算用的配套軟體」；AWQ/GPTQ/FP8 → 「專為顯示卡設計的壓縮格式」；量化、GPU、CPU、token 第一次出現就解釋；
  表格不再用 slot／block／PD 分離／Prefill／Decode；`llama-server -np`、`OLLAMA_KEEP_ALIVE` 這類指令與參數改成白話（「位子數」「設定成永久常駐」）；
  TTFT → 「第一個字出來前的等待時間」；benchmark → 「效能比較圖」。Qwen3-ASR 的 yaml 範例（含 `--gpu-memory-utilization`）與 Cloud 模式收進 collapsed 選讀。
  測驗（id 不變）五題同步改掉指令、參數與縮寫，正解與結論不變；讀者舊的作答紀錄會因題目改版作廢。

## 2027-01-02：後四課的「換你動手」也改成先猜再算（願望 w270102035254be46）

做法同上一段（共用 `_shared/predict.js`，`_shared/` 沒改）。標題改成「先猜再算：…」，編號不變；原本的 `<ac-legacy>` LEVEL 區塊與指向 notebook 解答的說明拿掉，
實驗場連結留在互動後面。其他章節、測驗一個字都沒動。算法都照 tag `legacy-2026-12-10` 的 notebook，各 widget 檔頭有註解。

- kv-offload（07）`offload-judge.js`：每 token KV 128 KB（2×32×8×128×2 bytes）、容量用 ÷1024³、CPU RAM 50 GB/s、SSD 6 GB/s、可用 VRAM 10 GB、CPU RAM 64 GB、前綴 10k。
  三題：KV 壓成一半（原題是 fp8，課文沒解釋 fp8，改說「每個數字用一半空間存」）128k 從 16 GB→8 GB 就不用卸載；
  上限約 24.6 倍 vs 假設的實測 1.2 倍（上限只說明有機會贏，驗收看實測）；prefill 20,000 tok/s＋SSD 2 GB/s 時上限 0.82 倍、不值得。
  原 LEVEL 3（用自己機器量）改成「給一組數字判斷」。第 2 題的 1.2 倍是題目假設，不是實測。
- speculative-decoding（09）`spec-judge.js`：期望推進字數、加速比、第 05 節那個教學用的併發模型照 notebook。
  三題：換接受率 0.95 的草稿（1.66→5.30）勝過多猜（12 個只 1.67）；接受率 0.85、草稿成本 6% 時最高點 9 個（3.48 倍），挑開始變平的 6 個（3.33 倍，最高點的 95%）；
  算力強 4 倍的卡，開始虧的人數從 64 人往後延（128 人內都不虧）——notebook 只給方向，人數是用它的模型算的。
  注意：notebook 第 4 節文字說「每人速度幾乎永遠是開著快」，但照它的模型每人速度倍數與總產能倍數相同，所以 widget 只講總產能。
- llm-observability（08）`alert-judge.js`：`make_vram_series()`、`evaluate_rule()`、`self_times()`、四條 `TRACES` 照 notebook 改寫成 JS（沒加雜訊；門檻 1.5 GB 時雜訊不會影響結果）。
  三題：持續 13 分鐘才叫→全部不叫、真事件漏掉；抖動 2/5/8 分鐘→最少 8.25 分鐘、出事 8 分鐘後才叫；slow_retrieve trace 自身時間最大是「找相近段落」1,560 ms，五步加總 3,210 ms。
  原 LEVEL 3（自己寫 spans）改成判讀題；trace 工具要按「算出每一步的自身時間」才顯示，避免作答前露出答案。題目不用 `for:`，說成「要持續低於門檻幾分鐘才叫人」。
- lora-basics（06）`lora-judge.js`：參數量 d×d vs 2·d·r；力道用 α/√r 的期望值（notebook 是單次隨機抽樣，α=32、r=64 實算 0.99 倍，畫面註明）；
  還原誤差在 JS 重做 64×64 矩陣與 Jacobi 奇異值，亂數用固定種子（mulberry32，不是 numpy），所以是 4.7%／41.2%／88.8%，和第 03 節的 4.6%／88.9% 差零點幾，畫面四捨五入並註明。
  三題：d 4,096→8,192 時 128 倍→256 倍；r=64 要力道不變 α=32；四個方向一樣重仍約 5%、雜訊加大十倍約 41%。
- 可以再加深：課文舊章節仍有不少第一次出現沒解釋的名詞（例如 llm-observability 第 05 節的「誤報數」「偵測延遲」、kv-offload 的 TTFT 以外的縮寫），這次照擁有者要求沒動；
  widget 裡用到時各補了一句白話。lora-basics 第 3 題偏機制，若關卡認為太深，可改成「只調語氣 vs 學整套新知識，r 要多大」的純判斷題。
- 品質關卡第 1 輪（本願望）退回兩項：
  - ollama-vs-vllm 新名詞 19 個（上限 12）。拿掉選型判斷用不到的名詞：PagedAttention、continuous batching、llama.cpp、GPU、CPU、LMCache、
    OpenAI 相容（連同第 01 節「兩件常被誤會」兩條）、量化、slot、benchmark、recipes、離散度；SSD 改說「硬碟」。
    「GGUF 與 MLX」「架之前先確認模型值得架」（Hugging Face、Spaces、Arena）收成 collapsed 選讀。測驗 `id="quiz"` 第 2 題選項 B 與解說拿掉 MLX／GGUF 半句，正解不變。
    `legacy.js` 的 SCENES 同步（CPU、SSD、OpenAI）。主線剩：推理引擎、KV cache、API、VRAM、token、包廂制、拼桌制、前綴快取、冷啟動、4-bit／精度、system prompt、利用率。
  - lora-basics 三題被判為內部機制（要讀者算倍數、設 α）。改成交代與驗收：卡裝不下怎麼跟 AI 說（改用 LoRA、回報實際記憶體）、
    AI 回報「r 加寬四倍」要它補新舊力道比較（想更用力調 α）、調語氣 vs 學整套新知識交代時要講清楚並比較幾個 r。試算工具不變，數字只在揭曉裡。
- 品質關卡第 2 輪（本願望）：ollama-vs-vllm 測驗第 5 題正解後半（調 KV cache 記憶體比例、最大長度）只在選讀教過 → 選項 A 改成「換過去只會更浪費」、解說刪掉那一句。
  lora-basics 第 2 題原本寫成「AI 自己把 r 加寬」（沒有依據的 AI 錯誤）→ 改成讀者聽說越寬越好、自己請 AI 把 r 改成 64，AI 照做；學的是「交代說目標、收貨看力道比較」。
- 願望 w27010207082436d1（2027-01-02）：llm-observability `alert-judge.js` 第 ④ 條 trace（`retry_loop`）原本把失敗寫成「AI 把工具名拼錯」（`list_allowed_directraries`），
  這個 AI 出錯的情境沒有依據、也無法重現。現在前兩次工具呼叫用正確的名稱 `list_allowed_directories`，失敗原因改成「外部工具那頭暫時連不上、回了錯誤」，
  所以模型重試了兩輪。時間數字全部沒動，算出來的白燒時間是 2,610 ms，佔 30%。試算結果的說明句也一起改了。原本 widget 的文字版只寫了三題，這次補一行第 ④ 條的說明。
  擁有者舉的例子是「逾時」，但失敗的那兩次工具呼叫各只花 70 ms，說不上逾時，所以寫成「連不上、回錯誤」。
  **尚未處理**：課文第 03 節還有一句「被拼錯的工具名拖進重試迴圈」，擁有者要求其他章節一個字都不改，所以留著。要處理得另開一個願望，把那半句改成「外部工具失敗而陷入重試迴圈」。
- 願望 w27010211285859c1（2027-01-02）：ollama-vs-vllm 第 08 節 `slot-judge.js` 檢查「結論寫死」的問題。主題、控制項、數字、三題題目不變。
  題組邏輯不再用 `_shared/predict.js` 的 `predictSet`（其他七個單元還在用，沒動共用檔），改寫在 `slot-judge.js` 裡；`slider`／`bar`／`SLIDER_CSS`、`slotcalc.js` 照舊共用。
  - 作答流程：第一次答錯只給提示（每題一句 `hint`）＋「看答案」；答對、第二次答錯或按「看答案」就鎖住（選項 disabled），這時才把工具設成這題的情況。
    「全部重來」後，看過答案的題目標 `seen`，重答只說「和答案一致／答案是…」、不計分。存檔 `ctx.persist('predict', version 2)`，舊存檔自動作廢。選項每次載入打亂。
  - 原本寫死、和畫面對不上的句子：第 2 題「拉桿已經停在 2,200」（讀者拉過後就不對）→ 改成「試算工具現在是／不是這題的情況」由目前狀態算，附「把工具設回這題的情況」按鈕；
    第 3 題「切回沒有再拉人數，倍數就不動了」→ 實際在 8.6–8.8 倍之間晃（請求長度排法跟著人數變），改成由算式求出範圍；
    兩邊一樣多（例：1 個請求、共用開頭 800、平均 ≥3,300）時原本寫「包廂制要配 1.00 倍」→ 改成「兩種發法配的一樣多」。
  - 每個控制項正下方加一行即時結論（`.sj-live`，含整體倍數）；所有按鈕、拉桿至少 44px。
  - 節首引言補半句「第一次答錯先給提示，可以再選一次」，讓說法和新流程一致。單元測驗沒有提到這個互動，沒改。
