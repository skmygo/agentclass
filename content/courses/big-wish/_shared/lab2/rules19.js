// AI 替結帳程式列出的 19 條「沒有寫明、但大家默認一定成立」的規則。
// 原始的 19 條是 AI 寫的測試（下載檔裡的 invariants.by-agent.mjs），這裡改寫成白話，編號對得上（R1–R19）。
//
// holds：這條規則在原本的結帳程式（shop.js 的 buggy）成不成立。以實際執行那份測試的結果為準：19 條有 9 條不成立。
//   成立的意思是「兩萬筆隨機資料找不到反例」（R1–R5、R7、R8、R10、R16、R17），不是數學上的證明。
// counterexample（只有不成立的規則才有）：
// - text：反例的情境。換哪一個版本的程式都一樣，不含結果。
// - run(shop)：當場執行，回傳 { broken, result }。broken 是規則有沒有被打破；result 是一句話，寫實際得到的數字。
//   傳 buggy 進去，9 條都是 broken: true；傳 fixed 進去，9 條都是 broken: false。

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const item = (price, qty = 1) => ({ price, qty });
const amountOff = (value) => ({ type: 'amount', value });
const percentOff = (value) => ({ type: 'percent', value });

/** 買了之後，依序退第幾項（0 起算） */
function buyThenRefund(shop, items, coupon, indexes) {
  const order = shop.createOrder(items, coupon);
  const amounts = indexes.map((i) => shop.refundItem(order, i));
  return { paid: order.paid, refunded: order.refunded, amounts };
}

export const RULES19 = [
  { id: 'R1', text: '小計一定是 0 或正整數；購物車是空的，小計就是 0。', holds: true },
  { id: 'R2', text: '兩車東西分開算再相加，和放在一起算一樣；先放哪一樣也不影響小計。', holds: true },
  { id: 'R3', text: '算折價的時候，不會把折價券本身改掉。', holds: true },
  { id: 'R4', text: '用了折價券，價錢不會變得比原本貴。', holds: true },
  { id: 'R5', text: '折價後的金額一定是整數。', holds: true },
  {
    id: 'R6',
    text: '折價後的金額不會是負的。',
    holds: false,
    counterexample: {
      text: '100 元的帳單，用一張折 101 元的折價券。',
      run(shop) {
        const pay = shop.applyCoupon(100, amountOff(101));
        return { broken: pay < 0, result: `要付 ${pay} 元` };
      },
    },
  },
  { id: 'R7', text: '同一張折價券，原價比較高的帳單，折完不會反而比較便宜。', holds: true },
  { id: 'R8', text: '折掉 0% 等於沒打折；折掉 100% 就是免費。', holds: true },
  {
    id: 'R9',
    text: '每個人分到的金額加起來，要剛好等於帳單。',
    holds: false,
    counterexample: {
      text: '100 元的帳單，3 個人平分。',
      run(shop) {
        const shares = shop.splitBill(100, 3);
        return { broken: sum(shares) !== 100, result: `每人各付 ${shares.join('、')} 元，加起來 ${sum(shares)} 元` };
      },
    },
  },
  { id: 'R10', text: '幾個人分帳就有幾份，每一份都是整數，而且最多只差 1 元。', holds: true },
  {
    id: 'R11',
    text: '分帳人數是 0 的時候，不能默默讓帳單消失。',
    holds: false,
    counterexample: {
      text: '10000 元的帳單，由 0 個人分。',
      run(shop) {
        try {
          const shares = shop.splitBill(10000, 0);
          return { broken: sum(shares) !== 10000, result: `程式沒有報錯，分出 ${shares.length} 份，一共收到 ${sum(shares)} 元` };
        } catch (e) {
          return { broken: false, result: `程式拒絕，並說明原因：${e.message}` };
        }
      },
    },
  },
  {
    id: 'R12',
    text: '每一項都退一次，退的錢要剛好等於付的錢。',
    holds: false,
    counterexample: {
      text: '買兩樣各 1000 元的東西，用折 1000 元的折價券，再把兩樣都退掉。',
      run(shop) {
        const o = buyThenRefund(shop, [item(1000), item(1000)], amountOff(1000), [0, 1]);
        return { broken: o.refunded !== o.paid, result: `付了 ${o.paid} 元，兩樣都退完，一共拿回 ${o.refunded} 元` };
      },
    },
  },
  {
    id: 'R13',
    text: '退的錢加起來，不能比付的錢多。',
    holds: false,
    counterexample: {
      text: '買兩樣各 1 元的東西，打對折，再把兩樣都退掉。',
      run(shop) {
        const o = buyThenRefund(shop, [item(1), item(1)], percentOff(50), [0, 1]);
        return { broken: o.refunded > o.paid, result: `付了 ${o.paid} 元，退了 ${o.refunded} 元` };
      },
    },
  },
  {
    id: 'R14',
    text: '退一樣東西，退款金額不會是負的。',
    holds: false,
    counterexample: {
      text: '買 5000 元和 50 元各一樣，用折 100 元的折價券，再退掉 50 元那一樣。',
      run(shop) {
        const o = buyThenRefund(shop, [item(5000), item(50)], amountOff(100), [1]);
        return { broken: o.amounts[0] < 0, result: `退款 ${o.amounts[0]} 元` };
      },
    },
  },
  {
    id: 'R15',
    text: '同一樣東西不能退兩次錢。',
    holds: false,
    counterexample: {
      text: '買一樣 1000 元的東西，對同一樣按兩次退款。',
      run(shop) {
        const o = buyThenRefund(shop, [item(1000)], null, [0, 0]);
        return { broken: o.amounts[1] !== 0, result: `付了 ${o.paid} 元；第一次退 ${o.amounts[0]} 元，第二次退 ${o.amounts[1]} 元，一共拿回 ${o.refunded} 元` };
      },
    },
  },
  { id: 'R16', text: '退款紀錄對得起來：每筆紀錄加起來，等於累計退款。', holds: true },
  { id: 'R17', text: '沒用折價券時，付的錢等於小計；用了之後，也不會超過小計。', holds: true },
  {
    id: 'R18',
    text: '結帳之後再去改購物車，不會影響已經成立的訂單。',
    holds: false,
    counterexample: {
      text: '買一樣 1000 元的東西，結完帳才把購物車裡的單價改成 99999 元，再退款。',
      run(shop) {
        const cart = [item(1000)];
        const order = shop.createOrder(cart, null);
        cart[0].price = 99999;
        const amount = shop.refundItem(order, 0);
        return { broken: amount !== 1000, result: `付了 ${order.paid} 元，退款 ${amount} 元` };
      },
    },
  },
  {
    id: 'R19',
    text: '退一個不存在的項目時，要說清楚哪裡不對，不能只丟出看不懂的內部錯誤。',
    holds: false,
    counterexample: {
      text: '訂單是空的，卻要退第 0 項。',
      run(shop) {
        const order = shop.createOrder([], null);
        try {
          const amount = shop.refundItem(order, 0);
          return { broken: true, result: `程式沒有報錯，退款 ${amount} 元` };
        } catch (e) {
          const internal = e instanceof TypeError;
          return { broken: internal, result: internal ? `程式停擺，只丟出內部錯誤 ${e.name}` : `程式拒絕，並說明原因：${e.message}` };
        }
      },
    },
  },
];
