---
title: "模型是怎麼練成的：預訓練到 RLHF"
summary: "預訓練燒 15 兆 token，LoRA 只調 0.5% 的參數——蒸餾的「暗知識」、 GRPO 的群組評分，全部真的算給你看。"
video: https://youtu.be/zNtNg84P778
legacy_lab:
  path: content/genai-intro/genai-training/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-training（tag legacy-2026-12-10）轉換而來。 -->

「預訓練」「微調」「對齊」不是三個獨立技術，是**同一個模型的三段人生**——每一段的資料量差好幾個數量級，教的東西也完全不同。點點看：

<ac-legacy>
<div class="hero-demo" id="pipe-demo">
  <div class="stages" id="pipe-stages"></div>
  <div class="board" id="pipe-board"></div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。這一課有三筆帳要親手算：LoRA 的參數帳、蒸餾的溫度、GRPO 的優勢——全部是真公式真計算。

</ac-callout>

## 01 · 預訓練：海量語料學通識

<ac-callout type="key" title="一句話重點">

拿**兆級 token** 的語料玩「接龍猜下一個字」，把語言、知識、推理能力壓進參數——整條管線**成本最高**的一段。

</ac-callout>

訓練目標簡單到不可思議：就是第 1 課那個自迴歸——給前文、猜下一個 token，猜錯就調參數。神奇的是規模夠大之後，「為了把下一個字猜準」這個目標逼著模型把文法、事實、甚至推理模式全都學起來。代價也很誠實：

| 項目 | Llama 3 8B（公開數字） |
|---|---|
| 訓練語料 | 15T tokens |
| GPU 時數 | 130 萬 H100-hours |
| 計算量粗估（6·N·D 公式） | ≈ 7.2 × 10²³ FLOPs |

<ac-legacy>
<p class="src">量級來自 Meta 公開的模型卡與通用估算公式；實驗場 1️⃣ 的參數帳會算出這顆 8.03B 從哪來。</p>
</ac-legacy>

預訓練的產物叫 **base model**——它只會「接龍」，你問它問題，它很可能回你另一個問題（因為網路上問題後面常常接著更多問題）。要讓它「好好回話」，得靠後面兩段。

## 02 · 微調（SFT）：少量資料教特定行為

<ac-callout type="key" title="一句話重點">

用**幾千到幾十萬筆**「指令 → 理想回答」示範，教會模型任務格式、語氣與領域行為——資料量是預訓練的百萬分之一。

</ac-callout>

SFT（Supervised Fine-Tuning）跟預訓練用一模一樣的「猜下一個字」目標，差別只在資料：從「整個網路」換成「你準備的示範對話」。幾千筆高品質示範就能明顯改變行為——教格式、教語氣、教「遇到 X 要先問 Y」。真實工具是 Hugging Face 的 `trl`：

```python
from trl import SFTTrainer, SFTConfig

trainer = SFTTrainer(
    model=model,                    # 底模（通常掛好 LoRA，見下一節）
    train_dataset=dataset,          # 幾千~幾萬筆「指令→理想回答」
    args=SFTConfig(output_dir="out"),
)
trainer.train()
```

SFT 學的是「照著示範演」；它不會讓模型長出新知識，塞事實進模型該用第 7 課的 RAG——先記住這個分工，之後會一直用到。

## 03 · LoRA：只調 0.5% 的參數

<ac-callout type="key" title="一句話重點">

凍結底模，只在每層旁邊掛**低秩小矩陣**來學——可訓練參數壓到 1% 以下，**消費級 GPU 也能微調**。是 PEFT（參數高效微調）家族最紅的成員。

</ac-callout>

全參數微調 8B 模型要多少記憶體？權重＋梯度＋Adam 優化器狀態，約 12 bytes/參數——**90 GB 起跳**，一張 24 GB 的 RTX 4090 連零頭都裝不下。LoRA 把可訓練參數壓到 <strong>41.9M（0.52%）</strong>，記憶體掉到**約 15 GB**（實驗場 1️⃣ 用真公式算給你看；底模再用 4-bit 量化——QLoRA——還能再砍）。

