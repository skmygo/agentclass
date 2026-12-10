/* 由 tools/migrate-legacy 從舊課 optuna-hpo 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：兩種搜尋策略，同一張真實地形，同樣 25 次預算 ═══
   GRID    = notebook 1️⃣ 節實測的 8×5 cv_auc 格點（RandomForest 60 棵樹、3 折交叉驗證）
   TPE_SEQ = notebook 4️⃣ 節 TPESampler(seed=0) 在這張表上 25 個 trial 的落點順序
   格點那一側是 for max_depth: for min_samples_leaf: 的掃描順序（列優先）。 */
(function () {
  const DEPTHS = [2, 4, 6, 8, 10, 12, 14, 16];
  const LEAVES = [1, 3, 5, 7, 10];
  const GRID = [
    [0.9324, 0.9321, 0.9322, 0.9324, 0.9320],
    [0.9565, 0.9574, 0.9582, 0.9561, 0.9573],
    [0.9656, 0.9655, 0.9655, 0.9641, 0.9620],
    [0.9700, 0.9673, 0.9666, 0.9658, 0.9626],
    [0.9710, 0.9680, 0.9667, 0.9663, 0.9628],
    [0.9695, 0.9683, 0.9672, 0.9663, 0.9629],
    [0.9687, 0.9682, 0.9674, 0.9665, 0.9631],
    [0.9681, 0.9681, 0.9674, 0.9665, 0.9631],
  ];
  const TPE_SEQ = [[7,0],[7,0],[1,4],[3,3],[0,2],[7,1],[5,3],[7,4],[5,4],[5,3],
                   [2,1],[7,0],[4,1],[6,0],[6,1],[6,2],[6,0],[6,0],[6,0],[6,0],
                   [2,0],[6,0],[6,0],[6,0],[0,0]];
  const GRID_SEQ = [];
  for (let d = 0; d < DEPTHS.length; d++) for (let l = 0; l < LEAVES.length; l++) GRID_SEQ.push([d, l]);
  const TOTAL = TPE_SEQ.length;

  let lo = Infinity, hi = -Infinity;
  GRID.forEach((row) => row.forEach((v) => { if (v < lo) lo = v; if (v > hi) hi = v; }));
  let bestD = 0, bestL = 0;
  GRID.forEach((row, d) => row.forEach((v, l) => { if (v === hi) { bestD = d; bestL = l; } }));

  /* 淺米 → 深藍的色階（越深＝分數越高）；t 用平方根拉開高分區的差異 */
  function shade(v) {
    const t = Math.pow((v - lo) / (hi - lo), 2.0);
    const c0 = [247, 251, 238], c1 = [26, 66, 110];
    const c = c0.map((a, i) => Math.round(a + (c1[i] - a) * t));
    return { css: `rgb(${c[0]},${c[1]},${c[2]})`, dark: t < 0.42 };
  }

  function buildBoard(el) {
    el.innerHTML = "";
    const cells = [];
    for (let l = 0; l < LEAVES.length; l++) {
      for (let d = 0; d < DEPTHS.length; d++) {
        const cell = document.createElement("div");
        const sh = shade(GRID[d][l]);
        cell.className = "cell" + (sh.dark ? " dark" : "");
        cell.style.background = sh.css;
        cell.title = `max_depth=${DEPTHS[d]}, min_samples_leaf=${LEAVES[l]} → cv_auc ${GRID[d][l].toFixed(4)}`;
        el.appendChild(cell);
        cells[d * LEAVES.length + l] = cell;
      }
    }
    return cells;
  }

  const boards = {
    tpe: { cells: buildBoard(document.getElementById("hpo-board-tpe")), seq: TPE_SEQ,
           n: document.getElementById("hpo-n-tpe"), b: document.getElementById("hpo-b-tpe") },
    grid: { cells: buildBoard(document.getElementById("hpo-board-grid")), seq: GRID_SEQ,
            n: document.getElementById("hpo-n-grid"), b: document.getElementById("hpo-b-grid") },
  };
  const moreBtn = document.getElementById("hpo-more");
  const resetBtn = document.getElementById("hpo-reset");
  const verdict = document.getElementById("hpo-verdict");
  let shown = 0;

  function render() {
    Object.keys(boards).forEach((k) => {
      const bd = boards[k];
      let best = -Infinity;
      const first = {};
      bd.cells.forEach((c) => {
        c.className = c.className.replace(/ hit| top/g, "");
        c.textContent = "";
      });
      for (let i = 0; i < shown; i++) {
        const [d, l] = bd.seq[i];
        const v = GRID[d][l];
        if (v > best) best = v;
        const key = d * LEAVES.length + l;
        if (first[key] === undefined) first[key] = i + 1;
      }
      Object.keys(first).forEach((key) => {
        const c = bd.cells[key];
        c.className += " hit";
        c.textContent = first[key];
      });
      bd.cells[bestD * LEAVES.length + bestL].className += " top";
      bd.n.textContent = shown;
      bd.b.textContent = shown ? best.toFixed(4) : "—";
    });
    moreBtn.disabled = shown >= TOTAL;
    moreBtn.textContent = shown >= TOTAL ? "25 次用完了" : "再試 5 次";
    if (shown >= TOTAL) {
      verdict.classList.remove("hidden");
      verdict.innerHTML =
        "25 次用完：格點 <b>0.9710</b>、Optuna <b>0.9687</b>——<b>空間小到掃得完的時候，格點終究會贏</b>，" +
        "因為它會把每一格都看過。但一路上 Optuna 都遙遙領先（第 5 次就 0.9681，格點還在 0.9324）。" +
        "真實任務有幾萬、幾百萬格，你永遠掃不到終點——能拿到的只有「預算用完那一刻手上的最佳」。";
    } else {
      verdict.classList.add("hidden");
    }
  }

  moreBtn.addEventListener("click", () => { shown = Math.min(TOTAL, shown + 5); render(); });
  resetBtn.addEventListener("click", () => { shown = 0; render(); });
  render();
})();
