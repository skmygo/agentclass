/* 由 tools/migrate-legacy 從舊課 genai-devstyle 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：同一需求、四種姿勢（示範文本，對照範式差異）═══ */
(function () {
  const MODES = [
    { label: "Vibe Coding", c: "var(--c1)",
      give: "做一個報帳單審核小工具：\n貼上發票清單，超過部門上限的標紅色，\n可以匯出 CSV。",
      who: "<b>你交出：</b>一段話。<b>你驗收：</b>跑跑看、看順不順眼。快，但規格只存在你腦中。" },
    { label: "Agentic Eng.", c: "var(--c2)",
      give: "任務拆解：\n1. 解析發票清單（附 3 筆範例資料）\n2. 超額標記（上限見 CLAUDE.md 規則）\n3. CSV 匯出\n驗收：tests/ 全綠 + 邊界案例清單打勾\n檢查點：每步做完先給我看 diff",
      who: "<b>你交出：</b>拆好的任務＋驗收條件＋檢查點。<b>你驗收：</b>對驗收條件，不對感覺。" },
    { label: "Context Eng.", c: "var(--c3)",
      give: "（自動載入）CLAUDE.md：金額用 Decimal…\n（檢索附上）報帳規範 §3 部門上限表\n（檢索附上）現有 models.py 的 Invoice 類別\n（這一輪）實作超額標記邏輯",
      who: "<b>你交出：</b>按需組裝的最小正確脈絡。<b>效果：</b>AI 不用猜你的規範——實驗場 2️⃣ 算給你看這還省 69% 的 token。" },
    { label: "Spec-Driven", c: "var(--c4)",
      give: "### Requirement: 超額單據必須標記\n金額超過部門上限的單據 SHALL 標記待覆核。\n#### Scenario: 超過上限\n- WHEN 單據金額 > 部門上限\n- THEN 狀態設為「待主管覆核」並通知主管",
      who: "<b>你交出：</b>結構化規格。<b>你驗收：</b>實作 diff 是否滿足每條 Scenario——規格是唯一真相源。" },
  ];
  const picks = document.getElementById("style-picks");
  const give = document.getElementById("style-give");
  const who = document.getElementById("style-who");
  if (!picks) return;
  let cur = 0;
  MODES.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    b.style.setProperty("--tc", m.c);
    b.textContent = m.label;
    b.addEventListener("click", () => { cur = i; render(); });
    picks.appendChild(b);
  });
  function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function render() {
    const m = MODES[cur];
    picks.querySelectorAll(".pick").forEach((el, i) => el.classList.toggle("on", i === cur));
    give.textContent = m.give;
    give.style.borderLeft = `4px solid ${m.c}`;
    who.innerHTML = m.who;
  }
  render();
})();
