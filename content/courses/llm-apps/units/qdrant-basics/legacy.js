/* 由 tools/migrate-legacy 從舊課 qdrant-basics 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：口味空間的最近鄰（純 JS，跟 notebook 同一組資料）═══ */
(function () {
  const DISHES = [
    ["珍珠奶茶", [0.90, 0.10, 0.00], "drink"], ["檸檬紅茶", [0.50, 0.80, 0.00], "drink"],
    ["蜂蜜檸檬", [0.80, 0.60, 0.00], "drink"], ["焦糖布丁", [0.95, 0.05, 0.00], "dessert"],
    ["糖醋排骨", [0.70, 0.60, 0.10], "food"], ["泰式酸辣湯", [0.20, 0.80, 0.70], "food"],
    ["酸辣粉", [0.10, 0.70, 0.80], "food"], ["麻辣鍋", [0.10, 0.20, 0.95], "food"],
  ];
  const svg = document.getElementById("vq-svg");
  const ids = ["sw", "so", "sp"].map(k => document.getElementById("vq-" + k));
  const vals = ["sw", "so", "sp"].map(k => document.getElementById("vq-" + k + "-v"));
  const drink = document.getElementById("vq-drink");
  const top = document.getElementById("vq-top");
  const X = v => 40 + v * 440, Y = v => 270 - v * 240;
  const cos = (a, b) => { const d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; const na = Math.hypot(...a), nb = Math.hypot(...b); return na && nb ? d / (na * nb) : 0; };
  function render() {
    const q = ids.map(i => +i.value);
    vals.forEach((el, i) => el.textContent = q[i].toFixed(2));
    const pool = DISHES.map((d, i) => ({ i, name: d[0], v: d[1], kind: d[2], s: cos(q, d[1]) }))
      .filter(d => !drink.checked || d.kind === "drink").sort((a, b) => b.s - a.s).slice(0, 3);
    const hit = new Set(pool.map(p => p.i));
    let out = `<line class="axis" x1="40" y1="270" x2="490" y2="270"/><line class="axis" x1="40" y1="270" x2="40" y2="20"/>
      <text x="480" y="290" text-anchor="end">sweet →</text><text x="10" y="24">sour ↑</text>
      <text x="300" y="16" text-anchor="middle" style="font-size:10.5px;fill:var(--ink-soft)">circle size = spicy · orange = top-3 by cosine</text>`;
    pool.forEach(p => { out += `<line class="link" x1="${X(q[0])}" y1="${Y(q[1])}" x2="${X(p.v[0])}" y2="${Y(p.v[1])}"/>`; });
    DISHES.forEach((d, i) => {
      const dim = drink.checked && d[2] !== "drink";
      out += `<circle class="dish ${hit.has(i) ? "hit" : ""} ${dim ? "dim" : ""}" cx="${X(d[1][0])}" cy="${Y(d[1][1])}" r="${6 + d[1][2] * 12}"/>
        <text x="${X(d[1][0]) + 10}" y="${Y(d[1][1]) - 8}" ${dim ? 'opacity=".35"' : ""}>${d[0]}</text>`;
    });
    out += `<circle class="q" cx="${X(q[0])}" cy="${Y(q[1])}" r="7"/><text x="${X(q[0]) + 10}" y="${Y(q[1]) + 16}" style="fill:var(--c1);font-weight:800">query</text>`;
    svg.innerHTML = out;
    top.innerHTML = pool.map((p, k) => `<span>#${k + 1} ${p.name} ${p.s.toFixed(3)}</span>`).join("");
  }
  ids.forEach(i => i.addEventListener("input", render));
  drink.addEventListener("change", render);
  render();
})();