```python
from peft import LoraConfig, get_peft_model

config = LoraConfig(
    r=16, lora_alpha=32, lora_dropout=0.05,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                    "gate_proj", "up_proj", "down_proj"],
)
model = get_peft_model(base_model, config)
model.print_trainable_parameters()   # → 可訓練 41.9M（0.52%）
```

別被 0.52% 騙了：低秩更新疊在**每一層**的注意力與 MLP 上，改風格、學格式綽綽有餘——這是業界微調的預設起手式，練完的 LoRA 權重檔只有幾十 MB，發佈與切換都輕。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-training/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 拉出 90 GB → 15 GB 的參數帳</a>

## 04 · 知識蒸餾：大模型當老師

<ac-callout type="key" title="一句話重點">

讓小模型學**大模型的輸出分布**（不只是答案），把能力濃縮進小體積——手機、邊緣裝置上的模型多半這樣來的。

</ac-callout>

關鍵是「軟標籤」：老師模型看一張貓圖，輸出的不是「貓」一個字，是「貓 88%、狗 8%、老虎 4%、汽車 0.1%」——<strong>「狗比汽車像貓 80 倍」這件事 one-hot 標籤裡完全沒有</strong>，這叫暗知識（dark knowledge）。把 softmax 除以溫度 T，分布蒸軟，暗知識才浮出來（實驗場 2️⃣ 拉給你看）：

```python
import torch.nn.functional as F

T = 4.0                                             # 蒸餾溫度
soft_teacher = F.softmax(teacher_logits / T, dim=-1)
log_student  = F.log_softmax(student_logits / T, dim=-1)
loss_kd = F.kl_div(log_student, soft_teacher,
                   reduction="batchmean") * T * T   # 抄老師的「分布」
loss = 0.7 * loss_kd + 0.3 * F.cross_entropy(student_logits, labels)
```

LLM 時代的蒸餾還有更粗暴的版本：直接讓老師模型**生成一大堆高品質問答**，拿去 SFT 小模型（DeepSeek-R1 就公開釋出了一整組這樣蒸出來的小模型）。分布蒸餾與資料蒸餾，本質都是「老師教學生」。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-training/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 拉溫度，把暗知識蒸出來</a>

## 05 · RLHF 與 GRPO：用強化學習對齊

<ac-callout type="key" title="一句話重點">

SFT 之後用**強化學習**把模型往「人類覺得好」的方向推。GRPO 是 DeepSeek-R1 走紅的關鍵——砍掉 value model，用**組內相對比較**算優勢。

</ac-callout>

RLHF 的經典流程：收集人類偏好（同一題兩個回答，哪個好？）→ 練一個 reward model → 用 RL（傳統上是 PPO）讓模型最大化 reward。痛點是 PPO 要多養一個跟模型一樣大的 value model 來估基準線，記憶體與工程都翻倍。

**GRPO**（Group Relative Policy Optimization）的解法漂亮得很：同一題抽一**組**答案（例如 8 個），優勢＝`(reward − 組平均) / 組標準差`——基準線直接用「同組其他答案」充當，value model 整個不用了。實驗場 3️⃣ 可以勾答案對錯，親眼看優勢怎麼算、以及「全對的題什麼都教不了」。

```python
from trl import GRPOTrainer, GRPOConfig

def reward_correct(completions, **kwargs):          # 可驗證的獎勵：對就是對
    return [1.0 if check_answer(c) else 0.0 for c in completions]

trainer = GRPOTrainer(
    model="Qwen/Qwen2.5-1.5B-Instruct",
    reward_funcs=reward_correct,
    train_dataset=math_dataset,
    args=GRPOConfig(num_generations=8),             # 一題抽 8 個答案成一組
)
trainer.train()
```

