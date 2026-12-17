import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inputModeOf } from '../components/quiz/shared.js';

test('inputModeOf：可接受答案全是數字才換成數字鍵盤', () => {
  assert.equal(inputModeOf(['17']), 'numeric');
  assert.equal(inputModeOf(['126', '0126']), 'numeric');
  assert.equal(inputModeOf(['３１']), 'numeric');
  assert.equal(inputModeOf(['0.5', '1']), 'decimal');
  for (const a of [['644', 'u=rw,go=r'], ['2', '兩'], ['-1'], ['1,000'], ['8080:80'], ['192.0.2.1'], ['main'], [''], [], undefined]) {
    assert.equal(inputModeOf(a), null, JSON.stringify(a));
  }
});
