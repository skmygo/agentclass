/* 由 tools/migrate-legacy 從舊課 litellm-basics 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：一個插座、八家電力公司（純 JS，不打任何 API）═══ */
(function () {
  const PROV = {
    "nemotron-3.5-lightning": ["NVIDIA NIM", "OpenRouter"],
    "nemotron-3-ultra": ["NVIDIA NIM", "OpenRouter", "Ollama Cloud"],
    "gemini-3.5-flash": ["Google Gemini"],
  };
  const SLOW = {   // 實測延遲範圍（ms）：lightning 2–15 秒；ultra 的 Ollama 最慢可到 60 秒
    "nemotron-3.5-lightning": { "NVIDIA NIM": [1500, 15000], "OpenRouter": [2000, 11000] },
    "nemotron-3-ultra": { "NVIDIA NIM": [1500, 30000], "OpenRouter": [2000, 20000], "Ollama Cloud": [3000, 60000] },
  };
  const stage = document.getElementById("gw-stage");
  const sel = document.getElementById("gw-model");
  const verdict = document.getElementById("gw-verdict");
  const dist = document.getElementById("gw-dist");
  const pkt = document.getElementById("gw-pkt");
  const ALL = ["NVIDIA NIM", "OpenRouter", "Ollama Cloud", "Google Gemini"];
  const nodes = {};
  ALL.forEach((name, i) => {
    const d = document.createElement("div");
    d.className = "node prov";
    d.style.top = (i * 30) + "px";
    d.textContent = name;
    stage.appendChild(d);
    nodes[name] = d;
  });
  const counts = {};
  function refresh() {
    const on = new Set(PROV[sel.value]);
    ALL.forEach(n => {
      nodes[n].classList.toggle("on", on.has(n));
      nodes[n].classList.remove("hit");
    });
  }
  function renderDist() {
    const keys = Object.keys(counts);
    dist.innerHTML = keys.length ? keys.map(k => `<span>${k} ${"█".repeat(counts[k])} ${counts[k]}</span>`).join("") : "";
  }
  function fire(cb) {
    const pool = PROV[sel.value];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const target = nodes[pick];
    const ok = true;
    pkt.style.transition = "none"; pkt.style.opacity = 1; pkt.style.left = "92px"; pkt.style.top = "64px"; pkt.style.background = "var(--c3)";
    requestAnimationFrame(() => {
      pkt.style.transition = "left .35s ease, top .35s ease, background .2s";
      pkt.style.left = "140px";
      setTimeout(() => {
        pkt.style.left = (target.offsetLeft - 15) + "px";
        pkt.style.top = (target.offsetTop + 6) + "px";
        if (!ok) pkt.style.background = "var(--cut)";
        setTimeout(() => {
          target.classList.add("hit");
          pkt.style.opacity = 0;
          const [lo, hi] = (SLOW[sel.value] || {})[pick] || [800, 2500];
          const ms = (lo + Math.random() * (hi - lo)).toFixed(0);
          counts[pick] = (counts[pick] || 0) + 1;
          verdict.innerHTML = `✅ 回應來自 <b>${pick}</b>（${ms} ms）——你的程式只知道它問了 <code>${sel.value}</code>。`;
          renderDist();
          setTimeout(() => target.classList.remove("hit"), 600);
          if (cb) cb();
        }, 380);
      }, 360);
    });
  }
  document.getElementById("gw-send").addEventListener("click", () => fire());
  document.getElementById("gw-burst").addEventListener("click", () => {
    let n = 0;
    (function next() { if (n++ < 12) fire(next); })();
  });
  sel.addEventListener("change", () => { Object.keys(counts).forEach(k => delete counts[k]); renderDist(); refresh();
    verdict.textContent = `現在 "${sel.value}" 背後有 ${PROV[sel.value].length} 個來源。`; });
  refresh();
})();
