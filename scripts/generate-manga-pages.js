const fs = require('fs');
const path = require('path');
const { ROOT_DIR, loadCatalog, slugify } = require('./catalog-io');

const ROOT = ROOT_DIR;
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const MANGA_DIR = path.join(ROOT, 'manga');
const SITE_ORIGIN = 'https://www.managaa.website';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildMetaDescription(manga, totalCh, genres) {
  const typeLabel = manga.type || 'Manga';
  const syn = String(manga.synopsis || '')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/["<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const chLabel = totalCh === 1 ? '1 chapter' : `${totalCh} chapters`;
  const genreStr = genres.slice(0, 3).join(', ');
  const base = `Read ${manga.title} (${typeLabel}) guide, ${chLabel} & official links on Managaa.`;
  const extra = syn || (genreStr ? `Genres: ${genreStr}. Track chapters and reading progress offline.` : `Explore synopsis, chapter list, and release info by ${manga.author || 'Managaa'}.`);
  let full = `${base} ${extra}`.replace(/\s+/g, ' ').trim();
  if (full.length < 100 && genreStr && syn) {
    full = `${full} Genres: ${genreStr}.`;
  }
  while (escapeHtml(full).length > 158) {
    const sliced = full.slice(0, Math.max(80, full.length - 8));
    const lastSpace = sliced.lastIndexOf(' ');
    const cleanCut = lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced;
    full = `${cleanCut.replace(/[.,;:\-–\s]+$/, '')}...`;
  }
  return full;
}

function resolveOfficialPublisher(manga) {
  const anilistUrl = manga.anilistId ? `https://anilist.co/manga/${encodeURIComponent(manga.anilistId)}` : null;
  if (manga.openAccess) {
    return {
      publisherName: `${manga.openAccess.sourceName || 'Open Archive'} (${manga.openAccess.license || 'Open License'})`,
      publisherUrl: manga.openAccess.sourceUrl || `${SITE_ORIGIN}/directory`,
      anilistUrl,
    };
  }
  const title = manga.title || '';
  if (/attack on titan|shingeki|vinland|fairy tail|tokyo revengers|alita|gunnm|ghost in the shell|inuyashiki|parasyte|kiseijuu|gto|a silent voice|grand blue|witch hat atelier|blue lock|blue period|the fable/i.test(title)) {
    return { publisherName: 'Kodansha / K-Manga', publisherUrl: `https://kodansha.us/series/${slugify(title)}/`, anilistUrl };
  }
  if (/berserk|gantz|hellsing|lone wolf and cub|blade of the immortal|cowboy bebop/i.test(title)) {
    return { publisherName: 'Dark Horse Comics', publisherUrl: `https://www.darkhorse.com/Search/${encodeURIComponent(title)}`, anilistUrl };
  }
  if (/one-punch man|my hero academia|demon slayer|jujutsu kaisen|chainsaw man|bleach|naruto|frieren|claymore|dr\. stone|nausicaa|assassination classroom|promised neverland|sakamoto days|dandadan|spy x family|black clover|ranma|blue exorcist|kaiju no\. 8|mashle|goodnight punpun|pluto/i.test(title)) {
    return { publisherName: 'VIZ Media / Shonen Jump', publisherUrl: `https://www.viz.com/search?search=${encodeURIComponent(title)}`, anilistUrl };
  }
  if (/soul eater|dungeon meshi|delicious in dungeon|to your eternity|monogatari|rascal does not dream|umineko/i.test(title)) {
    return { publisherName: 'Yen Press Official', publisherUrl: `https://yenpress.com/search?q=${encodeURIComponent(title)}`, anilistUrl };
  }
  if (/manhwa|webtoon/i.test(manga.type || '')) {
    return { publisherName: 'WEBTOON Official', publisherUrl: `https://www.webtoons.com/en/search?keyword=${encodeURIComponent(title)}`, anilistUrl };
  }
  return {
    publisherName: 'MangaPlus / Shueisha',
    publisherUrl: `https://mangaplus.shueisha.co.jp/search/result?keyword=${encodeURIComponent(title)}`,
    anilistUrl,
  };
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

function buildPageHtml(manga, allManga) {
  const slug = manga.slug;
  const pageUrl = `${SITE_ORIGIN}/manga/${encodeURIComponent(slug)}`;
  const cover = manga.coverUrl || `${SITE_ORIGIN}/og-managaa.png`;
  const totalCh = Number(manga.totalChapters) || 1;
  const genres = Array.isArray(manga.genres) ? manga.genres : [];
  const rawSynopsis = manga.synopsis || `Read ${manga.title} online free on Managaa.`;
  const metaDesc = buildMetaDescription(manga, totalCh, genres);
  const pageTitle = `${manga.title} — Guide & Chapters | Managaa`;
  const { publisherName, publisherUrl, anilistUrl } = resolveOfficialPublisher(manga);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Book',
        '@id': `${pageUrl}#book`,
        name: manga.title,
        alternateName: manga.altTitle || manga.title,
        image: cover,
        description: metaDesc,
        author: { '@type': 'Person', name: manga.author || 'Unknown' },
        genre: genres[0] || manga.type || 'Manga',
        numberOfPages: totalCh,
        inLanguage: 'en',
        url: pageUrl,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumbs`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Managaa', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Directory', item: `${SITE_ORIGIN}/directory` },
          { '@type': 'ListItem', position: 3, name: manga.title, item: pageUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: [
          {
            '@type': 'Question',
            name: `How many chapters does ${manga.title} have?`,
            acceptedAnswer: { '@type': 'Answer', text: `${manga.title} currently lists ${totalCh} chapters on Managaa.` },
          },
          {
            '@type': 'Question',
            name: `Who is the author of ${manga.title}?`,
            acceptedAnswer: { '@type': 'Answer', text: `${manga.title} is written by ${manga.author || 'Unknown'}.` },
          },
          {
            '@type': 'Question',
            name: `What genre is ${manga.title}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${manga.title} is a ${manga.demographic || 'Series'} ${manga.type || 'Manga'} featuring ${genres.join(', ') || 'Adventure'}.`,
            },
          },
        ],
      },
    ],
  };

  const related = allManga
    .filter((m) => m.slug !== slug && Array.isArray(m.genres) && genres.length > 0 && m.genres.includes(genres[0]))
    .slice(0, 4);

  const ssrSection = `<section id="seriesSection" class="section-block" style="display:block;" aria-label="${escapeHtml(manga.title)} Details">
      <div class="series-hero-card">
        <div class="series-poster-wrap">
          <img src="${escapeHtml(cover)}" alt="${escapeHtml(manga.title)} ${escapeHtml(manga.type || 'Manga')} cover art" class="series-poster-img" width="240" height="340" decoding="async"/>
          <div class="series-poster-badge">★ ${escapeHtml(String(manga.rating || 4.5))} / 5 · ${escapeHtml(manga.demographic || 'Series')}</div>
        </div>
        <div class="series-info-pane">
          <h1 class="series-hero-title">${escapeHtml(manga.title)} — ${escapeHtml(manga.type || 'Manga')} Guide &amp; Official Releases</h1>
          <p class="series-alt-title-line"><strong>Alt Title:</strong> ${escapeHtml(manga.altTitle || manga.title)} · <strong>Author:</strong> ${escapeHtml(manga.author || 'Unknown')} · <strong>Artist:</strong> ${escapeHtml(manga.artist || manga.author || 'Unknown')} · <strong>Chapters:</strong> ${totalCh}</p>
          <p class="series-synopsis-text">${escapeHtml(rawSynopsis)}</p>
          <div class="series-genres-row">${genres.map((g) => `<span class="genre-link-chip">${escapeHtml(g)}</span>`).join('')}</div>
          <div class="series-editorial-box" style="margin-top:14px;">
            <h2>Where to Read &amp; Series Information</h2>
            <p>${escapeHtml(manga.title)} is a ${escapeHtml(manga.demographic || '')} ${escapeHtml((manga.type || 'manga').toLowerCase())} written by ${escapeHtml(manga.author || 'Unknown')}. ${Number(manga.readableChapters) > 0 ? `Managaa currently serves ${Number(manga.readableChapters)} readable chapters on-site (${totalCh} total indexed).` : `Managaa indexes ${totalCh} chapters and links to authorized editions.`}</p>
            <p><strong>Official Platform:</strong> <a href="${escapeHtml(publisherUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(publisherName)} ↗</a>${anilistUrl ? ` · <strong>Reference Database:</strong> <a href="${escapeHtml(anilistUrl)}" target="_blank" rel="noopener noreferrer">AniList ↗</a>` : ''}</p>
          </div>
          ${related.length ? `<div class="series-related-links" style="margin-top:12px;"><strong>Related ${escapeHtml(genres[0] || '')} Series:</strong> ${related.map((r) => `<a href="/manga/${encodeURIComponent(r.slug)}">${escapeHtml(r.title)}</a>`).join(' · ')}</div>` : ''}
          <div class="series-faq-ssr" style="margin-top:14px;">
            <h2>Frequently Asked Questions</h2>
            <dl>
              <dt><strong>How many chapters does ${escapeHtml(manga.title)} have?</strong></dt>
              <dd>${escapeHtml(manga.title)} currently lists ${totalCh} chapters on Managaa.</dd>
              <dt><strong>Who is the author of ${escapeHtml(manga.title)}?</strong></dt>
              <dd>${escapeHtml(manga.title)} is written by ${escapeHtml(manga.author || 'Unknown')}.</dd>
              <dt><strong>What genre is ${escapeHtml(manga.title)}?</strong></dt>
              <dd>${escapeHtml(manga.title)} is a ${escapeHtml(manga.demographic || '')} ${escapeHtml(manga.type || 'Manga')} featuring ${escapeHtml(genres.join(', '))}.</dd>
            </dl>
          </div>
        </div>
      </div>
    </section>`;

  let html = INDEX_HTML;
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${escapeHtml(metaDesc)}">`);
  html = html.replace(/<link id="canonicalUrl" rel="canonical" href="[^"]*">/, () => `<link id="canonicalUrl" rel="canonical" href="${pageUrl}">`);
  html = html.replace(/<link id="hreflangEn" rel="alternate" hreflang="en" href="[^"]*">/, () => `<link id="hreflangEn" rel="alternate" hreflang="en" href="${pageUrl}">`);
  html = html.replace(/<link id="hreflangDefault" rel="alternate" hreflang="x-default" href="[^"]*">/, () => `<link id="hreflangDefault" rel="alternate" hreflang="x-default" href="${pageUrl}">`);
  html = html.replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${escapeHtml(pageTitle)}">`);
  html = html.replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${escapeHtml(metaDesc)}">`);
  html = html.replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${pageUrl}">`);
  html = html.replace(/<meta property="og:image" content="[^"]*">/, () => `<meta property="og:image" content="${escapeHtml(cover)}">`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/, () => `<meta name="twitter:title" content="${escapeHtml(pageTitle)}">`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/, () => `<meta name="twitter:description" content="${escapeHtml(metaDesc)}">`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*">/, () => `<meta name="twitter:image" content="${escapeHtml(cover)}">`);
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script id="dynamic-series-jsonld" type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n  </script>`);
  const landStart = html.indexOf('<section id="landingGatewaySection"');
  const dirStart = html.indexOf('<section id="directorySection"');
  if (landStart !== -1 && dirStart !== -1 && dirStart > landStart) {
    html = html.slice(0, landStart) + html.slice(dirStart);
  }
  html = html.replace(/<section id="directorySection" class="section-block" aria-label="Manga Directory">/, '<section id="directorySection" class="section-block" aria-label="Manga Directory" style="display:none;">');
  html = html.replace(/<h1 id="catalogMainH1"/, '<h2 id="catalogMainH1"').replace(/<\/h1>(\s*<p class="section-subtitle">)/, '</h2>$1');
  html = html.replace(/<section id="seriesSection"[\s\S]*?<\/section>/, () => ssrSection);

  return html;
}

function writeStaticSitemaps(db) {
  const today = new Date().toISOString().slice(0, 10);
  const coreUrls = [
    { loc: `${SITE_ORIGIN}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE_ORIGIN}/home`, changefreq: 'daily', priority: '0.95' },
    { loc: `${SITE_ORIGIN}/directory`, changefreq: 'daily', priority: '0.9' },
    { loc: `${SITE_ORIGIN}/about`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${SITE_ORIGIN}/contact`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${SITE_ORIGIN}/privacy`, changefreq: 'yearly', priority: '0.3' },
    { loc: `${SITE_ORIGIN}/terms`, changefreq: 'yearly', priority: '0.3' },
    { loc: `${SITE_ORIGIN}/dmca`, changefreq: 'yearly', priority: '0.3' },
  ];

  const entries = [
    ...coreUrls.map((u) => `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`),
    ...db.map((m) => `  <url>\n    <loc>${escapeXml(`${SITE_ORIGIN}/manga/${encodeURIComponent(m.slug)}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${m.openAccess ? '0.9' : '0.8'}</priority>\n  </url>`),
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

  const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap>\n    <loc>${SITE_ORIGIN}/sitemap.xml</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>\n</sitemapindex>\n`;
  fs.writeFileSync(path.join(ROOT, 'sitemap-index.xml'), indexXml, 'utf8');
  console.log(`[Generator] Wrote static sitemap.xml (${coreUrls.length + db.length} URLs) and sitemap-index.xml.`);
}

function main() {
  fs.mkdirSync(MANGA_DIR, { recursive: true });
  const db = loadDatabase();
  const validFiles = new Set(db.map((m) => `${m.slug}.html`));

  // Prune any orphan/stale files in manga/ before regenerating
  let pruned = 0;
  for (const file of fs.readdirSync(MANGA_DIR)) {
    if (file.endsWith('.html') && !validFiles.has(file)) {
      fs.unlinkSync(path.join(MANGA_DIR, file));
      pruned++;
    }
  }

  let count = 0;
  for (const manga of db) {
    const outPath = path.join(MANGA_DIR, `${manga.slug}.html`);
    fs.writeFileSync(outPath, buildPageHtml(manga, db), 'utf8');
    count++;
  }
  console.log(`[Generator] Generated ${count} static series pages in manga/ (pruned ${pruned} stale pages).`);
  writeStaticSitemaps(db);
}

if (require.main === module) {
  main();
}
