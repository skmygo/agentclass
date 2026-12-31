// 頁面模板（純字串樣板，沒有前端框架）。所有站內網址都經過 ctx.url()，才能掛在 --base 子路徑下。
import { escapeHtml as e } from '../components/lib/dom.js';
import { youtubeId, legacyLabUrl, legacyAssets } from './content.mjs';
import { categoryIcon } from './icons.mjs';
import { ansiToHtml } from '../components/lib/ansi.js';

const BRAND_SVG = `<svg class="brand__mark" viewBox="0 0 64 64" width="28" height="28" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="12" fill="none" stroke="currentColor" stroke-width="5"/><path d="M19 19h26v26z" fill="var(--ac-accent)"/></svg>`;
const ICON = {
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  theme: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  arrowL: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  arrowR: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  ext: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  toc: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M8 12h12M8 18h12"/></svg>',
};

export const fmtMinutes = (m) => {
  if (!m) return '';
  if (m < 60) return `${m} 分鐘`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} 小時 ${r} 分` : `${h} 小時`;
};
const pad2 = (n) => String(n).padStart(2, '0');

/** 共同外框 */
export function layout(ctx, { title, description, path, bodyClass = '', main, head = '', header = '', ogType = 'website', noindex = false }) {
  const { site, preview } = ctx;
  const fullTitle = title ? `${title}｜${site.title}` : `${site.title}${site.tagline ? `｜${site.tagline}` : ''}`;
  const desc = description || site.description || '';
  const abs = site.url && !preview ? `${site.url.replace(/\/$/, '')}${ctx.url(path)}` : null;
  const og = site.url ? `${site.url.replace(/\/$/, '')}${ctx.url('og-cover.png')}` : ctx.url('og-cover.png');
  return `<!doctype html>
