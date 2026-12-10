/* 由 tools/migrate-legacy 從舊課 genai-tokens 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：真實 tokenizer 切片（資料來自 tiktoken o200k_base 實測，2026-08）═══
   「�」＝一個中文字被 byte-level BPE 剖成好幾塊，單塊解不回完整字元。 */
(function () {
  const SAMPLES = [
    { label: "英文句", text: "The quick brown fox jumps over the lazy dog.",
      pieces: ["The", " quick", " brown", " fox", " jumps", " over", " the", " lazy", " dog", "."],
      take: "44 個字元只切 <b>10 刀</b>——平均 4.4 個字元一塊。英文是 tokenizer 的主場。" },
    { label: "中文同義句", text: "敏捷的棕色狐狸跳過了那隻懶狗。",
      pieces: ["敏", "捷", "的", "�", "�", "色", "狐狸", "跳", "過", "了", "那", "�", "�", "�", "�", "狗", "。"],
      take: "同樣的意思，15 個字被切成 <b>17 塊</b>——紅色的「�」是一個中文字被剖成好幾塊 byte。<b>同內容中文多花約 70% token</b>＝多 70% 的錢與上下文。" },
    { label: "罕見長英文字", text: "internationalization",
      pieces: ["international", "ization"],
      take: "20 個字元只要 <b>2 塊</b>：這個詞夠常見，BPE 早就把它黏成大塊了。" },
    { label: "中文術語", text: "生成式人工智慧",
      pieces: ["生成", "式", "人工", "智慧"],
      take: "常見中文詞也會被黏成雙字塊（「生成」「人工」「智慧」）——<b>常見度決定刀工</b>，語言只是常見度的代理。" },
  ];
  const picks = document.getElementById("tok-picks");
  const chips = document.getElementById("tok-chips");
  const stat = document.getElementById("tok-stat");
  const src = document.getElementById("tok-src");
  if (!picks) return;
  let cur = 0;
  SAMPLES.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    b.textContent = s.label;
    b.addEventListener("click", () => { cur = i; render(); });
    picks.appendChild(b);
  });
  function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function render() {
    const s = SAMPLES[cur];
    picks.querySelectorAll(".pick").forEach((el, i) => el.classList.toggle("on", i === cur));
    chips.innerHTML = s.pieces.map((p) =>
      `<span class="chip${p === "�" ? " byte" : ""}">${esc(p)}</span>`).join("");
    stat.innerHTML = `「${esc(s.text)}」→ <b class="n">${s.pieces.length}</b> 個 token。 ${s.take}`;
    src.textContent = "實測：tiktoken o200k_base（GPT-4o／o 系列），2026-08。";
  }
  render();
})();
