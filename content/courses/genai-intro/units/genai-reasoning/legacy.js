/* 由 tools/migrate-legacy 從舊課 genai-reasoning 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：實測逐字稿重播（qwen3.5-2b、temperature=0、2026-08）═══
   內容為真實 API 回應原文，僅把 **粗體** 轉成 <b>、逐行進場。 */
(function () {
  const DIRECT = ["55"];
  const COT = [
    "我們來一步步解決這個問題。",
    "",
    "**第一步：定義變數**",
    "假設球的價格為 $x$ 元。",
    "因為球棒比球貴 100 元，所以球棒的價格可以表示為 $(x + 100)$ 元。",
    "",
    "**第二步：建立方程**",
    "根據題目中的總金額條件：「一根球棒和一顆球總共 110 元」。",
    "我們可以將球棒和球的價格相加，並等於 110。",
    "方程如下：",
    "$$x + (x + 100) = 110$$",
    "",
    "**第三步：解方程**",
    "1. 先展開括號（這裡已經展開了）：",
    "   $$2x + 100 = 110$$",
    "",
    "2. 將 100 移到等號右邊（兩邊同時減去 100）：",
    "   $$2x = 110 - 100$$",
    "   $$2x = 10$$",
    "",
    "3. 將等式兩邊同時除以 2，求出 $x$：",
    "   $$x = 10 / 2$$",
    "   $$x = 5$$",
    "",
    "所以，球的價格是 5 元。",
    "",
    "**第四步：驗證**",
    "如果球是 5 元，球棒就是 $5 + 100 = 105$ 元。",
    "球棒 + 球 = $105 + 5 = 110$ 元。",
    "符合題目條件。",
    "",
    "答案：5 元",
  ];
  const btnA = document.getElementById("cot-a");
  const btnB = document.getElementById("cot-b");
  const trace = document.getElementById("cot-trace");
  const verdict = document.getElementById("cot-verdict");
  if (!btnA) return;
  function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function md(t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>"); }
  function play(lines, cls) {
    btnA.classList.toggle("on-a", cls === "bad");
    btnB.classList.toggle("on-b", cls === "good");
    trace.innerHTML = lines.map((ln, i) =>
      `<span class="ln" style="animation-delay:${Math.min(i * 90, 2600)}ms">${md(ln) || "&nbsp;"}</span>`).join("");
    trace.scrollTop = 0;
    verdict.className = "verdict " + cls;
    verdict.textContent = cls === "bad"
      ? "✗ 答 55——錯（憑直覺搶答：110 ÷ 2）"
      : "✓ 答 5 元——對（四步推導＋自我驗證）";
  }
  btnA.addEventListener("click", () => play(DIRECT, "bad"));
  btnB.addEventListener("click", () => play(COT, "good"));
})();
