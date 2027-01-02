/* 由 tools/migrate-legacy 從舊課 rag-mcp-agent 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：一條請求走完整條管線（純 JS；步驟與文字來自 notebook 實測 trace）═══ */
(function () {
  const RUNS = [
    { q: "我週二中午想去，順便停車，要注意什麼？", steps: [
      { b: "llm", cls: "llm", k: "STEP 1 · LLM 決定呼叫工具", t: "<code>search_handbook(query=\"週二 中午 停車\", top_k=3)</code>" },
      { b: "client", cls: "", k: "MCP CLIENT · 轉給伺服器", t: "<code>await c.call_tool(\"search_handbook\", {...})</code>" },
      { b: "server", cls: "", k: "FASTMCP · 執行工具", t: "query 先經 embedding 模型變向量，再問 Qdrant" },
      { b: "qd", cls: "qd", k: "QDRANT · 最近鄰", t: "營業時間 0.38 → 交通與停車 → …（3 段）" },
      { b: "llm", cls: "final", k: "STEP 2 · 最終回答", t: "山茶屋每週二公休，週二中午無法前往（來源：營業時間）。若改日前往，請注意店內無附設停車場，建議停在對面的饒河停車場，消費滿 500 元可折抵一小時停車費（來源：交通與停車）。" },
    ]},
    { q: "你們手冊有哪些章節？", steps: [
      { b: "llm", cls: "llm", k: "STEP 1 · LLM 改選另一個工具", t: "<code>list_sections()</code>" },
      { b: "client", cls: "", k: "MCP CLIENT → FASTMCP", t: "不做語意搜尋，直接回傳 10 個標題" },
      { b: "llm", cls: "final", k: "STEP 2 · 最終回答", t: "手冊中的章節有：營業時間、入場規定、Wi-Fi、店貓介紹：麻糬、店貓介紹：煤球、店貓介紹：奶蓋、會員制度、交通與停車、貓咪領養、特殊活動（來源：章節列表）" },
    ]},
    { q: "1+1 等於多少？", steps: [
      { b: "llm", cls: "final", k: "STEP 1 · 零次工具呼叫", t: "1+1 等於 2。（來源：手冊中未找到相關章節）　← 沒查手冊、直接回答；偶爾它會字面地先搜一次 1+1 再說沒有——實驗場裡刪掉 system prompt「先用工具查手冊」那道挑戰題就是調這裡" },
    ]},
  ];
  const qs = document.getElementById("ag-qs"), trace = document.getElementById("ag-trace");
  const boxes = document.querySelectorAll("#ag-demo .box");
  let timers = [];
  RUNS.forEach(r => { const b = document.createElement("button"); b.textContent = r.q; b.addEventListener("click", () => play(r)); qs.appendChild(b); });
  function play(r) {
    timers.forEach(clearTimeout); timers = [];
    boxes.forEach(b => b.classList.remove("lit"));
    trace.innerHTML = `<div class="step llm"><span class="k">USER</span><br>${r.q}</div>`;
    r.steps.forEach((s, i) => timers.push(setTimeout(() => {
      boxes.forEach(b => b.classList.toggle("lit", b.dataset.b === s.b));
      trace.insertAdjacentHTML("beforeend", `<div class="step ${s.cls}"><span class="k">${s.k}</span><br>${s.t}</div>`);
    }, 550 * (i + 1))));
  }
})();
