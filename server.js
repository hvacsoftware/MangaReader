const express = require('express');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;

app.use(express.json({ limit: '2mb' }));

// Defensive headers compatible with AI Studio iframe preview
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Block access to internal config/backend directories and hidden files (except .well-known)
app.use((req, res, next) => {
  const p = req.path;
  if (p.startsWith('/.well-known/')) return next();
  if (/^\/(\.(env|git|htaccess)|backend\/|scripts\/)/i.test(p)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
});

// Load catalog metadata from app.js + open-access-chapters.json into memory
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

function loadCatalog() {
  try {
    const appJs = fs.readFileSync(path.join(ROOT_DIR, 'app.js'), 'utf8');
    const match = appJs.match(/const MANGA_DATABASE = (\[[\s\S]*?\n\]);/);
    if (!match) return [];
    const list = vm.runInNewContext(match[1]);
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.map((m) => {
      let s = m.slug || slugify(m.title) || String(m.id || '').toLowerCase();
      if (seen.has(s)) {
        const suffix = String(m.id || '').replace(/^mv-(?:al-)?/, '');
        s = suffix ? `${s}-${suffix}` : `${s}-${seen.size + 1}`;
      }
      seen.add(s);
      return { ...m, slug: s };
    });
  } catch (err) {
    console.warn('[Server] Failed to parse MANGA_DATABASE from app.js:', err.message);
    return [];
  }
}

function loadOpenAccessChapters() {
  try {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'data', 'open-access-chapters.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const CATALOG = loadCatalog();
const OPEN_ACCESS_CHAPTERS = loadOpenAccessChapters();

// In-memory state stubs (replaces MySQL database from PHP backend)
const usersByEmail = new Map();
const usersById = new Map();
const readingProgressByUser = new Map();
const bookmarksByUser = new Map();
let nextUserId = 1;

const FALLBACK_TOKEN_SECRET = crypto.randomBytes(32).toString('hex');
function getTokenSecret() {
  return process.env.JWT_SECRET || FALLBACK_TOKEN_SECRET;
}

function issueAuthToken(userId, role = 'user') {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, role, exp: Math.floor(Date.now() / 1000) + 30 * 86400 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function requireAuthUserId(req, res) {
  const auth = req.headers.authorization || '';
  const m = auth.match(/^Bearer\s+([A-Za-z0-9\-_]+)\.([A-Za-z0-9\-_]+)$/);
  if (!m) {
    res.status(401).json({ success: false, error: 'Unauthorized: Missing Bearer token' });
    return null;
  }
  const expected = crypto.createHmac('sha256', getTokenSecret()).update(m[1]).digest('base64url');
  if (m[2].length !== expected.length || !crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(expected))) {
    res.status(401).json({ success: false, error: 'Unauthorized: Invalid token signature' });
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
    if (!data || !data.sub || (data.exp || 0) < Math.floor(Date.now() / 1000)) {
      res.status(401).json({ success: false, error: 'Unauthorized: Token expired' });
      return null;
    }
    return Number(data.sub);
  } catch {
    res.status(401).json({ success: false, error: 'Unauthorized: Invalid token' });
    return null;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

function toApiMangaShape(m, idx) {
  return {
    id: idx + 1,
    slug: m.slug || m.id,
    title: m.title,
    original_title: m.altTitle || null,
    synopsis: m.synopsis || null,
    author: m.author || null,
    artist: m.artist || null,
    demographic: m.demographic || 'Unknown',
    content_type: m.type || 'Manga',
    original_language: m.language || 'ja',
    publication_status: m.releaseDay && m.releaseDay !== 'Archive' ? 'ongoing' : 'completed',
    reading_direction: m.type === 'Manhwa' || m.type === 'Manhua' ? 'ttb' : 'rtl',
    cover_url: m.coverUrl || null,
    mangadex_id: m.mangadexId || null,
    anilist_id: m.anilistId || null,
    trailer_id: m.trailerUrl || null,
    release_day: m.releaseDay || 'Archive',
    is_featured: Boolean(m.isFeatured),
    rating: m.rating || 4.5,
    total_chapters: m.totalChapters || 1,
    is_commercially_verified: m.openAccess ? 1 : 0,
  };
}

// ==========================================================================
// API v1 Router (Migrated from backend/public/index.php)
// ==========================================================================
const api = express.Router();

api.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'MangaVerse Content Automation Engine (MCAE)',
    db: 'in-memory',
    manga_count: CATALOG.length,
    timestamp: new Date().toISOString(),
    version: '2.0.0',
  });
});

api.get('/openapi.json', (req, res) => {
  res.json({
    openapi: '3.0.3',
    info: {
      title: 'MangaVerse REST API',
      version: '2.0.0',
      description: 'Official API contract for MangaVerse web & mobile platforms.',
    },
    paths: {
      '/v1/health': { get: { summary: 'System health probe' } },
      '/v1/manga': { get: { summary: 'Catalog query' } },
      '/v1/manga/{slug}/chapters': { get: { summary: 'Chapter list for series' } },
      '/v1/genres': { get: { summary: 'Genre list' } },
      '/v1/languages': { get: { summary: 'Supported languages' } },
      '/v1/auth/register': { post: { summary: 'User registration' } },
      '/v1/auth/login': { post: { summary: 'User login' } },
      '/v1/user/progress': { get: { summary: 'Fetch reading progress' }, post: { summary: 'Sync reading progress' } },
      '/v1/user/bookmarks': { get: { summary: 'Fetch bookmarks' }, post: { summary: 'Toggle bookmark' } },
    },
  });
});

api.get('/genres', (req, res) => {
  const genreSet = new Set();
  CATALOG.forEach((m) => (m.genres || []).forEach((g) => genreSet.add(g)));
  const genres = Array.from(genreSet)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ slug: slugify(name), name }));
  res.json({ success: true, genres });
});

