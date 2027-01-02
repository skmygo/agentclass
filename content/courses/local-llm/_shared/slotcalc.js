// 包廂制（slot）與拼桌制（16 token 一塊）的記憶體配置試算。
// 請求長度不抽亂數：用常態分佈的分位數排出 n 個長度，同一組設定每次算出來都一樣。
export const BLOCK = 16;
export const CTX = 4096;

// 標準常態分佈的反函數（Acklam 近似，誤差約 1e-9）
function probit(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - lo) return -probit(1 - p);
  const q = p - 0.5; const r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export function lengths(n, mean, spread) {
  return Array.from({ length: n }, (_, i) => {
    const z = n === 1 ? 0 : probit((i + 0.5) / n);
    return Math.min(CTX, Math.max(16, Math.round(mean * (1 + spread * z))));
  });
}

// prefix：每個請求開頭共用的 token 數（系統提示）。拼桌制只存一份；包廂制每格各自一份、塞在自己的 4096 裡。
export function allocate({ n, mean, spread, prefix = 0 }) {
  const own = lengths(n, mean, spread).map((x) => Math.min(x, CTX - prefix));
  const used = own.reduce((s, x) => s + x + prefix, 0);
  const slot = n * CTX;
  const up = (x) => Math.ceil(x / BLOCK) * BLOCK;
  const paged = (prefix ? up(prefix) : 0) + own.reduce((s, x) => s + up(x), 0);
  return { own, used, slot, paged, ratio: slot / paged };
}
