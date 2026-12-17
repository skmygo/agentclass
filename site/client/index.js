// 站台行為入口：主題、抽屜、進度、目錄、影片、搜尋、程式碼區塊與表格加強。元件在 site/components/。
import { enhanceCodeblocks } from './codeblock.js';
import { enhanceTables } from './tables.js';
import { initTheme } from './theme.js';
import { initDrawer } from './drawer.js';
import { initCourseProgress, initUnitProgress } from './progress.js';
import { initResume } from './resume.js';
import { initToc, initUnitFab } from './toc.js';
import { initVideo } from './video.js';
import { initSearchPage, initSearchShortcut } from './search-ui.js';

function safe(fn) {
  try { fn(); } catch (err) { console.warn('[agentclass]', err); }
}

function init() {
  safe(initTheme);
  safe(enhanceCodeblocks);
  safe(enhanceTables);
  safe(initDrawer);
  safe(initCourseProgress);
  safe(initUnitProgress);
  safe(initResume);
  safe(initToc);
  safe(initUnitFab);
  safe(initVideo);
  safe(initSearchShortcut);
  safe(initSearchPage);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
