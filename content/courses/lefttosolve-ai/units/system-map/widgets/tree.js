// 拆解樹：一題太難時，先證明「只要 H1、H2 都成立，原題就成立」，H1、H2 變成新的小題（step）。
// 讀者可以把葉子標成「證完」，或把葉子「再拆」成兩個更小的題（每個小題都能再拆，形成一棵樹）。
// 所有葉子都證完，原題才關閉；在那之前，每個 step 的分數先保留（顯示 0）。
// 原題解決之後的計分方式，事實來源（2026-12-15 紀錄）沒有寫，所以解決後只說「樹關閉、原題解決」，不對分數下結論。
// 還差 1 片葉子時，說明這就是 wiki frontier 上 maxOpen=1 的樣子。狀態存在讀者瀏覽器。

const MAX_DEPTH = 3;      // 原題 0 層；H1 1 層；H1.1 2 層；H1.1.1 3 層
const MAX_NODES = 15;

const CSS = `
.rt { display: grid; gap: .7rem; }
.rt-bar { display: flex; flex-wrap: wrap; gap: .45rem; }
.rt-bar .ac-btn { min-height: 38px; }
.rt-sum { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface);
  padding: .6rem .8rem; display: grid; gap: .35rem; }
.rt-sum p { margin: 0; }
.rt-big { font-weight: 700; font-size: 1.02rem; }
.rt-big.is-done { color: var(--ac-ok); }
.rt-front { border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); padding: .45rem .65rem;
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .93rem; }
.rt-tree, .rt-tree ul { list-style: none; margin: 0; padding: 0; }
.rt-tree ul { margin-left: .7rem; padding-left: .8rem; border-left: 2px solid var(--ac-border-strong); }
.rt-tree li { margin: .45rem 0 0; position: relative; }
.rt-tree ul > li::before { content: ''; position: absolute; left: -.8rem; top: 1.25rem; width: .7rem; border-top: 2px solid var(--ac-border-strong); }
.rt-node { border: 2px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg);
  padding: .45rem .6rem; display: grid; gap: .3rem; }
.rt-node.is-open { border-style: dashed; }
.rt-node.is-done { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rt-node.is-root { border-width: 2px; }
.rt-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem .55rem; }
.rt-name { font: 700 .98rem var(--ac-font-mono); }
.rt-kind { font-size: .78rem; color: var(--ac-fg-muted); border: 1px solid var(--ac-border-strong); border-radius: 999px; padding: 0 .45rem; }
.rt-state { font-size: .88rem; font-weight: 600; color: var(--ac-fg-muted); }
.rt-node.is-done .rt-state { color: var(--ac-ok); }
.rt-why { font-size: .88rem; color: var(--ac-fg-muted); margin: 0; }
.rt-score { font-size: .84rem; color: var(--ac-fg-muted); }
.rt-score strong { color: var(--ac-fg); }
.rt-acts { display: flex; flex-wrap: wrap; gap: .4rem; }
.rt-acts .ac-btn { min-height: 36px; }
@container (max-width: 420px) {
  .rt-tree ul { margin-left: .35rem; padding-left: .6rem; }
  .rt-tree ul > li::before { left: -.6rem; width: .5rem; }
}
`;

function initial() {
  return {
    nodes: {
      root: { id: 'root', name: '原題', children: ['H1', 'H2'] },
      H1: { id: 'H1', name: 'H1', children: [], proved: false },
      H2: { id: 'H2', name: 'H2', children: [], proved: false },
    },
  };
}

// 示範：H1 證完、H2 拆成 H2.1（證完）與 H2.2（未證）→ 只差一片葉子
function almost() {
  return {
    nodes: {
      root: { id: 'root', name: '原題', children: ['H1', 'H2'] },
      H1: { id: 'H1', name: 'H1', children: [], proved: true },
      H2: { id: 'H2', name: 'H2', children: ['H2.1', 'H2.2'] },
      'H2.1': { id: 'H2.1', name: 'H2.1', children: [], proved: true },
      'H2.2': { id: 'H2.2', name: 'H2.2', children: [], proved: false },
    },
  };
}

