/* 由 tools/migrate-legacy 從舊課 genai-finetune 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero：兩個工具的訓練重播（實測紀錄：RTX 4090，2026-09-24）═══
   HERO 由 _spikes/spike_genai_finetune_collect.py --inject 寫入：每步 loss 與每步秒數都是實測值。 */
(function () {
  const HERO = /*<HERO>*/{"short":{"trl":{"loss":[2.8648,2.9606,2.9563,2.6216,2.0065,1.6488,1.0802,0.821,0.6676,0.3927,0.3483,0.3115,0.1999,0.2377,0.1464,0.0752,0.0909,0.1863,0.039,0.0648,0.0454,0.0389,0.0411,0.0483,0.0357,0.0384,0.0409,0.0407,0.0471,0.0214,0.0459,0.0173,0.0183,0.0108,0.0165,0.0126,0.0271,0.0131,0.0166,0.011,0.0227,0.0056,0.0082,0.0214,0.0113,0.0257,0.0027,0.004,0.0037,0.0039,0.0058,0.0038,0.0049,0.0029,0.0045,0.0077,0.0051,0.0025,0.0132,0.0042],"step":[0.9328,0.3692,0.3515,0.364,0.3272,0.3812,0.3567,0.355,0.3579,0.3629,0.3747,0.366,0.3383,0.3448,0.3185,0.3053,0.3568,0.3853,0.3377,0.3536,0.3539,0.3597,0.3522,0.4601,0.3431,0.3335,0.361,0.3564,0.3637,0.3217,0.3488,0.3566,0.3054,0.3135,0.3075,0.3636,0.3579,0.3626,0.3559,0.3552,0.3616,0.3551,0.3544,0.3674,0.3931,0.3669,0.355,0.3579,0.3643,0.4669,0.3732,0.3522,0.3715,0.37,0.3583,0.3468,0.3721,0.3548,0.3588,0.3501],"peak":2.188,"train":22.46,"run":3},"unsloth":{"loss":[2.6171,2.7177,2.7159,2.3801,1.8311,1.5905,1.0191,0.7867,0.6404,0.389,0.3394,0.3029,0.1994,0.2385,0.1555,0.0779,0.0898,0.1907,0.038,0.0636,0.0463,0.0405,0.0405,0.0491,0.0371,0.0391,0.0384,0.0414,0.0539,0.0244,0.045,0.0188,0.0169,0.01,0.0165,0.0111,0.0346,0.0143,0.0165,0.0102,0.0197,0.005,0.0067,0.0217,0.0128,0.0219,0.0033,0.0046,0.0044,0.0043,0.0053,0.0052,0.0046,0.0035,0.0041,0.0072,0.0045,0.0036,0.0137,0.0035],"step":[1.0333,0.263,0.2603,0.2713,0.2695,0.249,0.2864,0.2778,0.2505,0.2776,0.286,0.286,0.2846,0.2776,0.2959,0.2734,0.259,0.2788,0.2763,0.2743,0.2799,0.2828,0.2796,0.2682,0.3566,0.2726,0.2695,0.2781,0.2807,0.2772,0.2599,0.2736,0.2763,0.2648,0.2885,0.2845,0.2808,0.276,0.2727,0.2768,0.272,0.2686,0.2815,0.2762,0.2851,0.277,0.2654,0.2912,0.2745,0.2695,0.2763,0.2768,0.2715,0.2852,0.2736,0.2817,0.2799,0.2727,0.2668,0.263],"peak":2.0,"train":18.3,"run":3}},"long":{"trl":{"loss":[3.0147,2.9268,2.9163,2.7918,2.0751,1.8879,1.0823,0.8717,0.705,0.4382,0.3581,0.3629,0.2531,0.2698,0.176,0.0693,0.0825,0.1487,0.0609,0.0581,0.0625,0.05,0.0808,0.0439,0.0486,0.0804,0.0721,0.0394,0.0332,0.0206,0.0386,0.0156,0.0159,0.0161,0.0161,0.0246,0.0257,0.0134,0.0186,0.0164,0.0298,0.0173,0.0079,0.0203,0.0175,0.0148,0.0046,0.0046,0.0051,0.013,0.002,0.0038,0.0054,0.0039,0.005,0.0072,0.0025,0.0092,0.0087,0.0038],"step":[3.825,3.1639,3.201,3.2002,2.9897,2.9919,2.9777,3.0884,3.131,3.125,3.1594,3.1292,3.1166,3.0943,3.1552,2.9333,3.0423,3.0882,3.0638,3.0176,2.7817,3.1547,3.0953,3.0003,3.008,3.0138,2.9897,2.7001,2.9393,2.9278,3.0649,2.9811,2.9874,2.9614,2.8701,2.904,3.0183,3.0128,3.0318,3.0131,2.9597,2.9718,2.7027,2.8888,2.8395,2.9941,2.9504,2.9854,2.8403,2.982,2.3102,2.4864,2.829,2.8463,2.9294,2.8335,2.8953,2.9498,2.7616,2.6996],"peak":4.086,"train":178.96,"run":3},"unsloth":{"loss":[2.9002,2.7975,2.8101,2.7039,2.054,1.792,0.8923,0.8349,0.6716,0.4078,0.3267,0.3381,0.2199,0.2439,0.1515,0.0597,0.0749,0.1277,0.0576,0.0487,0.0582,0.0473,0.0757,0.0368,0.0499,0.0881,0.0783,0.035,0.0353,0.0179,0.0349,0.0158,0.0157,0.0228,0.0185,0.0249,0.0278,0.0141,0.0196,0.0184,0.0294,0.0152,0.009,0.0169,0.0182,0.0106,0.004,0.0059,0.0061,0.0102,0.0024,0.0062,0.0056,0.0039,0.0054,0.0061,0.0023,0.0085,0.0068,0.0028],"step":[2.4903,1.7509,1.7327,1.7483,1.6944,1.7783,1.8044,1.7538,1.695,1.6866,1.7754,1.2772,0.9424,0.9299,0.9062,0.9252,0.9322,0.9251,0.9076,0.9047,0.9247,0.9145,0.9244,0.9273,0.9347,0.9086,0.9351,0.9258,0.9073,0.9272,1.5307,1.8354,1.7918,1.7996,1.7655,1.9291,1.8489,1.9102,1.8124,1.7859,1.8636,1.8946,1.8339,1.841,1.8883,1.8561,1.8368,1.8502,1.8271,1.8561,1.8202,1.8456,1.8322,1.8666,1.8685,1.8144,1.8616,1.8775,1.8581,1.8232],"peak":2.492,"train":93.84,"run":3}},"tok":{"short":100,"long":1179}}/*</HERO>*/;
  const root = document.getElementById("ft-race");
  if (!root || !HERO.short) return;
  const lanes = [...root.querySelectorAll(".lane")];
  const go = document.getElementById("ft-go");
  const spd = document.getElementById("ft-spd");
  const verdict = document.getElementById("ft-verdict");
  let scn = "short", raf = null;
  const LMIN = Math.log10(0.002), LMAX = Math.log10(4);
  const VMAX = 5; // GiB，VRAM 條的滿格
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const med = (a) => { const s = a.slice(3).sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

  const yOf = (loss) => 104 - ((Math.log10(Math.max(loss, 0.002)) - LMIN) / (LMAX - LMIN)) * 98;
  function xy(i, loss) { return (26 + (i / 59) * 268).toFixed(1) + "," + yOf(loss).toFixed(1); }
  function draw(lane, run, k, other, ko) {
    // 細灰線＝另一個工具同一時刻的 loss：兩條幾乎疊在一起，就是本課的重點
    const svg = lane.querySelector("svg");
    const pts = run.loss.slice(0, k).map((l, i) => xy(i, l)).join(" ");
    const gpts = other.loss.slice(0, ko).map((l, i) => xy(i, l)).join(" ");
    let grid = "";
    [[1, "1"], [0.1, "0.1"], [0.01, "0.01"]].forEach(([v, t]) => {
      const y = yOf(v).toFixed(1);
      grid += '<line x1="26" y1="' + y + '" x2="294" y2="' + y + '" style="stroke:var(--grid)"/>' +
        '<text x="23" y="' + (+y + 3) + '" font-size="8.5" text-anchor="end" fill="#7A8791">' + t + "</text>";
    });
    svg.innerHTML = grid +
      '<text x="294" y="11" font-size="9" text-anchor="end" fill="#7A8791">loss (log)　灰線＝另一個工具</text>' +
      '<polyline fill="none" stroke-width="1.4" stroke="#9AA6AE" points="' + gpts + '"/>' +
      '<polyline fill="none" stroke-width="2.2" stroke="' + getComputedStyle(lane).getPropertyValue("--lc") +
      '" points="' + pts + '"/>';
  }
  function reset() {
    cancelAnimationFrame(raf);
    lanes.forEach((ln, j) => {
      draw(ln, HERO[scn][ln.dataset.t], 0, HERO[scn][lanes[1 - j].dataset.t], 0);
      ln.querySelector(".k").textContent = "0";
      ln.querySelector(".t").textContent = "0.0";
      ln.querySelector(".l").textContent = "—";
      ln.querySelector(".v").textContent = "—";
      ln.querySelector(".fill").style.width = "0";
    });
    const tot = Math.max(...lanes.map((ln) => sum(HERO[scn][ln.dataset.t].step)));
    spd.textContent = "（快轉 " + Math.round(tot / 7) + " 倍重播）";
    verdict.innerHTML = scn === "short"
      ? "短訊息：每筆約 " + HERO.tok.short + " tokens。先猜：哪一邊先到？"
      : "長對話紀錄：每筆約 " + HERO.tok.long.toLocaleString("en-US") + " tokens——資料長了 10 倍多。這次呢？";
    go.disabled = false;
  }
  function run() {
    go.disabled = true;
    const R = lanes.map((ln) => HERO[scn][ln.dataset.t]);
    const cum = R.map((r) => { let c = 0; return r.step.map((s) => (c += s)); });
    const tot = Math.max(...cum.map((c) => c[c.length - 1]));
    const speed = tot / 7;
    const t0 = performance.now();
    function frame(now) {
      const t = ((now - t0) / 1000) * speed;
      const ks = cum.map((c) => { let k = 0; while (k < c.length && c[k] <= t) k++; return k; });
      const done = ks.every((k, j) => k >= cum[j].length);
      lanes.forEach((ln, j) => {
        const c = cum[j];
        const k = ks[j];
        draw(ln, R[j], k, R[1 - j], ks[1 - j]);
        ln.querySelector(".k").textContent = k;
        ln.querySelector(".t").textContent = Math.min(t, c[c.length - 1]).toFixed(1);
        ln.querySelector(".l").textContent = k ? R[j].loss[k - 1].toFixed(k > 30 ? 4 : 2) : "—";
        if (k) {
          ln.querySelector(".v").textContent = R[j].peak.toFixed(2) + " GiB";
          ln.querySelector(".fill").style.width = Math.min(100, (R[j].peak / VMAX) * 100) + "%";
        }
      });
      if (!done) { raf = requestAnimationFrame(frame); return; }
      const a = R[0], b = R[1];
      const ta = a.train, tb = b.train;  // 訓練器回報的 60 步總時間（含每步之外的零碎開銷）
      lanes.forEach((ln, j) => { ln.querySelector(".t").textContent = R[j].train.toFixed(1); });
      const ratio = med(a.step) / med(b.step);
      const saved = Math.round((1 - b.peak / a.peak) * 100);
      verdict.innerHTML = scn === "short"
        ? "<b>差距不大</b>：TRL " + ta.toFixed(1) + " s、Unsloth " + tb.toFixed(1) + " s（Unsloth 第一步要暖機），峰值 VRAM " +
          a.peak.toFixed(2) + " vs " + b.peak.toFixed(2) + " GiB。兩條 loss 都掉到 0.00x——" +
          "每筆才 " + HERO.tok.short + " tokens，活化值本來就小，沒什麼可省。換長資料試試。"
        : "<b>Unsloth 先到</b>：" + tb.toFixed(0) + " s vs " + ta.toFixed(0) + " s（每步中位數快 " + ratio.toFixed(1) +
          " 倍），峰值 VRAM 少 " + saved + "%。但兩條 loss 還是疊在一起——<b>工具改變的是帳單，不是模型學到的東西</b>。" +
          "（重播的是三次實測裡倍數居中的第 " + a.run + " 次；三次的範圍是 1.6–3.3 倍，在實驗場 2️⃣。）";
      go.disabled = false;
    }
    raf = requestAnimationFrame(frame);
  }
  root.querySelectorAll("#ft-scn button").forEach((b) => b.addEventListener("click", () => {
    scn = b.dataset.s;
    root.querySelectorAll("#ft-scn button").forEach((x) => x.classList.toggle("on", x === b));
    reset();
  }));
  go.addEventListener("click", () => { reset(); run(); });
  reset();
})();
