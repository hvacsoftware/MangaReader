const fs = require('fs');
const path = require('path');
const { ROOT_DIR, loadCatalog, saveCatalog } = require('./catalog-io');

const ROOT = ROOT_DIR;
const OA_PATH = path.join(ROOT, 'data', 'open-access-chapters.json');
const AUDIT_OUT_PATH = path.join(ROOT, 'data', 'chapter-audit.json');

const CONCURRENCY = 4;
const REQUEST_SPACING_MS = 230; // ~4.3 req/s across workers (respects MangaDex 5 req/s limit)

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

let lastReqAt = 0;
async function rateLimitedFetch(url, attempt = 1) {
  const now = Date.now();
  const wait = Math.max(0, lastReqAt + REQUEST_SPACING_MS - now);
  lastReqAt = now + wait;
  if (wait > 0) await sleep(wait);

  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Managaa-CatalogAudit/2.0 (https://www.managaa.website)',
        Accept: 'application/json',
      },
    });
    if (res.status === 429 && attempt <= 4) {
      const retrySec = Math.min(20, parseInt(res.headers.get('retry-after') || '5', 10) || 5);
      await sleep(retrySec * 1000);
      return rateLimitedFetch(url, attempt + 1);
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
  const res = await rateLimitedFetch(
    `https://api.mangadex.org/manga?title=${encodeURIComponent(clean)}&limit=3&order[relevance]=desc`
  );
  const items = res?.data;
  if (!Array.isArray(items) || items.length === 0) return null;
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const target = norm(title);
  const exact = items.find((it) => {
    const en = norm(it.attributes?.title?.en || Object.values(it.attributes?.title || {})[0]);
    return en === target;
  });
  return (exact || items[0])?.id || null;
}

async function inspectMangaDexChapters(mangadexId) {
  const buildUrl = (lang, offset) => {
    const params = new URLSearchParams({ limit: '500', offset: String(offset), 'order[chapter]': 'asc' });
    if (lang) params.append('translatedLanguage[]', lang);
    ['safe', 'suggestive', 'erotica'].forEach((r) => params.append('contentRating[]', r));
    return `https://api.mangadex.org/manga/${encodeURIComponent(mangadexId)}/feed?${params.toString()}`;
  };

  let feed = await rateLimitedFetch(buildUrl('en', 0));
  let langUsed = 'en';
  if (!feed || !Array.isArray(feed.data) || feed.data.length === 0) {
    feed = await rateLimitedFetch(buildUrl(null, 0));
    langUsed = 'all';
  }
  if (!feed || !Array.isArray(feed.data)) {
    return { hostedCount: 0, externalCount: 0, totalFeed: 0, langUsed: 'none', firstReadableCh: null };
  }

  let items = feed.data.slice();
  const total = Number(feed.total) || items.length;
  for (let offset = 500; offset < Math.min(total, 1500); offset += 500) {
    const next = await rateLimitedFetch(buildUrl(langUsed === 'en' ? 'en' : null, offset));
    if (next && Array.isArray(next.data) && next.data.length > 0) {
      items = items.concat(next.data);
    } else {
      break;
    }
  }

  const byChapter = new Map();
  items.forEach((ch, idx) => {
    const a = ch.attributes || {};
    const num = a.chapter != null && a.chapter !== '' ? String(a.chapter) : String(idx + 1);
    const pages = Number(a.pages) || 0;
    const isHosted = pages > 0 && !a.externalUrl;
    const isExt = Boolean(a.externalUrl);
    const prev = byChapter.get(num);
    if (!prev || (isHosted && !prev.isHosted)) {
      byChapter.set(num, { num, isHosted, isExt });
    }
  });

  let hostedCount = 0;
  let externalCount = 0;
  let firstReadableCh = null;
  const sorted = Array.from(byChapter.values()).sort((a, b) => (parseFloat(a.num) || 0) - (parseFloat(b.num) || 0));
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
    langUsed,
    firstReadableCh,
  };
}

async function main() {
  const loaded = loadCatalog();
  const db = loaded.db;
  const oa = fs.existsSync(OA_PATH) ? JSON.parse(fs.readFileSync(OA_PATH, 'utf8')) : {};

  // Support resuming from partial audit file if interrupted
  let existingAudit = {};
  if (fs.existsSync(AUDIT_OUT_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(AUDIT_OUT_PATH, 'utf8'));
      if (prev && prev.items) existingAudit = prev.items;
    } catch {}
  }

  const results = { ...existingAudit };
  let cursor = 0;
  let processed = 0;

  async function worker() {
    while (cursor < db.length) {
      const idx = cursor++;
      const entry = db[idx];

      if (entry.openAccess && oa[entry.id]) {
        const chCount = Array.isArray(oa[entry.id].chapters) ? oa[entry.id].chapters.length : 0;
        results[entry.id] = {
          id: entry.id,
          title: entry.title,
          readStatus: 'open-access',
          readableChapters: chCount,
          externalChapters: 0,
          firstReadableCh: oa[entry.id].chapters?.[0]?.number ? String(oa[entry.id].chapters[0].number) : '1',
        };
      } else if (!results[entry.id]) {
        if (!entry.mangadexId) {
          const foundId = await lookupMangaDexIdByTitle(entry.title);
          if (foundId) entry.mangadexId = foundId;
        }
        if (entry.mangadexId) {
          const info = await inspectMangaDexChapters(entry.mangadexId);
          let readStatus = 'catalog';
          if (info.hostedCount > 0) {
            const expected = Math.max(1, Number(entry.totalChapters) || 1);
            readStatus = info.hostedCount >= 10 || info.hostedCount >= expected * 0.5 ? 'readable' : 'partial';
          } else if (info.externalCount > 0) {
            readStatus = 'external';
          }
          results[entry.id] = {
            id: entry.id,
            title: entry.title,
            mangadexId: entry.mangadexId,
            readStatus,
            readableChapters: info.hostedCount,
            externalChapters: info.externalCount,
            totalFeed: info.totalFeed,
            firstReadableCh: info.firstReadableCh,
          };
        } else {
          results[entry.id] = {
            id: entry.id,
            title: entry.title,
            readStatus: 'catalog',
            readableChapters: 0,
            externalChapters: 0,
            firstReadableCh: null,
          };
        }
      }

      processed++;
      if (processed % 50 === 0 || processed === db.length) {
        fs.writeFileSync(AUDIT_OUT_PATH, JSON.stringify({ updatedAt: new Date().toISOString(), items: results }, null, 2));
        console.log(`[Audit] Progress: ${processed}/${db.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Apply audit metadata onto MANGA_DATABASE in app.js
  const counts = { 'open-access': 0, readable: 0, partial: 0, external: 0, catalog: 0 };
  for (const entry of db) {
    const r = results[entry.id];
    if (r) {
      if (r.mangadexId && !entry.mangadexId) entry.mangadexId = r.mangadexId;
      entry.readStatus = r.readStatus;
      entry.readableChapters = r.readableChapters;
      entry.externalChapters = r.externalChapters;
      if (r.firstReadableCh) entry.firstReadableCh = r.firstReadableCh;
      counts[r.readStatus] = (counts[r.readStatus] || 0) + 1;
    }
  }

  fs.writeFileSync(
    AUDIT_OUT_PATH,
    JSON.stringify({ updatedAt: new Date().toISOString(), summary: counts, total: db.length, items: results }, null, 2)
  );

  saveCatalog(db, loaded.filePath);
  console.log('[Audit] COMPLETE! Summary:', JSON.stringify(counts));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
