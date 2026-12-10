# ac-run：真機實跑紀錄

教材裡的指令輸出不是手打的，是在拋棄式容器裡**真的執行過**、由 `site/dev/record-run.mjs` 錄下來的。
讀者看到的結束碼、耗時、顏色都與真機一致；標頭的徽章點開可以看到完整的實跑環境。

## 整份紀錄

<ac-run src="./runs/etc-tour.json">
</ac-run>

## 只顯示其中幾步、覆寫標題

`step="1,4"`：只挑第 1 步（看發行版）與第 4 步（失敗的指令，結束碼 1）。

<ac-run src="./runs/etc-tour.json" step="1,4" title="成功與失敗的指令長什麼樣子">
</ac-run>

## 長輸出自動摺疊

`ls -l /usr/bin | head -n 48` 有 48 行。`max-lines="12"` 讓它先只露出 12 行，按「展開全部 48 行」看完整輸出。

<ac-run src="./runs/usr-bin.json" max-lines="12">
</ac-run>

## 內嵌資料

資料也可以直接寫在元素裡（適合很短的紀錄）。

<ac-run title="內嵌的實跑紀錄">
<script type="application/json">
{
  "schema": "agentclass.run/1",
  "id": "inline-uname",
  "title": "uname",
  "recorded_at": "2026-12-10T22:23:02+08:00",
  "env": { "kind": "docker-sandbox", "image": "alpine:3.20", "os": "Alpine Linux v3.20", "kernel": "7.0.0-34-generic", "arch": "x86_64", "cpus": 2, "memory": "2g" },
  "steps": [
    { "cmd": "uname -m", "cwd": "/", "exit_code": 0, "duration_ms": 38, "output": "x86_64\n", "note": "`uname -m` 印出 CPU 架構。" },
    { "cmd": "seq 1 100000 | tail -n 2", "cwd": "/", "exit_code": 0, "duration_ms": 55, "output": "99999\n100000\n", "truncated": true, "note": "`truncated: true` 表示錄製時輸出太長、只保留了前面一段。" }
  ]
}
</script>
</ac-run>
