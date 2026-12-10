/* 由 tools/migrate-legacy 從舊課 mlflow-tracing 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：trace 瀏覽器 ═══
   六條 trace（3 個問題 × 2 版 prompt）全部是 notebook 第 9️⃣ 節的實測紀錄：
   MLflow 3.15.2、假 LLM（不打真模型）、trace id／tags／每個 span 的 inputs 與 outputs 都是原文。
   毫秒是單次量測；retrieve 20 ms、llm 50 ms 是課程刻意加上的模擬延遲。 */
(function () {
  const T = {
    "退貨要多久內？|v1": {
      id: "tr-7da28426ff7cf4f1b7c0…", ms: 150, topic: "退貨", link: '[{"name": "support-answer", "version": "1"}]',
      spans: [
        { n: "answer_v", t: "CHAIN", ms: 150.3, root: true, at: '{"n_docs": 1, "prompt_version": 1}',
          i: '{"question": "退貨要多久內？", "uri": "prompts:/support-answer/1"}',
          o: '"退貨期限為 7 天，商品需保留原包裝與吊牌。"' },
        { n: "retrieve", t: "RETRIEVER", ms: 20.4,
          i: '{"question": "退貨要多久內？"}',
          o: '[{"doc": "退貨", "text": "退貨期限為 7 天，商品需保留原包裝與吊牌。"}]' },
        { n: "llm_v", t: "LLM", ms: 50.4,
          i: '{"prompt": "你是客服。只根據資料回答。\n資料：退貨期限為 7 天，商品需保留原包裝與吊牌。\n問題：退貨要多久內？"}',
          o: '{"content": "退貨期限為 7 天，商品需保留原包裝與吊牌。",\n "usage": {"prompt_tokens": 50, "completion_tokens": 22}}' },
      ],
      ok: true, say: "檢索命中了「退貨」這份文件，模型照著資料回答——這一條沒問題。（總計 150 ms 偏高是第一次呼叫的暖機成本。）",
    },
    "退貨要多久內？|v2": {
      id: "tr-c1031b79bfe0c6d8c1a4…", ms: 84, topic: "退貨", link: '[{"name": "support-answer", "version": "2"}]',
      spans: [
        { n: "answer_v", t: "CHAIN", ms: 84.9, root: true, at: '{"n_docs": 1, "prompt_version": 2}',
          i: '{"question": "退貨要多久內？", "uri": "prompts:/support-answer@production"}',
          o: '"您好，退貨期限為 7 天，商品需保留原包裝與吊牌。"' },
        { n: "retrieve", t: "RETRIEVER", ms: 20.3,
          i: '{"question": "退貨要多久內？"}',
          o: '[{"doc": "退貨", "text": "退貨期限為 7 天，商品需保留原包裝與吊牌。"}]' },
        { n: "llm_v", t: "LLM", ms: 50.5,
          i: '{"prompt": "你是客服，語氣親切：每則回答都以「您好，」開頭。\n只根據資料回答；資料是空的就回「手冊裡沒有寫。」，不要自己猜。\n資料：退貨期限為 7 天，商品需保留原包裝與吊牌。\n問題：退貨要多久內？"}',
          o: '{"content": "您好，退貨期限為 7 天，商品需保留原包裝與吊牌。",\n "usage": {"prompt_tokens": 93, "completion_tokens": 25}}' },
      ],
      ok: true, say: "同一份文件、同一個模型，只有開頭多了問候語——差別全在 LLM span 的 prompt 那一段。",
    },
    "運費怎麼算？|v1": {
      id: "tr-a8fd88d0b26acc7cae31…", ms: 71, topic: "運費", link: '[{"name": "support-answer", "version": "1"}]',
      spans: [
        { n: "answer_v", t: "CHAIN", ms: 71.6, root: true, at: '{"n_docs": 1, "prompt_version": 1}',
          i: '{"question": "運費怎麼算？", "uri": "prompts:/support-answer/1"}',
          o: '"單筆滿 1000 元免運，未滿運費 80 元。"' },
        { n: "retrieve", t: "RETRIEVER", ms: 20.3,
          i: '{"question": "運費怎麼算？"}',
          o: '[{"doc": "運費", "text": "單筆滿 1000 元免運，未滿運費 80 元。"}]' },
        { n: "llm_v", t: "LLM", ms: 50.3,
          i: '{"prompt": "你是客服。只根據資料回答。\n資料：單筆滿 1000 元免運，未滿運費 80 元。\n問題：運費怎麼算？"}',
          o: '{"content": "單筆滿 1000 元免運，未滿運費 80 元。",\n "usage": {"prompt_tokens": 50, "completion_tokens": 23}}' },
      ],
      ok: true, say: "71 毫秒裡有 50 毫秒在等模型（70%）——延遲的大頭幾乎永遠在 LLM span 上。",
    },
    "運費怎麼算？|v2": {
      id: "tr-bd223f6b62ff02135106…", ms: 71, topic: "運費", link: '[{"name": "support-answer", "version": "2"}]',
      spans: [
        { n: "answer_v", t: "CHAIN", ms: 71.9, root: true, at: '{"n_docs": 1, "prompt_version": 2}',
          i: '{"question": "運費怎麼算？", "uri": "prompts:/support-answer@production"}',
          o: '"您好，單筆滿 1000 元免運，未滿運費 80 元。"' },
        { n: "retrieve", t: "RETRIEVER", ms: 20.3,
          i: '{"question": "運費怎麼算？"}',
          o: '[{"doc": "運費", "text": "單筆滿 1000 元免運，未滿運費 80 元。"}]' },
        { n: "llm_v", t: "LLM", ms: 50.4,
          i: '{"prompt": "你是客服，語氣親切：每則回答都以「您好，」開頭。\n只根據資料回答；資料是空的就回「手冊裡沒有寫。」，不要自己猜。\n資料：單筆滿 1000 元免運，未滿運費 80 元。\n問題：運費怎麼算？"}',
          o: '{"content": "您好，單筆滿 1000 元免運，未滿運費 80 元。",\n "usage": {"prompt_tokens": 93, "completion_tokens": 26}}' },
      ],
      ok: true, say: "prompt 長了（prompt_tokens 從 50 變 93），答案多了問候語，耗時幾乎沒差——這就是換版之後該確認的事。",
    },
    "可以分期嗎？|v1": {
      id: "tr-acf3676db215ca1389d7…", ms: 73, topic: "none", link: '[{"name": "support-answer", "version": "1"}]',
      spans: [
        { n: "answer_v", t: "CHAIN", ms: 72.7, root: true, at: '{"n_docs": 0, "prompt_version": 1}',
          i: '{"question": "可以分期嗎？", "uri": "prompts:/support-answer/1"}',
          o: '"可以分期，通常提供 3 期與 6 期免利息。"' },
        { n: "retrieve", t: "RETRIEVER", ms: 21.1,
          i: '{"question": "可以分期嗎？"}',
          o: "[]" },
        { n: "llm_v", t: "LLM", ms: 50.4,
          i: '{"prompt": "你是客服。只根據資料回答。\n資料：\n問題：可以分期嗎？"}',
          o: '{"content": "可以分期，通常提供 3 期與 6 期免利息。",\n "usage": {"prompt_tokens": 27, "completion_tokens": 22}}' },
      ],
      ok: false, say: "真相：retrieve 回 []、prompt 裡「資料：」後面是空的——知識庫根本沒有分期這條，模型自己編了。不是模型壞掉，是 prompt 沒說「查不到就閉嘴」。",
    },
    "可以分期嗎？|v2": {
      id: "tr-ee55ab999c913b64c5f9…", ms: 92, topic: "none", link: '[{"name": "support-answer", "version": "2"}]',
      spans: [
        { n: "answer_v", t: "CHAIN", ms: 92.3, root: true, at: '{"n_docs": 0, "prompt_version": 2}',
          i: '{"question": "可以分期嗎？", "uri": "prompts:/support-answer@production"}',
          o: '"您好，手冊裡沒有寫。"' },
        { n: "retrieve", t: "RETRIEVER", ms: 40.6,
          i: '{"question": "可以分期嗎？"}',
          o: "[]" },
        { n: "llm_v", t: "LLM", ms: 50.4,
          i: '{"prompt": "你是客服，語氣親切：每則回答都以「您好，」開頭。\n只根據資料回答；資料是空的就回「手冊裡沒有寫。」，不要自己猜。\n資料：\n問題：可以分期嗎？"}',
          o: '{"content": "您好，手冊裡沒有寫。",\n "usage": {"prompt_tokens": 70, "completion_tokens": 10}}' },
      ],
      ok: true, say: "檢索一樣沒撈到（retrieve 還是 []），但 prompt 多了一句「資料是空的就回手冊裡沒有寫，不要自己猜」——幻覺就沒了。改的是 prompt，不是模型。",
    },
  };

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const demo = document.getElementById("tr-demo");
  const hd = document.getElementById("tr-hd");
  const tree = document.getElementById("tr-tree");
  const verdict = document.getElementById("tr-verdict");
  let q = "可以分期嗎？", v = "v1", open = -1;

  function render() {
    const t = T[q + "|" + v];
    hd.innerHTML =
      `<b>${esc(t.id)}</b>　state=<b>OK</b>　總計 <b>${t.ms} ms</b><br>` +
      `tags: {'prompt_ver': '${v}', 'topic': '${esc(t.topic)}',<br>` +
      `&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'mlflow.linkedPrompts': '${esc(t.link)}'}`;
    const widest = Math.max.apply(null, t.spans.map((s) => s.ms));
    tree.innerHTML = t.spans
      .map((s, i) => {
        const w = Math.max(3, (s.ms / widest) * 100);
        const branch = s.root ? "" : (i === t.spans.length - 1 ? "└─ " : "├─ ");
        const io =
          (s.at ? `<span class="k">ATTRIBUTES</span><pre>${esc(s.at)}</pre>` : "") +
          `<span class="k">INPUTS</span><pre>${esc(s.i)}</pre>` +
          `<span class="k">OUTPUTS</span><pre>${esc(s.o)}</pre>`;
        return (
          `<div class="sp${s.root ? "" : " kid"}${open === i ? " open" : ""}" data-i="${i}">` +
          `<div class="sp-h"><span class="nm">${branch}${esc(s.n)}</span>` +
          `<span class="ty ${s.t}">${s.t}</span>` +
          `<span class="track"><i class="${s.t}" style="width:${w.toFixed(0)}%"></i></span>` +
          `<span class="ms">${s.ms.toFixed(1)} ms</span></div>` +
          `<div class="sp-io">${io}</div></div>`
        );
      })
      .join("");
    verdict.className = "verdict" + (t.ok ? "" : " bad");
    verdict.textContent = t.say;
    tree.querySelectorAll(".sp").forEach((el) =>
      el.addEventListener("click", () => {
        const i = Number(el.dataset.i);
        open = open === i ? -1 : i;
        render();
      })
    );
  }
  document.querySelectorAll("#tr-qs button").forEach((b) =>
    b.addEventListener("click", () => {
      q = b.dataset.q;
      open = -1;
      document.querySelectorAll("#tr-qs button").forEach((x) => x.classList.toggle("on", x === b));
      render();
    })
  );
  document.querySelectorAll("#tr-vs button").forEach((b) =>
    b.addEventListener("click", () => {
      v = b.dataset.v;
      open = -1;
      document.querySelectorAll("#tr-vs button").forEach((x) => x.classList.toggle("on", x === b));
      render();
    })
  );
  render();
})();
