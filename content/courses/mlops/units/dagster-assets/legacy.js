/* 由 tools/migrate-legacy 從舊課 dagster-assets 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：資產地圖（列數、客戶數、錯誤訊息＝notebook 實測）═══ */
(function () {
  const NODES = [
    { k: "raw_orders",        role: "從交易系統撈訂單", ok: "500 列 · 22 筆負值", gate: "500 列 · 22 筆負值" },
    { k: "clean_orders",      role: "丟掉負值與太小的單", ok: "478 列 · 丟掉 22",  gate: "106 列 · 丟掉 394" },
    { k: "customer_features", role: "每位客戶一列",     ok: "59 位客戶",          gate: "" },
    { k: "feature_report",    role: "寄報表（deps）",   ok: "recipients 3",       gate: "" },
  ];
  const LABEL = { idle: "未實體化", fresh: "剛算好 ✓", stale: "過期（上游變了）", blocked: "被閘門擋下" };
  const map = document.getElementById("dg-map");
  const chk = document.getElementById("dg-chk");
  const log = document.getElementById("dg-log");
  const gateEl = document.getElementById("dg-gate");
  let state = NODES.map(() => "idle");
  let check = null;

  NODES.forEach((n, i) => {
    if (i > 0) { const a = document.createElement("span"); a.className = "arrow"; a.textContent = "▸"; map.appendChild(a); }
    const b = document.createElement("button");
    b.type = "button"; b.className = "node"; b.dataset.i = i;
    b.addEventListener("click", () => run(i));
    map.appendChild(b);
  });

  function paint() {
    const gate = gateEl.checked;
    map.querySelectorAll(".node").forEach((el) => {
      const i = +el.dataset.i, n = NODES[i], st = state[i];
      el.className = "node " + (st === "idle" ? "" : st);
      const meta = st === "fresh" ? (gate ? n.gate : n.ok) : "";
      el.innerHTML = `<b>${n.k}</b><span class="st">${LABEL[st]}</span><div class="mt">${meta || n.role}</div>`;
    });
    if (!check) {
      chk.innerHTML = "檢查還沒跑過——實體化 <b>clean_orders</b> 或它的下游，兩個 asset check 就會跟著執行。";
    } else {
      const pass = check.rows >= 400;
      chk.innerHTML =
        `no_negative_amount　bad_rows = 0　<span class="good">✓ 通過</span>（WARN，不擋路）<br>` +
        `enough_rows　　　　rows = ${check.rows}（min 400）　` +
        (pass ? `<span class="good">✓ 通過</span>` : `<span class="bad">✗ 失敗</span>`) +
        `（ERROR，blocking）`;
    }
  }

  function run(i) {
    const gate = gateEl.checked;
    const ran = [], blocked = [];
    let failed = false;
    for (let j = 0; j <= i; j++) {
      if (failed) { state[j] = "blocked"; blocked.push(NODES[j].k); continue; }
      state[j] = "fresh"; ran.push(NODES[j].k);
      if (NODES[j].k === "clean_orders") {
        check = { rows: gate ? 106 : 478 };
        if (gate) failed = true;
      }
    }
    const staled = [];
    for (let j = i + 1; j < NODES.length; j++) {
      if (state[j] === "fresh") { state[j] = "stale"; staled.push(NODES[j].k); }
    }
    let out = `materialize([${NODES.slice(0, i + 1).map((n) => n.k).join(", ")}])\n`;
    out += `→ success = ${failed ? "False" : "True"}　實體化：[${ran.join(", ")}]`;
    if (failed) {
      out += `\n<span class="err">DagsterAssetCheckFailedError: 1 blocking asset check failed with ERROR severity:\nclean_orders: enough_rows</span>`;
      if (blocked.length) out += `\n${blocked.join("、")} 沒有執行——上游的品質閘門沒過。`;
    }
    if (staled.length) out += `\n${staled.join("、")} 變成「過期」：它們的上游剛剛重算了。`;
    log.innerHTML = out;
    paint();
  }

  gateEl.addEventListener("change", () => {
    for (let j = 1; j < NODES.length; j++) if (state[j] !== "idle") state[j] = "stale";
    check = null;
    log.innerHTML = gateEl.checked
      ? "min_amount 從 0 改成 800——設定變了，清資料以後的每一份資料都不算數了。\n再點 feature_report 跑一次整條線看看。"
      : "min_amount 改回 0。再跑一次，閘門就會放行。";
    paint();
  });

  document.getElementById("dg-reset").addEventListener("click", () => {
    state = NODES.map(() => "idle"); check = null;
    log.innerHTML = "點任何一個資產，Dagster 會把它需要的上游一起算出來。";
    paint();
  });

  log.innerHTML = "點任何一個資產，Dagster 會把它需要的上游一起算出來。";
  paint();
})();
