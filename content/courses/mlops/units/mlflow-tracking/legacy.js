/* 由 tools/migrate-legacy 從舊課 mlflow-tracking 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：search_runs 模擬器（資料＝notebook 實測的 9 個 run；查詢語法比照 MLflow）═══ */
(function () {
  const RUNS = [
    {runName:"logreg-baseline",       model:"logreg", max_depth:"",   auc:0.9508, accuracy:0.882, stage:"baseline"},
    {runName:"logreg-with-artifacts", model:"logreg", max_depth:"",   auc:0.9508, accuracy:"",    stage:"baseline"},
    {runName:"gbdt-curve",            model:"gbdt",   max_depth:"3",  auc:0.9641, accuracy:"",    stage:"curve"},
    {runName:"rf-autolog",            model:"",       max_depth:"6",  auc:0.9656, accuracy:0.906, stage:"autolog"},
    {runName:"rf-depth-sweep",        model:"",       max_depth:"",   auc:"",     accuracy:"",    stage:"sweep"},
    {runName:"depth=2",               model:"rf",     max_depth:"2",  auc:0.9252, accuracy:0.85,  stage:"sweep"},
    {runName:"depth=4",               model:"rf",     max_depth:"4",  auc:0.9564, accuracy:0.90,  stage:"sweep"},
    {runName:"depth=8",               model:"rf",     max_depth:"8",  auc:0.9674, accuracy:0.91,  stage:"sweep"},
    {runName:"depth=16",              model:"rf",     max_depth:"16", auc:0.9685, accuracy:0.92,  stage:"sweep"},
  ];
  const q = document.getElementById("sr-q"), o = document.getElementById("sr-o");
  const tbl = document.getElementById("sr-tbl"), msg = document.getElementById("sr-msg");
  const ATTR = { run_name: "runName", status: () => "FINISHED" };
  function field(r, key) {
    const [ns, name] = key.split(".");
    if (ns === "metrics") return r[name] === "" || r[name] === undefined ? null : Number(r[name]);
    if (ns === "params" || ns === "tags") { const v = r[name]; return v === undefined || v === "" ? null : String(v); }
    if (ns === "attributes" && name === "run_name") return r.runName;
    throw new Error(`Invalid attribute key '${key}' specified. Valid keys are 'metrics.*', 'params.*', 'tags.*', 'attributes.run_name'`);
  }
  function parse(s) {
    const clauses = s.trim() ? s.split(/\s+and\s+/i) : [];
    return clauses.map(c => {
      const m = c.trim().match(/^([a-z]+\.[A-Za-z_.]+)\s*(>=|<=|!=|==|=|>|<|LIKE|ILIKE)\s*(.+)$/i);
      if (!m) throw new Error(`Invalid clause(s) in filter string: '${c.trim()}'`);
      let [, key, op, val] = m; op = op.toUpperCase();
      if (op === "==") throw new Error(`Invalid comparator '==' not one of '{'ILIKE', 'LIKE', '!=', 'IS NOT NULL', 'IS NULL', '='}'`);
      const ns = key.split(".")[0];
      const quoted = /^(['"]).*\1$/.test(val.trim());
      if (ns === "metrics") { if (isNaN(Number(val))) throw new Error(`Expected numeric value type for metric. Found ${val}`); return {key, op, val: Number(val)}; }
      if (!quoted) throw new Error(`Parameter value is either not quoted or unidentified quote types used for string value ${val}. Use either single or double quotes.`);
      return {key, op, val: val.trim().slice(1, -1)};
    });
  }
  function test(r, {key, op, val}) {
    const v = field(r, key); if (v === null) return false;
    switch (op) {
      case ">": return v > val; case ">=": return v >= val; case "<": return v < val; case "<=": return v <= val;
      case "=": return v === val; case "!=": return v !== val;
      case "LIKE": return new RegExp("^" + String(val).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$").test(String(v));
      case "ILIKE": return new RegExp("^" + String(val).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i").test(String(v));
    }
    return false;
  }
  function render() {
    let rows;
    try {
      const cl = parse(q.value);
      rows = RUNS.filter(r => cl.every(c => test(r, c)));
      msg.className = "msg";
    } catch (e) { msg.className = "msg err"; msg.textContent = "MlflowException: " + e.message; tbl.innerHTML = ""; return; }
    const [okey, dir] = o.value.split(" ");
    rows.sort((a, b) => { const x = field(a, okey), y = field(b, okey); if (x === null) return 1; if (y === null) return -1;
      const c = typeof x === "number" ? x - y : (Number(x) - Number(y)); return dir === "DESC" ? -c : c; });
    const cols = [["runName","run_name","a"],["model","params.model","p"],["max_depth","params.max_depth","p"],["auc","metrics.auc","m"],["accuracy","metrics.accuracy","m"],["stage","tags.stage","t"]];
    tbl.innerHTML = "<tr>" + cols.map(c => `<th class="${c[2]}">${c[1]}</th>`).join("") + "</tr>" +
      rows.map((r, i) => `<tr class="${i === 0 && okey.startsWith("metrics") ? "top" : ""}">` + cols.map(c => `<td>${r[c[0]] === "" ? "<span style='color:var(--ink-soft)'>NaN</span>" : r[c[0]]}</td>`).join("") + "</tr>").join("");
    msg.textContent = `search_runs(filter_string="${q.value}", order_by=["${o.value}"]) → ${rows.length} 個 run（共 ${RUNS.length} 個）`;
  }
  q.addEventListener("input", render); o.addEventListener("change", render);
  document.getElementById("sr-chips").addEventListener("click", e => { const b = e.target.closest("button[data-q]"); if (!b) return; q.value = b.dataset.q; render(); });
  render();
})();
