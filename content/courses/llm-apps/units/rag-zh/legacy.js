/* 由 tools/migrate-legacy 從舊課 rag-zh 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：問客服（純 JS；回答與分數是 notebook 的實測紀錄）═══ */
(function () {
  const QA = [
    { q: "Wi-Fi 密碼是多少？", plain: "山茶屋的 Wi-Fi 密碼是：sakura2024，歡迎使用！", rag: "CamelliaCat，密碼是 meow2026。", ctx: ["Wi-Fi 0.70", "會員制度 0.31", "店貓介紹：奶蓋 0.26"] },
    { q: "哪一隻貓最怕生？", plain: "每隻貓都有自己的性格，歡迎您來山茶屋認識他們！（打太極——它根本不知道店裡有哪些貓）", rag: "最怕生的貓是煤球。", ctx: ["店貓介紹：煤球 0.53", "店貓介紹：麻糬 0.51", "店貓介紹：奶蓋 0.51"] },
    { q: "領養一隻貓要多少錢？", plain: "領養費用視貓貓年齡與健康狀況而定，通常約新臺幣 2,000~5,000 元，已包含疫苗及體檢費用。", rag: "認養費用為 1500 元。", ctx: ["貓咪領養 0.72", "特殊活動 0.53", "店貓介紹：煤球 0.47"] },
    { q: "你們有賣牛排嗎？", plain: "很抱歉，我們目前沒有販售牛排，主要提供飲料與點心。（這題它矇對了——但你無從分辨它是知道還是在猜）", rag: "手冊裡沒有寫。", ctx: ["店貓介紹：麻糬 0.37", "店貓介紹：奶蓋 0.35", "入場規定 0.32"] },
  ];
  const qs = document.getElementById("rg-qs"), tog = document.getElementById("rg-tog"), state = document.getElementById("rg-state");
  const ctx = document.getElementById("rg-ctx"), ans = document.getElementById("rg-ans");
  let cur = 0, on = false;
  QA.forEach((x, i) => { const b = document.createElement("button"); b.textContent = x.q; b.className = i === 0 ? "active" : ""; b.addEventListener("click", () => { cur = i; qs.querySelectorAll("button").forEach((y, j) => y.classList.toggle("active", j === i)); render(); }); qs.appendChild(b); });
  function render() {
    const x = QA[cur];
    tog.classList.toggle("on", on); tog.setAttribute("aria-checked", on);
    state.textContent = on ? "開——先檢索，再只根據資料回答" : "關——模型只靠自己";
    ctx.innerHTML = on ? x.ctx.map(c => `<span>${c}</span>`).join("") : `<span style="border-color:var(--grid);color:var(--ink-soft)">（沒有檢索）</span>`;
    ans.className = "ans" + (on ? " ok" : "");
    ans.innerHTML = `<div class="who">${on ? "有 RAG · 店員" : "沒有 RAG · 店員"}</div>${on ? x.rag : x.plain}`;
  }
  const flip = () => { on = !on; render(); };
  tog.addEventListener("click", flip);
  tog.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
  render();
})();
