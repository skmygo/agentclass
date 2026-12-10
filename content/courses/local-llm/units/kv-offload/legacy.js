/* 由 tools/migrate-legacy 從舊課 kv-offload 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：四層儲存（點一層看角色與「拿回 10k 前綴」要多久）═══
   時間＝ KV 大小 ÷ 該層頻寬，用的是實驗場同一組數字：
   8B 級 GQA、fp16 → 每 token 128 KB；10,000 tokens ≈ 1.22 GB。 */
(function () {
  const TIERS = [
    { id: "gpu", c: "var(--c1)", nm: "GPU KV pool", sub: "vLLM 內建 prefix cache", bw: "~1–2 TB/s",
      cap: "GB 級——跟模型權重搶同一塊 VRAM",
      role: "最快，也最小。多使用者、長上下文彼此擠壓，LRU 隨時把你的前綴逐出去。",
      t: "0 ms（本來就在 GPU 上，命中直接用）" },
    { id: "cpu", c: "var(--c2)", nm: "CPU RAM", sub: "LMCACHE_LOCAL_CPU", bw: "~50 GB/s",
      cap: "數十～數百 GB",
      role: "從 GPU 逐出的 KV 先收在這裡。個人／單機場景多半停在這一站——裝得下就沒有理由再往下丟。",
      t: "約 24 ms" },
    { id: "ssd", c: "var(--c3)", nm: "本機 SSD", sub: "LMCACHE_LOCAL_DISK", bw: "~6 GB/s",
      cap: "數百 GB ～ TB 級",
      role: "本課主角：把 prefix cache 的容量從 GB 級擴到數十 GB 以上。vLLM 原生沒有這一層。",
      t: "約 200 ms" },
    { id: "rmt", c: "var(--c4)", nm: "遠端後端", sub: "Redis / S3 / P2P", bw: "看網路",
      cap: "幾乎沒有上限",
      role: "換到的是跨機共享與真正的持久化——多副本、跨重啟都認得同一份 KV。",
      t: "看網路，通常再慢一個數量級" },
  ];
  const stack = document.getElementById("kv-stack");
  const detail = document.getElementById("kv-detail");
  const base = document.getElementById("kv-base");
  if (!stack) return;
  let cur = 2;
  TIERS.forEach((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tier";
    b.style.setProperty("--tc", t.c);
    b.innerHTML = `<span class="bar"></span><span><span class="nm">${t.nm}</span><br><span class="sub">${t.sub}</span></span><span class="bw">${t.bw}</span>`;
    b.addEventListener("click", () => { cur = i; render(); });
    stack.appendChild(b);
  });
  function render() {
    const t = TIERS[cur];
    stack.querySelectorAll(".tier").forEach((el, i) => el.classList.toggle("on", i === cur));
    detail.style.borderColor = t.c;
    detail.innerHTML =
      `<div class="lbl" style="color:${t.c}">${t.nm} · 容量 ${t.cap}</div>` +
      `<div>${t.role}</div>` +
      `<div style="margin-top:8px">拿回 10k token 的前綴：<span class="t" style="color:${t.c}">${t.t}</span></div>`;
  }
  base.innerHTML =
    "對照組——<b>不用快取，全部重算</b>：時間 ＝ 前綴長度 ÷ prefill 吞吐。" +
    "以每秒 2,000 個 token 的 prefill 算，同樣這段 10k 前綴要 <b>5 秒</b>。" +
    "整堂課就在比這兩個數字：搬運，還是重算？";
  render();
})();
