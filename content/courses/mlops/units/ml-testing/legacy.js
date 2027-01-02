/* 由 tools/migrate-legacy 從舊課 ml-testing 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：測試面板 ═══
   10 條測試、三個模型的判定與 E 行原文，全部來自 notebook 的實測輸出
   （pytest 9.1.1 / scikit-learn 1.9；同一份 conftest.py ＋ 三個測試檔，
    只換環境變數 MODEL_UNDER_TEST）。 */
(function () {
  const TESTS = [
    { g: 1, n: "test_output_shape_and_range", t: "機率在 0 到 1 之間、兩個加起來是 1" },
    { g: 1, n: "test_missing_column_raises", t: "少送一欄要直接報錯" },
    { g: 1, n: "test_deterministic", t: "同樣輸入跑兩次，答案一樣" },
    { g: 2, n: "test_min_auc", t: "AUC 門檻：至少 0.95" },
    { g: 2, n: "test_no_regression_vs_baseline", t: "不比上一版退步" },
    { g: 2, n: "test_slice_not_much_worse", t: "切片：沒有哪一群特別差" },
    { g: 3, n: "test_invariance_to_noise", t: "不變性：加一點雜訊，預測不變" },
    { g: 3, n: "test_directional[f2-1]", t: "方向性：f2 調高，流失機率上升" },
    { g: 3, n: "test_directional[f3--1]", t: "方向性：f3 調高，流失機率下降" },
    { g: 3, n: "test_golden_samples", t: "黃金樣本：典型客戶要有把握" },
  ];
  const GROUPS = { 1: "合約測試", 2: "表現測試", 3: "行為測試" };
  const FAIL = {
    shallow: {
      test_min_auc:
        "E   AssertionError: AUC 0.8903 低於上線門檻 0.95\nE   assert 0.8902718926553672 >= 0.95",
      test_no_regression_vs_baseline:
        "E   AssertionError: accuracy 0.8260 比上一版（logreg-v1 0.8820）退步超過 2 個百分點，下限 0.8620\nE   assert 0.826 >= 0.862",
      test_slice_not_much_worse:
        "E   AssertionError: 切片 f3>1（208 位客戶）accuracy 0.7452，比整體 0.8260 低了 0.0808\nE   assert 0.7451923076923077 >= (0.826 - 0.05)",
      "test_directional[f2-1]":
        "E   AssertionError: f2 從 P05 拉到 P95，流失機率只動了 0.122\nE   assert 0.12226129208109127 >= 0.2",
      "test_directional[f3--1]":
        "E   AssertionError: f3 從 P05 拉到 P95，流失機率只動了 0.038\nE   assert 0.0382490237719304 >= 0.2",
      test_golden_samples:
        "E   AssertionError: 14 位典型流失客戶裡，最低機率只有 0.4569\nE   assert 0.4569199542391465 >= 0.7",
    },
    shuffled: {
      test_min_auc:
        "E   AssertionError: AUC 0.4637 低於上線門檻 0.95\nE   assert 0.46374229583975346 >= 0.95",
      test_no_regression_vs_baseline:
        "E   AssertionError: accuracy 0.4540 比上一版（logreg-v1 0.8820）退步超過 2 個百分點，下限 0.8620\nE   assert 0.454 >= 0.862",
      test_invariance_to_noise:
        "E   AssertionError: 加了 sigma=0.01 的雜訊後只有 0.9740 的預測沒變\nE   assert 0.974 >= 0.98",
      "test_directional[f2-1]":
        "E   AssertionError: f2 往預期方向動時，機率中途反轉：[0.484 0.49  0.478 0.49  0.501]\nE   assert False",
      "test_directional[f3--1]":
        "E   AssertionError: f3 往預期方向動時，機率中途反轉：[0.533 0.48  0.485 0.493 0.487]\nE   assert False",
      test_golden_samples:
        "E   AssertionError: 14 位典型流失客戶裡，最低機率只有 0.4005\nE   assert 0.40045890725260797 >= 0.7",
    },
    champion: {},
  };

  const panel = document.getElementById("mt-panel");
  if (!panel) return;
  const list = document.getElementById("mt-list");
  const codeEl = document.getElementById("mt-code");
  const verdictEl = document.getElementById("mt-verdict");
  let timer = null;

  function build(model) {
    if (timer) { clearInterval(timer); timer = null; }
    list.textContent = "";
    let lastGroup = null;
    const rows = [];
    TESTS.forEach((t) => {
      if (t.g !== lastGroup) {
        lastGroup = t.g;
        const h = document.createElement("div");
        h.className = "grp g" + t.g;
        h.textContent = GROUPS[t.g];
        list.appendChild(h);
      }
      const failed = Object.prototype.hasOwnProperty.call(FAIL[model], t.n);
      const row = document.createElement("div");
      row.className = "row " + (failed ? "fail" : "pass");
      const dot = document.createElement("span");
      dot.className = "dot";
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = t.t;
      row.appendChild(dot);
      row.appendChild(nm);
      if (failed) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "more";
        btn.textContent = "看訊息";
        row.appendChild(btn);
        const why = document.createElement("div");
        why.className = "why";
        const pre = document.createElement("pre");
        pre.textContent = FAIL[model][t.n];
        why.appendChild(pre);
        btn.addEventListener("click", () => {
          const open = why.classList.toggle("open");
          btn.textContent = open ? "收起" : "看訊息";
        });
        list.appendChild(row);
        list.appendChild(why);
      } else {
        list.appendChild(row);
      }
      rows.push({ row, dot, failed });
    });

    const nFail = rows.filter((r) => r.failed).length;
    codeEl.className = "code " + (nFail ? "bad" : "ok");
    codeEl.textContent = nFail ? "測試沒全過" : "全部跑完且全過";
    verdictEl.className = "verdict " + (nFail ? "bad" : "ok");
    verdictEl.textContent = "…";

    let i = 0;
    const step = () => {
      if (i >= rows.length) {
        clearInterval(timer);
        timer = null;
        verdictEl.textContent = nFail
          ? nFail + " 條沒過 · 管線停住，不會註冊"
          : "10 條全過 · 可以註冊並晉升 champion";
        return;
      }
      rows[i].dot.textContent = rows[i].failed ? "✕" : "✓";
      rows[i].row.classList.add("lit");
      i += 1;
    };
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { while (i < rows.length) step(); step(); }
    else { timer = setInterval(step, 110); }
  }

  panel.querySelectorAll("[data-m]").forEach((b) =>
    b.addEventListener("click", () => {
      panel.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === b));
      build(b.dataset.m);
    })
  );
  build("shallow");
})();
