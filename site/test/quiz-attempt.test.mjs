// ac-quiz 的作答流程：第一次答錯先保留答案、舊紀錄照原樣顯示、補充說明不洩漏答案
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  authorHint, canHold, hashStr, heldHint, hintLeaks, isCorrect, isHeld, isPartCorrect, quizSig, recordCheck, recordRetry, validateQuiz,
} from '../components/quiz/shared.js';

const single = { type: 'single', q: 'q', options: ['a', 'b', 'c'], answer: 1 };
const multi = { type: 'multi', q: 'q', options: ['a', 'b', 'c', 'd'], answer: [0, 2] };
const fill1 = { type: 'fill', q: '___', answer: ['644', '0644'] };
const fill3 = { type: 'fill', q: '___ ___ ___', answers: [['126'], ['127'], ['Main', '主分支']] };
const order = { type: 'order', q: 'q', items: ['a', 'b', 'c', 'd'] };
const match = { type: 'match', q: 'q', pairs: [['a', '1'], ['b', '2'], ['c', '3']] };

/** 每一題：[題目, 錯的作答, 對的作答, 錯的補充說明, 再試一次會不會保留內容] */
const CASES = [
  [single, 0, 1, '', false],
  [{ q: 'q', options: ['a', 'b', 'c'], answer: 1 }, 2, 1, '', false], // 沒寫 type 就是單選
  [multi, [0, 1], [2, 0], '有選錯的，或是有漏選的。', false],
  [fill1, ['755'], ['0644'], '', true],
  [fill3, ['126', '1', 'main'], ['126', '127', '主分支'], '3 格裡有 1 格不對。', true],
  [order, [1, 0, 2, 3], [0, 1, 2, 3], '4 項裡有 2 項的位置不對。', true],
  [match, [0, 2, 1], [0, 1, 2], '3 組裡有 2 組不對。', true],
];
const json = (x) => JSON.parse(JSON.stringify(x)); // 存進瀏覽器再讀回來

test('第一次答錯保留答案，重新整理後也一樣；再錯一次才亮出來', () => {
  for (const [q, bad, good, hint, keep] of CASES) {
    const first = json(recordCheck(q, undefined, bad));
    assert.deepEqual(first, { v: bad, checked: true, held: true });
    assert.equal(isHeld(q, first), true, q.type);
    assert.equal(heldHint(q, bad), hint);

    const again = json(recordRetry(first, keep));
    assert.deepEqual(again, { v: keep ? bad : null, checked: false, held: true });
    assert.equal(isHeld(q, again), false, '還沒作答，不是保留狀態');

    const second = json(recordCheck(q, again, bad));
    assert.equal(second.held, false);
    assert.equal(isHeld(q, second), false);

    const right = json(recordCheck(q, again, good));
    assert.deepEqual(right, { v: good, checked: true, held: false });
    assert.equal(isCorrect(q, right.v), true);
  }
});

test('答案亮過之後再答錯，不會再保留一次', () => {
  for (const [q, bad, good, , keep] of CASES) {
    for (const seen of [recordCheck(q, undefined, good), { ...recordCheck(q, undefined, bad), held: false }]) {
      assert.equal(isHeld(q, recordCheck(q, recordRetry(seen, keep), bad)), false);
    }
  }
});

test('舊紀錄（沒有 held 欄位）：答錯的照完整結果顯示，分數不變', () => {
  for (const [q, bad, good, , keep] of CASES) {
    const oldBad = { v: bad, checked: true };
    assert.equal(isHeld(q, oldBad), false);
    assert.equal(isCorrect(q, oldBad.v), false);
    assert.equal(isCorrect(q, { v: good, checked: true }.v), true);
    // 舊紀錄的答案已經看過了：再試一次又答錯，直接給完整結果
    assert.equal(isHeld(q, recordCheck(q, recordRetry(oldBad, keep), bad)), false);
    // 舊紀錄裡還沒檢查的作答（例如排序到一半）：算第一次
    assert.equal(isHeld(q, recordCheck(q, { v: bad, checked: false }, bad)), true);
  }
});

test('canHold：只有兩個選項（項目）的題目答錯就等於知道答案，不保留', () => {
  const two = [
    [{ type: 'single', options: ['a', 'b'], answer: 0 }, 1],
    [{ type: 'multi', options: ['a', 'b'], answer: [0] }, [1]],
    [{ type: 'order', items: ['a', 'b'] }, [1, 0]],
    [{ type: 'match', pairs: [['a', '1'], ['b', '2']] }, [1, 0]],
  ];
  for (const [q, bad] of two) {
    assert.equal(canHold(q), false, q.type);
    assert.deepEqual(recordCheck(q, undefined, bad), { v: bad, checked: true, held: false });
  }
  for (const [q] of CASES) assert.equal(canHold(q), true, q.type);
  assert.equal(canHold({ type: 'unknown' }), false);
});

test('heldHint：全錯時直接說都不對；多選不透露選對了幾個', () => {
  assert.equal(heldHint(fill3, ['', '', '']), '3 格都不對。');
  assert.equal(heldHint(order, [1, 2, 3, 0]), '4 項的位置都不對。');
  assert.equal(heldHint(match, [1, 2, 0]), '3 組都不對。');
  // 只是漏選（選的都對）、全部選錯、多選了一個：說法都一樣
  const said = [[0], [1, 3], [0, 1, 2]].map((v) => heldHint(multi, v));
  assert.equal(new Set(said).size, 1);
});

