---
title: "微調入門：LoRA 與 SFT、DPO"
summary: "凍結整本教科書，只貼一張幾 MB 的便利貼——參數量縮小 128 倍，效果幾乎一樣好。 α/r 控制力道、SFT 學模仿、DPO 學分辨好壞。"
legacy_lab:
  path: content/local-llm/lora-basics/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 local-llm/lora-basics（tag legacy-2026-12-10）轉換而來。 -->

上一課你把服務的每個數字攤到儀表板上——延遲、吞吐、佇列，看得見了。這一課換個方向：不調服務，**改模型本身**。想讓模型學你的語氣、你的領域知識，難道要重訓一顆幾十億參數的模型？不用。**把教科書凍起來，只在旁邊貼便利貼**——參數量立刻縮小 128 倍，效果幾乎一樣好。先拉拉看那張便利貼有多小：

<ac-legacy>
<div class="hero-demo">
  <div class="svg-scroll" tabindex="0" role="group" aria-label="LoRA 示意圖（窄螢幕可左右捲動）">
  <svg id="lora-svg" viewBox="0 0 560 232" role="img" aria-label="LoRA 參數量與力道示意">
    <rect x="30" y="30" width="150" height="150" rx="6"
          style="fill:color-mix(in srgb, var(--c1) 12%, var(--panel));stroke:var(--c1)" stroke-width="3"></rect>
    <text x="105" y="99" text-anchor="middle" font-size="17" font-weight="800" style="fill:var(--c1)">W</text>
    <text x="105" y="121" text-anchor="middle" font-size="12" fill="var(--ink-soft)">4096 × 4096</text>
    <text x="105" y="145" text-anchor="middle" font-size="13" style="fill:var(--ink)">🔒</text>
    <text x="105" y="200" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--c1)">教科書（凍結不動）</text>
    <text x="203" y="114" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">+</text>
    <rect id="lora-b" y="30" width="37" height="150" rx="4"
          style="fill:var(--c2);stroke:var(--ink)" stroke-width="2"></rect>
    <text id="lora-b-lab" x="246" y="200" text-anchor="middle" font-size="12" font-weight="700" style="fill:color-mix(in srgb, var(--c2) 60%, var(--ink))">B（4096×r）</text>
    <text id="lora-mul" x="278" y="114" text-anchor="middle" font-size="17" font-weight="800" fill="var(--ink)">×</text>
    <rect id="lora-a-rect" y="86" width="150" height="37" rx="4"
          style="fill:var(--c2);stroke:var(--ink)" stroke-width="2"></rect>
    <text id="lora-a-lab" x="366" y="200" text-anchor="middle" font-size="12" font-weight="700" style="fill:color-mix(in srgb, var(--c2) 60%, var(--ink))">A（r×4096）</text>
    <text id="lora-cap" x="330" y="222" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:color-mix(in srgb, var(--c2) 60%, var(--ink))">便利貼：只訓練這兩張</text>
  </svg>
  </div>
  <p class="svg-scroll__hint" aria-hidden="true">← 左右滑動看完整圖 →</p>
  <div class="ctrl">
    <label for="lora-r">rank r</label>
    <input id="lora-r" type="range" min="0" max="6" step="1" value="4" aria-label="調整 LoRA rank">
  </div>
  <div class="ctrl">
    <label for="lora-a">alpha α</label>
    <input id="lora-a" type="range" min="1" max="64" step="1" value="16" aria-label="調整 lora_alpha">
  </div>
  <div class="verdict" id="lora-verdict"></div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。每個實驗都有滑桿與選項可以拉，拉完立刻重算——這是你的沙盒，盡量玩。

</ac-callout>

## 01 · 凍結教科書，只貼便利貼

你想教模型一件新事情，但不想（也沒本錢）重印整本教科書。LoRA 的做法是：**教科書一個字都不改，只在旁邊貼便利貼**。

- **原始模型＝教科書**：整顆凍結，訓練過程完全不更新。
- **LoRA adapter＝便利貼**：新增的兩個小矩陣，存下來只有幾 MB。
- **推論時教科書 ＋ 便利貼一起看**：兩者合起來才是最終的權重。
- **可以備很多張便利貼**：客服語氣一張、法遵摘要一張、寫程式一張——同一顆底模掛不同 adapter，像換手機殼一樣隨時切換。