api.get('/languages', (req, res) => {
  res.json({
    success: true,
    languages: [
      { code: 'en', name: 'English' },
      { code: 'ja', name: 'Japanese (日本語)' },
      { code: 'ko', name: 'Korean (한국어)' },
      { code: 'zh', name: 'Chinese (中文)' },
    ],
  });
});

api.get('/manga', (req, res) => {
  const limit = Math.min(Math.max(1, parseInt(req.query.limit || '24', 10) || 24), 200);
  const offset = Math.max(0, parseInt(req.query.offset || '0', 10) || 0);
  const search = String(req.query.q || req.query.search || '').trim().toLowerCase();
  const type = String(req.query.type || '').trim();
  const genre = String(req.query.genre || '').trim().toLowerCase();

  let list = CATALOG;
  if (search) {
    list = list.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(search) ||
        (m.synopsis || '').toLowerCase().includes(search) ||
        (m.author || '').toLowerCase().includes(search)
    );
  }
  if (type && type !== 'All') {
    list = list.filter((m) => m.type === type);
  }
  if (genre) {
    list = list.filter((m) => Array.isArray(m.genres) && m.genres.some((g) => g.toLowerCase() === genre));
  }

  const sliced = list.slice(offset, offset + limit).map(toApiMangaShape);
  res.json({
    success: true,
    count: sliced.length,
    limit,
    offset,
    manga: sliced,
  });
});

// In-memory TTL caches for live MangaDex/AniList data
const chaptersCache = new Map();
const pagesCache = new Map();
const detailsCache = new Map();

