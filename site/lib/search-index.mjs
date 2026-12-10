// 建置期搜尋索引：課程與單元（標題、摘要、標籤、小標、內文）。前端比對在 site/client/search-core.js。
const MAX_TEXT = 6000;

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
        x: [...(u.fm.objectives || []), u.rendered?.text || ''].join(' ').slice(0, MAX_TEXT),
      });
    }
  }
  return { v: 1, docs };
}
