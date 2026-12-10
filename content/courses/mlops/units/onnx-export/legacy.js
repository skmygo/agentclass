/* 由 tools/migrate-legacy 從舊課 onnx-export 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：延遲計時器 ═══
   毫秒數全部來自實測（onnxruntime 1.29.0 / onnx 1.22.0 / scikit-learn，單機 CPU，
   RandomForest n_estimators=100 max_depth=8、LogisticRegression max_iter=1000，
   量測腳本與 notebook 第 4／6 節同一套 bench()）。 */
(function () {
  const D = {
    rf: { 1: [6.364, 0.0106], 10: [6.463, 0.0527], 100: [8.667, 0.2532], 500: [9.464, 0.8626] },
    lr: { 1: [0.130, 0.0072], 10: [0.118, 0.0063], 100: [0.105, 0.0072], 500: [0.108, 0.0117] },
  };
  const NAME = { rf: "RandomForest（100 棵樹）", lr: "LogisticRegression" };
  const demo = document.getElementById("ox-demo");
  if (!demo) return;
  const skEm = document.getElementById("ox-sk");
  const oxEm = document.getElementById("ox-ox");
  const verdict = document.getElementById("ox-verdict");
  const skBar = demo.querySelector(".bar.sk i");
  const oxBar = demo.querySelector(".bar.ox i");
  let k = "1", m = "rf";

  const LO = Math.log10(0.004), HI = Math.log10(14), MAXW = 56;
  const width = (ms) => Math.max(2, ((Math.log10(ms) - LO) / (HI - LO)) * MAXW).toFixed(1) + "%";
  const fmt = (ms) => (ms >= 1 ? ms.toFixed(2) : ms >= 0.1 ? ms.toFixed(3) : ms.toFixed(4)) + " ms";

  function render() {
    const [sk, ox] = D[m][k];
    skBar.style.width = width(sk);
    oxBar.style.width = width(ox);
    skEm.textContent = fmt(sk);
    oxEm.textContent = fmt(ox);
    const x = sk / ox;
    const perRow = (ox / Number(k)) * 1000;
    verdict.innerHTML =
      "一次送 " + k + " 列的 " + NAME[m] + "：onnxruntime 快 <b>" + x.toFixed(x >= 100 ? 0 : 1) +
      "×</b>（每列約 " + perRow.toFixed(perRow >= 10 ? 0 : perRow >= 1 ? 1 : 2) + " µs）。" +
      (Number(k) === 1
        ? "單筆是線上 API 的日常——這裡收益最大。"
        : Number(k) >= 100
        ? "批次越大，固定成本越被均攤，倍數就一路縮小。"
        : "列數一往上加，倍數立刻掉下來。");
  }
  demo.querySelectorAll("[data-k]").forEach((b) =>
    b.addEventListener("click", () => {
      k = b.dataset.k;
      demo.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("on", x === b));
      render();
    })
  );
  demo.querySelectorAll("[data-m]").forEach((b) =>
    b.addEventListener("click", () => {
      m = b.dataset.m;
      demo.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === b));
      render();
    })
  );
  render();
})();
