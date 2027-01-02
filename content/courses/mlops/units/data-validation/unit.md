---
title: "資料驗證：用 pandera 幫資料寫合約"
summary: "管線最常見的故障不是 bug，是上游資料悄悄變了。逐欄型別、範圍、唯一、允許值寫成 schema，lazy 一次列出全部違約、合約存成 YAML 進版控，再接成 Dagster 的擋門檢查——壞資料進不了訓練。"
legacy_lab:
  path: content/mlops/data-validation/data-validation_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/data-validation（tag legacy-2026-12-10）轉換而來。 -->

管線最貴的故障，通常沒有錯誤訊息：上游把金額的單位從元改成分、把 `amount` 改名成 `total`、多送一個沒見過的國家代碼——你的程式照樣跑完，報表照樣寄出，只是全錯。**資料驗證就是在入口簽一份合約**：這批資料應該長什麼樣，寫成程式碼，每一批都對一次。下面這台檢查機就是一份合約——點格子把值弄壞，看它怎麼回應：

<ac-legacy>
<div class="hero-demo" id="dv-demo">
  <p class="dv-hint">
    點任何一格，把值換成「上游可能送來的意外」（再點一次換下一種、繞回乾淨值）；點欄名 <b>amount</b> 可以模擬上游把它改名成 <b>total</b>。
  </p>
  <div class="dv-scroll">
    <table>
      <thead>
        <tr>
          <th>order_id</th>
          <th>customer</th>
          <th><button type="button" id="dv-rename" class="dv-col">amount</button></th>
          <th>country</th>
        </tr>
      </thead>
      <tbody id="dv-rows"></tbody>
    </table>
  </div>
  <div class="dv-verdict" id="dv-verdict"></div>
  <div class="dv-scroll">
    <table class="dv-fc">
      <thead>
        <tr><th>schema_context</th><th>column</th><th>check</th><th>failure_case</th><th>index</th></tr>
      </thead>
      <tbody id="dv-fc"></tbody>
    </table>
  </div>
  <div id="dv-none" class="dv-empty"></div>
  <button type="button" class="dv-reset" id="dv-reset">回到乾淨資料</button>
</div>
</ac-legacy>

<ac-callout type="note">

表格是 notebook 那份訂單資料的前 6 列；`check` 欄位的字串（`greater_than(0)`、`isin(['TW', 'JP', 'US'])`、`not_nullable`、`field_uniqueness`…）全部是 notebook 的實測輸出（pandera 0.33）——你在自己的管線上看到的就是這些字。

</ac-callout>

## 01 · 不會拋例外的那種壞掉

上一課的模型監控處理「模型上線之後」——用統計量看輸入分佈有沒有慢慢飄走。這一課處理更前面的一步：**資料剛進管線的那一刻**。因為大部分的資料事故，在監控看到之前就已經污染了下游。

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th>上游做了什麼</th><th>你的程式會怎樣</th><th>你什麼時候會知道</th></tr>
    <tr><td>欄位改名（<code>amount</code> → <code>total</code>）</td><td class="no">KeyError，會炸</td><td>馬上（這是最幸運的一種）</td></tr>
    <tr><td>單位變了（元 → 分）</td><td>照算，答案全錯</td><td>有人覺得數字怪怪的時候</td></tr>
    <tr><td>多了一批 <code>NaN</code></td><td>平均值悄悄偏移，或某些列被靜靜丟掉</td><td>可能永遠不會</td></tr>
    <tr><td>類別欄多一個新值</td><td>one-hot 多出沒見過的欄，或被當成未知值</td><td>模型準確率慢慢掉</td></tr>
    <tr><td>主鍵重複（抓了兩次）</td><td>每個客戶被算兩次，指標整體膨脹</td><td>季報對不起來的時候</td></tr>
  </table>
</div>
</ac-legacy>

第一列以外，**全部都不會拋例外**。管線很開心地把錯的答案算完、存好、發出去——這才是最貴的失敗，因為它會一路傳到報表、模型與決策，而且很久以後才被發現。

資料驗證換掉的就是這件事：**把安靜的錯誤變成吵鬧的錯誤**。做法不是統計，是合約——把「這份資料應該長什麼樣」寫成程式碼，每一批進來都對一次；不合約就擋下來，而且說清楚是哪一列、哪一欄、違反哪一條。`pandera` 就是做這件事的套件：語法像 pydantic，但主角是 DataFrame。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：500 筆假訂單與它的合約</a>

## 02 · 一本字典：欄位名 → 這一欄的規矩

