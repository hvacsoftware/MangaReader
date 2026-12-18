const fs = require('fs');
const path = require('path');
const { ROOT_DIR, loadCatalog, slugify } = require('./catalog-io');

const ROOT = ROOT_DIR;
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const MANGA_DIR = path.join(ROOT, 'manga');
const CHAPTERS_DIR = path.join(ROOT, 'data', 'chapters');
const SITE_ORIGIN = 'https://www.managaa.website';

function parseCliArgs(argv) {
  let part = null;
  let totalParts = 20;
  let writeSitemaps = false;
  let onlySlugs = null;
  for (const arg of argv) {
    if (arg.startsWith('--part=')) {
      part = Math.max(1, parseInt(arg.split('=')[1], 10) || 1);
    } else if (arg.startsWith('--total-parts=')) {
      totalParts = Math.max(1, parseInt(arg.split('=')[1], 10) || 20);
    } else if (arg === '--write-sitemap') {
      writeSitemaps = true;
    } else if (arg.startsWith('--only=')) {
      onlySlugs = new Set(arg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean));
    }
  }
  return { part, totalParts, writeSitemaps, onlySlugs };
}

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

function cleanText(str) {
  return String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/["<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSeriesSeoTitle(manga) {
  const title = cleanText(manga.title) || 'Series';
  const candidates = [
    `${title} — Chapters & Guide | Managaa`,
    `${title} Manga Guide | Managaa`,
    `${title} | Managaa`,
  ];
  for (const candidate of candidates) {
    if (candidate.length <= 60) return candidate;
  }
  const suffix = '… | Managaa';
  const maxTitleLen = 60 - suffix.length;
  let cut = title.slice(0, maxTitleLen).trim();
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > 18) cut = cut.slice(0, lastSpace).trim();
  return `${cut.replace(/[.,;:\-–\s]+$/, '')}${suffix}`;
}