便利貼幾乎不輸重印整本書：多數任務上，LoRA 與全參數微調的落差在 5% 以內。而它帶來的兩個好處在實務上更關鍵——

- **記憶體可控**：全參數微調除了權重，還要為<em class="cut">每一個</em>可訓練參數多帶梯度與優化器狀態，記憶體直接爆炸。LoRA 只要調 `r` 就能把需求壓到現有的卡裝得下——<strong>用「換方法」取代「換硬體」</strong>。（硬要在小記憶體的卡上靠 SSD 卸載撐全參數微調？實測（RTX 4090 24GB）的估計是慢 5–10 倍。）
- **不容易把模型練壞**：全參數微調容易造成<em class="cut">災難性遺忘</em>——學會新任務，原本會的事情忘了一半，而且參數要調到剛好非常難。LoRA 動的部分小，模型的底子還在。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/lora-basics/lesson.py" target="_blank" rel="noopener">到實驗場算算便利貼有多小</a>

## 02 · 四步看懂，不用數學

<ac-legacy>
<ol class="steps">
  <li><b>W 太大，我們不更新它。</b>Transformer 每層都有 <code>d×d</code> 的方陣，
    d=4096 就是 <b>16,777,216</b> 個參數——訓練時 W 完全凍結。</li>
  <li><b>加一個低秩分解。</b>把「要改多少」寫成 <code>ΔW = B × A</code>：
    B 是 <code>d×r</code>、A 是 <code>r×d</code>，r 遠小於 d（常見 4~16）。</li>
  <li><b>參數立刻縮小。</b>d=4096、r=16 時，可訓練參數從 16,777,216 掉到
    <b>131,072</b>——<b>小 128 倍</b>。連帶梯度與優化器狀態，一層從 192 MiB 變成 1.5 MiB。</li>
  <li><b>推論零負擔。</b>訓練只更新 A 和 B；上線時把 <code>B×A</code> 加回 W
    合成一個矩陣，<b>不增加任何推論延遲</b>。</li>
</ol>
</ac-legacy>

### ΔW 不是「裸加」回去的

真正加回去的式子長這樣，前面有一個**縮放係數**在控制力道：

```text
W′ = W + (α / r) × B·A
```

- **α 越大 → 越強**（分子）；**r 越小 → 越強**（分母）。α 常見 16 或 32。**怕把模型練壞就 α 小、r 大**，更新最溫和。
- 係數裡有 r，意思是<strong>「參數多」不等於「更新猛」</strong>——rank 改變時幅度會自動調回來。實驗場裡那格會用真的矩陣算給你看：α 加倍力道就加倍，r 從 16 降到 4 力道也剛好加倍。
- **B 初始化為零**：所以掛上 adapter 的第一步 ΔW 每一格都是 0，模型行為與原本**完全一致**，不會一掛上就跑掉。
- **不需要額外的正規化層**：W 已經帶著預訓練時的正規化，更新量又小，α/r 就足以控制。

這些參數在程式裡就是這幾行（訓練要在有 GPU 的機器上跑，這堂課的重點是**每個參數你都看得懂**）：