test('isPartCorrect：逐格判分和整題判分一致', () => {
  assert.deepEqual([0, 1, 2].map((k) => isPartCorrect(fill3, ['１２６', '9', ' main '], k)), [true, false, true]);
  assert.equal(isPartCorrect(fill3, undefined, 0), false);
  assert.equal(isPartCorrect(fill3, ['126'], 5), false);
  assert.deepEqual([0, 1, 2].map((k) => isPartCorrect(match, [0, 2, 1], k)), [true, false, false]);
});

test('hint：只在保留答案時才有意義；沒寫、空白或不是字串就沒有', () => {
  assert.equal(authorHint(single), '');
  assert.equal(authorHint({ ...single, hint: '  想一想：哪一件做錯了救不回來？ ' }), '想一想：哪一件做錯了救不回來？');
  assert.equal(authorHint({ ...single, hint: '   ' }), '');
  assert.equal(authorHint({ ...single, hint: 3 }), '');
  // 什麼時候顯示由 isHeld 決定：第一次答錯才是 true；答對、看答案（held=false）、第二次答錯都不是
  const q = { ...single, hint: '提示' };
  const first = recordCheck(q, undefined, 0);
  assert.equal(isHeld(q, first), true);
  assert.equal(isHeld(q, { ...first, held: false }), false);
  assert.equal(isHeld(q, recordCheck(q, recordRetry(first, false), 0)), false);
  assert.equal(isHeld(q, recordCheck(q, recordRetry(first, false), 1)), false);
});

test('quizSig：補上 hint 不會讓讀者的作答作廢；沒有 hint 的題目簽章和原本一樣', () => {
  const qs = [single, multi, fill3, order, match];
  assert.equal(quizSig(qs), hashStr(JSON.stringify(qs)), '沒有 hint：和加入這個欄位之前的算法相同');
  assert.equal(quizSig(qs.map((q) => ({ ...q, hint: '想一想' }))), quizSig(qs));
  assert.notEqual(quizSig([{ ...single, answer: 2 }]), quizSig([single]), '改答案還是會作廢');
});

test('validateQuiz：hint 要是字串；寫出正確選項原文、放在兩個選項的題目上會警告', () => {
  const msgs = (q) => validateQuiz({ questions: [q] }).map((m) => `${m.level}:${m.message}`);
  assert.deepEqual(msgs({ ...single, hint: '想一想：哪一個比較穩？' }), []);
  assert.deepEqual(msgs(single), []);
  assert.match(msgs({ ...single, hint: 1 }).join(), /^error:.*hint 必須是字串/);
  assert.match(msgs({ ...single, hint: '答案不是 a，是 b' }).join(), /warning:.*hint 裡出現正確答案的原文「b」/);
  assert.match(msgs({ ...multi, hint: '別忘了 `c`' }).join(), /warning:.*原文「c」/);
  assert.deepEqual(msgs({ ...multi, hint: '別忘了 d' }), [], '錯的選項出現在提示裡不算洩漏');
  assert.match(msgs({ ...fill3, hint: '分支叫 Main' }).join(), /warning:.*原文「Main」/);
  assert.deepEqual(msgs({ ...fill1, hint: '三個數字' }), []);
  assert.match(msgs({ type: 'single', q: 'q', options: ['a', 'b'], answer: 0, hint: '想一想' }).join(), /warning:.*hint 不會顯示/);
  assert.match(msgs({ ...single, hint: '第一行\n第二行' }).join(), /warning:.*hint 只能一行/);
  assert.deepEqual(hintLeaks({ ...single, hint: '' }), []);
});

test('單選與多選的選項在畫面上固定打亂一次；提到選項位置的題目照作者的順序', async () => {
  const { optionOrder } = await import('../components/quiz/shared.js');
  const q = { q: '哪一個是質數？', options: ['4', '7', '9', '15'], answer: 1 };
  const order = optionOrder(q, 'quiz-1');
  assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
  assert.notDeepEqual(order, [0, 1, 2, 3]);
  assert.deepEqual(optionOrder(q, 'quiz-1'), order, '同一題每次載入都一樣，存下來的作答對得回去');
  const keep = [0, 1, 2, 3];
  assert.deepEqual(optionOrder({ ...q, options: ['4', '7', '9', '以上皆非'] }, 'quiz-1'), keep);
  for (const explain of ['選項 B 才對。', '**A 不對**：4 是 2×2。**B 對**。', 'C 方向錯了。', '只有第二種才是質數。', '第一句只是語氣很強。', '最後一個不是質數。']) {
    assert.deepEqual(optionOrder({ ...q, explain }, 'quiz-1'), keep, explain);
  }
  for (const explain of ['7 只能被 1 和自己整除。', '用 A/B 測試也一樣。', 'API 回 200。', 'CPU 與 GPU 都可以。']) {
    assert.notDeepEqual(optionOrder({ ...q, explain }, 'quiz-1'), keep, explain);
  }
  assert.equal(quizSig([{ ...q, shuffle: false }]), quizSig([q]), '補上 shuffle 不會讓讀者的作答作廢');
  assert.deepEqual(optionOrder({ ...q, shuffle: false }, 'quiz-1'), keep);
  assert.deepEqual(optionOrder({ q: '對嗎？', options: ['對', '不對'], answer: 0 }, 'quiz-1'), [0, 1]);
  const spread = new Set();
  for (let i = 0; i < 40; i++) spread.add(optionOrder({ ...q, q: `第 ${i} 題` }, 'quiz-1').indexOf(1));
  assert.equal(spread.size, 4, '正解會落在每一個位置');
});
