/* 由 tools/migrate-legacy 從舊課 sampling-params 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：一顆不公平的骰子（純 JS 真算 softmax，與實驗場 notebook 同一組 logit）═══ */
(function () {
  var TOKENS = ["好", "不錯", "熱", "冷", "量子"];
  var BASE = [0.45, 0.25, 0.15, 0.10, 0.005];
  var LOGITS = BASE.map(Math.log);
  var RARE = 4;                       // 「量子」＝長尾亂字，用警示色標出來

  var slider = document.getElementById("t-slider");
  var tval = document.getElementById("t-val");
  var bars = document.getElementById("t-bars");
  var verdict = document.getElementById("t-verdict");
  var rolls = document.getElementById("t-rolls");
  if (!slider || !bars) return;

  var fills = [], pcts = [];
  TOKENS.forEach(function (tok, i) {
    var row = document.createElement("div");
    row.className = "bar-row" + (i === RARE ? " rare" : "");
    row.innerHTML =
      '<span class="bar-lab">' + tok + '</span>' +
      '<span class="bar-track"><span class="bar-fill"></span></span>' +
      '<span class="bar-pct"></span>';
    bars.appendChild(row);
    fills.push(row.querySelector(".bar-fill"));
    pcts.push(row.querySelector(".bar-pct"));
  });

  function softmax(T) {
    var z = LOGITS.map(function (l) { return l / T; });
    var m = Math.max.apply(null, z);
    var e = z.map(function (v) { return Math.exp(v - m); });
    var s = e.reduce(function (a, b) { return a + b; }, 0);
    return e.map(function (v) { return v / s; });
  }

  function fmt(p) {
    if (p >= 0.01) return (p * 100).toFixed(1) + "%";
    if (p >= 0.0001) return (p * 100).toFixed(2) + "%";
    if (p > 0) return "<0.01%";
    return "0%";
  }

  var current = softmax(1.0);

  function render() {
    var T = slider.value / 100;
    tval.textContent = T.toFixed(2);
    current = softmax(T);
    current.forEach(function (p, i) {
      fills[i].style.width = (p * 100).toFixed(2) + "%";
      pcts[i].textContent = fmt(p);
    });
    var msg;
    if (T <= 0.35) {
      msg = "分佈被<b>壓尖</b>了：「好」吃掉 " + fmt(current[0]) +
            "，幾乎每次都輸出同一句。抽欄位、分類、寫程式要的就是這個。";
    } else if (T >= 1.5) {
      msg = "分佈被<b>壓平</b>了：「量子」爬到 " + fmt(current[4]) +
            "——創意和胡言亂語，在這條公式裡是同一件事。";
    } else {
      msg = "這附近是模型原本的想法。往左拉壓尖（保守），往右拉壓平（有創意）。";
    }
    verdict.innerHTML = msg;
  }

  function roll() {
    var out = [];
    for (var n = 0; n < 20; n++) {
      var u = Math.random(), acc = 0, pick = TOKENS.length - 1;
      for (var i = 0; i < current.length; i++) {
        acc += current[i];
        if (u < acc) { pick = i; break; }
      }
      out.push(pick);
    }
    rolls.innerHTML = out.map(function (i) {
      return '<span' + (i === RARE ? ' class="rare"' : '') + '>' + TOKENS[i] + '</span>';
    }).join("");
  }

  // 拉桿一動就重擲：分佈變了，擲出來的字串也要跟著變，才看得到「壓尖 ⇒ 幾乎都是好」
  slider.addEventListener("input", function () { render(); roll(); });
  document.getElementById("t-roll").addEventListener("click", roll);
  render();
  roll();
})();
