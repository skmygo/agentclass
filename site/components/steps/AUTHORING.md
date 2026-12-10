### `<ac-steps>` ＋ `<ac-step>` 逐步圖解

**用途**：一步一步追蹤程式執行（演算法、遞迴、迴圈），或一個流程的每個階段。每一步亮起對應的程式行、列出當下的變數值（和上一步不同的會標色）。

| 元素 | 屬性 | 說明 |
|---|---|---|
| `<ac-steps>` | `title` | 選填。標題（行內 Markdown） |
| `<ac-step>` | `title` | 建議。步驟名稱 |
| `<ac-step>` | `lines` | 選填。這一步亮起共用程式碼的哪幾行：`"3"`、`"2-4,7"`（1 起算） |
| `<ac-step>` | `vars` | 選填。變數值，`;` 分隔：`"lo=0; hi=6; mid=3"` |

`<ac-steps>` 裡第一個（`<ac-step>` 以外的）程式碼區塊是所有步驟共用的程式碼；每個 `<ac-step>` 的內容是那一步的說明（Markdown）。

````markdown
<ac-steps title="binary_search(nums, 34)">

```python ln
def binary_search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        ...
```

<ac-step title="初始化" lines="2" vars="target=34; lo=0; hi=6">

搜尋範圍是整個陣列。

</ac-step>

<ac-step title="取中間" lines="3-4" vars="target=34; lo=0; hi=6; mid=3">

`mid = (0 + 6) // 2 = 3`。

</ac-step>

</ac-steps>
````

讀者用「上一步／下一步」、步驟編號或鍵盤 ← → 切換。沒有 JS 時程式碼在上、各步驟依序編號列出（含行號與變數）。

**常見錯誤**
- 至少 2 步；每一步的說明 1～3 句，只講這一步改變了什麼。
- `vars` 每一步都列出**全部**要追蹤的變數（不是只列改變的），標色才會正確。
- 變數值是你推算的，請確認與實際執行一致；可以用 `<ac-run>` 附上真的執行結果。
