---
title: "Dagster 自動化：誰來按下那個「執行」？"
summary: "誰來按執行、什麼時候按？每天凌晨兩點的 cron、新檔案一進來就跑的 sensor、上游更新下游自動跟的 eager 條件；分割資產一天一片、漏掉四片怎麼補跑、重試策略——全部在 notebook 裡用 evaluate_tick 親眼看它會發什麼 run。"
video: https://youtu.be/3b6Doqaz0Tg
legacy_lab:
  path: content/mlops/dagster-automation/dagster-automation_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/dagster-automation（tag legacy-2026-12-10）轉換而來。 -->

上一課你宣告了資產、看著 Dagster 從依賴推出一張圖——然後<strong>自己呼叫了 `materialize()`</strong>。真實世界不會有人每天凌晨 2 點坐在電腦前按按鈕。這一課補上被留下的那半：**誰按、什麼時候按、按下去跑哪一段、壞了誰重試**。先玩最基本的那個問題——「這個 cron 到底什麼時候會跑」，順便撞一次幾乎每個人都踩過的時區陷阱：

<ac-legacy>
<div class="hero-demo" id="cron-demo">
  <div class="q">
    <label>cron_schedule <input type="text" id="cron-q" value="0 2 * * *" spellcheck="false"></label>
    <label>execution_timezone
      <select id="cron-tz">
        <option value="Asia/Taipei">Asia/Taipei</option>
        <option value="UTC">UTC（沒寫時就是這個）</option>
      </select>
    </label>
    <label>從什麼時候開始算 <input type="datetime-local" id="cron-t0" value="2026-09-08T01:30"></label>
  </div>
  <div class="chips" id="cron-chips">
    <button type="button" data-q="0 2 * * *">0 2 * * *（每天 02:00）</button>
    <button type="button" data-q="*/15 * * * *">*/15 * * * *（每 15 分鐘）</button>
    <button type="button" data-q="30 8 * * 1-5">30 8 * * 1-5（平日 08:30）</button>
    <button type="button" data-q="0 3 * * 1">0 3 * * 1（每週一 03:00）</button>
    <button type="button" class="bad" data-q="0 25 * * *">0 25 * * *（寫錯了）</button>
  </div>
  <div class="tbl"><table id="cron-tbl"></table></div>
  <p class="msg" id="cron-msg"></p>
</div>
</ac-legacy>

<ac-callout type="note">

接下來 5 次觸發是在瀏覽器裡照 cron 規則算的；**時區欄位的行為與錯誤訊息來自 notebook 實測**——排程沒寫 `execution_timezone` 時那一欄真的是 `None`（以 UTC 解讀），cron 寫錯時 Dagster 在**建立排程的當下**就丟出那句話。

</ac-callout>

## 01 · 資產要被自動觸發，先把三件事分清楚

自動化不是「把 `materialize()` 塞進 cron」。要讓別人（排程、感測器、daemon）替你按執行，程式得先能被**從外面設定**：連線與路徑歸資源，這一跑的參數歸設定，要一起跑的資產打包成 job。

```python
class FeatureStore(dg.ConfigurableResource):     # resource：外部世界的接點，部署時決定（dev / prod 各一份）
    root: str

class IngestConfig(dg.Config):                   # config：這一次執行的參數，每次觸發都可以不同
    n_rows: int = 500
    seed: int = 0

@dg.asset
def orders(context, config: IngestConfig, store: FeatureStore) -> pd.DataFrame:
    ...                                          # 寫成參數就會被餵進來，跟上游資產一樣

nightly_job = dg.define_asset_job("nightly_job", selection=dg.AssetSelection.assets("orders").downstream())
```

實測：同一個 `orders` 函式跑兩次，**程式碼一個字沒改**——第一次配 dev 資源抓 20 筆、第二次配 prod 資源抓 500 筆，檔案分別落在兩個目錄。之後排程與感測器要「帶著參數觸發」，帶的就是 `{"ops": {"orders": {"config": {…}}}}` 這個字典：**它們不是呼叫你的函式，是遞一張寫好參數的單子**。

job 用 `AssetSelection` 選資產的好處是**選擇會自己長大**：實測跑 `nightly_job` 實體化了 `['orders', 'orders_report']`——我們沒點過 `orders_report` 的名字，是 `.downstream()` 把它帶進來的。之後新增的下游資產也一樣，半夜那一跑自動包含它。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：資源與設定、job 真的跑一次</a>