```python
model = FastLanguageModel.get_peft_model(
    model,
    r=16, lora_alpha=16, lora_dropout=0,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                    "gate_proj", "up_proj", "down_proj"],
    use_gradient_checkpointing="unsloth",
    random_state=3407,
)
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/lora-basics/lesson.py" target="_blank" rel="noopener">到實驗場拉 α 和 r 感受力道</a>

## 03 · ΔW 憑什麼是低秩的

上一節有個沒說破的賭注：<strong>把 ΔW 硬拆成 B×A，資訊不會掉太多嗎？</strong>LoRA 的關鍵洞察就是這句——**微調帶來的更新是低秩的**：它只往少數幾個方向動，所以「r 個方向」的形狀描述得完。

實驗場把兩個 64×64 的矩陣擺在一起讓你看差別：一個是**有結構的更新**（少數幾個方向疊起來加一點雜訊），一個是**純亂數矩陣**。只留前 4 個方向重建時——

- 有結構的更新：相對誤差只有 <strong>4.6%</strong>（前 4 個方向就吃下 <strong>99.8%</strong> 的能量）。
- 純亂數矩陣：還有 <strong>88.9%</strong> 的誤差，你留多少個方向都還原不了它。

這就是為什麼 `r` 用 **8 或 16** 通常就夠，不必給到幾百。反過來說：任務越是要模型學一整套新東西，這個假設就越吃緊，r 才需要往上加。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/lora-basics/lesson.py" target="_blank" rel="noopener">到實驗場拉 r 看還原誤差</a>

## 04 · target\_modules：便利貼貼在哪幾頁

一個 layer 裡不只一個線性層。`target_modules` 決定你在哪幾個矩陣上掛 adapter，這一行差很多。用 d=4096、MLP 中間層 4d、r=16 來算**一層**的帳（該層所有線性層權重合計 268,435,456）：

- `["q_proj","v_proj"]`：**262,144**／層（0.10%）——原論文做法，最少修改、最省資源。
- **attention 全掛**（q,k,v,o）：**524,288**／層（0.20%）——效果好一些，但 MLP 完全沒動。
- `"all-linear"`：**1,507,328**／層（0.56%）——主流做法，**MLP 對知識儲存很重要**，可調空間最大。

注意 `gate_proj`／`up_proj` 是 `d → 4d` 的大矩陣、`down_proj` 是 `4d → d`——光是 MLP 這三個投影就佔 **983,040**，比 attention 四個投影加起來（524,288）還多。所以「多掛三個模組」不是多 75%，是**將近三倍**。

**直覺選擇邏輯**：資料多、要學新知識 → `all-linear`；資料少、只想調語氣風格 → `q_proj, v_proj` 就夠。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/lora-basics/lesson.py" target="_blank" rel="noopener">到實驗場比較三種掛法</a>

## 05 · SFT 一問一答，DPO 一好一壞

LoRA 決定**改哪些權重**，資料決定**往哪個方向改**。微調有兩條主線路：

<ac-legacy>
<div class="duo">
  <div class="sft">
    <span class="sub">SUPERVISED FINE-TUNING</span>
    <h3>SFT</h3>
    <p>給<b>標準答案</b>，讓模型模仿。把（指令, 標準回覆）成對餵進去，最大化標準回覆的機率。教格式、語氣、領域知識、指令跟隨的基礎能力。</p>
    <p><em class="cut">限制</em>：模型只知道「什麼是對的」，不知道「A 比 B 好在哪」——風格偏好、安全性這類<b>相對性</b>目標它學不到。</p>
  </div>
  <div class="dpo">
    <span class="sub">DIRECT PREFERENCE OPTIMIZATION</span>
    <h3>DPO</h3>
    <p>給<b>好壞對比</b>，讓模型偏向較好的。同一個 prompt 兩個回覆：
      chosen（較好）與 rejected（較差），直接用偏好對訓練。</p>
    <p>拉高 chosen、壓低 rejected 的相對機率，並用<b>參考模型</b>防止偏離太遠。一個損失函數就取代了 RLHF 的 Reward Model ＋ PPO 兩階段。</p>
  </div>
</div>
</ac-legacy>

| 比較面向 | SFT | DPO |
|---|---|---|
| 資料格式 | prompt + response（單一標準答案） | prompt + chosen + rejected（偏好對） |
| 訓練目標 | 交叉熵：模仿參考答案 | DPO loss：拉開 chosen / rejected 差距 |
| 學到什麼 | 「正確答案長什麼樣」 | 「哪種回答比較好」 |
| 額外需求 | 無，單一模型即可 | 需要參考模型（通常是 SFT 後的模型） |
| 標註成本 | 要寫出完整好答案，較貴 | 只需比較兩個回覆，較便宜且一致性高 |
| 訓練階段 | 對齊流程的第一步 | 通常接在 SFT 之後，做偏好對齊 |

資料就是 JSONL，一行一筆，差別只在欄位：

```text
// train_sft.jsonl
{"prompt": "用一句話介紹台北", "response": "台北是融合傳統與現代的臺灣首都。"}

// train_dpo.jsonl
{"prompt": "用一句話介紹台北",
 "chosen": "台北是融合傳統與現代的臺灣首都。",
 "rejected": "台北就是個城市。"}
```

DPO 用 TRL 大約 15 行就能開跑，`beta` 是**偏離參考模型的懲罰強度**——實驗場裡那格會讓你拉著它看分布怎麼被拉走、又怎麼被拉回來：

```python
from trl import DPOConfig, DPOTrainer

config = DPOConfig(output_dir="dpo-out", beta=0.1)
trainer = DPOTrainer(model=model, args=config,
                     train_dataset=dataset, processing_class=tokenizer)
