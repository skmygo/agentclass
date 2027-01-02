/* 由 tools/migrate-legacy 從舊課 dvc-basics 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero：資料的時光機 ═══
   四個 commit 與所有 md5／檔案大小／終端機輸出，全部來自 notebook 的實測
   （DVC 3.67.1；資料＝make_classification 2000 列 12 特徵 random_state=0）。 */
(function () {
  const COMMITS = [
    {
      id: "v1",
      msg: "2000 列訓練資料",
      git:
        "data/raw.csv.dvc  89 B\n" +
        "  outs:\n" +
        "  - md5: <em>84450654…</em>\n" +
        "    size: 470591\n" +
        "    path: raw.csv\n" +
        "data/.gitignore\n" +
        "  /raw.csv\n" +
        ".dvc/config\n" +
        ".dvcignore",
      cache: "files/md5/<em>84/450654…</em>\n\n共 1 份內容\n460 KB 的 CSV 本體",
      ws: "data/raw.csv 2000 列\n  第 0 列 label = 0\n\n.git 目錄  232 KB",
      say:
        "git 裡<b>沒有那份 CSV</b>，只有 89 bytes 的指標檔加一行 <code>.gitignore</code>。" +
        "資料本體躺在 cache 裡，檔名就是它自己的 md5。",
    },
    {
      id: "v2",
      msg: "修掉一筆錯標的資料",
      git:
        "data/raw.csv.dvc  89 B\n" +
        "  outs:\n" +
        "  - md5: <em>464179a4…</em>\n" +
        "      <i>↑ 只有這行變</i>\n" +
        "    size: 470591\n" +
        "      （大小一樣）\n" +
        "    path: raw.csv",
      cache:
        "files/md5/84/450654…\n" +
        "files/md5/<em>46/4179a4…</em>\n\n" +
        "共 2 份內容\n舊的沒被蓋掉",
      ws: "data/raw.csv 2000 列\n  第 0 列 label = 1\n\n資料沒進 git，\n.git 幾乎沒變大",
      say:
        "2000 列裡只改了一格，<code>git diff</code> 就是<b>一行 md5</b>。" +
        "舊那份還在 cache，所以 <code>git checkout</code> ＋ <code>dvc checkout</code> 隨時回得去。",
    },
    {
      id: "v3",
      msg: "建立訓練管線 max_depth=4",
      git:
        "data/raw.csv.dvc\n" +
        "params.yaml\n" +
        "  max_depth: 4\n" +
        "train.py\n" +
        "dvc.yaml\n" +
        "dvc.lock  <i>← 執行收據</i>\n" +
        "  metrics <em>f3cba656…</em>\n" +
        "  model   <em>a60efcb3…</em>\n" +
        ".gitignore\n" +
        "  /model.pkl\n" +
        "  /metrics.json",
      cache:
        "84/450654… v1 資料\n" +
        "46/4179a4… v2 資料\n" +
        "<em>a6/0efcb3…</em> model.pkl\n" +
        "           130,864 B\n" +
        "<em>f3/cba656…</em> metrics\n\n" +
        "共 4 份內容",
      ws:
        'model.pkl  130,864 B\nmetrics.json\n  {"auc": <i>0.95318</i>,\n   "n_rows": 2000}',
      say:
        "模型檔也交給 DVC 了——<b>課名的「模型」那一半就是這樣做的</b>。" +
        "git 多的是 <code>dvc.lock</code>：把資料、程式、參數、產物的 md5 全部釘在一起。",
    },
    {
      id: "v4",
      msg: "調參 max_depth 4 → 12",
      git:
        "params.yaml\n" +
        "  max_depth: <em>12</em> <i>← 一行</i>\n" +
        "dvc.lock\n" +
        "  data/raw.csv\n" +
        "    464179a4…（沒變）\n" +
        "  max_depth: 12\n" +
        "  metrics <em>10c755a9…</em>\n" +
        "  model   <em>9cb77611…</em>",
      cache:
        "84/450654… 46/4179a4…\n" +
        "a6/0efcb3… f3/cba656…\n" +
        "<em>9c/b77611…</em> model.pkl\n" +
        "           992,931 B\n" +
        "<em>10/c755a9…</em> metrics\n\n" +
        "共 6 份內容\n.dvc/cache 2,092 KB",
      ws:
        'model.pkl  992,931 B\nmetrics.json\n  {"auc": <i>0.97287</i>,\n   "n_rows": 2000}\n\n.git 目錄  348 KB',
      say:
        "只改了參數，<b>資料一個 byte 都沒被複製</b>（md5 沒變，DVC 認得出是同一份）。" +
        "四個版本跑完，<code>.git</code> 還是 348 KB。",
    },
  ];

  const REPROS = [
    {
      k: "什麼都不改",
      lines: [
        ["dim", "'data/raw.csv.dvc' didn't change, skipping"],
        ["skip", "Stage 'prepare' didn't change, skipping"],
        ["skip", "Stage 'train' didn't change, skipping"],
        ["dim", "Data and pipelines are up to date."],
      ],
      tally: "0 個 stage 重跑，1.4 秒。<b>dvc repro 不是「重跑」，是「檢查有沒有必要跑」。</b>",
    },
    {
      k: "改 params.yaml",
      lines: [
        ["dim", "'data/raw.csv.dvc' didn't change, skipping"],
        ["skip", "Stage 'prepare' didn't change, skipping"],
        ["run", "Running stage 'train':"],
        ["dim", "> python train.py"],
        ["dim", "auc = 0.95318"],
      ],
      tally: "1 個 stage 重跑，2.9 秒。切分資料那步的依賴沒變，DVC 沒有理由重做。",
    },
    {
      k: "改 data/raw.csv",
      lines: [
        ["dim", "'data/raw.csv.dvc' didn't change, skipping"],
        ["run", "Running stage 'prepare':"],
        ["dim", "> python prepare.py"],
        ["dim", "prepare: 2200 列 -> train 1650 / test 550"],
        ["run", "Running stage 'train':"],
        ["dim", "> python train.py"],
        ["dim", "auc = 0.94527"],
      ],
      tally: "2 個 stage 重跑，4.9 秒。上游的產物變了，整條下游都得重算。",
    },
    {
      k: "改回跑過的參數",
      lines: [
        ["dim", "'data/raw.csv.dvc' didn't change, skipping"],
        ["skip", "Stage 'prepare' didn't change, skipping"],
        ["skip", "Stage 'train' is cached - skipping run, checking out outputs"],
      ],
      tally: "0 個 stage 重跑：這組組合以前算過，產物直接從 cache 撈回來（run cache）。",
    },
  ];

  const rail = document.getElementById("tm-rail");
  const chips = document.getElementById("tm-chips");
  const gitEl = document.getElementById("tm-git");
  const cacheEl = document.getElementById("tm-cache");
  const wsEl = document.getElementById("tm-ws");
  const sayEl = document.getElementById("tm-say");
  const outEl = document.getElementById("tm-out");
  const tallyEl = document.getElementById("tm-tally");

  function showCommit(i) {
    const c = COMMITS[i];
    gitEl.innerHTML = c.git;
    cacheEl.innerHTML = c.cache;
    wsEl.innerHTML = c.ws;
    sayEl.innerHTML = c.say;
    rail.querySelectorAll("button").forEach((b, j) => b.classList.toggle("on", i === j));
  }

  function showRepro(i) {
    const r = REPROS[i];
    outEl.innerHTML =
      '<span class="dim">$ dvc repro</span>\n' +
      r.lines.map((l) => '<span class="' + l[0] + '">' + l[1] + "</span>").join("\n");
    tallyEl.innerHTML = r.tally;
    chips.querySelectorAll("button").forEach((b, j) => b.classList.toggle("on", i === j));
  }

  COMMITS.forEach((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = "<b>" + c.id + "</b><span>" + c.msg + "</span>";
    b.addEventListener("click", () => showCommit(i));
    rail.appendChild(b);
  });
  REPROS.forEach((r, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = r.k;
    b.addEventListener("click", () => showRepro(i));
    chips.appendChild(b);
  });

  showCommit(0);
  showRepro(1);
})();
