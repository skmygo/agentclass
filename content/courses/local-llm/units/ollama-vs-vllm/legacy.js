/* 由 tools/migrate-legacy 從舊課 ollama-vs-vllm 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* hero：場景選擇器——點一個情境，亮出推薦引擎與一句理由 */
const SCENES = [
  ["筆電 / Mac 上自己玩模型", "oll", "裝了就跑，CPU 與 Apple Silicon 都吃得下——vLLM 天生 GPU-bound，離開 NVIDIA 卡就沒有舞台。"],
  ["Demo 給客戶，要常換模型", "oll", "多模型隨叫隨載，切換極方便；vLLM 一個實例綁一個模型，換模型要重啟。"],
  ["上課 / 會議現場示範", "oll", "指令簡單、環境穩，不容易在台上出包——這是「不出事」比「跑得快」重要的場合。"],
  ["顯卡只有 8GB", "oll", "GGUF 各種量化 ＋ CPU/GPU 混合是它的主場；vLLM 需要 VRAM 足夠才有得談。"],
  ["一天只問幾次，GPU 還要做別的", "oll", "閒置 5 分鐘自動卸載、把 VRAM 還你；代價是下一次要等約 8 秒的冷啟動。"],
  ["正式產品的後端 API", "vll", "高吞吐、OpenAI 相容、行為穩定可預測——啟動就預配好資源，不會突然去載模型。"],
  ["30 個人同時打同一台機器", "vll", "continuous batching 讓大家共用 GPU 而不是排隊；slot 制的位子數是啟動時就切死的。"],
  ["同一段長 system prompt 一直重送", "vll", "自動 prefix caching 跨請求重用相同的 block，TTFT 大降；slot 制只能在自己那格內找。"],
  ["KV cache 想存 SSD / 跨機器共享", "vll", "可以搭 LMCache、PD 分離把 prefill 與 decode 拆開——這條路 Ollama 沒有。"],
];

const chipsEl = document.getElementById("pick-chips");
const whyEl = document.getElementById("pick-why");
const engOll = document.getElementById("eng-oll");
const engVll = document.getElementById("eng-vll");

if (chipsEl) {
  SCENES.forEach(([label, who, why], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = label;
    b.addEventListener("click", () => {
      chipsEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
      b.classList.add("on");
      engOll.classList.toggle("win", who === "oll");
      engVll.classList.toggle("win", who === "vll");
      whyEl.className = "why " + who;
      whyEl.innerHTML =
        "<b>" + (who === "oll" ? "🍚 Ollama" : "🏭 vLLM") + "</b> — " + why;
    });
    chipsEl.appendChild(b);
  });
}
