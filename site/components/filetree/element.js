// <ac-filetree>：把 ```tree 區塊變成可展開的檔案樹；帶 title 的程式碼區塊變成點檔名才顯示的檔案內容。
import { AcElement, define, h, icons, inlineText } from '../lib/index.js';
import { watchOverflow } from '../lib/wide.js';
import { parseTree, matchPath } from './tree.js';
import './style.css';

const textOf = (fig) => [...fig.querySelectorAll('.line')].map((l) => l.textContent).join('\n')
  || fig.querySelector('pre')?.textContent || '';

class AcFiletree extends AcElement {
  setup() {
    const figs = [...this.querySelectorAll(':scope > figure.ac-codeblock')];
    const treeFig = figs.find((f) => f.dataset.lang === 'tree');
    if (!treeFig) throw new Error('<ac-filetree> 裡沒有 ```tree 區塊');
    const entries = parseTree(textOf(treeFig));
    if (!entries.length) throw new Error('<ac-filetree> 的檔案樹是空的');

    // 程式碼區塊對應到檔案
    const files = new Map();
    for (const f of figs) {
      if (f === treeFig) continue;
      const e = matchPath(entries, f.dataset.title);
      if (e && !files.has(e.path)) files.set(e.path, f);
    }

    const tree = h('ul', { class: 'ac-filetree__tree', role: 'tree', 'aria-label': inlineText(this.getAttribute('title') || '檔案樹') });
    const view = h('div', { class: 'ac-filetree__view' });
    const grid = h('div', { class: 'ac-filetree__grid' }, h('div', { class: 'ac-filetree__side' }, tree));
    if (files.size) grid.append(view); else grid.classList.add('is-tree-only');
    const frame = h('div', { class: 'ac-filetree__frame' }, grid);
    if (files.size) {
      frame.prepend(h('div', { class: 'ac-filetree__hint' }, `點檔名看內容（${files.size} 個檔案有內容）`));
    }

    // 建立節點：扁平列表＋depth，展開狀態用 hidden 控制
    this.rows = entries.map((e, i) => {
      const hasBody = files.has(e.path);
      const icon = e.dir ? icons.folderOpen : icons.file;
      const row = h(e.dir || hasBody ? 'button' : 'div', {
        class: `ac-filetree__row${e.dir ? ' is-dir' : ''}${hasBody ? ' has-body' : ''}${e.highlight ? ' is-key' : ''}`,
        type: e.dir || hasBody ? 'button' : null,
        tabindex: e.dir || hasBody ? '-1' : null,
        style: `--d:${e.depth}`,
        'data-path': e.path,
      },
      h('span', { class: 'ac-filetree__icon', html: icon }),
      h('span', { class: 'ac-filetree__label' },
        h('span', { class: 'ac-filetree__name' }, e.name + (e.dir ? '/' : '')),
        e.highlight ? h('span', { class: 'ac-filetree__key' }, '重點') : null),
      e.comment ? h('span', { class: 'ac-filetree__note' }, e.comment) : null);
      const li = h('li', { role: 'treeitem', 'aria-level': String(e.depth + 1) }, row);
      if (e.dir) li.setAttribute('aria-expanded', 'true');
      if (hasBody) li.setAttribute('aria-selected', 'false');
      tree.append(li);
      return { e, li, row, i, open: true, focusable: !!(e.dir || hasBody) };
    });

    const select = (path, { focus = false } = {}) => {
      const fig = files.get(path);
      if (!fig) return;
      for (const r of this.rows) {
        const on = r.e.path === path;
        if (files.has(r.e.path)) r.li.setAttribute('aria-selected', String(on));
        r.row.classList.toggle('is-active', on);
      }
      for (const [p, f] of files) f.hidden = p !== path;
      this.current = path;
      if (focus) this.rowOf(path)?.row.focus();
    };

    // 把檔案內容搬進檢視區；長行有橫向溢出提示（切換檔案、從隱藏變顯示時自動更新）
    for (const f of files.values()) {
      view.append(f);
      const pre = f.querySelector('pre');
      if (pre) watchOverflow(pre, this);
    }
    treeFig.hidden = true;
    this.append(frame);
    // 對不到檔案的程式碼區塊照原樣放在框的下方
    const placed = new Set(files.values());
    for (const f of figs) if (f !== treeFig && !placed.has(f)) this.append(f);

    // 事件
    this.listen(tree, 'click', (ev) => {
      const row = ev.target.closest('.ac-filetree__row');
      if (!row || row.tagName !== 'BUTTON') return;
      const r = this.rowOf(row.dataset.path);
      this.setRoving(r);
      if (r.e.dir) this.toggle(r);
      else select(r.e.path);
    });
    this.listen(tree, 'keydown', (ev) => this.onKey(ev, select));

    // 初始：open 屬性 → 第一個重點檔案 → 第一個有內容的檔案
    const openAttr = this.getAttribute('open');
    const first = (openAttr && matchPath(entries, openAttr)?.path)
      || entries.find((e) => e.highlight && files.has(e.path))?.path
      || entries.find((e) => files.has(e.path))?.path;
    if (first) select(first);
    this.setRoving(this.rowOf(first) || this.rows.find((r) => r.focusable));
  }

  rowOf(path) { return this.rows.find((r) => r.e.path === path); }

  setRoving(r) {
    if (!r) return;
    for (const x of this.rows) if (x.focusable) x.row.tabIndex = x === r ? 0 : -1;
  }

  /** 收合／展開資料夾：隱藏 depth 比它深的連續後代 */
  toggle(r, open = !r.open) {
    r.open = open;
    r.li.setAttribute('aria-expanded', String(open));
    r.row.querySelector('.ac-filetree__icon').innerHTML = open ? icons.folderOpen : icons.folder;
    const hiddenBelow = [];
    for (let j = r.i + 1; j < this.rows.length && this.rows[j].e.depth > r.e.depth; j++) {
      const x = this.rows[j];
      // 子資料夾收合中時，它的後代維持隱藏
      const parentClosed = hiddenBelow.some((d) => x.e.depth > d);
      x.li.hidden = !open || parentClosed;
      if (x.e.dir && !x.open) hiddenBelow.push(x.e.depth);
      else while (hiddenBelow.length && hiddenBelow[hiddenBelow.length - 1] >= x.e.depth) hiddenBelow.pop();
    }
  }

  onKey(ev, select) {
    const visible = this.rows.filter((r) => r.focusable && !r.li.hidden);
    const cur = this.rows.find((r) => r.row === document.activeElement);
    if (!cur) return;
    const k = visible.indexOf(cur);
    let target = null;
    switch (ev.key) {
      case 'ArrowDown': target = visible[Math.min(k + 1, visible.length - 1)]; break;
      case 'ArrowUp': target = visible[Math.max(k - 1, 0)]; break;
      case 'Home': target = visible[0]; break;
      case 'End': target = visible[visible.length - 1]; break;
      case 'ArrowRight': if (cur.e.dir && !cur.open) this.toggle(cur, true); else target = visible[k + 1]; break;
      case 'ArrowLeft':
        if (cur.e.dir && cur.open) this.toggle(cur, false);
        else {
          for (let j = cur.i - 1; j >= 0; j--) if (this.rows[j].e.depth < cur.e.depth) { target = this.rows[j]; break; }
          if (target && !target.focusable) target = null;
        }
        break;
      case 'Enter': case ' ':
        if (cur.e.dir) this.toggle(cur); else select(cur.e.path);
        break;
      default: return;
    }
    ev.preventDefault();
    if (target) { this.setRoving(target); target.row.focus(); }
  }
}
define('ac-filetree', AcFiletree);
