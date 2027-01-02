// <ac-quiz id="…" src="./quiz.json">：測驗（single／multi／fill／order／match），即時回饋、計分、記住作答。
import { AcElement, define, h, uid, inlineMd, inlineText, escapeHtml, icons } from '../lib/index.js';
import {
  authorHint, blanksOf, clozeSegments, inputModeOf, isCorrect, isPartCorrect, isHeld, heldHint, optionOrder, quizSig, recordCheck, recordRetry, seededOrder, TYPE_LABEL,
} from './shared.js';
import './style.css';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const md = (s) => ({ html: inlineMd(s) });

class AcQuiz extends AcElement {
  async setup() {
    const data = await this.readJSON();
    const qs = Array.isArray(data?.questions) ? data.questions : null;
    if (!qs || !qs.length) throw new Error('測驗資料需要 questions 陣列');
    this.data = data;
    this.qs = qs;
    this.sig = quizSig(qs);
    const saved = this.store.get('state');
    this.state = saved && saved.sig === this.sig && saved.a ? saved : { sig: this.sig, a: {} };
    const t = this.getAttribute('title');
    if (t != null) this.removeAttribute('title');
    this.titleText = t || data.title || '小測驗';

    this.scoreEl = h('span', { class: 'ac-quiz__score', 'aria-live': 'polite' });
    this.list = h('ol', { class: 'ac-quiz__list' });
    this.summary = h('div', { class: 'ac-quiz__summary', 'aria-live': 'polite' });
    const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => this.resetAll() },
      h('span', { html: icons.restart }), '全部重來');
    const frame = h('div', { class: 'ac-quiz__frame' },
      h('div', { class: 'ac-quiz__head' },
        h('span', { class: 'ac-quiz__badge' }, '測驗'),
        h('span', { class: 'ac-quiz__title', ...md(this.titleText) }),
        this.scoreEl),
      this.list,
      h('div', { class: 'ac-quiz__foot' }, this.summary, resetBtn));
    this.hideFallback();
    this.append(frame);
    this.renderAll();
  }

  save() { this.store.set('state', this.state); }

  renderAll() {
    this.list.textContent = '';
    this.views = this.qs.map((q, i) => this.renderQ(q, i));
    this.list.append(...this.views.map((v) => v.el));
    this.updateScore();
  }

  updateScore() {
    const n = this.qs.length;
    let done = 0;
    let ok = 0;
    this.qs.forEach((q, i) => {
      const a = this.state.a[i];
      if (a?.checked) { done += 1; if (isCorrect(q, a.v)) ok += 1; }
    });
    this.scoreEl.innerHTML = `答對 <strong>${ok}</strong>／${n}`;
    this.summary.textContent = done === n
      ? (ok === n ? `全部答對，太好了！` : `已全部作答：答對 ${ok} 題，錯的題目可以按「再試一次」。`)
      : `已作答 ${done}／${n} 題`;
    this.summary.classList.toggle('is-complete', done === n);
  }

  /** 一題：回傳 {el}；狀態變化都經過 this.state.a[i] */
  renderQ(q, i) {
    const type = q.type || 'single';
    const qid = uid('ac-quiz-q');
    const li = h('li', { class: `ac-quiz__q ac-quiz__q--${type}` });
    const feedback = h('div', { class: 'ac-quiz__feedback', role: 'status' });
    const checkBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary ac-quiz__check' }, '檢查答案');
    const retryBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-quiz__retry', hidden: true },
      h('span', { html: icons.restart }), '再試一次');
    const revealBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost ac-quiz__reveal', hidden: true }, '看答案');
    const actions = h('div', { class: 'ac-quiz__actions' }, checkBtn, retryBtn, revealBtn);
    const qhead = h('div', { class: 'ac-quiz__qhead' },
      h('span', { class: 'ac-quiz__qno', 'aria-hidden': 'true' }, String(i + 1)),
      h('div', { class: 'ac-quiz__qtext', id: qid }),
      h('span', { class: 'ac-quiz__type' }, TYPE_LABEL[type] || type));
    li.append(qhead);
    // 題目附帶的程式碼／輸出／錯誤訊息（code 欄位）：原樣顯示在題目下方
    if (typeof q.code === 'string' && q.code) li.append(h('pre', { class: 'ac-quiz__code', tabindex: '0' }, h('code', {}, q.code)));
    const qtext = qhead.querySelector('.ac-quiz__qtext');
    const st = () => this.state.a[i] || (this.state.a[i] = { v: null, checked: false });
    let body;
    let getV;
    let setV;
    let lock; // lock(鎖定, 作答, 保留答案)：保留答案時不標出哪些是對的

    if (type === 'single' || type === 'multi') {
      qtext.innerHTML = inlineMd(q.q);
      const name = uid('ac-quiz-opt');
      const inputs = []; // 照原本的索引放，作答紀錄存的也是原本的索引；畫面上的順序另外排
      const shown = [];
      body = h('div', { class: 'ac-quiz__opts', role: type === 'single' ? 'radiogroup' : 'group', 'aria-labelledby': qid });
      optionOrder(q, this.id).forEach((k, pos) => {
        const input = h('input', { type: type === 'single' ? 'radio' : 'checkbox', name, value: String(k), class: 'ac-quiz__input' });
        inputs[k] = input;
        shown.push(input);
        body.append(h('label', { class: 'ac-quiz__opt' }, input,
          h('span', { class: 'ac-quiz__letter', 'aria-hidden': 'true' }, LETTERS[pos] || String(pos + 1)),
          h('span', { class: 'ac-quiz__opttext', ...md(q.options[k]) }),
          h('span', { class: 'ac-quiz__mark', 'aria-hidden': 'true' })));
      });
      getV = () => (type === 'single' ? inputs.findIndex((x) => x.checked) : inputs.map((x, k) => (x.checked ? k : -1)).filter((k) => k >= 0));
      setV = (v) => inputs.forEach((x, k) => { x.checked = type === 'single' ? v === k : Array.isArray(v) && v.includes(k); });
      lock = (on, v, held) => {
        const ans = type === 'single' ? [q.answer] : (q.answer || []);
        inputs.forEach((x, k) => {
          x.disabled = on;
          const lab = x.closest('label');
          const chosen = type === 'single' ? v === k : (v || []).includes(k);
          lab.classList.toggle('is-correct', on && !held && ans.includes(k));
          lab.classList.toggle('is-wrong', on && chosen && !ans.includes(k) && (!held || type === 'single'));
          lab.classList.toggle('is-missed', on && !held && !chosen && ans.includes(k) && type === 'multi');
        });
      };
      if (type === 'single') {
        checkBtn.hidden = true;
        inputs.forEach((x) => x.addEventListener('change', () => check()));
        // 單選是選了就送出。瀏覽器預設的方向鍵會「移到下一個並選取」，鍵盤讀者一按就送出、也選不到中間的選項；
        // 改成方向鍵只移動焦點，按空白鍵才選取
        shown.forEach((x, k) => x.addEventListener('keydown', (e) => {
          const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          if (!d || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          shown[(k + d + shown.length) % shown.length].focus();
        }));
      }
      inputs.forEach((x) => x.addEventListener('change', () => { checkBtn.disabled = type === 'multi' && !getV().length; }));
    } else if (type === 'fill') {
      const segs = clozeSegments(q.q);
      const nBlanks = blanksOf(q).length;
      const inputs = [];
      const mkInput = (k) => {
        const input = h('input', {
          type: 'text', class: 'ac-quiz__blank', inputmode: inputModeOf(blanksOf(q)[k]), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
          'aria-label': nBlanks > 1 ? `第 ${k + 1} 格` : '答案', size: String(Math.max(6, Math.min(24, ...blanksOf(q)[k].map((s) => String(s).length + 2)))),
        });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!st().checked) check(); } });
        inputs.push(input);
        return input;
      };
      if (segs.length > 1) {
        // 空格可能在 `程式碼` 裡：clozeSegments 已把兩側補成完整的程式碼片段，輸入框改用等寬樣式
        segs.forEach((seg, k) => {
          if (seg.text) qtext.append(h('span', md(seg.text)));
          if (k < segs.length - 1) { const inp = mkInput(k); if (seg.code) inp.classList.add('is-code'); qtext.append(inp); }
        });
        body = null;
      } else {
        qtext.innerHTML = inlineMd(q.q);
        body = h('div', { class: 'ac-quiz__fillrow' }, mkInput(0));
      }
      getV = () => inputs.map((x) => x.value);
      setV = (v) => inputs.forEach((x, k) => { x.value = Array.isArray(v) ? (v[k] ?? '') : ''; });
      lock = (on, v, held) => inputs.forEach((x, k) => {
        x.readOnly = on;
        const good = on && isPartCorrect(q, v, k);
        x.classList.toggle('is-correct', on && good && !held);
        x.classList.toggle('is-wrong', on && !good && (!held || inputs.length === 1));
      });
    } else if (type === 'order') {
      qtext.innerHTML = inlineMd(q.q);
      const items = q.items || [];
      body = h('ol', { class: 'ac-quiz__order', 'aria-labelledby': qid });
      let order = seededOrder(items.length, `${i}:${q.q}`);
      let locked = false;
      let marked = false;
      const draw = (focusIdx, focusDir) => {
        body.textContent = '';
        order.forEach((orig, pos) => {
          const up = h('button', { type: 'button', class: 'ac-quiz__mv', 'aria-label': `上移：${inlineText(items[orig])}`, html: icons.chevronDown, disabled: locked || pos === 0 });
          const down = h('button', { type: 'button', class: 'ac-quiz__mv', 'aria-label': `下移：${inlineText(items[orig])}`, html: icons.chevronDown, disabled: locked || pos === order.length - 1 });
          up.classList.add('is-up');
          up.addEventListener('click', () => move(pos, -1));
          down.addEventListener('click', () => move(pos, 1));
          const row = h('li', { class: 'ac-quiz__item', draggable: locked ? 'false' : 'true', 'data-pos': String(pos) },
            h('span', { class: 'ac-quiz__grip', 'aria-hidden': 'true' }, '⋮⋮'),
            h('span', { class: 'ac-quiz__itemno', 'aria-hidden': 'true' }, String(pos + 1)),
            h('span', { class: 'ac-quiz__itemtext', ...md(items[orig]) }),
            h('span', { class: 'ac-quiz__mvs' }, up, down));
          if (marked) row.classList.add(orig === pos ? 'is-correct' : 'is-wrong');
          row.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', String(pos)); e.dataTransfer.effectAllowed = 'move'; row.classList.add('is-dragging'); });
          row.addEventListener('dragend', () => row.classList.remove('is-dragging'));
          row.addEventListener('dragover', (e) => { if (!locked) { e.preventDefault(); row.classList.add('is-over'); } });
          row.addEventListener('dragleave', () => row.classList.remove('is-over'));
          row.addEventListener('drop', (e) => {
            e.preventDefault(); row.classList.remove('is-over');
            const from = Number(e.dataTransfer.getData('text/plain'));
            if (!Number.isInteger(from) || from === pos) return;
            const [x] = order.splice(from, 1);
            order.splice(pos, 0, x);
            changed(); draw();
          });
          body.append(row);
        });
        if (focusIdx != null) {
          const btns = body.children[focusIdx]?.querySelectorAll('.ac-quiz__mv');
          const b = btns?.[focusDir < 0 ? 0 : 1];
          (b && !b.disabled ? b : btns?.[focusDir < 0 ? 1 : 0])?.focus();
        }
      };
      const move = (pos, d) => {
        const to = pos + d;
        if (to < 0 || to >= order.length) return;
        [order[pos], order[to]] = [order[to], order[pos]];
        changed(); draw(to, d);
      };
      const changed = () => { const s = st(); s.v = order.slice(); this.save(); };
      getV = () => order.slice();
      setV = (v) => { if (Array.isArray(v) && v.length === items.length) order = v.slice(); draw(); };
      lock = (on, v, held) => { locked = on; marked = on && !held; draw(); };
      draw();
    } else if (type === 'match') {
      qtext.innerHTML = inlineMd(q.q);
      const pairs = q.pairs || [];
      const rightOrder = seededOrder(pairs.length, `m${i}:${q.q}`);
      const selects = [];
      body = h('div', { class: 'ac-quiz__match' });
      pairs.forEach(([left], k) => {
        const sel = h('select', { class: 'ac-quiz__select', 'aria-label': `${inlineText(left)} 對應到` },
          h('option', { value: '' }, '請選擇…'),
          rightOrder.map((r) => h('option', { value: String(r) }, inlineText(pairs[r][1]))));
        sel.addEventListener('change', () => { const s = st(); s.v = getV(); this.save(); });
        selects.push(sel);
        body.append(h('div', { class: 'ac-quiz__pair' },
          h('span', { class: 'ac-quiz__left', ...md(left) }),
          h('span', { class: 'ac-quiz__arrow', 'aria-hidden': 'true' }, '→'),
          sel));
      });
      getV = () => selects.map((s) => (s.value === '' ? null : Number(s.value)));
      setV = (v) => selects.forEach((s, k) => { s.value = Array.isArray(v) && v[k] != null ? String(v[k]) : ''; });
      lock = (on, v, held) => selects.forEach((s, k) => {
        s.disabled = on;
        const row = s.closest('.ac-quiz__pair');
        row.classList.toggle('is-correct', on && !held && isPartCorrect(q, v, k));
        row.classList.toggle('is-wrong', on && !held && !isPartCorrect(q, v, k));
      });
    } else {
      qtext.innerHTML = inlineMd(q.q);
      body = h('p', { class: 'ac-error' }, `不支援的題型：${type}`);
      getV = () => null; setV = () => {}; lock = () => {};
      checkBtn.hidden = true;
    }
    if (body) li.append(body);
    li.append(actions, feedback);

    /** 照紀錄畫出作答結果：第一次答錯先不給答案與解說，其他情況完整顯示 */
    const showResult = (rec) => {
      const { v } = rec;
      const ok = isCorrect(q, v);
      const held = isHeld(q, rec);
      lock(true, v, held);
      checkBtn.hidden = true;
      retryBtn.hidden = false;
      revealBtn.hidden = !held;
      li.classList.toggle('is-right', ok);
      li.classList.toggle('is-wrongans', !ok);
      feedback.className = `ac-quiz__feedback ${ok ? 'is-ok' : 'is-bad'}`;
      feedback.innerHTML = '';
      feedback.append(h('div', { class: 'ac-quiz__verdict' }, h('span', { html: ok ? icons.check : icons.x }), ok ? '答對了' : '還不對'));
      if (held) {
        const hint = heldHint(q, v);
        if (hint) feedback.append(h('div', { class: 'ac-quiz__hint' }, hint));
        // 作者寫的提示（選填）：指回該想的那一點，不給答案
        const tip = authorHint(q);
        if (tip) feedback.append(h('div', { class: 'ac-quiz__hint ac-quiz__tip', ...md(tip) }));
        return;
      }
      if (!ok) {
        const ans = this.answerHtml(q);
        if (ans) feedback.append(h('div', { class: 'ac-quiz__answer' }, h('span', {}, '正確答案：'), h('span', { html: ans })));
      }
      if (q.explain) feedback.append(h('div', { class: 'ac-quiz__explain', ...md(q.explain) }));
    };
    /**
     * 剛才操作的控制項被停用或藏起來時，把焦點接到「再試一次」，鍵盤與螢幕閱讀器才不會掉回頁首。
     * 滑鼠與觸控不搬：焦點停在按鈕上時，按空白鍵會變成按下按鈕，而不是捲動頁面。
     */
    let byPointer = false;
    li.addEventListener('pointerdown', () => { byPointer = true; });
    li.addEventListener('keydown', () => { byPointer = false; });
    const keepFocus = () => {
      const el = document.activeElement;
      if (!byPointer && (!el || el === document.body || el.disabled || el.hidden)) retryBtn.focus({ preventScroll: true });
    };
    const check = () => {
      const v = getV();
      if (type === 'single' && v < 0) return;
      if (type === 'fill' && v.every((x) => !String(x).trim())) { feedback.className = 'ac-quiz__feedback is-hint'; feedback.textContent = '先填入答案再檢查。'; return; }
      if (type === 'match' && v.some((x) => x == null)) { feedback.className = 'ac-quiz__feedback is-hint'; feedback.textContent = '每一項都選好再檢查。'; return; }
      const rec = recordCheck(q, this.state.a[i], v);
      this.state.a[i] = rec;
      this.save();
      showResult(rec);
      this.updateScore();
      keepFocus();
    };
    const reveal = () => {
      const s = st();
      s.held = false;
      this.save();
      showResult(s);
      keepFocus();
    };
    const retry = () => {
      const choice = type === 'single' || type === 'multi';
      this.state.a[i] = recordRetry(st(), !choice);
      this.save();
      lock(false, null);
      if (choice) setV(null);
      li.classList.remove('is-right', 'is-wrongans');
      feedback.className = 'ac-quiz__feedback';
      feedback.textContent = '';
      retryBtn.hidden = true;
      revealBtn.hidden = true;
      checkBtn.hidden = type === 'single';
      checkBtn.disabled = type === 'multi';
      this.updateScore();
      li.querySelector('input:not([disabled]), select:not([disabled]), .ac-quiz__mv:not([disabled])')?.focus();
    };
    checkBtn.addEventListener('click', check);
    retryBtn.addEventListener('click', retry);
    revealBtn.addEventListener('click', reveal);
    // 按住 Enter 檢查答案時焦點會接到這顆按鈕，長按的重複輸入不能把剛出現的結果清掉
    retryBtn.addEventListener('keydown', (e) => { if (e.repeat) e.preventDefault(); });
    if (type === 'multi') checkBtn.disabled = true;

    // 還原狀態
    const s = this.state.a[i];
    if (s && s.v != null) {
      setV(s.v);
      if (type === 'multi') checkBtn.disabled = !getV().length;
      if (s.checked) showResult(s);
    }
    return { el: li };
  }

  /** 「正確答案」的 HTML（選項等文字照行內 Markdown；填空的答案原樣放進 <code>，不經 Markdown） */
  answerHtml(q) {
    if ((q.type || 'single') === 'fill') {
      const blanks = blanksOf(q);
      return blanks.map((a, k) => `${blanks.length > 1 ? `第 ${k + 1} 格：` : ''}${a.map((x) => `<code>${escapeHtml(x)}</code>`).join(' 或 ')}`).join('；');
    }
    const t = this.answerText(q);
    return t ? inlineMd(t) : '';
  }

  answerText(q) {
    const type = q.type || 'single';
    const letter = (k) => LETTERS[optionOrder(q, this.id).indexOf(k)] || String(k + 1);
    if (type === 'single') return q.options?.[q.answer] != null ? `${letter(q.answer)}. ${q.options[q.answer]}` : '';
    if (type === 'multi') {
      return (q.answer || []).map((k) => [letter(k), k]).sort().map(([l, k]) => `${l}. ${q.options?.[k] ?? ''}`).join('；');
    }
    if (type === 'fill') return blanksOf(q).map((a) => a.join(' 或 ')).join('；');
    if (type === 'order') return (q.items || []).map((x, k) => `${k + 1}. ${x}`).join('　');
    if (type === 'match') return (q.pairs || []).map(([l, r]) => `${l} → ${r}`).join('；');
    return '';
  }

  resetAll() {
    this.state = { sig: this.sig, a: {} };
    this.save();
    this.renderAll();
    this.list.querySelector('input, select, button')?.focus({ preventScroll: true });
  }
}
define('ac-quiz', AcQuiz);