function getCached(cache, key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(cache, key, data, ttlMs) {
  if (cache.size > 500) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Managaa-Reader/2.0 (https://www.managaa.website)',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(tid);
  }
}

async function fetchMangaDexFeedPage(mangadexId, offset, langFilter) {
  const params = new URLSearchParams({
    limit: '500',
    offset: String(offset),
    'order[chapter]': 'asc',
  });
  if (langFilter) params.append('translatedLanguage[]', langFilter);
  ['safe', 'suggestive', 'erotica'].forEach((r) => params.append('contentRating[]', r));
  params.append('includes[]', 'scanlation_group');
  return fetchJsonWithTimeout(`https://api.mangadex.org/manga/${encodeURIComponent(mangadexId)}/feed?${params.toString()}`);
}

async function fetchMangaDexChapters(mangadexId) {
  const cached = getCached(chaptersCache, mangadexId);
  if (cached) return cached;

  let rawItems = [];
  let first = await fetchMangaDexFeedPage(mangadexId, 0, 'en');
  if (!first || !Array.isArray(first.data) || first.data.length === 0) {
    first = await fetchMangaDexFeedPage(mangadexId, 0, null);
  }
  if (first && Array.isArray(first.data)) {
    rawItems = rawItems.concat(first.data);
    const total = Number(first.total) || rawItems.length;
    const langUsed = first.data.some((d) => d?.attributes?.translatedLanguage === 'en') ? 'en' : null;
    for (let offset = 500; offset < Math.min(total, 1500); offset += 500) {
      const next = await fetchMangaDexFeedPage(mangadexId, offset, langUsed);
      if (next && Array.isArray(next.data) && next.data.length > 0) {
        rawItems = rawItems.concat(next.data);
      } else {
        break;
      }
    }
  }

  if (rawItems.length === 0) return [];

  // Deduplicate by chapter number: prefer readable hosted pages over external links, English over others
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

  const result = Array.from(byChapterNum.values())
    .sort((a, b) => (parseFloat(a.chapter_number) || 0) - (parseFloat(b.chapter_number) || 0))
    .map(({ _score, ...rest }) => rest);

  setCached(chaptersCache, mangadexId, result, 15 * 60 * 1000);
  return result;
}

async function fetchLiveSeriesDetails(manga) {
  const cacheKey = manga.slug || manga.id;
  const cached = getCached(detailsCache, cacheKey);
  if (cached) return cached;

  let enriched = {
    slug: manga.slug,
    title: manga.title,
    altTitle: manga.altTitle || null,
    synopsis: manga.synopsis || null,
    author: manga.author || null,
    artist: manga.artist || null,
    genres: Array.isArray(manga.genres) ? manga.genres : [],
    rating: manga.rating || 4.5,
    totalChapters: manga.totalChapters || 1,
    releaseDay: manga.releaseDay || 'Archive',
    coverUrl: manga.coverUrl || null,
    anilistId: manga.anilistId || null,
    mangadexId: manga.mangadexId || null,
  };

  if (manga.anilistId) {
    const query = `query ($id: Int) { Media(id: $id, type: MANGA) { status chapters meanScore description(asHtml: false) genres coverImage { extraLarge large } staff(perPage: 5, sort: RELEVANCE) { edges { role node { name { full } } } } } }`;
    const gqlRes = await fetchJsonWithTimeout('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { id: manga.anilistId } }),
    });
    const media = gqlRes?.data?.Media;
    if (media) {
      if (Number.isInteger(media.chapters) && media.chapters > (enriched.totalChapters || 0)) {
        enriched.totalChapters = media.chapters;
      }
      if (media.status === 'FINISHED') enriched.releaseDay = 'Archive';
      if (Number.isInteger(media.meanScore) && media.meanScore > 0) {
        enriched.rating = Math.max(1.0, Math.min(5.0, Number((media.meanScore / 20).toFixed(2))));
      }
      if (media.description) {
        enriched.synopsis = media.description
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/\((?:Source|Written by):[^)]+\)/gi, '')
          .replace(/\s+/g, ' ')
          .trim();
      }
      if (Array.isArray(media.genres) && media.genres.length > 0) {
        enriched.genres = media.genres;
      }
      const cover = media.coverImage?.extraLarge || media.coverImage?.large;
      if (cover) enriched.coverUrl = cover;
      const edges = media.staff?.edges || [];
      if (edges.length > 0) {
        const story = edges.find((e) => /story|original|author|writer/i.test(e.role || '')) || edges[0];
        const art = edges.find((e) => /art|illustrator/i.test(e.role || '')) || story;
        if (story?.node?.name?.full) enriched.author = story.node.name.full;
        if (art?.node?.name?.full) enriched.artist = art.node.name.full;
      }
    }
  }

  if (manga.mangadexId && (!enriched.synopsis || enriched.synopsis.endsWith('...') || !enriched.author || enriched.author === 'Unknown')) {
    const mdRes = await fetchJsonWithTimeout(
      `https://api.mangadex.org/manga/${encodeURIComponent(manga.mangadexId)}?includes[]=author&includes[]=artist`
    );
    const md = mdRes?.data;
    if (md?.attributes) {
      const descEn = md.attributes.description?.en;
      if (descEn && (!enriched.synopsis || enriched.synopsis.endsWith('...'))) {
        enriched.synopsis = descEn.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
      }
      if (md.attributes.lastChapter && Number(md.attributes.lastChapter) > (enriched.totalChapters || 0)) {
        enriched.totalChapters = Math.ceil(Number(md.attributes.lastChapter));
      }
    }
    if (Array.isArray(md?.relationships)) {
      const authorRel = md.relationships.find((r) => r.type === 'author' && r.attributes?.name);
      const artistRel = md.relationships.find((r) => r.type === 'artist' && r.attributes?.name);
      if (authorRel && (!enriched.author || enriched.author === 'Unknown')) enriched.author = authorRel.attributes.name;
      if (artistRel && (!enriched.artist || enriched.artist === 'Unknown')) enriched.artist = artistRel.attributes.name;
    }
  }

  setCached(detailsCache, cacheKey, enriched, 30 * 60 * 1000);
  return enriched;
}

