// main 是正式站現在的內容，由許願工作室在正式部署後推進（只快轉、不強推）。工作室只認得自己推過的 commit：
// 別人直接放進 main 的 commit 如果不在部署的版本裡，之後每次正式部署都推不動 main。
// 工作室自己推的「只部署課程」commit 不在 next 的歷史裡是正常的，不算。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { ROOT } from './helpers.mjs';

const STUDIO = 'agentclass-studio';
const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });

test('直接進 main 的 commit，這個分支都要有（不然正式部署後 main 推不動）', (t) => {
  if (git('rev-parse', '--verify', '--quiet', 'origin/main').status !== 0) return t.skip('沒有 origin/main 可以比');
  const log = git('log', '--format=%an%x09%h %s', 'HEAD..origin/main');
  assert.equal(log.status, 0, log.stderr);
  const foreign = log.stdout.split('\n').filter(Boolean).map((line) => line.split('\t'))
    .filter(([author]) => author !== STUDIO).map(([, commit]) => commit);
  assert.deepEqual(foreign, [], '把 origin/main 用 merge commit 合併進 next（不能 squash），見 CLAUDE.md「約束」');
});