```python
import pandera.pandas as pa      # 注意這個路徑：pandas 後端在子模組裡（實測 pandera 0.33.1）

order_schema = pa.DataFrameSchema(
    {
        "order_id": pa.Column(int,   pa.Check.ge(0), unique=True),
        "customer": pa.Column(int,   pa.Check.between(1, 59)),
        "amount":   pa.Column(float, pa.Check.gt(0), nullable=False),
        "returned": pa.Column(bool),
        "country":  pa.Column(str,   pa.Check.isin(["TW", "JP", "US"])),
    },
    checks=pa.Check(lambda d: len(d) >= 400, error="at least 400 rows"),   # ← 表級：整張表的規矩
)

orders = order_schema.validate(orders)      # 通過就原樣回傳，可以直接串在管道裡
```

每一欄用 `pa.Column` 宣告：第一個參數是型別，後面接檢查（`ge`／`gt`／`between`／`isin`）、`unique=True`（主鍵不可重複）、`nullable=False`（不可以有空值）。最後那個 `checks=`（複數、放在整張表那一層）拿到的是整個 DataFrame——這裡放的是最實用的一條：**至少要有 400 列**。上游只回傳一半資料是非常常見的故障，而且單看每一欄都完全正常。

**通過的話 `validate()` 把資料原樣回傳**（內容一模一樣，只是新物件）。這個設計讓驗證變成資料流的一站，而不是額外一句 if：`df = schema.validate(load_orders())`。實測 500 列全部通過。

順帶一提第一行的 `import pandera.pandas as pa`：網路上很多範例寫的是 `import pandera as pa`——實測還能用，但會噴 `FutureWarning: Importing pandas-specific classes and functions from the top-level pandera module will be removed in a future version of pandera.` 新程式一律用子模組那條路徑。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：把腦袋裡的規矩寫成程式碼</a>

## 03 · `SchemaError` 與 `SchemaErrors`：差一個 s，差很多

合約寫得對不對，看它「通過」是看不出來的——**要看它擋不擋得住壞資料**。把四筆資料弄壞（第 0 列金額 −50、第 1 列國家 `XX`、第 2 列客戶 99、第 3 列金額 `NaN`）之後，直接 `validate()` 的結果是：

```text
Column 'customer' failed element-wise validator number 0: in_range(1, 59) failure cases: 99
```

<strong>只講了一個。</strong>另外三個問題還在資料裡，但你得先修好這一個、再跑一次才會看到下一個——四個問題就是四輪。開發時這樣很方便（訊息短），生產環境則是災難：每一輪都要重跑一次上游、重等一次 ETL。

```python
try:
    order_schema.validate(bad_orders, lazy=True)          # ← 只多這一個參數
except pa.errors.SchemaErrors as e:                       # ← 複數！
    print(e.failure_cases)

  schema_context    column                     check failure_case  index
0         Column  customer           in_range(1, 59)           99      2
1         Column    amount              not_nullable          NaN      3
2         Column    amount           greater_than(0)        -50.0      0
3         Column   country  isin(['TW', 'JP', 'US'])           XX      1
```

`e.failure_cases` 是這一課最該記住的東西——**一張 DataFrame，每一列是一筆違約**：`column`（哪一欄）、`check`（違反哪一條）、`failure_case`（壞掉的那個值本身）、`index`（**哪一列**，可以直接拿去 `df.loc[...]` 撈出來看）。有了它，你能做三件單一錯誤訊息做不到的事：**一次修完**、**把表寄給上游**（對方不用問「你說的壞資料是哪一筆」）、以及第 8 節要做的——**把它掛在管線的檢查結果上**。

<strong>生產環境一律 `lazy=True`</strong>。這是本課最實用的一條規則。

<ac-legacy>
<div class="tw">
  <table class="cmp w4">
    <tr><th>上游做了什麼</th><th>check</th><th>failure_case</th><th>index</th></tr>
    <tr><td>型別變了（int → float）</td><td><code>dtype('int64')</code></td><td>float64</td><td class="no">None</td></tr>
    <tr><td>主鍵重複（抓了兩次）</td><td><code>field_uniqueness</code></td><td>0</td><td>0 與 10（<b>兩列都報</b>）</td></tr>
    <tr><td>多了缺值</td><td><code>not_nullable</code></td><td>NaN</td><td>5</td></tr>
    <tr><td>類別多一個新值</td><td><code>isin(['TW', 'JP', 'US'])</code></td><td>KR</td><td>7</td></tr>
    <tr><td>欄位改名 <code>amount</code> → <code>total</code></td><td><code>column_in_dataframe</code></td><td>amount</td><td class="no">None</td></tr>
    <tr><td>只回傳 100 列</td><td><code>at least 400 rows</code></td><td>False</td><td class="no">None</td></tr>
  </table>
