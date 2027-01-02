// 可觀測性與監控：三題先猜再算，沿用舊實驗場的三個挑戰。
//   1. 要持續低於門檻幾分鐘才叫人：0／2／5／13 分鐘各叫幾次、誤報幾次、出事後多久才叫；13 分鐘那組漏報
//   2. 抖動改成 2／5／8 分鐘、真事件仍 12 分鐘：誤報歸零又不漏報的最小值（8.25 分鐘，出事後 8 分鐘才叫）
//   3. 一條變慢的 trace 裡，哪一步自身時間最大；所有步驟的自身時間加起來等於最外層的總時長
// 算法照舊 notebook（tag legacy-2026-12-10 的 content/local-llm/llm-observability/lesson.py）：
//   - 告警：make_vram_series() 的 24 小時時序（每 15 秒一點，共 5,760 點），抖動從第 900／1800／4200 點開始、
//     真事件從第 3000 點開始連續 12 分鐘；evaluate_rule() 把「持續幾分鐘」換成要連續幾點（四捨五入、至少 1 點），
//     每一段連續低於門檻的區間湊滿點數時叫一次，落在真事件裡的算抓到，其餘算誤報。
//     notebook 的時序另外疊了平均 4.0 GB、標準差 0.15 GB 的雜訊；門檻固定 1.5 GB 時雜訊不可能掉到門檻下，
//     所以這裡只留「低於門檻」的區間，結果與 notebook 完全相同。
//     抖動長度是整數分鐘、拉桿一格 0.25 分鐘（1 點），所以「設的分鐘數 ≤ 這段有多長」就會叫（剛好相等也叫）。
//   - trace：TRACES 四條照抄；self_times() = 這一步的總時長 − 直接子步驟的總時長（前序排列）。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時兩個工具回到起始狀態。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 工具二的第 ② 條 trace 就是第 3 題：第 3 題答完之前，這一條不算自身時間（其他三條可以先算）。
// - 畫面上的結論、解說裡講到試算工具現況的句子，都從工具目前的狀態算出來
//   （一次都沒叫、一低於門檻就叫、剛好等於也會叫、自身時間同分，都照實說）。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲；詳細的清單放後面。
import { slider, SLIDER_CSS } from '../../_shared/predict.js';

const fmt = (x) => x.toLocaleString('en-US');
const mins = (x) => `${Number(x.toFixed(2))} 分鐘`;

// ── 告警模擬（make_vram_series + evaluate_rule）──
const STEP_S = 15;
const N = (24 * 60 * 60) / STEP_S;
const JITTER_AT = [900, 1800, 4200];
const EV0 = 3000;
const EVENT_MIN = 12;

function makeBelow(jitter) {
  const below = new Uint8Array(N);
  JITTER_AT.forEach((start, k) => below.fill(1, start, start + Math.trunc((jitter[k] * 60) / STEP_S)));
  const ev1 = EV0 + Math.trunc((EVENT_MIN * 60) / STEP_S);
  below.fill(1, EV0, ev1);
  return { below, ev0: EV0, ev1 };
}

function evaluateRule(jitter, forMin) {
  const { below, ev0, ev1 } = makeBelow(jitter);
  const need = Math.max(1, Math.round((forMin * 60) / STEP_S));
  const fires = [];
  for (let i = 0; i < N; ) {
    if (!below[i]) { i++; continue; }
    let j = i;
    while (j < N && below[j]) j++;
    if (j - i >= need) fires.push(i + need - 1);
    i = j;
  }
  const inEvent = fires.filter((f) => f >= ev0 && f < ev1);
  return {
    fires: fires.length,
    falseAlarms: fires.length - inEvent.length,
    detected: inEvent.length > 0,
    delay: inEvent.length ? ((inEvent[0] - ev0) * STEP_S) / 60 : null,
  };
}

// 同一段的一次低水位（抖動或真事件）會不會叫、叫的話是出事後第幾分鐘
function episodeFires(lenMin, forMin) {
  const need = Math.max(1, Math.round((forMin * 60) / STEP_S));
  const pts = Math.trunc((lenMin * 60) / STEP_S);
  return pts >= need ? ((need - 1) * STEP_S) / 60 : null;
}

const MACHINES = {
  a: { label: '抖動 1／2／4 分鐘（課文那台）', jitter: [1, 2, 4] },
  b: { label: '抖動 2／5／8 分鐘（抖動較長的一台）', jitter: [2, 5, 8] },
};