function valid(v) {
  if (!v || typeof v !== 'object' || !v.nodes || !v.nodes.root) return false;
  const ids = Object.keys(v.nodes);
  if (ids.length > MAX_NODES + 2) return false;
  return ids.every((id) => {
    const n = v.nodes[id];
    return n && Array.isArray(n.children) && n.children.every((c) => v.nodes[c]);
  });
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('tree', { default: initial(), validate: valid, version: 1 });
  let st = store.get();
  let focusKey = null;

  const sum = h('div', { class: 'rt-sum', 'aria-live': 'polite' });
  const tree = h('ul', { class: 'rt-tree', 'aria-label': '拆解樹' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來（只拆成 H1、H2）');
  const demo = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '示範：只差一片葉子');
  reset.addEventListener('click', () => { st = initial(); save(null); });
  demo.addEventListener('click', () => { st = almost(); save(null); });
  el.append(h('div', { class: 'rt' }, h('div', { class: 'rt-bar' }, reset, demo), sum, tree));

  const N = (id) => st.nodes[id];
  const isLeaf = (id) => N(id).children.length === 0;
  const closed = (id) => (isLeaf(id) ? !!N(id).proved : N(id).children.every(closed));
  const leaves = (id) => (isLeaf(id) ? [id] : N(id).children.flatMap(leaves));
  const depth = (id) => id === 'root' ? 0 : id.split('.').length;

  function save(key) {
    focusKey = key;
    store.set(st);
    render();
  }

  function prove(id, v) {
    N(id).proved = v;
    save(`${id}:${v ? 'undo' : 'prove'}`);
  }

  function split(id) {
    const n = N(id);
    if (Object.keys(st.nodes).length + 2 > MAX_NODES) return;
    const a = `${id}.1`, b = `${id}.2`;
    st.nodes[a] = { id: a, name: a, children: [], proved: false };
    st.nodes[b] = { id: b, name: b, children: [], proved: false };
    n.children = [a, b];
    delete n.proved;
    save(`${a}:prove`);
  }

  function nodeEl(id) {
    const n = N(id);
    const root = id === 'root';
    const leaf = isLeaf(id);
    const done = closed(id);
    const kids = n.children.map((c) => N(c).name);
    const head = h('div', { class: 'rt-head' },
      h('span', { class: 'rt-name' }, n.name),
      h('span', { class: 'rt-kind' }, root ? 'open（原題）' : 'step'),
      h('span', { class: 'rt-state' }, leaf
        ? (done ? '✓ 已證完' : '○ 還沒證')
        : (done ? '✓ 關閉' : `等 ${leaves(id).filter((x) => !closed(x)).length} 片葉子`)));
    const body = [head];
    if (!leaf) {
      body.push(h('p', { class: 'rt-why' },
        `已經證明：只要 ${kids.join('、')} 都成立，${root ? "原題" : n.name}就成立。所以${root ? '原題' : '它'}要等 ${kids.join('、')} 都關閉。`));
    }
    // 附件只說「原題解決之前，step 的分數先保留（顯示 0）」；解決之後怎麼計分沒有寫，所以解決後不顯示分數這一行
    if (!root && !closed('root')) {
      body.push(h('div', { class: 'rt-score' }, '分數：', h('strong', {}, '先保留（顯示 0）')));
    }
    if (leaf) {
      const acts = h('div', { class: 'rt-acts' });
      if (n.proved) {
        acts.append(h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'data-k': `${id}:undo`,
          onclick: () => prove(id, false) }, `把 ${n.name} 改回還沒證`));
      } else {
        acts.append(h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', 'data-k': `${id}:prove`,
          onclick: () => prove(id, true) }, `${n.name} 證完了`));
        const full = Object.keys(st.nodes).length + 2 > MAX_NODES;
        const deep = depth(id) >= MAX_DEPTH;
        acts.append(h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'data-k': `${id}:split`,
          disabled: full || deep, title: deep ? '這個示範最多拆三層' : full ? '這個示範的樹已經夠大了' : null,
          onclick: () => split(id) }, `太難，把 ${n.name} 再拆成兩題`));
      }
      body.push(acts);
    }
    const li = h('li', {}, h('div', { class: `rt-node ${done ? 'is-done' : 'is-open'}${root ? ' is-root' : ''}` }, ...body));
    if (!leaf) li.append(h('ul', {}, ...n.children.map(nodeEl)));
    return li;
  }

  function render() {
    const open = leaves('root').filter((x) => !closed(x));
    const all = leaves('root').length;
    const done = open.length === 0;
    const parts = [
      h('p', { class: `rt-big${done ? ' is-done' : ''}` }, done
        ? `原題解決了：${all} 片葉子全部證完。`
        : `原題還沒解決：${all} 片葉子裡還差 ${open.length} 片（${open.map((x) => N(x).name).join('、')}）。`),
      h('p', {}, done
        ? '每個方塊都打勾，整棵樹關閉。'
        : '在那之前，step 的分數全部先保留（顯示 0）。'),
    ];
    if (open.length === 1) {
      parts.push(h('p', { class: 'rt-front' },
        `只差一片葉子（${N(open[0]).name}）。LTS Wiki 的 frontier（前線地圖）會把這種題目列出來，寫成 maxOpen=1。`
        + '聽起來很近；下一單元會看到，這最後一片常常就是整題最難的地方。'));
    }
    sum.replaceChildren(...parts);
    tree.replaceChildren(nodeEl('root'));
    if (focusKey) {
      const t = tree.querySelector(`[data-k="${focusKey}"]`)
        || tree.querySelector('.rt-acts button:not([disabled])');
      if (t) t.focus({ preventScroll: true });
      focusKey = null;
    }
  }
  render();
}