</div>
</ac-legacy>

看最後兩列：它們的 `schema_context` 是 `DataFrameSchema` 而不是 `Column`，`index` 是空的——因為問題不在某一列的值，是**整張表的形狀**。順帶一提，欄位改名是唯一一種「不驗證也會炸」的變化，但合約讓它在入口就炸、而且指名道姓，而不是在第 40 行的 `df["amount"] * 1.05` 才炸。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣–3️⃣ 節：六種變化，一次撞完</a>

## 04 · 一欄看不出來的規矩：跨欄、分組、格式

真實的資料規則常常跨欄：退款不可以超過訂單金額、每個國家至少要有 100 筆（不然這批八成只抓到一部分）、訂單編號要符合 `國碼-四位數`、日期不可以是未來。這些都靠 `pa.Check` 加一個你自己寫的函式，放在欄裡（拿到那一欄的 Series）或放在表那一層（拿到整張表）。

```python
rich_schema = pa.DataFrameSchema(
    {
        "sku":        pa.Column(str, pa.Check.str_matches(r"^[A-Z]{2}-\d{4}$")),
        "ordered_at": pa.Column(pa.DateTime, pa.Check.le(pd.Timestamp("2026-09-30"))),
        # …其餘欄位
    },
    checks=[
        pa.Check(lambda d: d["refund"] <= d["amount"], error="refund 不可超過 amount"),          # 回傳 Series
        pa.Check(lambda d: d.groupby("country").size().min() >= 100, error="每個國家至少 100 筆"),  # 回傳 bool
    ],
)
```

**這裡有一個決定「錯誤訊息有多好用」的細節**：你的函式回傳什麼，決定 pandera 能不能告訴你「哪一列壞掉」。

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th>函式回傳</th><th>pandera 怎麼判</th><th>出事時你知道什麼</th></tr>
    <tr><td class="ok">布林 Series（每列一個）</td><td>逐列判定</td><td class="ok">哪一列、那一列長什麼樣</td></tr>
    <tr><td>單一 bool（<code>.all()</code>、比大小）</td><td>整批判定</td><td class="no">只知道「這批不合格」</td></tr>
  </table>
</div>
</ac-legacy>

```text
// 回傳 Series（refund 超過 amount）——連壞掉那一列的每個欄位值都印出來
DataFrameSchema 'None' failed element-wise validator number 0: <Check <lambda>: refund 不可超過
 amount> failure cases: 0, 51, 581.0, False, US, 582.0, US-1000, 2026-08-27 00:00:00

// 回傳 bool（每國至少 100 筆）——只有一句「這批不合格」
DataFrameSchema 'None' failed series or dataframe validator 1: <Check <lambda>: 每個國家至少 100 筆>
```

第一段訊息把**壞掉那一列的每一個欄位值**都印出來了（實測 8 欄的表就是 8 個值，`failure_cases` 也會是 8 列、`index` 全是 0——講的是同一列，**看 index 不要看筆數**）；第二列只有一句「這批不合格」。兩種都對，但**能寫成 Series 就寫成 Series**：出事時你會很感謝當初多想了那三秒。

還有一個 `element_wise=True`：讓你的函式一次只拿到一個值，寫起來最直覺，代價是它是 Python 迴圈、比向量化慢。留給真的沒辦法向量化的邏輯就好。另外，每一條自訂檢查都要給 `error=`——不然訊息裡只會有一個`<lambda>` 和它在清單裡的編號。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：五種跨欄規則各弄壞一次</a>

## 05 · `DataFrameModel`、`coerce`、`strict`

```python
class Orders(pa.DataFrameModel):
    order_id: int  = pa.Field(ge=0, unique=True)
    customer: int  = pa.Field(in_range={"min_value": 1, "max_value": 59})
    amount:   float = pa.Field(gt=0, nullable=False)
    returned: bool
    country:  str  = pa.Field(isin=["TW", "JP", "US"])

    class Config:
        coerce = True     # 字串數字自動轉型
        strict = True     # 多出來的欄位一律擋下

    @pa.check("amount", name="整數元")
    def amount_is_whole(cls, s):
        return s % 1 == 0

    @pa.dataframe_check(error="退貨率不可超過 30%")
    def return_rate(cls, df):
        return df["returned"].mean() <= 0.30
```