## 02 · 時間到就跑：cron、時區，以及那張「單子」

```python
nightly_schedule = dg.ScheduleDefinition(
    name="nightly_2am", job=nightly_job,
    cron_schedule="0 2 * * *",            # 分 時 日 月 週
    execution_timezone="Asia/Taipei",     # ← 不寫的話這一欄是 None，Dagster 以 UTC 解讀
)

@dg.schedule(job=nightly_job, cron_schedule="0 2 * * *", execution_timezone="Asia/Taipei")
def nightly_sized(context):               # 想「依日期決定參數」就自己寫函式
    day = context.scheduled_execution_time.strftime("%Y-%m-%d")
    return dg.RunRequest(
        run_key=day,                                                   # 同一天只會開一次 run
        run_config={"ops": {"orders": {"config": {"n_rows": 200}}}},   # 帶參數
        tags={"day": day, "trigger": "schedule"},                      # 貼標籤
    )
```

排程的產出不是「執行」，是一張 <strong>`RunRequest`（請跑這個 job）</strong>。在 notebook 裡不用起 daemon 也能看它：`evaluate_tick(build_schedule_context(scheduled_execution_time=…))` 直接問「這個時刻你會發什麼」。實測最陽春的排程送出 **1 張**，內容是 `run_key=None`、`run_config={}`、`tags={'dagster/schedule_name': 'nightly_2am'}`（Dagster 自動貼的）。

<strong>`run_key` 是防重複跑的關鍵</strong>：同一個排程送出相同 run\_key 的單子，Dagster 只開一次 run——daemon 重評估、服務重啟、時鐘回撥都不會害你算兩次帳。日期字串是最常見的 run\_key。

cron 寫錯不會安靜地失敗，**建立排程物件的當下**就爆（所以 `dagster dev` 一開就會告訴你）。實測原文：

```text
DagsterInvalidDefinitionError: Found invalid cron schedule '0 25 * * *' for schedule 'typo''.
Dagster recognizes standard cron expressions consisting of 5 fields.
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：兩種排程寫法、tick 送出的單子、cron 驗證</a>

## 03 · 把資產切成一天一片，缺哪幾天看得見

「一整包」的資產只有兩種狀態：跑過、沒跑過。真實資料是一天一天長出來的，所以你會需要**只重算昨天那一片**、**補跑掛掉那三天**、**分天比較品質**——這些在一整包上都做不到。

```python
daily_parts = dg.DailyPartitionsDefinition(start_date="2026-09-01")

@dg.asset(partitions_def=daily_parts)
def daily_orders(context) -> pd.DataFrame:
    day = context.partition_key            # 這一跑負責哪一片
    ...

dg.materialize([daily_orders], partition_key="2026-09-03", instance=inst)
instance.get_materialized_partitions(dg.AssetKey("daily_orders"))   # 哪幾片有了 → 剩下的就是要補的

daily_job = dg.define_asset_job("daily_orders_job", selection=[daily_orders], partitions_def=daily_parts)
daily_schedule = dg.build_schedule_from_partitioned_job(daily_job, hour_of_day=3)   # 每天 03:00 跑「前一天」那片
```

notebook 用「今天往前 7 天」當分割起點，所以你哪天執行都會有 **7 片**。故意讓排程只跑了最早 3 片（模擬掛掉），`get_materialized_partitions` 立刻列出缺的 4 片，一個迴圈補完變 **7 / 7**——每一片都是獨立的一次 run、各自留下 `rows` 與 `total` 中繼資料，直接拿來畫成每日趨勢。

`build_schedule_from_partitioned_job` 實測產出 cron `0 3 * * *`、時區 `UTC`（又是那個預設，記得改），而且它送出的單子帶的是 <strong>`partition_key`</strong>：任何一天的 03:00 tick 都指向**前一天**那一片。「每天凌晨結算昨天」不用自己算日期。

分割也有專屬的錯誤：忘了給 `partition_key` 是 `DagsterInvariantViolationError: Cannot access partition_key for a non-partitioned run`，給了範圍外的日期是 `DagsterUnknownPartitionError: Could not find a partition with key ...`。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：補跑、每日趨勢圖、挑日期問排程</a>

## 04 · 有事情發生才跑，靠 cursor 記住看過什麼

排程回答「時間到了嗎」，但客戶什麼時候上傳檔案、上游什麼時候補完資料，都不看時鐘。感測器就是那個「每 30 秒被叫起來問一次」的函式，它只能回答兩件事：<strong>要跑什麼（`RunRequest`）</strong>，或<strong>為什麼不跑（`SkipReason`）</strong>。

```python
@dg.sensor(job=nightly_job, minimum_interval_seconds=30)
def inbox_sensor(context):
    seen = set(json.loads(context.cursor)) if context.cursor else set()   # cursor 是這個函式唯一的記憶
    files = sorted(p.name for p in INBOX.glob("*.csv"))
    new = [f for f in files if f not in seen]
    for f in new:
        yield dg.RunRequest(run_key=f, tags={"file": f})                 # 同一個檔案只會開一次 run
    if not new:
        yield dg.SkipReason(f"no new files (已看過 {len(seen)} 個)")
    context.update_cursor(json.dumps(sorted(seen | set(new))))           # 把記憶存回去