trainer.train()   # 沒指定 ref model 時，TRL 會自動複製一份當參考模型
```

**建議流程**：先用高品質示範資料做 **SFT** 教會基本能力與格式 → 由人工或模型比較，**收集偏好對**（chosen / rejected）→ 在 SFT 模型上做 **DPO**，調風格、安全性、有用性。兩者是互補不是取代；DPO 幾乎都建立在 SFT 之上——沒有基本能力，偏好對齊也調不出好結果。最少幾百筆偏好對就看得到效果，**重點是 chosen / rejected 的差距要反映你在意的品質面向**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/lora-basics/lesson.py" target="_blank" rel="noopener">到實驗場看兩種資料與 β 的效果</a>

## 06 · 先猜再算：卡裝不下、你要它加寬、兩種任務

三題各對應一個交代或收貨的判斷：卡裝不下時怎麼跟 AI 說、你請 AI 把便利貼加寬之後要它補什麼證據、兩種不同的微調任務交代時哪一句不能少。先選你會怎麼做，選完馬上告訴你對不對；第一次答錯先給提示，可以再選一次，答對或看過答案之後，再用前面的算法把背後的數字算出來；每題下面的試算工具也可以自己拉。

<ac-widget src="./widgets/lora-judge.js" title="先猜再算：交代與驗收 LoRA 的三個判斷" height="720">

（互動載入不了時的文字版）

- **卡裝不下**：24GB 的卡裝不下全參數微調時，請 AI 改用 LoRA、把 r 調到這張卡裝得下，並回報訓練時實際用了多少記憶體。背後的數字：d = 4,096、r = 16 時，一個矩陣的可訓練參數從 16,777,216 個變成 131,072 個，小 128 倍（192 MiB 對 1.5 MiB）；模型更大時差距更大。
- **你要它加寬**：你請 AI 把 r 從 16 改成 64，它照做、回報參數變 4 倍，不代表改得更用力。請它把新舊設定的更新力道比給你看：α 不動時力道只剩 0.50 倍，α 改 32 才回到約 1 倍（實驗場實算 0.99 倍），α 改 64 是 2 倍。想更用力，要調的是 α；下次交代時說目標（「語氣要更明顯」），不要指定旋鈕。
- **兩種任務**：交代時要講清楚哪件只是調語氣、哪件要學一整套新知識，並請 AI 各試幾個 r、把結果比給你看。背後的數字：只留 4 個方向拼回去，更新集中在少數方向時約 5% 拼不回來，加上十倍雜訊時約 41%；要學的東西越多越雜，同樣的 r 就越不夠。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/lora-basics/lesson.py" target="_blank" rel="noopener">到實驗場的實驗區開工</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你手上有 300 筆客服對話，想讓一顆 8B 模型講話更像你們公司的客服（稱呼、格式、收尾語）。機器只有一張 24GB 的卡，還得同時跑推論服務。最合理的做法是？",
   "options": [
    "全參數微調——資料才 300 筆，很快就跑完",
    "LoRA，target_modules 只掛 q_proj、v_proj，r 用 8",
    "LoRA，但 target_modules 用 all-linear、r 開到 128，讓它學得更完整",
    "先收集 chosen / rejected 偏好對做 DPO，直接教它什麼叫「像我們的客服」"
   ],
   "answer": 1,
   "explain": "解釋：這是典型的「資料少、只調語氣風格」——原論文的 `q_proj, v_proj` 正是為此而生，最少修改、最省資源，r=8 一層只有 131,072 個可訓練參數。A 的問題不是時間而是記憶體：全參數微調要為每個參數多帶梯度與優化器狀態，一層一個矩陣就吃掉約 192 MiB，24GB 還要分給推論服務，而且全參數微調容易造成災難性遺忘。C 方向對但過頭：all-linear + r=128 一層就有 12,058,624 個可訓練參數（是 B 的 92 倍），用 300 筆資料去撐這個量只會過擬合。D 順序反了——DPO 需要一個已經會做這件事的參考模型，沒有 SFT 打底，偏好對齊調不出好結果。"
  },
  {
   "type": "single",
   "q": "同事想讓 adapter「學得更用力」，把 r 從 16 開到 64、α 保持 16。實驗場算出來的更新力道卻只剩一半：",
   "options": [
    "r 開太大導致過擬合，力道被 LoRA 的正規化層壓掉了",
    "縮放係數是 α/r，r 變大分母就變大；想更用力該調大 α",
    "B 初始化為零，r 越大被歸零的部分越多",
    "可訓練參數變成 4 倍，梯度被平均掉了"
   ],
   "answer": 1,
   "code": "α=16, r=16  →  ‖ΔW‖ = 0.4109   ← 基準\nα=16, r=64  →  ‖ΔW‖ = 0.2039   （0.50 倍）",
   "explain": "解釋：加回去的是 `W′ = W + (α/r)·B·A`，r 在分母。r 從 16 變 64、α 不動，力道就掉一半——這正是「參數多不等於更新猛」的設計：rank 改變時幅度會自動調回來。想更用力，把 α 調大（α=32、r=64 就回到基準的 0.99 倍，而且參數量是 4 倍）。A 描述的機制不存在：LoRA **不需要**額外的正規化層，W 已經帶著預訓練時的正規化。C 說反了——B 零初始化只影響第一步（那一刻 ΔW 每一格都是 0），訓練開始後 B 就不再是零，跟 r 大小無關。D 的「梯度被平均」在這裡沒有發生：力道差異完全來自 α/r 這個係數，不是梯度計算。"
  },
  {
   "type": "single",
   "q": "把 target_modules 從 attention 四個投影換成 all-linear，只是想「多掛三張便利貼」，可訓練參數卻跳了將近三倍：",
   "options": [
    "LoRA 的參數量與 rank 的平方成正比，掛越多層放大越快",
    "gate/up 是 d→4d、down 是 4d→d 的大矩陣，MLP 三個投影就佔 983,040",
    "all-linear 會解除 W 的凍結，連原始權重一起訓練",
    "模組數從 4 個變 7 個，所以大約是 7/4 = 1.75 倍，數字算錯了"
   ],
   "answer": 1,
   "code": "d = 4096,  r = 16,  32 層\nattention 全掛（q,k,v,o）：  524,288 / 層\nall-linear（再加 gate,up,down）：1,507,328 / 層   ← 2.875 倍",
   "explain": "解釋：關鍵在**矩陣的形狀**，不在模組數量。attention 的四個投影都是 d×d，每個掛 LoRA 是 2·d·r，四個合計 524,288；而 gate/up 是 d→4d、down 是 4d→d，每個要 5·d·r，三個合計 983,040——比 attention 四個加起來還多。所以 all-linear = 1,507,328，是 attention-only 的 2.875 倍。D 的算法（模組數比例）看起來合理，正是這題要破的迷思。A 錯在次方：參數量是 2·d·r，跟 r 成**正比**不是平方。C 完全相反——LoRA 的前提就是 W 全程凍結，掛再多模組也不會解凍；真要訓練 W 本身，那叫全參數微調。"
  },
  {
   "type": "single",
   "q": "你已經用 800 筆高品質示範資料做完 SFT，模型現在會照你要的格式回答了。但抽查發現它常給出「技術上正確卻很敷衍」的回覆——你說不出完美答案長怎樣，卻一眼分得出哪個比較好。下一步最合適的是？",
   "options": [
    "再收 2000 筆 SFT 資料，把好答案寫得更完整",
    "針對抽查到的 prompt 各準備 chosen / rejected 兩個回覆，做 DPO",
    "改用全參數微調，讓模型學得更徹底",
    "把 lora_alpha 從 16 調到 32，讓 SFT 學得更用力"
   ],
   "answer": 1,
   "explain": "解釋：「說不出完美答案、但分得出高下」就是 DPO 的守備範圍——SFT 只教得了「什麼是對的」，教不了「A 比 B 好在哪」，而敷衍程度、風格偏好正是相對性目標。資料只要 prompt / chosen / rejected 三欄，最少幾百筆就看得到效果，而且「比較兩個回覆」比「寫出完整好答案」便宜、標註一致性也更高。你剛做完的 SFT 模型正好可以當參考模型，順序完全對得上。A 不是不行，但要寫出 2000 筆完整好答案成本高，而且模型仍然不知道「比較起來哪個好」。C 換掉的是「改哪些權重」，解決不了「資料教不了相對好壞」這個問題，還多了災難性遺忘的風險。D 只是把同一個學習目標學得更用力（更容易過擬合），方向沒變。"
  }
 ]
}
</script>
</ac-quiz>
