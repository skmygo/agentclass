/* 由 tools/migrate-legacy 從舊課 dagster-automation 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：cron 排程模擬器 ═══
   觸發時刻＝在瀏覽器裡照 cron 規則推算（分 時 日 月 週；支援 * , - / 與 dom/dow 的 OR 語意）。
   時區行為與錯誤訊息來自 notebook 實測：不寫 execution_timezone 時該欄是 None（以 UTC 解讀）；
   cron 非法時 Dagster 在建立排程物件當下就丟 DagsterInvalidDefinitionError（下方訊息是實測原文）。 */
(function () {
  const OFFSETS = { "Asia/Taipei": 8 * 60, "UTC": 0 };      // 兩者都是固定偏移，沒有日光節約時間
  const SPECS = [
    { min: 0, max: 59 },   // 分
    { min: 0, max: 23 },   // 時
    { min: 1, max: 31 },   // 日
    { min: 1, max: 12 },   // 月
    { min: 0, max: 7 },    // 週（7 也當星期日）
  ];
  const WD = ["日", "一", "二", "三", "四", "五", "六"];
  const q = document.getElementById("cron-q");
  const tzSel = document.getElementById("cron-tz");
  const t0 = document.getElementById("cron-t0");
  const tbl = document.getElementById("cron-tbl");
  const msg = document.getElementById("cron-msg");

  function parseField(spec, { min, max }) {
    const out = new Set();
    for (const part of spec.split(",")) {
      const m = part.match(/^(\*|\d{1,2}(?:-\d{1,2})?)(?:\/(\d{1,2}))?$/);
      if (!m) throw new Error("bad");
      const step = m[2] ? parseInt(m[2], 10) : 1;
      if (step < 1) throw new Error("bad");
      let lo, hi;
      if (m[1] === "*") { lo = min; hi = max; }
      else if (m[1].includes("-")) { const p = m[1].split("-").map(Number); lo = p[0]; hi = p[1]; }
      else { lo = Number(m[1]); hi = m[2] ? max : lo; }
      if (lo < min || hi > max || lo > hi) throw new Error("bad");
      for (let v = lo; v <= hi; v += step) out.add(v);
    }
    return out;
  }
  function parseCron(text) {
    const parts = text.trim().split(/\s+/);
    if (parts.length !== 5) throw new Error("bad");
    const fields = parts.map((p, i) => parseField(p, SPECS[i]));
    if (fields[4].has(7)) fields[4].add(0);
    return { parts, fields };
  }
  function matches(cron, d) {
    const [mi, ho, dom, mon, dow] = cron.fields;
    if (!mi.has(d.getUTCMinutes()) || !ho.has(d.getUTCHours()) || !mon.has(d.getUTCMonth() + 1)) return false;
    const domStar = cron.parts[2] === "*", dowStar = cron.parts[4] === "*";
    const domOk = dom.has(d.getUTCDate()), dowOk = dow.has(d.getUTCDay());
    if (domStar && dowStar) return true;
    if (domStar) return dowOk;
    if (dowStar) return domOk;
    return domOk || dowOk;                                  // 兩個都限定時是 OR（標準 cron 語意）
  }
  function fmt(ms) {
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}（週${WD[d.getUTCDay()]}）`;
  }
  function render() {
    const tz = tzSel.value;
    const raw = q.value.trim();
    let cron;
    try { cron = parseCron(raw); }
    catch (e) {
      msg.className = "msg err";
      msg.textContent =
        `DagsterInvalidDefinitionError: Found invalid cron schedule '${raw}' for schedule 'typo''.\n` +
        "Dagster recognizes standard cron expressions consisting of 5 fields.";
      tbl.innerHTML = "";
      return;
    }
    const startStr = t0.value || "2026-09-08T01:30";
    const start = Date.parse(startStr + ":00Z");             // 以「排程時區的牆上時間」看待
    let cur = start - (start % 60000) + 60000;               // 從下一分鐘開始找
    const fires = [];
    for (let i = 0; i < 366 * 24 * 60 && fires.length < 5; i++, cur += 60000) {
      if (matches(cron, new Date(cur))) fires.push(cur);
    }
    const off = OFFSETS[tz];
    const other = tz === "Asia/Taipei" ? "UTC" : "Asia/Taipei";     // 對照欄：另一個時區
    const rows = fires.map((wall, i) => {
      const instant = wall - off * 60000;                            // 轉成真正的時間點
      const shown = instant + OFFSETS[other] * 60000;
      const diff = tz !== "Asia/Taipei";                             // 沒寫時區＝UTC，台北要晚 8 小時
      return `<tr><td>第 ${i + 1} 次</td><td>${fmt(wall)}</td><td class="${diff ? "diff" : ""}">${fmt(shown)}</td></tr>`;
    }).join("");
    tbl.innerHTML =
      `<tr><th>觸發</th><th class="tz">排程時區（${tz}）</th><th>${other === "Asia/Taipei" ? "台北的人實際會看到" : "換算成 UTC"}</th></tr>` +
      (rows || `<tr><td colspan="3">一年內都不會觸發（檢查一下日與月的組合）</td></tr>`);
    msg.className = "msg";
    msg.textContent =
      `ScheduleDefinition(cron_schedule="${raw}", execution_timezone=${tz === "UTC" ? "None → UTC" : `"${tz}"`})`
      + `　→　從 ${startStr.replace("T", " ")} 起的接下來 5 次觸發`;
  }
  q.addEventListener("input", render);
  tzSel.addEventListener("change", render);
  t0.addEventListener("input", render);
  document.getElementById("cron-chips").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-q]");
    if (!b) return;
    q.value = b.dataset.q;
    render();
  });
  // 預設起算時刻＝使用者「現在」的整分，讓表格看起來就是接下來會發生的事
  (function initNow() {
    const now = new Date();
    const p = (n) => String(n).padStart(2, "0");
    t0.value = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}T${p(now.getHours())}:${p(now.getMinutes())}`;
  })();
  render();
})();