function buildMetaDescription(manga, totalCh, genres) {
  const typeLabel = cleanText(manga.type) || 'Manga';
  const syn = cleanText(manga.synopsis);
  const chLabel = totalCh === 1 ? '1 chapter' : `${totalCh} chapters`;
  const genreStr = genres.slice(0, 3).map(cleanText).filter(Boolean).join(', ');
  const authorStr = cleanText(manga.author) || 'Managaa';
  const base = `Read ${cleanText(manga.title)} (${typeLabel}) chapters, guide (${chLabel}) & official links on Managaa.`;
  const fallbackExtra = genreStr
    ? `Genres: ${genreStr}. Track chapters and save open-access reads offline by ${authorStr}.`
    : `Explore synopsis, chapter list, and official publisher releases by ${authorStr}.`;
  let full = `${base} ${syn || fallbackExtra}`.replace(/\s+/g, ' ').trim();
  if (full.length < 130) {
    full = `${full} ${fallbackExtra}`.replace(/\s+/g, ' ').trim();
  }
  if (full.length < 130) {
    full = `${full} Free ${typeLabel.toLowerCase()} reading hub & chapter tracker.`.trim();
  }

  while (escapeHtml(full).length > 155) {
    const sliced = full.slice(0, Math.max(90, full.length - 6));
    const lastSpace = sliced.lastIndexOf(' ');
    const cleanCut = lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced;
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
  if (manga.officialUrl) {
    return {
      publisherName: manga.officialPlatform || 'Official Publisher',
      publisherUrl: manga.officialUrl,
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

function loadCachedChapters(slug) {
  try {
    const filePath = path.join(CHAPTERS_DIR, `${slug}.json`);
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (data && Array.isArray(data.chapters)) {
        return data;
      }
    }
  } catch {}
  return null;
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

function buildSsrChaptersSection(manga, cachedData, publisherName, publisherUrl) {
  const chapters = cachedData && Array.isArray(cachedData.chapters) ? cachedData.chapters : [];
  const totalCh = Number(manga.totalChapters) || chapters.length || 1;
  const readableCount = chapters.filter((c) => c.source === 'open-access' || (!c.external_url && Number(c.page_count) > 0)).length;

  if (chapters.length === 0) {
    return `<div id="seriesChapterDirectorySsr" class="series-chapters-ssr-box" role="region" aria-label="${escapeHtml(manga.title)} Chapter Directory">
        <div class="series-chapters-ssr-head">
          <h2>${escapeHtml(manga.title)} Chapters &amp; Official Releases</h2>
          <span class="series-chapters-ssr-meta">${totalCh} Indexed Chapters · Official Rights Edition</span>
        </div>
        <p>${escapeHtml(manga.title)} indexes <strong>${totalCh} total chapters</strong> under ${escapeHtml(publisherName)}. To respect creator licensing, full chapter pages are read directly on the authorized platform while Managaa tracks your release status and chapter progress.</p>
        <p><a class="series-chapter-ssr-link" href="${escapeHtml(publisherUrl)}" target="_blank" rel="noopener noreferrer nofollow">Read Official ${escapeHtml(manga.title)} Chapters on ${escapeHtml(publisherName)} ↗</a></p>
      </div>`;
  }

  // Show first 24 + latest 12 chapters (avoid huge DOM bloat on 400+ chapter runs while indexing start & latest drops)
  let displayChapters = chapters;
  let truncatedNotice = '';
  if (chapters.length > 36) {
    const headSlice = chapters.slice(0, 24);
    const tailSlice = chapters.slice(-12);
    displayChapters = [...headSlice, ...tailSlice];
    truncatedNotice = `<p class="series-chapters-ssr-meta" style="margin-top:10px;">Showing opening Chapters ${escapeHtml(String(headSlice[0].chapter_number))}–${escapeHtml(String(headSlice[headSlice.length - 1].chapter_number))} and latest Chapters ${escapeHtml(String(tailSlice[0].chapter_number))}–${escapeHtml(String(tailSlice[tailSlice.length - 1].chapter_number))} (${chapters.length} real chapters synced in cache; use interactive search above for all ${chapters.length} entries).</p>`;
  }

  const rowsHtml = displayChapters.map((c) => {
    const chNum = String(c.chapter_number || '1');
    const chTitle = c.chapter_title || `Chapter ${chNum}`;
    const vol = c.volume_number ? `Vol. ${escapeHtml(String(c.volume_number))}` : '—';
    const pages = Number(c.page_count) > 0 ? `${Number(c.page_count)} pp.` : 'External';
    const pubDate = c.publish_at ? String(c.publish_at).slice(0, 10) : 'Synced';
    const isReadable = c.source === 'open-access' || (!c.external_url && Number(c.page_count) > 0);
    const actionLink = isReadable
      ? `<a class="series-chapter-ssr-link" href="/manga/${encodeURIComponent(manga.slug)}/chapter-${encodeURIComponent(chNum)}">Read Ch. ${escapeHtml(chNum)} →</a>`
      : `<a class="series-chapter-ssr-link" href="${escapeHtml(c.external_url || publisherUrl)}" target="_blank" rel="noopener noreferrer nofollow">Official Release ↗</a>`;

    return `<tr>
              <td><strong>Ch. ${escapeHtml(chNum)}</strong> (${vol})</td>
              <td>${escapeHtml(chTitle)}</td>
              <td>${escapeHtml(pages)} · ${escapeHtml(pubDate)}</td>
              <td>${actionLink}</td>
            </tr>`;
  }).join('\n            ');

  return `<div id="seriesChapterDirectorySsr" class="series-chapters-ssr-box" role="region" aria-label="${escapeHtml(manga.title)} Synced Chapters">
        <div class="series-chapters-ssr-head">
          <h2>${escapeHtml(manga.title)} Original Chapter List (${chapters.length} Synced)</h2>
          <span class="series-chapters-ssr-meta">${readableCount > 0 ? `${readableCount} Readable On-Site` : 'Official Release Index'} · Latest Ch. ${escapeHtml(String(chapters[chapters.length - 1].chapter_number))}</span>
        </div>
        <table class="series-chapters-ssr-table">
          <thead>
            <tr>
              <th>Chapter</th>
              <th>Title</th>
              <th>Pages &amp; Date</th>
              <th>Read</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        ${truncatedNotice}
      </div>`;
}

function buildPageHtml(manga, allManga) {
  const slug = manga.slug;
  const pageUrl = `${SITE_ORIGIN}/manga/${encodeURIComponent(slug)}`;
  const isFallbackCover = !manga.coverUrl;
  const cover = manga.coverUrl || `${SITE_ORIGIN}/og-managaa.png`;
  const cachedData = loadCachedChapters(slug);
  const syncedChapters = cachedData && Array.isArray(cachedData.chapters) ? cachedData.chapters : [];
  const totalCh = Number(manga.totalChapters) || syncedChapters.length || 1;
  const readableCh = cachedData ? Number(cachedData.readableChapters || 0) : (Number(manga.readableChapters) || 0);
  const genres = Array.isArray(manga.genres) && manga.genres.length ? manga.genres : ['Manga'];
  const typeLabel = manga.type || 'Manga';
  const demographic = manga.demographic || 'General';
  const author = manga.author || 'Unknown';
  const artist = manga.artist || author;
  const isOngoing = Boolean(manga.releaseDay && manga.releaseDay !== 'Archive');
  const statusLabel = isOngoing ? `Ongoing (${manga.releaseDay} releases)` : 'Completed Archive';
  const readingFlow = /manhwa|webtoon/i.test(typeLabel) ? 'Vertical Webtoon Scroll (Top-to-Bottom)' : 'Right-to-Left (RTL) Japanese Manga & Vertical Scroll';
  const rawSynopsis = cleanText(manga.synopsis) || `${manga.title} is a ${demographic} ${typeLabel.toLowerCase()} indexed on Managaa with complete chapter metadata and official release tracking.`;
  const metaDesc = buildMetaDescription(manga, totalCh, genres);
  const pageTitle = buildSeriesSeoTitle(manga);
  const { publisherName, publisherUrl, anilistUrl } = resolveOfficialPublisher(manga);
  const todayIso = new Date().toISOString().slice(0, 10);
  const firstReadable = manga.firstReadableCh || (syncedChapters.find((c) => !c.external_url && (c.source === 'open-access' || Number(c.page_count) > 0))?.chapter_number) || '1';

  const statusPhrase = isOngoing ? `an ongoing (${manga.releaseDay} releases)` : 'a completed';
  const aeoSummary = readableCh > 0
    ? `${manga.title} is ${statusPhrase} ${demographic} ${typeLabel.toLowerCase()} written by ${author}${artist !== author ? ` and illustrated by ${artist}` : ''}, with ${totalCh} total chapters (${readableCh} real chapters readable directly on Managaa starting from Chapter ${firstReadable}, plus official support via ${publisherName}).`
    : `${manga.title} is ${statusPhrase} ${demographic} ${typeLabel.toLowerCase()} created by ${author}${artist !== author ? ` and ${artist}` : ''}, indexing ${totalCh} chapters on Managaa with direct verified links to official releases on ${publisherName}.`;

  const faqItems = [
    {
      q: `How many chapters does ${manga.title} have?`,
      a: syncedChapters.length > 0
        ? `${manga.title} lists ${totalCh} indexed chapters on Managaa, with ${syncedChapters.length} real chapters synced (${readableCh} readable directly on-site) up to Chapter ${syncedChapters[syncedChapters.length - 1].chapter_number}.`
        : `${manga.title} lists ${totalCh} indexed chapters on Managaa alongside verified links to ${publisherName}.`,
    },
    {
      q: `Who is the author and illustrator of ${manga.title}?`,
      a: artist !== author
        ? `${manga.title} is written by ${author} and illustrated by ${artist}.`
        : `${manga.title} is written and illustrated by ${author}.`,
    },
    {
      q: `What genres and demographic fit ${manga.title}?`,
      a: `${manga.title} is a ${demographic} ${typeLabel} featuring ${genres.join(', ')}, best read in ${readingFlow}.`,
    },
    {
      q: `Where can I read ${manga.title} officially or save chapters offline?`,
      a: readableCh > 0
        ? `Readers can open ${readableCh} synced chapters of ${manga.title} directly in Managaa's 4-mode offline-ready reader (including PDF chapter manifests) and read authorized editions on ${publisherName}.`
        : `Authorized chapters and official volumes for ${manga.title} are published via ${publisherName}, while Managaa lets you track chapters and reading progress offline.`,
    },
  ];

  const sameAsLinks = [anilistUrl, publisherUrl].filter((u) => typeof u === 'string' && u.startsWith('http'));
  const chapterListItems = syncedChapters.slice(0, 10).map((c, idx) => {
    const chNum = String(c.chapter_number || idx + 1);
    const isReadable = c.source === 'open-access' || (!c.external_url && Number(c.page_count) > 0);
    return {
      '@type': 'ListItem',
      position: idx + 1,
      name: c.chapter_title || `Chapter ${chNum}`,
      url: isReadable ? `${pageUrl}/chapter-${encodeURIComponent(chNum)}` : (c.external_url || publisherUrl),
    };
  });

  const graphNodes = [
    {
      '@type': 'Book',
      '@id': `${pageUrl}#book`,
      name: manga.title,
      alternateName: manga.altTitle || manga.title,
      image: cover,
      description: metaDesc,
      author: { '@type': 'Person', name: author },
      publisher: { '@type': 'Organization', name: publisherName },
      genre: genres[0] || typeLabel,
      keywords: genres.join(', '),
      bookFormat: 'https://schema.org/GraphicNovel',
      numberOfPages: totalCh,
      inLanguage: 'en',
      datePublished: todayIso,
      dateModified: manga.syncedAt ? String(manga.syncedAt).slice(0, 10) : todayIso,
      sameAs: sameAsLinks,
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
      inLanguage: 'en',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ];
  if (chapterListItems.length > 0) {
    graphNodes.push({
      '@type': 'ItemList',
      '@id': `${pageUrl}#chapters`,
      name: `${manga.title} Chapters`,
      numberOfItems: syncedChapters.length,
      itemListElement: chapterListItems,
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  };

  const related = allManga
    .filter((m) => m.slug !== slug && Array.isArray(m.genres) && genres.length > 0 && m.genres.includes(genres[0]))
    .slice(0, 4);

  const accessSummary = manga.openAccess
    ? `${manga.title} is an open-access / public-domain ${typeLabel.toLowerCase()} edition (${manga.openAccess.license || 'Open License'}), making ${readableCh || totalCh} chapters readable directly inside Managaa with IndexedDB offline caching.`
    : (readableCh > 0
      ? `Managaa provides direct browser reading for ${readableCh} synced chapters of ${manga.title} (${totalCh} chapters indexed overall) alongside official publisher links.`
      : `Managaa indexes ${totalCh} chapters of ${manga.title} with chapter tracking and verified links to the authorized ${publisherName} release.`);

  const chaptersSsrHtml = buildSsrChaptersSection(manga, cachedData, publisherName, publisherUrl);

  const ssrSection = `<section id="seriesSection" class="section-block series-view-section" style="display:block;" aria-label="${escapeHtml(manga.title)} Details">
      <nav class="series-ssr-breadcrumb" aria-label="Series Breadcrumb">
        <a href="/">Managaa</a>
        <span aria-hidden="true">/</span>
        <a href="/directory">Directory</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${escapeHtml(manga.title)}</span>
      </nav>
      <div class="series-hero-card">
        <div class="series-poster-wrap">
          <img src="${escapeHtml(cover)}" alt="${escapeHtml(manga.title)} ${escapeHtml(typeLabel)} cover art" class="series-poster-img" width="240" height="340" fetchpriority="high" decoding="async"/>
          <div class="series-poster-badge">★ ${escapeHtml(String(manga.rating || 4.5))} / 5 · ${escapeHtml(demographic)}</div>
        </div>
        <div class="series-info-pane">
          <div class="series-badge-row">
            <span class="series-type-tag">${escapeHtml(typeLabel.toUpperCase())}</span>
            <span aria-hidden="true">·</span>
            <span class="${isOngoing ? 'badge-status-ongoing' : 'badge-status-completed'}">${escapeHtml(statusLabel)}</span>
            <span aria-hidden="true">·</span>
            <span class="series-provider-text">${manga.openAccess ? 'Open-Access Free' : (readableCh > 0 ? `${readableCh} Ch. Readable On-Site` : 'Official Indexed Edition')}</span>
          </div>
          <h1 class="series-hero-title">Read ${escapeHtml(manga.title)} ${escapeHtml(typeLabel)} Online</h1>
          <p class="series-alt-title-line"><strong>Alt Title:</strong> ${escapeHtml(manga.altTitle || manga.title)} · <strong>Author:</strong> ${escapeHtml(author)} · <strong>Artist:</strong> ${escapeHtml(artist)} · <strong>Chapters:</strong> ${totalCh}</p>
          <p class="series-synopsis-text"><strong>${escapeHtml(manga.title)}</strong> (${escapeHtml(typeLabel)}) — ${escapeHtml(rawSynopsis)}</p>
          <div class="series-genres-row">${genres.map((g) => `<a href="/directory" class="genre-link-chip" style="text-decoration:none;">${escapeHtml(g)}</a>`).join('')}</div>
          <div class="series-cta-row">
            ${readableCh > 0 || manga.openAccess
              ? `<a id="seriesPrimaryReadBtn" class="btn-primary-glow" href="/manga/${encodeURIComponent(slug)}/chapter-${encodeURIComponent(String(firstReadable))}" onclick="openMangaDetails('${escapeHtml(manga.id)}'); return false;" style="text-decoration:none;">Start Reading Ch. ${escapeHtml(String(firstReadable))}</a>`
              : `<a id="seriesPrimaryReadBtn" class="btn-primary-glow" href="${escapeHtml(publisherUrl)}" target="_blank" rel="noopener noreferrer nofollow" style="text-decoration:none;">Read on ${escapeHtml(publisherName)} ↗</a>`}
            <a class="btn-shelf-trigger" href="/home" style="text-decoration:none;">Browse Full Catalog</a>
            <a class="btn-shelf-trigger" href="/directory" style="text-decoration:none;">A–Z Directory</a>
          </div>
        </div>
      </div>

      <aside class="series-aeo-capsule" aria-label="Quick Answer Summary">
        <span class="series-aeo-badge">Quick Answer · SEO &amp; AEO Summary</span>
        <h2>Where to Read ${escapeHtml(manga.title)} &amp; Chapter Status</h2>
        <p>${escapeHtml(aeoSummary)}</p>
      </aside>

      ${chaptersSsrHtml}

      <article class="series-ssr-guide" aria-label="Editorial Series Guide">
        <h2>${escapeHtml(manga.title)} Specifications &amp; Entity Facts</h2>
        <p>${escapeHtml(accessSummary)} Indexed as part of Managaa's verified 1,030-title catalog, this entity card provides canonical citation attributes, creative credits, publication format, and reading flow.</p>
        <table class="series-specs-table">
          <tbody>
            <tr><th>Canonical Series Title</th><td>${escapeHtml(manga.title)} (${escapeHtml(manga.altTitle || manga.title)})</td></tr>
            <tr><th>Format &amp; Demographic</th><td>${escapeHtml(typeLabel)} · ${escapeHtml(demographic)}</td></tr>
            <tr><th>Author &amp; Illustrator</th><td>${escapeHtml(author)}${artist !== author ? ` (Art: ${escapeHtml(artist)})` : ''}</td></tr>
            <tr><th>Chapters &amp; Synced Feed</th><td>${totalCh} indexed (${syncedChapters.length} real chapters synced${readableCh > 0 ? `, ${readableCh} readable on-site` : ''})</td></tr>
            <tr><th>Release Status &amp; Score</th><td>${escapeHtml(statusLabel)} · ★ ${escapeHtml(String(manga.rating || 4.5))} / 5</td></tr>
            <tr><th>Reading Flow</th><td>${escapeHtml(readingFlow)}</td></tr>
            <tr><th>Verified Reference IDs</th><td>${manga.anilistId ? `AniList #${escapeHtml(String(manga.anilistId))}` : 'Managaa Open Archive'}${manga.mangadexId ? ` · MangaDex UUID ${escapeHtml(String(manga.mangadexId).slice(0, 8))}…` : ''}</td></tr>
            <tr><th>Genres &amp; Themes</th><td>${escapeHtml(genres.join(', '))}</td></tr>
          </tbody>
        </table>

        <h2>Where to Read ${escapeHtml(manga.title)} Officially &amp; Offline</h2>
        <p>Every licensed work on Managaa highlights its authorized publisher so readers can support creators while managing chapter progress in one place. For offline travel reading on open-access or readable chapters, launch the Managaa 4-mode adaptive reader backed by IndexedDB local storage.</p>
        <p><strong>Official Platform:</strong> <a href="${escapeHtml(publisherUrl)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(publisherName)} ↗</a>${anilistUrl ? ` · <strong>Citation Database:</strong> <a href="${escapeHtml(anilistUrl)}" target="_blank" rel="noopener noreferrer nofollow">AniList ↗</a>` : ''} · <strong>Explore More:</strong> <a href="/">Managaa Home</a> · <a href="/directory">1,030-Title Directory</a></p>
        ${related.length ? `<div class="series-related-links"><strong>Related ${escapeHtml(genres[0] || '')} Series:</strong> ${related.map((r) => `<a href="/manga/${encodeURIComponent(r.slug)}">${escapeHtml(r.title)}</a>`).join(' · ')}</div>` : ''}

        <div class="series-faq-ssr">
          <h2>Frequently Asked Questions About ${escapeHtml(manga.title)}</h2>
          <dl>
            ${faqItems.map((item) => `<dt>${escapeHtml(item.q)}</dt>\n            <dd>${escapeHtml(item.a)}</dd>`).join('\n            ')}
          </dl>
        </div>
      </article>
    </section>`;

  let html = INDEX_HTML;
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(pageTitle)}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${escapeHtml(metaDesc)}">`);
  html = html.replace(/<link id="canonicalUrl" rel="canonical" href="[^"]*">/, () => `<link id="canonicalUrl" rel="canonical" href="${pageUrl}">`);
  html = html.replace(/<link id="hreflangEn" rel="alternate" hreflang="en" href="[^"]*">/, () => `<link id="hreflangEn" rel="alternate" hreflang="en" href="${pageUrl}">`);
  html = html.replace(/<link id="hreflangDefault" rel="alternate" hreflang="x-default" href="[^"]*">/, () => `<link id="hreflangDefault" rel="alternate" hreflang="x-default" href="${pageUrl}">`);
  html = html.replace(/<meta property="og:type" content="[^"]*">/, () => `<meta property="og:type" content="book">`);
  html = html.replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${escapeHtml(pageTitle)}">`);
  html = html.replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${escapeHtml(metaDesc)}">`);
  html = html.replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${pageUrl}">`);
  html = html.replace(/<meta property="og:image" content="[^"]*">/, () => `<meta property="og:image" content="${escapeHtml(cover)}">`);
  html = html.replace(/<meta property="og:image:alt" content="[^"]*">/, () => `<meta property="og:image:alt" content="${escapeHtml(`${manga.title} (${typeLabel}) — Managaa`)}">`);
  if (!isFallbackCover) {
    html = html.replace(/\s*<meta property="og:image:type" content="[^"]*">/, '');
    html = html.replace(/\s*<meta property="og:image:width" content="[^"]*">/, '');
    html = html.replace(/\s*<meta property="og:image:height" content="[^"]*">/, '');
  }
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/, () => `<meta name="twitter:title" content="${escapeHtml(pageTitle)}">`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/, () => `<meta name="twitter:description" content="${escapeHtml(metaDesc)}">`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*">/, () => `<meta name="twitter:image" content="${escapeHtml(cover)}">`);
  html = html.replace(/<meta name="twitter:image:alt" content="[^"]*">/, () => `<meta name="twitter:image:alt" content="${escapeHtml(`${manga.title} (${typeLabel}) — Managaa`)}">`);
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => `<script id="dynamic-series-jsonld" type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n  </script>`);

  const landStart = html.indexOf('<section id="landingGatewaySection"');
  const seriesStart = html.indexOf('<section id="seriesSection"');
  if (landStart !== -1 && seriesStart !== -1 && seriesStart > landStart) {
    html = `${html.slice(0, landStart)}${ssrSection}\n\n  </main>${html.slice(html.indexOf('</main>', seriesStart) + '</main>'.length)}`;
  } else {
    html = html.replace(/<section id="seriesSection"[\s\S]*?<\/section>/, () => ssrSection);
  }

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
  const { part, totalParts, writeSitemaps, onlySlugs } = parseCliArgs(process.argv.slice(2));
  fs.mkdirSync(MANGA_DIR, { recursive: true });
  const db = loadDatabase();

  let targetList = db;
  let pruned = 0;

  if (onlySlugs && onlySlugs.size > 0) {
    targetList = db.filter((m) => onlySlugs.has(m.slug));
    console.log(`[Generator] Targeted run: regenerating ${targetList.length} specific series pages.`);
  } else if (part !== null) {
    const safePart = Math.min(Math.max(1, part), totalParts);
    const groupSize = Math.ceil(db.length / totalParts);
    const startIdx = (safePart - 1) * groupSize;
    targetList = db.slice(startIdx, startIdx + groupSize);
    console.log(`[Generator] Partition ${safePart}/${totalParts}: generating indices ${startIdx + 1}..${startIdx + targetList.length} (${targetList.length} series).`);
  } else {
    const validFiles = new Set(db.map((m) => `${m.slug}.html`));
    for (const file of fs.readdirSync(MANGA_DIR)) {
      if (file.endsWith('.html') && !validFiles.has(file)) {
        fs.unlinkSync(path.join(MANGA_DIR, file));
        pruned++;
      }
    }
  }

  let count = 0;
  for (const manga of targetList) {
    const outPath = path.join(MANGA_DIR, `${manga.slug}.html`);
    fs.writeFileSync(outPath, buildPageHtml(manga, db), 'utf8');
    count++;
  }

  if (onlySlugs || part !== null) {
    console.log(`[Generator] Generated ${count} static series pages.`);
    if (writeSitemaps) writeStaticSitemaps(db);
  } else {
    console.log(`[Generator] Generated ${count} static series pages in manga/ (pruned ${pruned} stale pages).`);
    writeStaticSitemaps(db);
  }
}

if (require.main === module) {
  main();
}