**RL Reasoning 與 Aha Moment**：DeepSeek-R1 的實驗展示了一件事——不給任何「怎麼推理」的人類示範，只用「答案對不對」的 RL 訊號，模型自己長出「等等，我重新檢查一遍」的反思與回溯行為，論文把那個湧現時刻稱為 **Aha Moment**。這條純 RL 路線，就是[第 4 課](../genai-reasoning/) reasoning model 的出身。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-training/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 勾答案，看 GRPO 的優勢怎麼算</a>

## 06 · 本課名詞速查卡

發講義用的濃縮版——一個名詞一句話：

- **預訓練 Pre-training**：兆級 token 玩接龍學通識，**成本最高**（Llama 3 8B：15T tokens、130 萬 H100-hours）。
- **微調 Fine-tuning / SFT**：幾千\~幾十萬筆示範教**特定任務或風格**；教行為，不塞新知識。
- **LoRA / PEFT**：凍結底模、只調低秩小矩陣（0.5% 參數）——**消費級 GPU 也能微調**。
- **知識蒸餾 Distillation**：大模型當老師教小模型（軟標籤或生成資料），能力濃縮進小體積。
- **RLHF / GRPO**：強化學習對齊人類偏好；GRPO 用組內相對比較砍掉 value model，是 DeepSeek-R1 走紅關鍵。
- **RL Reasoning / Aha Moment**：純 RL（只獎勵答對）讓模型**湧現**反思與回溯——不用人教怎麼想。

## 07 · 哪一題教得到東西：自己調調看 GRPO 題庫

第 05 節說，GRPO 靠同一組答案互相比較，「全對的題什麼都教不了」。那全錯的題呢？一題要答對幾個才教得到東西？先猜一題，再自己拉每一題「8 個答案裡答對幾個」，看每個答案的優勢和整份題庫的結論跟著變。

前面各節的其他判斷不在這個試算台裡，記住這幾句就好：會變的事實（像下個月的新價目表）讓模型每次先查再答，不靠 SFT 教進去（第 02 節）；剛預訓練完的 base model 用問題回答問題是正常的（第 01 節）；LoRA 交回只有幾十 MB 的檔案，用的時候要配上當初練它的同一個底模（第 03 節）；蒸餾時老師要給整份判斷，不只給一個答案（第 04 節）。

<ac-widget src="./widgets/bank-lab.js" title="GRPO 題庫試算台：哪一題教得到東西" height="1100">

（互動載入失敗時的文字版。這是簡化的示意，不是實際訓練的結果：一題抽 8 個答案，答對 1 分、答錯 0 分，照第 05 節的公式算優勢＝（分數 − 組平均）÷ 組標準差。）

- **8 個全錯**：分數全是 0，組平均也是 0，每個答案的優勢都是 0。教不到，錯的也不會被壓下去。
- **8 個全對**：分數全是 1，優勢一樣全是 0。教不到，這就是第 05 節說的「全對的題什麼都教不了」。
- **答對 1 個**：答對的那一個優勢 +2.65，答錯的每個 −0.38。教得到，而且答對的被推得很用力。
- **答對 4 個**：答對的每個 +1.00，答錯的每個 −1.00。教得到。
- **答對 7 個**：答對的每個 +0.38，答錯的那一個 −2.65。教得到。

結論：只要組裡有對有錯就教得到；全對、全錯都要從題庫拿掉。可以這樣交代 AI：「我要用 GRPO 訓練模型。準備題庫時請先這樣篩：每一題讓目前的模型抽 8 個答案、對答案，記下答對幾個；8 個全對或全錯的題先拿掉，只留有對有錯的題。做完交給我一張表：每一題答對幾個、留下還是拿掉；最後寫原本幾題、留下幾題。」收到表時，看留下的題裡有沒有答對 0 個或 8 個的。

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-training/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 的實驗區開工</a>

