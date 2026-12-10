/* 由 tools/migrate-legacy 從舊課 genai-vibecoding 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero：同一份第一版、五種下一步的重播機 ═══
   HERO＝實測紀錄（spike_genai_vibecoding*.py 錄製、_pack.py 注入；不要手改） */
const HERO = {"prompt": "寫一個 Python 函式 round_half_up(x: float) -> int：把 x 四捨五入成整數。", "name": "round_half_up", "nb": 3, "run": 4, "model": "qwen3.5-2b", "temperature": 0.7, "date": "2026-09-24", "branches": {"reroll": [{"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": false, "fb": null}, {"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": true, "fb": null}, {"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": true, "fb": null}, {"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": true, "fb": null}], "bare": [{"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": false, "fb": "測試沒有全部通過，請修正程式後重新輸出完整程式碼。"}, {"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": true, "fb": "測試沒有全部通過，請修正程式後重新輸出完整程式碼。"}, {"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": true, "fb": "測試沒有全部通過，請修正程式後重新輸出完整程式碼。"}, {"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": true, "fb": null}], "full": [{"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": false, "fb": "我跑了測試，結果如下。請根據失敗訊息修正程式，重新輸出完整程式碼。\n```\n.....FF                                                                  [100%]\n=================================== FAILURES ===================================\n_________________________________ test_edge_3 __________________________________\ntest_solution.py:20: in test_edge_3\n    assert round_half_up(-2.5) == -3\nE   assert -2 == -3\nE    +  where -2 = round_half_up(-2.5)\n_________________________________ test_edge_4 __________________________________\ntest_solution.py:23: in test_edge_4\n    assert round_half_up(-1.6) == -2\nE   assert -1 == -2\nE    +  where -1 = round_half_up(-1.6)\n=========================== short test summary info ============================\nFAILED test_solution.py::test_edge_3 - assert -2 == -3\n…（以下略）"}, {"code": "def round_half_up(x: float) -> int:\n    if x >= 0:\n        return int(x + 0.5)\n    else:\n        return int(x - 0.5)", "bits": [1, 1, 1, 1, 1, 1, 1], "same": false, "fb": null}], "hint": [{"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": false, "fb": "我跑了測試，結果如下。請根據失敗訊息修正程式，重新輸出完整程式碼。\n```\n.....FF                                                                  [100%]\n=================================== FAILURES ===================================\n_________________________________ test_edge_3 __________________________________\ntest_solution.py:20: in test_edge_3\n    assert round_half_up(-2.5) == -3\nE   assert -2 == -3\nE    +  where -2 = round_half_up(-2.5)\n_________________________________ test_edge_4 __________________________________\ntest_solution.py:23: in test_edge_4\n    assert round_half_up(-1.6) == -2\nE   assert -1 == -2\nE    +  where -1 = round_half_up(-1.6)\n=========================== short test summary info ============================\nFAILED test_solution.py::test_edge_3 - assert -2 == -3\n…（以下略）"}, {"code": "def round_half_up(x: float) -> int:\n    if x >= 0:\n        return int(x + 0.5)\n    else:\n        return int(x - 0.5)", "bits": [1, 1, 1, 1, 1, 1, 1], "same": false, "fb": null}], "weak": [{"code": "def round_half_up(x: float) -> int:\n    return int(x + 0.5)", "bits": [1, 1, 1, 1, 1, 0, 0], "same": false, "fb": null}]}};
(function () {
  if (!HERO) return;
  const COND = [
    { k: "bare", label: "只說「不對，再修」", c: "#9AA7AE" },
    { k: "full", label: "貼回錯誤原文", c: "var(--c3)" },
    { k: "hint", label: "錯誤＋你的一句診斷", c: "var(--c1)" },
    { k: "reroll", label: "開新對話重抽", c: "var(--c4)" },
    { k: "weak", label: "只有基本測試", c: "var(--cut)" },
  ].filter((x) => HERO.branches[x.k]);
  const VERDICT = {
    bare: "它沒拿到任何新資訊，最省事的回應就是把同一份再交一次。",
    full: "錯誤原文裡寫著 assert -2 == -3——這一次它讀懂了（8 次重跑裡有 3 次）。",
    hint: "加一句「負數要遠離 0 進位」，第 2 版就改對（8 次重跑 8 次都改對）。",
    reroll: "開新對話重抽也沒用：這不是運氣問題，是模型的系統性誤解（24 次重抽全是同一行）。",
  };
  const picks = document.getElementById("loop-picks");
  const stage = document.getElementById("loop-stage");
  const next = document.getElementById("loop-next");
  const reset = document.getElementById("loop-reset");
  const pos = document.getElementById("loop-pos");
  if (!picks) return;
  document.getElementById("loop-need").innerHTML = "<b>一句話需求：</b>" + esc(HERO.prompt);
  document.getElementById("loop-src").textContent =
    `實測紀錄：${HERO.model}、temperature ${HERO.temperature}、${HERO.date}（第 ${HERO.run + 1} 次重跑）。每一版都在沙盒裡跑過 pytest；其他重跑在實驗場 2️⃣ 都看得到。`;
  let cur = 0, shown = 1;
  COND.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    b.style.setProperty("--tc", m.c);
    b.textContent = m.label;
    b.addEventListener("click", () => { cur = i; shown = 1; render(); });
    picks.appendChild(b);
  });
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function steps(m) { return HERO.branches[m.k].length + (m.k === "weak" ? 1 : 0); }
  function dots(bits, hideEdge) {
    let s = '<span class="dots">';
    bits.forEach((ok, i) => {
      if (i === HERO.nb) s += '<span class="gap"></span>';
      const kind = i < HERO.nb ? "b" : "e";
      const st = kind === "e" && hideEdge ? "q" : (ok ? "y" : "n");
      s += `<span class="dot ${kind} ${st}"></span>`;
    });
    return s + "</span>";
  }
  function render() {
    const m = COND[cur];
    const rows = HERO.branches[m.k];
    const weak = m.k === "weak";
    const reveal = weak && shown > rows.length;
    picks.querySelectorAll(".pick").forEach((el, i) => el.classList.toggle("on", i === cur));
    let html = "";
    rows.slice(0, Math.min(shown, rows.length)).forEach((r, i) => {
      const all = r.bits.every(Boolean);
      const hide = weak && !reveal;
      const nbOk = r.bits.slice(0, HERO.nb).filter(Boolean).length;
      const neOk = r.bits.slice(HERO.nb).filter(Boolean).length;
      const tag = all ? "✅ 完整測試全過" :
        (hide ? `基本 ${nbOk}/${HERO.nb} ✅（邊界測試 AI 看不到）` :
         `❌ 基本 ${nbOk}/${HERO.nb}、邊界 ${neOk}/${r.bits.length - HERO.nb}`);
      html += `<div class="ver${all ? " ok" : ""}"><div class="hd">第 ${i + 1} 版 ${dots(r.bits, hide)} <span>${tag}</span></div>`;
      if (i > 0 && r.same) {
        html += `<div class="same">${m.k === "reroll" ? "↺ 開新對話重抽，抽到的還是一字不差的同一份" : "↺ 跟上一版一字不差"}</div>`;
      } else {
        html += `<pre>${esc(r.code)}</pre>`;
      }
      if (i + 1 < Math.min(shown, rows.length)) {
        if (r.fb) html += `<div class="lbl">AI 接著收到：</div><pre class="fb">${esc(r.fb)}</pre>`;
        else if (m.k === "reroll") html += '<div class="lbl">（沒有回饋：開新對話，同一句需求再生成一次）</div>';
      }
      html += "</div>";
    });
    if (weak && shown === rows.length) {
      html += '<div class="verdict" style="--tc:var(--cut)">AI 看得到的測試全綠，迴圈停了。按「下一步」揭曉它看不到的邊界測試。</div>';
    } else if (shown === steps(m)) {
      const last = rows[rows.length - 1];
      let v;
      if (weak) v = "空心的邊界測試是紅的：負數全錯。在 AI 眼裡它早就「做完了」——8 次重跑，8 次都停在這裡。";
      else v = (last.bits.every(Boolean) ? `第 ${rows.length} 版全過。` : `試了 ${rows.length} 版，還是沒過。`) + (VERDICT[m.k] || "");
      html += `<div class="verdict" style="--tc:${m.c}">${v}</div>`;
    }
    stage.innerHTML = html;
    next.disabled = shown >= steps(m);
    pos.textContent = `${shown} / ${steps(m)}`;
  }
  next.addEventListener("click", () => { shown = Math.min(shown + 1, steps(COND[cur])); render(); });
  reset.addEventListener("click", () => { shown = 1; render(); });
  render();
})();
