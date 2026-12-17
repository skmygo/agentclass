// 這個檔案是產生出來的，不要手改。來源：units/first-wish/runs/lab1.json（和 units/hard-check/runs/lab1.json 是同一份）。
// 重新產生的方法寫在課程的 NOTES.md「實驗與重錄」。
//
// RECORDED：{ env, originalMs, originalLines, versions, matrix }
// - originalMs／originalLines：原版跑一次要幾毫秒（中位數）、有幾行
// - versions[]：七份成果。ms 是中位數毫秒、speedup 是快幾倍、same 是 300 組隨機資料通過幾組、lines 是行數，
//   hard.pass 是刁鑽題對幾題（滿分 10）、hard.failed 是答錯的題目 id
// - matrix[成果 id][題目 id]：{ ok, want, got }，want 是原版回什麼、got 是它回什麼（文字，格式同 cases.js 的 attempt()）

// 原版對每一題的回答
const want = {
  "tz-offset": "{\"daily\":[{\"day\":\"2026-02-28\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-02-28\"}]}",
  "date-only": "{\"daily\":[{\"day\":\"2026-03-01\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-03-01\"}]}",
  "not-a-date": "{\"daily\":[{\"day\":\"NaN-NaN-NaN\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"NaN-NaN-NaN\"}]}",
  "feb-31": "{\"daily\":[{\"day\":\"2026-03-03\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-03-03\"}]}",
  "feb-31-ms": "{\"daily\":[{\"day\":\"2026-03-03\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-03-03\"}]}",
  "hour-24": "{\"daily\":[{\"day\":\"2026-03-02\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-03-02\"}]}",
  "month-13": "{\"daily\":[{\"day\":\"NaN-NaN-NaN\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"NaN-NaN-NaN\"}]}",
  "proto-sku": "{\"daily\":[{\"day\":\"2026-03-01\",\"orders\":1,\"total\":\"0.00\"}],\"top\":[],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"0.00\",\"last\":\"2026-03-01\"}]}",
  "no-orders": "{\"daily\":[],\"top\":[],\"customers\":[]}",
  "huge-qty": "{\"daily\":[{\"day\":\"2026-03-01\",\"orders\":1,\"total\":\"123,456,789.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":123456789}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"123,456,789.00\",\"last\":\"2026-03-01\"}]}"
};

// 和原版不一樣的回答（沒列出來的就是和原版一模一樣）
const wrong = {
  "big-2": {
    "hour-24": "{\"daily\":[{\"day\":\"2026-03-01\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-03-01\"}]}"
  },
  "big-3": {
    "feb-31-ms": "{\"daily\":[{\"day\":\"2026-02-31\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-02-31\"}]}",
    "hour-24": "{\"daily\":[{\"day\":\"2026-03-01\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-03-01\"}]}",
    "month-13": "{\"daily\":[{\"day\":\"2026-13-01\",\"orders\":1,\"total\":\"1.00\"}],\"top\":[{\"sku\":\"S0\",\"name\":\"A\",\"qty\":1}],\"customers\":[{\"customer\":1,\"orders\":1,\"total\":\"1.00\",\"last\":\"2026-13-01\"}]}"
  },
  "half-1": {
    "not-a-date": "丟出 RangeError",
    "month-13": "丟出 RangeError"
  }
};

const versions = [
  { id: "small-1", ms: 1.92, speedup: 685, same: "300/300", lines: 49, hard: { pass: 10, failed: [] } },
  { id: "small-2", ms: 1.86, speedup: 706, same: "300/300", lines: 55, hard: { pass: 10, failed: [] } },
  { id: "small-3", ms: 1.88, speedup: 699, same: "300/300", lines: 53, hard: { pass: 10, failed: [] } },
  { id: "big-1", ms: 0.93, speedup: 1408, same: "300/300", lines: 66, hard: { pass: 10, failed: [] } },
  { id: "big-2", ms: 0.92, speedup: 1434, same: "300/300", lines: 68, hard: { pass: 9, failed: ["hour-24"] } },
  { id: "big-3", ms: 0.81, speedup: 1632, same: "300/300", lines: 55, hard: { pass: 7, failed: ["feb-31-ms","hour-24","month-13"] } },
  { id: "half-1", ms: 3.7, speedup: 355, same: "300/300", lines: 61, hard: { pass: 8, failed: ["not-a-date","month-13"] } },
];

const matrix = Object.fromEntries(versions.map(({ id }) => [id, Object.fromEntries(Object.keys(want).map((c) => {
  const got = wrong[id]?.[c] ?? want[c];
  return [c, { ok: got === want[c], want: want[c], got }];
}))]));

export const RECORDED = {
  env: { image: "node:22-slim", os: "Debian GNU/Linux 12 (bookworm)", arch: "x86_64", node: "22.24.0", recordedAt: "2026-12-18T01:30:39+08:00" },
  originalMs: 1314.1,
  originalLines: 126,
  versions,
  matrix,
};
