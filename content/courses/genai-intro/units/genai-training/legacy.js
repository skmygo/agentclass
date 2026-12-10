/* 由 tools/migrate-legacy 從舊課 genai-training 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：一個模型的三段人生（量級為公開資料：Meta Llama 3 模型卡等）═══ */
(function () {
  const STAGES = [
    { c: "var(--c1)", no: "STAGE 1", nm: "預訓練", arrow: "base model",
      data: "整個網路：15T tokens（Llama 3 8B 公開數字）",
      cost: "130 萬 H100 GPU-hours——整條管線最貴的一段",
      learn: "語言、知識、推理的「通識」，全靠玩接龍（猜下一個 token）壓進參數",
      out: "base model：只會接龍。問它問題，它可能回你更多問題" },
    { c: "var(--c2)", no: "STAGE 2", nm: "SFT 微調", arrow: "instruct model",
      data: "幾千～幾十萬筆人工示範（指令 → 理想回答）",
      cost: "單機～小叢集、小時到天級；掛 LoRA 後消費級 GPU 也行",
      learn: "「被問問題要好好回答」的格式、語氣、領域行為",
      out: "instruct model：會回話了，但還分不清「回得好」和「回得爛」" },
    { c: "var(--c4)", no: "STAGE 3", nm: "對齊（RLHF）", arrow: "chat model",
      data: "人類偏好比較（同一題兩個回答，哪個好？）＋ RL",
      cost: "介於兩者之間；GRPO 砍掉 value model 後便宜了一大截",
      learn: "把「人類覺得好」變成獎勵訊號，推著模型往有用、無害的方向走",
      out: "chat model：你每天在用的那種——這也是 R1 長出推理的入口" },
  ];
  const stages = document.getElementById("pipe-stages");
  const board = document.getElementById("pipe-board");
  if (!stages) return;
  let cur = 0;
  STAGES.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "stage";
    b.style.setProperty("--tc", s.c);
    b.innerHTML = `<span class="no">${s.no}</span><br><span class="nm">${s.nm}</span><br><span class="arrow">→ ${s.arrow}</span>`;
    b.addEventListener("click", () => { cur = i; render(); });
    stages.appendChild(b);
  });
  function render() {
    const s = STAGES[cur];
    stages.querySelectorAll(".stage").forEach((el, i) => el.classList.toggle("on", i === cur));
    board.style.borderColor = s.c;
    board.style.setProperty("--tc", s.c);
    board.innerHTML =
      `<div class="row"><span class="lbl">資料</span><b>${s.data}</b></div>` +
      `<div class="row"><span class="lbl">成本</span>${s.cost}</div>` +
      `<div class="row"><span class="lbl">學到</span>${s.learn}</div>` +
      `<div class="row"><span class="lbl">產物</span>${s.out}</div>`;
  }
  render();
})();
