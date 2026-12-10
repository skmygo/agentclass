// 簡單的命令列參數解析：--key value、--key=value、--flag
export class UsageError extends Error {}

export function parseArgs(argv, spec) {
  const out = {};
  for (const [k, v] of Object.entries(spec)) if (v.default !== undefined) out[k] = v.default;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new UsageError(`不認得的參數：${a}`);
    let [key, val] = a.slice(2).split(/=(.*)/s);
    const s = spec[key];
    if (!s) throw new UsageError(`不認得的選項：--${key}`);
    if (s.type === 'boolean') {
      out[key] = val === undefined ? true : !/^(false|0|no)$/i.test(val);
    } else {
      if (val === undefined) {
        val = argv[++i];
        if (val === undefined || val.startsWith('--')) throw new UsageError(`--${key} 需要一個值`);
      }
      out[key] = val;
    }
  }
  return out;
}

export function formatProblem(p) {
  const loc = p.file ? `${p.file}${p.line ? `:${p.line}` : ''}` : '';
  return `${p.level === 'error' ? '錯誤' : '警告'}  ${loc}  [${p.rule}] ${p.message}`;
}
