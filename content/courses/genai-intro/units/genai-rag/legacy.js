/* 由 tools/migrate-legacy 從舊課 genai-rag 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：有無 RAG 對照劇場（實測紀錄：qwen3.5-2b，temp=0，2026-08）═══
   文字為實測原文（長回答節錄，全文可展開）；[[…]] 手動標註：bare 卡＝編造處、rag 卡＝手冊有據處。 */
(function () {
  const T = [
    { q: "第一次使用前要做什麼？",
      bare: "在第一次使用前，請務必按照以下步驟進行「首次啟動與初始化」：\n1. 準備清潔與維護液：[[請確認您的咖啡機內已裝滿符合 LM-500 規格的高品質咖啡液體]]（建議使用專用的「拿鐵大師」專用液體…）\n2. 首次加水與加粉：將水箱加滿水，[[將咖啡粉倒入粉碗]]，並放入濾網…",
      bareFull: "…3. 首次啟動程序：按下「啟動」按鈕，如果機器發出「滴」聲並顯示「Ready」或「Ready to Brew」，表示機器已準備就緒。 4. 首次沖煮：如果顏色過深（像濃茶），請減少粉量…",
      rag: "根據手冊段落【段落 1】，咖啡機首次使用前，請先執行[[兩次空水循環]]：水箱裝滿冷水、[[不放咖啡粉]]，按沖煮鍵讓水流完，以清除管線中的製造殘留。",
      verdict: "手冊寫的是「不放咖啡粉、跑兩次清水」；無 RAG 版卻教你裝「咖啡液體」還加粉——<b>整套流程都是編的，語氣卻毫無破綻</b>。" },
    { q: "除垢燈亮了怎麼辦？",
      bare: "請依照以下步驟進行除垢：\n1. 準備除垢液：[[通常由白醋或檸檬酸與水按 1:1 比例混合]]…\n2. 執行除垢程序：請先將咖啡機完全關機並拔掉電源線，將除垢液倒入水箱，按下「啟動」按鈕。[[通常這需要 15 到 30 分鐘]]（視除垢液濃度和機型而定）…",
      bareFull: "…3. 完成與檢查：將所有部件徹底清洗乾淨，並用熱水沖洗。將咖啡機重新上水，確認除垢燈是否會再次亮起。",
      rag: "根據手冊段落【段落 3】，除垢燈亮起時，請將[[一包除垢劑與 1 公升清水混合]]倒入水箱，然後[[長按沖煮鍵 5 秒]]進入除垢模式。全程約需 [[20 分鐘]]，除垢結束後，請再跑一次清水循環。",
      verdict: "配方、操作、時間三個關鍵數字全對上手冊 vs 全是通用常識拼裝——<b>「聽起來合理」和「照你的手冊做」是兩回事</b>。" },
    { q: "咖啡粉磨太細會怎樣？",
      bare: "當咖啡粉被磨得太細時：\n1. 萃取過濃（Over-extraction）：細粉比粗粉有更大的比表面積，結果就是咖啡液體顏色過深、味道苦澀…\n4. 研磨機負擔加重：過細的粉粒會增加研磨負荷，[[甚至可能因為粉粒過細而堵塞研磨刀頭或溢粉]]…",
      bareFull: "…小建議：如果你手沖咖啡時發現咖啡太苦，請嘗試將咖啡粉稍微磨粗一點。",
      rag: "根據手冊段落【段落 2】，咖啡粉研磨過細會導致[[過度萃取]]，且[[流速變慢]]。若情況嚴重，可能會觸發[[防堵塞保護而自動停機]]。",
      verdict: "無 RAG 版的咖啡通識大致沒錯——但它答不出「防堵塞保護自動停機」這種<b>只存在你手冊裡的規格</b>。通識能矇，規格矇不了。" },
    { q: "保固多久？哪些不保？",
      bare: "1. 保固期多久？[[根據我們與您的合約]]，保固期為 2 年。若發生非人為因素（如電源斷電、[[水質過鹹]]、使用不當）造成的損壞，我們將提供免費維修…\n2. 哪些情況不保固？人為損壞、使用不當、自然老化、外部損傷（例如機身被撞擊、受潮、[[或受到強光直射]]）…",
      bareFull: "…小貼士：使用 RO 純水或符合標準的軟水，定期清洗水壺和濾網，避免將水壺直接放入沸水鍋中加熱。",
      rag: "根據手冊段落【段落 5】，本產品自購買日起提供 [[2 年保固]]。以下為不保固的情況：1. [[人為損壞]]。2. [[摔落]]。3. [[因未定期除垢造成的水垢堵塞]]。",
      verdict: "「2 年」矇對了（家電保固常見值），但「合約」「水質過鹹」「強光直射」全是編的——<b>矇對的與編造的混在同一段，你無法分辨</b>。這就是要出處的理由。" },
  ];
  const picks = document.getElementById("rag-picks");
  const cols = document.getElementById("rag-cols");
  const verdict = document.getElementById("rag-verdict");
  if (!picks) return;
  let cur = 0;
  T.forEach((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    b.textContent = "Q" + (i + 1) + " " + t.q;
    b.addEventListener("click", () => { cur = i; render(); });
    picks.appendChild(b);
  });
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function mk(s, cls) { return esc(s).replace(/\[\[/g, `<mark class="${cls}">`).replace(/\]\]/g, "</mark>"); }
  function render() {
    const t = T[cur];
    picks.querySelectorAll(".pick").forEach((el, i) => el.classList.toggle("on", i === cur));
    cols.innerHTML =
      `<div class="card bad"><div class="hd">❌ 無 RAG（自由發揮）</div><div class="bd">${mk(t.bare, "b")}</div>` +
      `<details><summary>展開更多節錄</summary><div class="bd">${mk(t.bareFull, "b")}</div></details></div>` +
      `<div class="card good"><div class="hd">✅ 有 RAG（附檢索到的 top-3 段落）</div><div class="bd">${mk(t.rag, "g")}</div></div>`;
    verdict.innerHTML = t.verdict;
  }
  render();
})();
