/* 由 tools/migrate-legacy 從舊課 mlops-why 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：重訓時間軸 ═══
   TRI[m][i] = 第 m 個月訓練的模型，在第 (m+1+i) 個月的準確率。
   全部來自實驗場同一份模擬的實測值（24 個月、每月 300 筆、6 維、概念漂移 0.12）。 */
(function () {
  var TRI = [[0.94,0.91,0.923,0.793,0.833,0.787,0.817,0.7,0.687,0.703,0.713,0.677,0.653,0.66,0.583,0.503,0.483,0.53,0.46,0.477,0.473,0.42,0.453],[0.923,0.923,0.827,0.863,0.807,0.823,0.733,0.717,0.723,0.743,0.697,0.677,0.677,0.607,0.517,0.5,0.557,0.48,0.487,0.49,0.46,0.46],[0.943,0.85,0.89,0.83,0.857,0.763,0.753,0.783,0.757,0.723,0.703,0.7,0.633,0.56,0.523,0.583,0.517,0.5,0.513,0.467,0.453],[0.857,0.89,0.847,0.877,0.793,0.777,0.77,0.783,0.743,0.737,0.723,0.63,0.56,0.527,0.577,0.537,0.51,0.51,0.477,0.45],[0.93,0.907,0.927,0.87,0.847,0.86,0.83,0.79,0.803,0.76,0.713,0.663,0.61,0.683,0.59,0.593,0.577,0.537,0.513],[0.9,0.927,0.853,0.843,0.833,0.84,0.777,0.793,0.753,0.7,0.65,0.593,0.67,0.587,0.56,0.557,0.533,0.503],[0.933,0.89,0.88,0.873,0.863,0.823,0.813,0.777,0.733,0.687,0.633,0.7,0.617,0.59,0.597,0.54,0.527],[0.9,0.897,0.877,0.873,0.837,0.813,0.79,0.747,0.697,0.65,0.71,0.633,0.597,0.6,0.553,0.54],[0.923,0.903,0.91,0.887,0.84,0.833,0.79,0.753,0.703,0.73,0.683,0.657,0.637,0.577,0.58],[0.937,0.907,0.897,0.863,0.863,0.81,0.773,0.737,0.753,0.713,0.693,0.663,0.6,0.61],[0.897,0.917,0.873,0.867,0.823,0.787,0.763,0.773,0.727,0.713,0.673,0.633,0.627],[0.933,0.887,0.863,0.823,0.79,0.76,0.783,0.727,0.71,0.683,0.633,0.657],[0.903,0.897,0.867,0.833,0.803,0.817,0.79,0.747,0.717,0.673,0.693],[0.92,0.873,0.853,0.83,0.843,0.793,0.777,0.717,0.697,0.73],[0.89,0.887,0.843,0.87,0.823,0.773,0.723,0.733,0.75],[0.92,0.883,0.893,0.88,0.817,0.773,0.787,0.773],[0.917,0.917,0.9,0.837,0.83,0.8,0.827],[0.93,0.93,0.863,0.873,0.833,0.857],[0.923,0.873,0.88,0.847,0.85],[0.887,0.903,0.893,0.893],[0.91,0.92,0.9],[0.92,0.92],[0.937]];
  var LAST = 23, BASE_MEAN = 0.660, THR = 0.85;
  var X0 = 40, X1 = 428, Y0 = 16, Y1 = 168, LO = 0.35, HI = 1.0;

  var svg = document.getElementById("mw-svg");
  if (!svg) return;
  var gGrid = document.getElementById("mw-grid");
  var pBase = document.getElementById("mw-base");
  var pLine = document.getElementById("mw-line");
  var gMark = document.getElementById("mw-marks");
  var elMonth = document.getElementById("mw-month");
  var elMonthVal = document.getElementById("mw-month-val");
  var elVerdict = document.getElementById("mw-verdict");
  var retrains = [];

  function px(t) { return X0 + (t - 1) / (LAST - 1) * (X1 - X0); }
  function py(a) { return Y0 + (HI - a) / (HI - LO) * (Y1 - Y0); }

  function curve(rs) {
    var out = [];
    for (var t = 1; t <= LAST; t++) {
      var m = 0;
      for (var i = 0; i < rs.length; i++) { if (rs[i] < t) m = rs[i]; }
      out.push(TRI[m][t - m - 1]);
    }
    return out;
  }

  function path(vals) {
    var d = "";
    for (var i = 0; i < vals.length; i++) {
      d += (i ? "L" : "M") + px(i + 1).toFixed(1) + " " + py(vals[i]).toFixed(1) + " ";
    }
    return d;
  }

  function mean(vals) {
    var s = 0;
    for (var i = 0; i < vals.length; i++) { s += vals[i]; }
    return s / vals.length;
  }

  function grid() {
    var h = "";
    [0.4, 0.6, 0.8, 1.0].forEach(function (a) {
      h += '<line x1="' + X0 + '" y1="' + py(a).toFixed(1) + '" x2="' + X1 +
           '" y2="' + py(a).toFixed(1) + '" stroke="var(--grid)" stroke-width="1"></line>';
      h += '<text x="' + (X0 - 7) + '" y="' + (py(a) + 4).toFixed(1) +
           '" font-size="11.5" fill="var(--ink-soft)" text-anchor="end">' + a.toFixed(1) + "</text>";
    });
    h += '<line x1="' + X0 + '" y1="' + py(THR).toFixed(1) + '" x2="' + X1 + '" y2="' +
         py(THR).toFixed(1) + '" stroke="var(--ink-soft)" stroke-width="1.2" stroke-dasharray="5 5"></line>';
    // 標籤放在右端、虛線上方（折線在右半段通常已掉到底線以下），加描邊讓它在任何背景都讀得到
    h += '<text x="' + (X1 - 4) + '" y="' + (py(THR) - 6).toFixed(1) +
         '" font-size="11.5" fill="var(--ink-soft)" text-anchor="end" paint-order="stroke" stroke="var(--panel)"' +
         ' stroke-width="4" stroke-linejoin="round">可接受底線 0.85</text>';
    [1, 6, 12, 18, 23].forEach(function (t) {
      h += '<text x="' + px(t).toFixed(1) + '" y="' + (Y1 + 17) +
           '" font-size="11.5" fill="var(--ink-soft)" text-anchor="middle">' + t + "</text>";
    });
    h += '<text x="' + ((X0 + X1) / 2) + '" y="' + (Y1 + 36) +
         '" font-size="11.5" fill="var(--ink-soft)" text-anchor="middle">上線後第幾個月</text>';
    gGrid.innerHTML = h;
  }

  function marks() {
    var h = "";
    retrains.forEach(function (m) {
      var x = px(m).toFixed(1);
      h += '<line x1="' + x + '" y1="' + Y0 + '" x2="' + x + '" y2="' + Y1 +
           '" stroke="var(--c3)" stroke-width="1" stroke-dasharray="3 4" opacity="0.7"></line>';
      h += '<polygon points="' + x + "," + (Y0 + 9) + " " + (px(m) - 5).toFixed(1) + "," + Y0 +
           " " + (px(m) + 5).toFixed(1) + "," + Y0 + '" fill="var(--c3)"></polygon>';
    });
    gMark.innerHTML = h;
  }

  function render() {
    var vals = curve(retrains);
    var m = mean(vals);
    pLine.setAttribute("d", path(vals));
    marks();
    var msg;
    if (!retrains.length) {
      msg = '沒有重訓：24 個月平均 <b class="bad">' + m.toFixed(3) +
            "</b>，最後一個月只剩 0.45。按一次「重訓一次」看看。";
    } else {
      msg = "重訓 <b>" + retrains.length + '</b> 次：平均 <b class="good">' + m.toFixed(3) +
            "</b>（放著不管是 " + BASE_MEAN.toFixed(3) + "）";
      if (m < 0.85) {
        msg += "——還沒穩住，再多按幾次、或換個月份試試。";
      } else {
        msg += "——穩住了。代價是這 " + retrains.length + " 次重訓，每一次都是成本。";
      }
    }
    elVerdict.innerHTML = msg;
  }

  elMonth.addEventListener("input", function () {
    elMonthVal.textContent = elMonth.value;
  });
  document.getElementById("hero-retrain").addEventListener("click", function () {
    var m = +elMonth.value;
    if (retrains.indexOf(m) < 0) { retrains.push(m); retrains.sort(function (a, b) { return a - b; }); }
    render();
  });
  document.getElementById("mw-reset").addEventListener("click", function () {
    retrains = [];
    render();
  });

  grid();
  pBase.setAttribute("d", path(curve([])));
  render();
})();
