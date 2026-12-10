// 元件樣式的結構檢查：每個 ac-* 宿主元素都有明確的 display（自訂元素預設是 inline）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { loadRegistry, COMPONENTS_DIR } from '../lib/registry.mjs';

const COMMON = path.resolve(COMPONENTS_DIR, '../styles/components-common.css');

/** CSS 規則（不處理巢狀 @media 的層級：選擇器與宣告區塊一對一取出即可） */
function rules(css) {
  const out = [];
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src))) out.push({ selectors: m[1].trim(), body: m[2] });
  return out;
}

/** 選擇器清單裡有沒有「只有這個標籤」的選擇器（ac-x、:where(…, ac-x, …)），且宣告了 display */
function declaresDisplay(css, tag) {
  return rules(css).some(({ selectors, body }) => {
    if (!/(^|;|\s)display\s*:/.test(body)) return false;
    const list = selectors.replace(/^:where\(([\s\S]*)\)$/, '$1').split(',').map((s) => s.trim());
    return list.includes(tag);
  });
}

test('每個 ac-* 宿主元素都有明確的 display（共用清單或元件自己的 style.css）', async () => {
  const registry = await loadRegistry();
  const common = readFileSync(COMMON, 'utf8');
  const missing = [];
  for (const [tag, meta] of registry) {
    const own = path.join(COMPONENTS_DIR, meta.dir, 'style.css');
    const css = existsSync(own) ? readFileSync(own, 'utf8') : '';
    if (!declaresDisplay(common, tag) && !declaresDisplay(css, tag)) missing.push(`${tag}（${meta.dir}/style.css）`);
  }
  assert.deepEqual(missing, [], `這些元素沒有 display 宣告，瀏覽器會當成 inline：${missing.join('、')}`);
});

test('行內元件（inline: true）宣告的是 inline 類的 display，區塊元件不會被共用清單誤設成區塊', async () => {
  const registry = await loadRegistry();
  const common = readFileSync(COMMON, 'utf8');
  for (const [tag, meta] of registry) {
    if (!meta.inline) continue;
    assert.ok(!declaresDisplay(common, tag), `${tag} 是行內元件，不要放進共用的區塊清單`);
    const css = readFileSync(path.join(COMPONENTS_DIR, meta.dir, 'style.css'), 'utf8');
    const own = rules(css).find(({ selectors, body }) => selectors.split(',').map((s) => s.trim()).includes(tag) && /display\s*:/.test(body));
    assert.match(own.body, /display\s*:\s*inline/, `${tag} 應該是 inline／inline-block`);
  }
});
