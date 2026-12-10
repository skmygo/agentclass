// 元件共用函式庫的總出口（元件與 widget ctx.lib 都從這裡拿）
export { AcElement, AcPassive, define } from './base.js';
export { h, frag, uid, escapeHtml, numAttr, boolAttr, parseLineRanges, prefersReducedMotion } from './dom.js';
export { ansiToHtml, stripAnsi } from './ansi.js';
export { inlineMd, inlineText } from './inline-md.js';
export { getJSON, setJSON, remove, elementStore, pageKey } from './storage.js';
export { getTheme, onThemeChange, cssVar, themeColors } from './theme.js';
export { copyText, copyButton } from './clipboard.js';
export { setupTablist } from './keys.js';
export { icons } from './icons.js';
export { svg, svgArrow, textWidth, clipText, runStep, findStep, outputLines, fmtDuration, term, stepBlocks, termFromStep, choiceGroup, note, dl, shellSplit, shellQuote } from './widget-kit.js';