// ── trace（TRACES + self_times）──
// [深度, 名稱, 白話, 起 ms, 迄 ms, 這一步成功嗎]
const TRACES = {
  ok: { label: '① 順利的一次問答', spans: [
    [0, 'rag_answer', '整次請求', 0, 1850, true],
    [1, 'retrieve', '查資料', 20, 380, true],
    [2, 'embeddings', '把問題轉成方便比對的格式', 30, 360, true],
    [1, 'generate', '模型寫回答', 400, 1840, true],
  ] },
  slow_retrieve: { label: '② 一樣的問題，變慢了', spans: [
    [0, 'rag_answer', '整次請求', 0, 3210, true],
    [1, 'retrieve', '查資料', 20, 1880, true],
    [2, 'embeddings', '把問題轉成方便比對的格式', 30, 300, true],
    [2, 'vector_search', '在資料庫裡找相近的段落', 310, 1870, true],
    [1, 'generate', '模型寫回答', 1900, 3200, true],
  ] },
  slow_generate: { label: '③ 又慢了，慢的地方不一樣', spans: [
    [0, 'rag_answer', '整次請求', 0, 9240, true],
    [1, 'retrieve', '查資料', 20, 390, true],
    [2, 'embeddings', '把問題轉成方便比對的格式', 30, 370, true],
    [1, 'generate', '模型寫回答', 410, 9230, true],
    [2, 'queue_wait', '排隊等模型有空', 420, 7620, true],
    [2, 'decode', '模型一個字一個字寫出來', 7630, 9220, true],
  ] },
  retry_loop: { label: '④ 卡在重試迴圈', spans: [
    [0, 'agent_run', '整次請求', 0, 8600, true],
    [1, 'llm_plan #1', '模型想下一步（第 1 輪）', 0, 1180, false],
    [1, 'list_allowed_directories', '呼叫工具：列出能讀的資料夾，那頭暫時連不上，回了錯誤', 1190, 1260, false],
    [1, 'llm_plan #2', '模型想下一步（第 2 輪）', 1270, 2560, false],
    [1, 'list_allowed_directories', '呼叫工具：列出能讀的資料夾，那頭暫時連不上，回了錯誤', 2570, 2640, false],
    [1, 'llm_plan #3', '模型想下一步（第 3 輪）', 2650, 4090, true],
    [1, 'list_allowed_directories', '呼叫工具：列出能讀的資料夾', 4100, 4230, true],
    [1, 'llm_plan #4', '模型想下一步（第 4 輪）', 4240, 5860, true],
    [1, 'read_file', '呼叫工具：讀檔案', 5870, 6020, true],
    [1, 'llm_plan #5', '模型想下一步（第 5 輪）', 6030, 8580, true],
  ] },
};

function selfTimes(spans) {
  return spans.map((s, i) => {
    let child = 0;
    for (let j = i + 1; j < spans.length; j++) {
      if (spans[j][0] <= s[0]) break;
      if (spans[j][0] === s[0] + 1) child += spans[j][4] - spans[j][3];
    }
    return s[4] - s[3] - child;
  });
}

// ── 告警工具的句子 ──
const MACHINE_SHORT = { a: '課文那台（抖動 1／2／4 分鐘）', b: '抖動較長那台（抖動 2／5／8 分鐘）' };
const eq = (a, b) => Math.abs(a - b) < 1e-9;
const forLabel = (f) => (f === 0 ? '0 分鐘（一低於門檻就叫）' : mins(f));

function calcA(m, f) {
  const { jitter } = MACHINES[m];
  const r = evaluateRule(jitter, f);
  const fired = jitter.filter((j) => episodeFires(j, f) != null);
  return { m, f, jitter, r, fired };
}
function alarmText(c) {
  const { r } = c;
  if (r.fires === 0) return '24 小時裡一次都沒叫';
  return `24 小時裡叫了 ${r.fires} 次，${r.falseAlarms ? `其中誤報 ${r.falseAlarms} 次` : '沒有誤報'}`;
}
function eventText(c) {
  const { r } = c;
  if (!r.detected) return `真事件只連續 ${EVENT_MIN} 分鐘，撐不到 ${mins(c.f)}，沒抓到（漏報）`;
  return r.delay === 0 ? '真事件一低於門檻就叫' : `真事件出事後 ${mins(r.delay)}才叫`;
}
function jitterText(c) {
  const n = c.fired.length;
  if (n === 0) return `三次抖動（${c.jitter.join('、')} 分鐘）都不叫，沒有誤報`;
  if (n === c.jitter.length) return `三次抖動（${c.jitter.join('、')} 分鐘）全都會叫，誤報 ${n} 次`;
  const quiet = c.jitter.filter((j) => !c.fired.includes(j));
  return `${c.fired.join('、')} 分鐘的抖動會叫（誤報 ${n} 次），${quiet.join('、')} 分鐘的不叫`;
}
const liveMachineText = (c) => `${MACHINE_SHORT[c.m]}，設 ${mins(c.f)}：${alarmText(c)}；${eventText(c)}。`;
const liveForText = (c) => `持續 ${mins(c.f)}：${jitterText(c)}；${eventText(c)}。`;
const sumAText = (c) => `${alarmText(c)}；${eventText(c)}。`;
function timingText(c) {
  const { f } = c;
  if (f === 0) return '設 0 分鐘時，第一次看到低於門檻（第 0 分鐘）就叫。';
  const d = episodeFires(60, f);
  if (d === 0) return `每 15 秒看一次，第一次看到低於門檻算第 0 分鐘；「持續 ${mins(f)}」看到一次就湊滿了，所以也是一低於門檻就叫。`;
  const head = `每 15 秒看一次，第一次看到低於門檻算第 0 分鐘，所以「持續 ${mins(f)}」要連續低於門檻到第 ${mins(d)}才湊滿`;
  if (c.r.detected) return `${head}；真事件就是在出事後第 ${mins(d)}叫的。`;
  const lastSeen = ((Math.trunc((EVENT_MIN * 60) / STEP_S) - 1) * STEP_S) / 60;
  return `${head}；真事件最後一次看到低於門檻是第 ${mins(lastSeen)}，湊不滿，所以不叫。`;
}

