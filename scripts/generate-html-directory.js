const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const APP_JS = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadDatabase() {
  const match = APP_JS.match(/const MANGA_DATABASE = (\[[\s\S]*?\n\]);/);
  if (!match) throw new Error('Could not find MANGA_DATABASE in app.js');
  const raw = vm.runInNewContext(match[1]);
  const seen = new Set();
  return raw.map((m) => {
    let s = m.slug || slugify(m.title) || String(m.id || '').toLowerCase();
    if (seen.has(s)) {
      const suffix = String(m.id || '').replace(/^mv-(?:al-)?/, '');
      s = suffix ? `${s}-${suffix}` : `${s}-${seen.size + 1}`;
    }
    seen.add(s);
    return { ...m, slug: s };
  });
}

function renderList(items) {
  return items
    .slice()
    .sort((a, b) => String(a.title).localeCompare(String(b.title)))
    .map((m) => {
      const ch = m.totalChapters ? ` • ${m.totalChapters} ch` : '';
      return `          <li><a href="/manga/${encodeURIComponent(m.slug)}">${escapeHtml(m.title)}</a> <span style="opacity:.7;font-size:.85em;">(${escapeHtml(m.demographic || 'Unknown')}${ch})</span></li>`;
    })
    .join('\n');
}

function main() {
  const db = loadDatabase();
  const total = db.length;
  const mangaList = db.filter((m) => (m.type || 'Manga') === 'Manga');
  const manhwaList = db.filter((m) => m.type === 'Manhwa');
  const manhuaList = db.filter((m) => m.type === 'Manhua');

  const html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Manga &amp; Webtoon Directory A–Z (${total} Series) | Managaa</title>
  <meta name="description" content="Complete A-Z HTML directory of all ${total} curated manga, manhwa, manhua, and webtoon series available to explore and read free on Managaa.">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="https://www.managaa.website/directory">
  <link rel="alternate" hreflang="en" href="https://www.managaa.website/directory">
  <link rel="alternate" hreflang="x-default" href="https://www.managaa.website/directory">
  <link rel="sitemap" type="application/xml" title="Sitemap" href="https://www.managaa.website/sitemap.xml">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <header class="header-glass">
    <div class="container header-container">
      <a href="/" class="brand-wrapper" aria-label="Managaa Home">
        <svg class="brand-icon-svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#c2410c"/><path d="M26 74 V28 L50 54 L74 28 V74" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <div class="brand-title-group"><span class="brand-name">Managaa</span><div class="brand-sub">Manga Reader</div></div>
      </a>
      <nav class="desktop-nav" aria-label="Main Navigation">
        <a href="/" class="nav-item-btn">Home</a>
        <a href="/directory" class="nav-item-btn active">Directory A–Z</a>
        <a href="/about" class="nav-item-btn">About</a>
        <a href="/contact" class="nav-item-btn">Contact</a>
      </nav>
    </div>
  </header>
  <main class="container" style="padding: 32px 16px; max-width: 1080px;">
    <nav class="global-breadcrumb" aria-label="Breadcrumb" style="margin-bottom: 16px;">
      <a href="/">Managaa</a> / <span>All ${total} Series Directory</span>
    </nav>
    <article class="series-seo-guide">
      <h1>Complete A–Z Manga, Manhwa &amp; Webtoon Directory (${total} Titles)</h1>
      <p>Direct crawlable index of all <strong>${total}</strong> curated series on Managaa. Jump by format: <a href="#sec-manga" style="margin-right:12px;">Manga (${mangaList.length})</a> • <a href="#sec-manhwa" style="margin-right:12px;">Manhwa (${manhwaList.length})</a> • <a href="#sec-manhua" style="margin-right:12px;">Manhua (${manhuaList.length})</a></p>
      <section id="sec-manga" style="margin-top:24px;">
        <h2>Manga Series (${mangaList.length})</h2>
        <ul style="columns: 2 280px; column-gap: 24px; line-height: 1.7; padding-left: 20px;">
${renderList(mangaList)}
        </ul>
      </section>
      <section id="sec-manhwa" style="margin-top:32px;">
        <h2>Manhwa &amp; Webtoon Series (${manhwaList.length})</h2>
        <ul style="columns: 2 280px; column-gap: 24px; line-height: 1.7; padding-left: 20px;">
${renderList(manhwaList)}
        </ul>
      </section>
      <section id="sec-manhua" style="margin-top:32px;">
        <h2>Manhua Series (${manhuaList.length})</h2>
        <ul style="columns: 2 280px; column-gap: 24px; line-height: 1.7; padding-left: 20px;">
${renderList(manhuaList)}
        </ul>
      </section>
    </article>
  </main>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'directory.html'), html, 'utf8');
  console.log(`[Generator] Generated directory.html with ${total} series.`);
}

if (require.main === module) {
  main();
}
