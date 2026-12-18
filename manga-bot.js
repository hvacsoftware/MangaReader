/**
 * Managaa Automated Catalog & Delta Synchronization Engine
 *
 * Competitor-grade tiered ingestion pipeline:
 *   - `--mode=hot`  : Syncs ongoing, featured, recently active, and unlinked titles.
 *   - `--mode=full` : Syncs all catalog entries (daily reconciliation).
 *   - `--dry-run`   : Computes diffs without modifying catalog-data.js or sync-log.json.
 *   - `--limit=N`   : Caps the number of entries scanned per phase (useful for smoke tests).
 *   - `--skip-mangadex` : Runs AniList metadata batch sync only.
 *
 * Stage 1: AniList GraphQL API (50 IDs/request) -> chapters, scores, status, synopses, covers, staff.
 * Stage 2: MangaDex API v5 (polite <4 req/s) -> missing UUID resolution + readable/external delta sync.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const { loadCatalog, saveCatalog, slugify } = require('./scripts/catalog-io');

const ROOT_DIR = __dirname;
const SYNC_LOG_PATH = path.join(ROOT_DIR, 'sync-log.json');
const AUDIT_OUT_PATH = path.join(ROOT_DIR, 'data', 'chapter-audit.json');
const OA_PATH = path.join(ROOT_DIR, 'data', 'open-access-chapters.json');

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const ANILIST_BATCH_SIZE = 50;
const ANILIST_DELAY_MS = 750;
const MANGADEX_SPACING_MS = 260; // ~3.8 req/s (safely under MangaDex 5 req/s limit)

const ANILIST_BATCH_QUERY = `
query ($ids: [Int]) {
  Page(page: 1, perPage: 50) {
    media(id_in: $ids, type: MANGA, isAdult: false) {
      id
      status
      chapters
      meanScore
      updatedAt
      description(asHtml: false)
      genres
      coverImage {
        extraLarge
        large
      }
      staff(perPage: 5, sort: RELEVANCE) {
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

function parseArgValue(prefix, fallback = null) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

function cleanSynopsis(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\((?:Source|Written by):[^)]+\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function postGraphQL(query, variables, attempt = 1) {
  return new Promise((resolve) => {
    const payload = JSON.stringify({ query, variables });
    const req = https.request(
      ANILIST_ENDPOINT,
      {
        method: 'POST',
        timeout: 15000,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'Managaa-CatalogSync/5.0 (https://www.managaa.website)',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', async () => {
          if (res.statusCode === 429 && attempt <= 3) {
            const retrySec = Math.min(30, parseInt(res.headers['retry-after'] || '15', 10) || 15);
            console.warn(`[AniList] Rate limited (429). Backing off ${retrySec}s...`);
            await sleep(retrySec * 1000);
            return resolve(await postGraphQL(query, variables, attempt + 1));
          }
          if (res.statusCode !== 200) {
            console.warn(`[AniList] HTTP ${res.statusCode} on attempt ${attempt}`);
            return resolve(null);
          }
          try {
            const parsed = JSON.parse(data);
            resolve(parsed?.data?.Page?.media || null);
          } catch (err) {
            console.warn('[AniList] Invalid JSON:', err.message);
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Request timeout')));
    req.on('error', (err) => {
      console.warn('[AniList] Network error:', err.message);
      resolve(null);
    });
    req.write(payload);
    req.end();
  });
}

let lastMdRequestAt = 0;
async function fetchMangaDexJson(url, attempt = 1) {
  const now = Date.now();
  const wait = Math.max(0, lastMdRequestAt + MANGADEX_SPACING_MS - now);
  lastMdRequestAt = now + wait;
  if (wait > 0) await sleep(wait);

  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Managaa-CatalogSync/5.0 (https://www.managaa.website)',
        Accept: 'application/json',
      },
    });
    if (res.status === 429 && attempt <= 4) {
      const retrySec = Math.min(25, parseInt(res.headers.get('retry-after') || '5', 10) || 5);
      console.warn(`[MangaDex] Rate limited (429). Waiting ${retrySec}s...`);
      await sleep(retrySec * 1000);
      return fetchMangaDexJson(url, attempt + 1);
    }
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(tid);
  }
}

async function lookupMangaDexIdByTitle(title) {
  const clean = String(title || '').replace(/[()[\]]/g, ' ').trim();
  if (!clean) return null;
  const res = await fetchMangaDexJson(
    `https://api.mangadex.org/manga?title=${encodeURIComponent(clean)}&limit=5&order[relevance]=desc`
  );
  const items = res?.data;
  if (!Array.isArray(items) || items.length === 0) return null;

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const target = norm(title);
  const exact = items.find((it) => {
    const titles = [
      ...Object.values(it.attributes?.title || {}),
      ...((it.attributes?.altTitles || []).flatMap((obj) => Object.values(obj || {}))),
    ];
    return titles.some((t) => norm(t) === target);
  });
  return exact ? exact.id : null;
}

async function fetchMangaDexDelta(mangadexId, mode) {
  const buildUrl = (lang, offset) => {
    const params = new URLSearchParams({
      limit: '500',
      offset: String(offset),
      'order[chapter]': 'desc',
    });
    if (lang) params.append('translatedLanguage[]', lang);
    ['safe', 'suggestive', 'erotica'].forEach((r) => params.append('contentRating[]', r));
    return `https://api.mangadex.org/manga/${encodeURIComponent(mangadexId)}/feed?${params.toString()}`;
  };

  let feed = await fetchMangaDexJson(buildUrl('en', 0));
  let langUsed = 'en';
  if (!feed || !Array.isArray(feed.data) || feed.data.length === 0) {
    feed = await fetchMangaDexJson(buildUrl(null, 0));
    langUsed = 'all';
  }
  if (!feed || !Array.isArray(feed.data)) return null;

  let items = feed.data.slice();
  const total = Number(feed.total) || items.length;
  const maxOffset = mode === 'full' ? Math.min(total, 1500) : Math.min(total, 1000);
  for (let offset = 500; offset < maxOffset; offset += 500) {
    const next = await fetchMangaDexJson(buildUrl(langUsed === 'en' ? 'en' : null, offset));
    if (next && Array.isArray(next.data) && next.data.length > 0) {
      items = items.concat(next.data);
    } else {
      break;
    }
  }

  const byChapter = new Map();
  let latestNumericCh = 0;
  let latestTitle = null;
  let latestPublishAt = null;

  items.forEach((ch, idx) => {
    const a = ch.attributes || {};
    const numStr = a.chapter != null && a.chapter !== '' ? String(a.chapter) : String(idx + 1);
    const numVal = parseFloat(numStr);
    const pages = Number(a.pages) || 0;
    const isHosted = pages > 0 && !a.externalUrl;
    const isExt = Boolean(a.externalUrl);

    if (Number.isFinite(numVal) && numVal > latestNumericCh) {
      latestNumericCh = numVal;
      latestTitle = a.title ? `Chapter ${numStr}: ${a.title}` : `Chapter ${numStr}`;
      latestPublishAt = a.publishAt || a.readableAt || null;
    }

    const prev = byChapter.get(numStr);
    if (!prev || (isHosted && !prev.isHosted)) {
      byChapter.set(numStr, { num: numStr, isHosted, isExt });
    }
  });

  let hostedCount = 0;
  let externalCount = 0;
  let firstReadableCh = null;
  const sorted = Array.from(byChapter.values()).sort(
    (a, b) => (parseFloat(a.num) || 0) - (parseFloat(b.num) || 0)
  );
  for (const c of sorted) {
    if (c.isHosted) {
      hostedCount++;
      if (!firstReadableCh) firstReadableCh = c.num;
    } else if (c.isExt) {
      externalCount++;
    }
  }

  return {
    hostedCount,
    externalCount,
    totalFeed: Math.max(byChapter.size, total),
    firstReadableCh,
    latestNumericCh: Math.floor(latestNumericCh) || 0,
    latestTitle,
    latestPublishAt,
  };
}

function toSlug(manga) {
  return manga.slug || slugify(manga.title || manga.id) || String(manga.id);
}

function isHotTarget(entry) {
  return Boolean(
    (entry.releaseDay && entry.releaseDay !== 'Archive') ||
    entry.isFeatured ||
    !entry.mangadexId ||
    entry.openAccess
  );
}

async function runMangaSyncBot(options = {}) {
  const modeArg = parseArgValue('--mode=', options.mode || 'hot').toLowerCase();
  const mode = modeArg === 'full' ? 'full' : 'hot';
  const dryRun = Boolean(options.dryRun || process.argv.includes('--dry-run'));
  const skipMangadex = Boolean(options.skipMangadex || process.argv.includes('--skip-mangadex'));
  const limitRaw = parseArgValue('--limit=', null);
  const capLimit = limitRaw ? Math.max(1, parseInt(limitRaw, 10) || 0) : (options.limit || Infinity);

  console.log('================================================================');
  console.log(`  MANAGAA CATALOG SYNC ENGINE  [mode=${mode}${dryRun ? ' DRY-RUN' : ''}]`);
  console.log('================================================================\n');

  let loaded;
  try {
    loaded = loadCatalog();
  } catch (err) {
    console.error('[Sync Error]', err.message);
    return { ok: false, error: 'parse_failed' };
  }

  const db = loaded.db;
  const oaManifest = fs.existsSync(OA_PATH)
    ? JSON.parse(fs.readFileSync(OA_PATH, 'utf8'))
    : {};

  let targetPool = mode === 'full' ? db : db.filter(isHotTarget);
  const partArg = parseArgValue('--part=', null);
  const totalPartsArg = parseArgValue('--total-parts=', '20');
  if (partArg !== null) {
    const pIdx = Math.max(1, parseInt(partArg, 10) || 1);
    const pTotal = Math.max(1, parseInt(totalPartsArg, 10) || 20);
    const chunkSize = Math.ceil(targetPool.length / pTotal);
    const start = (pIdx - 1) * chunkSize;
    const end = Math.min(targetPool.length, start + chunkSize);
    targetPool = targetPool.slice(start, end);
    console.log(`[Sync] Part Partition Active: Part ${pIdx} of ${pTotal} (Entries ${start} to ${end}, group size: ${targetPool.length})`);
  }
  const cappedPool = Number.isFinite(capLimit) ? targetPool.slice(0, capLimit) : targetPool;

  // Stage 1: AniList GraphQL Batch Sync
  const idToEntries = new Map();
  cappedPool.forEach((m) => {
    if (Number.isInteger(m.anilistId)) {
      if (!idToEntries.has(m.anilistId)) idToEntries.set(m.anilistId, []);
      idToEntries.get(m.anilistId).push(m);
    }
  });

  const uniqueAnilistIds = Array.from(idToEntries.keys());
  console.log(`[Sync] Catalog size: ${db.length} | Scope (${mode}): ${cappedPool.length} | AniList IDs: ${uniqueAnilistIds.length}`);

  let anilistChecked = 0;
  let chaptersUpdated = 0;
  let metadataUpdated = 0;
  let readableUpdated = 0;
  let mangadexIdsResolved = 0;
  let mangadexChecked = 0;
  const changedSlugs = new Set();
  const todayIsoDate = new Date().toISOString().split('T')[0];
  const nowIso = new Date().toISOString();

  for (let i = 0; i < uniqueAnilistIds.length; i += ANILIST_BATCH_SIZE) {
    const batchIds = uniqueAnilistIds.slice(i, i + ANILIST_BATCH_SIZE);
    const mediaList = await postGraphQL(ANILIST_BATCH_QUERY, { ids: batchIds });
    if (!mediaList) {
      await sleep(ANILIST_DELAY_MS);
      continue;
    }

    for (const media of mediaList) {
      anilistChecked++;
      const matches = idToEntries.get(media.id) || [];
      for (const entry of matches) {
        let entryChanged = false;

        if (Number.isInteger(media.chapters) && media.chapters > (entry.totalChapters || 0)) {
          entry.totalChapters = media.chapters;
          entry.latestChapter = entry.latestChapter || {};
          entry.latestChapter.number = media.chapters;
          entry.latestChapter.title = `Chapter ${media.chapters}`;
          entry.latestChapter.dropTime = `Synced ${todayIsoDate}`;
          entry.syncedAt = nowIso;
          chaptersUpdated++;
          entryChanged = true;
        }

        if (media.status === 'FINISHED' && entry.releaseDay !== 'Archive') {
          entry.releaseDay = 'Archive';
          entry.isSimulpub = false;
          metadataUpdated++;
          entryChanged = true;
        }

        if (Number.isInteger(media.meanScore) && media.meanScore > 0) {
          const normalized = Math.max(1.0, Math.min(5.0, Number((media.meanScore / 20).toFixed(2))));
          if (Math.abs((entry.rating || 0) - normalized) >= 0.15) {
            entry.rating = normalized;
            metadataUpdated++;
            entryChanged = true;
          }
        }

        const freshCover = media.coverImage?.extraLarge || media.coverImage?.large || null;
        if (!entry.coverUrl && freshCover) {
          entry.coverUrl = freshCover;
          metadataUpdated++;
          entryChanged = true;
        }

        const cleanedSyn = cleanSynopsis(media.description);
        if (cleanedSyn && (!entry.synopsis || entry.synopsis.length < 40 || entry.synopsis.endsWith('...'))) {
          entry.synopsis = cleanedSyn;
          metadataUpdated++;
          entryChanged = true;
        }

        if (Array.isArray(media.genres) && media.genres.length > 0 && (!Array.isArray(entry.genres) || entry.genres.length === 0)) {
          entry.genres = media.genres;
          metadataUpdated++;
          entryChanged = true;
        }

        const edges = media.staff?.edges || [];
        if (edges.length > 0) {
          const storyEdge = edges.find((e) => /story|original|author|writer/i.test(e.role || '')) || edges[0];
          const artEdge = edges.find((e) => /art|illustrator/i.test(e.role || '')) || storyEdge;
          const storyName = storyEdge?.node?.name?.full;
          const artName = artEdge?.node?.name?.full;
          if (storyName && (!entry.author || entry.author === 'Unknown')) {
            entry.author = storyName;
            metadataUpdated++;
            entryChanged = true;
          }
          if (artName && (!entry.artist || entry.artist === 'Unknown')) {
            entry.artist = artName;
            metadataUpdated++;
            entryChanged = true;
          }
        }

        if (entryChanged) {
          changedSlugs.add(toSlug(entry));
        }
      }
    }

    if (i + ANILIST_BATCH_SIZE < uniqueAnilistIds.length) {
      await sleep(ANILIST_DELAY_MS);
    }
  }

  // Stage 2: Open-Access verification + MangaDex UUID Resolution & Chapter Delta Sync
  for (const entry of cappedPool) {
    if (entry.openAccess && oaManifest[entry.id]) {
      const chCount = Array.isArray(oaManifest[entry.id].chapters)
        ? oaManifest[entry.id].chapters.length
        : (entry.readableChapters || 0);
      if (entry.readStatus !== 'open-access' || entry.readableChapters !== chCount) {
        entry.readStatus = 'open-access';
        entry.readableChapters = chCount;
        readableUpdated++;
        changedSlugs.add(toSlug(entry));
      }
      continue;
    }

    if (skipMangadex) continue;

    let entryChanged = false;
    if (!entry.mangadexId) {
      const resolvedId = await lookupMangaDexIdByTitle(entry.title);
      if (resolvedId) {
        entry.mangadexId = resolvedId;
        mangadexIdsResolved++;
        entryChanged = true;
      }
    }

    // Check MangaDex feeds on hot/ongoing entries (or full mode entries with mangadexId)
    const shouldCheckFeed = entry.mangadexId && (
      mode === 'full' ||
      (entry.releaseDay && entry.releaseDay !== 'Archive') ||
      !entry.readStatus ||
      entry.readStatus === 'catalog'
    );

    if (shouldCheckFeed) {
      mangadexChecked++;
      const delta = await fetchMangaDexDelta(entry.mangadexId, mode);
      if (delta) {
        const expected = Math.max(1, Number(entry.totalChapters) || 1);
        let nextStatus = 'catalog';
        if (delta.hostedCount > 0) {
          nextStatus = delta.hostedCount >= 10 || delta.hostedCount >= expected * 0.5 ? 'readable' : 'partial';
        } else if (delta.externalCount > 0) {
          nextStatus = 'external';
        }

        if (
          entry.readStatus !== nextStatus ||
          (entry.readableChapters || 0) !== delta.hostedCount ||
          (entry.externalChapters || 0) !== delta.externalCount ||
          (delta.firstReadableCh && entry.firstReadableCh !== delta.firstReadableCh)
        ) {
          entry.readStatus = nextStatus;
          entry.readableChapters = delta.hostedCount;
          entry.externalChapters = delta.externalCount;
          if (delta.firstReadableCh) entry.firstReadableCh = delta.firstReadableCh;
          entry.syncedAt = nowIso;
          readableUpdated++;
          entryChanged = true;
        }

        if (delta.latestNumericCh > (entry.totalChapters || 0)) {
          entry.totalChapters = delta.latestNumericCh;
          entry.latestChapter = {
            number: delta.latestNumericCh,
            title: delta.latestTitle || `Chapter ${delta.latestNumericCh}`,
            dropTime: delta.latestPublishAt
              ? `Synced ${String(delta.latestPublishAt).slice(0, 10)}`
              : `Synced ${todayIsoDate}`,
          };
          entry.syncedAt = nowIso;
          chaptersUpdated++;
          entryChanged = true;
        }
      }
    }

    if (entryChanged) {
      changedSlugs.add(toSlug(entry));
    }
  }

  const changedList = Array.from(changedSlugs);
  if (!dryRun && changedList.length > 0) {
    saveCatalog(db, loaded.filePath);
    console.log(
      `[Sync] Saved catalog-data.js (${chaptersUpdated} chapters, ${readableUpdated} readable deltas, ${mangadexIdsResolved} UUIDs, ${metadataUpdated} metadata updates across ${changedList.length} series).`
    );

    // Refresh chapter-audit.json summary counters accurately from full db
    try {
      const counts = { 'open-access': 0, readable: 0, partial: 0, external: 0, catalog: 0 };
      let prevItems = {};
      if (fs.existsSync(AUDIT_OUT_PATH)) {
        const prev = JSON.parse(fs.readFileSync(AUDIT_OUT_PATH, 'utf8'));
        if (prev && prev.items) prevItems = prev.items;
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
      fs.writeFileSync(
        AUDIT_OUT_PATH,
        JSON.stringify({ updatedAt: nowIso, summary: counts, total: db.length, items: prevItems }, null, 2) + '\n',
        'utf8'
      );
    } catch (err) {
      console.warn('[Sync] Could not update data/chapter-audit.json:', err.message);
    }
  } else {
    console.log(
      `[Sync] Checked ${anilistChecked} AniList + ${mangadexChecked} MangaDex feeds; ${changedList.length} series needed updates${dryRun ? ' (dry run)' : ''}.`
    );
  }

  const syncLog = {
    timestamp: nowIso,
    mode,
    totalCatalogSize: db.length,
    scopedEntries: cappedPool.length,
    anilistEntriesChecked: anilistChecked,
    mangadexEntriesChecked: mangadexChecked,
    mangadexIdsResolved,
    pipelineStatus: (anilistChecked > 0 || mangadexChecked > 0) ? 'active' : 'offline_or_unchanged',
    distributionEngine: 'AniList-GraphQL+MangaDex-Delta-v5',
    titlesAdded: 0,
    chaptersUpdated,
    readableUpdated,
    metadataUpdated,
    changedSlugs: changedList,
  };

  if (!dryRun) {
    fs.writeFileSync(SYNC_LOG_PATH, JSON.stringify(syncLog, null, 2) + '\n', 'utf8');
    console.log(`[Sync] Wrote sync-log.json (${syncLog.totalCatalogSize} total titles).`);
  }

  return { ok: true, syncLog };
}

if (require.main === module) {
  runMangaSyncBot().then((r) => {
    if (!r || !r.ok) process.exit(1);
  });
}

module.exports = { runMangaSyncBot };
