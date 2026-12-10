/* 由 tools/migrate-legacy 從舊課 fastmcp4-state 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：requestState 攻擊實驗室（純 JS；token 與回應皆為 notebook 實測紀錄）═══ */
(function () {
  // notebook 4️⃣ 截到的真實 token（v1. + base64url：4B kid | 12B nonce | 密文+tag）
  const TOKEN = "v1.ekTZmGA6CHr-LZ3DsFdyQ4txbtXNL39NXJGbDV2aBkuj1BatcFRDkb9ILzSbgtVDASVXrkP2SmuWnoqXISPWrG-CKq_rTd14UD3pQHjz5bScw52utLYD-KqnUPM5F5FxK3Q1p1KaD2wiWI42t-ztx60wEM7XhoL8_DbbNrV4jPUrgIfwspOWzoAiLgCVDZ4zcfTavF0DnApxPmM-6uzTRL5MHHrbVuKmX4JHQwqRLF_tntQWd93xhmIo3OVCC8EEqZkhbCR9YtN-THZcIKfa9R0hVMR7og";
  const REJECT = "-32602 Invalid or expired requestState";
  const CASES = [
    { k: "ok", label: "原封不動帶回去", cls: "ok", code: "200 · {'result': '已訂位：4 位，8/30（vip=True）'}", why: "解密成功、claims 全部對得上：工具拿到自己放進去的明文，完成第 3 回合。", log: "" },
    { k: "tamper", label: "竄改一個字元", cls: "bad", code: REJECT, why: "GCM 的驗證標籤對不上——改一個 bit 都會被抓到。", log: "server log: requestState rejected on tools/call: seal" },
    { k: "other", label: "拿去另一台伺服器", cls: "bad", code: REJECT, why: "每個 process 預設用自己啟動時隨機產生的金鑰，別台解不開（多副本要共用 keys=[...]）。", log: "server log: requestState rejected on tools/call: unknown key" },
    { k: "args", label: "同 token、改 arguments", cls: "bad", code: REJECT, why: "信封裡綁了 method、工具名與參數摘要——token 只對「同一個工具＋同樣參數」有效。", log: "server log: requestState rejected on tools/call: request binding" },
    { k: "aud", label: "同金鑰、別的伺服器名", cls: "bad", code: REJECT, why: "信封裡有 aud＝伺服器名；同公司共用金鑰的兩個服務也不能互換 token。", log: "server log: requestState rejected on tools/call: audience" },
    { k: "ttl", label: "ttl=2，等 2.5 秒", cls: "bad", code: REJECT, why: "exp 到了。預設 ttl 600 秒——它是為一段對話設計的，不是長期記憶。", log: "server log: requestState rejected on tools/call: expired" },
    { k: "shared", label: "共用金鑰的副本 D", cls: "ok", code: "200 · {'result': '已訂位：2 位，8/30（vip=True）'}", why: "副本 C 與 D 都是 RequestStateSecurity(keys=[同一把])：C 發的 token，D 解得開也驗得過。", log: "" },
  ];
  const tokenEl = document.getElementById("rs-token"), btns = document.getElementById("rs-btns"), resp = document.getElementById("rs-resp");
  function renderToken(flip) {
    const body = TOKEN.slice(3);
    // base64url：4B kid ≈ 前 6 字元、12B nonce ≈ 接著 16 字元（示意切分，讓結構看得見）
    const kid = body.slice(0, 6), nonce = body.slice(6, 22);
    let ct = body.slice(22);
    if (flip) ct = ct.slice(0, -2) + `<span class="flip">${ct[ct.length - 2] === "A" ? "B" : "A"}</span>` + ct.slice(-1);
    tokenEl.innerHTML = `<span class="pre">v1.</span><span class="kid">${kid}</span><span class="nonce">${nonce}</span><span class="ct">${ct}</span>`;
  }
  function show(c) {
    btns.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.k === c.k));
    renderToken(c.k === "tamper");
    resp.className = "resp " + c.cls;
    resp.innerHTML = `<div class="code">${c.cls === "ok" ? "✅" : "🛑"} ${c.code}</div><div class="why">${c.why}</div>` + (c.log ? `<div class="log">${c.log}</div>` : "");
  }
  CASES.forEach(c => {
    const b = document.createElement("button"); b.textContent = c.label; b.dataset.k = c.k;
    b.addEventListener("click", () => show(c)); btns.appendChild(b);
  });
  show(CASES[0]);
})();
