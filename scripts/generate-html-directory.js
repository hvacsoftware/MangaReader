const fs = require('fs');
const path = require('path');
const { ROOT_DIR, loadCatalog, slugify } = require('./catalog-io');

const ROOT = ROOT_DIR;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadDatabase() {
  const { db: raw } = loadCatalog();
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
      const readable = Number(m.readableChapters) || 0;
      const ch = readable > 0
        ? ` • ${readable} readable / ${m.totalChapters || readable} ch`
        : (m.totalChapters ? ` • ${m.totalChapters} ch` : '');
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
  <script>
    (function(){try{localStorage.setItem('mv_theme','light');document.documentElement.setAttribute('data-theme','light');}catch(e){}})();
  </script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Manga &amp; Webtoon Directory A–Z (${total} Series) | Managaa</title>
  <meta name="description" content="Complete A-Z HTML directory of all ${total} curated manga, manhwa, manhua, and webtoon series available to explore and read free on Managaa.">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="https://www.managaa.website/directory">
  <link rel="alternate" hreflang="en" href="https://www.managaa.website/directory">
  <link rel="alternate" hreflang="x-default" href="https://www.managaa.website/directory">
  <link rel="sitemap" type="application/xml" title="Sitemap" href="https://www.managaa.website/sitemap.xml">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Managaa">
  <meta property="og:title" content="Manga &amp; Webtoon Directory A–Z (${total} Series) | Managaa">
  <meta property="og:description" content="Complete A-Z HTML directory of all ${total} curated manga, manhwa, manhua, and webtoon series available to explore and read free on Managaa.">
  <meta property="og:url" content="https://www.managaa.website/directory">
  <meta property="og:image" content="https://www.managaa.website/og-managaa.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Manga &amp; Webtoon Directory A–Z (${total} Series) | Managaa">
  <meta name="twitter:description" content="Complete A-Z HTML directory of all ${total} curated manga, manhwa, manhua, and webtoon series available to explore and read free on Managaa.">
  <meta name="twitter:image" content="https://www.managaa.website/og-managaa.png">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "Complete A-Z Manga, Manhwa & Webtoon Directory (${total} Series)",
    "url": "https://www.managaa.website/directory",
    "inLanguage": "en",
    "isPartOf": { "@id": "https://www.managaa.website/#website" },
    "numberOfItems": ${total}
  }
  </script>
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="stylesheet" href="/styles.css?v=8">
</head>
<body>
  <header class="header-glass">
    <div class="container header-container">
      <a href="/" class="brand-wrapper" aria-label="Managaa Home">
        <svg class="brand-icon-svg" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="20" fill="#c2410c"/><path d="M26 74 V28 L50 54 L74 28 V74" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span class="brand-name">Managaa</span>
      </a>
      <nav class="desktop-nav" aria-label="Main Navigation">
        <a href="/" class="nav-item-btn">Home</a>
        <a href="/home" class="nav-item-btn">Browse Hub</a>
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
  <footer class="site-footer">
    <div class="container footer-content">
      <div><b>Managaa</b> • Online Manga &amp; Webtoon Reader</div>
      <div class="footer-legal-links">
        <a href="/">Home</a> <span>•</span>
        <a href="/about">About</a> <span>•</span>
        <a href="/contact">Contact</a> <span>•</span>
        <a href="/privacy">Privacy Policy</a> <span>•</span>
        <a href="/terms">Terms of Service</a> <span>•</span>
        <a href="/dmca">DMCA</a> <span>•</span>
        <a href="/sitemap.xml">Sitemap</a>
      </div>
    </div>
  </footer>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'directory.html'), html, 'utf8');
  console.log(`[Generator] Generated directory.html with ${total} series.`);
}

if (require.main === module) {
  main();
}