// ── trace 工具的句子 ──
function calcB(t, show) {
  const { spans, label } = TRACES[t];
  const st = selfTimes(spans);
  const total = spans[0][4];
  const max = Math.max(...st);
  const tops = st.map((v, i) => (v === max ? i : -1)).filter((i) => i >= 0);
  const sum = st.reduce((a, b) => a + b, 0);
  const wasted = spans.filter((s) => !s[5]).reduce((a, s) => a + s[4] - s[3], 0);
  const failedRounds = spans.filter((s) => !s[5] && s[1].startsWith('llm_plan')).length;
  return { t, show, spans, label, st, total, max, tops, sum, wasted, failedRounds };
}
const pctOf = (x, total) => `${Math.round((x / total) * 100)}%`;
const topNames = (c) => c.tops.map((i) => `${c.spans[i][1]}（${c.spans[i][2]}）`).join('、');
function liveTraceText(c, gated) {
  const head = `${c.label}：整次請求 ${fmt(c.total)} ms，共 ${c.spans.length} 步`;
  const fail = c.wasted ? `，其中失敗白做的步驟共 ${fmt(c.wasted)} ms` : '';
  if (gated) return `${head}${fail}。這一條就是第 3 題，答完才算它的自身時間。`;
  if (!c.show) return `${head}${fail}。總時長最長的一定是最外層，還看不出慢在哪。`;
  const who = c.tops.length > 1 ? `自身時間並列最大的是 ${topNames(c)}，各 ${fmt(c.max)} ms` : `自身時間最大的是 ${topNames(c)}：${fmt(c.max)} ms，佔 ${pctOf(c.max, c.total)}`;
  return `${head}${fail}。${who}。`;
}
function liveSelfText(c, gated) {
  if (gated) return '第 ② 條就是第 3 題要你猜的，答完（或按「看答案」）才會算出它的自身時間；先換別條試試。';
  if (!c.show) return '還沒算：現在每一步只顯示總時長。';
  const top = c.tops.length > 1 ? `並列最大：${c.tops.map((i) => c.spans[i][1]).join('、')}，各 ${fmt(c.max)} ms` : `最大：${c.spans[c.tops[0]][1]} ${fmt(c.max)} ms（佔 ${pctOf(c.max, c.total)}）`;
  return `自身時間${top}；全部加起來 ${fmt(c.sum)} ms，${c.sum === c.total ? '剛好等於' : '不等於'}總時長 ${fmt(c.total)} ms。`;
}
function sumBLines(c, gated) {
  if (gated) return [`整次請求的總時長 ${fmt(c.total)} ms。第 ② 條的自身時間要等第 3 題答完才算；其他三條可以先按「算出每一步的自身時間」。`];
  if (!c.show) return [`整次請求的總時長 ${fmt(c.total)} ms。按「算出每一步的自身時間」看每一步扣掉子步驟後自己花了多少。`];
  const lines = [
    c.tops.length > 1
      ? `自身時間並列最大的是 ${topNames(c)}：各 ${fmt(c.max)} ms，各佔總時長 ${pctOf(c.max, c.total)}。`
      : `自身時間最大的一步是 ${topNames(c)}：${fmt(c.max)} ms，佔總時長 ${pctOf(c.max, c.total)}。`,
    `檢查：所有步驟的自身時間加起來 = ${fmt(c.sum)} ms，${c.sum === c.total ? '剛好等於' : '不等於'}整次請求的總時長 ${fmt(c.total)} ms。`,
  ];
  if (c.wasted) lines.push(`失敗的步驟共 ${fmt(c.wasted)} ms，佔 ${pctOf(c.wasted, c.total)}：前 ${c.failedRounds} 輪呼叫的外部工具暫時連不上、回了錯誤，模型只好整輪重來；這 ${c.failedRounds} 輪的時間與 token 都白燒了。`);
  if (c.tops.some((i) => c.spans[i][1] === 'queue_wait')) lines.push('trace 只告訴你「等了很久」，為什麼要等得回機器層的儀表板看（例如排隊數），這就是第 02 節說的兩層缺一不可。');
  return lines;
}

