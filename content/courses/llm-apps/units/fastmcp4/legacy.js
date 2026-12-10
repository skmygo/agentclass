/* 由 tools/migrate-legacy 從舊課 fastmcp4 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：握手 vs 一發（純 JS；序列來自 notebook 的實測側錄）═══ */
(function () {
  const LEGACY = [
    { m: "POST initialize", sid: "→ 發 session id" },
    { m: "POST notifications/<wbr>initialized", sid: "session" },
    { m: "GET  (長連線收通知)", sid: "session" },
    { m: "POST tools/call add", sid: "session" },
    { m: "POST tools/list", sid: "session" },
    { m: "DELETE (結束 session)", sid: "session" },
  ];
  const MODERN = [
    { m: "POST server/discover" },
    { m: "POST tools/call add  (+_meta)" },
    { m: "POST tools/list  (+_meta)" },
  ];
  const rep = document.getElementById("st-rep"), repV = document.getElementById("st-rep-v");
  const L = document.getElementById("st-legacy"), M = document.getElementById("st-modern");
  const SL = document.getElementById("st-srv-l"), SM = document.getElementById("st-srv-m");
  const sumL = document.getElementById("st-sum-l"), sumM = document.getElementById("st-sum-m");
  let timers = [];
  function servers(n) { return Array.from({ length: n }, (_, i) => `<div class="server">副本 ${String.fromCharCode(65 + i)}</div>`).join(""); }
  function build() {
    const n = +rep.value; repV.textContent = n;
    SL.innerHTML = servers(n); SM.innerHTML = servers(n);
    L.innerHTML = LEGACY.map(r => `<div class="req"><span class="m">${r.m}</span><span class="srv">A</span><span class="sid">${r.sid}</span></div>`).join("");
    M.innerHTML = MODERN.map((r, i) => `<div class="req"><span class="m">${r.m}</span><span class="srv">${String.fromCharCode(65 + (n === 1 ? 0 : (i * 2 + 1) % n))}</span></div>`).join("");
    sumL.textContent = ""; sumM.textContent = "";
  }
  function play() {
    timers.forEach(clearTimeout); timers = [];
    build();
    const lr = L.querySelectorAll(".req"), mr = M.querySelectorAll(".req");
    lr.forEach((el, i) => timers.push(setTimeout(() => { el.classList.add("on"); if (i === lr.length - 1) sumL.textContent = `6 個請求，全部綁在副本 A（session 在那裡）`; }, 220 * (i + 1))));
    mr.forEach((el, i) => timers.push(setTimeout(() => { el.classList.add("on"); if (i === mr.length - 1) sumM.textContent = +rep.value === 1 ? "3 個請求，沒有 session" : `3 個請求，落到哪台都對`; }, 220 * (i + 1))));
  }
  document.getElementById("st-play").addEventListener("click", play);
  rep.addEventListener("input", play);
  build();
})();
