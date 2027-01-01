/* 由 tools/migrate-legacy 從舊課 ollama-vs-vllm 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* hero：場景選擇器——點一個情境，亮出推薦引擎與一句理由 */
const SCENES = [
  ["筆電 / Mac 上自己玩模型", "oll", "裝了就跑，沒有獨立顯卡的電腦、或 Apple 自家晶片的 Mac 都吃得下——vLLM 天生綁顯卡，離開 NVIDIA 顯卡就沒有舞台。"],
  ["Demo 給客戶，要常換模型", "oll", "多模型隨叫隨載，切換極方便；vLLM 一次啟動只綁一個模型，換模型要重啟。"],
  ["上課 / 會議現場示範", "oll", "指令簡單、環境穩，不容易在台上出包——這是「不出事」比「跑得快」重要的場合。"],
  ["顯卡只有 8GB", "oll", "壓縮過的小模型、顯卡放不下就讓電腦本身分擔，是它的主場；vLLM 要顯卡記憶體夠大才有得談。"],
  ["一天只問幾次，顯卡還要做別的", "oll", "閒置 5 分鐘自動卸載、把顯卡記憶體還你；代價是下一次要等約 8 秒重新載入。"],
  ["正式產品的後端 API", "vll", "能同時處理大量請求、行為穩定可預測——啟動就把資源佔好，不會突然去載模型。"],
  ["30 個人同時打同一台機器", "vll", "新請求隨到隨插進來一起算，大家共用顯卡而不是排隊；Ollama 的位子數是啟動時就切死的。"],
  ["同一段很長的開頭說明一直重送", "vll", "所有請求共用同一段開頭、只算一次，第一個字出來得快很多；Ollama 只能在同一個位子裡共用。"],
  ["想把模型的筆記存到硬碟 / 分給別台機器", "vll", "vLLM 可以加外掛把它搬到硬碟或別台機器——這條路 Ollama 沒有。"],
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
