/* 由 tools/migrate-legacy 從舊課 mlops-pipeline 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：管線重播機（四次執行全部是 notebook 的實測結果）═══ */
(function () {
  const STEPS = [
    { k: "churn_data",          g: "data",   label: "churn_data" },
    { k: "train_test",          g: "data",   label: "train_test" },
    { k: "trained_model",       g: "model",  label: "trained_model" },
    { k: "model_metrics",       g: "model",  label: "model_metrics" },
    { k: "quality_gate",        g: "gate",   label: "quality_gate（blocking）" },
    { k: "registered_champion", g: "deploy", label: "registered_champion" },
  ];
  const RUNS = {
    1: {
      cfg: '{"model": "rf", "max_depth": 8, "drift": 0.0}', auc: 0.9684, champ: 0.0, pass: true,
      mt: { churn_data: "2000 列 · drift 0", train_test: "train 1500 / test 500",
            trained_model: "mlflow run dagster-… · models:/m-…", model_metrics: "roc_auc 0.9684" },
      deployMt: "register → v1 · alias @champion → v1",
      reg: [{ v: 1, m: "rf depth 8", auc: "0.9684", live: true }],
    },
    2: {
      cfg: '{"model": "logreg", "max_depth": 8, "drift": 0.0}', auc: 0.9508, champ: 0.9684, pass: false,
      mt: { churn_data: "2000 列 · drift 0", train_test: "train 1500 / test 500",
            trained_model: "mlflow run dagster-… · models:/m-…", model_metrics: "roc_auc 0.9508" },
      reg: [{ v: 1, m: "rf depth 8", auc: "0.9684", live: true }],
    },
    3: {
      cfg: '{"model": "rf", "max_depth": 16, "drift": 0.0}', auc: 0.9698, champ: 0.9684, pass: true,
      mt: { churn_data: "2000 列 · drift 0", train_test: "train 1500 / test 500",
            trained_model: "mlflow run dagster-… · models:/m-…", model_metrics: "roc_auc 0.9698" },
      deployMt: "register → v2 · alias @champion → v2",
      reg: [{ v: 1, m: "rf depth 8", auc: "0.9684", live: false }, { v: 2, m: "rf depth 16", auc: "0.9698", live: true }],
    },
    4: {
      cfg: '{"model": "rf", "max_depth": 16, "drift": 1.5}', auc: 0.8641, champ: 0.9698, pass: false,
      mt: { churn_data: "2000 列 · drift 1.5（特徵被噪音推走）", train_test: "train 1500 / test 500",
            trained_model: "mlflow run dagster-… · models:/m-…", model_metrics: "roc_auc 0.8641" },
      reg: [{ v: 1, m: "rf depth 8", auc: "0.9684", live: false }, { v: 2, m: "rf depth 16", auc: "0.9698", live: true }],
    },
  };
  const MIN_AUC = 0.95;
  const map = document.getElementById("pl-map");
  const reg = document.getElementById("pl-reg");
  const verdict = document.getElementById("pl-verdict");
  const log = document.getElementById("pl-log");
  const buttons = Array.from(document.querySelectorAll("#pl-demo .ctl button"));
  let timers = [];

  map.innerHTML = STEPS.map(function (s) {
    return '<div class="step ' + s.g + (s.g === "gate" ? " gate" : "") + '" data-k="' + s.k + '">' +
      "<b>" + s.label + "</b><span class=\"mt\"></span></div>";
  }).join("");
  const nodes = {};
  STEPS.forEach(function (s) { nodes[s.k] = map.querySelector('[data-k="' + s.k + '"]'); });

  function drawRegistry(rows) {
    const vers = rows.length
      ? rows.map(function (r) {
          return '<div class="ver' + (r.live ? " live" : "") + '">version ' + r.v + " · " + r.m +
            "<br>eval_auc " + r.auc + (r.live ? ' <span class="al">@champion</span>' : "") + "</div>";
        }).join("")
      : '<div class="empty">（還沒有任何版本）</div>';
    reg.innerHTML = '<div class="rt">MODEL REGISTRY</div><div class="rn">churn-clf</div>' + vers +
      '<div class="svc">服務端永遠載<br>models:/churn-clf@champion</div>';
  }

  function reset() {
    timers.forEach(clearTimeout); timers = [];
    STEPS.forEach(function (s) {
      nodes[s.k].className = "step " + s.g + (s.g === "gate" ? " gate" : "");
      nodes[s.k].querySelector(".mt").textContent = "";
    });
    verdict.className = "verdict"; verdict.textContent = "";
    log.innerHTML = "";
  }

  function play(id) {
    const run = RUNS[id];
    reset();
    buttons.forEach(function (b) { b.classList.toggle("on", b.dataset.run === String(id)); });
    drawRegistry(id === 1 ? [] : RUNS[id - 1].reg);
    log.innerHTML = "materialize(PIPELINE + CHECKS, run_config=" + run.cfg + ")";

    const seq = [];
    ["churn_data", "train_test", "trained_model", "model_metrics"].forEach(function (k) {
      seq.push(function () {
        nodes[k].classList.add("on");
        nodes[k].querySelector(".mt").textContent = run.mt[k];
        log.innerHTML += "\n" + k + ' <span class="ok">✓</span> ' + run.mt[k];
      });
    });
    seq.push(function () {
      const n = nodes.quality_gate;
      n.classList.add("on", run.pass ? "pass" : "fail");
      const cmp = run.auc.toFixed(4) + (run.pass ? " ≥ " : " < ") +
        (run.auc < MIN_AUC ? "min_auc " + MIN_AUC.toFixed(2) : "champion " + run.champ.toFixed(4));
      n.querySelector(".mt").textContent = cmp;
      log.innerHTML += "\nquality_gate " + (run.pass
        ? '<span class="ok">✓ 通過</span>' : '<span class="no">✗ 擋下</span>') +
        " {auc: " + run.auc.toFixed(4) + ", champion_auc: " + run.champ.toFixed(4) + ", min_auc: " + MIN_AUC.toFixed(2) + "}";
    });
    seq.push(function () {
      const n = nodes.registered_champion;
      if (run.pass) {
        n.classList.add("on");
        n.querySelector(".mt").textContent = run.deployMt;
        log.innerHTML += "\nregistered_champion <span class=\"ok\">✓</span> " + run.deployMt +
          '\nsuccess <span class="ok">True</span>';
        drawRegistry(run.reg);
        verdict.className = "verdict ok";
        verdict.textContent = "執行成功 · champion 換成 v" + run.reg[run.reg.length - 1].v;
      } else {
        n.classList.add("on", "skip");
        n.querySelector(".mt").textContent = "被 blocking 檢查擋住，沒有執行";
        log.innerHTML += '\nregistered_champion <span class="no">— 下游被擋，沒有執行</span>' +
          '\nsuccess <span class="no">False</span>';
        drawRegistry(run.reg);
        verdict.className = "verdict no";
        verdict.textContent = "執行失敗 · 沒有任何東西上線，線上仍是 v" +
          run.reg.filter(function (r) { return r.live; }).map(function (r) { return r.v; })[0];
      }
    });
    seq.forEach(function (fn, i) { timers.push(setTimeout(fn, 260 * (i + 1))); });
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () { play(Number(b.dataset.run)); });
  });
  drawRegistry([]);
  STEPS.forEach(function (s) { nodes[s.k].classList.add("on"); });
  verdict.className = "verdict";
  verdict.textContent = "";
  log.textContent = "按上面任一次執行，看這條線走一遍。";
})();