const CSS = `
.aj-tool { display: grid; gap: .65rem; }
.aj-ctrl { display: grid; gap: .3rem; align-content: start; }
.aj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
.aj-eps { display: grid; gap: .55rem; margin: 0; padding: 0; list-style: none; }
.aj-ep { display: grid; gap: .2rem; font-size: .92rem; }
.aj-ep > span { display: flex; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.aj-ep b { font-variant-numeric: tabular-nums; }
.aj-ep[data-s="false"] b { color: var(--ac-danger); }
.aj-ep[data-s="caught"] b { color: var(--ac-ok); }
.aj-ep[data-s="missed"] b { color: var(--ac-danger); }
.aj-track { position: relative; height: 18px; border-radius: 4px; background: var(--ac-surface); border: 1px solid var(--ac-border-strong); }
.aj-track i { position: absolute; top: 0; bottom: 0; left: 0; border-radius: 3px 0 0 3px; background: var(--ac-border-strong); }
.aj-ep[data-s="false"] .aj-track i, .aj-ep[data-s="missed"] .aj-track i { background: var(--ac-danger); opacity: .75; }
.aj-ep[data-s="caught"] .aj-track i { background: var(--ac-ok); opacity: .8; }
.aj-track u { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: var(--ac-fg); text-decoration: none; }
.aj-spans { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.aj-span { display: grid; gap: .15rem; font-size: .9rem; padding-left: calc(var(--d, 0) * .9rem); }
.aj-span > span { display: flex; justify-content: space-between; gap: .2rem .6rem; flex-wrap: wrap; }
.aj-span code { font-size: .82rem; overflow-wrap: anywhere; }
.aj-span small { color: var(--ac-fg-muted); }
.aj-span b { font-variant-numeric: tabular-nums; white-space: nowrap; font-weight: 400; }
.aj-span[data-top="true"] b { font-weight: 700; color: var(--ac-danger); }
.aj-span[data-fail="true"] small::after { content: "（失敗，白做）"; color: var(--ac-danger); }
.aj-wf { position: relative; height: 12px; border-radius: 3px; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.aj-wf i { position: absolute; top: 0; bottom: 0; background: var(--ac-cat-3, var(--ac-accent)); border-radius: 2px; }
.aj-span[data-fail="true"] .aj-wf i { background: var(--ac-danger); }
.aj-span[data-top="true"] .aj-wf i { background: var(--ac-cat-2, var(--ac-danger)); }
.aj-row { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; }
.aj-row .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.aj-ans { border-color: var(--ac-ok); }
.aj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.ac-wnote p + p { margin-top: .35rem; }
.aj-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.aj-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.aj-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.aj .ac-btn, .aj .ac-choice__btn { min-height: 44px; }
.aj .pr-slider input[type="range"] { min-height: 44px; }
`;

