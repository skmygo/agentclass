/* 由 tools/migrate-legacy 從舊課 llm-observability 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero：可重播的 trace 案例（內容改編自真實 agent trace 紀錄）═══ */
(function () {
  var CASES = [
    {
      steps: [
        { s: "Skill", q: "下載影片資產 —— <b>先列出可用字幕，然後下載字幕和封面</b>" },
        { s: "Bash", q: "嘗試列出字幕 →「只有彈幕，<b>沒有正式字幕</b>」" },
        { s: "Bash", q: "取得影片資訊 →「由於沒有字幕檔，<b>我需要下載音訊並轉錄</b>」", k: 1 },
        { s: "Bash", q: "下載封面、下載音訊" },
        { s: "Bash", q: "發現機器上<b>已經裝了 Whisper</b>，直接用你的 GPU 開始轉錄", k: 1 },
        { s: "TaskOutput", q: "「Whisper 轉錄正在進行中，讓我等待完成」" }
      ],
      v: "全程<b>沒有人叫它動用 GPU</b>——它自己決定的。想堵住這條路，要靠權限、hook 與 system prompt 的明確約束；但前提是你得先「看見」它做了什麼。"
    },
    {
      steps: [
        { s: "plan", q: "問題：「我最喜歡的書籍排名第一的是什麼？」→ 需要連續呼叫好幾個工具" },
        { s: "tool", q: "呼叫 <b>list_allowed_directraries</b> → 找不到這個工具，失敗", k: 2 },
        { s: "plan", q: "重新規劃，再試一次" },
        { s: "tool", q: "呼叫 <b>list_allowed_directraries</b> → 又拼錯了，再次失敗", k: 2 },
        { s: "plan", q: "第三次規劃" },
        { s: "tool", q: "呼叫 <b>list_allowed_directories</b> → 這次對了" }
      ],
      v: "模型太小、工具太多時的常見病（實測：Mistral Small 3.1 24B Q6_K ＋ 一堆工具）。整條鏈的狀態碼都是 200，日誌看不出異常——<b>只有 trace 會告訴你 token 燒在哪裡</b>。"
    },
    {
      steps: [
        { s: "setup", q: "已經寫了 hook：<b>只允許 agent 編輯某個資料夾底下的檔案</b>" },
        { s: "Edit", q: "編輯專案內的檔案 —— 符合預期" },
        { s: "Edit", q: "編輯了<b>另一個資料夾</b>的檔案 —— 限制沒有生效", k: 2 },
        { s: "trace", q: "攤開 trace：實際被編輯過的路徑，一條一條列在那裡", k: 1 }
      ],
      v: "限制沒生效這種事，<b>trace 一看就破案</b>。修法是提示與強制雙保險：hook 之外，system prompt 也明講「只能編輯哪裡」，然後用 trace 驗證它有沒有守規矩。"
    }
  ];

  var log = document.getElementById("tc-log");
  var verdict = document.getElementById("tc-verdict");
  var replay = document.getElementById("tc-replay");
  var btns = [].slice.call(document.querySelectorAll("#tc .tc-case"));
  if (!log) return;

  var timers = [];
  var current = 0;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function play(i) {
    current = i;
    timers.forEach(clearTimeout);
    timers = [];
    btns.forEach(function (b, j) { b.classList.toggle("on", j === i); });
    log.innerHTML = "";
    verdict.innerHTML = "";
    var c = CASES[i];
    c.steps.forEach(function (st, n) {
      var cls = st.k === 2 ? "tc-row bad" : st.k === 1 ? "tc-row key" : "tc-row";
      var html = '<p class="' + cls + '"><span class="tc-step">' + st.s +
        '</span><span class="tc-say">' + st.q + "</span></p>";
      var add = function () { log.insertAdjacentHTML("beforeend", html); };
      if (reduce) { add(); } else { timers.push(setTimeout(add, 90 + n * 620)); }
    });
    var done = function () { verdict.innerHTML = c.v; };
    if (reduce) { done(); } else { timers.push(setTimeout(done, 200 + c.steps.length * 620)); }
  }

  btns.forEach(function (b) {
    b.addEventListener("click", function () { play(parseInt(b.dataset.i, 10)); });
  });
  if (replay) replay.addEventListener("click", function () { play(current); });
  play(0);
})();
