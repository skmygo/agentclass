// 刁鑽題：10 筆平常很少遇到、但一遇到就容易出錯的訂單（咖啡店報表程式用）。
// 每一題都拿原版當標準答案：新版要和原版回一模一樣的東西才算對。
// 網頁上的互動和下載檔裡的裁判用的是同一份題目。

export const MENU = [{ sku: 'S0', name: 'A', price: 100 }];

const one = (at, sku = 'S0', qty = 1) => [{ id: 0, customer: 1, at, lines: [{ sku, qty }] }];

export const CASES = [
  {
    id: 'tz-offset',
    label: '有時區 +08:00',
    why: '台灣時間 3 月 1 日凌晨 2 點，換成世界標準時間還是 2 月 28 日。只抄字面上的日期就會差一天。',
    orders: one('2026-03-01T02:00:00+08:00'),
  },
  {
    id: 'date-only',
    label: '只有日期',
    why: '只寫了哪一天，沒寫幾點。假設後面一定有時間的程式，到這裡可能會出錯。',
    orders: one('2026-03-01'),
  },
  {
    id: 'not-a-date',
    label: '不是日期的文字',
    why: '時間欄位填了不是日期的字。原版不會停下來，日期會印成 NaN-NaN-NaN；新版如果直接停擺，行為就和原版不同。',
    orders: one('not-a-date'),
  },
  {
    id: 'feb-31',
    label: '2 月 31 日',
    why: '2 月沒有 31 日。原版會往後推，算成 3 月 3 日。',
    orders: one('2026-02-31T10:00:00Z'),
  },
  {
    id: 'feb-31-ms',
    label: '2 月 31 日（含毫秒）',
    why: '和上一題同一天，只多寫了毫秒，長相剛好和標準格式一樣。只看長相就直接抄日期的捷徑，會印出不存在的 2 月 31 日。',
    orders: one('2026-02-31T10:00:00.000Z'),
  },
  {
    id: 'hour-24',
    label: '24:00:00，也就是隔天',
    why: '3 月 1 日的 24 點就是 3 月 2 日的 0 點。直接抄前面的日期會少算一天。',
    orders: one('2026-03-01T24:00:00.000Z'),
  },
  {
    id: 'month-13',
    label: '13 月',
    why: '沒有 13 月。原版會印成 NaN-NaN-NaN；抄捷徑的版本可能真的印出 13 月，或是直接停擺。',
    orders: one('2026-13-01T10:00:00.000Z'),
  },
  {
    id: 'proto-sku',
    label: '品項代號叫 __proto__',
    why: '這是 JavaScript 內部用的特殊名字。查表的寫法不小心，就會查到不該有的東西。',
    orders: one('2026-03-01T00:00:00.000Z', '__proto__'),
  },
  {
    id: 'no-orders',
    label: '沒有訂單',
    why: '一筆訂單都沒有時，要回一份空的報表，不能出錯。',
    orders: [],
  },
  {
    id: 'huge-qty',
    label: '超大數量',
    why: '一次買一億多份。數字很大時，千分位逗號和小數點的寫法也要和原版一樣。',
    orders: one('2026-03-01T00:00:00.000Z', 'S0', 123456789),
  },
];

/** 執行一次，把結果變成可以直接比對的文字；程式丟出錯誤時回「丟出 XxxError」 */
export function attempt(buildReport, orders) {
  try {
    return JSON.stringify(buildReport(MENU, orders));
  } catch (e) {
    return `丟出 ${e.name}`;
  }
}
