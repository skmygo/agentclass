// agentclass.run/1 實跑紀錄的結構驗證（純函式，建置期與 check 共用）。
// 格式見 agentclass-studio/docs/ARCHITECTURE.md §3.2。

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const MAX_ERRORS = 40;

/**
 * 驗證一份實跑紀錄。回傳錯誤訊息陣列（空陣列＝通過）。
 * @param {unknown} obj
 * @returns {string[]}
 */
export function validateRun(obj) {
  const errs = [];
  const err = (m) => { if (errs.length < MAX_ERRORS) errs.push(m); };
  if (!isObj(obj)) return ['實跑紀錄必須是 JSON 物件'];

  if (obj.schema !== 'agentclass.run/1') err(`schema 必須是 "agentclass.run/1"（目前是 ${JSON.stringify(obj.schema ?? null)}）`);
  if (obj.id != null && typeof obj.id !== 'string') err('id 必須是字串');
  if (obj.title != null && typeof obj.title !== 'string') err('title 必須是字串');

  if (typeof obj.recorded_at !== 'string' || !obj.recorded_at) err('缺少 recorded_at（ISO 8601 時間字串，例如 "2026-12-10T23:10:05+08:00"）');
  else if (Number.isNaN(Date.parse(obj.recorded_at))) err(`recorded_at 不是合法的 ISO 8601 時間：${obj.recorded_at}`);
  else if (!/(Z|[+-]\d{2}:?\d{2})$/.test(obj.recorded_at)) err(`recorded_at 要帶時區（例如 +08:00）：${obj.recorded_at}`);

  if (!isObj(obj.env)) err('缺少 env 物件（實跑環境：image、os、kernel、arch…）');
  else {
    const e = obj.env;
    // kind：docker-sandbox（拋棄式容器）或 docker-host（在主機上下 docker 指令，此時 image 為 null）
    for (const k of ['kind', 'image', 'image_digest', 'os', 'kernel', 'arch']) {
      if (e[k] != null && typeof e[k] !== 'string') err(`env.${k} 必須是字串或 null`);
    }
    if (e.cpus != null && typeof e.cpus !== 'number') err('env.cpus 必須是數字或 null');
    if (e.memory != null && typeof e.memory !== 'string' && typeof e.memory !== 'number') err('env.memory 必須是字串（例如 "2g"）或 null');
    if (e.tools != null && !isObj(e.tools)) err('env.tools 必須是物件（{"git": "2.43.0"}）');
  }

  if (!Array.isArray(obj.steps)) err('缺少 steps 陣列');
  else if (!obj.steps.length) err('steps 至少要有一步');
  else {
    obj.steps.forEach((s, i) => {
      const p = `steps[${i}]`;
      if (!isObj(s)) { err(`${p} 必須是物件`); return; }
      if (typeof s.cmd !== 'string' || !s.cmd.trim()) err(`${p}.cmd 必須是非空字串`);
      if (!Number.isInteger(s.exit_code)) err(`${p}.exit_code 必須是整數`);
      if (typeof s.output !== 'string') err(`${p}.output 必須是字串（沒有輸出時用 ""）`);
      if (typeof s.duration_ms !== 'number' || !Number.isFinite(s.duration_ms) || s.duration_ms < 0) err(`${p}.duration_ms 必須是 ≥ 0 的數字`);
      if (s.cwd != null && typeof s.cwd !== 'string') err(`${p}.cwd 必須是字串`);
      if (s.note != null && typeof s.note !== 'string') err(`${p}.note 必須是字串`);
      if (s.truncated != null && typeof s.truncated !== 'boolean') err(`${p}.truncated 必須是 true 或 false`);
      if (s.timed_out != null && typeof s.timed_out !== 'boolean') err(`${p}.timed_out 必須是 true 或 false（指令逾時被中止時為 true）`);
      if (s.chunks != null) {
        if (!Array.isArray(s.chunks)) err(`${p}.chunks 必須是 [[毫秒, 文字], …] 陣列`);
        else {
          const bad = s.chunks.findIndex((c) => !Array.isArray(c) || c.length !== 2 || typeof c[0] !== 'number' || typeof c[1] !== 'string');
          if (bad >= 0) err(`${p}.chunks[${bad}] 必須是 [毫秒(數字), 文字(字串)]`);
        }
      }
    });
  }
  return errs;
}
