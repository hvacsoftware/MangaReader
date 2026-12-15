/**
 * Managaa Automated Metadata Synchronization Engine
 * Queries the public AniList GraphQL API (graphql.anilist.co) in polite batches
 * of 50 series per request to keep chapter counts, serialization statuses,
 * scores, and cover artwork current without scraping copyrighted media.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const vm = require('vm');

const APP_JS_PATH = path.join(__dirname, 'app.js');
const SYNC_LOG_PATH = path.join(__dirname, 'sync-log.json');
const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const BATCH_SIZE = 50;
const REQUEST_DELAY_MS = 750;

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
          'Accept': 'application/json',
          'User-Agent': 'Managaa-CatalogSync/4.0 (https://www.managaa.website)',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', async () => {
          if (res.statusCode === 429 && attempt <= 3) {
            const retrySec = parseInt(res.headers['retry-after'] || '15', 10);
            console.warn(`[Sync] Rate limited (429). Backing off ${retrySec}s...`);
            await sleep(retrySec * 1000);
            return resolve(await postGraphQL(query, variables, attempt + 1));
          }
          if (res.statusCode !== 200) {
            console.warn(`[Sync] AniList HTTP ${res.statusCode} on attempt ${attempt}`);
            return resolve(null);
          }
          try {
            const parsed = JSON.parse(data);
            resolve(parsed?.data?.Page?.media || null);
          } catch (err) {
            console.warn('[Sync] Invalid JSON from AniList:', err.message);
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', (err) => {
      console.warn('[Sync] Network error:', err.message);
      resolve(null);
    });
    req.write(payload);
    req.end();
  });
}

function loadDatabase(appJsSource) {
  const match = appJsSource.match(/const MANGA_DATABASE = (\[[\s\S]*?\n\]);/);
  if (!match) return null;
  const db = vm.runInNewContext(match[1]);
  return { rawBlock: match[0], db };
}

function toSlug(manga) {
  if (manga.slug) return manga.slug;
  return String(manga.title || manga.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || manga.id;
}

async function runMangaSyncBot(options = {}) {
  console.log('================================================================');
  console.log('       MANAGAA AUTOMATED ANILIST METADATA SYNC ENGINE           ');
  console.log('================================================================\n');

  let appJs = fs.readFileSync(APP_JS_PATH, 'utf8');
  const loaded = loadDatabase(appJs);
  if (!loaded || !Array.isArray(loaded.db)) {
    console.error('[Sync Error] Could not parse MANGA_DATABASE from app.js');
    return { ok: false, error: 'parse_failed' };
  }

  const db = loaded.db;
  const anilistItems = db.filter((m) => Number.isInteger(m.anilistId));
  const idToIndex = new Map();
  anilistItems.forEach((m) => {
    if (!idToIndex.has(m.anilistId)) idToIndex.set(m.anilistId, []);
    idToIndex.get(m.anilistId).push(m);
  });

  const uniqueIds = Array.from(idToIndex.keys());
  const dryRun = options.dryRun || process.argv.includes('--dry-run');
  console.log(`[Sync] Catalog size: ${db.length} (${uniqueIds.length} unique AniList IDs)`);

  let checkedCount = 0;
  let chaptersUpdated = 0;
  let metadataUpdated = 0;
  const changedSlugs = new Set();
  const todayIsoDate = new Date().toISOString().split('T')[0];

  for (let i = 0; i < uniqueIds.length; i += BATCH_SIZE) {
    const batchIds = uniqueIds.slice(i, i + BATCH_SIZE);
    const mediaList = await postGraphQL(ANILIST_BATCH_QUERY, { ids: batchIds });
    if (!mediaList) {
      await sleep(REQUEST_DELAY_MS);
      continue;
    }

    for (const media of mediaList) {
      checkedCount++;
      const matches = idToIndex.get(media.id) || [];
      for (const entry of matches) {
        let entryChanged = false;

        if (Number.isInteger(media.chapters) && media.chapters > (entry.totalChapters || 0)) {
          entry.totalChapters = media.chapters;
          entry.latestChapter = entry.latestChapter || {};
          entry.latestChapter.number = media.chapters;
          entry.latestChapter.title = `Chapter ${media.chapters}`;
          entry.latestChapter.dropTime = `Synced ${todayIsoDate}`;
          entry.syncedAt = new Date().toISOString();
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

    if (i + BATCH_SIZE < uniqueIds.length) {
      await sleep(REQUEST_DELAY_MS);
    }
  }

  const changedList = Array.from(changedSlugs);
  if (!dryRun && changedList.length > 0) {
    const newDbString = 'const MANGA_DATABASE = ' + JSON.stringify(db, null, 2) + ';';
    appJs = appJs.replace(/const MANGA_DATABASE = \[[\s\S]*?\n\];/, () => newDbString);
    fs.writeFileSync(APP_JS_PATH, appJs, 'utf8');
    console.log(`[Sync] Updated app.js (${chaptersUpdated} chapter updates, ${metadataUpdated} metadata updates across ${changedList.length} series).`);
  } else {
    console.log(`[Sync] Checked ${checkedCount} AniList records; ${changedList.length} series needed updates${dryRun ? ' (dry run)' : ''}.`);
  }

  const syncLog = {
    timestamp: new Date().toISOString(),
    totalCatalogSize: db.length,
    anilistEntriesChecked: checkedCount,
    pipelineStatus: checkedCount > 0 ? 'active' : 'offline_or_unchanged',
    distributionEngine: 'AniList-GraphQL-OfficialHub',
    titlesAdded: 0,
    chaptersUpdated,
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
  runMangaSyncBot();
}

module.exports = { runMangaSyncBot };
