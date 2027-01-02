// 情境判斷：全課共用一份，放在課程的 _shared/decide.js。
// 這個單元打開兩個選項：按鈕至少 44px 高（big），看過答案之後的重答標成不算數、揭曉句附整體分數（redo）。
import { mount as base } from '../../_shared/decide.js';

export function mount(el, ctx) {
  return base(el, ctx, { big: true, redo: true });
}
