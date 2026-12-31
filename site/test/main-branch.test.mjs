// main 是正式站現在的內容，由許願工作室在正式部署後推進（只快轉、不強推）。工作室只認得自己推過的 commit：
// 別人直接放進 main 的 commit 如果不在部署的版本裡，之後每次正式部署都推不動 main。
// 不算的兩種：next 已經有的 commit（正常部署後 main 就是 next 的某一版，工作分支可能比它舊）、
// 工作室自己推的「只部署課程」commit（本來就不在 next 的歷史裡）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { ROOT } from './helpers.mjs';

const STUDIO = 'agentclass-studio';
const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });

test('直接進 main 的 commit，next 或這個分支要有（不然正式部署後 main 推不動）', (t) => {
  for (const ref of ['origin/main', 'origin/next'])
    if (git('rev-parse', '--verify', '--quiet', ref).status !== 0) return t.skip(`沒有 ${ref} 可以比`);
  const log = git('log', '--format=%an%x09%h %s', 'origin/main', '^origin/next', '^HEAD');
  assert.equal(log.status, 0, log.stderr);
  const foreign = log.stdout.split('\n').filter(Boolean).map((line) => line.split('\t'))
    .filter(([author]) => author !== STUDIO).map(([, commit]) => commit);
  assert.deepEqual(foreign, [], '先 git fetch origin 再跑一次；還是失敗就把 origin/main 用 merge commit 合併進 next（不能 squash），見 CLAUDE.md「約束」');
});