同一份合約的第二種寫法：用**型別註記**宣告欄位，用過 pydantic 就會覺得很熟。實測驗同一份髒資料，結果與字典版一模一樣（4 筆違約、同樣的 `check` 名稱）——**它們是同一個東西的兩張臉**，`Orders.to_schema()` 隨時能轉回字典版。

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th></th><th><code>DataFrameSchema</code>（字典）</th><th><code>DataFrameModel</code>（class）</th></tr>
    <tr><td>形狀</td><td>一個物件，可以在執行時組出來</td><td>一個類別，寫死在程式碼裡</td></tr>
    <tr><td>適合</td><td>欄位是動態的（設定檔、依日期生成）</td><td>欄位固定，全公司共用同一份定義</td></tr>
    <tr><td>好處</td><td>可以塞進 dict、迴圈、<code>to_yaml()</code></td><td>型別註記能當函式簽名 <code>DataFrame[Orders]</code>，編輯器會補全</td></tr>
  </table>
</div>
</ac-legacy>

團隊裡選一種寫，別兩種混著用。至於 `Config` 那兩個開關，它們解決的是完全不同的問題：

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th>開關</th><th>擋掉什麼</th></tr>
    <tr><td><code>coerce = True</code></td><td>CSV 讀進來整欄是字串——先轉再驗，<b>轉不動才報錯</b>，而且指名是哪個值</td></tr>
    <tr><td>（沒開 coerce）</td><td>字串欄對上 <code>int</code> 宣告直接被拒</td></tr>
    <tr><td><code>strict = True</code></td><td>上游偷偷多送一欄（多半沒事，直到有人寫 <code>get_dummies</code> 或 <code>to_sql</code>）</td></tr>
    <tr><td><code>strict = "filter"</code></td><td>更務實的第三條路：<b>把不在合約裡的欄位直接砍掉</b>（不報錯，回傳只剩宣告過的欄位）</td></tr>
  </table>
</div>
</ac-legacy>

```text
// coerce=True，但某一格是 "abc"
Error while coercing 'order_id' to type int64: Could not coerce <class 'pandas.Series'>
 data_container into type int64:   index failure_case  0      1          abc

// 沒開 coerce，整欄字串對上 int 宣告
expected series 'order_id' to have type int64, got str

// strict=True，資料多了一欄 internal_debug_flag
column 'internal_debug_flag' not in DataFrameSchema {'order_id': ..., 'country': ...}
```

**一個很多人搞錯的地方**：`strict` 只管一個方向——「資料多送了合約沒有的欄位」。「資料少了合約要求的欄位」不管你開不開 strict，本來就會被 `column_in_dataframe` 擋下來。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：class 版與兩個開關的實測</a>

## 06 · 最容易寫錯的一節

型別是合約裡最基本的一條，也是最常寫不對的一條。三個一定會撞到的坑，實測結果都在這裡：

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th>資料是</th><th>合約寫</th><th>結果</th></tr>
    <tr><td>沒有時區的時間</td><td><code>pa.Column(pa.DateTime)</code></td><td class="ok">✅ 通過</td></tr>
    <tr><td>帶時區的時間（資料庫撈出來的）</td><td><code>pa.Column(pa.DateTime)</code></td><td class="no">❌ 型別不符</td></tr>
    <tr><td>帶時區的時間</td><td><code>pa.Column("datetime64[ns, UTC]")</code></td><td class="no">❌ 還是不過——單位也要對</td></tr>
    <tr><td>帶時區的時間</td><td><code>pa.Column("datetime64[ns, UTC]", coerce=True)</code></td><td class="ok">✅ 通過</td></tr>
    <tr><td>字串日期（CSV 讀進來的）</td><td><code>pa.Column(pa.DateTime)</code></td><td class="no">❌ 型別不符</td></tr>
    <tr><td>字串日期</td><td><code>pa.Column(pa.DateTime, coerce=True)</code></td><td class="ok">✅ 通過</td></tr>
    <tr><td><code>category</code> 欄（省記憶體）</td><td><code>pa.Column(str)</code></td><td class="no">❌ 型別不符</td></tr>
    <tr><td><code>category</code> 欄</td><td><code>pa.Column(pa.Category, pa.Check.isin([...]))</code></td><td class="ok">✅ 通過（同時管住型別與允許值）</td></tr>
  </table>
</div>
</ac-legacy>

