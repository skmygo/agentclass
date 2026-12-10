# ac-terminal：終端機回放

同一份實跑紀錄（`agentclass.run/1`）的**回放**：指令逐字打出，輸出照錄製時的真實節奏出現
（第 4 步的部署腳本每一段之間真的有停頓，過長的停頓會壓縮到 1.2 秒）。

點一下終端機畫面後可以用鍵盤：<kbd>空白鍵</kbd> 播放／暫停、<kbd>→</kbd> 下一步、<kbd>←</kbd> 上一步。

## 完整回放

<ac-terminal src="./runs/chmod.json">
</ac-terminal>

## 進入畫面自動播放、2 倍速、較矮的終端機

`autoplay speed="2" rows="10"`：捲到這裡才開始播放。

<ac-terminal src="./runs/chmod.json" autoplay speed="2" rows="10" title="chmod 之前與之後">
</ac-terminal>

## 只回放其中幾步

`step="3-4"`：只看「加上執行權限 → 成功執行」這兩步。

<ac-terminal src="./runs/chmod.json" step="3-4" rows="8" title="加上 x 權限再執行">
</ac-terminal>