api.get('/manga/:id/details', async (req, res) => {
  const key = decodeURIComponent(req.params.id || '').trim();
  const manga = CATALOG.find((m, idx) => m.id === key || m.slug === key || String(idx + 1) === key);
  if (!manga) {
    return res.status(404).json({ success: false, error: 'Manga not found' });
  }
  const details = await fetchLiveSeriesDetails(manga);
  res.json({ success: true, details });
});

api.get('/manga/:id/chapters', async (req, res) => {
  const key = decodeURIComponent(req.params.id || '').trim();
  const manga = CATALOG.find((m, idx) => m.id === key || m.slug === key || String(idx + 1) === key);
  if (!manga) {
    return res.status(404).json({ success: false, error: 'Manga not found' });
  }

  const oa = OPEN_ACCESS_CHAPTERS[manga.id];
  if (oa && Array.isArray(oa.chapters)) {
    const chapters = oa.chapters.map((c, idx) => ({
      id: `oa-ch-${c.number || idx + 1}`,
      chapter_number: String(c.number || idx + 1),
      chapter_title: c.title || `Chapter ${c.number || idx + 1}`,
      volume_number: String(Math.ceil((Number(c.number) || idx + 1) / 10)),
      language_code: 'en',
      publish_at: manga.syncedAt || null,
      status: 'published',
      page_count: Array.isArray(c.pages) ? c.pages.length : 0,
      pages: Array.isArray(c.pages) ? c.pages : [],
      external_chapter_id: null,
      external_url: null,
      source: 'open-access',
    }));
    return res.json({ success: true, manga_id: manga.slug || manga.id, source: 'open-access', chapters });
  }

  if (manga.mangadexId) {
    const mdChapters = await fetchMangaDexChapters(manga.mangadexId);
    if (mdChapters.length > 0) {
      return res.json({
        success: true,
        manga_id: manga.slug || manga.id,
        source: 'mangadex',
        chapters: mdChapters,
      });
    }
  }

  const total = Math.max(1, Number(manga.totalChapters) || 1);
  const chapters = Array.from({ length: total }, (_, i) => ({
    id: `catalog-ch-${i + 1}`,
    chapter_number: String(i + 1),
    chapter_title: `Chapter ${i + 1}`,
    volume_number: String(Math.ceil((i + 1) / 15)),
    language_code: 'en',
    publish_at: null,
    status: 'published',
    page_count: 0,
    external_chapter_id: null,
    external_url: null,
    source: 'catalog',
  }));

  res.json({ success: true, manga_id: manga.slug || manga.id, source: 'catalog', chapters });
});

api.post('/auth/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !username || password.length < 8) {
    return res.status(400).json({ success: false, error: 'Valid email, username, and password (8+ chars) required' });
  }
  if (usersByEmail.has(email)) {
    return res.status(409).json({ success: false, error: 'Email already registered' });
  }
  const user = { id: nextUserId++, username, email, passwordHash: hashPassword(password), role: 'user' };
  usersByEmail.set(email, user);
  usersById.set(user.id, user);
  res.status(201).json({ success: true, token: issueAuthToken(user.id, 'user'), user: { id: user.id, username } });
});

