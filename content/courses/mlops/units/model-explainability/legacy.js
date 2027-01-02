/* 由 tools/migrate-legacy 從舊課 model-explainability 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：一位客戶的 SHAP waterfall 播放器 ＋ 三種全域重要度排名 ═══
   貢獻值、機率、排名全部是 notebook 的實測輸出（shap 0.52.0、RandomForest 100 棵 depth 8、
   測試集 500 位客戶，基準 expected_value = 0.48824）。 */
(function () {
  var BASE = 0.48824;
  var CUST = {
    high: {
      id: 1340, prob: 0.9860,
      steps: [
        ["合約剩餘月數指標", "f2", 1.45, 0.2348],
        ["方案滿意度分數", "f3", -0.54, 0.1030],
        ["帳單金額變化", "f4", -2.19, 0.0578],
        ["競品優惠曝光度", "f9", 1.64, 0.0428],
        ["近三個月使用量", "f0", 0.62, 0.0321],
        ["服務中斷次數", "f6", -2.33, 0.0148],
        ["其他 6 項合計", "", null, 0.0125]
      ],
      say: [
        "這位客戶（編號 1340）未來一季的流失機率我們估計是 98.6%，所有客戶的平均是 48.8%。",
        "把機率推高最多的是 合約剩餘月數指標（目前值 +1.45，推動 +0.235）、方案滿意度分數（目前值 −0.54，推動 +0.103）、帳單金額變化（目前值 −2.19，推動 +0.058）。",
        "往下拉的則有 續約提醒回應（目前值 +0.10，推動 −0.001）、推薦人數（目前值 +0.06，推動 −0.000）。"
      ]
    },
    mid: {
      id: 842, prob: 0.4998,
      steps: [
        ["方案滿意度分數", "f3", -0.10, 0.0625],
        ["帳單金額變化", "f4", 0.19, -0.0381],
        ["競品優惠曝光度", "f9", -0.07, 0.0271],
        ["續約提醒回應", "f11", 0.36, -0.0239],
        ["裝置數量", "f8", 0.80, -0.0172],
        ["近三個月使用量", "f0", -0.68, -0.0086],
        ["其他 6 項合計", "", null, 0.0097]
      ],
      say: [
        "這位客戶（編號 842）未來一季的流失機率我們估計是 50.0%，所有客戶的平均是 48.8%。",
        "把機率推高最多的是 方案滿意度分數（目前值 −0.10，推動 +0.063）、競品優惠曝光度（目前值 −0.07，推動 +0.027）、推薦人數（目前值 −0.94，推動 +0.008）。",
        "往下拉的則有 帳單金額變化（目前值 +0.19，推動 −0.038）、續約提醒回應（目前值 +0.36，推動 −0.024）、裝置數量（目前值 +0.80，推動 −0.017）。"
      ]
    },
    low: {
      id: 775, prob: 0.0041,
      steps: [
        ["合約剩餘月數指標", "f2", -1.26, -0.2152],
        ["競品優惠曝光度", "f9", -4.16, -0.0968],
        ["方案滿意度分數", "f3", 0.84, -0.0516],
        ["帳單金額變化", "f4", 1.01, -0.0380],
        ["客服接觸次數", "f1", -0.43, -0.0269],
        ["服務中斷次數", "f6", 1.22, -0.0238],
        ["其他 6 項合計", "", null, -0.0319]
      ],
      say: [
        "這位客戶（編號 775）未來一季的流失機率我們估計是 0.4%，所有客戶的平均是 48.8%。",
        "沒有任何一項在推高流失機率。",
        "往下拉的則有 合約剩餘月數指標（目前值 −1.26，推動 −0.215）、競品優惠曝光度（目前值 −4.16，推動 −0.097）、方案滿意度分數（目前值 +0.84，推動 −0.052）。"
      ]
    }
  };
  var RANK = {
    builtin: {
      label: "「這個特徵讓樹分得多乾淨」——加起來一定等於 1，所以它只講得出佔比。它偏愛切得動的特徵：實測一欄純亂數的客戶編號也能拿到 0.0172，排在兩個真特徵之上。",
      rows: [["f2",.4078],["f3",.1608],["f9",.0868],["f4",.0747],["f0",.0657],["f11",.0499],["f1",.0449],["f6",.0377],["f8",.0199],["f10",.0189],["f7",.0167],["f5",.0162]]
    },
    perm: {
      label: "「把這一欄打亂，AUC 掉多少」——跟指標綁定，換成 accuracy 排名就可能不同。尾巴幾欄是負的，那不代表有害，只代表雜訊。同一欄亂數在這裡是 +0.0003，等於 0。",
      rows: [["f2",.2424],["f3",.0862],["f9",.0218],["f1",.0093],["f4",.0090],["f0",.0054],["f11",.0038],["f6",.0030],["f7",.0001],["f5",.0000],["f8",-.0002],["f10",-.0005]]
    },
    shap: {
      label: "「平均把預測機率推動多遠」——單位就是機率，三種裡只有它講得出「推動多少」。同一欄亂數在這裡是 0.0038：SHAP 誠實地說「模型確實有在用它」。",
      rows: [["f2",.2137],["f3",.1003],["f9",.0509],["f4",.0359],["f0",.0261],["f1",.0142],["f6",.0130],["f11",.0117],["f8",.0052],["f10",.0037],["f5",.0035],["f7",.0032]]
    }
  };
  var COMMON = "三種算法的前三名都是 f2 → f3 → f9，第 4 名才開始分家（內建與 SHAP 選 f4，permutation 選 f1）。";

  var demo = document.getElementById("xa-demo");
  if (!demo) return;
  var stepsEl = document.getElementById("xa-steps"),
      sayEl = document.getElementById("xa-say"),
      fillEl = document.getElementById("xa-fill"),
      nowEl = document.getElementById("xa-now"),
      goalEl = document.getElementById("xa-goal"),
      rankEl = document.getElementById("xa-rank"),
      hintEl = document.getElementById("xa-hint");
  var timer = null, cur = "high";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pct(x) { return (x * 100).toFixed(1) + "%"; }
  function sgn(x) { return (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(3); }

  function build(key) {
    cur = key;
    var c = CUST[key];
    goalEl.textContent = "預測 " + pct(c.prob);
    stepsEl.innerHTML = c.steps.map(function (s, i) {
      var nm = s[1]
        ? '<span class="nm" title="' + s[0] + '">' + s[1] +
          ' <em>= ' + (s[2] >= 0 ? "+" : "−") + Math.abs(s[2]).toFixed(2) + "</em></span>"
        : '<span class="nm">其他 6 項</span>';
      return '<div class="step ' + (s[3] >= 0 ? "pos" : "neg") + '" data-i="' + i + '">' +
        nm + '<span class="bar"><i></i></span>' +
        '<span class="val">' + sgn(s[3]) + "</span></div>";
    }).join("");
    sayEl.innerHTML = "";
    fillEl.style.width = pct(BASE);
    nowEl.textContent = pct(BASE);
    play();
  }

  function play() {
    if (timer) { clearInterval(timer); timer = null; }
    var c = CUST[cur], acc = BASE, i = 0;
    var rows = stepsEl.querySelectorAll(".step");
    rows.forEach(function (r) { r.classList.remove("on"); r.querySelector("i").style.width = "0"; });
    sayEl.innerHTML = "<span>" + c.say[0] + "</span>";   // 第一句不必等動畫，先出來
    fillEl.style.width = pct(BASE);
    nowEl.textContent = pct(BASE);

    function tick() {
      if (i >= c.steps.length) {
        clearInterval(timer); timer = null;
        sayEl.innerHTML = c.say.map(function (t) { return "<span>" + t + "</span>"; }).join("");
        return;
      }
      var s = c.steps[i];
      acc += s[3];
      var w = Math.min(50, (Math.abs(s[3]) / 0.25) * 50);
      rows[i].classList.add("on");
      rows[i].querySelector("i").style.width = w + "%";
      fillEl.style.width = pct(Math.max(0, Math.min(1, acc)));
      nowEl.textContent = pct(acc);
      i++;
    }
    if (reduced) { while (i < c.steps.length) tick(); tick(); }
    else { tick(); timer = setInterval(tick, 480); }
  }

  function drawRank(m) {
    demo.setAttribute("data-m", m);
    var d = RANK[m], max = d.rows[0][1];
    rankEl.innerHTML = d.rows.map(function (r, i) {
      var w = Math.max(0, (r[1] / max) * 100);
      return '<div class="rrow' + (i < 3 ? " top" : "") + '">' +
        '<span class="rk">' + (i + 1) + "</span>" +
        '<span class="fn">' + r[0] + "</span>" +
        '<span class="rb"><i style="width:' + w.toFixed(1) + '%"></i></span>' +
        '<span class="rv">' + (r[1] >= 0 ? "" : "−") + Math.abs(r[1]).toFixed(4) + "</span></div>";
    }).join("");
    hintEl.innerHTML = "<b>" + d.label + "</b><br>" + COMMON;
  }

  document.getElementById("xa-cust").querySelectorAll("[data-c]").forEach(function (b) {
    b.addEventListener("click", function () {
      demo.querySelectorAll("[data-c]").forEach(function (x) { x.classList.toggle("on", x === b); });
      build(b.dataset.c);
    });
  });
  document.getElementById("xa-replay").addEventListener("click", play);
  document.getElementById("xa-methods").querySelectorAll("[data-m]").forEach(function (b) {
    b.addEventListener("click", function () {
      demo.querySelectorAll("#xa-methods [data-m]").forEach(function (x) { x.classList.toggle("on", x === b); });
      drawRank(b.dataset.m);
    });
  });

  build("high");
  drawRank("shap");
})();
