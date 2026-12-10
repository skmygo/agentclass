/* 由 tools/migrate-legacy 從舊課 genai-inference 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：塞得進顯卡嗎（真算術：參數 × 每參數位元組 ÷ 2^30）═══ */
(function () {
  const MODELS = [
    { nm: "8B 級", p: 8.03e9 },
    { nm: "70B 級", p: 70.6e9 },
  ];
  const QUANTS = [
    { nm: "fp16", b: 2 },
    { nm: "int8", b: 1 },
    { nm: "int4", b: 0.5 },
  ];
  const GPUS = [
    { nm: "RTX 4060 · 8 GB", v: 8 },
    { nm: "RTX 4070 · 12 GB", v: 12 },
    { nm: "RTX 4090 · 24 GB", v: 24 },
  ];
  let mi = 0, qi = 2, gi = 1;
  const $ = (id) => document.getElementById(id);
  if (!$("fit-models")) return;
  function mkRow(el, items, get, set) {
    items.forEach((it, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "opt"; b.textContent = it.nm;
      b.addEventListener("click", () => { set(i); render(); });
      el.appendChild(b);
    });
  }
  mkRow($("fit-models"), MODELS, () => mi, (i) => (mi = i));
  mkRow($("fit-quants"), QUANTS, () => qi, (i) => (qi = i));
  mkRow($("fit-gpus"), GPUS, () => gi, (i) => (gi = i));
  function mark(el, cur) {
    el.querySelectorAll(".opt").forEach((b, i) => b.classList.toggle("on", i === cur));
  }
  function render() {
    mark($("fit-models"), mi); mark($("fit-quants"), qi); mark($("fit-gpus"), gi);
    const gb = (MODELS[mi].p * QUANTS[qi].b) / 1024 ** 3;
    const vram = GPUS[gi].v;
    const pct = Math.min(100, (gb / vram) * 100);
    const fits = gb <= vram * 0.9;
    const tight = fits && gb > vram * 0.6;
    const color = fits ? (tight ? "var(--c2)" : "var(--c3)") : "var(--cut)";
    const head = fits
      ? (tight ? "塞得下，但很擠" : "輕鬆塞下")
      : "塞不下";
    const tail = fits
      ? (tight ? "權重就吃掉大半，長上下文的 KV cache 沒地方住——短對話可以，別想 128k。"
               : "剩下的空間留給 KV cache 與 activation，還有餘裕跑長一點的上下文。")
      : (QUANTS[qi].b > 0.5
          ? "試試更狠的量化（int4），或換小一級的模型。"
          : "int4 已經是常用格式裡最狠的一刀——這顆模型跟這張卡就是無緣，換小模型或上多卡／雲端。");
    $("fit-verdict").style.borderColor = color;
    $("fit-verdict").innerHTML =
      `<div class="head" style="color:${color}">${head}</div>` +
      `<div>權重 <span class="n">${gb.toFixed(1)} GB</span> ／ VRAM <span class="n">${vram} GB</span></div>` +
      `<div class="gauge"><div style="width:${pct}%;background:${color}"></div></div>` +
      `<div>${tail}</div>`;
  }
  render();
})();