api.post('/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = usersByEmail.get(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ success: false, error: 'Invalid credentials' });
  }
  res.json({ success: true, token: issueAuthToken(user.id, user.role), user: { id: user.id, username: user.username } });
});

api.get('/user/progress', (req, res) => {
  const uid = requireAuthUserId(req, res);
  if (uid === null) return;
  const userMap = readingProgressByUser.get(uid) || new Map();
  res.json({ success: true, progress: Array.from(userMap.values()) });
});

api.post('/user/progress', (req, res) => {
  const uid = requireAuthUserId(req, res);
  if (uid === null) return;
  const slug = String(req.body?.slug || '').trim();
  const chapter = Number(req.body?.chapter_number || 1);
  const page = Math.max(1, parseInt(req.body?.page_number || '1', 10) || 1);
  const manga = CATALOG.find((m) => m.slug === slug || m.id === slug);
  if (!manga) return res.status(404).json({ success: false, error: 'Manga not found' });

  if (!readingProgressByUser.has(uid)) readingProgressByUser.set(uid, new Map());
  readingProgressByUser.get(uid).set(manga.slug, {
    slug: manga.slug,
    title: manga.title,
    chapter_number: chapter,
    page_number: page,
    updated_at: new Date().toISOString(),
  });
  res.json({ success: true, slug: manga.slug, chapter_number: chapter, page_number: page });
});

api.get('/user/bookmarks', (req, res) => {
  const uid = requireAuthUserId(req, res);
  if (uid === null) return;
  const set = bookmarksByUser.get(uid) || new Set();
  const bookmarks = Array.from(set)
    .map((slug) => CATALOG.find((m) => m.slug === slug || m.id === slug))
    .filter(Boolean)
    .map((m) => ({ slug: m.slug, title: m.title, cover_url: m.coverUrl || null }));
  res.json({ success: true, bookmarks });
});

api.post('/user/bookmarks', (req, res) => {
  const uid = requireAuthUserId(req, res);
  if (uid === null) return;
  const slug = String(req.body?.slug || '').trim();
  const manga = CATALOG.find((m) => m.slug === slug || m.id === slug);
  if (!manga) return res.status(404).json({ success: false, error: 'Manga not found' });

  if (!bookmarksByUser.has(uid)) bookmarksByUser.set(uid, new Set());
  const set = bookmarksByUser.get(uid);
  if (set.has(manga.slug)) {
    set.delete(manga.slug);
    return res.json({ success: true, bookmarked: false });
  }
  set.add(manga.slug);
  res.json({ success: true, bookmarked: true });
});

api.delete('/user/account', (req, res) => {
  const uid = requireAuthUserId(req, res);
  if (uid === null) return;
  const user = usersById.get(uid);
  if (user) usersByEmail.delete(user.email);
  usersById.delete(uid);
  readingProgressByUser.delete(uid);
  bookmarksByUser.delete(uid);
  res.status(204).end();
});

api.get('/proxy/pages/:chapterId', async (req, res) => {
  const chapterId = String(req.params.chapterId || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(chapterId)) {
    return res.status(400).json({ success: false, error: 'Invalid chapter ID' });
  }

  const cached = getCached(pagesCache, chapterId);
  if (cached) return res.json(cached);

  const data = await fetchJsonWithTimeout(`https://api.mangadex.org/at-home/server/${encodeURIComponent(chapterId)}`);
  if (!data || data.result !== 'ok' || !data.baseUrl || !data.chapter?.hash) {
    return res.status(502).json({ success: false, error: 'Chapter pages unavailable from MangaDex' });
  }

  const baseUrl = String(data.baseUrl).replace(/\/+$/, '');
  const hash = data.chapter.hash;
  const files = Array.isArray(data.chapter.data) && data.chapter.data.length > 0
    ? data.chapter.data
    : (Array.isArray(data.chapter.dataSaver) ? data.chapter.dataSaver : []);
  const qualityPath = Array.isArray(data.chapter.data) && data.chapter.data.length > 0 ? 'data' : 'data-saver';

  const pages = files.map((file) => `${baseUrl}/${qualityPath}/${hash}/${file}`);
  const dataSaverFiles = Array.isArray(data.chapter.dataSaver) ? data.chapter.dataSaver : files;
  const dataSaverPages = dataSaverFiles.map((file) => `${baseUrl}/data-saver/${hash}/${file}`);
  const proxiedPages = pages.map((u) => `/api/v1/proxy/image?url=${encodeURIComponent(u)}`);

  const payload = {
    success: true,
    chapterId,
    pages,
    dataSaverPages,
    proxiedPages,
    pageCount: pages.length,
  };
  setCached(pagesCache, chapterId, payload, 10 * 60 * 1000);
  res.json(payload);
});

