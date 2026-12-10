/* 由 tools/migrate-legacy 從舊課 feature-store 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：時間旅行 join ═══
   時間軸上的每一個數字都是 notebook 實測資料裡「客戶 7」的每日快照（Feast 0.66）：
   他的上游管線在第 4–6 天壞掉，所以那三天沒有列。
   規則與 notebook 一致：事件發生在第 d 天的中午，point-in-time 拿「≤ 事件時間」最後一筆快照，
   ttl=3 天到期時 Feast 把整列丟掉（不是 NaN）。 */
(function () {
  const SNAP = [
    { d: 0, n: 10, r: 0.1253 },
    { d: 1, n: 10, r: 0.1081 },
    { d: 2, n: 9, r: 0.1190 },
    { d: 3, n: 9, r: 0.1183 },
    { d: 4, n: null, r: null },
    { d: 5, n: null, r: null },
    { d: 6, n: null, r: null },
    { d: 7, n: 4, r: 0.1793 },
    { d: 8, n: 4, r: 0.2074 },
    { d: 9, n: 3, r: 0.2041 },
  ];
  const LATEST = SNAP[9];

  const tl = document.getElementById("fs-tl");
  const slider = document.getElementById("fs-day");
  const dayout = document.getElementById("fs-dayout");
  const ttlBox = document.getElementById("fs-ttl");
  const pitBox = document.getElementById("fs-pit");
  const leakBox = document.getElementById("fs-leak");
  const verdict = document.getElementById("fs-verdict");

  SNAP.forEach((s) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cell" + (s.n === null ? " none" : "");
    b.dataset.d = s.d;
    b.innerHTML = `<b>${s.n === null ? "—" : s.n}</b><i>d${s.d}</i>`;
    b.title = s.n === null ? `第 ${s.d} 天：上游沒有資料` : `第 ${s.d} 天：${s.n} 筆訂單、退貨率 ${s.r}`;
    if (s.d > 0) b.addEventListener("click", () => { slider.value = String(s.d); render(); });
    tl.appendChild(b);
  });

  const kv = (s) =>
    `<em>n_orders_30d</em> <b>${s.n}</b><br><em>return_rate</em> <b>${s.r.toFixed(4)}</b>`;

  function render() {
    const day = Number(slider.value);
    dayout.textContent = `第 ${day} 天`;
    // 事件在當天中午：point-in-time 拿「≤ 事件時間」最後一筆
    let pick = null;
    for (let i = day; i >= 0; i--) if (SNAP[i].n !== null) { pick = SNAP[i]; break; }
    const ageDays = day - pick.d + 0.5;
    const expired = ttlBox.checked && ageDays > 3;

    tl.querySelectorAll(".cell").forEach((c) => {
      const d = Number(c.dataset.d);
      c.classList.toggle("now", d === day);
      c.classList.toggle("pick", d === pick.d && !expired);
      c.classList.toggle("gone", d === pick.d && expired);
      c.classList.toggle("leak", d === 9 && day !== 9);
    });

    if (expired) {
      pitBox.innerHTML =
        `<em>整列被丟掉</em><br><b style="color:var(--cut)">沒有這筆訓練樣本</b>` +
        `<br><em>最近的快照是 ${ageDays} 天前</em>`;
    } else {
      pitBox.innerHTML = kv(pick) + `<br><em>快照來自 d${pick.d}（${ageDays} 天前）</em>`;
    }
    leakBox.innerHTML = kv(LATEST) + `<br><em>快照來自 d9（事件之後 ${9 - day} 天）</em>`;

    if (day === 9) {
      verdict.innerHTML =
        "事件就發生在今天，兩邊當然一樣——<b>洩漏只發生在「過去的事件」上</b>，而訓練資料裡幾乎全部都是過去的事件。";
    } else if (expired) {
      verdict.innerHTML =
        `這位客戶最近一筆快照已經 ${ageDays} 天沒更新，超過 <b>ttl 3 天</b>：` +
        "point-in-time 誠實地說「這一刻我不知道」，Feast 直接把整列拿掉；" +
        "而「拿最新一筆」照樣給得出一個漂亮的數字——<b>它永遠給得出答案，這正是它危險的地方</b>。";
    } else {
      const dn = LATEST.n - pick.n;
      const dr = LATEST.r - pick.r;
      verdict.innerHTML =
        `同一筆訓練樣本，兩種 join 差 <b>${dn > 0 ? "+" : ""}${dn} 筆訂單</b>、` +
        `<b>退貨率 ${dr > 0 ? "+" : ""}${dr.toFixed(4)}</b>——` +
        `「拿最新一筆」那組數字是事件之後 ${9 - day} 天才算出來的，模型上線時永遠拿不到。`;
    }
  }

  slider.addEventListener("input", render);
  ttlBox.addEventListener("change", render);
  render();
})();