```text
expected series 'ts' to have type datetime64[ns], got datetime64[us, UTC]        // 帶時區
expected series 'ts' to have type datetime64[ns, UTC], got datetime64[us, UTC]   // 連單位都寫死也不過
expected series 'ts' to have type datetime64[ns], got str                        // 字串日期
expected series 'country' to have type string[python], got category             // 分類欄
```

看第 3 列與第 4 列：同樣的資料、同樣的宣告，差別只有 `coerce=True`。這就是本節的結論——**型別宣告是給人看的意圖，`coerce` 才是務實的執行策略**。把宣告寫死成某個精確 dtype，等於把合約綁死在某個 pandas 版本上；開 `coerce` 之後，轉不動的值（`"2026-13-45"`、`"N/A"`）反而會在入口就被指名，而不是變成 `NaT` 之後靜靜影響統計。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：八種型別組合的對照表</a>

## 07 · 先讓資料寫草稿，再把合約存成設定檔

一張三十欄的表要一欄一欄想「型別是什麼、範圍多少」，會寫到放棄。`pa.infer_schema(df)` 看一眼資料就生一份草稿——但**它產出的東西不能直接用**：

```python
pa.infer_schema(orders).to_yaml()

columns:
  order_id:
    dtype: int64
    greater_than_or_equal_to: 0.0
    less_than_or_equal_to: 499.0      # ← 這批剛好 500 筆，所以最大編號是 499
  amount:
    dtype: float64
    greater_than_or_equal_to: 6.0     # ← 「今天最小的一筆訂單是 6 元」不是業務規則
    less_than_or_equal_to: 2644.0
```

它把「這批資料剛好的樣子」寫成了規矩：明天第 501 筆訂單進來就違約了。正確用法是**用它省下打字的力氣，然後人工把每一條改成業務上真正的規矩**——無意義的界線刪掉，真正的界線寫進去（金額必須大於 0、國家只有那三個）。

改完之後，`schema.to_yaml()` 把合約變成一份設定檔：PR 上看得到「這次把 `country` 多加了一個 `KR`」、資料工程與後端可以共用同一份定義、不同環境可以載不同的合約。`from_yaml()` 載回來驗證行為一模一樣——**但有一半沒被存進去**：

```python
order_schema.to_yaml()

columns:
  order_id: {dtype: int64, unique: true, greater_than_or_equal_to: 0}
  customer: {dtype: int64, in_range: {min_value: 1, max_value: 59}}
  ...
checks: null          # ← 那條「至少 400 列」不見了
```

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th>拿什麼去驗</th><th>原本的 schema</th><th>YAML 載回來的</th></tr>
    <tr><td>四筆壞資料的 500 列（全是欄位規則）</td><td>4 筆違約</td><td class="ok">4 筆——完全一致</td></tr>
    <tr><td>乾淨、但只回傳 100 列（只違反表級規則）</td><td>1 筆違約</td><td class="no">0 筆——直接放行</td></tr>
  </table>
</div>
</ac-legacy>

原因不難理解：表級的 `checks=` 是 Python lambda，沒辦法用 YAML 表達（欄位層的內建檢查——連 `str_matches` 的正規表達式——都存得下來）。所以真實專案的合約通常是**兩層**：欄位規則走 YAML，跨欄與整批的規則留在程式碼裡。<strong>知道哪一半沒被存進去，比記住這個限制更重要。</strong>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：YAML 來回一趟，親手比對違約數</a>

## 08 · 合約變成擋得住下游的閘門

到這裡合約已經很完整了，但它還只是「你手動跑的一個函式」。最後一步是接進管線，讓它在每一批資料進來時自動執行，而且——**不合格的資料，下游根本不准開始跑**。第 3 課的 Dagster `@asset_check(blocking=True)` 就是為這件事存在的：

```python
@dg.asset_check(asset=raw_orders, blocking=True, description="訂單必須符合 pandera 合約")
def orders_contract(raw_orders: pd.DataFrame) -> dg.AssetCheckResult:
    try:
        order_schema.validate(raw_orders, lazy=True)
        return dg.AssetCheckResult(passed=True, metadata={"violations": 0})
    except pa.errors.SchemaErrors as e:
        fc = e.failure_cases
        return dg.AssetCheckResult(passed=False, metadata={
            "violations": len(fc),
            "failures": dg.MetadataValue.md(fc.to_markdown(index=False)),   # ← UI 直接畫成表格
        })
```

同一條管線（`raw_orders` → 檢查 → `customer_summary`）跑兩次，實測結果：

