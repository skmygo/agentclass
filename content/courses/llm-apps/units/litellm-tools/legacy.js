/* 由 tools/migrate-legacy 從舊課 litellm-tools 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：兩回合對話機（純 JS；內容是 notebook 實測紀錄）═══ */
(function () {
  const SCRIPTS = {
    weather: [
      { cls: "user", who: "USER", html: "台北現在天氣怎麼樣？" },
      { cls: "call", who: "ASSISTANT · tool_calls（content 是空的）", html: "<code>get_weather({\"city\": \"Taipei\"})</code> ← 模型自己從問題抽出參數（還順手翻成英文了）" },
      { cls: "tool", who: "TOOL · 你執行函式後餵回", html: "<code>{\"weather\": \"晴\", \"temp_c\": 31}</code>" },
      { cls: "final", who: "ASSISTANT · 最終答案", html: "台北現在天氣是<b>晴</b>，氣溫約 <b>31 °C</b>。" },
    ],
    math: [
      { cls: "user", who: "USER", html: "1+1=?" },
      { cls: "final", who: "ASSISTANT · 直接回答（tool_calls = None）", html: "1+1 = 2　← 不需要工具的問題，模型自己判斷不呼叫" },
    ],
  };
  const LABELS = ["▶ 送出問題", "▶ 執行工具並餵回", "▶ 再問一次", "↻ 重來"];
  const log = document.getElementById("tc-log");
  const btn = document.getElementById("tc-step");
  let q = "weather", step = 0;
  function render() {
    const s = SCRIPTS[q];
    log.innerHTML = s.slice(0, step).map(m => `<div class="msg ${m.cls}"><div class="who">${m.who}</div>${m.html}</div>`).join("")
      || `<div class="msg" style="border-color:var(--grid);color:var(--ink-soft)">按「送出問題」開始。</div>`;
    if (step >= s.length) btn.textContent = "↻ 重來";
    else if (q === "math") btn.textContent = step === 0 ? "▶ 送出問題" : "▶ 再問一次";
    else btn.textContent = LABELS[Math.min(step, 2)];
  }
  btn.addEventListener("click", () => {
    const s = SCRIPTS[q];
    if (step >= s.length) { step = 0; render(); return; }
    step = q === "weather" ? (step === 0 ? 2 : step === 2 ? 3 : 4) : 2;
    render();
  });
  document.querySelectorAll("#tc-demo .q").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("#tc-demo .q").forEach(x => x.classList.remove("active"));
    b.classList.add("active"); q = b.dataset.q; step = 0; render();
  }));
  render();
})();
