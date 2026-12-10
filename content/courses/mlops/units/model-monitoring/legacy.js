/* 由 tools/migrate-legacy 從舊課 model-monitoring 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：漂移儀表板（全部數字來自 notebook 實測的查表）═══ */
(function () {
  const FEATS = ["f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","f10","f11"];
  const BASE = {"f0": 0.025, "f1": 0.017, "f2": 0.025, "f3": 0.023, "f4": 0.082, "f5": 0.031, "f6": 0.017, "f7": 0.059, "f8": 0.022, "f9": 0.022, "f10": 0.023, "f11": 0.037};
  const PSI_F0 = {"0.0": 0.025, "0.25": 0.011, "0.5": 0.029, "0.75": 0.097, "1.0": 0.186, "1.25": 0.327, "1.5": 0.487, "1.75": 0.656, "2.0": 1.037};
  const PSI_F3 = {"1.0": 0.023, "1.25": 0.097, "1.5": 0.246, "1.75": 0.407, "2.0": 0.558, "2.25": 0.713, "2.5": 0.932, "2.75": 1.099, "3.0": 1.207};
  /* key "平移|放大" → [預測漂移 PSI, 判正率, accuracy]（notebook 實測，81 組全部真算過）*/
  const GRID = {"0.0|1.0":[0.0,0.52,0.916],"0.0|1.25":[0.024,0.506,0.918],"0.0|1.5":[0.038,0.464,0.884],"0.0|1.75":[0.064,0.436,0.864],"0.0|2.0":[0.099,0.43,0.854],"0.0|2.25":[0.141,0.408,0.832],"0.0|2.5":[0.173,0.388,0.812],"0.0|2.75":[0.197,0.37,0.798],"0.0|3.0":[0.223,0.368,0.796],"0.25|1.0":[0.004,0.524,0.92],"0.25|1.25":[0.023,0.51,0.918],"0.25|1.5":[0.036,0.464,0.884],"0.25|1.75":[0.06,0.442,0.866],"0.25|2.0":[0.081,0.432,0.852],"0.25|2.25":[0.118,0.408,0.828],"0.25|2.5":[0.17,0.392,0.812],"0.25|2.75":[0.191,0.372,0.796],"0.25|3.0":[0.208,0.37,0.794],"0.5|1.0":[0.002,0.526,0.922],"0.5|1.25":[0.017,0.518,0.926],"0.5|1.5":[0.035,0.472,0.884],"0.5|1.75":[0.065,0.444,0.864],"0.5|2.0":[0.091,0.432,0.852],"0.5|2.25":[0.118,0.41,0.83],"0.5|2.5":[0.178,0.388,0.808],"0.5|2.75":[0.191,0.368,0.792],"0.5|3.0":[0.223,0.366,0.79],"0.75|1.0":[0.004,0.524,0.92],"0.75|1.25":[0.023,0.514,0.922],"0.75|1.5":[0.043,0.466,0.882],"0.75|1.75":[0.076,0.446,0.862],"0.75|2.0":[0.098,0.434,0.85],"0.75|2.25":[0.131,0.412,0.828],"0.75|2.5":[0.184,0.39,0.806],"0.75|2.75":[0.198,0.372,0.792],"0.75|3.0":[0.236,0.37,0.79],"1.0|1.0":[0.014,0.534,0.922],"1.0|1.25":[0.039,0.526,0.918],"1.0|1.5":[0.07,0.472,0.888],"1.0|1.75":[0.092,0.454,0.87],"1.0|2.0":[0.116,0.442,0.858],"1.0|2.25":[0.16,0.42,0.836],"1.0|2.5":[0.206,0.396,0.812],"1.0|2.75":[0.235,0.376,0.796],"1.0|3.0":[0.269,0.372,0.796],"1.25|1.0":[0.021,0.536,0.924],"1.25|1.25":[0.059,0.518,0.91],"1.25|1.5":[0.093,0.482,0.894],"1.25|1.75":[0.108,0.458,0.874],"1.25|2.0":[0.138,0.444,0.86],"1.25|2.25":[0.19,0.42,0.84],"1.25|2.5":[0.268,0.396,0.816],"1.25|2.75":[0.304,0.384,0.804],"1.25|3.0":[0.335,0.382,0.802],"1.5|1.0":[0.036,0.536,0.924],"1.5|1.25":[0.078,0.52,0.912],"1.5|1.5":[0.113,0.484,0.892],"1.5|1.75":[0.123,0.458,0.87],"1.5|2.0":[0.166,0.444,0.864],"1.5|2.25":[0.21,0.422,0.842],"1.5|2.5":[0.278,0.396,0.816],"1.5|2.75":[0.319,0.384,0.804],"1.5|3.0":[0.351,0.382,0.802],"1.75|1.0":[0.06,0.538,0.922],"1.75|1.25":[0.112,0.52,0.916],"1.75|1.5":[0.145,0.484,0.892],"1.75|1.75":[0.156,0.46,0.872],"1.75|2.0":[0.2,0.448,0.864],"1.75|2.25":[0.236,0.426,0.846],"1.75|2.5":[0.343,0.406,0.826],"1.75|2.75":[0.375,0.384,0.804],"1.75|3.0":[0.409,0.38,0.804],"2.0|1.0":[0.128,0.544,0.916],"2.0|1.25":[0.182,0.524,0.908],"2.0|1.5":[0.215,0.488,0.888],"2.0|1.75":[0.25,0.464,0.872],"2.0|2.0":[0.285,0.454,0.862],"2.0|2.25":[0.354,0.434,0.846],"2.0|2.5":[0.464,0.406,0.818],"2.0|2.75":[0.483,0.388,0.8],"2.0|3.0":[0.546,0.386,0.798]};
  const WATCH = 0.10, ALARM = 0.25, MAXBAR = 1.25;
  const REF_POS = 0.520, REF_ACC = 0.916;

  const shift = document.getElementById("dm-shift");
  const scale = document.getElementById("dm-scale");
  const shiftV = document.getElementById("dm-shift-v");
  const scaleV = document.getElementById("dm-scale-v");
  const bars = document.getElementById("dm-bars");
  const names = document.getElementById("dm-names");
  const out = document.getElementById("dm-out");
  const verdict = document.getElementById("dm-verdict");

  names.innerHTML = FEATS.map((f) => `<div>${f}</div>`).join("");

  /* 查表的 key 跟 Python 的 str(float) 一致：整數要有 .0（0 → "0.0"），其餘照原樣 */
  const kf = (v) => (v % 1 === 0 ? v.toFixed(1) : String(v));
  function key(s, k) { return `${kf(s)}|${kf(k)}`; }

  function render() {
    const s = +shift.value, k = +scale.value;
    shiftV.textContent = s.toFixed(2);
    scaleV.textContent = k.toFixed(2);
    const psi = Object.assign({}, BASE);
    psi.f0 = PSI_F0[kf(s)];
    psi.f3 = PSI_F3[kf(k)];
    const g = GRID[key(s, k)] || [0, REF_POS, REF_ACC];
    const over = FEATS.filter((f) => psi[f] >= WATCH);
    const maxPsi = Math.max.apply(null, FEATS.map((f) => psi[f]));

    bars.innerHTML =
      FEATS.map((f) => {
        const v = psi[f];
        const h = Math.max(2, Math.min(1, v / MAXBAR) * 112);
        const cls = v >= ALARM ? "bar alarm" : v >= WATCH ? "bar over" : "bar";
        return `<div class="${cls}" style="height:${h}px" title="${f} PSI ${v.toFixed(3)}"></div>`;
      }).join("") +
      `<div class="thr" style="bottom:${(WATCH / MAXBAR) * 112}px"><span>watch 0.10</span></div>` +
      `<div class="thr a" style="bottom:${(ALARM / MAXBAR) * 112}px"><span>alarm 0.25</span></div>`;

    out.innerHTML = [
      ["最大 PSI", maxPsi.toFixed(3), "沒漂移時 0.082"],
      ["被判漂移的欄", `${over.length} / 12`, over.length ? over.join(" ") : "—"],
      ["預測漂移 PSI", g[0].toFixed(3), "沒漂移時 0"],
      ["判正率", g[1].toFixed(3), `參考 ${REF_POS.toFixed(3)}`],
      ["accuracy（要等標籤）", g[2].toFixed(3), `參考 ${REF_ACC.toFixed(3)}`],
    ].map(([kk, v, sub]) => `<div class="cell"><div class="k">${kk}</div><div class="v">${v}</div><div class="s">${sub}</div></div>`).join("");

    let cls = "verdict", txt;
    if (maxPsi >= ALARM) { cls += " retrain"; txt = `🔴 retrain — 最大 PSI ${maxPsi.toFixed(3)} 超過警報線，連續 3 個視窗都這樣就開重訓工單`; }
    else if (maxPsi >= WATCH) { cls += " watch"; txt = `🟡 watch — 有東西在動，記錄下來盯著，先不動模型`; }
    else { txt = `🟢 ok — 分佈穩定，什麼都不用做`; }
    verdict.className = cls;
    verdict.textContent = txt;
  }

  shift.addEventListener("input", render);
  scale.addEventListener("input", render);
  document.getElementById("dm-reset").addEventListener("click", () => { shift.value = 0; scale.value = 1; render(); });
  document.getElementById("dm-bad").addEventListener("click", () => { shift.value = 1.5; scale.value = 2; render(); });
  render();
})();