<ac-legacy>
<div class="tw">
  <table class="cmp w5">
    <tr><th>這一批</th><th>run.success</th><th>檢查</th><th>violations</th><th>實體化的資產</th></tr>
    <tr><td>乾淨資料</td><td class="ok">True</td><td class="ok">✅ 通過</td><td>0</td><td><code>raw_orders</code>, <code>customer_summary</code></td></tr>
    <tr><td>四筆壞資料</td><td class="no">False</td><td class="no">❌ 沒過</td><td>4</td><td><code>raw_orders</code> <b>只有它</b></td></tr>
  </table>
</div>
</ac-legacy>

```text
dagster._core.errors.DagsterAssetCheckFailedError: 1 blocking asset check failed with ERROR severity:
raw_orders: orders_contract
```

`customer_summary` 不在清單裡——**閘門關上了，下游一步都沒跑**。這就是 `blocking=True` 的全部意義：壞資料不會變成壞報表、壞模型、壞決策。改成 `blocking=False` 的話，檢查照樣變紅、但下游照跑——那叫警告，不叫閘門。另外兩個細節：這裡<strong>一定要 `lazy=True`</strong>（維運的人要的是「這批有哪些問題」），而 `MetadataValue.md` 讓半夜看板的人不用開 notebook 就知道哪一欄壞了。

<strong>擋下來之後呢？</strong>管線停在那裡沒人管，就只是換一種方式壞掉。三種收尾，選一種寫進你的管線：

<ac-legacy>
<div class="tw">
  <table class="cmp">
    <tr><th>做法</th><th>怎麼做</th><th>適合</th></tr>
    <tr><td>擋住＋通知</td><td><code>blocking=True</code>，檢查失敗觸發通知，人工判斷</td><td>資料錯了會出人命（金流、醫療）</td></tr>
    <tr><td>丟掉壞的列</td><td><code>DataFrameSchema(..., drop_invalid_rows=True)</code> ＋ <code>lazy=True</code>（實測本課資料丟 1 列剩 499 列）</td><td>壞資料比例低、少幾列不影響結論</td></tr>
    <tr><td>隔離區</td><td>檢查改 <code>blocking=False</code>，壞的列寫進另一張表，好的列繼續走</td><td>每天都有一點髒資料，但不能停線</td></tr>
  </table>
</div>
</ac-legacy>

沒有標準答案，但**一定要選一個**——最糟的是沒想過，然後在半夜臨時決定。而這三種都建立在同一件事上：你知道確切是哪幾列、違反哪一條。這就是前面花那麼多篇幅講 `failure_cases` 的原因。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣–9️⃣ 節：閘門實跑兩次＋自己挑一種破壞方式</a>

## 09 · 三個判斷：新規則要不要接受、被擋下是誰擋的、存成 YAML 算不算驗完

把前面八節放在一起用一次。三個判斷其實是同一件事：**兩份合約差在哪裡，要拿碰得到那個差別的資料才比得出來**。下面選兩份合約，再自己組一批試驗資料，看這批分不分得出它們。可以先猜一題，也可以直接動手。

<ac-widget src="./widgets/dv-bench.js" title="合約對照台：這批資料分不分得出兩份合約" height="900">

（互動載入不了時的文字版。互動裡可以選兩份合約（原本的、YAML 載回來的、開 strict 的、strict 設成把多的砍掉的、退貨率規則接上或沒接上的），再調列數、弄壞第 03 節那四格、把退貨欄整欄改成有退貨、讓資料少一欄或多送一欄，畫面會算出兩份各自擋不擋、幾筆違約。這是簡化的示意，不是實測：規則照第 02–07 節，幾種變化同時出現時把各自的違約加起來。）