const START_A = { m: 'a', f: 5 };
const START_B = { t: 'slow_retrieve', s: false };

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // auto[t]：工具 t 目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  const auto = { A: false, B: false };
  // 第 3 題答完之前，第 ② 條 trace 不算自身時間（那就是第 3 題的答案）
  let traceOpen = false;

  // ── 工具一：告警規則試算 ──
  let machine = START_A.m;
  const updateA = () => { drawA(); auto.A = false; onToolChange(); };
  const machinePick = choiceGroup(Object.entries(MACHINES).map(([id, m]) => ({ id, label: m.label })), {
    label: '這台機器的無害抖動', variant: 'pill', value: machine,
    onChange: (id) => { if (id == null) { machinePick.set(machine); return; } machine = id; updateA(); },
  });
  const forS = slider(ctx, {
    label: '要持續低於門檻幾分鐘才叫人', min: 0, max: 15, step: 0.25, value: START_A.f, fmt: forLabel, onInput: updateA,
  });
  const liveMachineEl = h('p', { class: 'aj-live' });
  const liveForEl = h('p', { class: 'aj-live' });
  const timingEl = h('p', { class: 'pr-fine' });
  const eps = h('ul', { class: 'aj-eps', 'aria-label': '24 小時裡的四次低水位' });
  const sumA = h('p', { class: 'pr-sum', role: 'status' });
  const stateA = () => calcA(machine, forS.get());
  function drawA() {
    const c = stateA();
    const f = c.f;
    const list = [...c.jitter.map((m) => ({ m, real: false })), { m: EVENT_MIN, real: true }];
    eps.replaceChildren(...list.map(({ m, real }) => {
      const at = episodeFires(m, f);
      const s = real ? (at == null ? 'missed' : 'caught') : (at == null ? 'quiet' : 'false');
      const verdict = {
        false: '叫了：誤報',
        quiet: '沒叫',
        caught: at === 0 ? '叫了：一低於門檻就叫' : `叫了：出事後 ${mins(at ?? 0)}`,
        missed: '沒叫：漏報',
      }[s];
      return h('li', { class: 'aj-ep', 'data-s': s },
        h('span', {}, h('span', {}, real ? `真事件：連續 ${m} 分鐘低於門檻` : `無害抖動：${m} 分鐘`), h('b', {}, verdict)),
        h('div', { class: 'aj-track', 'aria-hidden': 'true' },
          h('i', { style: { width: `${(m / 15) * 100}%` } }),
          h('u', { style: { left: `${(f / 15) * 100}%` } })));
    }));
    liveMachineEl.textContent = liveMachineText(c);
    liveForEl.textContent = liveForText(c);
    timingEl.textContent = timingText(c);
    sumA.textContent = sumAText(c);
  }
  const setToolA = (s) => { machine = s.m; machinePick.set(s.m); forS.set(s.f); drawA(); };
  const toolA = h('div', { class: 'aj-tool' },
    h('p', { class: 'pr-fine' }, '門檻固定在「剩餘 VRAM 低於 1.5 GB」。這是第 05 節那段合成的 24 小時紀錄：每 15 秒看一次，藏了 3 次無害的抖動和 1 次真事件。'),
    h('p', { class: 'pr-fine' }, '誤報：無害的抖動也把人叫起來。漏報：真的出事卻沒叫。出事後幾分鐘才叫：就是課文說的偵測延遲。'),
    h('div', { class: 'aj-ctrl' }, machinePick.el, liveMachineEl),
    h('div', { class: 'aj-ctrl' }, forS.el, liveForEl),
    h('p', { class: 'pr-fine' }, '橫條是每次低水位持續多久（整條 15 分鐘），直線是你設的分鐘數：橫條碰到或超過直線就會叫（剛好一樣長也會叫）。'),
    eps, sumA, timingEl);

  // ── 工具二：trace 的自身時間 ──
  let traceId = START_B.t;
  let showSelf = START_B.s;
  const updateB = () => { drawB(); auto.B = false; onToolChange(); };
  const tracePick = choiceGroup(Object.entries(TRACES).map(([id, t]) => ({ id, label: t.label })), {
    label: '選一條 trace', variant: 'pill', value: traceId,
    onChange: (id) => { if (id == null) { tracePick.set(traceId); return; } traceId = id; updateB(); },
  });
  const selfBtn = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => { showSelf = !showSelf; updateB(); } }, '算出每一步的自身時間');
  const liveTraceEl = h('p', { class: 'aj-live' });
  const liveSelfEl = h('p', { class: 'aj-live' });
  const spansEl = h('ol', { class: 'aj-spans', 'aria-label': 'trace 裡的每一步（縮排代表包在上一層裡面）' });
  const sumB = h('div', { class: 'pr-sum', role: 'status' });
  const gatedB = () => traceId === 'slow_retrieve' && !traceOpen;
  const stateB = () => calcB(traceId, showSelf && !gatedB());
  function drawB() {
    const gated = gatedB();
    const c = stateB();
    const show = c.show;
    selfBtn.setAttribute('aria-pressed', String(show));
    selfBtn.disabled = gated;
    selfBtn.textContent = show ? '收起自身時間' : '算出每一步的自身時間';
    spansEl.replaceChildren(...c.spans.map(([d, name, plain, t0, t1, ok], i) => h('li', {
      class: 'aj-span', style: { '--d': d }, 'data-top': String(show && c.tops.includes(i)), 'data-fail': String(!ok),
    },
    h('span', {}, h('span', {}, h('code', {}, name), ' ', h('small', {}, plain)),
      h('b', {}, `總時長 ${fmt(t1 - t0)} ms${show ? `／自身 ${fmt(c.st[i])} ms` : ''}`)),
    h('div', { class: 'aj-wf', 'aria-hidden': 'true' },
      h('i', { style: { left: `${(t0 / c.total) * 100}%`, width: `${Math.max(0.6, ((t1 - t0) / c.total) * 100)}%` } })))));
    liveTraceEl.textContent = liveTraceText(c, gated);
    liveSelfEl.textContent = liveSelfText(c, gated);
    sumB.replaceChildren(...sumBLines(c, gated).map((t) => h('p', {}, t)));
  }
  const setToolB = (s) => { traceId = s.t; tracePick.set(s.t); showSelf = s.s; drawB(); };
  const toolB = h('div', { class: 'aj-tool' },
    h('p', { class: 'pr-fine' }, 'trace 裡的每一步叫一個 span。縮排代表這一步包在上一層裡面；細條是它從請求開始後的第幾毫秒做到第幾毫秒。'),
    h('div', { class: 'aj-ctrl' }, tracePick.el, liveTraceEl),
    h('div', { class: 'aj-ctrl' }, h('div', { class: 'aj-row' }, selfBtn), liveSelfEl),
    spansEl, sumB,
    h('p', { class: 'pr-fine' }, '自身時間（self time）＝這一步的總時長，扣掉直接包在它裡面那幾步的總時長。四條 trace 都是舊實驗場教學用的合成資料。'));

  const rowA = (j, f) => { const r = evaluateRule(j, f); return { ...r, d: r.detected ? mins(r.delay) : '漏報' }; };
  const describeA = () => { const c = stateA(); return `${MACHINE_SHORT[c.m]}、持續 ${mins(c.f)}：${alarmText(c)}；${eventText(c)}`; };
  const describeB = () => {
    const gated = gatedB();
    const c = stateB();
    if (gated || !c.show) return `${c.label}，還沒算自身時間`;
    return `${c.label}，${liveSelfText(c, false).replace(/。$/, '')}`;
  };

  const questions = [
    {
      title: '持續 13 分鐘才叫',
      q: '門檻固定在剩餘 VRAM 低於 1.5 GB。24 小時裡有 3 次無害的抖動（1、2、4 分鐘）和 1 次真事件（連續 12 分鐘低於門檻）。把「要持續低於門檻幾分鐘才叫人」設成 **13 分鐘**，會怎樣？',
      options: [
        { text: '誤報沒了，真事件照樣會叫，只是晚一點', why: '要連續 13 分鐘才叫，但真事件 12 分鐘就結束了，條件從來沒有成立過，等不到叫的那一刻。' },
        { text: '一次都不叫：誤報沒了，真事件也漏掉了', why: '真事件只持續 12 分鐘，從來沒有連續低於門檻 13 分鐘，這條規則等於沒裝。' },
        { text: '還會叫 1 次，是最長那次 4 分鐘的抖動', why: '4 分鐘的抖動遠短於 13 分鐘；設到比 4 分鐘稍長（4.25 分鐘）起，三次抖動就都不會叫了。' },
      ],
      answer: 1,
      hint: '「持續幾分鐘才叫」的意思是：要連續低於門檻滿這麼多分鐘，條件才成立。把三次抖動和真事件各自有多長，一個一個跟 13 分鐘比比看。',
      explain: () => {
        const j = MACHINES.a.jitter;
        const r = [0, 2, 5, 13].map((f) => ({ f, ...rowA(j, f) }));
        const t = r.map((x) => `設 ${x.f} 分鐘：叫 ${x.fires} 次、誤報 ${x.falseAlarms} 次、${x.detected ? (x.delay === 0 ? '真事件一低於門檻就叫' : `出事後 ${x.d}叫`) : '<strong>真事件漏報</strong>'}`).join('；');
        return `算出來：${t}。誤報是一階一階往下掉的，每一階就是某一次抖動的長度；出事後多久才叫則一路往上加；一旦超過真事件本身的長度，就什麼都抓不到。請 AI 設告警時，要講清楚你想抓的真事件通常持續多久，「持續幾分鐘才叫」不能比它長。`;
      },
      tip: () => `想對照的話：留在課文那台，把分鐘數拉到 12，拉桿下面會寫「${liveForText(calcA('a', 12))}」；再往右一格到 12.25，會寫「${liveForText(calcA('a', 12.25))}」`,
      tool: 'A',
      case: { m: 'a', f: 13 },
      same: () => machine === 'a' && eq(forS.get(), 13),
      describe: describeA,
      panelTitle: '試算工具：要持續幾分鐘才叫人',
    },
    {
      title: '抖動比較長的機器',
      q: '換一台抖動比較長的機器：無害抖動是 2、5、8 分鐘，真事件一樣連續 12 分鐘。要「一次誤報都沒有、真事件也抓得到」，**最少**要持續幾分鐘才叫人？',
      options: [
        { text: '5 分鐘，照課文那台的設定就好', why: `這台的 5 分鐘和 8 分鐘兩次抖動都撐得到 5 分鐘，還是會誤報 ${evaluateRule(MACHINES.b.jitter, 5).falseAlarms} 次。設定要看這台機器自己的抖動。` },
        { text: '8.25 分鐘，比最長的抖動稍長', why: '課文的定法：量出最長的無害抖動有多長，取比它稍長的值。8.25 分鐘時三次抖動都不叫，真事件也抓得到。' },
        { text: '12 分鐘，跟真事件一樣長，最安靜', why: `誤報確實是 0、也剛好抓得到，但不是最小：要等出事後 ${mins(evaluateRule(MACHINES.b.jitter, 12).delay)}才叫，真事件只要再短一點點就漏掉。` },
      ],
      answer: 1,
      hint: '回想第 05 節怎麼定「持續幾分鐘」：看的是這台機器自己的無害抖動，而不是照抄別台的設定。2、5、8 分鐘裡，哪一次最難壓下去？要壓下它，設多少剛好夠？',
      explain: () => {
        const j = MACHINES.b.jitter;
        const [a, b, c] = [5, 8.25, 12].map((f) => rowA(j, f));
        return `算出來：設 5 分鐘誤報 ${a.falseAlarms} 次；設 8.25 分鐘誤報 <strong>${b.falseAlarms}</strong> 次、出事後 <strong>${b.d}</strong>才叫；設 12 分鐘誤報 ${c.falseAlarms} 次，但出事後 ${c.d}才叫。對半夜被叫起來的值班人，這代表真的出事時最快也要 ${b.d}後才會知道：抖動越長，能保證的發現速度越差。所以請 AI 設告警時，先要它量出這台機器的無害抖動最長多久、取稍長的值，並告訴你「出事後最慢幾分鐘會叫」；這個延遲太久，就請它找出造成抖動的原因（例如定時跑的批次工作），不要只是一直拉長。`;
      },
      tip: () => `想對照的話：留在抖動較長那台，把分鐘數往左一格到 8，拉桿下面會寫「${liveForText(calcA('b', 8))}」`,
      tool: 'A',
      case: { m: 'b', f: 8.25 },
      same: () => machine === 'b' && eq(forS.get(), 8.25),
      describe: describeA,
      panelTitle: '試算工具：要持續幾分鐘才叫人',
    },
    {
      title: '慢在哪一步',
      q: '一次變慢的問答，整次請求總共 3,210 ms。trace 記下：「查資料」總時長 1,860 ms，裡面包著「把問題轉成方便比對的格式」270 ms 和「在資料庫裡找相近的段落」1,560 ms；接著「模型寫回答」1,300 ms。哪一步**自己**花掉的時間最多、最該先查？（下面工具的第 ② 條就是它）',
      options: [
        { text: '「查資料」：總時長 1,860 ms，除了最外層就屬它最長', why: '它的 1,860 ms 裡有 270＋1,560 ms 是包在裡面的子步驟花的，它自己只花了 30 ms。' },
        { text: '「在資料庫裡找相近的段落」：1,560 ms 全是它自己花的', why: '它裡面沒有再包別的步驟，總時長就是自身時間，是所有步驟裡最大的。' },
        { text: '最外層的整次請求：3,210 ms 最長', why: '最外層包住全部，總時長永遠最長，這句話等於沒說；扣掉子步驟，它自己只花了 50 ms。' },
      ],
      answer: 1,
      hint: '回想第 03 節：自身時間＝這一步的總時長，扣掉直接包在它裡面那幾步的總時長。每一步都扣一次，再來比大小。',
      explain: () => {
        const { spans } = TRACES.slow_retrieve;
        const st = selfTimes(spans);
        const sum = st.reduce((a, b) => a + b, 0);
        return `算出來：每一步的自身時間是 ${spans.map((s, i) => `${s[2]} ${fmt(st[i])} ms`).join('、')}，最大的是「在資料庫裡找相近的段落」。這五個數字加起來 ${st.map(fmt).join('＋')} = <strong>${fmt(sum)} ms</strong>，剛好等於整次請求的總時長，每一毫秒都只算了一次。請 AI 幫你看 trace 時，要它列出每一步的自身時間、指出最大的那一步，並確認加起來等於總時長；只報「哪一步總時長最長」的分析不能收。`;
      },
      tip: () => `想對照的話：換到「${TRACES.slow_generate.label}」${showSelf && !gatedB() ? '' : '，再按「算出每一步的自身時間」'}，按鈕下面會寫「${liveSelfText(calcB('slow_generate', true), false)}」`,
      tool: 'B',
      case: { t: 'slow_retrieve', s: true },
      same: () => traceId === 'slow_retrieve' && showSelf && !gatedB(),
      describe: describeB,
      panelTitle: '試算工具：攤開 trace，算每一步的自身時間',
    },
  ];
  const TOOLS = {
    A: { el: toolA, set: setToolA, start: START_A },
    B: { el: toolB, set: setToolB, start: START_B },
  };
  const TOOL_IDS = ['A', 'B'];

  // ───── 題組 ─────
  const N = questions.length;
  const blank = () => ({ tries: [], revealed: false, seen: false });
  const okQ = (s, q) => s && Array.isArray(s.tries) && s.tries.length <= 2
    && s.tries.every((t) => Number.isInteger(t) && t >= 0 && t < q.options.length)
    && typeof s.revealed === 'boolean' && typeof s.seen === 'boolean';
  const store = ctx.persist('predict', {
    default: { cur: 0, qs: questions.map(blank) },
    validate: (s) => s && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < N && Array.isArray(s.qs) && s.qs.length === N && s.qs.every((x, i) => okQ(x, questions[i])),
    version: 2,
  });
  const orders = questions.map((q) => {
    const a = q.options.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  });
  const last = (s) => s.tries[s.tries.length - 1];
  const isDone = (s, q) => s.revealed || last(s) === q.answer || s.tries.length >= 2;
  const isScored = (s, q) => isDone(s, q) && !s.seen && !s.revealed && s.tries.includes(q.answer);
  const applyCase = (q) => { TOOLS[q.tool].set(q.case); auto[q.tool] = true; };
  // 切到還沒答完的題目時，工具若還停在別題自動設的答案上，就放回起始狀態，免得答案先露出來
  const clearAuto = () => { for (const t of TOOL_IDS) if (auto[t]) { TOOLS[t].set(TOOLS[t].start); auto[t] = false; } };
  const resetTools = () => { for (const t of TOOL_IDS) { TOOLS[t].set(TOOLS[t].start); auto[t] = false; } };

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => {
      const st = store.get();
      if (id == null) { tabs.set(String(st.cur)); return; }
      const i = Number(id);
      store.set({ ...st, cur: i });
      if (isDone(st.qs[i], questions[i])) applyCase(questions[i]); else clearAuto();
      render();
    },
  });
  const qEl = h('p', {});
  const opts = h('ul', { class: 'pr-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  const ptr = h('div', { class: 'aj-ptr' });
  const toolHead = h('p', { class: 'pr-toolhead' });
  const toolSlot = h('div', {});
  const count = h('small', {});
  const reset = h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm',
    onclick: () => {
      const st = store.get();
      store.set({ ...st, qs: st.qs.map((s, i) => ({ tries: [], revealed: false, seen: s.seen || isDone(s, questions[i]) })) });
      syncTrace();
      resetTools();
      render();
    },
  }, '全部重來');

  el.append(h('div', { class: 'pr aj' },
    tabs.el,
    h('div', { class: 'pr-q' }, qEl, opts, fb, ptr),
    h('div', { class: 'pr-tool' }, toolHead, toolSlot),
    h('div', { class: 'pr-foot' }, count, reset)));

  function setQ(i, s) {
    const st = store.get();
    const qs = st.qs.slice();
    qs[i] = s;
    store.set({ ...st, qs });
  }
  function pick(oi) {
    const { cur, qs } = store.get();
    const s = qs[cur];
    const q = questions[cur];
    if (isDone(s, q) || s.tries.includes(oi)) return;
    const ns = { ...s, tries: [...s.tries, oi] };
    setQ(cur, ns);
    if (isDone(ns, q)) { syncTrace(); applyCase(q); }
    render();
  }
  function revealNow() {
    const { cur, qs } = store.get();
    setQ(cur, { ...qs[cur], revealed: true });
    syncTrace();
    applyCase(questions[cur]);
    render();
  }
  // 第 ② 條 trace 的自身時間跟著第 3 題是否答完
  function syncTrace() {
    const open = isDone(store.get().qs[2], questions[2]);
    if (open !== traceOpen) { traceOpen = open; drawB(); }
  }

  function drawPointer() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    if (!isDone(qs[cur], q)) { ptr.hidden = true; ptr.replaceChildren(); return; }
    ptr.hidden = false;
    const tip = q.tip();
    if (q.same()) {
      ptr.replaceChildren(h('p', {}, `下面的試算工具現在就是這題的情況：${q.describe()}。${tip}`));
    } else {
      ptr.replaceChildren(
        h('p', {}, `下面的試算工具現在的設定：${q.describe()}。這不是這題的情況。`),
        h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { applyCase(q); drawPointer(); } }, '把工具設回這題的情況'),
        h('p', {}, tip));
    }
  }

  function render() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    const s = qs[cur];
    const done = isDone(s, q);
    syncTrace();
    tabs.set(String(cur));
    qEl.innerHTML = inlineMd(q.q);

    opts.replaceChildren(...orders[cur].map((oi) => {
      const o = q.options[oi];
      const tried = s.tries.includes(oi);
      let tag = '';
      if (done && oi === q.answer) tag = '正解';
      else if (tried) tag = done ? '你選的' : '不對';
      return h('li', {}, h('button', {
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' aj-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'aj-tag' }, `（${tag}）`) : null));
    }));

    const quote = (t) => (t.startsWith('「') ? inlineMd(t) : `「${inlineMd(t)}」`);
    const ansText = quote(q.options[q.answer].text);
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'aj-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
      fb.say(box, 'warn');
    } else {
      const lp = last(s);
      let head;
      let tone;
      if (s.seen) { head = lp === q.answer ? '和答案一致。這題你之前看過答案，這次不計分。' : `答案是${ansText}。這題你之前看過答案，這次不計分。`; tone = 'info'; }
      else if (!s.revealed && lp === q.answer) { head = s.tries.length === 1 ? '<strong>答對了。</strong>' : '<strong>這次對了。</strong>'; tone = 'ok'; }
      else if (s.revealed) { head = `答案是${ansText}。`; tone = 'info'; }
      else { head = `<strong>還是不對。</strong>答案是${ansText}。`; tone = 'bad'; }
      const parts = [`<p>${head}</p>`];
      const wrong = s.tries.filter((t) => t !== q.answer);
      for (const t of wrong) parts.push(`<p>你選的${quote(q.options[t].text)}：${inlineMd(q.options[t].why)}</p>`);
      parts.push(`<p>${wrong.length ? '正解的理由：' : ''}${inlineMd(q.options[q.answer].why)}</p>`);
      parts.push(`<p>${q.explain()}</p>`);
      fb.say(parts.join(''), tone);
    }
    const panel = TOOLS[q.tool].el;
    if (toolSlot.firstChild !== panel) toolSlot.replaceChildren(panel);
    toolHead.textContent = q.panelTitle;
    drawPointer();

    const scored = qs.filter((x, i) => isScored(x, questions[i])).length;
    const tried = qs.filter((x) => x.tries.length || x.revealed).length;
    const anySeen = qs.some((x) => x.seen);
    count.textContent = `答對 ${scored}／${N} 題（作答 ${tried} 題）${anySeen ? '；看過答案後重答的題目不計分' : ''}`;
    reset.disabled = tried === 0;
  }

  onToolChange = drawPointer;
  drawA();
  drawB();
  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, qs } = store.get(); if (isDone(qs[cur], questions[cur])) { applyCase(questions[cur]); drawPointer(); } }
}