```

實測四次 tick：空資料夾 → **skip**；丟進兩個檔案 → **2 張單子**，cursor 變成 `["batch_a.csv", "batch_b.csv"]`；再問一次 → **skip**（檔案還在，但看過了）；再來一個新檔 → **1 張**。cursor 存什麼由你決定：檔名清單、上次的最大 mtime、上次讀到的資料庫 id。

盯自己人則用 **資產感測器**：`@dg.asset_sensor(asset_key=…, job=…)` 幫你把 cursor 那段寫好了——上游資產一有新的 materialization 就觸發。實測它的 cursor 從 `None` 變成一個數字（事件的 storage id，也就是「我讀到第幾筆事件」），沒有新事件時的 skip 訊息是 `No new materialization events found for asset key AssetKey(['orders'])`。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：三種 tick、資產感測器、自己排一次 tick</a>

## 05 · 不寫 job，資產自己說什麼時候該更新

排程與感測器都是**由外往內推**：這個時刻／這件事發生時，去跑那包資產。管線一大就變成 20 個排程、8 個感測器，每加一個資產都要想「它該掛在哪個 job 上」。宣告式自動化反過來：條件寫在資產上。

```python
@dg.asset(automation_condition=dg.AutomationCondition.eager())          # 上游一更新，我就跟著更新
def orders_alert(): ...

@dg.asset(automation_condition=dg.AutomationCondition.on_cron("0 6 * * *"))   # 每天 6 點後、等上游備妥才更新
def daily_report(): ...

result = dg.evaluate_automation_conditions(defs=defs, instance=inst, cursor=前一次的cursor)
result.total_requested, result.get_num_requested(dg.AssetKey("orders_alert"))   # 沒有 run_requests 屬性
```

實測 `eager()` 的三次評估（每次把上一次的 cursor 傳進去）：什麼都還沒實體化 → **0**；上游 `orders` 剛跑完 → **1**（下游被請求更新）；下游也跑完後再評 → **0**。**全程沒有寫任何 job、任何排程**，正式環境那一個「1」會由 daemon 直接變成一個 run。

最容易誤會的是 `on_cron`：它**不是**「每天 6 點跑我」，而是<strong>「每天 6 點之後，等所有上游在這個週期內更新過了，才跑我」</strong>。notebook 把時鐘捏在手上跑了六步，只有**第五步**被請求：cron 時刻早就過了，但上游是在那之後才更新的。差別正是資料工程最常見的競態——排程時間到了、上游還沒好，於是你用舊資料算出一份新報表。<strong>排程不會等上游，`on_cron` 會。</strong>

<ac-legacy>
<div class="three">
  <div class="s"><b>schedule</b>時鐘觸發，要 job。適合「每天固定時間」的入口資產。陷阱：時區預設 UTC、不等上游。</div>
  <div class="n"><b>sensor</b>你寫的檢查邏輯，要 job。適合「外面發生了什麼」。陷阱：忘了更新 cursor、忘了給 run_key。</div>
  <div class="a"><b>AutomationCondition</b>資產自己的條件，<b>不用 job</b>。適合中下游那一大片。陷阱：以為 on_cron 是排程。</div>
</div>
</ac-legacy>

實務上三種混用：入口資產（要去外面撈資料的那幾個）用排程或感測器，中下游用 `eager()` 自己跟上——要維護的排程只有幾個，不是幾十個。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：eager 三次評估、on_cron 六步實驗</a>

## 06 · 壞掉會重試、有人被通知，然後交給 daemon

自動化最現實的一件事：**沒有人在看的時候，東西一定會壞**。網路抖一下、連線被回收、上游 API 回 503——這種「再試一次就好」的失敗，不該讓整條管線停到早上。

```python
@dg.asset(retry_policy=dg.RetryPolicy(max_retries=2, delay=0.2))
def flaky_train(context) -> int:
    if context.retry_number < 2:                  # 第 0、1 次故意失敗
        raise RuntimeError("connection reset")
    return 42

