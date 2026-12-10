#!/usr/bin/env node
// 在拋棄式容器裡實際執行指令，輸出 agentclass.run/1 實跑紀錄（給 <ac-run>／<ac-terminal>／<ac-playground mode="cases"> 用）。
//
//   node site/dev/record-run.mjs --image ubuntu:24.04 --out site/components/run/demo/runs/x.json \
//     --id x --title "第一次看 /etc" [--cwd /root] [--setup "apt-get update"]… [--note "第 1 步說明"]… \
//     [--tool git]… [--timeout 120] [--max-output 60000] -- "ls -la --color=always /etc | head" "uname -a"
//
// 容器一律帶 label agentclass.sandbox=1、記憶體 2g、2 核，不給特權、不掛 docker.sock、不用 host network；
// 結束（含中斷）時只刪除自己建立的那個容器。輸出前遮蔽主機名、家目錄、內網與 Tailscale IP、token 形狀字串。
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { StringDecoder } from 'node:string_decoder';
import { writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
const MEMORY = '2g';
const CPUS = '2';
const LABEL = 'agentclass.sandbox=1';

function usage(msg) {
  if (msg) console.error(`record-run: ${msg}`);
  console.error('用法：node site/dev/record-run.mjs --image <映像> --out <檔案.json> [--id x] [--title …] [--cwd /root]\n'
    + '       [--setup "<指令>"]… [--note "<說明>"]… [--tool <名稱>]… [--timeout 秒] [--max-output 字元] -- "<指令1>" "<指令2>"…');
  process.exit(2);
}

function parseArgs(argv) {
  const o = { setup: [], notes: [], tools: [], cmds: [], timeout: 120, maxOutput: 60000, cwd: null };
  const dd = argv.indexOf('--');
  const head = dd >= 0 ? argv.slice(0, dd) : argv;
  o.cmds = dd >= 0 ? argv.slice(dd + 1) : [];
  for (let i = 0; i < head.length; i++) {
    const k = head[i];
    const v = () => { if (i + 1 >= head.length) usage(`${k} 缺少值`); return head[++i]; };
    if (k === '--image') o.image = v();
    else if (k === '--out') o.out = v();
    else if (k === '--id') o.id = v();
    else if (k === '--title') o.title = v();
    else if (k === '--cwd') o.cwd = v();
    else if (k === '--setup') o.setup.push(v());
    else if (k === '--note') o.notes.push(v());
    else if (k === '--tool') o.tools.push(v());
    else if (k === '--timeout') o.timeout = Number(v());
    else if (k === '--max-output') o.maxOutput = Number(v());
    else if (k === '-h' || k === '--help') usage();
    else usage(`不認得的參數 ${k}`);
  }
  if (!o.image) usage('缺少 --image');
  if (!o.out) usage('缺少 --out');
  if (!o.cmds.length) usage('-- 之後至少要有一個指令');
  if (!o.id) o.id = path.basename(o.out).replace(/\.json$/i, '');
  return o;
}

// ---- 遮蔽 ----
const HOST = os.hostname();
const HOME = os.homedir();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MASKS = [
  HOME && HOME !== '/' ? [new RegExp(escRe(HOME), 'g'), '~'] : null,
  HOST ? [new RegExp(`\\b${escRe(HOST)}\\b`, 'gi'), 'host'] : null,
  [/\b10\.131\.\d{1,3}\.\d{1,3}\b/g, '10.x.x.x'],
  [/\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/g, '100.x.x.x'],
  [/\b(gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{20,}|xox[abpr]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g, '[已遮蔽]'],
].filter(Boolean);
export function mask(s) {
  let out = String(s ?? '');
  for (const [re, rep] of MASKS) out = out.replace(re, rep);
  return out;
}

/** ISO 8601，固定 +08:00（台灣時間） */
function isoTaipei(d = new Date()) {
  const t = new Date(d.getTime() + 8 * 3600 * 1000);
  return t.toISOString().replace(/\.\d{3}Z$/, '+08:00');
}

async function docker(args, opts = {}) {
  const { stdout } = await run('docker', args, { maxBuffer: 32 * 1024 * 1024, ...opts });
  return stdout;
}

/** 在容器裡執行一個指令（-t 讓 ls/grep 輸出色碼），收集輸出節奏 */
function execStep(cid, shell, cmd, cwd, { timeout, maxOutput }) {
  return new Promise((resolve) => {
    const args = ['exec', '-t', '-e', 'TERM=xterm-256color', '-e', 'COLUMNS=100', '-e', 'LINES=40'];
    if (cwd) args.push('-w', cwd);
    args.push(cid, shell, '-lc', cmd);
    const t0 = performance.now();
    const child = spawn('docker', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const dec = new StringDecoder('utf8');
    const chunks = [];
    let total = 0;
    let truncated = false;
    const onData = (buf) => {
      const text = dec.write(buf);
      if (!text) return;
      const ms = Math.round(performance.now() - t0);
      if (truncated) return;
      let piece = text;
      if (total + piece.length > maxOutput) { piece = piece.slice(0, Math.max(0, maxOutput - total)); truncated = true; }
      total += piece.length;
      const last = chunks[chunks.length - 1];
      // 相隔 10ms 內的片段合併，紀錄比較精簡
      if (last && ms - last[0] < 10) last[1] += piece; else chunks.push([ms, piece]);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeout * 1000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const rest = dec.end();
      if (rest && !truncated) chunks.push([Math.round(performance.now() - t0), rest]);
      const duration = Math.round(performance.now() - t0);
      // tty 的 \r\n 換成 \n（跨片段的 \r + \n 也處理）
      for (let i = 0; i < chunks.length; i++) {
        let s = chunks[i][1];
        if (s.endsWith('\r') && chunks[i + 1]?.[1].startsWith('\n')) s = s.slice(0, -1);
        chunks[i][1] = mask(s.replace(/\r\n/g, '\n'));
      }
      const output = chunks.map((c) => c[1]).join('');
      resolve({ exit_code: timedOut ? 124 : (code ?? 1), duration_ms: duration, output, chunks: chunks.filter((c) => c[1]), truncated, timedOut });
    });
  });
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  let cid = null;
  const cleanup = async () => {
    if (!cid) return;
    const id = cid;
    cid = null;
    try { await docker(['rm', '-f', id]); } catch { /* 已經不在 */ }
  };
  const onSignal = async () => { await cleanup(); process.exit(130); };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  try {
    cid = (await docker(['run', '-d', '--rm', '--label', LABEL, '--memory', MEMORY, '--cpus', CPUS,
      '--pids-limit', '512', '--security-opt', 'no-new-privileges', o.image, 'sleep', '900'])).trim();
    console.error(`record-run: 容器 ${cid.slice(0, 12)}（${o.image}）`);
    const sh = async (cmd) => (await docker(['exec', cid, 'sh', '-c', cmd])).trim();
    const shell = (await sh('command -v bash || true')) ? 'bash' : 'sh';
    const cwd = o.cwd || (await sh('pwd')) || '/';
    if (o.cwd) await sh(`mkdir -p '${o.cwd.replace(/'/g, "'\\''")}'`);

    for (const s of o.setup) {
      console.error(`record-run: 準備 $ ${s}`);
      try { await docker(['exec', '-w', cwd, cid, shell, '-lc', s]); } catch (e) {
        throw new Error(`準備指令失敗：${s}\n${e.stderr || e.message}`);
      }
    }

    const env = { kind: 'docker-sandbox', image: o.image, image_digest: null, os: null, kernel: null, arch: null, cpus: null, memory: MEMORY, gpu: null, tools: {} };
    try {
      const digests = JSON.parse(await docker(['image', 'inspect', '--format', '{{json .RepoDigests}}', o.image]));
      const d = (digests || []).map((x) => x.split('@')[1]).find(Boolean);
      env.image_digest = d || null;
    } catch { /* 本機建置的映像沒有 digest */ }
    env.os = (await sh('. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME" || uname -s')) || null;
    env.kernel = await sh('uname -r');
    env.arch = await sh('uname -m');
    const nproc = Number(await sh('nproc 2>/dev/null || echo 0')) || null;
    env.cpus = nproc ? Math.min(nproc, Number(CPUS)) : Number(CPUS);
    for (const t of o.tools) {
      const v = await sh(`${t} --version 2>&1 | head -1 || true`).catch(() => '');
      const m = v.match(/\d+(?:\.\d+)+[\w.+-]*/);
      env.tools[t] = m ? m[0] : (v || null);
    }

    const steps = [];
    for (let i = 0; i < o.cmds.length; i++) {
      const cmd = o.cmds[i];
      console.error(`record-run: [${i + 1}/${o.cmds.length}] $ ${cmd}`);
      const r = await execStep(cid, shell, cmd, cwd, o);
      const step = { cmd: mask(cmd), cwd: mask(cwd), exit_code: r.exit_code, duration_ms: r.duration_ms, output: r.output };
      if (r.chunks.length) step.chunks = r.chunks;
      step.truncated = r.truncated;
      if (o.notes[i]) step.note = mask(o.notes[i]);
      if (r.timedOut) step.note = `${step.note ? `${step.note}（` : '（'}超過 ${o.timeout} 秒被中止）`;
      steps.push(step);
      console.error(`record-run:   結束碼 ${r.exit_code}，${r.duration_ms} ms，${r.output.length} 字元${r.truncated ? '（已截斷）' : ''}`);
    }

    const record = {
      schema: 'agentclass.run/1',
      id: o.id,
      title: mask(o.title || o.id),
      recorded_at: isoTaipei(),
      env: JSON.parse(mask(JSON.stringify(env))),
      steps,
    };
    await mkdir(path.dirname(path.resolve(o.out)), { recursive: true });
    await writeFile(o.out, JSON.stringify(record, null, 2) + '\n');
    console.error(`record-run: 已寫入 ${o.out}`);
  } finally {
    await cleanup();
  }
}

main().catch((e) => { console.error(`record-run: ${e.message}`); process.exit(1); });
