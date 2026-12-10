// 建置期搜尋索引：課程與單元（標題、摘要、標籤、小標、內文、指令）。前端比對在 site/client/search-core.js。
import path from 'node:path';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const MAX_TEXT = 6000;
const MAX_CMDS = 80;

/** 單元的指令：runs/*.json 每一步的 cmd，加上 unit.md 裡 bash／sh／console 程式碼區塊的每一行（去掉提示字元） */
export function unitCommands(unit) {
  const out = new Set();
  const add = (c) => {
    const s = String(c || '').replace(/^\s*[$#]\s+/, '').replace(/\s+/g, ' ').trim();
    if (s && s.length <= 200) out.add(s);
  };
  const rdir = path.join(unit.dir || '', 'runs');
  if (unit.dir && existsSync(rdir)) {
    for (const f of readdirSync(rdir).filter((x) => x.endsWith('.json')).sort()) {
      try { for (const st of JSON.parse(readFileSync(path.join(rdir, f), 'utf8')).steps || []) add(st.cmd); } catch { /* check 會報 */ }
    }
  }
  const fence = /^\s{0,3}(`{3,}|~{3,})\s*(bash|sh|shell|console|zsh)\b[^\n]*\n([\s\S]*?)^\s{0,3}\1\s*$/gm;
  let m;
  while ((m = fence.exec(unit.body || ''))) for (const l of m[3].split('\n')) if (l.trim() && !l.trim().startsWith('#')) add(l);
  return [...out].slice(0, MAX_CMDS);
}

export function buildSearchIndex({ courses, site }) {
  const docs = [];
  for (const c of courses) {
    const cat = site.categories.find((x) => x.id === c.category);
    docs.push({
      k: 'c', u: `c/${c.id}/`, t: c.data.title, s: c.data.summary || '', g: c.data.tags || [],
      p: cat?.name || '', h: [], x: c.chapters.map((ch) => ch.title + (ch.summary ? ` ${ch.summary}` : '')).join(' '),
    });
    for (const u of c.orderedUnits) {
      const hs = u.rendered?.headings || [];
      docs.push({
        k: 'u', u: `c/${c.id}/${u.id}/`, t: u.title, s: u.fm.summary || '', g: u.fm.tags || c.data.tags || [],
        p: c.data.title, h: hs.map((h) => [h.id, h.text]),
        // objectives 是行內 Markdown：去掉 ` 與 ** 這類標記，摘錄才不會出現符號
        x: [...(u.fm.objectives || []).map((o) => String(o).replace(/\*\*|__|`/g, '')), u.rendered?.text || ''].join(' ').slice(0, MAX_TEXT),
        c: unitCommands(u),
      });
    }
  }
  return { v: 1, docs };
}