<html lang="${e(site.lang || 'zh-Hant')}"${preview ? ' data-ac-preview' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(fullTitle)}</title>
<meta name="description" content="${e(desc)}">
${abs ? `<link rel="canonical" href="${e(abs)}">\n` : ''}<meta property="og:site_name" content="${e(site.title)}">
<meta property="og:title" content="${e(title || site.title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:type" content="${ogType}">
${abs ? `<meta property="og:url" content="${e(abs)}">\n` : ''}<meta property="og:image" content="${e(og)}">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
${noindex || preview ? '<meta name="robots" content="noindex">\n' : ''}<meta name="theme-color" content="#faf9f6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121315" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${ctx.url('favicon.svg')}" type="image/svg+xml">
<script>(function(){try{var t=JSON.parse(localStorage.getItem('ac:theme')||'"system"')}catch(_){t='system'}var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');document.documentElement.setAttribute('data-theme-pref',t);document.documentElement.classList.add('js')})()</script>
<link rel="stylesheet" href="${ctx.asset('ac.css')}">
<script src="${ctx.asset('ac.js')}" defer></script>
<meta name="ac-base" content="${e(ctx.base)}">
${head}</head>
<body class="${e(bodyClass)}">
<a class="skip-link" href="#main">跳到主要內容</a>
${siteHeader(ctx, header)}
${main}
${siteFooter(ctx)}
</body>
</html>
`;
}

function siteHeader(ctx, extra) {
  return `<header class="site-header">
  <div class="site-header__inner">
    ${extra}
    <a class="brand" href="${ctx.url('')}">${BRAND_SVG}<span class="brand__name">${e(ctx.site.title)}</span></a>
    <form class="header-search" action="${ctx.url('search/')}" method="get" role="search">
      <label class="visually-hidden" for="header-q">搜尋課程與單元</label>
      ${ICON.search}
      <input id="header-q" name="q" type="search" placeholder="搜尋課程、指令、觀念…" autocomplete="off" enterkeyhint="search">
      <kbd class="header-search__key" aria-hidden="true">/</kbd>
    </form>
    <a class="icon-btn header-search-link" href="${ctx.url('search/')}" aria-label="搜尋">${ICON.search}</a>
    <button type="button" class="icon-btn theme-toggle" data-theme-toggle aria-label="切換深淺色（目前：跟隨系統）" title="切換深淺色">${ICON.theme}<span class="theme-toggle__label">系統</span></button>
  </div>
</header>`;
}

function siteFooter(ctx) {
  const { site } = ctx;
  const year = (ctx.buildDate || '').slice(0, 4);
  return `<footer class="site-footer">
  <div class="site-footer__inner">
    <div class="site-footer__brand">${BRAND_SVG}<div><strong>${e(site.title)}</strong><p>${e(site.footer || site.description || '')}</p></div></div>
    <nav class="site-footer__nav" aria-label="頁尾">
      <a href="${ctx.url('')}">首頁</a>
      <a href="${ctx.url('search/')}">搜尋</a>
      ${(ctx.footerCategories || []).map((c) => `<a href="${ctx.url(`category/${c.id}/`)}">${e(c.name)}</a>`).join('\n      ')}
    </nav>
    <p class="site-footer__meta">最後更新 ${e(ctx.buildDate || '')}${year ? ` · © ${year}` : ''}</p>
  </div>
</footer>`;
}

// 「互動」：讀者可以操作的元件（純排版的 callout、code、tabs、compare（靜態並排對照）… 不算）
export const INTERACTIVE = new Set(['ac-widget', 'ac-quiz', 'ac-playground', 'ac-terminal', 'ac-flow', 'ac-diagram', 'ac-chart',
  'ac-steps', 'ac-checklist', 'ac-timeline', 'ac-reveal', 'ac-regex', 'ac-calc']);
const RUN_TAGS = new Set(['ac-run', 'ac-terminal', 'ac-playground']);

/** 課程統計：單元數、分鐘數、互動元件數、是否含真機實跑（從渲染後的 token 數） */
export function courseStats(course) {
  if (course._stats) return course._stats;
  const units = course.orderedUnits.length;
  const minutes = course.orderedUnits.reduce((s, u) => s + (Number(u.fm.duration) || 0), 0);
  let interactive = 0;
  let runs = 0;
  for (const u of course.orderedUnits) {
    for (const t of u.rendered?.tokens || []) {
      const name = (t.type === 'ac_open' || t.type === 'ac_raw') && t.meta?.name;
      if (!name) continue;
      if (INTERACTIVE.has(name)) interactive++;
      if (RUN_TAGS.has(name) && (name !== 'ac-playground' || /mode\s*=\s*["']?cases/.test(t.meta.openTag || ''))) runs++;
    }
  }
  course._stats = { units, minutes, interactive, runs };
  return course._stats;
}

const unitIds = (course) => course.orderedUnits.map((u) => u.id).join(' ');

/** 卡片上的「已完成幾／幾」；數字由 client/progress.js 依讀者瀏覽器裡的紀錄填 */
const cardProgress = (attrs, total) => `<span class="course-card__progress" ${attrs}><span class="course-card__bar"><i></i></span><span class="course-card__pct">已完成 0／${total}</span></span>`;
const courseProgress = (course) => (course.planned ? '' : cardProgress(`data-course-progress="${e(course.id)}" data-units="${e(unitIds(course))}"`, course.orderedUnits.length));

export function courseCard(ctx, course, { showCategory = true } = {}) {
  const cat = ctx.site.categories.find((c) => c.id === course.category);
  const { units, minutes, interactive, runs } = courseStats(course);
  const d = course.data;
  const feats = [
    runs ? `<span class="course-card__feat course-card__feat--run" title="${runs} 段指令輸出來自真機實跑紀錄">含真機實跑</span>` : '',
    interactive ? `<span class="course-card__feat">互動 ${interactive} 個</span>` : '',
  ].join('');
  return `<a class="course-card${course.status === 'draft' ? ' is-draft' : ''}" href="${ctx.url(`c/${course.id}/`)}" data-course="${e(course.id)}">
  <div class="course-card__top">
    ${showCategory && cat ? `<span class="course-card__cat">${categoryIcon(cat.icon)}${e(cat.name)}</span>` : ''}
    ${d.level ? `<span class="course-card__level">${e(d.level)}</span>` : ''}
    ${course.status === 'draft' ? `<span class="ac-badge ac-badge--warn">${course.planned ? '規劃中' : '草稿'}</span>` : ''}
    ${d.legacy ? '<span class="ac-badge">舊版課程</span>' : ''}
  </div>
  <h3 class="course-card__title">${e(d.title)}</h3>
  <p class="course-card__summary">${e(d.summary || '')}</p>
  ${feats ? `<div class="course-card__feats">${feats}</div>` : ''}
  <div class="course-card__meta">
    <span>${course.planned ? `規劃中 · ${course.chapters.length} 章` : `${units} 個單元`}</span>${minutes ? `<span>${fmtMinutes(minutes)}</span>` : ''}${d.updated ? `<span>更新 ${e(d.updated)}</span>` : ''}
  </div>
  ${courseProgress(course)}
</a>`;
}

/** 課程在哪個系列、第幾門（1 起算）、下一門是哪一門課；不屬於任何系列時 null */
function seriesOf(ctx, course) {
  const series = ctx.series.find((s) => s.courses.includes(course));
  if (!series) return null;
  const i = series.courses.indexOf(course);
  return { series, no: i + 1, total: series.courses.length, next: series.courses[i + 1] || null };
}

/** 首頁的系列卡：同系列的課合成一張，依序列出每一門，寫總門數與總單元數 */
function seriesCard(ctx, { id, name, courses }) {
  const stats = courses.map(courseStats);
  const sum = (key) => stats.reduce((n, s) => n + s[key], 0);
  return `<article class="series-card" data-series="${e(id)}" aria-labelledby="series-${e(id)}">
  <p class="series-card__tag">系列</p>
  <h3 class="series-card__title" id="series-${e(id)}">${e(name)}</h3>
  <ol class="series-card__list">
    ${courses.map((c, i) => `<li><a class="series-card__course" href="${ctx.url(`c/${c.id}/`)}" data-course="${e(c.id)}">
      <span class="series-card__no" aria-hidden="true">${i + 1}</span>
      <span class="series-card__body">
        <span class="series-card__name">${e(c.data.title)}${c.status === 'draft' ? ` <span class="ac-badge ac-badge--warn">${c.planned ? '規劃中' : '草稿'}</span>` : ''}</span>
        <span class="series-card__units">${c.planned ? '單元規劃中' : `${stats[i].units} 個單元`}${stats[i].minutes ? ` · ${fmtMinutes(stats[i].minutes)}` : ''}</span>
        ${courseProgress(c)}
      </span>
      ${ICON.arrowR}
    </a></li>`).join('\n    ')}
  </ol>
  <div class="course-card__meta">
    <span>共 ${courses.length} 門課</span><span>${sum('units')} 個單元</span>${sum('minutes') ? `<span>${fmtMinutes(sum('minutes'))}</span>` : ''}
  </div>
  ${sum('units') ? cardProgress('data-series-progress', sum('units')) : ''}
</article>`;
}

/** 首頁的實跑紀錄卡（site.yaml 的 hero_run 指向某單元的 runs/*.json；建置期渲染成靜態終端機） */
function heroRun(ctx) {
  const r = ctx.heroRun;
  if (!r) return '';
  const steps = r.run.steps.slice(0, 4);
  const env = r.run.env || {};
  const date = String(r.run.recorded_at || '').slice(0, 10);
  return `<figure class="hero-term" aria-label="真機實跑紀錄範例">
        <div class="hero-term__bar"><span class="hero-term__dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="hero-term__env">${e([env.image, date].filter(Boolean).join(' · '))}</span></div>
        <pre class="hero-term__body">${steps.map((st) => `<span class="hero-term__cmd"><span class="hero-term__ps">$</span> ${e(st.cmd)}</span>\n${ansiToHtml(st.output || '')}${st.exit_code ? `<span class="hero-term__exit">exit ${e(st.exit_code)}</span>\n` : ''}`).join('')}</pre>
        <figcaption class="hero-term__cap">${e(r.caption || '每段輸出都來自拋棄式容器裡的實際執行')}${r.href ? ` · <a href="${ctx.url(r.href)}">看完整紀錄</a>` : ''}</figcaption>
      </figure>`;
}

/** 首頁最上面的「接著學」：讀者的紀錄在瀏覽器裡，這裡只給每門課的單元清單，由 client/next-up.js（行內）決定要不要顯示、連到哪裡 */
function nextUpCard(ctx, courses) {
  const list = courses.filter((c) => !c.planned)
    .map((c) => ({ id: c.id, title: c.data.title, url: ctx.url(`c/${c.id}/`), units: c.orderedUnits.map((u) => [u.id, u.title]) }));
  return `<section class="next-up" data-next-up hidden aria-label="接著學">
    <a class="next-up__card" href="${ctx.url('')}">
      <span class="next-up__body">
        <span class="next-up__tag">接著學</span>
        <span class="next-up__unit"></span>
        <span class="next-up__meta"><span class="next-up__course"></span><span class="next-up__count"></span></span>
      </span>
      ${ICON.arrowR}
    </a>
    <script type="application/json" data-next-up-courses>${JSON.stringify(list).replace(/</g, '\\u003c')}</script>
    <script>${ctx.nextUpScript}</script>
  </section>`;
}

// ---------------------------------------------------------------------------
export function homePage(ctx, { courses }) {
  const { site } = ctx;
  const byCat = new Map(site.categories.map((c) => [c.id, []]));
  for (const c of courses) byCat.get(c.category)?.push(c);
  const cats = [...site.categories].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const active = cats.filter((c) => byCat.get(c.id).length);
  const upcoming = cats.filter((c) => !byCat.get(c.id).length);
  // 精選：site.yaml 的 featured（課程 id 清單，依序）優先；沒有才用 course.yaml 的 featured: true
  const featured = (Array.isArray(site.featured)
    ? site.featured.map((id) => courses.find((c) => c.id === id)).filter(Boolean)
    : courses.filter((c) => c.data.featured)).slice(0, 6);
  // 同系列的課合成一張系列卡，不再各自佔一張課程卡：精選到系列裡的課時，系列卡放在精選（只放一張），其他系列放「系列課程」
  const featuredItems = [...new Set(featured.map((c) => seriesOf(ctx, c)?.series || c))];
  const otherSeries = ctx.series.filter((s) => !featuredItems.includes(s));
  // 最新課程不重複列出精選課與系列裡的課；非舊版課排前面，再依更新日期
  const latest = [...courses].filter((c) => !featured.includes(c) && !seriesOf(ctx, c))
    .sort((a, b) => (a.data.legacy === true) - (b.data.legacy === true) || String(b.data.updated || '').localeCompare(String(a.data.updated || '')))
    .slice(0, 9);
  const unitCount = courses.reduce((s, c) => s + c.orderedUnits.length, 0);
  const main = `<main id="main" class="home">
  ${nextUpCard(ctx, courses)}
  <section class="hero">
    <div class="hero__inner">
      <p class="hero__eyebrow">${e(site.eyebrow || '資訊技術 · 互動課程')}</p>
      <h1 class="hero__title">${Array.isArray(site.headline) ? site.headline.map((l) => `<span class="hero__line">${e(l)}</span>`).join('') : e(site.headline || site.title)}</h1>
      <p class="hero__lead">${e(site.description || '')}</p>
      <form class="hero-search" action="${ctx.url('search/')}" method="get" role="search">
        <label class="visually-hidden" for="hero-q">搜尋</label>
        ${ICON.search}
        <input id="hero-q" name="q" type="search" placeholder="想學什麼？例如：docker volume、網路除錯、git reset" autocomplete="off" enterkeyhint="search">
        <button class="ac-btn ac-btn--primary" type="submit">搜尋</button>
      </form>
      <dl class="hero__stats">
        <div><dt>課程</dt><dd>${courses.length}</dd></div>
        <div><dt>單元</dt><dd>${unitCount}</dd></div>
        <div><dt>分類</dt><dd>${active.length}</dd></div>
      </dl>
      ${heroRun(ctx)}
    </div>
  </section>

  ${active.length ? `<section class="section" aria-labelledby="cats-h">
    <div class="section__head"><h2 id="cats-h" class="section__title">分類</h2></div>
    <ul class="cat-grid">
      ${active.map((c) => `<li><a class="cat-tile" href="${ctx.url(`category/${c.id}/`)}">
        <span class="cat-tile__icon">${categoryIcon(c.icon)}</span>
        <span class="cat-tile__body"><span class="cat-tile__name">${e(c.name)}</span><span class="cat-tile__desc">${e(c.description || '')}</span></span>
        <span class="cat-tile__count">${byCat.get(c.id).length}<small> 門</small></span>
      </a></li>`).join('\n      ')}
    </ul>
    ${upcoming.length ? `<p class="cat-upcoming"><span>規劃中：</span>${upcoming.map((c) => `<span class="cat-upcoming__item">${e(c.name)}</span>`).join('')}</p>` : ''}
  </section>` : ''}

  ${featured.length ? `<section class="section" aria-labelledby="featured-h">
    <div class="section__head"><h2 id="featured-h" class="section__title">精選課程</h2></div>
    <div class="course-grid">${featuredItems.map((x) => (ctx.series.includes(x) ? seriesCard(ctx, x) : courseCard(ctx, x))).join('\n')}</div>
  </section>` : ''}

  ${otherSeries.length ? `<section class="section" aria-labelledby="series-h">
    <div class="section__head"><h2 id="series-h" class="section__title">系列課程</h2></div>
    <div class="series-grid">${otherSeries.map((s) => seriesCard(ctx, s)).join('\n')}</div>
  </section>` : ''}

  ${latest.length || !(featured.length || otherSeries.length) ? `<section class="section" aria-labelledby="latest-h">
    <div class="section__head"><h2 id="latest-h" class="section__title">最新課程</h2></div>
    ${latest.length ? `<div class="course-grid">${latest.map((c) => courseCard(ctx, c)).join('\n')}</div>` : '<p class="empty">課程準備中。</p>'}
  </section>` : ''}
</main>`;
  return layout(ctx, { title: '', path: '', bodyClass: 'page-home', main });
}

export function categoryPage(ctx, { category, courses }) {
  const main = `<main id="main" class="page-narrow">
  <nav class="crumbs" aria-label="麵包屑"><a href="${ctx.url('')}">首頁</a><span aria-hidden="true">/</span><span>分類</span></nav>
  <header class="page-head">
    <span class="page-head__icon">${categoryIcon(category.icon)}</span>
    <h1 class="page-head__title">${e(category.name)}</h1>
    ${category.description ? `<p class="page-head__lead">${e(category.description)}</p>` : ''}
    <p class="page-head__meta">${courses.length} 門課程</p>
  </header>
  ${courses.length ? `<div class="course-grid">${courses.map((c) => courseCard(ctx, c, { showCategory: false })).join('\n')}</div>` : '<p class="empty">這個分類的課程還在準備中。</p>'}
</main>`;
  return layout(ctx, { title: category.name, description: category.description, path: `category/${category.id}/`, bodyClass: 'page-category', main });
}

// ---------------------------------------------------------------------------
export function coursePage(ctx, { course }) {
  const d = course.data;
  const cat = ctx.site.categories.find((c) => c.id === course.category);
  const { units, minutes } = courseStats(course);
  const first = course.orderedUnits[0];
  const inSeries = seriesOf(ctx, course);
  const main = `<main id="main" class="page-course" data-course="${e(course.id)}" data-units="${e(unitIds(course))}">
  <header class="course-hero">
    <div class="course-hero__inner">
      <nav class="crumbs" aria-label="麵包屑"><a href="${ctx.url('')}">首頁</a><span aria-hidden="true">/</span>${cat ? `<a href="${ctx.url(`category/${cat.id}/`)}">${e(cat.name)}</a>` : ''}</nav>
      <div class="course-hero__badges">
        ${d.level ? `<span class="ac-badge ac-badge--accent">${e(d.level)}</span>` : ''}
        ${course.status === 'draft' ? `<span class="ac-badge ac-badge--warn">${course.planned ? '規劃中（還沒有單元，只在預覽出現）' : '草稿（只在預覽出現）'}</span>` : ''}
        ${d.legacy ? '<span class="ac-badge">舊版課程</span>' : ''}
      </div>
      ${inSeries ? `<p class="course-hero__series">${e(inSeries.series.name)}系列 · <strong>第 ${inSeries.no} 門</strong>，共 ${inSeries.total} 門</p>` : ''}
      <h1 class="course-hero__title">${e(d.title)}</h1>
      <p class="course-hero__lead">${e(d.summary || '')}</p>
      <ul class="course-hero__meta">
        <li><strong>${course.chapters.length}</strong> 章 · ${course.planned ? '單元規劃中' : `<strong>${units}</strong> 個單元`}</li>
        ${minutes ? `<li>${ICON.clock}約 ${fmtMinutes(minutes)}</li>` : ''}
        ${d.updated ? `<li>更新於 ${e(d.updated)}</li>` : ''}
      </ul>
      ${d.tags?.length ? `<ul class="tag-list" aria-label="標籤">${d.tags.map((t) => `<li><a href="${ctx.url(`search/?q=${encodeURIComponent(t)}`)}">${e(t)}</a></li>`).join('')}</ul>` : ''}
      <div class="course-hero__cta">
        ${first ? `<a class="ac-btn ac-btn--primary btn-lg" href="${ctx.url(`c/${course.id}/${first.id}/`)}" data-continue>開始學習 ${ICON.arrowR}</a>` : ''}
        ${course.planned ? '' : `<div class="course-progress" data-course-progress="${e(course.id)}">
          <span class="course-progress__bar"><i></i></span>
          <span class="course-progress__text">尚未開始</span>
        </div>
        <button type="button" class="ac-btn clear-progress" data-clear-progress hidden>清除這門課的進度</button>
        <p class="clear-progress__status" role="status"></p>`}
      </div>
    </div>
  </header>
  <div class="course-body">
    ${course.introHtml ? `<section class="course-intro ac-prose">${course.introHtml}</section>` : ''}
    ${course.planned ? plannedSection(course) : ''}
    <ol class="chapters">
      ${course.chapters.map((ch, ci) => `<li class="chapter" id="ch-${e(ch.id)}">
        <div class="chapter__head">
          <span class="chapter__num" aria-hidden="true">${pad2(ci + 1)}</span>
          <div><h2 class="chapter__title"><span class="visually-hidden">第 ${ci + 1} 章 </span>${e(ch.title)}</h2>${ch.summary ? `<p class="chapter__summary">${e(ch.summary)}</p>` : ''}</div>
        </div>
        ${ch.units.length ? '' : '<p class="chapter__empty">單元規劃中</p>'}
        <ol class="unit-list">
          ${ch.units.map((u, ui) => `<li><a class="unit-row" href="${ctx.url(`c/${course.id}/${u.id}/`)}" data-unit="${e(u.id)}">
            <span class="unit-row__num">${ci + 1}.${ui + 1}</span>
            <span class="unit-row__body"><span class="unit-row__title">${e(u.title)}</span>${u.fm.summary ? `<span class="unit-row__summary">${e(u.fm.summary)}</span>` : ''}</span>
            <span class="unit-row__meta">${u.fm.video ? '<span class="unit-row__tag">影片</span>' : ''}${u.fm.duration ? `<span>${e(u.fm.duration)} 分</span>` : ''}<span class="unit-row__state" aria-hidden="true"></span></span>
          </a></li>`).join('\n          ')}
        </ol>
      </li>`).join('\n      ')}
    </ol>
  </div>
</main>`;
  return layout(ctx, { title: d.title, description: d.summary, path: `c/${course.id}/`, bodyClass: 'page-course-body', main, ogType: 'website' });
}

/** 只有課綱的草稿課：「規劃中」說明＋課綱摘要（章節標題與摘要）＋ PLAN.md */
function plannedSection(course) {
  const chs = course.chapters;
  return `<section class="course-plan" aria-labelledby="plan-h">
      <h2 id="plan-h" class="course-plan__title"><span class="ac-badge ac-badge--warn">規劃中</span> 這門課還沒有單元</h2>
      <p class="course-plan__lead">${chs.length ? `目前規劃了 ${chs.length} 章（見下方課綱）；單元完成後會出現在各章底下。` : '章節也還在規劃。'}</p>
      ${course.planHtml ? `<details class="course-plan__doc" open><summary>規劃文件（PLAN.md）</summary><div class="ac-prose">${course.planHtml}</div></details>` : ''}
    </section>`;
}

// ---------------------------------------------------------------------------
function chapterNav(ctx, course, current) {
  return `<nav class="unit-nav" aria-label="課程章節">
    <a class="unit-nav__course" href="${ctx.url(`c/${course.id}/`)}">
      <span class="unit-nav__label">課程</span>
      <span class="unit-nav__title">${e(course.data.title)}</span>
      <span class="unit-nav__progress" data-course-progress="${e(course.id)}"><span class="course-progress__bar"><i></i></span><span class="course-progress__text"></span></span>
    </a>
    <ol class="unit-nav__chapters">
      ${course.chapters.map((ch, ci) => `<li>
        <p class="unit-nav__chapter"><span>${pad2(ci + 1)}</span>${e(ch.title)}</p>
        <ol>
          ${ch.units.map((u) => `<li><a href="${ctx.url(`c/${course.id}/${u.id}/`)}" data-unit="${e(u.id)}"${u.id === current.id ? ' aria-current="page"' : ''}><span class="unit-nav__dot" aria-hidden="true"></span><span>${e(u.title)}</span></a></li>`).join('\n          ')}
        </ol>
      </li>`).join('\n      ')}
    </ol>
  </nav>`;
}

function tocHtml(headings) {
  if (headings.length < 2) return '';
  return `<ol class="toc__list">${headings.map((h) => `<li class="toc__item toc__item--h${h.level}"><a href="#${e(h.id)}">${e(h.text)}</a></li>`).join('')}</ol>`;
}

/** 舊課的「實驗場」區塊：molab 開啟 notebook、看原始碼、環境備註（frontmatter 的 legacy_lab） */
function legacyLabBlock(ctx, lab, srcAttr) {
  const intro = lab.kind === 'browser'
    ? '這個單元的實驗場是一份 marimo notebook（舊版放在頁面右側、直接在瀏覽器裡執行）。現在請在 molab——marimo 官方的免費雲端 notebook——開啟：登入後按 Fork 存成自己的副本，就能拉滑桿、改參數、重跑每一格。'
    : '這個單元的動手實作是一份 marimo notebook，在 molab——marimo 官方的免費雲端 notebook——開啟：登入（GitHub 或 Google）後按 Fork 存成自己的副本，從第一格往下執行；第一次安裝套件約需一分鐘。';
  const local = lab.file ? `<p class="legacy-lab__local">也可以下載原始檔，在自己的電腦執行 <code>uvx marimo edit --sandbox ${e(lab.file)}</code>。</p>` : '';
  return `<aside class="legacy-lab" id="lab" aria-labelledby="lab-title"${srcAttr}>
        <div class="legacy-lab__body">
          <h2 class="legacy-lab__title" id="lab-title">實驗場</h2>
          <p>${e(intro)}</p>
          ${lab.note ? `<p class="legacy-lab__note"><strong>環境需求：</strong>${ctx.inline(lab.note)}</p>` : ''}
          ${local}
        </div>
        <div class="legacy-lab__actions">
          <a class="ac-btn ac-btn--primary" href="${e(lab.url)}" target="_blank" rel="noopener noreferrer">${e(lab.label)} ${ICON.ext}</a>
          ${lab.source ? `<a class="ac-btn" href="${e(lab.source)}" target="_blank" rel="noopener noreferrer">看原始碼 ${ICON.ext}</a>` : ''}
        </div>
      </aside>`;
}

// 讀者在 ac.js 載入之前就自己捲動或操作過：client/resume.js 看到這個記號就不還原位置，免得把畫面搶走（事件與 resume.js 的 INTENT 相同）
const MOVED_FLAG = "<script>['wheel','touchmove','mousedown','keydown'].forEach(function(t){addEventListener(t,function(){window.acMoved=true},{capture:true,once:true,passive:true})})</script>";

export function unitPage(ctx, { course, unit, prev, next }) {
  const fm = unit.fm;
  // 預覽建置：frontmatter 來的元素也帶 data-src（指到 frontmatter 的行）
  const src = (key) => {
    const r = ctx.preview && unit.fmRanges?.[key];
    return r ? ` data-src="${e(unit.file)}:${r[0]}-${r[1]}"` : '';
  };
  const vid = youtubeId(fm.video);
  const lab = legacyLabUrl(fm.legacy_lab);
  // 舊課的樣式與腳本（相對單元網址；腳本 defer，在 ac.js 之後、頁面解析完才執行）
  const assets = legacyAssets(fm.legacy_assets);
  const assetHead = assets.map((a) => (a.endsWith('.css')
    ? `<link rel="stylesheet" href="./${e(a)}">`
    : `<script src="./${e(a)}" defer></script>`)).join('\n');
  const chapterNo = unit.chapterIndex + 1;
  const unitNo = course.chapters[unit.chapterIndex].units.indexOf(unit) + 1;
  const toc = tocHtml(unit.rendered.headings);
  // 最後一個單元：同系列還有下一門課就接過去
  const inSeries = next ? null : seriesOf(ctx, course);
  const headerExtra = `<button type="button" class="icon-btn drawer-btn" data-drawer-open aria-controls="unit-drawer" aria-expanded="false" aria-label="開啟課程章節">${ICON.menu}</button>`;
  const main = `<div class="reading-progress" aria-hidden="true"><i></i></div>
<div class="unit-layout" data-course="${e(course.id)}" data-unit="${e(unit.id)}" data-units="${e(unitIds(course))}">
  <aside class="unit-drawer" id="unit-drawer" aria-label="課程章節">
    <div class="unit-drawer__head"><span>課程章節</span><button type="button" class="icon-btn" data-drawer-close aria-label="關閉">${ICON.close}</button></div>
    ${chapterNav(ctx, course, unit)}
  </aside>
  <div class="drawer-scrim" data-drawer-close hidden></div>
  <main id="main" class="unit-main">
    <article class="unit">
      <header class="unit-head">
        <nav class="crumbs" aria-label="麵包屑"><a href="${ctx.url(`c/${course.id}/`)}">${e(course.data.title)}</a><span aria-hidden="true">/</span><span>第 ${chapterNo} 章 ${e(unit.chapterTitle)}</span></nav>
        ${course.status === 'draft' ? '<p class="draft-flag"><span class="ac-badge ac-badge--warn">草稿</span> 這門課只在預覽建置出現</p>' : ''}
        <p class="unit-head__no">單元 ${chapterNo}.${unitNo}</p>
        <h1 class="unit-head__title"${src('title')}>${e(unit.title)}</h1>
        ${fm.summary ? `<p class="unit-head__lead"${src('summary')}>${e(fm.summary)}</p>` : ''}
        <ul class="unit-head__meta">
          ${fm.duration ? `<li>${ICON.clock}約 ${e(fm.duration)} 分鐘</li>` : ''}
          ${vid ? '<li>含影片</li>' : ''}
          <li class="unit-head__state" data-unit-state hidden></li>
        </ul>
      </header>
      ${fm.objectives?.length || fm.prereqs?.length ? `<section class="objectives" aria-label="學習目標">
        ${fm.objectives?.length ? `<div${src('objectives')}><h2 class="objectives__title">這個單元你會學到</h2><ul>${fm.objectives.map((o) => `<li>${ctx.inline(o)}</li>`).join('')}</ul></div>` : ''}
        ${fm.prereqs?.length ? `<div class="objectives__pre"${src('prereqs')}><h2 class="objectives__title">先備知識</h2><ul>${fm.prereqs.map((o) => `<li>${ctx.inline(o)}</li>`).join('')}</ul></div>` : ''}
      </section>` : ''}
      ${toc ? `<details class="toc toc--inline"><summary>${ICON.toc}本頁目錄</summary>${toc}</details>` : ''}
      ${vid ? `<div class="video-embed" data-yt="${e(vid)}">
        <button type="button" class="video-embed__btn" aria-label="播放影片：${e(unit.title)}（會載入 YouTube）">
          <span class="video-embed__play">${ICON.play}</span>
          <span class="video-embed__text"><strong>播放本單元影片</strong><small>按下後才會連到 YouTube 載入</small></span>
        </button>
        <noscript><a href="https://www.youtube.com/watch?v=${e(vid)}">在 YouTube 觀看本單元影片</a></noscript>
      </div>` : ''}
      ${lab ? legacyLabBlock(ctx, lab, src('legacy_lab')) : ''}
      <div class="ac-prose unit-body${assets.length ? ' ac-legacy' : ''}">
${unit.rendered.html}
      </div>
      <footer class="unit-foot">
        <div class="complete-box">
          <button type="button" class="ac-btn complete-btn" data-complete aria-pressed="false">${ICON.check}<span>標記為已完成</span></button>
          <p class="complete-box__hint">看到這裡會自動標成已完成。進度只存在這台裝置的瀏覽器裡。</p>
        </div>
        ${inSeries?.next ? `<nav class="next-course" aria-label="系列的下一門課"><a class="pager__link" href="${ctx.url(`c/${inSeries.next.id}/`)}"><span class="pager__dir">下一門 · ${e(inSeries.series.name)}系列第 ${inSeries.no + 1} 門，共 ${inSeries.total} 門${ICON.arrowR}</span><span class="pager__title">${e(inSeries.next.data.title)}</span></a></nav>` : ''}
        <nav class="pager" aria-label="上一個與下一個單元">
          ${prev ? `<a class="pager__link pager__link--prev" href="${ctx.url(`c/${course.id}/${prev.id}/`)}" rel="prev"><span class="pager__dir">${ICON.arrowL}上一個單元</span><span class="pager__title">${e(prev.title)}</span></a>` : '<span></span>'}
          ${next ? `<a class="pager__link pager__link--next" href="${ctx.url(`c/${course.id}/${next.id}/`)}" rel="next"><span class="pager__dir">下一個單元${ICON.arrowR}</span><span class="pager__title">${e(next.title)}</span></a>` : `<a class="pager__link pager__link--next" href="${ctx.url(`c/${course.id}/`)}"><span class="pager__dir">課程完成${ICON.arrowR}</span><span class="pager__title">回到課程總覽</span></a>`}
        </nav>
      </footer>
    </article>
  </main>
  ${toc ? `<aside class="toc toc--side" aria-label="本頁目錄"><p class="toc__title">本頁目錄</p>${toc}</aside>` : '<div class="toc--side toc--empty"></div>'}
</div>
<div class="unit-fab" data-unit-fab hidden>
  ${toc ? `<div class="unit-fab__panel toc" id="fab-toc" hidden><p class="toc__title">本頁目錄</p>${toc}</div>
  <button type="button" class="unit-fab__btn unit-fab__btn--toc" data-fab-toc aria-expanded="false" aria-controls="fab-toc">${ICON.toc}<span>目錄</span></button>` : ''}
  <button type="button" class="unit-fab__btn" data-fab-top aria-label="回到頂端"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
</div>`;
  return layout(ctx, {
    title: `${unit.title}｜${course.data.title}`, description: fm.summary || course.data.summary,
    path: `c/${course.id}/${unit.id}/`, bodyClass: 'page-unit', main, header: headerExtra, ogType: 'article',
    head: `${MOVED_FLAG}\n${assetHead ? `${assetHead}\n` : ''}`,
  });
}

export function searchPage(ctx) {
  const main = `<main id="main" class="page-narrow page-search">
  <header class="page-head page-head--compact"><h1 class="page-head__title">搜尋</h1></header>
  <form class="search-box" action="" method="get" role="search" data-search-form>
    <label class="visually-hidden" for="search-q">搜尋課程、單元與內文</label>
    ${ICON.search}
    <input id="search-q" name="q" type="search" placeholder="輸入關鍵字，例如：容器、DNS、git reset" autocomplete="off" enterkeyhint="search" autofocus>
  </form>
  <p class="search-status" data-search-status aria-live="polite">${'輸入關鍵字開始搜尋。中文可以只打部分詞，例如「網路」。'}</p>
  <ol class="search-results" data-search-results></ol>
  <noscript><p class="empty">搜尋需要 JavaScript。也可以從<a href="${ctx.url('')}">首頁</a>依分類瀏覽。</p></noscript>
</main>`;
  return layout(ctx, { title: '搜尋', path: 'search/', bodyClass: 'page-search-body', main, noindex: true });
}

export function notFoundPage(ctx) {
  const main = `<main id="main" class="page-narrow page-404">
  <p class="page-404__code">404</p>
  <h1 class="page-head__title">找不到這個頁面</h1>
  <p class="page-head__lead">網址可能打錯了，或這個單元已經搬家。試試搜尋，或回到首頁從分類找起。</p>
  <form class="search-box" action="${ctx.url('search/')}" method="get" role="search">
    <label class="visually-hidden" for="nf-q">搜尋</label>${ICON.search}
    <input id="nf-q" name="q" type="search" placeholder="搜尋課程與單元">
  </form>
  <p><a class="ac-btn" href="${ctx.url('')}">${ICON.arrowL}回到首頁</a></p>
</main>`;
  return layout(ctx, { title: '找不到頁面', path: '404.html', bodyClass: 'page-404-body', main, noindex: true });
}
