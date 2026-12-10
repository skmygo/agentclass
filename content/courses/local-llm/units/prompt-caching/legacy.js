/* 由 tools/migrate-legacy 從舊課 prompt-caching 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：連續對話計費計算器（純 JS，公式與實驗場 notebook 的 run_chat() 一致）═══ */
(function () {
  var M = 1e6, BASE = 10, WRITE = 12.5, HIT = 1, OUT = 50;
  var Q = 1000, A = 2000;   // 每輪固定：問 1K、答 2K

  function sim(n, sysTok, cached) {
    var hist = 0, per = [], total = 0;
    for (var i = 1; i <= n; i++) {
      var nw = (i === 1) ? (sysTok + Q) : Q;
      var c = cached
        ? nw / M * WRITE + hist / M * HIT + A / M * OUT
        : (hist + nw) / M * BASE + A / M * OUT;
      per.push(c);
      total += c;
      hist += nw + A;
    }
    return { total: total, per: per };
  }

  var elN = document.getElementById("pc-n");
  var elS = document.getElementById("pc-s");
  var nVal = document.getElementById("pc-n-val");
  var sVal = document.getElementById("pc-s-val");
  var barP = document.getElementById("pc-bar-plain");
  var barC = document.getElementById("pc-bar-cache");
  var outP = document.getElementById("pc-plain");
  var outC = document.getElementById("pc-cache");
  var save = document.getElementById("pc-save");
  var stripP = document.getElementById("pc-strip-plain");
  var stripC = document.getElementById("pc-strip-cache");
  if (!elN) return;

  function bars(box, per, top, color) {
    var html = "";
    for (var i = 0; i < per.length; i++) {
      var h = Math.max(3, Math.round(per[i] / top * 100));
      html += '<i style="height:' + h + '%;background:' + color + '"></i>';
    }
    box.innerHTML = html;
  }

  function render() {
    var n = +elN.value, s = +elS.value * 1000;
    nVal.textContent = n;
    sVal.textContent = (s / 1000) + "K";

    var c = sim(n, s, true), p = sim(n, s, false);
    var max = Math.max(c.total, p.total);
    barP.style.width = (p.total / max * 100) + "%";
    barC.style.width = (c.total / max * 100) + "%";
    outP.textContent = "$" + p.total.toFixed(4);
    outC.textContent = "$" + c.total.toFixed(4);

    var pct = 1 - c.total / p.total;
    if (pct >= 0) {
      save.className = "save";
      save.innerHTML = "聊 " + n + " 輪省下 <b>" + Math.round(pct * 100) + "%</b>"
        + (n >= 10 ? "——長對話後期，input 幾乎全是命中價。" : "——而且對話越長省越多，往右拉拉看。");
    } else {
      save.className = "save bad";
      save.innerHTML = "只聊 " + n + " 輪：<b>反而貴 " + Math.round(-pct * 100) + "%</b>"
        + "——第一輪的寫入溢價還沒被任何一次命中賺回來。";
    }

    var top = Math.max.apply(null, p.per.concat(c.per));
    bars(stripP, p.per, top, "var(--cut)");
    bars(stripC, c.per, top, "var(--c3)");
  }

  elN.addEventListener("input", render);
  elS.addEventListener("input", render);
  render();
})();
