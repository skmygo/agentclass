import { judge } from '../../_shared/judge.js';

const DATA = {
  key: 'whats-missing',
  intro: '下面四則回覆（示意），都在回應前面那三點意見。假設你是審稿的人，讀完之後還缺什麼？',
  options: [
    { id: 'where', label: '沒說改了什麼、改在哪裡' },
    { id: 'effect', label: '沒說結論有沒有變' },
    { id: 'reason', label: '沒說理由' },
    { id: 'ok', label: '都有交代' },
  ],
  items: [
    { id: 'thanks', answer: 'where', text: '意見：標準 T3 有缺陷。回覆：「謝謝指教，說得很對。我們已經全面加強這個部分，結論沒有改變。」', why: '「全面加強」查不到。審稿的人只能把整篇重讀一次，才知道你動了哪裡。' },
    { id: 'rerun', answer: 'effect', text: '意見：標準 T3 有缺陷。回覆：「同意。我們補上對照組，重跑 20 批，寫在第 3.6 節和第 7 節的表 7。」', why: '改了什麼、在哪裡都有，偏偏漏掉最重要的：重跑之後，結果跟原本相反。不說出來，看起來像在藏。' },
    { id: 'disagree', answer: 'reason', text: '意見：只研究單一系統。回覆：「不同意。一套系統就夠了，所以論文沒有修改。」', why: '可以不同意，但要說憑什麼。沒有理由的「不同意」，對方沒辦法判斷你是想過，還是不想改。' },
    { id: 'scope', answer: 'ok', text: '意見：只研究單一系統。回覆：「同意，一套系統撐不起通則。第 8 節加了一段和表 8，逐項寫出哪些結論能推到別的系統、哪些不能；抓到幾個錯的數字沒有變。我們還沒有用第二套系統做過。」', why: '同不同意、改了什麼、在哪一節、什麼沒變、什麼還沒做到，都查得到。' },
  ],
  end: '好的回覆，讓對方不用重讀整篇，就能一點一點打勾。',
};

export function mount(el, ctx) {
  return judge(el, ctx, DATA);
}