## 08 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "公司要讓一個 8B 開源模型學會客服部的回覆語氣與格式，手上有 5,000 筆歷史對話、一張 RTX 4090（24 GB）。最務實的做法是？",
   "options": [
    "收集公司所有文件重新預訓練一個自己的模型",
    "全參數微調 8B 模型，資料少所以應該跑得動",
    "底模 4-bit 量化＋掛 LoRA 做 SFT——記憶體壓進 24 GB，5,000 筆教語氣綽綽有餘",
    "先做知識蒸餾，把 8B 蒸成 1B 再全參數微調"
   ],
   "answer": 2,
   "explain": "「教語氣與格式」正是 SFT 的主場，5,000 筆是很健康的量；記憶體才是真門檻——全參數微調 8B 要權重＋梯度＋Adam 狀態約 90 GB（本課算過的帳），24 GB 遠遠不夠，所以 B 直接卡死：跑不跑得動看的是記憶體帳，不是資料筆數。LoRA 把可訓練參數壓到 0.5%，配 4-bit 底模（QLoRA）就能塞進消費級卡。A 是拿大砲打蚊子——預訓練是兆級 token、百萬 GPU 時的工程，而且教語氣根本不需要動通識。D 多繞一大圈，蒸餾解決的是「部署體積」問題，這裡的目標是行為，而且蒸完還是要面對微調本身。"
  },
  {
   "type": "single",
   "q": "你的 App 要在手機上離線跑一個小模型，但希望它在「客訴分類」這個任務上盡量接近雲端大模型的水準。哪條路最對症？",
   "options": [
    "把大模型量化到 2-bit，硬塞進手機",
    "蒸餾：讓大模型當老師（生成大量標注資料或軟標籤），訓練一個小模型專精這個任務",
    "給小模型寫更長更詳細的 prompt，能力就會追上大模型",
    "對小模型做 RLHF，讓它對齊人類偏好"
   ],
   "answer": 1,
   "explain": "「大能力、小體積、單一任務」是蒸餾的教科書場景：老師模型生成海量「客訴→分類」示範（或提供軟標籤），小模型在這個窄任務上可以逼近老師——它不需要老師的通識，只需要這一招。A 方向錯在量級：量化能把體積壓 3～4 倍（下一課的主題），但 70B 級的模型再怎麼壓也不是手機等級，而且 2-bit 這種極限壓縮品質掉得兇。C 高估了 prompt：prompt 能引導行為，變不出小模型沒有的能力，而且手機上長 prompt 還變慢。D 用錯工具——RLHF 管「偏好對齊」，不會把分類能力變出來。"
  },
  {
   "type": "single",
   "q": "同事跑了實驗場的參數帳，看到下面的輸出後說：「LoRA 只訓練 0.52% 的參數，模型行為最多也只能改變 0.5%，這種微調是安慰劑吧。」他哪裡想錯了？",
   "options": [
    "他是對的，LoRA 效果確實只有全參數微調的 0.5%",
    "輸出有誤——LoRA 其實會更新全部參數，只是分批更新",
    "「參數佔比」不等於「行為改變幅度」：低秩更新疊在每一層的注意力與 MLP 上，教風格、格式與任務行為的效果接近全參數微調——省的是梯度與優化器的記憶體，不是效果",
    "他只需要把 r 調大到 256，佔比變 8% 就跟全參數一樣了"
   ],
   "answer": 2,
   "code": "全參數: 8.03B 參數 → 訓練記憶體約 90 GB\nLoRA: 41.9M 可訓練參數（佔 0.52%）→ 約 15 GB",
   "explain": "數字是真的（本課實算），推論錯在把兩個不同的量畫了等號。行為改變幅度取決於「更新作用在哪裡」：LoRA 的低秩矩陣掛在每一層的七個投影上，每個 token 流過模型都會經過這些更新——影響力是全域的，只是參數化很省。大量實務與研究都顯示：在教格式、語氣、領域行為這類任務上，LoRA 與全參數微調的差距很小，而記憶體帳（90 GB → 15 GB）才是它真正要解的問題。B 描述的機制不存在——底模是凍結的，這正是省記憶體的原因；D 方向錯了，r 加大主要是提高表達容量（同時提高過擬合風險），「佔比高」從來不是目標。"
  }
 ]
}
</script>
</ac-quiz>
