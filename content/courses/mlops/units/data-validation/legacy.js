/* 由 tools/migrate-legacy 從舊課 data-validation 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：合約檢查機 ═══
   資料是 notebook 那份 500 筆假訂單的前 6 列；check 名稱、failure_case 的呈現方式
   全部取自 notebook 與 _spikes/spike_pandera_errors.py 的實測輸出（pandera 0.33.1）。
   驗證邏輯照 pandera 的 lazy 模式重現：欄位照 schema 宣告順序報，
   欄位不見時（改名）該欄的值檢查不執行，改由 DataFrameSchema 層的 column_in_dataframe 報。 */
(function () {
  const BASE = [
    { order_id: 0, customer: 51, amount: 581, country: "US" },
    { order_id: 1, customer: 38, amount: 2283, country: "US" },
    { order_id: 2, customer: 31, amount: 160, country: "US" },
    { order_id: 3, customer: 16, amount: 485, country: "US" },
    { order_id: 4, customer: 19, amount: 221, country: "TW" },
    { order_id: 5, customer: 3, amount: 908, country: "TW" },
  ];
  const COLS = ["order_id", "customer", "amount", "country"];
  // 每一格的循環：第 0 個永遠是乾淨值
  function variants(col, row, i) {
    if (col === "order_id") return [String(row.order_id), i === 0 ? "-1" : "0"];
    if (col === "customer") return [String(row.customer), "99"];
    if (col === "amount") return [String(row.amount), "-50", "NaN"];
    return [row.country, "XX"];
  }

  const state = BASE.map(() => ({ order_id: 0, customer: 0, amount: 0, country: 0 }));
  let renamed = false;

  const tbody = document.getElementById("dv-rows");
  const fcBody = document.getElementById("dv-fc");
  const verdict = document.getElementById("dv-verdict");
  const empty = document.getElementById("dv-none");
  const renameBtn = document.getElementById("dv-rename");

  function value(col, i) {
    return variants(col, BASE[i], i)[state[i][col]];
  }

  function failures() {
    const out = [];
    // order_id：先唯一性、再 >= 0（照 schema 宣告順序，一欄一欄報）
    const ids = BASE.map((_, i) => value("order_id", i));
    const dup = new Set(ids.filter((v, i) => ids.indexOf(v) !== i));
    ids.forEach((v, i) => {
      if (dup.has(v)) out.push(["Column", "order_id", "field_uniqueness", v, String(i)]);
    });
    ids.forEach((v, i) => {
      if (Number(v) < 0) out.push(["Column", "order_id", "greater_than_or_equal_to(0)", v, String(i)]);
    });
    BASE.forEach((_, i) => {
      const v = value("customer", i);
      if (Number(v) < 1 || Number(v) > 59) out.push(["Column", "customer", "in_range(1, 59)", v, String(i)]);
    });
    if (renamed) {
      // 欄位不見了：pandera 在 DataFrameSchema 這一層報，該欄的值檢查不會跑
      out.push(["DataFrameSchema", "None", "column_in_dataframe", "amount", "None"]);
    } else {
      BASE.forEach((_, i) => {
        if (value("amount", i) === "NaN") out.push(["Column", "amount", "not_nullable", "NaN", String(i)]);
      });
      BASE.forEach((_, i) => {
        const v = value("amount", i);
        if (v !== "NaN" && Number(v) <= 0) out.push(["Column", "amount", "greater_than(0)", Number(v).toFixed(1), String(i)]);
      });
    }
    BASE.forEach((_, i) => {
      const v = value("country", i);
      if (!["TW", "JP", "US"].includes(v)) out.push(["Column", "country", "isin(['TW', 'JP', 'US'])", v, String(i)]);
    });
    return out;
  }

  function render() {
    tbody.innerHTML = "";
    BASE.forEach((row, i) => {
      const tr = document.createElement("tr");
      COLS.forEach((col) => {
        const td = document.createElement("td");
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = value(col, i);
        if (state[i][col] !== 0) b.classList.add("bad");
        if (col === "amount" && renamed) b.classList.add("bad");
        b.addEventListener("click", () => {
          const n = variants(col, row, i).length;
          state[i][col] = (state[i][col] + 1) % n;
          render();
        });
        td.appendChild(b);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    renameBtn.textContent = renamed ? "total" : "amount";
    renameBtn.classList.toggle("bad", renamed);

    const fails = failures();
    fcBody.innerHTML = "";
    fails.forEach((f) => {
      const tr = document.createElement("tr");
      f.forEach((cell, k) => {
        const td = document.createElement("td");
        td.textContent = cell;
        if (k === 0 || k === 1) td.className = "ctx";
        if (k === 2) td.className = "chk";
        tr.appendChild(td);
      });
      fcBody.appendChild(tr);
    });
    empty.textContent = fails.length ? "" : "failure_cases 是空的。";
    empty.style.display = fails.length ? "none" : "block";
    fcBody.parentElement.style.display = fails.length ? "" : "none";

    if (fails.length) {
      verdict.className = "dv-verdict block";
      verdict.innerHTML =
        "⛔ <b>擋下</b>：" + fails.length + " 筆違約——" +
        "<code>validate(df, lazy=True)</code> 拋 <code>SchemaErrors</code>，管線在這裡停住，下游一步都不跑。";
    } else {
      verdict.className = "dv-verdict pass";
      verdict.innerHTML = "✅ <b>放行</b>：6 列全部符合合約，<code>validate()</code> 把資料原樣回傳，下游可以開始跑。";
    }
  }

  renameBtn.addEventListener("click", () => {
    renamed = !renamed;
    render();
  });
  document.getElementById("dv-reset").addEventListener("click", () => {
    state.forEach((s) => COLS.forEach((c) => (s[c] = 0)));
    renamed = false;
    render();
  });
  render();
})();
