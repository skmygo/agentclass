/* 由 tools/migrate-legacy 從舊課 speculative-decoding 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：先猜後驗的一輪（草稿猜 5 個 → 大模型批改 → 附贈修正字）═══ */
(function () {
  var TRUTH = ["台北", "今天", "的", "天氣", "是", "晴時多雲", "，", "傍晚",
               "有", "短暫", "陣雨", "，", "出門", "記得", "帶", "傘", "。"];
  var WRONG = ["下雨", "陰天", "很熱", "颱風", "可能", "外套", "三十", "度",
               "不", "會", "陽光", "溫度", "晚上"];
  var K = 5;

  var doneEl = document.getElementById("sd-done");
  var draftEl = document.getElementById("sd-draft");
  var verdict = document.getElementById("sd-verdict");
  var alphaEl = document.getElementById("sd-alpha");
  var alphaVal = document.getElementById("sd-alpha-val");
  var btnStep = document.getElementById("sd-step");
  var btnAuto = document.getElementById("sd-auto");
  var btnReset = document.getElementById("sd-reset");
  if (!doneEl) return;

  var pos = 0, fwd = 0, origin = [], timer = null, busy = false;

  function chip(text, cls, mark) {
    var s = document.createElement("span");
    s.className = "tok" + (cls ? " " + cls : "");
    s.textContent = text;
    if (mark) {
      var m = document.createElement("span");
      m.className = "mk";
      m.textContent = mark;
      s.appendChild(m);
    }
    return s;
  }

  function placeholder(el, text) {
    el.innerHTML = "";
    var c = chip(text, "");
    c.style.opacity = ".45";
    el.appendChild(c);
  }

  function renderDone() {
    doneEl.innerHTML = "";
    if (pos === 0) {
      placeholder(doneEl, "（還沒開始）");
      return;
    }
    for (var i = 0; i < pos; i++) {
      doneEl.appendChild(
        chip(TRUTH[i], origin[i] === "draft" ? "from-draft" : "from-target")
      );
    }
  }

  function stats() {
    var rate = fwd ? (pos / fwd) : 0;
    if (pos >= TRUTH.length) {
      return '<span class="win">✓ 整句完成</span>：大模型只做了 <b>' + fwd +
        "</b> 次前向，產出 <b>" + pos + "</b> 個字（<b>" + rate.toFixed(2) +
        "</b> 字／次）。不加速的話，同一句要 <b>" + pos + "</b> 次前向。";
    }
    return "大模型前向 <b>" + fwd + "</b> 次 → 已產出 <b>" + pos +
      "</b> 個字（<b>" + rate.toFixed(2) + "</b> 字／次）。" +
      "不加速的話，" + fwd + " 次前向只有 " + fwd + " 個字。";
  }

  function wrongToken(exclude) {
    var w;
    do { w = WRONG[Math.floor(Math.random() * WRONG.length)]; } while (w === exclude);
    return w;
  }

  function runRound() {
    if (busy || pos >= TRUTH.length) return;
    busy = true;
    var a = Number(alphaEl.value) / 100;
    var remain = TRUTH.length - pos;
    var hit = 0;
    while (hit < K && Math.random() < a) hit++;
    if (hit > remain - 1) hit = remain - 1;   // 句子到底了

    // 第 1 拍：草稿把 K 個字先填進去（還沒驗）
    var guesses = [];
    for (var i = 0; i < K; i++) {
      guesses.push(i < hit ? TRUTH[pos + i] : wrongToken(TRUTH[pos + i]));
    }
    draftEl.innerHTML = "";
    guesses.forEach(function (g) { draftEl.appendChild(chip(g, "draft")); });
    verdict.innerHTML = "草稿一口氣猜了 5 個字…大模型正在<b>一次</b>驗證全部。";

    // 第 2 拍：大模型驗一次，綠勾接受、紅叉回滾、附贈一個修正字
    setTimeout(function () {
      fwd += 1;
      draftEl.innerHTML = "";
      for (var i = 0; i < K; i++) {
        draftEl.appendChild(
          chip(guesses[i], i < hit ? "ok" : "no", i < hit ? "✓" : "✗")
        );
      }
      var bonus = TRUTH[pos + hit];
      draftEl.appendChild(chip(bonus, "fix", hit === K ? "＋bonus" : "＋修正"));

      for (var j = 0; j < hit; j++) origin[pos + j] = "draft";
      origin[pos + hit] = "target";
      pos += hit + 1;

      renderDone();
      var msg = hit === K
        ? "全中！5 個字全部接受，末端還附贈 1 個 bonus——這一輪賺了 6 個字。"
        : (hit === 0
          ? "第一個字就被拒：這一輪只前進 1 個字（等同不加速），但沒有更慢。"
          : "接受 " + hit + " 個、拒絕之後的全部丟掉，大模型順手給的修正字免費。");
      verdict.innerHTML = msg + "<br>" + stats();
      if (pos >= TRUTH.length) {
        verdict.innerHTML = stats();
        btnStep.disabled = true;
        btnAuto.disabled = true;
        if (timer) { clearInterval(timer); timer = null; }
      }
      busy = false;
    }, 520);
  }

  function reset() {
    if (timer) { clearInterval(timer); timer = null; }
    pos = 0; fwd = 0; origin = []; busy = false;
    placeholder(draftEl, "（按「跑一輪」看草稿怎麼猜）");
    btnStep.disabled = false;
    btnAuto.disabled = false;
    renderDone();
    verdict.innerHTML = "大模型每驗一次，就往前推進「猜對的字數 ＋ 1」個字。";
  }

  alphaEl.addEventListener("input", function () {
    alphaVal.textContent = alphaEl.value + "%";
  });
  btnStep.addEventListener("click", runRound);
  btnReset.addEventListener("click", reset);
  btnAuto.addEventListener("click", function () {
    if (timer) { clearInterval(timer); timer = null; return; }
    timer = setInterval(runRound, 900);
    runRound();
  });

  renderDone();
  placeholder(draftEl, "（按「跑一輪」看草稿怎麼猜）");
})();