- **新規則要不要接受**：退貨率規則（第 05 節那條「退貨率不可超過 30%」）接上的和寫在另一份沒在用的合約裡的，拿乾淨資料驗都通過，分不出來；把退貨欄整欄改成有退貨，接上的擋下、沒接上的放行。所以只看乾淨資料通過不夠，還要看壞的擋不擋得下（第 03 節）。接上但沒寫錯誤說明的也擋得下，只是訊息只剩沒有名字的檢查和編號（第 04 節）。只把列數減到 100 也分不出來：兩份都有「至少 400 列」那一條。
- **被擋下是誰擋的**：資料少了 amount 欄時，開不開 strict 都被「少了合約要的欄位」擋下，兩份分不出來；只有資料多送一欄 internal_debug_flag 時，strict 沒開放行、開了擋下、設成把多的砍掉不報錯並只留合約裡的 5 欄（第 05 節）。
- **存成 YAML 算不算驗完**：只弄壞格子的資料，原本的和 YAML 載回來的違約數一樣（第 07 節：4 筆對 4 筆）；格子都正常、列數少於 400 時，原本的擋下 1 筆、YAML 載回來的放行，因為表級規則沒被存進 YAML。同一份資料多比幾次也測不到沒碰到的規則。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/data-validation/data-validation_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 10 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "每天凌晨從交易系統撈訂單、清資料、算特徵、重訓模型。上個月上游改版把金額單位從元換成分，模型連續三天算錯才被發現——當時管線全綠、零錯誤。要怎麼做才不會再發生？",
   "options": [
    "在訓練那一步加一個 try/except，抓到例外就寄信通知",
    "在報表最後加一段檢查，發現當日營收比昨天多 100 倍就示警",
    "在資料進管線的第一站放一份 schema（金額範圍、欄位、型別、允許值），用 `blocking=True` 的 asset check 跑 `lazy=True` 驗證，不合格就擋住下游",
    "把上游資料表的權限鎖起來，任何欄位變更都要先通知你"
   ],
   "answer": 2,
   "explain": "關鍵在「管線全綠、零錯誤」——這種故障**不會拋例外**，所以任何靠 try/except 的方案都接不到它（A 的問題）。B 的方向是對的（它其實就是一種驗證），但位置太後面：錯的資料已經走過清洗、特徵、訓練，模型已經被污染了，而且「比昨天多 100 倍」這種手寫規則只擋得住這一種變化。D 是組織流程，值得做，但你擋不住別的團隊改自己的系統，而且忘記通知一次就破功。C 把規矩寫在**資料的入口**：金額範圍一條就擋住單位變更，欄位與型別擋住改名，`isin` 擋住新類別；`lazy=True` 讓你一次看到全部問題，`blocking=True` 讓下游一步都不跑。合約寫一次，之後每一批資料都受保護。"
  },
  {
   "type": "single",
   "q": "同事回報：早上那批資料驗不過，他照著訊息修好 `customer`、重跑一次，又冒出 `amount` 的問題；修完再跑，又冒出 `country`。每一輪都要重等 40 分鐘的 ETL。最直接的修法是？",
   "options": [
    "這是 pandera 的正常行為，改用迴圈逐欄呼叫 `schema.columns[c].validate(df)` 自己收集全部錯誤",
    "驗證時加上 `lazy=True`，改接 `SchemaErrors`（複數），從 `e.failure_cases` 一次拿到全部違約",
    "把每一條 `Check` 都加上 `raise_warning=True`，讓它們只警告不中斷",
    "資料太髒了，先用 `dropna()` 與 `drop_duplicates()` 清一輪再驗"
   ],
   "answer": 1,
   "code": "Column 'customer' failed element-wise validator number 0: in_range(1, 59) failure cases: 99",
   "explain": "預設的 `validate()`（`lazy=False`）遇到第一個問題就拋 `SchemaError`——所以才會「修一個、炸一個」。加上 `lazy=True`，pandera 會把所有欄位都驗完再一起報 `SchemaErrors`（複數，差一個 s），`e.failure_cases` 是一張 DataFrame：哪一欄、違反哪一條、壞掉的值、**哪一列**。本課實測同一份資料，不 lazy 只看到 `customer` 那一筆，lazy 一次拿到 4 筆——一輪就修完。A 能勉強做到，但要自己重寫 pandera 已經提供的東西，而且拿不到表級檢查的結果；C 是把錯誤降級成警告，資料照樣進下游，等於沒驗；D 更糟：`dropna` 會把該被指名的問題悄悄刪掉，正好回到「安靜的錯誤」。"
  },
  {
   "type": "single",
   "q": "合約在資料庫來源上跑得好好的，換成讀每日 CSV 之後第一欄就掛了。資料本身沒問題，打開 CSV 看到的就是 `1,2,3`。最合適的修法是？",
   "options": [
    "在欄位或 `Config` 開 `coerce=True`，讓 pandera 先轉型再驗——轉不動的值會被指名",
    "把合約裡的 `order_id` 改宣告成 `str`，反正 CSV 讀進來就是字串",
    "在 `read_csv` 之後、驗證之前加一句 `df = df.astype({\"order_id\": int})`",
    "這是 pandas 版本差異，把 `pa.Column(int)` 改成 `pa.Column(\"int64\")`"
   ],
   "answer": 0,
   "code": "SchemaError: expected series 'order_id' to have type int64, got str",
   "explain": "訊息說得很直白：合約要 `int64`，拿到的是 `str`。`coerce=True` 就是為這種「來源格式不同、語意相同」的情況設計的：pandera 先把欄位轉成宣告的型別再驗，**轉不動才報錯，而且告訴你是哪個值**（實測把某格改成 `\"abc\"` 會得到 `Error while coercing 'order_id' to type int64 ... failure_case 0 1 abc`）——這比自己轉型多了一層保護。B 是為了讓驗證通過而放棄合約：`order_id` 變成字串之後，`ge(0)` 這類數值檢查就不再成立，等於把規矩改鬆來配合資料。C 能動，但 `astype(int)` 遇到壞值直接拋 `ValueError`，錯誤訊息裡沒有欄名、沒有列號，也不會出現在 `failure_cases` 裡——你把驗證搬到了合約外面。D 沒有解決任何事，`pa.Column(int)` 本來就對應 `int64`。"
  },
  {
   "type": "single",
   "q": "團隊決定把合約 `to_yaml()` 存進 repo，讓後端與分析同事也能讀。有人提議「既然 YAML 是正本，程式碼裡就只留 `from_yaml`，其他刪掉」。你該說什麼？",
   "options": [
    "可以，YAML 是完整的合約，`from_yaml` 載回來驗證行為一模一樣",
    "不行，YAML 存不下正規表達式與範圍檢查，只有型別能存",
    "可以，但要記得 YAML 每次載入都會重新推論型別，效能會變差",
    "不行：表級的 `checks=`（列數、跨欄關係那些 lambda）不會被寫進 YAML（存出來是 `checks: null`），刪掉程式碼等於默默拿掉那半份合約"
   ],
   "answer": 3,
   "explain": "實測：同一份合約存成 YAML 再載回來，拿「四筆欄位違約」的資料去驗，兩邊都抓到 4 筆、完全一致；但拿「乾淨、只是列數不足」的資料去驗，原本的 schema 擋得下來（1 筆違約：`at least 400 rows`），YAML 版 **0 筆直接放行**——因為表級 `checks=` 是 Python 函式，YAML 表達不了，存出來的最後一行就是 `checks: null`。這種「刪掉之後測試還是綠的、但保護少了一半」的改動最危險。B 說錯了方向：欄位層的檢查（`isin`、`in_range`、`unique`，連 `str_matches` 的正規表達式）都存得下來。C 是編造的行為。實務做法是兩層並存：欄位規則走 YAML 好 review 好共用，跨欄與整批規則留在程式碼裡，並在文件裡寫清楚哪一半在哪裡。"
  },
  {
   "type": "single",
   "q": "使用者行為日誌每天有 0.1%–0.3% 的列因為前端埋點問題而缺欄，這個比例三個月沒變過。目前 `blocking=True` 的合約每天早上擋住整條管線，值班的人手動放行已經變成例行公事。最合適的調整是？",
   "options": [
    "把那幾欄的 `nullable` 改成 `True`，讓缺欄的列合法通過",
    "這一批改走「丟掉壞的列」：`drop_invalid_rows=True` ＋ `lazy=True`，把當日丟掉的列數記成 metadata，數字異常時才通知人",
    "把整份合約的檢查都改成 `blocking=False`，讓管線永遠不會被擋住",
    "維持現狀，寫一支腳本每天早上自動點「放行」，省下值班的時間"
   ],
   "answer": 1,
   "explain": "「每天都會有一點髒資料、比例穩定、但不能停線」正是**丟掉壞的列**那一格的場景：`drop_invalid_rows=True` 搭 `lazy=True` 會把違約的列直接不要（實測 500 列丟 1 列剩 499 列），下游拿到的是一份乾淨資料。關鍵是 B 的後半句——**把丟掉的列數記成 metadata**：合約還在、資料品質仍然被量化，比例從 0.3% 跳到 8% 的那天你會知道。A 是把規矩改鬆去配合現況，之後真正的缺值故障也一起被放行了，而且那幾欄的下游計算並沒有因此變得能處理空值。C 一次拿掉全部閘門，連「金額變成負的」這種真的該停線的問題也不擋了。D 最糟：它保留了警報的成本卻拿掉了警報的意義，而且訓練所有人忽略紅燈——真正的事故發生那天，沒有人會多看一眼。"
  }
 ]
}
</script>
</ac-quiz>
