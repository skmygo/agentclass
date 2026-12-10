# ac-playground：動手改、馬上看結果

## web 模式：HTML／CSS／JavaScript 即時預覽

改左邊任何一個檔案，右邊的預覽約 0.3 秒後更新；`console.log()` 的輸出出現在預覽下方。
預覽在沙盒 iframe 裡執行，碰不到這個頁面。修改會記在瀏覽器裡，按「重設」回到原本的程式碼。

<ac-playground title="計數器按鈕" height="260">

```html
<button id="btn">按我</button>
<p>已經按了 <strong id="count">0</strong> 次</p>
```

```css
button {
  padding: .6rem 1.2rem;
  border: 0;
  border-radius: 8px;
  background: #0b6b66;
  color: white;
  font-size: 1rem;
}
#count { color: #c0432a; }
```

```js
let n = 0;
const btn = document.querySelector("#btn");
btn.addEventListener("click", () => {
  n += 1;
  document.querySelector("#count").textContent = n;
  console.log("click", { n, time: new Date().toLocaleTimeString() });
  if (n === 5) console.warn("已經按 5 次了");
});
console.log("頁面載入完成");
```

</ac-playground>

## 關掉自動執行、故意出錯

`autorun="false"`：改完按「執行」（或 <kbd>Ctrl</kbd>＋<kbd>Enter</kbd>）才更新。
這個範例的 JavaScript 第 3 行呼叫了不存在的函式，錯誤會顯示在 console。

<ac-playground title="錯誤訊息長什麼樣子" autorun="false" height="160">

```html
<p id="msg">等待中…</p>
```

```js
const el = document.querySelector("#msg");
el.textContent = "第 2 行執行了";
showResult(el);
el.textContent = "這一行不會執行";
```

</ac-playground>

## cases 模式：其他語言用預錄的實跑結果

Python 沒辦法在這個頁面裡執行，所以我們在容器裡先把幾組參數**真的跑過一次**，
切換 `n` 就能看到每一組的指令、輸出、結束碼與耗時。程式碼裡的 `{{n}}` 會換成目前的值。

<ac-playground mode="cases" src="./runs/fib.json" title="遞迴版費氏數列有多慢？">

```python title="fib.py"
import sys, time

def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

n = int(sys.argv[1])  # 執行 python3 fib.py {{n}}
t = time.perf_counter()
print(f"fib({n}) = {fib(n)}")
print(f"耗時 {time.perf_counter() - t:.3f} 秒")
```

<script type="application/json">
{
  "params": [
    { "name": "n", "label": "n", "values": ["5", "25", "35", { "value": "none", "label": "不給參數" }] }
  ],
  "cases": [
    { "when": { "n": "5" }, "step": 1 },
    { "when": { "n": "25" }, "step": 2 },
    { "when": { "n": "35" }, "step": 3 },
    { "when": { "n": "none" }, "step": 4 }
  ]
}
</script>

</ac-playground>
