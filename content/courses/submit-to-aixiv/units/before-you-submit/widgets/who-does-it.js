import { judge } from '../../_shared/judge.js';

const DATA = {
  key: 'who-does-it',
  intro: '稿子差不多了，要送出去之前還有六件事。哪些可以讓 AI 做、你看結果，哪些一定要你本人？',
  options: [
    { id: 'ai', label: 'AI 做，你看結果' },
    { id: 'me', label: '一定要你本人' },
  ],
  items: [
    { id: 'pdf', answer: 'ai', text: '檢查 PDF 有沒有缺字、斷掉的引用、超出邊界的表格。', why: '有標準答案、查得到，AI 逐頁看完再把可疑的那幾頁指給你。' },
    { id: 'account', answer: 'me', text: '註冊 ORCID，再註冊 aiXiv 帳號、填驗證資料。', why: '這是在證明「你是誰」。帳號要用你自己的資料開，登入也要你自己來。' },
    { id: 'rights', answer: 'me', text: '研究用到公司的電腦，去問公司能不能發表。', why: '同意要由公司給你。AI 可以幫你把問題寫清楚，但問和負責的人是你。' },
    { id: 'fields', answer: 'ai', text: '把標題、摘要、關鍵字整理成可以直接貼上的文字，附上字元數。', why: '照著 PDF 抄出來、算長度，是 AI 擅長的事。你核對跟 PDF 一不一樣就好。' },
    { id: 'license', answer: 'me', text: '決定用哪一種授權公開。', why: '公開之後收不回來。AI 可以列出差別，選的人要是你。' },
    { id: 'account-for', answer: 'me', text: '當這篇論文「負責的人」，對事實、引用和著作權負責。', why: '平台要求每一篇都有一位負責的真人，就算論文主要由 AI 寫也一樣。' },
  ],
  end: '分法很簡單：查得到對錯的，AI 做你驗；代表你這個人的，不能代勞。不能代勞的那幾件，AI 還是可以幫你準備材料，只是按下去的人是你。',
};

export function mount(el, ctx) {
  return judge(el, ctx, DATA);
}
