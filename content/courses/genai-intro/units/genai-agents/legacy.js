/* 由 tools/migrate-legacy 從舊課 genai-agents 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：agent loop step-through 播放器 ═══
   模型輸出＝實測紀錄（qwen3.5-2b、temp=0、2026-08）；天氣為教學用模擬資料。 */
(function () {
  const SCEN = [
    { label: "要查工具的問題", steps: [
      { who: "user", c: "var(--c1)", txt: "台北現在天氣怎麼樣？出門要帶傘嗎？" },
      { who: "assistant（模型輸出・實測）", c: "var(--c2)",
        txt: '{"tool": "get_weather", "args": {"city": "台北"}}',
        note: "模型只做了這件事：吐出一段 JSON 文字" },
      { who: "你的程式（執行工具）", c: "var(--c3)",
        txt: 'get_weather("台北") → {"temp_c": 24, "condition": "小雨", "rain_prob": 80}',
        note: "動手的是程式，不是模型（天氣為教學用模擬資料）" },
      { who: "assistant（模型輸出・實測）", c: "var(--c2)",
        txt: "根據工具回傳的結果，台北目前氣溫為 24 度，天氣狀況為小雨，降雨機率為 80%。因此，您出門時建議攜帶雨傘。",
        note: "工具結果塞回對話後，模型整合出最終回答" },
    ]},
    { label: "不用工具的問題", steps: [
      { who: "user", c: "var(--c1)", txt: "什麼是光合作用？用一句話說明。" },
      { who: "assistant（模型輸出・實測）", c: "var(--c2)",
        txt: "光合作用是植物利用陽光將二氧化碳和水轉化為葡萄糖並釋放氧氣的過程。",
        note: "同一份 system prompt——模型自己判斷不需要工具、直接回答" },
    ]},
  ];
  const tabs = document.getElementById("agent-tabs");
  const stage = document.getElementById("agent-stage");
  const next = document.getElementById("agent-next");
  const reset = document.getElementById("agent-reset");
  const pos = document.getElementById("agent-pos");
  if (!tabs) return;
  let cur = 0, shown = 1;
  SCEN.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab";
    b.textContent = s.label;
    b.addEventListener("click", () => { cur = i; shown = 1; render(); });
    tabs.appendChild(b);
  });
  function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function render() {
    const s = SCEN[cur];
    tabs.querySelectorAll(".tab").forEach((el, i) => el.classList.toggle("on", i === cur));
    stage.innerHTML = s.steps.slice(0, shown).map((st) =>
      `<div class="bub" style="--bc:${st.c}"><div class="who">${esc(st.who)}</div>` +
      `<div class="txt">${esc(st.txt)}</div>` +
      (st.note ? `<div style="font-size:11.5px;color:#8a949b;margin-top:4px">${esc(st.note)}</div>` : "") +
      `</div>`).join("");
    next.disabled = shown >= s.steps.length;
    pos.textContent = `${shown} / ${s.steps.length}`;
  }
  next.addEventListener("click", () => { shown = Math.min(shown + 1, SCEN[cur].steps.length); render(); });
  reset.addEventListener("click", () => { shown = 1; render(); });
  render();
})();
