/* 由 tools/migrate-legacy 從舊課 fastmcp4-features 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：背景任務 vs 同步（純 JS；序列來自 notebook 的實測側錄：每杯 0.3 秒）═══ */
(function () {
  const cups = document.getElementById("tk-cups"), cupsV = document.getElementById("tk-cups-v");
  const M = document.getElementById("tk-modern"), L = document.getElementById("tk-legacy");
  const barM = document.getElementById("tk-bar-m"), barL = document.getElementById("tk-bar-l");
  const sumM = document.getElementById("tk-sum-m"), sumL = document.getElementById("tk-sum-l");
  let timers = [];
  function req(m, st, cls) { return `<div class="req"><span class="m">${m}</span>${st ? `<span class="st ${cls || ""}">${st}</span>` : ""}</div>`; }
  function build() {
    const n = +cups.value; cupsV.textContent = n;
    const modern = [req("POST tools/call brew  (+task)", "working")];
    for (let i = 1; i <= n; i++) modern.push(req(`POST tasks/get`, `第 ${i} 杯`));
    modern.push(req("POST tasks/get", "completed", "done"));
    M.innerHTML = modern.join("");
    L.innerHTML = [req("POST tools/call brew", "等待中…", "wait"), req("　　　（連線一直開著）", ""), req("← 回應：泡好 " + n + " 杯", "done", "done")].join("");
    barM.style.width = "0"; barL.style.width = "0"; sumM.textContent = ""; sumL.textContent = "";
  }
  function play() {
    timers.forEach(clearTimeout); timers = []; build();
    const n = +cups.value, step = 300;
    const mr = M.querySelectorAll(".req"), lr = L.querySelectorAll(".req");
    mr.forEach((el, i) => timers.push(setTimeout(() => {
      el.classList.add("on"); barM.style.width = `${Math.round(100 * i / (mr.length - 1))}%`;
      if (i === mr.length - 1) sumM.textContent = `${mr.length} 個請求，每個都立刻回來；進度在 statusMessage 裡`;
    }, step * i + 150)));
    lr[0].classList.add("on"); lr[1].classList.add("on");
    for (let i = 1; i <= n; i++) timers.push(setTimeout(() => { barL.style.width = `${Math.round(100 * i / n)}%`; }, step * i));
    timers.push(setTimeout(() => { lr[2].classList.add("on"); sumL.textContent = `1 個請求，開著等 ${(n * 0.3).toFixed(1)} 秒；沒有 tasks/get`; }, step * n + 150));
  }
  document.getElementById("tk-play").addEventListener("click", play);
  cups.addEventListener("input", play);
  build();
})();
