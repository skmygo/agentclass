/* 由 tools/migrate-legacy 從舊課 fastmcp4-auth 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：四把 token 呼叫 close_shop（序列來自 notebook 實測）═══ */
(function () {
  const SEQ = {
    none: [
      { m: "POST /mcp  tools/call close_shop  （沒有 Authorization）", r: "401", k: "no" },
      { m: "← WWW-Authenticate: Bearer", r: "認證挑戰", k: "info" },
    ],
    guest: [
      { m: "POST /mcp  tools/list  Authorization: Bearer guest-token", r: "200", k: "ok" },
      { m: "← [remember, whoami]   （沒有 close_shop）", r: "隱形", k: "info" },
      { m: "POST /mcp  tools/call close_shop", r: "Unknown tool", k: "no" },
    ],
    alice: [
      { m: "POST /mcp  tools/list  Authorization: Bearer alice-token", r: "200", k: "ok" },
      { m: "← [close_shop, remember, whoami]", r: "admin", k: "info" },
      { m: "POST /mcp  tools/call close_shop", r: "\"已打烊\"", k: "ok" },
    ],
    expired: [
      { m: "POST /mcp  tools/call close_shop  Authorization: Bearer eyJ…（exp 已過）", r: "401", k: "no" },
      { m: "← WWW-Authenticate: Bearer error=\"invalid_token\"", r: "只說 invalid", k: "info" },
      { m: "（伺服器 log：token expired —— 線路上不講原因）", r: "log only", k: "info" },
    ],
  };
  const VERDICT = {
    none: "沒有身分：整台伺服器的 HTTP 入口都擋下，連工具清單都拿不到。",
    guest: "有身分、沒 admin scope：close_shop 對 guest 來說不存在——不是 403，是隱形。",
    alice: "有 admin scope：看得到、叫得動。",
    expired: "JWT 簽章對、但 exp 已過：401，且線路上只說 invalid_token，原因留在伺服器 log。",
  };
  let cur = "guest", timers = [];
  const reqs = document.getElementById("au-reqs"), verdict = document.getElementById("au-verdict");
  function build() {
    reqs.innerHTML = SEQ[cur].map(s => `<div class="req"><span>${s.m}</span><span class="resp ${s.k}">${s.r}</span></div>`).join("");
    verdict.textContent = "";
  }
  function play() {
    timers.forEach(clearTimeout); timers = []; build();
    const els = reqs.querySelectorAll(".req");
    els.forEach((el, i) => timers.push(setTimeout(() => { el.classList.add("on"); if (i === els.length - 1) verdict.textContent = VERDICT[cur]; }, 260 * (i + 1))));
  }
  document.querySelectorAll("#au-demo .tok").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("#au-demo .tok").forEach(x => x.classList.remove("on"));
    b.classList.add("on"); cur = b.dataset.k; play();
  }));
  document.getElementById("au-play").addEventListener("click", play);
  build();
})();
