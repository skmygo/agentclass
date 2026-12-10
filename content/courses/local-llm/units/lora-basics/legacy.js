/* 由 tools/migrate-legacy 從舊課 lora-basics 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：拉 r 看便利貼縮多小、拉 α 看力道 ═══ */
(function () {
  const D = 4096;
  const RANKS = [1, 2, 4, 8, 16, 32, 64];
  const svgNS = "http://www.w3.org/2000/svg";
  const rIn = document.getElementById("lora-r");
  const aIn = document.getElementById("lora-a");
  const bRect = document.getElementById("lora-b");
  const aRect = document.getElementById("lora-a-rect");
  const bLab = document.getElementById("lora-b-lab");
  const aLab = document.getElementById("lora-a-lab");
  const mulT = document.getElementById("lora-mul");
  const capT = document.getElementById("lora-cap");
  const verdict = document.getElementById("lora-verdict");
  if (!rIn || !bRect) return;

  const fmt = (n) => n.toLocaleString("en-US");
  const BOX = 150, TOP = 30, BX = 228;

  function render() {
    const r = RANKS[+rIn.value];
    const alpha = +aIn.value;
    const size = Math.max(4, (BOX * r) / 64);
    const full = D * D;
    const lora = 2 * D * r;
    const scale = alpha / r;

    // B 是 d×r（細長），A 是 r×d（扁寬）
    bRect.setAttribute("x", BX);
    bRect.setAttribute("width", size);
    bLab.setAttribute("x", BX + size / 2);
    const mulX = BX + size + 13;
    mulT.setAttribute("x", mulX);
    const ax = mulX + 13;
    aRect.setAttribute("x", ax);
    aRect.setAttribute("width", BOX);
    aRect.setAttribute("y", TOP + (BOX - size) / 2);
    aRect.setAttribute("height", size);
    aLab.setAttribute("x", ax + BOX / 2);
    capT.setAttribute("x", (BX + ax + BOX) / 2);

    // 便利貼的濃度＝更新力道 α/r（純視覺提示）
    const ink = Math.max(0.22, Math.min(1, 0.22 + scale / 3));
    bRect.setAttribute("fill-opacity", ink);
    aRect.setAttribute("fill-opacity", ink);

    verdict.innerHTML =
      "r = <b>" + r + "</b>：只訓練 <b>" + fmt(lora) + "</b> 個參數，" +
      "整個 W 是 <b>" + fmt(full) + "</b> 個 —— 小 <b>" + Math.round(full / lora) + "</b> 倍<br>" +
      "α = <b>" + alpha + "</b> → 縮放係數 α/r = <span class='hot'><b>" + scale.toFixed(2) +
      "</b></span>（α 越大越強、r 越小越強）";
  }
  rIn.addEventListener("input", render);
  aIn.addEventListener("input", render);
  render();
})();
