/**
 * Reusable 20-Batch Catalog Sync & Chapter Harvester
 *
 * Syncs the next N unsynced catalog series (default 50) using:
 *   1. AniList GraphQL API (official credits, chapters, volumes, scores, synopses, official publisher links)
 *   2. Open-Access manifest chapters (when openAccess is true)
 *   3. MangaDex v5 chapter feeds (saved to data/chapters/<slug>.json)
 *   4. PDF manifests (data/pdf-manifests/<id>-pdf.json)
 *   5. data/chapter-audit.json & data/batch-progress.json
 *
 * Flags:
 *   --batch=<N>    Batch label number (auto-increments from batch-progress.json if omitted)
 *   --size=<N>     Number of series to process (default: 50)
 *   --dry-run      List selected series without fetching or modifying files
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const { ROOT_DIR, loadCatalog, saveCatalog, slugify } = require('./catalog-io');

const OA_PATH = path.join(ROOT_DIR, 'data', 'open-access-chapters.json');
const CHAPTERS_DIR = path.join(ROOT_DIR, 'data', 'chapters');
const AUDIT_OUT_PATH = path.join(ROOT_DIR, 'data', 'chapter-audit.json');
const PDF_DIR = path.join(ROOT_DIR, 'data', 'pdf-manifests');
const PROGRESS_PATH = path.join(ROOT_DIR, 'data', 'batch-progress.json');
const BATCH_REPORTS_DIR = path.join(ROOT_DIR, 'data', 'batches');

const ANILIST_BATCH_QUERY = `
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    media(id_in: $ids, type: MANGA, isAdult: false) {
      id
      format
      status
      chapters
      volumes
      meanScore
      updatedAt
      description(asHtml: false)
      genres
      siteUrl
      externalLinks {
        url
        site
        type
        language
      }
      coverImage {
        extraLarge
        large
      }
      staff(perPage: 15, sort: RELEVANCE) {
        edges {
          role
          node {
            name {
              full
            }
          }
        }
      }
    }
  }
}
`;

const ANILIST_SEARCH_QUERY = `
query ($search: String) {
  Media(search: $search, type: MANGA, isAdult: false) {
    id
    format
    status
    chapters
    volumes
    meanScore
    updatedAt
    description(asHtml: false)
    genres
    siteUrl
    title {
      english
      romaji
    }
    externalLinks {
      url
      site
      type
      language
    }
    coverImage {
      extraLarge
      large
    }
    staff(perPage: 15, sort: RELEVANCE) {
      edges {
        role
        node {
          name {
            full
          }
        }
      }
    }
  }
}
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastMdAt = 0;

function parseArg(prefix, fallback = null) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

function postAniList(query, variables, attempt = 1) {
  return new Promise((resolve) => {
    const payload = JSON.stringify({ query, variables });
    const req = https.request(
      'https://graphql.anilist.co',
      {
        method: 'POST',
        timeout: 15000,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'Managaa-BatchSync/1.0 (https://www.managaa.website)',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', async () => {
          if (res.statusCode === 429 && attempt <= 3) {
            const wait = Math.min(30, parseInt(res.headers['retry-after'] || '10', 10) || 10);
            await sleep(wait * 1000);
            return resolve(await postAniList(query, variables, attempt + 1));
          }
          if (res.statusCode !== 200) return resolve(null);
          try {
            const parsed = JSON.parse(data);
            resolve(parsed?.data || null);
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve(null));
    req.write(payload);
    req.end();
  });
}

async function fetchMangaDex(url, attempt = 1) {
  const now = Date.now();
  const wait = Math.max(0, lastMdAt + 240 - now);
  lastMdAt = now + wait;
  if (wait > 0) await sleep(wait);

  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 11000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Managaa-BatchSync/1.0 (https://www.managaa.website)',
        Accept: 'application/json',
      },
    });
    if (res.status === 429 && attempt <= 4) {
      const retry = Math.min(20, parseInt(res.headers.get('retry-after') || '5', 10) || 5);
      await sleep(retry * 1000);
      return fetchMangaDex(url, attempt + 1);
    }
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(tid);
  }
}

const normTitle = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function pickOfficialLink(externalLinks = []) {
  if (!Array.isArray(externalLinks) || !externalLinks.length) return null;
  const preferredSites = [
    'MANGA Plus',
    'VIZ',
    'Shonen Jump',
    'Kodansha',
    'KMANGA',
    'K MANGA',
    'Manga UP!',
    'Square Enix',
    'Yen Press',
    'Seven Seas',
    'WEBTOON',
    'Tapas',
    'Tappytoon',
    'Pocket Comics',
    'Azuki',
    'J-Novel Club',
    'BookWalker',
    'Official Site',
  ];
  const enLinks = externalLinks.filter((l) => !l.language || /^en/i.test(l.language));
  const pool = enLinks.length ? enLinks : externalLinks;
  for (const site of preferredSites) {
    const hit = pool.find((l) => String(l.site || '').toLowerCase().includes(site.toLowerCase()));
    if (hit && /^https?:\/\//i.test(hit.url || '')) {
      return { site: hit.site, url: hit.url };
    }
  }
  const anyHttp = pool.find((l) => /^https?:\/\//i.test(l.url || '') && !/twitter\.com|x\.com/i.test(l.url || ''));
  return anyHttp ? { site: anyHttp.site || 'Official Publisher', url: anyHttp.url } : null;
}

function applyAniListMedia(entry, media) {
  if (!media) return;
  if (Number.isInteger(media.id) && !entry.anilistId) {
    entry.anilistId = media.id;
  }
  if (Number.isInteger(media.chapters) && media.chapters > (entry.totalChapters || 0)) {
    entry.totalChapters = media.chapters;
  }
  if (Number.isInteger(media.volumes) && media.volumes > 0) {
    entry.totalVolumes = media.volumes;
  }
  if (media.format) {
    entry.anilistFormat = media.format;
  }
  if (media.status === 'FINISHED' && entry.releaseDay !== 'Archive') {
    entry.releaseDay = 'Archive';
    entry.isSimulpub = false;
  }
  if (Number.isInteger(media.meanScore) && media.meanScore > 0) {
    entry.rating = Math.max(1.0, Math.min(5.0, Number((media.meanScore / 20).toFixed(2))));
  }
  if (media.coverImage?.extraLarge || media.coverImage?.large) {
    entry.coverUrl = media.coverImage.extraLarge || media.coverImage.large;
  }
  if (media.description) {
    const clean = media.description
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\((?:Source|Written by):[^)]+\)/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length > (entry.synopsis || '').length || (entry.synopsis || '').endsWith('...')) {
      entry.synopsis = clean;
    }
  }
  if (Array.isArray(media.genres) && media.genres.length > 0) {
    entry.genres = media.genres;
  }
  const edges = (media.staff?.edges || []).filter(
    (e) => !/translat|letter|edit|typeset|proofread|localiz|adapt/i.test(e.role || '')
  );
  if (edges.length > 0) {
    const origEdge = edges.find((e) => /original creator|original story|story & art|story and art|^story$|^author$|^writer$/i.test((e.role || '').trim()));
    const story = origEdge || edges.find((e) => /story|original|author|writer/i.test(e.role || '')) || edges[0];
    const art = edges.find((e) => /story & art|story and art|^art$|^illustrator$/i.test((e.role || '').trim()))
      || edges.find((e) => /\bart\b|illustrator/i.test(e.role || ''))
      || story;
    if (story?.node?.name?.full) entry.author = story.node.name.full;
    if (art?.node?.name?.full) entry.artist = art.node.name.full;
  }
  const offLink = pickOfficialLink(media.externalLinks);
  if (offLink) {
    entry.officialPlatform = offLink.site;
    entry.officialUrl = offLink.url;
  }
}

async function resolveAccurateMangaDexId(manga) {
  if (manga.mangadexId) return manga.mangadexId;
  const queries = [manga.title, manga.altTitle].filter(Boolean);
  for (const q of queries) {
    const clean = q.replace(/[()[\]]/g, ' ').trim();
    if (!clean) continue;
    const res = await fetchMangaDex(`https://api.mangadex.org/manga?title=${encodeURIComponent(clean)}&limit=8&order[relevance]=desc`);
    const items = res?.data;
    if (!Array.isArray(items) || !items.length) continue;
    const tNorm = normTitle(manga.title);
    const exact = items.find((it) => {
      const titles = [
        ...Object.values(it.attributes?.title || {}),
        ...((it.attributes?.altTitles || []).flatMap((o) => Object.values(o || {}))),
      ];
      return titles.some((t) => normTitle(t) === tNorm);
    });
    if (exact) return exact.id;
  }
  return null;
}

async function fetchFullChapters(mangadexId) {
  const buildUrl = (lang, offset) => {
    const params = new URLSearchParams({
      limit: '500',
      offset: String(offset),
      'order[chapter]': 'asc',
    });
    if (lang) params.append('translatedLanguage[]', lang);
    ['safe', 'suggestive', 'erotica'].forEach((r) => params.append('contentRating[]', r));
    params.append('includes[]', 'scanlation_group');
    return `https://api.mangadex.org/manga/${encodeURIComponent(mangadexId)}/feed?${params.toString()}`;
  };

  let first = await fetchMangaDex(buildUrl('en', 0));
  let langUsed = 'en';
  if (!first || !Array.isArray(first.data) || first.data.length === 0) {
    first = await fetchMangaDex(buildUrl(null, 0));
    langUsed = 'all';
  }
  if (!first || !Array.isArray(first.data) || first.data.length === 0) return [];

  let rawItems = first.data.slice();
  const total = Number(first.total) || rawItems.length;
  for (let offset = 500; offset < Math.min(total, 2000); offset += 500) {
    const next = await fetchMangaDex(buildUrl(langUsed === 'en' ? 'en' : null, offset));
    if (next && Array.isArray(next.data) && next.data.length > 0) {
      rawItems = rawItems.concat(next.data);
    } else {
      break;
    }
  }

  const byChapterNum = new Map();
  rawItems.forEach((ch, idx) => {
    const attr = ch.attributes || {};
    const chNum = attr.chapter != null && attr.chapter !== '' ? String(attr.chapter) : String(idx + 1);
    const pagesCount = Number(attr.pages) || 0;
    const isHosted = pagesCount > 0 && !attr.externalUrl;
    const isEn = attr.translatedLanguage === 'en';
    const score = (isHosted ? 10000 : 0) + (isEn ? 1000 : 0) + Math.min(pagesCount, 500);

    const groupRel = Array.isArray(ch.relationships)
      ? ch.relationships.find((r) => r.type === 'scanlation_group')
      : null;

    const candidate = {
      id: ch.id,
      chapter_number: chNum,
      chapter_title: attr.title ? `Chapter ${chNum}: ${attr.title}` : `Chapter ${chNum}`,
      volume_number: attr.volume || String(Math.ceil((parseFloat(chNum) || idx + 1) / 15) || 1),
      language_code: attr.translatedLanguage || 'en',
      publish_at: attr.publishAt || attr.readableAt || null,
      status: 'published',
      page_count: pagesCount,
      external_chapter_id: ch.id,
      external_url: attr.externalUrl || null,
      scanlation_group: groupRel?.attributes?.name || null,
      source: 'mangadex',
      _score: score,
    };

    const existing = byChapterNum.get(chNum);
    if (!existing || candidate._score > existing._score) {
      byChapterNum.set(chNum, candidate);
    }
  });

  return Array.from(byChapterNum.values())
    .sort((a, b) => (parseFloat(a.chapter_number) || 0) - (parseFloat(b.chapter_number) || 0))
    .map(({ _score, ...rest }) => rest);
}

function priorityScore(m) {
  let s = (m.rating || 0) * 100;
  if (m.openAccess) s += 500;
  if (m.isFeatured) s += 120;
  if (m.readStatus === 'readable') s += 80;
  else if (m.readStatus === 'partial') s += 40;
  else if (m.readStatus === 'external') s += 15;
  if (m.releaseDay && m.releaseDay !== 'Archive') s += 20;
  if (Number.isInteger(m.anilistId)) s += 10;
  return s;
}

function loadProgress() {
  if (fs.existsSync(PROGRESS_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf8'));
    } catch {}
  }
  const existing = fs.existsSync(CHAPTERS_DIR)
    ? fs.readdirSync(CHAPTERS_DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))
    : [];
  return {
    totalCatalog: 1030,
    batchSize: 50,
    totalBatches: 20,
    completedBatches: [
      {
        batch: 1,
        label: 'GSC Priority Batch',
        count: existing.length,
        slugs: existing,
        syncedAt: new Date().toISOString(),
      },
    ],
  };
}

async function main() {
  fs.mkdirSync(CHAPTERS_DIR, { recursive: true });
  fs.mkdirSync(PDF_DIR, { recursive: true });
  fs.mkdirSync(BATCH_REPORTS_DIR, { recursive: true });

  const dryRun = process.argv.includes('--dry-run');
  const size = Math.max(1, parseInt(parseArg('--size=', '50'), 10) || 50);
  const progress = loadProgress();
  const nextBatchNum = parseInt(parseArg('--batch=', String((progress.completedBatches?.length || 1) + 1)), 10);

  const loaded = loadCatalog();
  const db = loaded.db;
  const seen = new Set();
  db.forEach((m) => {
    let s = m.slug || slugify(m.title) || String(m.id || '').toLowerCase();
    if (seen.has(s)) {
      const suf = String(m.id || '').replace(/^mv-(?:al-)?/, '');
      s = suf ? `${s}-${suf}` : `${s}-${seen.size + 1}`;
    }
    seen.add(s);
    m.slug = s;
  });

  const syncedSlugs = new Set(
    fs.readdirSync(CHAPTERS_DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))
  );
  const remaining = db.filter((m) => !syncedSlugs.has(m.slug));
  const batchEntries = remaining.slice().sort((a, b) => priorityScore(b) - priorityScore(a)).slice(0, size);

  if (batchEntries.length === 0) {
    console.log('[Batch Sync] All catalog series are already synced!');
    return;
  }

  console.log(`[Batch ${nextBatchNum}] Selected ${batchEntries.length} series (${remaining.length} remaining before batch).`);
  if (dryRun) {
    batchEntries.forEach((m, idx) => {
      console.log(`  ${idx + 1}. ${m.slug} | ${m.title} | ${m.readStatus || 'catalog'} | r=${m.rating}`);
    });
    return;
  }

  const oaManifest = fs.existsSync(OA_PATH) ? JSON.parse(fs.readFileSync(OA_PATH, 'utf8')) : {};

  // Stage 1A: AniList batch query for series that already have anilistId
  const idMap = new Map();
  batchEntries.forEach((m) => {
    if (Number.isInteger(m.anilistId)) {
      if (!idMap.has(m.anilistId)) idMap.set(m.anilistId, []);
      idMap.get(m.anilistId).push(m);
    }
  });
  const alIds = Array.from(idMap.keys());
  let anilistUpdated = 0;
  for (let i = 0; i < alIds.length; i += 50) {
    const res = await postAniList(ANILIST_BATCH_QUERY, { ids: alIds.slice(i, i + 50) });
    const mediaList = res?.Page?.media;
    if (Array.isArray(mediaList)) {
      for (const media of mediaList) {
        const targets = idMap.get(media.id) || [];
        targets.forEach((entry) => {
          applyAniListMedia(entry, media);
          anilistUpdated++;
        });
      }
    }
    if (i + 50 < alIds.length) await sleep(600);
  }

  // Stage 1B: AniList title search fallback for non-open-access series missing anilistId
  const missingAl = batchEntries.filter((m) => !Number.isInteger(m.anilistId) && !m.openAccess);
  for (const entry of missingAl) {
    const cleanTitle = String(entry.title || '').replace(/[~()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanTitle) continue;
    const res = await postAniList(ANILIST_SEARCH_QUERY, { search: cleanTitle });
    const media = res?.Media;
    if (media) {
      const targetNorm = normTitle(entry.title);
      const altNorm = normTitle(entry.altTitle || '');
      const candidates = [media.title?.english, media.title?.romaji].filter(Boolean).map(normTitle);
      if (candidates.some((c) => c === targetNorm || (altNorm && c === altNorm) || (targetNorm.length >= 6 && c.includes(targetNorm)))) {
        applyAniListMedia(entry, media);
        anilistUpdated++;
      }
    }
    await sleep(650);
  }
  console.log(`[Batch ${nextBatchNum}] AniList refreshed ${anilistUpdated} entries.`);

  // Stage 2: Open-Access + MangaDex chapter feeds + PDF manifests
  const nowIso = new Date().toISOString();
  const report = [];
  for (let i = 0; i < batchEntries.length; i++) {
    const entry = batchEntries[i];
    let chapters = [];
    let source = 'catalog';

    if (entry.openAccess && oaManifest[entry.id] && Array.isArray(oaManifest[entry.id].chapters)) {
      source = 'open-access';
      chapters = oaManifest[entry.id].chapters.map((c, idx) => ({
        id: `oa-ch-${c.number || idx + 1}`,
        chapter_number: String(c.number || idx + 1),
        chapter_title: c.title || `Chapter ${c.number || idx + 1}`,
        volume_number: String(Math.ceil((Number(c.number) || idx + 1) / 10)),
        language_code: 'en',
        publish_at: entry.syncedAt || nowIso,
        status: 'published',
        page_count: Array.isArray(c.pages) ? c.pages.length : 0,
        pages: Array.isArray(c.pages) ? c.pages : [],
        external_chapter_id: null,
        external_url: null,
        source: 'open-access',
      }));
    } else {
      const resolvedMd = await resolveAccurateMangaDexId(entry);
      if (resolvedMd) {
        entry.mangadexId = resolvedMd;
        chapters = await fetchFullChapters(resolvedMd);
        if (chapters.length > 0) source = 'mangadex';
      }
    }

    const hosted = chapters.filter((c) => c.source === 'open-access' || (!c.external_url && Number(c.page_count) > 0));
    const external = chapters.filter((c) => Boolean(c.external_url));

    if (source === 'open-access') {
      entry.readStatus = 'open-access';
      entry.readableChapters = chapters.length;
      entry.externalChapters = 0;
      entry.firstReadableCh = chapters[0]?.chapter_number || '1';
    } else if (hosted.length > 0) {
      const expected = Math.max(1, Number(entry.totalChapters) || 1);
      entry.readStatus = hosted.length >= 10 || hosted.length >= expected * 0.5 ? 'readable' : 'partial';
      entry.readableChapters = hosted.length;
      entry.externalChapters = external.length;
      entry.firstReadableCh = hosted[0].chapter_number;
    } else if (external.length > 0) {
      entry.readStatus = 'external';
      entry.readableChapters = 0;
      entry.externalChapters = external.length;
    } else {
      entry.readStatus = entry.readStatus || 'catalog';
      entry.readableChapters = entry.readableChapters || 0;
    }

    const maxNumericCh = chapters.reduce((mx, c) => {
      const n = parseFloat(c.chapter_number);
      return Number.isFinite(n) && n > mx ? Math.floor(n) : mx;
    }, 0);
    if (maxNumericCh > (entry.totalChapters || 0)) {
      entry.totalChapters = maxNumericCh;
    }
    if (chapters.length > 0) {
      const last = chapters[chapters.length - 1];
      entry.latestChapter = {
        number: parseFloat(last.chapter_number) || entry.totalChapters || 1,
        title: last.chapter_title || `Chapter ${last.chapter_number}`,
        dropTime: last.publish_at ? `Synced ${String(last.publish_at).slice(0, 10)}` : `Synced ${nowIso.slice(0, 10)}`,
      };
    }
    entry.syncedAt = nowIso;

    const chapterCachePayload = {
      slug: entry.slug,
      id: entry.id,
      title: entry.title,
      mangadexId: entry.mangadexId || null,
      anilistId: entry.anilistId || null,
      officialPlatform: entry.officialPlatform || null,
      officialUrl: entry.officialUrl || null,
      totalChapters: Number(entry.totalChapters) || chapters.length || 1,
      readableChapters: hosted.length,
      externalChapters: external.length,
      source,
      syncedAt: nowIso,
      chapters,
    };
    fs.writeFileSync(path.join(CHAPTERS_DIR, `${entry.slug}.json`), JSON.stringify(chapterCachePayload, null, 2), 'utf8');

    const pdfPayload = {
      mangaId: entry.id,
      slug: entry.slug,
      title: entry.title,
      author: entry.author || 'Unknown',
      totalChapters: chapterCachePayload.totalChapters,
      readableChapters: hosted.length,
      mangadexId: entry.mangadexId || null,
      pdfReady: Boolean(hosted.length > 0 || entry.openAccess),
      generatedAt: nowIso,
      format: 'PDF-Vector-Ref',
      sampleChapters: chapters.slice(0, 25).map((c) => ({
        chapter: c.chapter_number,
        title: c.chapter_title,
        pages: c.page_count,
        readableOnSite: Boolean(c.source === 'open-access' || (!c.external_url && Number(c.page_count) > 0)),
      })),
    };
    fs.writeFileSync(path.join(PDF_DIR, `${entry.id}-pdf.json`), JSON.stringify(pdfPayload, null, 2), 'utf8');

    report.push({
      index: i + 1,
      slug: entry.slug,
      title: entry.title,
      source,
      syncedChapters: chapters.length,
      readableOnSite: hosted.length,
      externalLinks: external.length,
      officialPlatform: entry.officialPlatform || null,
      pdfReady: pdfPayload.pdfReady,
    });
    console.log(`[Batch ${nextBatchNum} | ${i + 1}/${batchEntries.length}] ${entry.slug}: ${chapters.length} synced (${hosted.length} readable, ${external.length} ext)`);
  }

  saveCatalog(db, loaded.filePath);

  // Update data/chapter-audit.json accurately
  const counts = { 'open-access': 0, readable: 0, partial: 0, external: 0, catalog: 0 };
  let prevItems = {};
  if (fs.existsSync(AUDIT_OUT_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(AUDIT_OUT_PATH, 'utf8'));
      if (prev && prev.items) prevItems = prev.items;
    } catch {}
  }
  db.forEach((m) => {
    const st = m.readStatus || 'catalog';
    counts[st] = (counts[st] || 0) + 1;
    prevItems[m.id] = {
      ...(prevItems[m.id] || {}),
      id: m.id,
      title: m.title,
      mangadexId: m.mangadexId || undefined,
      readStatus: st,
      readableChapters: m.readableChapters || 0,
      externalChapters: m.externalChapters || 0,
      firstReadableCh: m.firstReadableCh || null,
    };
  });
  fs.writeFileSync(AUDIT_OUT_PATH, JSON.stringify({ updatedAt: nowIso, summary: counts, total: db.length, items: prevItems }, null, 2) + '\n', 'utf8');

  const summary = {
    withSyncedChapters: report.filter((r) => r.syncedChapters > 0).length,
    readableOnSite: report.filter((r) => r.readableOnSite > 0).length,
    openAccess: report.filter((r) => r.source === 'open-access').length,
    externalOnly: report.filter((r) => r.readableOnSite === 0 && r.externalLinks > 0).length,
    officialCatalogOnly: report.filter((r) => r.syncedChapters === 0).length,
    pdfReady: report.filter((r) => r.pdfReady).length,
    totalChaptersSynced: report.reduce((acc, r) => acc + r.syncedChapters, 0),
    totalReadableOnSite: report.reduce((acc, r) => acc + r.readableOnSite, 0),
  };

  const batchReport = {
    batch: nextBatchNum,
    syncedAt: nowIso,
    count: report.length,
    remainingAfterBatch: Math.max(0, remaining.length - report.length),
    summary,
    items: report,
  };
  fs.writeFileSync(path.join(BATCH_REPORTS_DIR, `batch-${String(nextBatchNum).padStart(2, '0')}.json`), JSON.stringify(batchReport, null, 2) + '\n', 'utf8');

  // Update batch-progress.json
  progress.totalCatalog = db.length;
  progress.updatedAt = nowIso;
  progress.totalSynced = fs.readdirSync(CHAPTERS_DIR).filter((f) => f.endsWith('.json')).length;
  progress.remaining = Math.max(0, db.length - progress.totalSynced);
  progress.completedBatches = progress.completedBatches || [];
  progress.completedBatches.push({
    batch: nextBatchNum,
    label: `Top Priority Batch ${nextBatchNum}`,
    count: report.length,
    summary,
    slugs: report.map((r) => r.slug),
    syncedAt: nowIso,
  });
  fs.writeFileSync(PROGRESS_PATH, JSON.stringify(progress, null, 2) + '\n', 'utf8');

  console.log(`[Batch ${nextBatchNum}] COMPLETE — ${summary.readableOnSite}/${report.length} readable on-site, ${summary.totalChaptersSynced} total chapters cached, ${progress.totalSynced}/${db.length} catalog synced.`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