api.get('/proxy/image', async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Invalid image URL' });
  }
  const allowedHosts = /(\.mangadex\.network$|^uploads\.mangadex\.org$|^iiif\.archive\.org$|^www\.peppercarrot\.com$|^s4\.anilist\.co$|^commons\.wikimedia\.org$|^upload\.wikimedia\.org$)/i;
  if (parsed.protocol !== 'https:' || !allowedHosts.test(parsed.hostname)) {
    return res.status(403).json({ error: 'Host not allowlisted' });
  }

  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 12000);
  try {
    const upstream = await fetch(parsed.toString(), {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Managaa-Reader/2.0 (https://www.managaa.website)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: 'Upstream image unavailable' });
    }
    const ct = upstream.headers.get('content-type') || 'image/jpeg';
    if (!ct.startsWith('image/')) {
      return res.status(415).json({ error: 'Unsupported media type' });
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch {
    res.status(502).json({ error: 'Image proxy timeout' });
  } finally {
    clearTimeout(tid);
  }
});

api.all(['/creator/submit', '/creator/upload', '/admin/*'], (req, res) => {
  res.status(501).json({ error: 'Not yet migrated' });
});

api.use((req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found', requested_uri: req.path });
});

app.use('/api/v1', api);

// ==========================================================================
// Static Pages & Clean SEO URLs
// ==========================================================================
const cleanPageRoutes = {
  '/about': 'about.html',
  '/contact': 'contact.html',
  '/dmca': 'dmca.html',
  '/directory': 'directory.html',
  '/privacy': 'privacy.html',
  '/terms': 'terms.html',
};

Object.entries(cleanPageRoutes).forEach(([routePath, fileName]) => {
  app.get(routePath, (req, res) => {
    const filePath = path.join(ROOT_DIR, fileName);
    if (fs.existsSync(filePath)) return res.sendFile(filePath);
    res.sendFile(path.join(ROOT_DIR, 'index.html'));
  });
});

// Clean SEO route for manga series pages (/manga/:slug)
app.get('/manga/:slug', (req, res) => {
  const slug = String(req.params.slug || '').replace(/\.html$/i, '');
  const staticHtml = path.join(ROOT_DIR, 'manga', `${slug}.html`);
  if (fs.existsSync(staticHtml)) {
    return res.sendFile(staticHtml);
  }
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.get('/sitemap.xml', (req, res) => {
  const staticPath = path.join(ROOT_DIR, 'sitemap.xml');
  if (fs.existsSync(staticPath)) return res.sendFile(staticPath);
  const baseUrl = 'https://www.managaa.website';
  const staticPaths = ['/', '/about', '/contact', '/dmca', '/directory', '/privacy', '/terms'];
  const urls = [
    ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc></url>`),
    ...CATALOG.map((m) => `<url><loc>${baseUrl}/manga/${encodeURIComponent(m.slug)}</loc></url>`),
  ];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
});

// Serve static assets from root
app.use(express.static(ROOT_DIR, { extensions: ['html'] }));

// SPA fallback for deep-linked chapter/series routes
app.get(['/manga/*', '/series/*', '/format/*', '/genre/*'], (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`[Managaa] Server running at http://${HOST}:${PORT} (${CATALOG.length} catalog titles loaded)`);
});