@dg.run_failure_sensor                            # 放進 Definitions 的 sensors，由 daemon 監看
def alert_on_failure(context):
    send_slack(context.failure_event.message)
```

實測事件序列：`STEP_START → STEP_UP_FOR_RETRY → STEP_RESTARTED → STEP_UP_FOR_RETRY → STEP_RESTARTED → STEP_SUCCESS`，run 成功、資產的值是 42——**綠燈，但你看得到它抖過**。所以不要用 try/except 把暫時性失敗吞掉，那會讓你以為系統很健康。重試用完還是失敗時，Dagster 的最後一句話是 `Exceeded max_retries of 1`，這時該被叫起來的是 run failure sensor。（資料不對是另一回事：那是上一課的資產檢查，不該重試。）

```python
defs = dg.Definitions(assets=[...], jobs=[...], schedules=[...], sensors=[...], resources={...})

$ dagster dev -f pipeline.py      # 開 http://localhost:3000，同時起 webserver 與 daemon
```

最後把零件收成<strong>一份 `Definitions`</strong>（實測這一課的成品：4 個資產、3 個 job、3 個排程、3 個感測器，Dagster 另外自動補一個涵蓋全部資產的隱含 job `__ASSET_JOB`）。**daemon 是這一課的隱形主角**：它一直醒著，看 cron 到了沒、每 30 秒問一次每個感測器、評估所有資產的自動化條件、監看 run 狀態觸發失敗通知。UI 上每個排程與感測器都有一個開關（**預設是關的**），也看得到每一次 tick 發了幾張單、skip 的理由是什麼——本課用 `evaluate_tick` 看到的東西，就是那些 tick 紀錄的內容。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣–8️⃣ 節：重試事件、失敗通知、Definitions 全景圖</a>

## 07 · 三個判斷：新排程要不要接受、限量的感測器怎麼驗、3 點過了為什麼沒動靜

把前面六節放在一起用一次。三題各是一個你會碰到的選擇：

1. 請人寫一個每週一早上 9 點、帶參數的排程，交回來時要看到什麼才接受。
2. 請人把檔案感測器改成一次最多送 2 張單子，要怎麼驗才算數。
3. 每日那一片掛了 on_cron、下游掛了 eager，3 點過了卻沒有任何請求，這代表什麼。

先選你會怎麼做。選完馬上告訴你對不對、為什麼，並在下面放一個可以點點看的結果。

<ac-widget src="./widgets/auto-judge.js" title="三個判斷：排程要不要接受、感測器怎麼驗、為什麼沒動靜" height="640">

（互動載入不了時的文字版。交件的版本、檔名、上游到達的時刻都是假設的情況；規則照第 02、04、05 節。）

- **新排程要不要接受**：要求是每週一早上 9 點（台北時間）跑、每次抓 1000 筆、同一天只跑一次。接受之前要親眼看到四樣：時區那一欄寫台北；接下來的觸發落在週一 9 點；問一次 tick，單子帶著 1000 筆；單子的 run_key 是那天的日期。「dagster dev 一開沒報錯」只證明 cron 寫得合法：沒寫時區的版本同樣不報錯，卻會在台北時間週一下午 5 點才跑；沒帶參數的版本照預設只抓 500 筆；沒給 run_key 的版本，同一天重評估時可能再開一次 run。對方說明裡寫「設好了」也不算，那是說法，不是你看到的結果。
- **限量的感測器怎麼驗**：要丟超過上限的檔案（例如 5 個），連問幾次 tick：每次不超過 2 張，每個檔案都剛好送過一張單子，最後是 skip。只丟 2 個檔案沒超過上限，「多的留到下一次」根本沒被用到。假設有一個版本把看到的 5 個檔案全記進 cursor、卻只送了 2 張：只丟 2 個檔案時它看起來完全正常，丟 5 個時，第二次起就一直 skip，剩下 3 個檔案永遠不會被處理，也沒有任何錯誤訊息。
- **3 點過了為什麼沒動靜**：這是正常的。on_cron 不是「3 點跑我」，而是「3 點之後、等上游這個週期更新過了才跑我」。上游一到，下一次評估就請求每日那一片，再下一次輪到下游（eager 是下游跟著上游，不會反過來擋住上游）。如果改成每天 3 點的排程，上游 4 點才到的日子，它會在 3 點準時用前一天的舊資料跑，下游也跟著，看起來一切正常。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dagster-automation/dagster-automation_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 08 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "客戶會不定時把 CSV 丟進一個共用目錄，一天可能 0 次也可能 20 次，你要在檔案出現後幾分鐘內處理它，而且**同一個檔案只能處理一次**。最佳做法是？",
   "options": [
    "排一個每 5 分鐘跑的排程，job 把整個目錄的檔案重新處理一遍",
    "在感測器函式外面用一個全域 `set()` 記住處理過的檔名，每次 tick 比對",
    "寫感測器：用 `context.cursor` 記住看過的檔案，只對新檔 `yield RunRequest(run_key=檔名)`",
    "用 `AutomationCondition.eager()` 掛在處理資產上，檔案來了它就會自己更新"
   ],
   "answer": 2,
   "explain": "感測器就是為這種「不看時鐘、看事件」的觸發而生的：cursor 記住看過什麼（不用每次重掃全部），`run_key` 是最後一道保險——同一個 run_key 的單子 Dagster 只會開一次 run。A 每 5 分鐘把整個目錄重跑一次，處理過的檔案會一再被處理，量大時成本很可觀；B 的全域變數活在 daemon 的記憶體裡，daemon 一重啟或換一台機器就全忘了，cursor 存在 Dagster 的儲存體裡才不會；D 誤會了 `eager()`——它看的是「上游**資產**有沒有新的實體化」，不會去看目錄裡有沒有新檔案，外部世界的事件還是要靠感測器帶進來。"
  },
  {
   "type": "single",
   "q": "你要一個「每天凌晨 2 點」的排程，寫好上線後發現它每天都在**早上 10 點**才跑。你去 REPL 確認了排程物件：",
   "options": [
    "cron 欄位順序記錯了，`\"0 2 * * *\"` 其實是「每天 10 點」，要改成 `\"2 0 * * *\"`",
    "沒指定 `execution_timezone`，cron 以 UTC 解讀——UTC 02:00 就是台北 10:00；加上 `execution_timezone=\"Asia/Taipei\"`",
    "daemon 被排在早上 10 點才啟動，把 daemon 改成開機自動啟動就會準時",
    "前一天的 run 還沒結束卡住了，把 `max_concurrent_runs` 調大就會準時"
   ],
   "answer": 1,
   "code": ">>> sched = dg.ScheduleDefinition(job=nightly_job, cron_schedule=\"0 2 * * *\")\n>>> sched.execution_timezone\nNone",
   "explain": "差整整 8 小時就是時區的簽名——台北是 UTC+8。`execution_timezone` 沒設定時實測是 `None`，Dagster 就以 UTC 解讀那串 cron；同樣的事情也發生在 `build_schedule_from_partitioned_job` 產生的排程上（它的時區印出來是 `UTC`）。A 的欄位順序是「分 時 日 月 週」，`\"0 2 * * *\"` 沒寫錯；C 不成立，daemon 是持續執行的行程，它啟動時會補評估，不會把每天的時刻整體推遲固定 8 小時；D 是併發限制的症狀（run 排隊），不會讓觸發時間每天穩定晚 8 小時。"
  },
  {
   "type": "single",
   "q": "你想要「每小時的第 25 分鐘跑一次」，寫成 `cron_schedule=\"0 25 * * *\"`，結果 `dagster dev` 一開就失敗：",
   "options": [
    "5 個欄位不夠，Dagster 需要含「秒」的 6 欄位 cron：`\"0 0 25 * * *\"`",
    "排程沒有指定 `name`（訊息裡是 `'typo'`），補上名字就會通過",
    "這是執行時才會發現的錯，先讓它上線，等 daemon 的 tick 紀錄出現紅字再回頭修",
    "欄位順序是「分 時 日 月 週」，25 落在「時」上（合法範圍 0–23）；要每小時第 25 分應該寫 `\"25 * * * *\"`"
   ],
   "answer": 3,
   "code": "DagsterInvalidDefinitionError: Found invalid cron schedule '0 25 * * *' for schedule 'typo''.\nDagster recognizes standard cron expressions consisting of 5 fields.",
   "explain": "把 cron 看成「時 分」是最常見的誤記——第一欄是**分**、第二欄才是**時**，所以 `0 25 * * *` 等於「每天 25 點整」，25 超出 0–23 就被擋下。要「每小時第 25 分」是 `25 * * * *`。A 方向錯了，訊息說的正是「標準 5 欄位」；B 誤讀了訊息，`'typo'` 只是那個排程的名字，跟合不合法無關；C 剛好相反——這類錯誤是在**建立排程物件的當下**就丟出來的，`dagster dev` 載入定義就會失敗，它根本上不了線。"
  },
  {
   "type": "single",
   "q": "你的報表每天早上 6 點要出，但它依賴的訂單資料由另一個團隊的管線在**早上 5 點到 7 點之間**跑完，時間不固定。你希望報表**一定用當天的新資料**，而且一天只出一次。最佳做法是？",
   "options": [
    "報表資產掛 `AutomationCondition.on_cron(\"0 6 * * *\")`：6 點之後、等上游在這個週期內更新完才跑",
    "排一個 `\"0 6 * * *\"` 的排程跑報表 job，準時最重要",
    "排程改成 `\"0 8 * * *\"`，多等兩小時，上游通常都跑完了",
    "報表資產掛 `AutomationCondition.eager()`，上游一更新就跟著更新"
   ],
   "answer": 0,
   "explain": "`on_cron` 正是為這種情況設計的：它不是「時間到就跑」，而是「這個 cron 週期內、等所有上游都更新過了才跑，而且一個週期最多跑一次」——notebook 的六步實驗看得很清楚，cron 時刻過了但上游還是上一個週期的資料時它不動，上游更新的那一刻才被請求。B 就是最經典的競態：上游 6 點 20 分才好，你 6 點整用昨天的資料出了一份新報表，而且看起來完全正常。C 只是把猜測的等待時間拉長，上游哪天慢了照樣中獎，還每天白等兩小時。D 保證用新資料，但上游一天更新三次它就跑三次，違反「一天一次」，而且完全不受 6 點這個業務時間約束。"
  },
  {
   "type": "single",
   "q": "每天凌晨的訂單管線因為上游 API 偶爾回 503 而失敗，重跑一次通常就好了。你不想每天早上手動重跑，也不想失敗被靜靜吞掉。最佳做法是？",
   "options": [
    "在資產函式裡把呼叫包成 `try/except`，失敗時回傳昨天的資料，讓 run 保持綠燈",
    "把排程從一天一次改成一小時一次，反正總有一次會成功",
    "資產加 `retry_policy=dg.RetryPolicy(max_retries=2, delay=...)`，並把 `@run_failure_sensor` 放進 `Definitions` 發通知",
    "加一個 `@asset_check` 檢查資料有沒有進來，沒有就讓檢查失敗擋住下游"
   ],
   "answer": 2,
   "explain": "`RetryPolicy` 就是為「暫時性故障」設計的：實測事件流會留下 `STEP_UP_FOR_RETRY → STEP_RESTARTED`，重試成功後 run 是綠的、但你看得到它抖過幾次；真的救不回來時（`Exceeded max_retries of ...`）run failure sensor 會把人叫起來。A 是最危險的選項——用舊資料冒充新資料，管線永遠綠燈，錯誤要等到有人發現報表不動了才爆；B 讓同一天的資料被算很多次（沒有 run_key 保護時尤其亂），而且沒解決「失敗沒人知道」；D 方向不同：資產檢查管的是「資料對不對」，那種失敗不該重試，而這裡的問題是「連線抖了一下」。"
  }
 ]
}
</script>
</ac-quiz>
