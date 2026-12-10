/* 由 tools/migrate-legacy 從舊課 model-serving 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：/invocations 請求模擬器 ═══
   狀態碼、回應 JSON、錯誤原文全部來自 notebook 與 _spikes/spike_model_serving_errors.py 的實測輸出
   （MLflow 3.15.2，churn-clf@champion＝RandomForest depth 8，pyfunc_predict_fn="predict_proba"）。 */
(function () {
  const OK = '{"predictions": [[0.2540043554069071, 0.7459956445930929],\n                 [0.9286023928020734, 0.07139760719792652]]}';
  const REQ = {
    split:
      'POST /invocations\n{"dataframe_split": {\n   "columns": ["f0", "f1", ..., "f11"],\n   "data": [[-0.4894, 0.0410, ...],\n            [-1.0730, 1.3642, ...]]\n}}',
    records:
      'POST /invocations\n{"dataframe_records": [\n   {"f0": -0.4894, "f1": 0.0410, ..., "f11": 0.4817},\n   {"f0": -1.0730, "f1": 1.3642, ..., "f11": -0.5279}\n]}',
    instances:
      'POST /invocations\n{"instances": [\n   [-0.4894, 0.0410, ..., 0.4817],\n   [-1.0730, 1.3642, ..., -0.5279]\n]}',
    missing:
      'POST /invocations\n{"dataframe_records": [\n   {"f0": -0.4894, ..., "f10": 1.4862}     // 少了 f11\n]}',
    raw:
      'POST /invocations\n[\n   {"f0": -0.4894, "f1": 0.0410, ..., "f11": 0.4817}\n]                                        // 沒有信封',
  };
  const RES = {
    split: [200, OK],
    records: [200, OK],
    instances: [400, '{"error_code": "INVALID_PARAMETER_VALUE", "message": "Failed to predict data\n \'[[-0.48941625  0.04104379 ... 0.48166258]]\'. \\nError: Failed to enforce schema of\n data \'[[...]]\' with schema \'[\'f0\': double (required), \'f1\': double (required),\n ... \'f11\': double (required)]\'"}'],
    missing: [400, '{"error_code": "INVALID_PARAMETER_VALUE", "message": "Failed to predict data ...\n \\nError: Failed to enforce schema of data ... with schema \'[\'f0\': double (required),\n ... \'f11\': double (required)]\'. Error: Model is missing inputs [\'f11\'].",\n "sqlstate": "KAM01", "error_class": "SCHEMA_ENFORCEMENT_FAILED"}'],
    raw: [400, '{"error_code": "BAD_REQUEST", "message": "Invalid input. The input must be a JSON\n dictionary with exactly one of the input fields {\'dataframe_split\', \'inputs\',\n \'dataframe_records\', \'instances\'}. Received a list.", "sqlstate": "KAM00",\n "error_class": "INVALID_PARAMETER_VALUE"}'],
  };
  const EP = {
    ping: { req: "GET /ping", code: 200, body: '（空的——只有一個換行）\n\n健康檢查只看狀態碼，別去解析 body。' },
    version: { req: "GET /version", code: 200, body: '3.15.2\n\nMLflow 自己的版本，不是模型版本；\n模型版本要自己做一個 /health 回。' },
  };
  const FAST = "14–36 ms", SLOW = "120–310 ms";

  const demo = document.getElementById("sv-demo");
  const fmts = document.getElementById("sv-fmts");
  const req = document.getElementById("sv-req"), res = document.getElementById("sv-res");
  const stat = document.getElementById("sv-stat"), slow = document.getElementById("sv-slow");
  const bars = demo.querySelectorAll(".bar");
  let ep = "inv", fmt = "split";

  function render() {
    fmts.classList.toggle("dim", ep !== "inv");
    let code, body;
    if (ep === "inv") { req.textContent = REQ[fmt]; [code, body] = RES[fmt]; }
    else { req.textContent = EP[ep].req; code = EP[ep].code; body = EP[ep].body; }
    res.textContent = body;
    const ms = slow.checked ? SLOW : FAST;
    stat.className = "stat " + (code === 200 ? "ok" : "bad");
    stat.innerHTML = `<span class="code">HTTP ${code}</span><span class="ms">約 ${ms}</span>`;
    bars[0].classList.toggle("now", !slow.checked);
    bars[1].classList.toggle("now", slow.checked);
  }
  demo.querySelectorAll("[data-ep]").forEach((b) =>
    b.addEventListener("click", () => {
      ep = b.dataset.ep;
      demo.querySelectorAll("[data-ep]").forEach((x) => x.classList.toggle("on", x === b));
      render();
    })
  );
  demo.querySelectorAll("[data-fmt]").forEach((b) =>
    b.addEventListener("click", () => {
      fmt = b.dataset.fmt;
      demo.querySelectorAll("[data-fmt]").forEach((x) => x.classList.toggle("on", x === b));
      render();
    })
  );
  slow.addEventListener("change", render);
  render();
})();
