/* 由 tools/migrate-legacy 從舊課 kv-cache 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero：逐字生成，上排每輪全部重算、下排只亮新的一格 ═══ */
(function () {
  const PROMPT = ["今", "天", "天", "氣"];
  const GEN = ["很", "熱", "，", "想", "喝", "冰"];
  const laneA = document.getElementById("kv-lane-a");
  const laneB = document.getElementById("kv-lane-b");
  const costA = document.getElementById("kv-cost-a");
  const costB = document.getElementById("kv-cost-b");
  const verdict = document.getElementById("kv-verdict");
  const btnStep = document.getElementById("kv-step");
  const btnAuto = document.getElementById("kv-auto");
  const btnReset = document.getElementById("kv-reset");
  let step = 0, sumA = 0, sumB = 0, timer = null;

  function addTok(lane, ch, cls) {
    const d = document.createElement("div");
    d.className = "tok" + (cls ? " " + cls : "");
    d.textContent = ch;
    lane.appendChild(d);
    return d;
  }
  function counters() {
    costA.innerHTML = `累計算過 <b>${sumA}</b> 格 K/V`;
    costB.innerHTML = `累計算過 <b>${sumB}</b> 格 K/V`;
  }
  function reset() {
    if (timer) { clearInterval(timer); timer = null; btnAuto.textContent = "自動播放"; }
    step = 0; sumA = PROMPT.length; sumB = PROMPT.length;
    laneA.innerHTML = ""; laneB.innerHTML = "";
    PROMPT.forEach(function (ch) { addTok(laneA, ch, ""); addTok(laneB, ch, "kept"); });
    counters();
    btnStep.disabled = false; btnAuto.disabled = false;
    verdict.innerHTML =
      `提示「今天天氣」在 Prefill 一次讀完 ＝ 兩邊都先算了 4 格 K/V。` +
      `<br>接下來逐字生成——按按鈕，看上排每一輪紅什麼。`;
  }
  function stepOnce() {
    if (step >= GEN.length) return;
    const ch = GEN[step];
    step += 1;
    const nowLen = PROMPT.length + step;

    laneA.querySelectorAll(".tok").forEach(function (t) { t.classList.add("hot"); });
    addTok(laneA, ch, "hot");
    const fresh = addTok(laneB, ch, "fresh");
    sumA += nowLen; sumB += 1;
    counters();

    setTimeout(function () {
      laneA.querySelectorAll(".tok").forEach(function (t) { t.classList.remove("hot"); });
      fresh.classList.remove("fresh");
      fresh.classList.add("kept");
    }, 460);

    if (step >= GEN.length) {
      btnStep.disabled = true; btnAuto.disabled = true;
      if (timer) { clearInterval(timer); timer = null; btnAuto.textContent = "自動播放"; }
      verdict.innerHTML =
        `10 個字寫完：上排算了 <b style="color:var(--cut)">${sumA}</b> 格 K/V、` +
        `下排只算了 <b style="color:var(--c3)">${sumB}</b> 格——差 ${(sumA / sumB).toFixed(1)} 倍，` +
        `而且<b>兩邊的答案一模一樣</b>。<br>` +
        `而這只是 10 個字。句子每長一倍，上排的浪費就變四倍。`;
    } else {
      verdict.innerHTML =
        `第 ${step} 個字「${ch}」：上排把前面 <b style="color:var(--cut)">${nowLen}</b> 格的 K、V ` +
        `全部重算一遍（其中 ${nowLen - 1} 格上一輪剛算過）；` +
        `下排只算新的 <b style="color:var(--c3)">1</b> 格，其餘直接查表。`;
    }
  }
  btnStep.addEventListener("click", stepOnce);
  btnReset.addEventListener("click", reset);
  btnAuto.addEventListener("click", function () {
    if (timer) {
      clearInterval(timer); timer = null; btnAuto.textContent = "自動播放";
    } else {
      btnAuto.textContent = "暫停";
      timer = setInterval(function () {
        if (step >= GEN.length) { clearInterval(timer); timer = null; btnAuto.textContent = "自動播放"; return; }
        stepOnce();
      }, 900);
    }
  });
  reset();
})();
