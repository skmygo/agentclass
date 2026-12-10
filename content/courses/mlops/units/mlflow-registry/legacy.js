/* 由 tools/migrate-legacy 從舊課 mlflow-registry 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：alias 切換器（機率＝notebook 實測 v1/v2 對 test 前 8 筆；指標＝evaluate 實測）═══ */
(function () {
  const CUST = [405, 1190, 1132, 731, 1754, 1178, 1533, 1303];
  const ACTUAL = [1, 0, 1, 0, 1, 1, 0, 0];
  const PROB = {
    1: [0.918, 0.006, 0.906, 0.039, 0.911, 0.853, 0.017, 0.067],
    2: [0.746, 0.071, 0.843, 0.174, 0.851, 0.734, 0.069, 0.148],
  };
  const NAME = { 1: "LogisticRegression", 2: "RandomForestClassifier" };
  let champion = 1;
  const v1 = document.getElementById("rg-v1"), v2 = document.getElementById("rg-v2");
  const svc = document.getElementById("rg-svc"), tbl = document.getElementById("rg-tbl");
  const thr = document.getElementById("rg-thr"), thrV = document.getElementById("rg-thr-v");
  function render() {
    const t = +thr.value; thrV.textContent = t.toFixed(2);
    v1.classList.toggle("live", champion === 1); v2.classList.toggle("live", champion === 2);
    const p = PROB[champion];
    let hits = 0, flagged = 0;
    const rows = CUST.map((c, i) => { const pred = p[i] >= t ? 1 : 0; const hit = pred === ACTUAL[i]; hits += hit; flagged += pred;
      return `<tr><td>${c}</td><td>${p[i].toFixed(3)}</td><td>${pred}</td><td>${ACTUAL[i]}</td><td class="${hit ? "hit" : "miss"}">${hit ? "✓" : "✗"}</td></tr>`; });
    svc.innerHTML = `model = mlflow.pyfunc.load_model("models:/churn-clf<span class="hl">@champion</span>")<br># → version <span class="hl">${champion}</span>（${NAME[champion]}）· 8 位客戶判流失 ${flagged} 位、答對 ${hits} 位`;
    tbl.innerHTML = "<tr><th>customer</th><th>prob</th><th>pred</th><th>actual</th><th></th></tr>" + rows.join("");
  }
  document.getElementById("rg-promote").addEventListener("click", () => { champion = 2; render(); });
  document.getElementById("rg-rollback").addEventListener("click", () => { champion = 1; render(); });
  thr.addEventListener("input", render);
  render();
})();
