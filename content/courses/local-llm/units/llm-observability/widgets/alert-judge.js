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
//   - trace：TRACES 四條照抄；self_times() = 這一步的總時長 − 直接子步驟的總時長（前序排列）。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, SLIDER_CSS } from '../../_shared/predict.js';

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

const CSS = `
.aj-tool { display: grid; gap: .65rem; }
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
.aj-row .ac-btn { min-height: 40px; }
.aj-row .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);
  ctx.css(CSS);

  // ── 工具一：告警規則試算 ──
  let machine = 'a';
  const updateA = () => { drawA(); set.refresh(); };
  const machinePick = choiceGroup(Object.entries(MACHINES).map(([id, m]) => ({ id, label: m.label })), {
    label: '這台機器的無害抖動', variant: 'pill', value: 'a',
    onChange: (id) => { if (id == null) return; machine = id; updateA(); },
  });
  const forS = slider(ctx, {
    label: '要持續低於門檻幾分鐘才叫人', min: 0, max: 15, step: 0.25, value: 5,
    fmt: (v) => (v === 0 ? '0 分鐘（一低於門檻就叫）' : mins(v)), onInput: updateA,
  });
  const eps = h('ul', { class: 'aj-eps', 'aria-label': '24 小時裡的四次低水位' });
  const sumA = h('p', { class: 'pr-sum', role: 'status' });
  function drawA() {
    const f = forS.get();
    const { jitter } = MACHINES[machine];
    const list = [...jitter.map((m) => ({ m, real: false })), { m: EVENT_MIN, real: true }];
    eps.replaceChildren(...list.map(({ m, real }) => {
      const at = episodeFires(m, f);
      const s = real ? (at == null ? 'missed' : 'caught') : (at == null ? 'quiet' : 'false');
      const verdict = {
        false: '叫了：誤報',
        quiet: '沒叫',
        caught: at == null ? '' : `叫了：出事後 ${mins(at)}`,
        missed: '沒叫：漏報',
      }[s];
      return h('li', { class: 'aj-ep', 'data-s': s },
        h('span', {}, h('span', {}, real ? `真事件：連續 ${m} 分鐘低於門檻` : `無害抖動：${m} 分鐘`), h('b', {}, verdict)),
        h('div', { class: 'aj-track', 'aria-hidden': 'true' },
          h('i', { style: { width: `${(m / 15) * 100}%` } }),
          h('u', { style: { left: `${(f / 15) * 100}%` } })));
    }));
    const r = evaluateRule(jitter, f);
    sumA.textContent = `24 小時裡叫了 ${r.fires} 次，其中誤報 ${r.falseAlarms} 次；真事件${r.detected ? `抓到了，出事後 ${mins(r.delay)}才叫` : '沒抓到（漏報）'}。`;
  }
  const toolA = h('div', { class: 'aj-tool' },
    h('p', { class: 'pr-fine' }, '門檻固定在「剩餘 VRAM 低於 1.5 GB」。這是第 05 節那段合成的 24 小時紀錄：每 15 秒看一次，藏了 3 次無害的抖動和 1 次真事件。'),
    h('p', { class: 'pr-fine' }, '誤報：無害的抖動也把人叫起來。漏報：真的出事卻沒叫。出事後幾分鐘才叫：就是課文說的偵測延遲。'),
    machinePick.el, forS.el,
    h('p', { class: 'pr-fine' }, '橫條是每次低水位持續多久（整條 15 分鐘），直線是你設的分鐘數：橫條超過直線就會叫。'),
    eps, sumA,
    h('p', { class: 'pr-fine' }, '第一次看到低於門檻算第 0 分鐘，所以「持續 5 分鐘」會在出事後 4.75 分鐘叫。'));

  // ── 工具二：trace 的自身時間 ──
  let traceId = 'slow_retrieve';
  let showSelf = false;
  const tracePick = choiceGroup(Object.entries(TRACES).map(([id, t]) => ({ id, label: t.label })), {
    label: '選一條 trace', variant: 'pill', value: traceId,
    onChange: (id) => { if (id == null) return; traceId = id; updateB(); },
  });
  const selfBtn = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => { showSelf = !showSelf; updateB(); } }, '算出每一步的自身時間');
  const spansEl = h('ol', { class: 'aj-spans', 'aria-label': 'trace 裡的每一步（縮排代表包在上一層裡面）' });
  const sumB = h('div', { class: 'pr-sum', role: 'status' });
  const updateB = () => { drawB(); set.refresh(); };
  function drawB() {
    const { spans } = TRACES[traceId];
    const st = selfTimes(spans);
    const total = spans[0][4];
    const top = st.indexOf(Math.max(...st));
    selfBtn.setAttribute('aria-pressed', String(showSelf));
    spansEl.replaceChildren(...spans.map(([d, name, plain, t0, t1, ok], i) => h('li', {
      class: 'aj-span', style: { '--d': d }, 'data-top': String(showSelf && i === top), 'data-fail': String(!ok),
    },
    h('span', {}, h('span', {}, h('code', {}, name), ' ', h('small', {}, plain)),
      h('b', {}, `總時長 ${fmt(t1 - t0)} ms${showSelf ? `／自身 ${fmt(st[i])} ms` : ''}`)),
    h('div', { class: 'aj-wf', 'aria-hidden': 'true' },
      h('i', { style: { left: `${(t0 / total) * 100}%`, width: `${Math.max(0.6, ((t1 - t0) / total) * 100)}%` } })))));
    if (!showSelf) {
      sumB.textContent = `整次請求的總時長 ${fmt(total)} ms。按「算出每一步的自身時間」看每一步扣掉子步驟後自己花了多少。`;
      return;
    }
    const sum = st.reduce((a, b) => a + b, 0);
    const wasted = spans.filter((s) => !s[5]).reduce((a, s) => a + s[4] - s[3], 0);
    const lines = [
      `自身時間最大的一步是 ${spans[top][1]}（${spans[top][2]}）：${fmt(st[top])} ms，佔總時長 ${Math.round((st[top] / total) * 100)}%。`,
      `檢查：所有步驟的自身時間加起來 = ${fmt(sum)} ms，${sum === total ? '剛好等於' : '不等於'}整次請求的總時長 ${fmt(total)} ms。`,
    ];
    if (wasted) lines.push(`失敗的步驟共 ${fmt(wasted)} ms，佔 ${Math.round((wasted / total) * 100)}%：前兩輪呼叫的外部工具暫時連不上、回了錯誤，模型只好整輪重來；這兩輪的時間與 token 都白燒了。`);
    if (spans[top][1] === 'queue_wait') lines.push('trace 只告訴你「等了很久」，為什麼要等得回機器層的儀表板看（例如排隊數），這就是第 02 節說的兩層缺一不可。');
    sumB.replaceChildren(...lines.map((t) => h('p', {}, t)));
  }
  const toolB = h('div', { class: 'aj-tool' },
    h('p', { class: 'pr-fine' }, 'trace 裡的每一步叫一個 span。縮排代表這一步包在上一層裡面；細條是它從請求開始後的第幾毫秒做到第幾毫秒。'),
    tracePick.el, spansEl, h('div', { class: 'aj-row' }, selfBtn), sumB,
    h('p', { class: 'pr-fine' }, '自身時間（self time）＝這一步的總時長，扣掉直接包在它裡面那幾步的總時長。四條 trace 都是舊實驗場教學用的合成資料。'));

  const rowA = (j, f) => { const r = evaluateRule(j, f); return { ...r, d: r.detected ? mins(r.delay) : '漏報' }; };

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
      explain: () => {
        const j = MACHINES.a.jitter;
        const r = [0, 2, 5, 13].map((f) => ({ f, ...rowA(j, f) }));
        const t = r.map((x) => `設 ${x.f} 分鐘：叫 ${x.fires} 次、誤報 ${x.falseAlarms} 次、${x.detected ? `出事後 ${x.d}叫` : '<strong>真事件漏報</strong>'}`).join('；');
        return `算出來：${t}。誤報是一階一階往下掉的，每一階就是某一次抖動的長度；出事後多久才叫則一路往上加；一旦超過真事件本身的長度，就什麼都抓不到。請 AI 設告警時，要講清楚你想抓的真事件通常持續多久，「持續幾分鐘才叫」不能比它長。`;
      },
      apply: () => { machine = 'a'; machinePick.set('a'); forS.set(13); drawA(); },
    },
    {
      title: '抖動比較長的機器',
      q: '換一台抖動比較長的機器：無害抖動是 2、5、8 分鐘，真事件一樣連續 12 分鐘。要「一次誤報都沒有、真事件也抓得到」，**最少**要持續幾分鐘才叫人？',
      options: [
        { text: '5 分鐘，照課文那台的設定就好', why: '這台的 5 分鐘和 8 分鐘兩次抖動都撐得到 5 分鐘，還是會誤報 2 次。設定要看這台機器自己的抖動。' },
        { text: '比最長的抖動（8 分鐘）稍長，例如 8.25 分鐘', why: '課文的定法：量出最長的無害抖動有多長，取比它稍長的值。8.25 分鐘時三次抖動都不叫，真事件也抓得到。' },
        { text: '12 分鐘，跟真事件一樣長，最安靜', why: '誤報確實是 0、也剛好抓得到，但不是最小：要等出事後將近 12 分鐘才叫，真事件只要再短一點點就漏掉。' },
      ],
      answer: 1,
      explain: () => {
        const j = MACHINES.b.jitter;
        const [a, b, c] = [5, 8.25, 12].map((f) => rowA(j, f));
        return `算出來：設 5 分鐘誤報 ${a.falseAlarms} 次；設 8.25 分鐘誤報 <strong>${b.falseAlarms}</strong> 次、出事後 <strong>${b.d}</strong>才叫；設 12 分鐘誤報 ${c.falseAlarms} 次，但出事後 ${c.d}才叫。對半夜被叫起來的值班人，這代表真的出事時最快也要 8 分鐘後才會知道：抖動越長，能保證的發現速度越差。所以請 AI 設告警時，先要它量出這台機器的無害抖動最長多久、取稍長的值，並告訴你「出事後最慢幾分鐘會叫」；這個延遲太久，就請它找出造成抖動的原因（例如定時跑的批次工作），不要只是一直拉長。`;
      },
      apply: () => { machine = 'b'; machinePick.set('b'); forS.set(8.25); drawA(); },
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
      explain: () => {
        const { spans } = TRACES.slow_retrieve;
        const st = selfTimes(spans);
        const sum = st.reduce((a, b) => a + b, 0);
        return `算出來：每一步的自身時間是 ${spans.map((s, i) => `${s[2]} ${fmt(st[i])} ms`).join('、')}，最大的是「在資料庫裡找相近的段落」。這五個數字加起來 ${st.map(fmt).join('＋')} = <strong>${fmt(sum)} ms</strong>，剛好等於整次請求的總時長，每一毫秒都只算了一次。請 AI 幫你看 trace 時，要它列出每一步的自身時間、指出最大的那一步，並確認加起來等於總時長；只報「哪一步總時長最長」的分析不能收。`;
      },
      apply: () => { traceId = 'slow_retrieve'; tracePick.set('slow_retrieve'); showSelf = true; drawB(); },
      panel: toolB,
      panelTitle: '試算工具：攤開 trace，算每一步的自身時間',
    },
  ];
  questions[0].panel = toolA;
  questions[0].panelTitle = '試算工具：要持續幾分鐘才叫人';
  questions[1].panel = toolA;
  questions[1].panelTitle = '試算工具：要持續幾分鐘才叫人';

  drawA();
  drawB();
  const set = predictSet(ctx, { questions });
}
