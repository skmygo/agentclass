# ac-widget：單元專屬的互動元件

共用元件不夠用時，單元可以帶自己的 ES module（`./widgets/x.js`），寫任何模擬器或視覺化。
元素裡的 Markdown 是**沒有 JS（或載入失敗）時**讀者看到的說明。

## 子網路計算器

拖動前綴長度，看網路位元與主機位元怎麼分；`data-cidr` 屬性是初始值，內嵌 JSON 提供預設組合，
最後一次輸入的值會記在瀏覽器裡。

<ac-widget src="./widgets/subnet.js" height="360" title="IPv4 子網路計算器" data-cidr="192.168.10.37/26">

把 IP 位址的 32 個位元分成「網路」與「主機」兩段：前綴長度 `/26` 表示前 26 位是網路位址，
剩下 6 位給主機，可用 2⁶ − 2 ＝ 62 台。

<script type="application/json">
{ "presets": [
  { "label": "家用 /24", "cidr": "192.168.1.20/24" },
  { "label": "點對點 /30", "cidr": "10.0.0.1/30" },
  { "label": "大型 /16", "cidr": "172.16.5.9/16" }
] }
</script>

</ac-widget>

## 錯誤邊界：mount 失敗

這個 widget 在 `mount()` 裡讀了不存在的資料，會丟出 TypeError。只有這一塊顯示錯誤，
並恢復顯示作者寫的說明；頁面其他部分照常運作。

<ac-widget id="broken" src="./widgets/broken.js" height="120" title="故意壞掉的 widget">

（這段文字是 widget 的靜態說明：載入失敗時讀者至少看得到它。）

</ac-widget>

## 錯誤邊界：執行期錯誤

掛載成功，但按下按鈕時事件處理函式丟錯——錯誤的 stack 指向這個模組，所以一樣會在這一塊顯示提示。

<ac-widget id="late" src="./widgets/late-error.js" title="執行期才出錯">

按鈕按下時會丟出 RangeError。

</ac-widget>
