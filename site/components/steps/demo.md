# ac-steps：逐步圖解

以下範例與 `docs/AUTHORING.md` 的寫法相同。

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
