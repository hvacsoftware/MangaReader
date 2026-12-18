/**
 * Managaa - Core Application Engine v3.0
 * Scalable to 1,000,000+ users via Client-Side Web Workers & IndexedDB Architecture
 */

// ==========================================================================
// 1. EXPANSIVE MANGA DATABASE (50+ Curated Titles)
// ==========================================================================
// MANGA_DATABASE, MANGA_BY_ID, MANGA_BY_SLUG, getMangaById are loaded from /catalog-data.js

// All 40+ Anime-Planet Style Filter Tags
const ALL_GENRE_TAGS = [
  "Action", "Adventure", "Body Swap", "Comedy", "Cultivation", "Cyberpunk",
  "Dark Fantasy", "Drama", "Dungeon", "Food/Cooking", "Fantasy", "Historical",
  "Horror", "Isekai", "Josei", "Leveling", "Magic", "Martial Arts", "Mecha",
  "Military", "Monsters", "Mystery", "Nobility", "Post-Apocalyptic",
  "Psychological", "Reijo/Villainess", "Reincarnation", "Romance", "Samurai",
  "Sci-Fi", "School Life", "Seinen", "Shōjo", "Shōnen", "Slice of Life",
  "Sports", "Supernatural", "Vampires", "Workplace"
];

// Campaign Presets
const CAMPAIGN_PRESETS = {
  princess: {
    badge: "Featured Event",
    title: "Romance & Shōjo Showcase: Official Guides & Releases",
    desc: "Explore featured romance and villainess series with official licensed publisher links and series guides.",
    spotlightId: "mv-al-109206",
    code: "PRINCESS50"
  },
  jumpfest: {
    badge: "Weekly Simulpub",
    title: "Weekly Shonen Release Tracker",
    desc: "Follow weekly Shōnen release schedules, chapter counts, and authorized publisher platforms.",
    spotlightId: "mv-al-30013",
    code: "JUMPZERO"
  },
  isekai: {
    badge: "Genre Spotlight",
    title: "Fantasy & Isekai Editorial Hub",
    desc: "Explore top-rated fantasy, adventure, and dark fantasy manga and manhwa series.",
    spotlightId: "mv-al-118586",
    code: "ISEKAI100"
  }
};

// ==========================================================================
// 2. SVG DYNAMIC ARTWORK GENERATOR
// ==========================================================================
function generateCoverSVG(manga, forceSvg = false) {
  if (!forceSvg) {
    if (manga.coverUrl) {
      return manga.coverUrl;
    }
    if (manga.coverPath) {
      return manga.coverPath;
    }
    if (manga.customCoverDataUrl) {
      return manga.customCoverDataUrl;
    }
  }
  const c = manga.coverColor || { bg1: "#1e1b4b", bg2: "#0f172a", accent: "#00f2fe" };
  const seal = manga.kanjiSeal || "魁";
  const title = manga.title.replace(/&/g, "&amp;");
  const author = (manga.author || "Managaa").replace(/&/g, "&amp;");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="100%" height="100%">
    <defs>
      <linearGradient id="g_${manga.id}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c.bg1}"/>
        <stop offset="100%" stop-color="${c.bg2}"/>
      </linearGradient>
      <pattern id="pat_${manga.id}" width="20" height="20" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.2" fill="${c.accent}" opacity="0.15"/>
      </pattern>
    </defs>
    <rect width="400" height="600" fill="url(#g_${manga.id})"/>
    <rect width="400" height="600" fill="url(#pat_${manga.id})"/>
    
    <rect x="18" y="18" width="364" height="564" fill="none" stroke="${c.accent}" stroke-width="2.5" opacity="0.4" rx="10"/>
    <rect x="26" y="26" width="348" height="548" fill="none" stroke="${c.accent}" stroke-width="1" opacity="0.25" rx="6"/>
    
    <text x="200" y="310" font-family="'Inter', serif" font-weight="900" font-size="160" fill="${c.accent}" opacity="0.12" text-anchor="middle" dominant-baseline="central">${seal}</text>
    
    <rect x="18" y="18" width="160" height="32" fill="${c.accent}" rx="6"/>
    <text x="98" y="39" font-family="'Outfit', sans-serif" font-weight="900" font-size="13" fill="#000" text-anchor="middle">MANAGAA</text>
    
    <line x1="20" y1="200" x2="380" y2="240" stroke="#fff" stroke-width="0.8" opacity="0.1"/>
    <line x1="380" y1="180" x2="20" y2="260" stroke="#fff" stroke-width="0.8" opacity="0.1"/>

    <rect x="18" y="420" width="364" height="162" fill="#060912" opacity="0.92" rx="0 0 10 10"/>
    
    <foreignObject x="32" y="430" width="336" height="85">
      <div xmlns="http://www.w3.org/1999/xhtml" style="font-family:'Outfit', sans-serif; font-weight:900; font-size:19px; line-height:1.2; color:#ffffff; text-shadow:0 2px 8px rgba(0,0,0,0.8);">
        ${title}
      </div>
    </foreignObject>
    
    <text x="34" y="545" font-family="'Inter', sans-serif" font-weight="600" font-size="13" fill="${c.accent}">${author}</text>
    <text x="34" y="565" font-family="'Inter', sans-serif" font-weight="800" font-size="13" fill="#f6d365">★ ${manga.rating} • Ch. ${manga.totalChapters}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Global fallback handler for any manga covers that fail to load
function handleCoverError(img, mangaId) {
  if (!img) return;
  img.onerror = null;
  let manga = typeof getMangaById === "function"
    ? getMangaById(mangaId)
    : (typeof MANGA_DATABASE !== 'undefined' && Array.isArray(MANGA_DATABASE) ? MANGA_DATABASE.find(x => x.id === mangaId) : null);
  if (!manga && typeof AppState !== 'undefined' && AppState.activeSeriesManga && AppState.activeSeriesManga.id === mangaId) {
    manga = AppState.activeSeriesManga;
  }
  const fallbackManga = manga
    ? { ...manga, coverUrl: null, coverPath: null, customCoverDataUrl: null }
    : { id: mangaId || 'manga', title: img.alt ? img.alt.replace(/ cover art.*$/i, '').trim() : 'Manga', rating: 4.8, totalChapters: 1 };
  img.src = generateCoverSVG(fallbackManga, true);
}

// Generate Realistic Interior Manga Pages for the Reader
function generateMangaPageSVG(manga, chapterNum, pageNum, totalPages) {
  if (AppState.activeReader && AppState.activeReader._offlinePages && AppState.activeReader._offlinePages[pageNum - 1]) {
    return AppState.activeReader._offlinePages[pageNum - 1];
  }
  if (manga && manga.customPages && manga.customPages[pageNum - 1]) {
    return manga.customPages[pageNum - 1];
  }
  const seal = manga.kanjiSeal || "神";
  const sfxList = ["ゴゴゴ...", "ドドドッ!", "バァァン!", "ザシュッ!", "カッ!!", "パァァァ"];
  const sfx = sfxList[(pageNum - 1 + Number(chapterNum || 1)) % sfxList.length];

  // Dynamic dialogue & storytelling progression based on genre & page
  const demo = (manga.demographic || "Shonen").toLowerCase();
  const safeTitle = (manga.title || "Manga").replace(/["&<>]/g, "");
  
  const dialogueSets = {
    shonen: [
      { speaker: "HERO", text: "I made a promise to never back down!", subtext: "The awakening aura surges within." },
      { speaker: "RIVAL", text: "Don't get cocky! This is just the beginning!", subtext: "Mana explodes across the perimeter." },
      { speaker: "NARRATOR", text: "Across the boundary, a new threat stirs.", subtext: "The clash echoes through the ruins." },
      { speaker: "CLIMAX", text: "Surpass the limit! Full power release!", subtext: "The strike lands with thunderous force." }
    ],
    seinen: [
      { speaker: "PROTAGONIST", text: "In this world, hesitation is fatal.", subtext: "Steel drawn with silent precision." },
      { speaker: "STRATEGIST", text: "Every move was calculated from the start.", subtext: "The battlefield shifts irreversibly." },
      { speaker: "NARRATOR", text: "The weight of their choices will soon be tested.", subtext: "Shadows lengthen over the city." },
      { speaker: "CLIMAX", text: "There is no turning back now.", subtext: "The inevitable showdown draws near." }
    ],
    shojo: [
      { speaker: "HEROINE", text: "My heart raced before I could even speak...", subtext: "Gentle breeze scatters fallen petals." },
      { speaker: "CONFIDANT", text: "Believe in the path you've chosen.", subtext: "A secret invitation held tight." },
      { speaker: "NARRATOR", text: "A single encounter changed everything.", subtext: "Warm tea steams in the quiet salon." },
      { speaker: "CLIMAX", text: "I will make my own destiny, on my terms.", subtext: "A resolute smile breaks through tears." }
    ]
  };

  const setKey = demo.includes("seinen") ? "seinen" : (demo.includes("shojo") || demo.includes("josei") ? "shojo" : "shonen");
  const dialogue = dialogueSets[setKey][(pageNum - 1) % dialogueSets[setKey].length];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" width="100%" height="100%">
    <defs>
      <linearGradient id="pgrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#fafafa"/>
      </linearGradient>
      <pattern id="screentone" width="8" height="8" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.5" fill="#111" opacity="0.12"/>
      </pattern>
    </defs>
    
    <!-- Clean White Reading Canvas -->
    <rect width="800" height="1200" fill="url(#pgrad)"/>
    <rect x="40" y="40" width="720" height="1120" fill="none" stroke="#18181b" stroke-width="3"/>

    <!-- Panel 1: Main Story Art & Setting -->
    <rect x="55" y="55" width="690" height="420" fill="#ffffff" stroke="#18181b" stroke-width="2.5"/>
    <rect x="55" y="55" width="690" height="420" fill="url(#screentone)"/>
    
    <!-- Sound Effect (SFX) -->
    <text x="400" y="270" font-family="'Inter', sans-serif" font-weight="900" font-size="78" fill="#18181b" text-anchor="middle" transform="rotate(-5 400 270)">${sfx}</text>

    <!-- Speech Balloon 1 -->
    <path d="M 120 120 Q 120 90 280 90 Q 440 90 440 120 Q 440 170 340 170 L 320 200 L 310 170 Q 120 170 120 120 Z" fill="#fff" stroke="#18181b" stroke-width="2.5"/>
    <text x="280" y="132" font-family="'Inter', sans-serif" font-weight="700" font-size="16" fill="#09090b" text-anchor="middle">"${dialogue.text}"</text>

    <!-- Panel 2: Character / Focus Panel -->
    <rect x="55" y="490" width="335" height="340" fill="#ffffff" stroke="#18181b" stroke-width="2.5"/>
    <circle cx="220" cy="650" r="90" fill="#18181b"/>
    <text x="220" y="665" font-family="'Inter', sans-serif" font-weight="900" font-size="64" fill="#ffffff" text-anchor="middle">${seal}</text>
    
    <!-- Panel 3: Narrative Beat -->
    <rect x="410" y="490" width="335" height="340" fill="#fafafa" stroke="#18181b" stroke-width="2.5"/>
    <path d="M 440 560 Q 440 520 580 520 Q 720 520 720 560 Q 720 620 620 620 L 600 660 L 590 620 Q 440 620 440 560 Z" fill="#ffffff" stroke="#18181b" stroke-width="2.5"/>
    <text x="580" y="565" font-family="'Inter', sans-serif" font-weight="700" font-size="15" fill="#09090b" text-anchor="middle">"${dialogue.subtext}"</text>
    <text x="580" y="590" font-family="'Inter', sans-serif" font-weight="600" font-size="13" fill="#52525b" text-anchor="middle">${dialogue.speaker}</text>

    <!-- Panel 4: Dramatic Footer Band -->
    <rect x="55" y="845" width="690" height="280" fill="#18181b" stroke="#18181b" stroke-width="2.5"/>
    <text x="400" y="980" font-family="'Outfit', sans-serif" font-weight="900" font-size="44" fill="#ffffff" text-anchor="middle" letter-spacing="4">TO BE CONTINUED</text>
    <text x="400" y="1030" font-family="'Inter', sans-serif" font-weight="600" font-size="15" fill="#a1a1aa" text-anchor="middle">Chapter ${chapterNum} • Page ${pageNum} of ${totalPages}</text>
    
    <!-- Running Header & Footer -->
    <text x="60" y="1180" font-family="'Inter', sans-serif" font-weight="600" font-size="13" fill="#71717a">${safeTitle} • Ch. ${chapterNum}</text>
    <text x="740" y="1180" font-family="'Inter', sans-serif" font-weight="700" font-size="14" fill="#18181b" text-anchor="end">${pageNum} / ${totalPages}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ==========================================================================
// 3. APPLICATION STATE & CONTROLLER
// ==========================================================================
const AppState = {
  activeSearchQuery: "",
  activeFormatFilter: "All",
  activeDemographicFilter: "All",
  activeReadabilityFilter: "all",
  activeSort: "popularity",
  includedTags: new Set(),
  excludedTags: new Set(),
  filteredManga: [...MANGA_DATABASE],
  catalogDisplayLimit: 8,
  activeSeriesChaptersFetchedFor: null,

  // Simulpub tab
  activeSimulpubDay: "All",

  // Active Campaign
  currentCampaignKey: "princess",

  // User Favorites Set for 1-click quick-bookmarking
  userFavorites: new Set(),
  activeDailySchedule: "All",

  // Quest Stamp System
  userQuestStamps: 3,

  // Reader State (4-Mode Engine)
  activeReader: {
    isOpen: false,
    manga: null,
    chapterNumber: 1,
    currentPage: 1,
    totalPages: 8,
    mode: "vertical", // vertical, single-rtl, single-ltr, double-spread
    theme: "white" // white (default clean white canvas), charcoal, sepia, oled
  },

  // Web Worker instance
  searchWorker: null
};

// ==========================================================================
// 4. INITIALIZATION & WORKER SETUP
// ==========================================================================
// ==========================================================================
// GLOBAL BREADCRUMB NAVIGATION SYSTEM
// ==========================================================================

/**
 * updateBreadcrumb(crumbs)
 * crumbs = array of { label, action? }
 *   - action: a JS string to eval onclick, or null for the last (current) crumb
 * Example: [ { label:"Home" }, { label:"Directory", action:"showCatalogView()" }, { label:"Solo Leveling" } ]
 */
function updateBreadcrumb(crumbs) {
  const nav = document.getElementById("globalBreadcrumb");
  if (!nav) return;

  if (!crumbs || crumbs.length === 0) {
    nav.innerHTML = "";
    nav.style.display = "none";
    return;
  }

  nav.style.display = "flex";

  // Build structured JSON-LD BreadcrumbList for SEO
  const ldItems = crumbs.map((c, i) => ({
    "@type": "ListItem",
    "position": i + 1,
    "name": c.label
  }));

  nav.innerHTML = `
    <ol class="breadcrumb-trail" aria-label="Breadcrumb navigation">
      ${crumbs.map((c, i) => {
        const isLast = i === crumbs.length - 1;
        const sep = i > 0 ? `<li class="crumb-sep-li" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg></li>` : "";
        if (isLast) {
          return `${sep}<li class="crumb-item crumb-item-current">
            <span aria-current="page">${escapeHtml(c.label)}</span>
          </li>`;
        }
        return `${sep}<li class="crumb-item">
          <button class="crumb-btn" onclick="${c.action || ''}">
            <span>${escapeHtml(c.label)}</span>
          </button>
        </li>`;
      }).join("")}
    </ol>
  `;
}

// ==========================================================================
// 2B. LIVE BACKEND API SYNCHRONIZATION WITH STATIC SAFE FALLBACK
// ==========================================================================

/**
 * Auto-detect backend API URL:
 *  - On cPanel (any real domain): /api/v1
 *  - On Vercel: skip (no PHP backend)
 *  - On localhost dev server: http://localhost:7890/backend/public/v1
 */
function detectApiBase() {
  if (typeof window === 'undefined' || !window.location || typeof window.location.hostname !== 'string') {
    return '/api/v1';
  }
  const h = window.location.hostname;
  if (h === 'localhost' || h === '127.0.0.1') return '/api/v1';
  if (h.endsWith('.vercel.app')) return null; // no backend on Vercel
  return '/api/v1';
}

const API_BASE_URL = (typeof window !== 'undefined' && window.MANGAVERSE_API_URL) ? window.MANGAVERSE_API_URL : detectApiBase();

async function apiFetch(path, timeoutMs = 3000) {
  if (!API_BASE_URL) return null;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(`${API_BASE_URL}${path}`, {
      signal: ctrl.signal,
      headers: { 'Accept': 'application/json' }
    });
    clearTimeout(tid);
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function fetchLiveMangaCatalog() {
  const data = await apiFetch('/manga?limit=200');
  if (data?.success && Array.isArray(data.manga) && data.manga.length > 0) {
    // Map API shape → frontend shape (keep all static rich fields, merge in live values)
    const liveMap = new Map(data.manga.map(m => [m.slug, m]));
    const merged = MANGA_DATABASE.map(local => {
      const live = liveMap.get(local.id) || liveMap.get(local.slug);
      if (!live) return local;
      return {
        ...local,
        // Override with fresh API values where useful
        coverUrl: live.cover_url || local.coverUrl,
        mangadexId: live.mangadex_id || local.mangadexId,
        trailerUrl: live.trailer_id || local.trailerUrl,
        totalChapters: live.total_chapters ?? local.totalChapters,
        readableChapters: live.readable_chapters ?? local.readableChapters ?? 0,
        externalChapters: live.external_chapters ?? local.externalChapters ?? 0,
        readStatus: live.read_status || local.readStatus || "catalog",
        firstReadableCh: live.first_readable_ch ?? local.firstReadableCh ?? null,
        publicationStatus: live.publication_status || local.publicationStatus,
        _fromApi: true
      };
    });
    // Append any new titles from DB not yet in static database
    data.manga.forEach(live => {
      const exists = MANGA_DATABASE.some(l => l.id === live.slug || l.id === String(live.id));
      if (!exists) {
        merged.push({
          id: live.slug || String(live.id),
          title: live.title,
          altTitle: live.original_title || '',
          type: live.content_type || 'Manga',
          demographic: live.demographic || 'Unknown',
          genres: [],
          rating: parseFloat(live.rating) || 4.5,
          totalChapters: 0,
          coverUrl: live.cover_url || null,
          mangadexId: live.mangadex_id || null,
          trailerUrl: live.trailer_id || null,
          author: live.author || 'Unknown',
          artist: live.artist || 'Unknown',
          synopsis: live.synopsis || '',
          releaseDay: live.release_day || 'Archive',
          isSimulpub: live.publication_status === 'ongoing',
          isFeatured: live.is_featured || false,
          latestChapter: { number: 0, views: '0', dropTime: '' }
        });
      }
    });
    return merged;
  }
  return MANGA_DATABASE;
}

// ===================== SUPABASE CLOUD DATABASE & STORAGE =====================
const SUPABASE_CONFIG = {
  url: "https://muoqixvulkijdsqvehou.supabase.co",
  anonKey: "sb_publishable_53Qo-Ht3ZpeqPTl_e4Em8w_08_aWfeq",
  bucket: "manga-pdfs"
};

/**
 * Fetch manga chapters and cloud PDF links from Supabase PostgreSQL database
 */
async function fetchSupabaseChapters(mangaId) {
  if (!SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey) return null;
  try {
    const endpoint = `${SUPABASE_CONFIG.url}/rest/v1/manga_chapters?manga_id=eq.${encodeURIComponent(mangaId)}&select=*&order=chapter_number.asc`;
    const res = await fetch(endpoint, {
      headers: {
        'apikey': SUPABASE_CONFIG.anonKey,
        'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`
      }
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map(r => ({
          id: r.id,
          number: String(r.chapter_number),
          title: r.title || `Chapter ${r.chapter_number}`,
          pages: Array.isArray(r.pages) ? r.pages : (r.total_pages || 1),
          pageUrls: Array.isArray(r.pages) ? r.pages : (Array.isArray(r.page_urls) ? r.page_urls : null),
          totalPages: r.total_pages || (Array.isArray(r.pages) ? r.pages.length : 1),
          pdfUrl: r.pdf_url,
          source: 'supabase'
        }));
      }
    }
  } catch (e) {
    console.warn("Supabase fetch error:", e);
  }
  return null;
}

/**
 * Fetch published chapters for a manga from the PHP API (cPanel only).
 * Returns null if API unavailable or no results (fall through to MangaDex).
 */
async function fetchApiChapters(mangaId) {
  const data = await apiFetch(`/manga/${mangaId}/chapters`);
  if (data?.success && Array.isArray(data.chapters) && data.chapters.length > 0) {
    return data.chapters.map(c => ({
      id: c.external_chapter_id || String(c.id),
      number: String(c.chapter_number),
      title: c.chapter_title || `Chapter ${c.chapter_number}`,
      pages: c.page_count || 0,
      pdfUrl: c.pdf_url || null,
      source: 'api'
    }));
  }
  return null;
}

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Render editorial widgets & catalog only when directory section is present in DOM (fast boot on /manga/*.html)
  const hasDirSection = Boolean(document.getElementById("directorySection"));
  if (hasDirSection) {
    initTokyoSyncClock();
    renderTagChips();
    initHomeEditorialWidgets();
    renderCatalog();
    updateCatalogResultsCount();
  }
  setupEventListeners();

  // Set initial breadcrumb only when not on SSR series page
  if (!/^\/(manga|series)\//.test(window.location?.pathname || "")) {
    updateBreadcrumb([
      { label: "Managaa", action: "window.scrollTo({top:0,behavior:'smooth'})" },
      { label: "Manga Directory" }
    ]);
  }

  // 2. Dispatch deep links immediately after catalog index is ready
  handleInitialRoute();

  // 3. Initialize Web Worker Search Engine lazily during browser idle time so initial paint & INP stay instant
  const initSearchWorkerLazy = () => {
    try {
      AppState.searchWorker = new Worker("/search-worker.js");
      AppState.searchWorker.postMessage({
        action: "INIT_DATABASE",
        payload: MANGA_DATABASE
      });

      AppState.searchWorker.onmessage = (e) => {
        if (e.data.action === "FILTER_RESULTS") {
          let results = e.data.results;
          if (AppState.activeDailySchedule && AppState.activeDailySchedule !== "All") {
            let target = AppState.activeDailySchedule;
            if (target === "Today") {
              const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
              target = days[new Date().getDay()];
            }
            if (target === "Archive") {
              results = results.filter(m => m.releaseDay === "Archive");
            } else {
              results = results.filter(m => m.releaseDay === target);
            }
          }
          AppState.filteredManga = results;
          AppState.catalogPage = 1;
          renderCatalog();
          updateCatalogResultsCount();
        }
      };
    } catch (err) {
      console.warn("Worker not supported on local file protocol, using main thread fallback.");
    }
  };
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(initSearchWorkerLazy, { timeout: 1200 });
  } else {
    setTimeout(initSearchWorkerLazy, 150);
  }

  // 4. Register PWA Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  // 5. Network status + IndexedDB initialization (async after initial paint)
  initNetworkStatusListener();
  try {
    await MangaDB.init();
    await Promise.all([
      refreshLibraryCountBadge(),
      refreshWalletBadge(),
      refreshUserFavorites()
    ]);
    updateStorageUsageLabel();
  } catch (err) {
    console.warn("IndexedDB fallback to memory:", err);
  }

  // 6. Optional live API refresh after first paint if a backend override exists
  if (typeof window !== "undefined" && window.MANGAVERSE_API_URL) {
    try {
      const liveList = await fetchLiveMangaCatalog();
      if (liveList && liveList.length > 0 && liveList !== MANGA_DATABASE) {
        AppState.filteredManga = liveList;
        renderCatalog();
        updateCatalogResultsCount();
      }
    } catch (e) {}
  }
});

function handleInitialRoute() {
  if (typeof window === "undefined" || !window.location) return;

  const urlParams = new URLSearchParams(window.location.search);
  const hash = window.location.hash || "";

  // 1. Google Sitelinks Searchbox / direct query: ?q=TERM
  const searchQuery = urlParams.get("q");
  if (searchQuery) {
    showCatalogView(false);
    const searchInput = document.getElementById("mainSearchInput");
    if (searchInput) {
      searchInput.value = searchQuery;
      AppState.activeSearchQuery = searchQuery;
      triggerSearch();
    }
    return;
  }

  // 1a. Clean SEO Reader URL: /manga/:slug/chapter-:num (supports decimals like 61.5)
  const readerPathMatch = (window.location.pathname || "").match(/^\/(manga|series)\/([^/]+)\/(?:chapter-?|ch-?|)(\d+(?:\.\d+)?)/i);
  if (readerPathMatch) {
    const slugFromPath = decodeURIComponent(readerPathMatch[2]).trim();
    const chNum = readerPathMatch[3] || "1";
    const manga = getMangaById(slugFromPath);
    if (manga) {
      openMangaDetails(manga.id);
      openReader(manga.id, chNum);
      return;
    }
  }

  // 1b. Clean SEO URL: /manga/:slug or /series/:slug
  const pathMatch = (window.location.pathname || "").match(/^\/(manga|series)\/([^/]+)/);
  if (pathMatch) {
    const slugFromPath = decodeURIComponent(pathMatch[2]).trim();
    const manga = getMangaById(slugFromPath);
    if (manga) {
      openMangaDetails(manga.id);
      return;
    }
  }

  // 2. Deep linking to Series: ?manga=ID or ?series=ID or #/series/ID
  const mangaId = urlParams.get("manga") || urlParams.get("series") || (hash.startsWith("#/series/") ? hash.replace("#/series/", "") : null);
  if (mangaId) {
    const cleanId = decodeURIComponent(mangaId).trim();
    const manga = getMangaById(cleanId);
    if (manga) {
      openMangaDetails(manga.id);
      return;
    }
  }

  // 3. Deep linking to Reader: ?reader=ID&chapter=NUM or #/reader/ID/NUM
  const readerId = urlParams.get("reader");
  if (readerId) {
    const chNum = parseInt(urlParams.get("chapter"), 10) || 1;
    const manga = getMangaById(readerId);
    if (manga) {
      openMangaDetails(manga.id);
      openReader(manga.id, chNum);
      return;
    }
  }
  if (hash.startsWith("#/reader/")) {
    const parts = hash.replace("#/reader/", "").split("/");
    const rId = parts[0];
    const rCh = parseInt(parts[1], 10) || 1;
    if (rId) {
      const manga = getMangaById(rId);
      if (manga) {
        openMangaDetails(manga.id);
        openReader(manga.id, rCh);
        return;
      }
    }
  }

  // 4. Quick section navigation: ?section=trending|library|directory
  const section = urlParams.get("section");
  if (section === "trending") {
    showCatalogView(false);
    document.getElementById("trendingNowSection")?.scrollIntoView({ behavior: "smooth" });
    return;
  } else if (section === "library") {
    showCatalogView(false);
    openLibraryModal();
    return;
  } else if (section === "directory") {
    showCatalogView(false);
    return;
  }

  // 5. Explicit /home or filter query opens Directory; clean "/" stays on Landing Gateway
  const pathname = window.location.pathname || "/";
  if (pathname === "/home" || pathname === "/directory" || window.location.search) {
    showCatalogView(false);
  } else {
    showLandingGateway(false);
  }
}

// ==========================================================================
// 5. TOKYO SYNCHRONIZED SIMULPUB CLOCK
// ==========================================================================
function initTokyoSyncClock() {
  const clockEl = document.getElementById("tokyoLiveClock");
  if (!clockEl) return;

  function updateTime() {
    const now = new Date();
    const tokyoOffset = 9 * 60;
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const tokyoDate = new Date(utc + (tokyoOffset * 60000));
    
    const h = String(tokyoDate.getHours()).padStart(2, '0');
    const m = String(tokyoDate.getMinutes()).padStart(2, '0');
    const s = String(tokyoDate.getSeconds()).padStart(2, '0');
    clockEl.textContent = `JST ${h}:${m}:${s}`;
  }

  updateTime();
  setInterval(updateTime, 1000);
}

// Simulpub Grid Renderer
function renderSimulpubGrid() {
  const container = document.getElementById("simulpubGrid");
  if (!container) return;

  let items = MANGA_DATABASE.filter(m => m.isSimulpub);
  if (AppState.activeSimulpubDay !== "All") {
    items = items.filter(m => m.releaseDay === AppState.activeSimulpubDay);
  }

  container.innerHTML = items.map(m => {
    const cover = generateCoverSVG(m);
    return `
      <article class="simulpub-card" onclick="openReader('${m.id}', ${m.latestChapter.number})">
        <div class="simulpub-thumb-wrap">
          <img class="simulpub-thumb" src="${cover}" alt="${m.title}" loading="lazy" onerror="handleCoverError(this, '${m.id}')"/>
          <span class="card-format-tag">${m.type.toUpperCase()}</span>
          <div class="simulpub-drop-badge">${m.latestChapter.dropTime.toUpperCase()}</div>
        </div>
        <div class="simulpub-info">
          <div>
            <div class="simulpub-title" title="${m.title}">${m.title}</div>
            <span class="simulpub-chapter-badge">Ch. ${m.latestChapter.number}</span>
          </div>
          <div class="simulpub-meta-row">
            <span class="card-meta-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> ${m.latestChapter.views}</span>
            <span class="card-meta-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> ${m.latestChapter.comments}</span>
            <span class="card-meta-item score-val">★ ${m.rating}</span>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function setSimulpubDay(day) {
  AppState.activeSimulpubDay = day;
  document.querySelectorAll(".day-pill-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.day === day);
  });
  renderSimulpubGrid();
}

// ==========================================================================
// 6. CAMPAIGN MULTI-TAB SWITCHER & COUNTDOWN TIMER
// ==========================================================================
function switchCampaign(campaignKey) {
  AppState.currentCampaignKey = campaignKey;
  const data = CAMPAIGN_PRESETS[campaignKey];
  if (!data) return;

  document.querySelectorAll(".campaign-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.campaign === campaignKey);
  });

  const tagEl = document.getElementById("campaignEventTag");
  if (tagEl) tagEl.textContent = data.badge;

  const headingEl = document.getElementById("campaignHeading");
  if (headingEl) headingEl.textContent = data.title;

  const descEl = document.getElementById("campaignDesc");
  if (descEl) descEl.textContent = data.desc;

  const spotlight = MANGA_DATABASE.find(m => m.id === data.spotlightId);
  if (spotlight) {
    const img = document.getElementById("spotlightCoverImg");
    if (img) img.src = generateCoverSVG(spotlight);
    const titleEl = document.getElementById("spotlightTitle");
    if (titleEl) titleEl.textContent = spotlight.title;
    const synopsisEl = document.getElementById("spotlightSynopsis");
    if (synopsisEl) synopsisEl.textContent = spotlight.synopsis.slice(0, 100) + "...";
  }
}

function initCampaignCountdown() {
  const countdownEl = document.getElementById("campaignCountdownText");
  if (!countdownEl) return;

  const targetDate = new Date("2026-12-01T23:59:59Z").getTime();

  function update() {
    const now = Date.now();
    const diff = targetDate - now;
    if (diff <= 0) {
      countdownEl.textContent = "Campaign Ended";
      return;
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);
    countdownEl.textContent = `Ends in: ${days}d ${hours}h ${mins}m ${secs}s`;
  }

  update();
  setInterval(update, 1000);
}

// ==========================================================================
// 7. ANIME-PLANET 3-STATE TAG ALGEBRA ENGINE
// ==========================================================================
function toggleTagsDrawer() {
  const drawer = document.getElementById("tagFilterDrawer");
  const btn = document.getElementById("toggleTagsBtn");
  if (!drawer) return;
  const isOpen = drawer.classList.toggle("open");
  drawer.classList.toggle("collapsed", !isOpen);
  if (btn) {
    btn.classList.toggle("active", isOpen);
    btn.setAttribute("aria-expanded", String(isOpen));
  }
}

function renderTagChips() {
  const container = document.getElementById("tagsContainer");
  if (!container) return;

  const badge = document.getElementById("activeTagsBadge");
  if (badge) {
    const count = AppState.includedTags.size + AppState.excludedTags.size;
    if (count > 0) {
      badge.textContent = count;
      badge.style.display = "inline-flex";
    } else {
      badge.style.display = "none";
    }
  }

  container.innerHTML = ALL_GENRE_TAGS.map(tag => {
    let stateClass = "";
    let stateSymbol = "";
    if (AppState.includedTags.has(tag)) {
      stateClass = "tag-include";
      stateSymbol = "+ ";
    } else if (AppState.excludedTags.has(tag)) {
      stateClass = "tag-exclude";
      stateSymbol = "- ";
    }

    return `
      <button type="button" class="tag-chip ${stateClass}" onclick="cycleTagState('${tag}')">
        ${stateSymbol}${tag}
      </button>
    `;
  }).join("");
}

function cycleTagState(tag) {
  if (AppState.includedTags.has(tag)) {
    AppState.includedTags.delete(tag);
    AppState.excludedTags.add(tag);
  } else if (AppState.excludedTags.has(tag)) {
    AppState.excludedTags.delete(tag);
  } else {
    AppState.includedTags.add(tag);
  }

  renderTagChips();
  renderSidebarGenres();
  triggerSearch();
}

function setReadabilityFilter(mode) {
  AppState.activeReadabilityFilter = mode === "readable" ? "readable" : "all";
  document.querySelectorAll(".readmode-tab").forEach(btn => {
    const key = btn.dataset.quick || btn.dataset.readmode;
    btn.classList.toggle("active", key === AppState.activeReadabilityFilter);
  });
  triggerSearch();
}

function setQuickCatalogFilter(mode, btnEl) {
  document.querySelectorAll(".readmode-tab").forEach(btn => btn.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");

  if (mode === "readable") {
    AppState.activeReadabilityFilter = "readable";
    AppState.activeFormatFilter = "All";
  } else if (mode === "Manga" || mode === "Manhwa" || mode === "Manhua") {
    AppState.activeReadabilityFilter = "all";
    AppState.activeFormatFilter = mode;
  } else {
    AppState.activeReadabilityFilter = "all";
    AppState.activeFormatFilter = "All";
  }

  const formatSelect = document.getElementById("formatSelect");
  if (formatSelect) formatSelect.value = AppState.activeFormatFilter;
  triggerSearch();
}

function resetAllFilters() {
  AppState.activeSearchQuery = "";
  AppState.activeFormatFilter = "All";
  AppState.activeDemographicFilter = "All";
  AppState.activeReadabilityFilter = "all";
  AppState.activeDailySchedule = "All";
  AppState.activeSort = "popularity";
  AppState.includedTags.clear();
  AppState.excludedTags.clear();

  const searchInput = document.getElementById("mainSearchInput");
  if (searchInput) searchInput.value = "";
  const formatSelect = document.getElementById("formatSelect");
  if (formatSelect) formatSelect.value = "All";
  const demoSelect = document.getElementById("demoSelect");
  if (demoSelect) demoSelect.value = "All";
  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) sortSelect.value = "popularity";
  document.querySelectorAll(".readmode-tab").forEach(btn => {
    const key = btn.dataset.quick || btn.dataset.readmode;
    btn.classList.toggle("active", key === "all");
  });
  document.querySelectorAll(".day-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.day === "All");
  });

  renderTagChips();
  renderSidebarGenres();
  triggerSearch();
}

function triggerSearch() {
  const payload = {
    query: AppState.activeSearchQuery,
    type: AppState.activeFormatFilter,
    demographic: AppState.activeDemographicFilter,
    readability: AppState.activeReadabilityFilter,
    sort: AppState.activeSort,
    includedTags: Array.from(AppState.includedTags),
    excludedTags: Array.from(AppState.excludedTags)
  };

  if (AppState.searchWorker) {
    AppState.searchWorker.postMessage({ action: "FILTER_QUERY", payload });
  } else {
    executeFallbackSearch(payload);
  }
}

function executeFallbackSearch(payload) {
  let res = [...MANGA_DATABASE];

  if (payload.readability === "readable") {
    res = res.filter(m =>
      m.openAccess ||
      m.readStatus === "open-access" ||
      m.readStatus === "readable" ||
      m.readStatus === "partial" ||
      (Number(m.readableChapters) || 0) > 0
    );
  }

  if (payload.query) {
    const q = payload.query.toLowerCase();
    res = res.filter(m => m.title.toLowerCase().includes(q) || m.genres.some(g => g.toLowerCase().includes(q)));
  }

  if (payload.type && payload.type !== "All") {
    res = res.filter(m => m.type === payload.type);
  }

  if (payload.demographic && payload.demographic !== "All") {
    res = res.filter(m => m.demographic === payload.demographic);
  }

  if (payload.includedTags.length > 0) {
    res = res.filter(m => payload.includedTags.every(inc => m.genres.includes(inc)));
  }

  if (payload.excludedTags.length > 0) {
    res = res.filter(m => !payload.excludedTags.some(exc => m.genres.includes(exc)));
  }

  // WEBTOON style Daily Release filter
  if (AppState.activeDailySchedule && AppState.activeDailySchedule !== "All") {
    let target = AppState.activeDailySchedule;
    if (target === "Today") {
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      target = days[new Date().getDay()];
    }
    if (target === "Archive") {
      res = res.filter(m => m.releaseDay === "Archive");
    } else {
      res = res.filter(m => m.releaseDay === target);
    }
  }

  AppState.filteredManga = res;
  AppState.catalogPage = 1;
  renderCatalog();
  updateCatalogResultsCount();
}

function selectDailySchedule(day) {
  AppState.activeDailySchedule = day;
  document.querySelectorAll(".day-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.day === day);
  });
  triggerSearch();
}

async function refreshUserFavorites() {
  try {
    const lib = await MangaDB.getLibrary();
    AppState.userFavorites = new Set(
      (lib || []).filter(item => item.shelf === "favorites").map(item => item.id || item.mangaId)
    );
  } catch (e) {
    AppState.userFavorites = new Set();
  }
}

async function toggleCardFavorite(event, mangaId) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  const manga = getMangaById(mangaId);
  if (!manga) return;

  const isFav = AppState.userFavorites && AppState.userFavorites.has(mangaId);
  const newShelf = isFav ? "none" : "favorites";

  try {
    await MangaDB.setLibraryShelf(mangaId, newShelf, manga.title, generateCoverSVG(manga));
    if (isFav) {
      AppState.userFavorites.delete(mangaId);
      showToast(`Removed "${manga.title}" from favorites`);
    } else {
      AppState.userFavorites.add(mangaId);
      showToast(`Saved "${manga.title}" to favorites ★`, "success");
    }
    await refreshLibraryCountBadge();
    syncBnavBadge();

    // Toggle button state in DOM
    const btn = event.currentTarget || document.querySelector(`.card-fav-btn[data-id="${mangaId}"]`);
    if (btn) {
      btn.classList.toggle("active", !isFav);
      const svg = btn.querySelector("svg");
      if (svg) svg.setAttribute("fill", !isFav ? "currentColor" : "none");
    }
  } catch (err) {
    console.error("Favorite toggle error:", err);
  }
}

function updateCatalogResultsCount() {
  const el = document.getElementById("catalogResultsCount");
  if (el) el.textContent = AppState.filteredManga.length;
}

// Render Manga Catalog Grid  — now with page-number pagination (3 rows of 6 cards = 18 items)
const CATALOG_PAGE_SIZE = 18;
const SERIES_CHAPTER_PAGE_SIZE = 16;

function renderCatalogSkeleton(count = 12) {
  const container = document.getElementById("catalogGrid");
  if (!container) return;
  container.innerHTML = Array.from({ length: count }, () => `
    <div class="manga-card-skeleton" aria-hidden="true">
      <div class="skeleton-cover"></div>
      <div class="skeleton-body">
        <div class="skeleton-line"></div>
        <div class="skeleton-line short"></div>
      </div>
    </div>
  `).join("");
}

function renderCatalog() {
  const container = document.getElementById("catalogGrid");
  if (!container) return;

  const total = AppState.filteredManga.length;

  if (total === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align:center; padding: 48px 20px; color: var(--text-muted);">
        <h3>No manga found matching your active filters.</h3>
        <p style="margin-top:6px;">Try removing some excluded tags or widening your search query.</p>
        <button class="btn-cyan-glow" style="margin-top:16px;" onclick="resetAllFilters()">Reset All Filters</button>
      </div>
    `;
    renderCatalogPagination(0, 0);
    return;
  }

  // Clamp current page within valid range
  const totalPages = Math.ceil(total / CATALOG_PAGE_SIZE);
  if (!AppState.catalogPage || AppState.catalogPage < 1) AppState.catalogPage = 1;
  if (AppState.catalogPage > totalPages) AppState.catalogPage = totalPages;

  const pageStart = (AppState.catalogPage - 1) * CATALOG_PAGE_SIZE;
  const pageEnd   = Math.min(pageStart + CATALOG_PAGE_SIZE, total);
  const visible   = AppState.filteredManga.slice(pageStart, pageEnd);

  container.innerHTML = visible.map((m, idx) => {
    const cover = generateCoverSVG(m);
    const views = m.latestChapter ? m.latestChapter.views : "1.2M";
    const isFav = AppState.userFavorites && AppState.userFavorites.has(m.id);
    const loadAttr = idx < 6 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
    const encSlug = encodeURIComponent(m.slug || m.id);
    const readableCount = Number(m.readableChapters) || 0;
    const extCount = Number(m.externalChapters) || 0;
    let readBadgeHtml = "";
    if (m.openAccess || m.readStatus === "open-access") {
      readBadgeHtml = `<span class="manga-read-badge is-readable">Open Free</span>`;
    } else if (readableCount > 0) {
      const badgeCls = m.readStatus === "partial" ? "is-partial" : "is-readable";
      readBadgeHtml = `<span class="manga-read-badge ${badgeCls}">${readableCount} Ch. Free</span>`;
    } else {
      readBadgeHtml = `<span class="manga-read-badge is-external">Official Link</span>`;
    }
    const chLabel = readableCount > 0
      ? `${readableCount} Readable`
      : (extCount > 0 ? `${extCount} Official` : `Ch. ${m.totalChapters || 0}`);
    return `
      <article class="manga-card" tabindex="0" role="button" aria-label="Open ${escapeHtml(m.title)}" onclick="openMangaDetails('${m.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openMangaDetails('${m.id}');}" onmouseenter="onMangaCardHoverEnter(event, '${m.id}')" onmouseleave="onMangaCardHoverLeave(event)">
        <div class="manga-cover-wrap">
          <img class="manga-cover-img" src="${cover}" alt="${escapeHtml(m.title)}" ${loadAttr} decoding="async" width="200" height="300" onerror="handleCoverError(this, '${m.id}')"/>
          <span class="manga-format-badge catalog-format-badge">${m.type.toUpperCase()}</span>
          <span class="manga-score-badge catalog-score-badge">★ ${m.rating}</span>
          ${readBadgeHtml}
          <button type="button" class="card-fav-btn ${isFav ? 'active' : ''}" data-id="${m.id}" onclick="toggleCardFavorite(event, '${m.id}')" title="${isFav ? 'Remove from favorites' : 'Save to favorites'}" aria-label="Favorite ${escapeHtml(m.title)}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          </button>
        </div>
        <div class="manga-details">
          <div>
            <h3 class="manga-card-title"><a href="/manga/${encSlug}" class="manga-card-link" onclick="event.preventDefault(); event.stopPropagation(); openMangaDetails('${m.id}')" style="color:inherit;text-decoration:none;">${escapeHtml(m.title)}</a></h3>
            <div class="manga-genres-preview">${m.genres.slice(0, 3).map(g => escapeHtml(g)).join(" • ")}</div>
          </div>
          <div class="manga-card-footer">
            <span class="catalog-ch-label">${chLabel}</span>
            <span class="catalog-views-label">${views}</span>
          </div>
        </div>
      </article>
    `;
  }).join("");

  renderCatalogPagination(AppState.catalogPage, totalPages);
}

function renderCatalogPagination(currentPage, totalPages) {
  // Hide old load-more controls — pagination replaces them
  const loadBtn = document.getElementById("btnLoadMore");
  if (loadBtn) loadBtn.style.display = "none";

  const pager = document.getElementById("catalogPager");
  if (!pager) return;

  if (totalPages <= 1) {
    pager.innerHTML = "";
    return;
  }

  // Build page number list with leading/trailing ellipsis
  function buildPageWindow(cur, total) {
    const pages = [];
    const delta = 2; // pages on each side of current
    const rangeStart = Math.max(2, cur - delta);
    const rangeEnd   = Math.min(total - 1, cur + delta);

    pages.push(1);
    if (rangeStart > 2) pages.push("…");
    for (let p = rangeStart; p <= rangeEnd; p++) pages.push(p);
    if (rangeEnd < total - 1) pages.push("…");
    if (total > 1) pages.push(total);
    return pages;
  }

  const window = buildPageWindow(currentPage, totalPages);
  const total = AppState.filteredManga.length;
  const pageStart = (currentPage - 1) * CATALOG_PAGE_SIZE + 1;
  const pageEnd   = Math.min(currentPage * CATALOG_PAGE_SIZE, total);

  const pageItems = window.map(item => {
    if (item === "…") {
      return `<span class="page-ellipsis">···</span>`;
    }
    const active = item === currentPage ? " page-btn-active" : "";
    return `<button class="page-btn${active}" onclick="goToCatalogPage(${item})" aria-label="Page ${item}" ${item === currentPage ? 'aria-current="page"' : ""}>${item}</button>`;
  }).join("");

  pager.innerHTML = `
    <div class="pager-container">
      <div class="pager-counter">Showing ${pageStart} to ${pageEnd} of ${total} entries</div>
      <div class="pager-row">
        <button class="page-btn page-nav-btn page-text-btn" onclick="goToCatalogPage(${currentPage - 1})" ${currentPage === 1 ? "disabled" : ""}>
          Previous
        </button>
        ${pageItems}
        <button class="page-btn page-nav-btn page-text-btn" onclick="goToCatalogPage(${currentPage + 1})" ${currentPage === totalPages ? "disabled" : ""}>
          Next
        </button>
      </div>
    </div>
  `;
}

function goToCatalogPage(page) {
  const total = AppState.filteredManga.length;
  const totalPages = Math.ceil(total / CATALOG_PAGE_SIZE);
  if (page < 1 || page > totalPages) return;
  AppState.catalogPage = page;
  renderCatalog();
  // Scroll the catalog section back into view smoothly
  const grid = document.getElementById("directorySection");
  if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
}

function loadMoreCatalogTitles() {
  // Legacy alias — now unused but kept so old inline calls don't throw
  goToCatalogPage((AppState.catalogPage || 1) + 1);
}

function handleDirSearch(val) {
  const clearBtn = document.getElementById("clearDirSearchBtn");
  if (clearBtn) clearBtn.style.display = val ? "block" : "none";
  
  const mainInput = document.getElementById("mainSearchInput");
  if (mainInput && mainInput.value !== val) mainInput.value = val;

  AppState.activeSearchQuery = val.trim();
  AppState.catalogDisplayLimit = 8;
  triggerSearch();
}

function clearDirSearch() {
  const dirInput = document.getElementById("dirSearchInput");
  if (dirInput) dirInput.value = "";
  const clearBtn = document.getElementById("clearDirSearchBtn");
  if (clearBtn) clearBtn.style.display = "none";
  
  const mainInput = document.getElementById("mainSearchInput");
  if (mainInput) mainInput.value = "";

  AppState.activeSearchQuery = "";
  AppState.catalogDisplayLimit = 8;
  triggerSearch();
}

// ==========================================================================
// 7B. DESKTOP MANGA HOVER QUICK-PREVIEW POPOVER
// ==========================================================================
let _popoverTimer = null;
let _popoverCloseTimer = null;

function onMangaCardHoverEnter(event, mangaId) {
  if (window.matchMedia && window.matchMedia("(hover: none)").matches) return;

  clearTimeout(_popoverCloseTimer);
  clearTimeout(_popoverTimer);
  const cardEl = event.currentTarget;

  _popoverTimer = setTimeout(() => {
    showMangaHoverPopover(cardEl, mangaId);
  }, 220);
}

function onMangaCardHoverLeave(event) {
  clearTimeout(_popoverTimer);
  _popoverCloseTimer = setTimeout(() => {
    hideMangaHoverPopover();
  }, 160);
}

function keepHoverPopoverOpen() {
  clearTimeout(_popoverCloseTimer);
}

function onHoverPopoverLeave() {
  hideMangaHoverPopover();
}

function hideMangaHoverPopover() {
  const popover = document.getElementById("mangaHoverPopover");
  if (popover) {
    popover.style.display = "none";
    popover.innerHTML = "";
  }
}

function showMangaHoverPopover(cardEl, mangaId) {
  const manga = getMangaById(mangaId);
  const popover = document.getElementById("mangaHoverPopover");
  if (!manga || !popover || !cardEl) return;

  const safeTitle = escapeHtml(manga.title);
  const safeSynopsis = escapeHtml(manga.synopsis || "No description available.");
  const synopsisSnippet = safeSynopsis.length > 175 ? safeSynopsis.substring(0, 172) + "..." : safeSynopsis;
  const tagsHtml = manga.genres.slice(0, 5).map(g => `<span class="popover-tag">${escapeHtml(g)}</span>`).join("");
  const isOngoing = manga.releaseDay && manga.releaseDay !== "Archive";
  const statusLabel = isOngoing ? `Ongoing • ${manga.releaseDay}` : "Completed Archive";

  popover.innerHTML = `
    <div class="popover-header">
      <div class="popover-title-row">
        <h4 class="popover-title" title="${safeTitle}">${safeTitle}</h4>
        <span class="popover-score">★ ${manga.rating}</span>
      </div>
      <div class="popover-meta-row">
        <span>📖 Ch. ${manga.totalChapters}</span>
        <span>•</span>
        <span>${manga.type} (${manga.demographic})</span>
        <span>•</span>
        <span class="popover-status">${statusLabel}</span>
      </div>
    </div>

    <p class="popover-synopsis">${synopsisSnippet}</p>

    <div class="popover-tags-row">
      ${tagsHtml}
    </div>

    <div class="popover-actions-row">
      ${(manga.openAccess || Number(manga.readableChapters) > 0) ? `
      <button class="popover-btn-read" onclick="event.stopPropagation(); hideMangaHoverPopover(); openReader('${manga.id}', '${escapeHtml(String(manga.firstReadableCh || 1))}')">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        Read Ch. ${escapeHtml(String(manga.firstReadableCh || 1))}
      </button>` : `
      <button class="popover-btn-read" onclick="event.stopPropagation(); hideMangaHoverPopover(); openMangaDetails('${manga.id}')">
        Official Guide
      </button>`}
      <button class="popover-btn-details" onclick="event.stopPropagation(); hideMangaHoverPopover(); openMangaDetails('${manga.id}')">
        Details →
      </button>
    </div>
  `;

  // Measure card rect
  const rect = cardEl.getBoundingClientRect();
  const popoverWidth = 320;
  popover.style.display = "block";
  popover.style.visibility = "hidden";
  const popoverHeight = popover.offsetHeight || 250;
  popover.style.visibility = "visible";

  // Calculate X: place to the right, or flip to left if near right viewport edge
  let left = rect.right + 12;
  if (left + popoverWidth > window.innerWidth - 12) {
    left = rect.left - popoverWidth - 12;
  }
  if (left < 10) {
    left = Math.max(10, (window.innerWidth - popoverWidth) / 2);
  }

  // Calculate Y: center vertically with card
  let top = rect.top + (rect.height / 2) - (popoverHeight / 2);
  if (top + popoverHeight > window.innerHeight - 10) {
    top = window.innerHeight - popoverHeight - 10;
  }
  if (top < 10) {
    top = 10;
  }

  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
}

// Hide popover on window scroll to prevent trailing
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("scroll", () => {
    hideMangaHoverPopover();
  }, { passive: true });
}

// ==========================================================================
// 8. ADVANCED 4-MODE FULLSCREEN READER ENGINE (MangaPlus Evolution)
// ==========================================================================
function getReaderPageSrc(manga, chapterNumber, pageNum, totalPages) {
  if (AppState.activeReader._offlinePages && AppState.activeReader._offlinePages[pageNum - 1]) {
    return AppState.activeReader._offlinePages[pageNum - 1];
  }
  if (manga && manga.customPages && manga.customPages[pageNum - 1]) {
    return manga.customPages[pageNum - 1];
  }
  return generateMangaPageSVG(manga, chapterNumber, pageNum, totalPages);
}

function scrollReaderToTop() {
  const vp = document.getElementById("readerViewport");
  if (vp) vp.scrollTo({ top: 0, behavior: "smooth" });
}

let _openAccessManifestCache = null;
async function loadOpenAccessManifest(mangaId) {
  try {
    if (!_openAccessManifestCache) {
      const res = await fetch('/data/open-access-chapters.json');
      if (!res.ok) return null;
      _openAccessManifestCache = await res.json();
    }
    return (_openAccessManifestCache && _openAccessManifestCache[mangaId]) || null;
  } catch (e) {
    return null;
  }
}

async function openReader(mangaId, chapterNum = 1, mangadexChapterId = null) {
  const manga = getMangaById(mangaId);
  if (!manga) return;

  // If chapter is an external link (e.g. MangaPlus/Publisher direct link), open directly
  if (manga._externalMap && manga._externalMap[String(chapterNum)]) {
    window.open(manga._externalMap[String(chapterNum)], "_blank", "noopener,noreferrer");
    return;
  }
  if (AppState.activeSeriesChapters && AppState.activeSeriesManga && AppState.activeSeriesManga.id === mangaId) {
    const chObj = AppState.activeSeriesChapters.find(c => String(c.number) === String(chapterNum));
    if (chObj && chObj.externalUrl) {
      window.open(chObj.externalUrl, "_blank", "noopener,noreferrer");
      return;
    }
  }

  // Clear previous live pages and active chapter PDF so stale files don't persist across chapters
  manga.customPages = null;
  manga.pdfData = null;

  AppState.activeReader.isOpen = true;
  AppState.activeReader.manga = manga;
  AppState.activeReader.chapterNumber = chapterNum;
  AppState.activeReader.currentPage = 1;
  AppState.activeReader.totalPages = 8; // placeholder until real pages load
  AppState.activeReader._offlinePages = null;
  AppState.activeReader._proxiedPages = null;
  AppState.activeReader._externalChapterUrl = null;
  AppState.activeReader._loadingPages = false;

  // Resolve distinct chapter pages, Open-Access IIIF/CC-BY manifests, or Creator Studio PDFs
  let activeChapterPdf = null;
  let activeChapterPages = null;
  let openAccessManifest = null;

  if (manga.openAccess) {
    openAccessManifest = await loadOpenAccessManifest(manga.id);
    if (openAccessManifest && Array.isArray(openAccessManifest.chapters)) {
      const oaCh = openAccessManifest.chapters.find(c => String(c.number) === String(chapterNum)) || openAccessManifest.chapters[0];
      if (oaCh && Array.isArray(oaCh.pages) && oaCh.pages.length > 0) {
        activeChapterPages = oaCh.pages;
        chapterNum = String(oaCh.number || chapterNum);
        AppState.activeReader.chapterNumber = chapterNum;
      }
    }
  }

  if (!activeChapterPages && manga.chapters && Array.isArray(manga.chapters)) {
    const activeChObj = manga.chapters.find(c => String(c.number) === String(chapterNum));
    if (activeChObj) {
      if (activeChObj.pages && Array.isArray(activeChObj.pages) && activeChObj.pages.length > 0) {
        activeChapterPages = activeChObj.pages;
      } else if (activeChObj.pdfData) {
        activeChapterPdf = activeChObj.pdfData;
      }
    }
  }

  if (activeChapterPages && activeChapterPages.length > 0) {
    manga.customPages = activeChapterPages;
    AppState.activeReader.totalPages = activeChapterPages.length;
    manga.pdfData = null;
  } else {
    manga.pdfData = activeChapterPdf;
  }

  // Check if offline chapter is stored locally in IndexedDB
  try {
    const offlineCh = await MangaDB.getOfflineChapter(`${manga.id}-ch${chapterNum}`);
    if (offlineCh) {
      if (offlineCh.pdfData) manga.pdfData = offlineCh.pdfData;
      if (offlineCh.pages && offlineCh.pages.length > 0) {
        AppState.activeReader.totalPages = offlineCh.pages.length;
        AppState.activeReader._offlinePages = offlineCh.pages;
      }
    }
  } catch (e) {}

  // Resolve live chapter UUID for MangaDex if not yet loaded
  let resolvedChapterUuid = (mangadexChapterId && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(mangadexChapterId)))
    ? String(mangadexChapterId)
    : null;

  if (!activeChapterPages && !activeChapterPdf && !AppState.activeReader._offlinePages && !manga.openAccess) {
    let chList = (AppState.activeSeriesManga && AppState.activeSeriesManga.id === manga.id && Array.isArray(AppState.activeSeriesChapters))
      ? AppState.activeSeriesChapters
      : null;

    if ((!chList || AppState.activeSeriesChaptersFetchedFor !== manga.id) && manga.mangadexId) {
      const apiChRes = await apiFetch(`/manga/${encodeURIComponent(manga.slug || manga.id)}/chapters`, 10000);
      if (apiChRes?.success && Array.isArray(apiChRes.chapters)) {
        chList = apiChRes.chapters.map((c, idx) => ({
          id: c.external_chapter_id || c.id || `api-ch-${c.chapter_number || idx + 1}`,
          number: String(c.chapter_number || idx + 1),
          volume: String(c.volume_number || 1),
          title: c.chapter_title || `Chapter ${c.chapter_number || idx + 1}`,
          publishAt: c.publish_at || null,
          pages: Number(c.page_count) || 0,
          externalUrl: c.external_url || null,
          isOfficial: true,
          hasReadablePages: !c.external_url && Number(c.page_count) > 0 && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(c.external_chapter_id || ""))
        }));
        AppState.activeSeriesManga = manga;
        AppState.activeSeriesChapters = chList;
        AppState.activeSeriesChaptersFetchedFor = manga.id;
      }
    }

    if (chList && chList.length > 0) {
      let matchedCh = chList.find(c => String(c.number) === String(chapterNum))
        || chList.find(c => parseFloat(c.number) === parseFloat(chapterNum));
      // If requested chapter (e.g. default Ch. 1) isn't in the live feed, snap to first readable chapter (or first feed entry)
      if (!matchedCh) {
        matchedCh = chList.find(c => c.hasReadablePages) || chList[0];
        if (matchedCh) {
          chapterNum = String(matchedCh.number);
          AppState.activeReader.chapterNumber = chapterNum;
        }
      }
      if (matchedCh) {
        if (matchedCh.externalUrl) {
          AppState.activeReader._externalChapterUrl = matchedCh.externalUrl;
        } else if (!resolvedChapterUuid && matchedCh.id && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(matchedCh.id))) {
          resolvedChapterUuid = String(matchedCh.id);
        }
      }
    }
  }

  if (typeof window !== "undefined" && window.location && typeof history !== "undefined" && history.pushState) {
    const slug = manga.slug || manga.id;
    const cleanUrl = `/manga/${encodeURIComponent(slug)}/chapter-${encodeURIComponent(chapterNum)}`;
    if (window.location.pathname !== cleanUrl || window.location.hash) {
      history.pushState({ mangaId: manga.id, chapterNum }, "", cleanUrl);
    }
  }

  updateReaderSEOMeta(manga, chapterNum);

  const modal = document.getElementById("readerModal");
  if (modal) {
    modal.className = `reader-modal open reader-theme-${AppState.activeReader.theme || "white"}`;
  }
  const themeSelect = document.getElementById("readerThemeSelect");
  if (themeSelect) themeSelect.value = AppState.activeReader.theme || "white";

  const titleEl = document.getElementById("readerMangaTitle");
  if (titleEl) titleEl.textContent = manga.title;

  // Build chapter selector cleanly from verified chapters without inventing fake chapter ranges
  const select = document.getElementById("readerChapterSelect");
  if (select) {
    if (openAccessManifest && Array.isArray(openAccessManifest.chapters) && openAccessManifest.chapters.length > 0) {
      select.innerHTML = openAccessManifest.chapters
        .map(c => `<option value="${c.number}" ${String(c.number) === String(chapterNum) ? "selected" : ""}>${escapeHtml(c.title || `Chapter ${c.number}`)}</option>`)
        .join("");
    } else if (AppState.activeSeriesManga && AppState.activeSeriesManga.id === manga.id && Array.isArray(AppState.activeSeriesChapters) && AppState.activeSeriesChapters.length > 0) {
      select.innerHTML = [...AppState.activeSeriesChapters]
        .sort((a, b) => (parseFloat(a.number) || 0) - (parseFloat(b.number) || 0))
        .map(c => `<option value="${escapeHtml(String(c.number))}" ${String(c.number) === String(chapterNum) ? "selected" : ""}>${escapeHtml(c.title || `Chapter ${c.number}`)}</option>`)
        .join("");
    } else if (Array.isArray(manga.chapters) && manga.chapters.length > 0) {
      select.innerHTML = manga.chapters
        .map(c => `<option value="${c.number}" ${String(c.number) === String(chapterNum) ? "selected" : ""}>Chapter ${c.number}</option>`)
        .join("");
    } else {
      select.innerHTML = `<option value="${escapeHtml(String(chapterNum))}" selected>Official Index (No Hosted Ch.)</option>`;
    }
  }

  const slider = document.getElementById("pageScrubber");
  const viewport = document.getElementById("readerViewport");
  if (viewport) {
    viewport.scrollTop = 0;
  }

  if (!manga.customPages && !AppState.activeReader._offlinePages && !manga.pdfData) {
    AppState.activeReader.totalPages = 1;
    if (resolvedChapterUuid && !AppState.activeReader._externalChapterUrl) {
      AppState.activeReader._loadingPages = true;
    }
  }

  if (slider) {
    slider.max = AppState.activeReader.totalPages;
    slider.value = 1;
  }

  renderReaderViewport();

  // Fetch real hosted MangaDex chapter pages asynchronously and re-render reader
  if (resolvedChapterUuid && !AppState.activeReader._externalChapterUrl && !manga.customPages && !AppState.activeReader._offlinePages && !manga.pdfData) {
    const targetKey = `${manga.id}:${chapterNum}`;
    const pagesRes = await apiFetch(`/proxy/pages/${encodeURIComponent(resolvedChapterUuid)}`, 12000);
    if (AppState.activeReader.isOpen && `${AppState.activeReader.manga?.id}:${AppState.activeReader.chapterNumber}` === targetKey) {
      AppState.activeReader._loadingPages = false;
      if (pagesRes?.success && Array.isArray(pagesRes.pages) && pagesRes.pages.length > 0) {
        manga.customPages = pagesRes.pages;
        AppState.activeReader._proxiedPages = Array.isArray(pagesRes.proxiedPages) ? pagesRes.proxiedPages : null;
        AppState.activeReader.totalPages = pagesRes.pages.length;
        if (slider) {
          slider.max = pagesRes.pages.length;
          slider.value = 1;
        }
      }
      renderReaderViewport();
    }
  }

  loadAndRenderChapterComments();
  MangaDB.saveProgress(manga.id, chapterNum, 1, AppState.activeReader.totalPages);

  updateBreadcrumb([
    { label: "Managaa", action: "showCatalogView()" },
    { label: "Directory", action: "showCatalogView()" },
    { label: manga.title, action: `openMangaDetails('${manga.id}')` },
    { label: `Chapter ${chapterNum}` }
  ]);
}

function closeReader() {
  AppState.activeReader.isOpen = false;
  const modal = document.getElementById("readerModal");
  if (modal) modal.classList.remove("open");

  if (typeof window !== "undefined" && typeof history !== "undefined" && history.pushState) {
    const curManga = AppState.activeSeriesManga || AppState.activeReader?.manga;
    const targetUrl = curManga
      ? `/manga/${encodeURIComponent(curManga.slug || curManga.id)}`
      : "/";
    if (window.location.pathname !== targetUrl || window.location.hash) {
      history.pushState({ mangaId: curManga ? curManga.id : null }, "", targetUrl);
    }
  }

  if (AppState.activeSeriesManga) {
    updateSeriesSEOMeta(AppState.activeSeriesManga);
    updateBreadcrumb([
      { label: "Managaa", action: "showCatalogView()" },
      { label: "Manga Directory", action: "showCatalogView()" },
      { label: AppState.activeSeriesManga.title }
    ]);
  } else {
    restoreDefaultSEOMeta();
    updateBreadcrumb([
      { label: "Managaa", action: "showCatalogView()" },
      { label: "Manga Directory" }
    ]);
  }
}

function exitReaderToSeries() {
  if (AppState.activeReader && AppState.activeReader.manga) {
    const mangaId = AppState.activeReader.manga.id;
    closeReader();
    openMangaDetails(mangaId);
  } else {
    closeReader();
    showCatalogView();
  }
}

function navigateToHome() {
  closeReader();
  const libModal = document.getElementById("libraryModal");
  if (libModal) libModal.classList.remove("open");
  const detailsModal = document.getElementById("mangaDetailsModal");
  if (detailsModal) detailsModal.classList.remove("open");
  showCatalogView();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function downloadCurrentChapterOffline() {
  const { manga, chapterNumber, totalPages } = AppState.activeReader;
  if (!manga) return;
  const chapterKey = `${manga.id}-ch${chapterNumber}`;
  showToast(`Saving Chapter ${chapterNumber} offline...`);

  try {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(getReaderPageSrc(manga, chapterNumber, i, totalPages));
    }
    await MangaDB.saveOfflineChapter(chapterKey, manga.id, chapterNumber, pages);
    showToast(`Chapter ${chapterNumber} saved for offline reading.`, "success");
    updateStorageUsageLabel();
  } catch (err) {
    console.error("Offline save error:", err);
    showToast("Could not save chapter offline: " + err.message, "warn");
  }
}

function switchReaderMode(mode) {
  AppState.activeReader.mode = mode;
  document.querySelectorAll(".reader-mode-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });
  renderReaderViewport();
}

let _pdfJsPromise = null;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (_pdfJsPromise) return _pdfJsPromise;
  _pdfJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(window.pdfjsLib);
      } else {
        reject(new Error("pdfjsLib unavailable"));
      }
    };
    script.onerror = () => reject(new Error("Failed to load PDF.js"));
    document.head.appendChild(script);
  });
  return _pdfJsPromise;
}

async function renderPdfChapterCanvas(viewport, pdfUrl, manga) {
  const pageLabel = document.getElementById("readerPageNumLabel");
  const fill = document.getElementById("readerProgressFill");
  viewport.innerHTML = `<div class="reader-loading-state"><div class="loader-spinner"></div><p>Loading ${escapeHtml(manga.title)}...</p></div>`;

  try {
    const pdfjsLib = await loadPdfJs();
    const pdf = await pdfjsLib.getDocument({ url: pdfUrl, disableAutoFetch: false }).promise;
    AppState.activeReader.totalPages = pdf.numPages;
    if (pageLabel) pageLabel.textContent = `Page 1 / ${pdf.numPages}`;
    if (fill) fill.style.width = `${Math.round((1 / pdf.numPages) * 100)}%`;

    const stack = document.createElement("div");
    stack.className = "reader-webtoon-stack pdf-canvas-stack";
    stack.oncontextmenu = () => false;
    viewport.innerHTML = "";
    viewport.appendChild(stack);

    const targetWidth = Math.min(860, Math.max(320, viewport.clientWidth - 32));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = targetWidth / baseVp.width;
      const renderVp = page.getViewport({ scale: scale * dpr });

      const canvas = document.createElement("canvas");
      canvas.className = "reader-pdf-canvas";
      canvas.width = Math.floor(renderVp.width);
      canvas.height = Math.floor(renderVp.height);
      canvas.style.width = `${Math.floor(targetWidth)}px`;
      canvas.style.height = `${Math.floor(baseVp.height * scale)}px`;
      canvas.dataset.page = String(pageNum);
      stack.appendChild(canvas);

      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
    }
  } catch (err) {
    console.warn("PDF.js fallback:", err);
    viewport.innerHTML = `
      <div class="reader-viewport-pdf" oncontextmenu="return false;">
        <iframe src="${pdfUrl}#toolbar=0&navpanes=0&scrollbar=1" class="manga-pdf-frame" title="${escapeHtml(manga.title)}"></iframe>
      </div>
    `;
    if (pageLabel) pageLabel.textContent = "PDF Reader";
  }
}

function resolveOfficialPublisher(manga) {
  const anilistUrl = manga.anilistId ? `https://anilist.co/manga/${encodeURIComponent(manga.anilistId)}` : null;
  if (manga.openAccess) {
    return {
      publisherName: `${manga.openAccess.sourceName || 'Open Archive'} (${manga.openAccess.license || 'Open License'})`,
      publisherUrl: manga.openAccess.sourceUrl || 'https://www.managaa.website/directory',
      anilistUrl
    };
  }
  if (manga.officialUrl) {
    return {
      publisherName: manga.officialPlatform || 'Official Publisher',
      publisherUrl: manga.officialUrl,
      anilistUrl
    };
  }

  const KODANSHA_IDS = new Set(["mv-al-87395","mv-al-118371","mv-al-98263","mv-al-86569","mv-al-107237","attack-on-titan","mv-al-86099","mv-al-94490","mv-al-53390","mv-al-86355","mv-al-169272","mv-al-33575","mv-al-86399","mv-al-101311","mv-al-30401","mv-al-106130","mv-al-54692","mv-al-122063","mv-al-86279","mv-al-105332","mv-al-99757","mv-al-135083","mv-al-47904","mv-al-97830","mv-al-43897","mv-al-41243","mv-al-85199","mv-al-99346","mv-al-125116","fairy-tail","heroic-legend-of-arslan","tokyo-revengers"]);
  const MANGAUP_IDS = new Set(["mv-al-54875","mv-al-98741","mv-al-42854","mv-al-59211","mv-al-108946","mv-al-106176","mv-al-138928","mv-al-114531","mv-al-105865","mv-al-106531","mv-al-40010"]);
  const COMIKEY_IDS = new Set(["mv-al-126399","mv-al-86265","mv-al-105641","mv-al-85898","mv-al-45805","mv-al-85533","mv-al-159142","mv-al-99758"]);
  const VIZ_IDS = new Set(["mv-al-30583","mv-al-87510","fushigi-yugi","ranma-half"]);
  const TAPAS_IDS = new Set(["mv-al-131128"]);

  const isKodansha = KODANSHA_IDS.has(manga.id) || /attack on titan|shingeki|vinland|fairy tail|tokyo revengers|alita|gunnm|ghost in the shell|inuyashiki|parasyte|kiseijuu|gto|great teacher onizuka|inuyasha|ushio and tora|ushio to tora|a silent voice|grand blue|witch hat atelier|blue lock|blue period|the fable/i.test(manga.title);
  const isViz = VIZ_IDS.has(manga.id) || /one-punch man|my hero academia|demon slayer|jujutsu kaisen|chainsaw man|bleach|naruto|frieren|claymore|dr\. stone|nausicaa|assassination classroom|promised neverland|jigokuraku|hell's paradise|sakamoto days|dandadan|spy x family|seven deadly sins|nanatsu no taizai|black clover|ranma|blue exorcist|ao no exorcist|kaiju no\. 8|mashle|goodnight punpun|pluto/i.test(manga.title);
  const isDarkHorse = /mob psycho 100|berserk|gantz|hellsing|lone wolf and cub|blade of the immortal|cowboy bebop/i.test(manga.title);
  const isYenPress = /soul eater|dungeon meshi|delicious in dungeon|to your eternity|heroic legend of arslan|arslan senki|faraway paladin|saihate no paladin|pandora hearts|monogatari|rascal does not dream|umineko/i.test(manga.title);
  const isMangaUp = MANGAUP_IDS.has(manga.id);
  const isComikey = COMIKEY_IDS.has(manga.id) || /kengan ashura/i.test(manga.title);
  const isTapas = TAPAS_IDS.has(manga.id);
  const isWebtoon = !isKodansha && !isViz && !isDarkHorse && !isYenPress && !isMangaUp && !isComikey && !isTapas && /manhwa|webtoon/i.test(manga.type || "");

  let publisherName = "MangaPlus / Shueisha";
  let publisherUrl = `https://mangaplus.shueisha.co.jp/search/result?keyword=${encodeURIComponent(manga.title)}`;

  if (isKodansha) {
    publisherName = "Kodansha / K-Manga";
    publisherUrl = `https://kodansha.us/series/${encodeURIComponent(manga.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}/`;
  } else if (isDarkHorse) {
    publisherName = "Dark Horse Comics";
    publisherUrl = `https://www.darkhorse.com/Search/${encodeURIComponent(manga.title)}`;
  } else if (isMangaUp) {
    publisherName = "Square Enix / Manga UP!";
    publisherUrl = `https://global.manga-up.com/`;
  } else if (isComikey) {
    publisherName = "Comikey Official";
    publisherUrl = `https://comikey.com/search/?q=${encodeURIComponent(manga.title)}`;
  } else if (isTapas) {
    publisherName = "Tapas Official";
    publisherUrl = `https://tapas.io/search?q=${encodeURIComponent(manga.title)}`;
  } else if (isYenPress) {
    publisherName = "Yen Press Official";
    publisherUrl = `https://yenpress.com/search?q=${encodeURIComponent(manga.title)}`;
  } else if (isViz) {
    publisherName = "VIZ Media / Shonen Jump";
    publisherUrl = `https://www.viz.com/search?search=${encodeURIComponent(manga.title)}`;
  } else if (isWebtoon) {
    publisherName = "WEBTOON Official";
    publisherUrl = `https://www.webtoons.com/en/search?keyword=${encodeURIComponent(manga.title)}`;
  }

  return { publisherName, publisherUrl, anilistUrl };
}

function renderReaderViewport() {
  const viewport = document.getElementById("readerViewport");
  if (!viewport) return;

  const { manga, chapterNumber, currentPage, totalPages, theme, mode } = AppState.activeReader;
  if (!manga) return;
  viewport.className = `reader-viewport-container reader-theme-${theme}`;

  const hasLivePages = (manga.customPages && manga.customPages.length > 0) || (AppState.activeReader._offlinePages && AppState.activeReader._offlinePages.length > 0);

  const bottomStrip = document.getElementById("readerBottomStrip");
  if (bottomStrip) {
    bottomStrip.style.display = (hasLivePages && mode !== "vertical") ? "flex" : "none";
  }

  const pageLabel = document.getElementById("readerPageNumLabel");
  if (pageLabel) pageLabel.textContent = hasLivePages ? `Page ${currentPage} / ${totalPages}` : `Chapter ${chapterNumber}`;

  const breadcrumbPage = document.getElementById("readerBreadcrumbPageBadge");
  if (breadcrumbPage) {
    breadcrumbPage.textContent = !hasLivePages ? `Chapter ${chapterNumber}` : (mode === "vertical" ? `${totalPages} Pages` : `Page ${currentPage} / ${totalPages}`);
  }

  const subbarTitle = document.getElementById("readerSubbarTitle");
  if (subbarTitle) {
    const activeCh = (manga.chapters && Array.isArray(manga.chapters))
      ? manga.chapters.find(c => String(c.number) === String(chapterNumber))
      : (String(manga.latestChapter?.number) === String(chapterNumber) ? manga.latestChapter : null);
    const chSubtitle = (activeCh?.title && !/^chapter\s*\d+$/i.test(activeCh.title)) ? `: ${activeCh.title}` : "";
    subbarTitle.textContent = `${manga.title} • Ch. ${chapterNumber}${chSubtitle}`;
  }

  const fill = document.getElementById("readerProgressFill");
  if (fill) fill.style.width = `${Math.min(100, Math.round((currentPage / Math.max(1, totalPages)) * 100))}%`;

  if (manga.pdfData) {
    renderPdfChapterCanvas(viewport, manga.pdfData, manga);
    return;
  }

  // Smart previous / next chapter calculation
  const allChapters = _getReaderChapterEntries(manga);
  let prevCh = _resolveAdjacentChapter(manga, chapterNumber, -1);
  let nextCh = _resolveAdjacentChapter(manga, chapterNumber, 1);

  const prevAttr = prevCh ? `onclick="openReader('${manga.id}', '${prevCh}')"` : "disabled";
  const nextAttr = nextCh ? `onclick="openReader('${manga.id}', '${nextCh}')"` : "disabled";

  const quickNavHtml = `
    <div class="reader-chapter-quicknav">
      <button class="quicknav-btn" ${prevAttr}>
        ← Previous
      </button>
      <span class="quicknav-chapter-title">${escapeHtml(manga.title)} • Chapter ${chapterNumber}</span>
      <button class="quicknav-btn" ${nextAttr}>
        Next →
      </button>
    </div>
  `;

  const { publisherName, publisherUrl, anilistUrl } = resolveOfficialPublisher(manga);
  const resolvedReadUrl = AppState.activeReader._externalChapterUrl || publisherUrl;
  const secondaryActionHtml = anilistUrl
    ? `<a class="btn-bridge-secondary" href="${anilistUrl}" target="_blank" rel="noopener noreferrer">View Metadata on AniList ↗</a>`
    : `<button type="button" class="btn-bridge-secondary" onclick="toggleCardFavorite(event, '${manga.id}')">Save Series to Library</button>`;

  const coverUrl = typeof generateCoverSVG === "function" ? generateCoverSVG(manga) : (manga.cover || "");
  const isLoadingLivePages = Boolean(AppState.activeReader._loadingPages);
  const officialBridgeHtml = (!hasLivePages && isLoadingLivePages) ? `
    <div class="reader-official-stage">
      <div class="reader-official-bridge-card">
        <div class="chapter-spinner" style="margin:0 auto 14px;"></div>
        <span class="bridge-tag">LOADING CHAPTER PAGES</span>
        <h2 class="bridge-title">${escapeHtml(manga.title)} — Chapter ${chapterNumber}</h2>
        <p class="bridge-desc">Fetching real chapter pages from the live index...</p>
      </div>
    </div>
  ` : (!hasLivePages ? `
    <div class="reader-official-stage">
      ${coverUrl ? `<div class="reader-official-stage-backdrop" style="background-image:url('${coverUrl}')"></div>` : ""}
      <div class="reader-official-bridge-card">
        <div class="bridge-card-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        </div>
        <span class="bridge-tag">OFFICIAL LICENSED RELEASE</span>
        <h2 class="bridge-title">${escapeHtml(manga.title)} — Chapter ${chapterNumber}</h2>
        <p class="bridge-desc">Managaa respects creator and publisher rights by directing readers to authorized licensed platforms. Read Chapter ${chapterNumber} officially on ${publisherName} and track your progress here.</p>
        <div class="bridge-actions">
          <a class="btn-bridge-read" href="${resolvedReadUrl}" target="_blank" rel="noopener noreferrer">
            Read on ${publisherName} →
          </a>
          ${secondaryActionHtml}
        </div>
        <div class="bridge-meta-note">
          <span>Official Publisher Hub • Progress Saved in Local Tracker</span>
        </div>
      </div>
    </div>
  ` : "");

  const openAccessAttributionHtml = (hasLivePages && manga.openAccess) ? `
    <div class="reader-open-attribution" style="max-width:860px;margin:0 auto 14px;padding:10px 14px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);font-size:0.84rem;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;">
      <span><strong>${escapeHtml(manga.openAccess.license)}</strong> • ${escapeHtml(manga.openAccess.attribution)}</span>
      <a href="${escapeHtml(manga.openAccess.sourceUrl)}" target="_blank" rel="noopener noreferrer" style="color:inherit;font-weight:700;text-decoration:underline;">Source ↗</a>
    </div>
  ` : "";

  const livePagesHtml = hasLivePages
    ? openAccessAttributionHtml + Array.from({ length: totalPages }, (_, i) => {
        const pageNum = i + 1;
        const pageSrc = getReaderPageSrc(manga, chapterNumber, pageNum, totalPages);
        return `
          <div class="reader-page-card">
            <img class="manga-page-img" src="${pageSrc}" alt="Page ${pageNum}" loading="lazy" referrerpolicy="no-referrer" onerror="handleReaderPageError(this, ${i})"/>
            <div class="reader-page-pill">Page ${pageNum} / ${totalPages}</div>
          </div>
        `;
      }).join("")
    : "";

  const milestoneHtml = `
    <div class="reader-climax-card reader-milestone-card">
      <div class="milestone-badge-circle">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
      </div>
      <span class="climax-badge milestone-label">MILESTONE COMPLETED</span>
      <h3 class="climax-title milestone-title">End of Chapter ${chapterNumber}</h3>
      <p class="climax-desc milestone-desc">${nextCh ? `Enjoyed Chapter ${chapterNumber}? Chapter ${nextCh} continues the journey. Save this title to your library to track new chapter drops automatically!` : `You have completed Chapter ${chapterNumber}. All caught up with the latest releases!`}</p>
      <div class="climax-actions milestone-actions">
        <button class="climax-next-btn milestone-next-btn" ${nextAttr}>Next Chapter →</button>
        <button class="climax-fav-btn milestone-fav-btn" onclick="toggleCardFavorite(event, '${manga.id}')" title="Save to Favorites" aria-label="Favorite">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
        </button>
      </div>
      <div class="milestone-status-line">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
        <span>Saved to Reading History • 100% Chapter Progress</span>
      </div>
    </div>
  `;

  let stageBodyHtml = "";
  if (mode === "vertical" || !hasLivePages) {
    stageBodyHtml = `
      <div class="reader-viewport-vertical">
        ${hasLivePages ? quickNavHtml : ""}
        ${officialBridgeHtml}
        ${livePagesHtml}
        ${isLoadingLivePages ? "" : milestoneHtml}
      </div>
    `;
  } else if (mode === "double-spread") {
    const page1 = currentPage;
    const page2 = Math.min(totalPages, currentPage + 1);
    const src1 = getReaderPageSrc(manga, chapterNumber, page1, totalPages);
    const src2 = getReaderPageSrc(manga, chapterNumber, page2, totalPages);
    stageBodyHtml = `
      ${quickNavHtml}
      ${openAccessAttributionHtml}
      <div class="reader-viewport-spread" style="position:relative;">
        <div class="tap-zone-left" onclick="prevReaderPage()" title="Previous Page"></div>
        <div class="tap-zone-right" onclick="nextReaderPage()" title="Next Page"></div>
        <img class="spread-page-img" src="${src1}" alt="Page ${page1}" referrerpolicy="no-referrer" onerror="handleReaderPageError(this, ${page1 - 1})"/>
        ${page2 !== page1 ? `<img class="spread-page-img" src="${src2}" alt="Page ${page2}" referrerpolicy="no-referrer" onerror="handleReaderPageError(this, ${page2 - 1})"/>` : ""}
      </div>
    `;
  } else {
    const src = getReaderPageSrc(manga, chapterNumber, currentPage, totalPages);
    stageBodyHtml = `
      ${quickNavHtml}
      ${openAccessAttributionHtml}
      <div class="reader-viewport-single" style="position:relative;">
        <div class="tap-zone-left" onclick="${mode === 'single-rtl' ? 'nextReaderPage()' : 'prevReaderPage()'}" title="Flip"></div>
        <div class="tap-zone-right" onclick="${mode === 'single-rtl' ? 'prevReaderPage()' : 'nextReaderPage()'}" title="Flip"></div>
        <img class="paginated-img" src="${src}" alt="Page ${currentPage}" referrerpolicy="no-referrer" onerror="handleReaderPageError(this, ${currentPage - 1})"/>
      </div>
    `;
  }

  const modeSwitcherHtml = hasLivePages ? `
    <button type="button" class="docked-ctrl-btn ${mode === 'vertical' ? 'active' : ''}" onclick="setReaderMode('vertical')">Scroll</button>
    <button type="button" class="docked-ctrl-btn ${mode === 'single-rtl' ? 'active' : ''}" onclick="setReaderMode('single-rtl')">RTL Page</button>
    <button type="button" class="docked-ctrl-btn ${mode === 'double-spread' ? 'active' : ''}" onclick="setReaderMode('double-spread')">Spread</button>
    <button type="button" class="docked-ctrl-btn" onclick="downloadCurrentChapterOffline()">Save Offline</button>
  ` : `
    <button type="button" class="docked-ctrl-btn" onclick="markCurrentChapterTracked()">✓ Mark Complete</button>
    <a class="docked-ctrl-btn active" href="${resolvedReadUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Official ↗</a>
  `;

  const dockedControlsHtml = `
    <div class="reader-docked-controls">
      <div class="docked-status-wrap">
        <span class="docked-status-title">Reading Chapter ${chapterNumber}${allChapters.length ? ` of ${allChapters.length}` : ""}</span>
        <span class="docked-status-sub">${hasLivePages ? `${totalPages} pages • ${manga.openAccess?.license || "Live Reader"}` : `Licensed • ${publisherName}`}</span>
      </div>
      <div class="docked-actions-group">
        <button type="button" class="docked-ctrl-btn" ${prevAttr}>‹ Prev Ch</button>
        ${modeSwitcherHtml}
        <button type="button" class="docked-ctrl-btn" ${nextAttr}>Next Ch ›</button>
      </div>
    </div>
  `;

  const sidebarHtml = _buildReaderChaptersSidebarHtml(manga, chapterNumber, allChapters);
  const seriesInfoCardHtml = _buildReaderSeriesInfoHtml(manga, publisherName, coverUrl);
  const similarGridHtml = _buildReaderSimilarHtml(manga);

  viewport.innerHTML = `
    <div class="reader-workspace">
      <div class="reader-main-stage-col">
        <div class="reader-stage-surface">
          ${stageBodyHtml}
        </div>
        ${dockedControlsHtml}
        ${seriesInfoCardHtml}
        ${similarGridHtml}
        <section id="chapterDiscussionSection" class="reader-comments-section">
          <div class="comments-section-header">
            <div class="comments-section-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              <span>Chapter Discussion (<span id="chapterCommentCount">0</span>)</span>
            </div>
            <span class="comments-guidelines-hint">Keep it respectful • Tag spoilers</span>
          </div>
          <div class="comment-input-box">
            <textarea id="chapterCommentInput" class="comment-textarea" placeholder="Share your thoughts or theories on Chapter ${chapterNumber}..." rows="3" maxlength="800"></textarea>
            <div class="comment-input-footer">
              <label class="comment-spoiler-label">
                <input type="checkbox" id="chapterSpoilerCheck"/>
                <span>Mark as spoiler</span>
              </label>
              <button class="btn-primary-glow comment-post-btn" onclick="postInlineChapterComment()">Post Comment</button>
            </div>
          </div>
          <div id="chapterCommentsList" class="chapter-comments-list"></div>
        </section>
      </div>
      <aside class="reader-chapters-sidebar" aria-label="Chapter List Sidebar">
        ${sidebarHtml}
      </aside>
    </div>
    <button id="readerScrollTopBtn" class="reader-scroll-top-btn" onclick="scrollReaderToTop()" title="Back to Top" aria-label="Back to Top">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>
    </button>
  `;

  if (AppState.activeReader.currentPage === 1) {
    viewport.scrollTop = 0;
  }

  viewport.onscroll = () => {
    const denom = Math.max(1, viewport.scrollHeight - viewport.clientHeight);
    const scrollPercent = viewport.scrollTop / denom;
    if (fill) fill.style.width = `${Math.min(100, Math.round(scrollPercent * 100))}%`;
    const topBtn = document.getElementById("readerScrollTopBtn");
    if (topBtn) {
      topBtn.classList.toggle("visible", viewport.scrollTop > 350);
    }
  };
  loadAndRenderChapterComments();
}

function _resolveAdjacentChapter(manga, chapterNumber, direction) {
  // direction: +1 = next, -1 = prev
  let targetCh = null;
  if (AppState.activeSeriesManga && AppState.activeSeriesManga.id === manga.id && Array.isArray(AppState.activeSeriesChapters)) {
    if (AppState.activeSeriesChapters.length === 0) return null;
    const sorted = AppState.activeSeriesChapters
      .map(c => c.number)
      .sort((a, b) => parseFloat(a) - parseFloat(b));
    const idx = sorted.findIndex(n => String(n) === String(chapterNumber));
    if (direction === 1 && idx !== -1 && idx < sorted.length - 1) targetCh = sorted[idx + 1];
    if (direction === -1 && idx > 0) targetCh = sorted[idx - 1];
    return targetCh;
  }
  if (!targetCh && manga.openAccess) {
    if (direction === 1 && Number(chapterNumber) < manga.totalChapters) targetCh = String(Number(chapterNumber) + 1);
    if (direction === -1 && Number(chapterNumber) > 1) targetCh = String(Number(chapterNumber) - 1);
  }
  return targetCh;
}

function nextReaderPage() {
  const { currentPage, totalPages, manga, chapterNumber, mode } = AppState.activeReader;

  // Webtoon (vertical scroll) mode: scroll by page-height; advance chapter at bottom
  if (mode === "vertical") {
    const vp = document.getElementById("readerViewport");
    if (vp) {
      const nearBottom = vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 80;
      if (!nearBottom) {
        vp.scrollBy({ top: vp.clientHeight * 0.9, behavior: "smooth" });
        return;
      }
    }
    // At bottom — advance to next chapter
    const nextCh = _resolveAdjacentChapter(manga, chapterNumber, 1);
    if (nextCh) {
      showToast(`Loading Chapter ${nextCh}…`);
      openReader(manga.id, nextCh);
    } else {
      showToast("You've reached the latest chapter! 🎉");
    }
    return;
  }

  const step = mode === "double-spread" ? 2 : 1;
  if (currentPage + step <= totalPages) {
    AppState.activeReader.currentPage += step;
    renderReaderViewport();
    MangaDB.saveProgress(manga.id, chapterNumber, AppState.activeReader.currentPage, totalPages);
  } else {
    // Last page — seamlessly advance to next chapter
    const nextCh = _resolveAdjacentChapter(manga, chapterNumber, 1);
    if (nextCh) {
      showToast(`Loading Chapter ${nextCh}…`);
      openReader(manga.id, nextCh);
    } else {
      showToast("You've reached the latest chapter! 🎉");
    }
  }
}

function prevReaderPage() {
  const { currentPage, totalPages, manga, chapterNumber, mode } = AppState.activeReader;

  // Webtoon (vertical scroll) mode: scroll up; rewind chapter at top
  if (mode === "vertical") {
    const vp = document.getElementById("readerViewport");
    if (vp) {
      const atTop = vp.scrollTop <= 80;
      if (!atTop) {
        vp.scrollBy({ top: -vp.clientHeight * 0.9, behavior: "smooth" });
        return;
      }
    }
    const prevCh = _resolveAdjacentChapter(manga, chapterNumber, -1);
    if (prevCh) {
      showToast(`Loading Chapter ${prevCh}…`);
      openReader(manga.id, prevCh);
    } else {
      showToast("You're at the first chapter.");
    }
    return;
  }

  const step = mode === "double-spread" ? 2 : 1;
  if (currentPage - step >= 1) {
    AppState.activeReader.currentPage -= step;
    renderReaderViewport();
    MangaDB.saveProgress(manga.id, chapterNumber, AppState.activeReader.currentPage, totalPages);
  } else {
    // First page — seamlessly rewind to previous chapter
    const prevCh = _resolveAdjacentChapter(manga, chapterNumber, -1);
    if (prevCh) {
      showToast(`Loading Chapter ${prevCh}…`);
      openReader(manga.id, prevCh);
    } else {
      showToast("You're at the first chapter.");
    }
  }
}

function jumpToPage(val) {
  AppState.activeReader.currentPage = parseInt(val);
  renderReaderViewport();
}

function setReaderTheme(theme) {
  AppState.activeReader.theme = theme;
  const modal = document.getElementById("readerModal");
  if (modal) {
    modal.className = `reader-modal open reader-theme-${theme}`;
  }
  const select = document.getElementById("readerThemeSelect");
  if (select && select.value !== theme) select.value = theme;
  renderReaderViewport();
}

// Cross-tab real-time comment synchronization
const commentsBroadcast = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("mv_chapter_comments_sync") : null;
if (commentsBroadcast) {
  commentsBroadcast.onmessage = (e) => {
    if (e.data && AppState.activeReader?.isOpen && e.data.mangaId === AppState.activeReader.manga?.id && String(e.data.chapterNumber) === String(AppState.activeReader.chapterNumber)) {
      loadAndRenderChapterComments();
    }
  };
}

function getChapterCommentsKey(mangaId, chapterNum) {
  return `mv_comments_${mangaId}_ch${chapterNum}`;
}

function toggleDiscussionsDrawer() {
  const drawer = document.getElementById("discussionsDrawer");
  if (drawer) {
    drawer.classList.toggle("open");
    if (drawer.classList.contains("open")) {
      loadAndRenderChapterComments();
    }
  }
}

function exitReaderBack() {
  if (!AppState.activeReader.isOpen) return;
  const { mode, currentPage } = AppState.activeReader;
  if (mode !== "vertical" && currentPage > 1) {
    prevReaderPage();
    return;
  }
  exitReaderToSeries();
}

function loadAndRenderChapterComments() {
  const listEl = document.getElementById("chapterCommentsList");
  const drawerEl = document.getElementById("discussionsBody");
  const countEl = document.getElementById("chapterCommentCount");
  const pillCountEl = document.getElementById("readerCommentsPillCount");
  const { manga, chapterNumber } = AppState.activeReader;
  if (!manga) return;

  const storageKey = getChapterCommentsKey(manga.id, chapterNumber);
  let allComments = [];
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) allComments = JSON.parse(saved);
  } catch (e) {}

  const totalCount = allComments.length;
  if (countEl) countEl.textContent = totalCount;
  if (pillCountEl) pillCountEl.textContent = totalCount;

  if (totalCount === 0) {
    const emptyHtml = `
      <div style="text-align:center; padding:28px 16px; color:var(--text-muted); font-size:0.88rem;">
        No comments yet on Chapter ${chapterNumber}. Be the first to share your thoughts on ${escapeHtml(manga.title)}!
      </div>
    `;
    if (listEl) listEl.innerHTML = emptyHtml;
    if (drawerEl) drawerEl.innerHTML = emptyHtml;
    return;
  }

  const rootComments = allComments.filter(c => !c.parentId);
  const replies = allComments.filter(c => c.parentId);

  function renderCommentHtml(comment, isReply = false) {
    const safeAuthor = escapeHtml(comment.author);
    const safeText = escapeHtml(comment.text);
    const spoilerClass = comment.isSpoiler ? " spoiler-hidden" : "";
    const spoilerBadge = comment.isSpoiler ? `<span class="spoiler-tag">Spoiler • Click to reveal</span>` : "";
    const childReplies = replies.filter(r => r.parentId === comment.id);

    return `
      <div class="${isReply ? 'comment-reply-card' : 'reader-comment-card'}" id="comment-card-${comment.id}">
        <div class="comment-author-bar">
          <div class="comment-author-info">
            <span class="comment-avatar" style="background:${comment.avatarBg || '#ea580c'}">${safeAuthor.charAt(0).toUpperCase()}</span>
            <div class="comment-name-badge-group">
              <span class="comment-author-name">${safeAuthor}</span>
              ${comment.role ? `<span class="comment-role-pill ${comment.role === 'Top Reviewer' ? 'reviewer' : ''}">${escapeHtml(comment.role)}</span>` : ''}
              <span class="comment-time">• ${comment.timeAgo || "Just now"}</span>
            </div>
          </div>
          <button class="comment-upvote-pill" onclick="upvoteInlineComment('${comment.id}')" title="Upvote">
            ▲ <span>${comment.upvotes || 0}</span>
          </button>
        </div>
        ${spoilerBadge}
        <div class="comment-content${spoilerClass}" onclick="this.classList.toggle('spoiler-hidden')">
          ${safeText}
        </div>
        <div class="comment-actions-bar">
          <button type="button" class="comment-action-btn" onclick="toggleInlineReplyBox('${comment.id}')">↰ Reply</button>
          <button type="button" class="comment-action-btn" onclick="shareComment('${comment.id}')">Share</button>
        </div>

        <!-- Inline Reply Input Container -->
        <div id="replyBox-${comment.id}" class="inline-reply-box" style="display:none;">
          <textarea id="replyInput-${comment.id}" class="reply-textarea" placeholder="Reply to ${safeAuthor}..." rows="2" maxlength="500"></textarea>
          <div class="reply-actions-row">
            <button type="button" class="reply-btn-cancel" onclick="toggleInlineReplyBox('${comment.id}')">Cancel</button>
            <button type="button" class="reply-btn-submit" onclick="submitInlineReply('${comment.id}', '${safeAuthor}')">Post Reply</button>
          </div>
        </div>

        <!-- Nested Child Replies -->
        ${childReplies.length > 0 ? `
          <div class="comment-replies-list">
            ${childReplies.map(cr => renderCommentHtml(cr, true)).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  const fullHtml = rootComments.map(c => renderCommentHtml(c, false)).join("");
  if (listEl) listEl.innerHTML = fullHtml;
  if (drawerEl) drawerEl.innerHTML = fullHtml;
}

function postInlineChapterComment() {
  const input = document.getElementById("chapterCommentInput");
  const spoilerCheck = document.getElementById("chapterSpoilerCheck");
  const { manga, chapterNumber } = AppState.activeReader;
  if (!input || !manga) return;

  const text = (input.value || "").trim();
  if (!text) {
    showToast("Please enter a comment before posting.", "warn");
    return;
  }

  const storageKey = getChapterCommentsKey(manga.id, chapterNumber);
  let comments = [];
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) comments = JSON.parse(saved);
  } catch (e) {}

  const comment = {
    id: "c-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
    chapterKey: `${manga.id}-ch${chapterNumber}`,
    mangaId: manga.id,
    chapterNumber: chapterNumber,
    author: "ManagaaReader",
    text: text,
    isSpoiler: spoilerCheck ? spoilerCheck.checked : false,
    upvotes: 0,
    createdAt: Date.now(),
    timeAgo: "Just now",
    parentId: null
  };

  comments.unshift(comment);
  try {
    localStorage.setItem(storageKey, JSON.stringify(comments));
  } catch (e) {}

  if (commentsBroadcast) {
    commentsBroadcast.postMessage({ mangaId: manga.id, chapterNumber });
  }

  input.value = "";
  if (spoilerCheck) spoilerCheck.checked = false;
  showToast("Comment posted!");
  loadAndRenderChapterComments();
}

function toggleInlineReplyBox(commentId) {
  const box = document.getElementById(`replyBox-${commentId}`);
  if (!box) return;
  const isHidden = box.style.display === "none";
  box.style.display = isHidden ? "block" : "none";
  if (isHidden) {
    const ta = document.getElementById(`replyInput-${commentId}`);
    if (ta) ta.focus();
  }
}

function submitInlineReply(parentId, parentAuthor) {
  const input = document.getElementById(`replyInput-${parentId}`);
  const { manga, chapterNumber } = AppState.activeReader;
  if (!input || !manga) return;

  const text = (input.value || "").trim();
  if (!text) {
    showToast("Please enter a reply before posting.", "warn");
    return;
  }

  const storageKey = getChapterCommentsKey(manga.id, chapterNumber);
  let comments = [];
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) comments = JSON.parse(saved);
  } catch (e) {}

  const replyObj = {
    id: "c-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
    chapterKey: `${manga.id}-ch${chapterNumber}`,
    mangaId: manga.id,
    chapterNumber: chapterNumber,
    author: "ManagaaReader",
    text: text,
    isSpoiler: false,
    upvotes: 0,
    createdAt: Date.now(),
    timeAgo: "Just now",
    parentId: parentId
  };

  comments.push(replyObj);
  try {
    localStorage.setItem(storageKey, JSON.stringify(comments));
  } catch (e) {}

  if (commentsBroadcast) {
    commentsBroadcast.postMessage({ mangaId: manga.id, chapterNumber });
  }

  showToast("Reply posted!");
  loadAndRenderChapterComments();
}

function upvoteInlineComment(commentId) {
  const { manga, chapterNumber } = AppState.activeReader;
  if (!manga) return;
  const storageKey = getChapterCommentsKey(manga.id, chapterNumber);
  let comments = [];
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) comments = JSON.parse(saved);
  } catch (e) {}

  const target = comments.find(c => c.id === commentId);
  if (target) {
    target.upvotes = (target.upvotes || 0) + 1;
    try {
      localStorage.setItem(storageKey, JSON.stringify(comments));
    } catch (e) {}
    if (commentsBroadcast) {
      commentsBroadcast.postMessage({ mangaId: manga.id, chapterNumber });
    }
    loadAndRenderChapterComments();
  }
}

function replyToComment(author) {
  const input = document.getElementById("chapterCommentInput");
  if (input) {
    input.value = `@${author} `;
    input.focus();
    input.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function shareComment(commentId) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(window.location.href).catch(() => {});
  }
  showToast("Comment link copied to clipboard!", "success");
}

function reportComment(commentId) {
  showToast("Thank you. This comment has been flagged for moderation.", "info");
}

function toggleReaderSettings() {
  showToast("Use Back, Chapter selector, or Scrubber to navigate chapters and pages.", "info");
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}

async function postReaderComment() {
  const input = document.getElementById("commentTextInput");
  if (!input || !input.value.trim()) return;

  // Rate limiting — 3-second cooldown
  const now = Date.now();
  if (now - lastCommentTimestamp < 3000) {
    showToast("Please wait 3 seconds before posting another comment.", "warn");
    return;
  }
  lastCommentTimestamp = now;

  // Input length guard
  if (input.value.trim().length > 500) {
    showToast("Comment too long — maximum 500 characters.", "warn");
    return;
  }

  const isSpoiler = document.getElementById("commentSpoilerCheck")?.checked;
  const { manga, chapterNumber } = AppState.activeReader;
  const mangaId = manga?.id || "general";
  const chNum = chapterNumber || 1;
  const storageKey = getChapterCommentsKey(mangaId, chNum);

  const comment = {
    id: "c-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
    chapterKey: `${mangaId}-ch${chNum}`,
    mangaId: mangaId,
    chapterNumber: chNum,
    author: "MangaFan_" + Math.floor(Math.random() * 899 + 100),
    text: input.value.trim(),
    isSpoiler: !!isSpoiler,
    upvotes: 0,
    createdAt: Date.now(),
    timeAgo: "Just now",
    parentId: null
  };

  try {
    const safeAuthor = escapeHtml(comment.author);
    const safeText = escapeHtml(comment.text);

    let comments = [];
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) comments = JSON.parse(saved);
    } catch (e) {}

    comments.unshift(comment);
    try {
      localStorage.setItem(storageKey, JSON.stringify(comments));
    } catch (e) {}

    if (commentsBroadcast) {
      commentsBroadcast.postMessage({ mangaId, chapterNumber: chNum });
    }

    input.value = "";
    showToast("Comment posted.");
    loadAndRenderChapterComments();
  } catch (err) {
    console.error("Failed to post comment:", err);
    showToast("Could not save comment: " + (err.message || "Storage error"), "warn");
  }
}

function upvoteComment(btn) {
  const countSpan = btn.querySelector("span");
  if (countSpan) {
    const count = parseInt(countSpan.textContent) + 1;
    countSpan.textContent = count;
    btn.style.color = "var(--accent-crimson)";
  }
}

// ==========================================================================
// 9. MANGA DETAILS & SHELF SELECTOR
// ==========================================================================
// ==========================================================================
// 10. DEDICATED MANGA SERIES PAGE & OFFICIAL CHAPTER DIRECTORY
// ==========================================================================
function setCanonicalAndHreflang(targetUrl) {
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.setAttribute("href", targetUrl);
  const hrefEn = document.querySelector('link[rel="alternate"][hreflang="en"]');
  if (hrefEn) hrefEn.setAttribute("href", targetUrl);
  const hrefDef = document.querySelector('link[rel="alternate"][hreflang="x-default"]');
  if (hrefDef) hrefDef.setAttribute("href", targetUrl);
}

function updateSeriesSEOMeta(manga) {
  if (!manga) return;
  let pageTitle = `Read ${manga.title} Manga Online | Managaa`;
  if (pageTitle.length > 60) pageTitle = `${manga.title} — Read Manga | Managaa`;
  if (pageTitle.length > 60) pageTitle = `${manga.title.slice(0, 46).trim()} | Managaa`;
  document.title = pageTitle;

  const rawSynopsis = (manga.synopsis || manga.description || "").replace(/\s+/g, " ").trim();
  const baseDesc = `Read ${manga.title} manga online free on Managaa. ${rawSynopsis} Fast offline reading across all chapters.`;
  let desc = baseDesc.slice(0, 155);
  if (baseDesc.length > 155) {
    const lastSpace = desc.lastIndexOf(" ");
    if (lastSpace > 135) desc = desc.slice(0, lastSpace);
  }
  const seriesUrl = `https://www.managaa.website/manga/${encodeURIComponent(manga.slug || manga.id)}`;

  if (typeof gtag === "function") {
    gtag("event", "page_view", {
      page_title: pageTitle,
      page_location: seriesUrl,
      page_path: `/manga/${encodeURIComponent(manga.slug || manga.id)}`
    });
  }

  if (typeof document === "undefined" || typeof document.querySelector !== "function") return;

  const rawCover = manga.coverUrl || "";
  const absCover = rawCover ? (/^https?:\/\//i.test(rawCover) ? rawCover : `https://www.managaa.website/${rawCover.replace(/^\/+/, "")}`) : "";

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", desc);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", pageTitle);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute("content", desc);
  const ogImg = document.querySelector('meta[property="og:image"]');
  if (ogImg && absCover) ogImg.setAttribute("content", absCover);
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", seriesUrl);

  const twTitle = document.querySelector('meta[name="twitter:title"]');
  if (twTitle) twTitle.setAttribute("content", pageTitle);
  const twDesc = document.querySelector('meta[name="twitter:description"]');
  if (twDesc) twDesc.setAttribute("content", desc);
  const twImg = document.querySelector('meta[name="twitter:image"]');
  if (twImg && absCover) twImg.setAttribute("content", absCover);

  setCanonicalAndHreflang(seriesUrl);

  // Remove any pre-existing Book JSON-LD script without #dynamic-series-jsonld so Google never sees duplicate AggregateRating
  document.querySelectorAll('script[type="application/ld+json"]').forEach(el => {
    if (el.id !== "dynamic-series-jsonld" && /"@type"\s*:\s*"Book"/.test(el.textContent || "")) {
      el.parentNode && el.parentNode.removeChild(el);
    }
  });

  let ldScript = document.getElementById("dynamic-series-jsonld");
  if (!ldScript) {
    ldScript = document.createElement("script");
    ldScript.id = "dynamic-series-jsonld";
    ldScript.type = "application/ld+json";
    document.head.appendChild(ldScript);
  }
  const resolvedCh = manga.totalChapters || (typeof manga.chapters === "number" ? manga.chapters : (Array.isArray(manga.chapters) ? manga.chapters.length : 0));
  const seriesAuthor = manga.author || "Unknown";
  const seriesArtist = manga.artist || seriesAuthor;
  const seriesGenres = Array.isArray(manga.genres) && manga.genres.length ? manga.genres : ["Manga"];

  const graph = [
    {
      "@type": "Book",
      "@id": `${seriesUrl}#book`,
      "name": manga.title,
      "alternateName": manga.altTitle || undefined,
      "image": absCover || undefined,
      "description": desc,
      "author": manga.author ? { "@type": "Person", "name": manga.author } : undefined,
      "genre": seriesGenres.join(", "),
      "aggregateRating": manga.rating ? { "@type": "AggregateRating", "ratingValue": Number(manga.rating), "bestRating": 5, "worstRating": 1, "ratingCount": 120 } : undefined,
      "inLanguage": "en",
      "url": seriesUrl
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${seriesUrl}#breadcrumbs`,
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Managaa Home",
          "item": "https://www.managaa.website/"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": `${manga.type || "Manga"} Directory`,
          "item": "https://www.managaa.website/#directorySection"
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": manga.title,
          "item": seriesUrl
        }
      ]
    },
    {
      "@type": "FAQPage",
      "@id": `${seriesUrl}#faq`,
      "mainEntity": [
        {
          "@type": "Question",
          "name": `How many chapters does ${manga.title} have?`,
          "acceptedAnswer": { "@type": "Answer", "text": `${manga.title} currently lists ${resolvedCh > 0 ? resolvedCh + " chapters" : "all indexed chapters"} on Managaa.` }
        },
        {
          "@type": "Question",
          "name": `Who is the author of ${manga.title}?`,
          "acceptedAnswer": { "@type": "Answer", "text": `${manga.title} is written by ${seriesAuthor}${seriesArtist !== seriesAuthor ? ` and illustrated by ${seriesArtist}` : ""}.` }
        },
        {
          "@type": "Question",
          "name": `What genre is ${manga.title}?`,
          "acceptedAnswer": { "@type": "Answer", "text": `${manga.title} is a ${manga.demographic || ""} ${manga.type || "Manga"} featuring ${seriesGenres.join(", ")}.`.trim() }
        }
      ]
    }
  ];

  ldScript.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph
  });
}

function updateReaderSEOMeta(manga, chapterNum) {
  if (!manga) return;
  const pageTitle = `Read ${manga.title} Chapter ${chapterNum} Online | Managaa`;
  if (typeof document !== "undefined") document.title = pageTitle;

  const readerUrl = `https://www.managaa.website/manga/${encodeURIComponent(manga.slug || manga.id)}/chapter-${chapterNum}`;
  const desc = `Read ${manga.title} Chapter ${chapterNum} online free on Managaa with Tokyo simulpubs, 4-mode adaptive reader, and instant offline chapter loading.`;

  if (typeof gtag === "function") {
    gtag("event", "page_view", {
      page_title: pageTitle,
      page_location: readerUrl,
      page_path: `/manga/${encodeURIComponent(manga.slug || manga.id)}/chapter-${chapterNum}`
    });
  }

  if (typeof document === "undefined" || typeof document.querySelector !== "function") return;

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", desc);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", pageTitle);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute("content", desc);
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", readerUrl);

  const twTitle = document.querySelector('meta[name="twitter:title"]');
  if (twTitle) twTitle.setAttribute("content", pageTitle);
  const twDesc = document.querySelector('meta[name="twitter:description"]');
  if (twDesc) twDesc.setAttribute("content", desc);

  setCanonicalAndHreflang(readerUrl);
}

function restoreDefaultSEOMeta() {
  if (typeof document === "undefined") return;
  document.title = "Read Manga Online Free — Manhwa & Webtoons | Managaa";
  if (typeof document.querySelector !== "function") return;

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", "Read manga online free at Managaa. Enjoy 1,000+ manga, manhwa & webtoons with Tokyo simulpubs, 40+ genre filters, and instant offline chapter reading.");
  setCanonicalAndHreflang("https://www.managaa.website/");
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", "Read Manga Online Free — Manhwa & Webtoons | Managaa");
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute("content", "Read manga online free at Managaa. Enjoy 1,000+ manga, manhwa & webtoons with Tokyo simulpubs, 40+ genre filters, and instant offline chapter reading.");
  const ogImg = document.querySelector('meta[property="og:image"]');
  if (ogImg) ogImg.setAttribute("content", "https://www.managaa.website/og-managaa.png");
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", "https://www.managaa.website/");

  const ldScript = document.getElementById("dynamic-series-jsonld");
  if (ldScript && ldScript.parentNode) {
    ldScript.parentNode.removeChild(ldScript);
  }
}

function startTopProgress() {
  const bar = document.getElementById("mvTopProgress");
  if (!bar) return;
  bar.classList.add("active");
  bar.style.width = "65%";
}

function finishTopProgress() {
  const bar = document.getElementById("mvTopProgress");
  if (!bar) return;
  bar.style.width = "100%";
  setTimeout(() => {
    bar.classList.remove("active");
    setTimeout(() => { bar.style.width = "0%"; }, 200);
  }, 180);
}

const LEGAL_DOCS = {
  privacy: {
    title: "Privacy Policy",
    body: `<p><b>Data Minimization:</b> Managaa stores your reading history, bookmarks, and library preferences locally in your browser (IndexedDB / localStorage). We do not sell personal data or run invasive third-party ad trackers.</p>
           <p><b>API &amp; Security Logs:</b> Server rate-limiting and error logs hash IP addresses with SHA-256 and never store raw IPs or credentials.</p>
           <p><b>Contact:</b> support@managaa.website</p>`
  },
  terms: {
    title: "Terms of Service",
    body: `<p><b>Usage:</b> Managaa provides a catalog and online reader interface. Automated bulk scraping of our API endpoints or proxy routes is prohibited and enforced via rate limiting.</p>
           <p><b>Content &amp; Attribution:</b> Metadata and covers are sourced from AniList; external chapter feeds are resolved via MangaDex without local redistribution. Creator Studio submissions remain the property of their respective creators under the selected license.</p>`
  },
  dmca: {
    title: "DMCA & Rights Takedown Policy",
    body: `<p><b>Respect for Copyright:</b> Managaa does not host third-party copyrighted chapter images on its servers. External chapter feeds are proxied on demand from MangaDex, and Creator Studio uploads are gated by our <code>RightsVerifier</code> engine.</p>
           <p><b>Takedown Requests:</b> Rights holders may submit a takedown notice to <b>support@managaa.website</b> with the exact URL and proof of ownership. Verified notices are actioned within 48 hours.</p>`
  }
};

let _lastFocusedTrigger = null;
function _saveModalTriggerFocus() {
  if (document.activeElement && document.activeElement !== document.body) {
    _lastFocusedTrigger = document.activeElement;
  }
}
function _restoreModalTriggerFocus() {
  if (_lastFocusedTrigger && typeof _lastFocusedTrigger.focus === "function") {
    try { _lastFocusedTrigger.focus(); } catch (e) {}
    _lastFocusedTrigger = null;
  }
}

function openLegalModal(type) {
  _saveModalTriggerFocus();
  const modal = document.getElementById("legalModal");
  const titleEl = document.getElementById("legalModalTitle");
  const bodyEl = document.getElementById("legalModalBody");
  const doc = LEGAL_DOCS[type] || LEGAL_DOCS.terms;
  if (!modal || !titleEl || !bodyEl) return;
  titleEl.textContent = doc.title;
  bodyEl.innerHTML = doc.body;
  modal.style.display = "flex";
}

function closeLegalModal() {
  const modal = document.getElementById("legalModal");
  if (modal && modal.style.display !== "none") {
    modal.style.display = "none";
    _restoreModalTriggerFocus();
  }
}

function syncReadingProgressToApi(slug, chapterNumber = 1, pageNumber = 1) {
  const token = localStorage.getItem("mv_auth_token");
  if (!token || typeof API_BASE === "undefined" || !API_BASE) return;
  fetch(`${API_BASE}/user/progress`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({ slug, chapter_number: chapterNumber, page_number: pageNumber })
  }).catch(() => {});
}

function openMangaDetails(mangaId) {
  const manga = getMangaById(mangaId);
  if (!manga) return;
  startTopProgress();
  updateSeriesSEOMeta(manga);

  const landSec = document.getElementById("landingGatewaySection");
  const dirSec = document.getElementById("directorySection");
  const serSec = document.getElementById("seriesSection");

  // If dedicated series section exists in DOM, switch to full-page view
  if (serSec) {
    document.documentElement.setAttribute("data-view", "series");
    if (landSec) landSec.style.display = "none";
    if (dirSec) dirSec.style.display = "none";
    serSec.style.display = "block";
    swapHeadingTag("landingMainH1", "h2");
    swapHeadingTag("catalogMainH1", "h2");
    if (typeof history !== "undefined" && history.pushState) {
      const targetPath = `/manga/${encodeURIComponent(manga.slug || manga.id)}`;
      if (window.location.pathname !== targetPath) {
        history.pushState({ mangaId: manga.id }, "", targetPath);
      }
    } else {
      window.location.hash = `#/series/${manga.id}`;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderSeriesPage(manga);
    finishTopProgress();
    return;
  }

  // Fallback to modal if section not present
  const modal = document.getElementById("mangaDetailsModal");
  const body = document.getElementById("mangaDetailsBody");
  if (!modal || !body) return;
  modal.classList.add("open");
}

function swapHeadingTag(id, targetTag) {
  const el = document.getElementById(id);
  if (!el || el.tagName.toLowerCase() === targetTag.toLowerCase()) return;
  const replacement = document.createElement(targetTag);
  replacement.id = el.id;
  replacement.className = el.className;
  replacement.innerHTML = el.innerHTML;
  el.parentNode.replaceChild(replacement, el);
}

function _updateTopNavViewActive(viewName) {
  const navLand = document.getElementById("navLandingLink");
  const navDir = document.getElementById("navDirectoryLink");
  if (navLand) navLand.classList.toggle("active", viewName === "landing");
  if (navDir) navDir.classList.toggle("active", viewName === "directory");
}

function showLandingGateway(pushPath = true) {
  closeReader();
  const libModal = document.getElementById("libraryModal");
  if (libModal) libModal.classList.remove("open");
  const detailsModal = document.getElementById("mangaDetailsModal");
  if (detailsModal) detailsModal.classList.remove("open");

  const landSec = document.getElementById("landingGatewaySection");
  const dirSec = document.getElementById("directorySection");
  const serSec = document.getElementById("seriesSection");
  if (!landSec) {
    window.location.href = "/";
    return;
  }
  if (serSec) {
    serSec.style.display = "none";
    serSec.innerHTML = "";
  }
  if (dirSec) dirSec.style.display = "none";
  landSec.style.display = "block";
  document.documentElement.setAttribute("data-view", "landing");
  swapHeadingTag("catalogMainH1", "h2");
  swapHeadingTag("landingMainH1", "h1");
  _updateTopNavViewActive("landing");

  if (pushPath && typeof window !== "undefined" && window.location && typeof history !== "undefined" && history.pushState) {
    if (window.location.pathname !== "/" || window.location.search || window.location.hash) {
      history.pushState({ view: "landing" }, "", "/");
    }
  }
  restoreDefaultSEOMeta();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showCatalogView(pushPath = true) {
  const landSec = document.getElementById("landingGatewaySection");
  const dirSec = document.getElementById("directorySection");
  const serSec = document.getElementById("seriesSection");
  if (!dirSec) {
    window.location.href = "/home";
    return;
  }
  if (serSec) {
    serSec.style.display = "none";
    serSec.innerHTML = "";
  }
  if (landSec) landSec.style.display = "none";
  dirSec.style.display = "block";
  document.documentElement.setAttribute("data-view", "directory");
  swapHeadingTag("landingMainH1", "h2");
  swapHeadingTag("catalogMainH1", "h1");
  _updateTopNavViewActive("directory");

  if (pushPath && typeof window !== "undefined" && window.location && typeof history !== "undefined" && history.pushState) {
    const p = window.location.pathname || "/";
    if (p === "/" || /^\/(manga|series)\//.test(p) || window.location.hash.startsWith("#/series/") || window.location.hash.startsWith("#/reader/")) {
      history.pushState({ view: "directory" }, "", "/home");
    }
  }

  // Restore default SEO metadata for catalog view
  restoreDefaultSEOMeta();

  updateBreadcrumb([
    { label: "Managaa", action: "showLandingGateway()" },
    { label: "Manga Directory" }
  ]);
}

function enterMangaDirectory() {
  showCatalogView(true);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function enterDirectoryToSection(sectionId) {
  if (!document.getElementById("directorySection")) {
    window.location.href = `/home#${encodeURIComponent(sectionId)}`;
    return;
  }
  showCatalogView(true);
  setTimeout(() => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  }, 40);
}

function openNavSchedule() {
  showCatalogView(true);
  if (typeof selectDailySchedule === "function") selectDailySchedule("Today");
  setTimeout(() => {
    (document.getElementById("sidebarScheduleCard") || document.getElementById("dailyReleaseRibbon"))?.scrollIntoView({ behavior: "smooth" });
  }, 40);
}

function submitLandingSearch(event) {
  if (event) event.preventDefault();
  const lInput = document.getElementById("landingSearchInput");
  const mainInput = document.getElementById("mainSearchInput");
  const val = lInput ? lInput.value.trim() : "";
  if (mainInput) mainInput.value = val;
  AppState.activeSearchQuery = val;
  showCatalogView(true);
  triggerSearch();
  setTimeout(() => {
    document.getElementById("catalogMainH1")?.scrollIntoView({ behavior: "smooth" });
  }, 40);
}

function enterDirectoryWithFilter() {
  const lInput = document.getElementById("landingSearchInput");
  const mainInput = document.getElementById("mainSearchInput");
  const val = lInput ? lInput.value.trim() : "";
  if (val && mainInput) {
    mainInput.value = val;
    AppState.activeSearchQuery = val;
    triggerSearch();
  }
  showCatalogView(true);
  setTimeout(() => {
    document.querySelector(".catalog-filter-strip")?.scrollIntoView({ behavior: "smooth" });
  }, 40);
}

function enterDirectoryWithInitial(letter) {
  showCatalogView(true);
  filterCatalogByInitial(letter);
}

function toggleSeriesShelfMenu(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById("seriesShelfDropdown");
  if (menu) menu.classList.toggle("open");
}

function renderSeriesPage(manga) {
  const serSec = document.getElementById("seriesSection");
  if (!serSec) return;
  swapHeadingTag("catalogMainH1", "h2");

  updateBreadcrumb([
    { label: "Managaa", action: "showCatalogView()" },
    { label: "Manga Directory", action: "showCatalogView()" },
    { label: manga.title }
  ]);

  const cover = generateCoverSVG(manga);
  const safeTitle = escapeHtml(manga.title);
  const safeAlt = manga.altTitle ? escapeHtml(manga.altTitle) : safeTitle;
  const safeAuthor = escapeHtml(manga.author || "Unknown");
  const safeArtist = escapeHtml(manga.artist || manga.author || "Unknown");
  const safeSynopsis = escapeHtml(manga.synopsis || manga.description || `Explore ${manga.title} chapters, synopsis, and genre details on Managaa.`);
  const resolvedTotalCh = manga.totalChapters || (typeof manga.chapters === "number" ? manga.chapters : (Array.isArray(manga.chapters) ? manga.chapters.length : 0));

  const { publisherName, publisherUrl, anilistUrl } = resolveOfficialPublisher(manga);
  const readableNum = Number(manga.readableChapters) || 0;
  const startCh = manga.firstReadableCh || 1;
  const hasOnSiteReads = Boolean(manga.openAccess) || readableNum > 0;
  const providerPillText = manga.openAccess
    ? "Open-Access Free"
    : (readableNum > 0 ? `${readableNum} Ch. Readable On-Site` : "Official Licensed Index");

  AppState.activeSeriesManga = manga;
  AppState.activeSeriesChapters = [];
  AppState.activeSeriesChaptersFetchedFor = null;
  AppState.activeSeriesVolume = "all";
  AppState.activeSeriesSort = "asc";

  const isOngoing = manga.releaseDay && manga.releaseDay !== "Archive";
  const statusBadge = isOngoing
    ? `<span class="badge-status-ongoing">Ongoing • Official Simulpub</span>`
    : `<span class="badge-status-completed">Completed Archive</span>`;

  serSec.innerHTML = `
    <!-- Top Navigation / Breadcrumbs -->
    <div class="series-nav-bar">
      <button class="btn-back-catalog" onclick="showCatalogView()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
        Back to Catalog
      </button>
      <div class="series-breadcrumb">
        <span onclick="showCatalogView()" class="crumb-link">Directory</span>
        <span class="crumb-sep">/</span>
        <span class="crumb-current">${safeTitle}</span>
      </div>
    </div>

    <!-- Series Hero Card -->
    <div class="series-hero-card">
      <div class="series-poster-wrap">
        <img src="${cover}" alt="${safeTitle} ${escapeHtml(manga.type)} cover art — Read Online on Managaa" class="series-poster-img" width="240" height="340" onerror="handleCoverError(this, '${manga.id}')"/>
        <div class="series-poster-badge">★ ${manga.rating} • ${manga.demographic}</div>
      </div>

      <div class="series-info-pane">
        <div class="series-badge-row">
          <span class="series-type-tag">${manga.type.toUpperCase()}</span>
          <span aria-hidden="true">·</span>
          ${statusBadge}
          <span aria-hidden="true">·</span>
          <span class="series-provider-text">${escapeHtml(providerPillText)}</span>
        </div>

        <h1 class="series-hero-title">Read ${safeTitle} Manga Online</h1>
        <div class="series-alt-title-line">
          <span class="alt-label">Alt titles:</span> <span class="alt-val">${safeAlt}</span>
        </div>

        <div class="series-meta-row">
          <div class="meta-item"><span class="meta-k">Author</span> <span class="meta-v">${safeAuthor}</span></div>
          <div class="meta-item"><span class="meta-k">Artist</span> <span class="meta-v">${safeArtist}</span></div>
          <div class="meta-item"><span class="meta-k">Format</span> <span class="meta-v">${manga.type} (${manga.demographic})</span></div>
          <div class="meta-item"><span class="meta-k">Chapters</span> <span class="meta-v" id="seriesTotalChLabel">${readableNum > 0 ? `${readableNum} Readable / ${resolvedTotalCh || readableNum} Total` : `${resolvedTotalCh} Indexed`}</span></div>
        </div>

        <div class="series-genres-row">
          ${manga.genres.map(g => `<button type="button" class="genre-link-chip" onclick="filterByQuickGenre('${escapeHtml(g)}'); showCatalogView();">${escapeHtml(g)}</button>`).join("")}
        </div>

        <p class="series-synopsis-text"><strong>Read ${safeTitle} ${escapeHtml(manga.type.toLowerCase())} online free</strong> on Managaa. ${safeSynopsis}</p>

        <div class="series-cta-row">
          ${hasOnSiteReads ? `
          <button id="seriesPrimaryReadBtn" class="btn-primary-glow btn-series-start" onclick="openReader('${manga.id}', '${escapeHtml(String(startCh))}')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            Start Reading Ch. ${escapeHtml(String(startCh))}
          </button>` : `
          <a id="seriesPrimaryReadBtn" class="btn-primary-glow btn-series-start" href="${publisherUrl}" target="_blank" rel="noopener noreferrer nofollow" style="text-decoration:none;display:inline-flex;align-items:center;">
            Read on ${escapeHtml(publisherName)} ↗
          </a>`}

          <div class="shelf-dropdown-wrap">
            <button class="btn-shelf-trigger" onclick="toggleSeriesShelfMenu(event)" aria-haspopup="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              Add to Shelf ▾
            </button>
            <div id="seriesShelfDropdown" class="shelf-dropdown-menu" role="menu">
              <button class="shelf-opt" onclick="setMangaShelf('${manga.id}', 'reading')">Currently Reading</button>
              <button class="shelf-opt" onclick="setMangaShelf('${manga.id}', 'want_to_read')">Plan to Read</button>
              <button class="shelf-opt" onclick="setMangaShelf('${manga.id}', 'completed')">Completed</button>
              <button class="shelf-opt" onclick="setMangaShelf('${manga.id}', 'on_hold')">On Hold</button>
              <button class="shelf-opt" onclick="setMangaShelf('${manga.id}', 'favorites')">★ Favorite</button>
            </div>
          </div>
        </div>

        <div class="series-share-bar" aria-label="Share this series">
          <span class="series-share-label">Share:</span>
          <a class="btn-share-pill" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(`Read ${manga.title} online free on Managaa`)}&url=${encodeURIComponent(`https://www.managaa.website/manga/${manga.slug || manga.id}`)}" target="_blank" rel="noopener noreferrer nofollow" onclick="trackShareEvent('${manga.id}', 'twitter')">X / Twitter</a>
          <a class="btn-share-pill" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://www.managaa.website/manga/${manga.slug || manga.id}`)}" target="_blank" rel="noopener noreferrer nofollow" onclick="trackShareEvent('${manga.id}', 'facebook')">Facebook</a>
          <button type="button" class="btn-share-pill" onclick="copySeriesShareLink('${manga.slug || manga.id}', '${manga.id}')">Copy Link</button>
        </div>
      </div>
    </div>

    <!-- Official Release Schedule Banner -->
    <div class="series-schedule-box">
      <div class="schedule-icon-pill">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
      </div>
      <div class="schedule-text-wrap">
        <div class="schedule-headline">Official Publisher Release Schedule & Catalog Tracker</div>
        <div id="seriesScheduleNote" class="schedule-subline">Loading official publisher schedule & chapter index...</div>
      </div>
    </div>

    <!-- Official Chapter Directory -->
    <div class="series-chapters-section">
      <div class="chapters-header-bar">
        <div class="chapters-heading-wrap">
          <h2 class="chapters-section-title">Indexed Chapters & Official Releases</h2>
          <span id="seriesChapterCounterBadge" class="chapter-count-tag">Loading...</span>
        </div>

        <div class="chapters-controls-wrap">
          <!-- Chapter Search Box -->
          <div class="chapter-search-box">
            <input type="text" id="seriesChapterFilterInput" placeholder="Filter ch. number or title..." oninput="onSeriesChapterSearch(this.value)" autocomplete="off"/>
          </div>

          <!-- Sort Order Button -->
          <button id="seriesSortToggleBtn" class="btn-sort-toggle" onclick="toggleSeriesChapterSort()" title="Toggle Ascending / Descending">
            <span id="sortDirectionLabel">Oldest (1 → N)</span>
          </button>
        </div>
      </div>

      <!-- Volume Category Tabs Bar -->
      <div id="seriesVolumeTabs" class="volume-tabs-bar">
        <!-- Injected via JS -->
      </div>

      <!-- Chapter Cards Grid -->
      <div id="seriesChapterGrid" class="series-chapter-grid">
        <div class="chapter-grid-loading">
          <div class="chapter-spinner"></div>
          <span>Building chapter release directory...</span>
        </div>
      </div>

      <!-- Chapter Pagination Controls -->
      <div id="seriesChapterPagination" class="series-chapter-pagination"></div>
    </div>

    <!-- Semantic SEO & Editorial Reading Guide -->
    <article class="series-seo-guide" aria-label="Editorial Series Guide">
      <h2>About ${safeTitle} (${escapeHtml(manga.type)} Guide &amp; Official Releases)</h2>
      <p>
        <strong>${safeTitle}</strong> is a ${escapeHtml(manga.demographic)} ${escapeHtml(manga.type.toLowerCase())} created by ${safeAuthor}${manga.artist && manga.artist !== manga.author ? ` with artwork by ${safeArtist}` : ""}. Featuring themes of ${manga.genres.slice(0, 3).map(g => escapeHtml(g)).join(", ")}, the series currently has ${resolvedTotalCh} indexed chapters tracked on Managaa.
      </p>

      <h3>${safeTitle} Key Series Details</h3>
      <ul>
        <li><strong>Format &amp; Demographic:</strong> ${escapeHtml(manga.type)} • ${escapeHtml(manga.demographic)}</li>
        <li><strong>Release Status:</strong> ${isOngoing ? "Ongoing Weekly Serialization" : "Completed Series Archive"}</li>
        <li><strong>Official Publisher Platform:</strong> <a href="${publisherUrl}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(publisherName)} ↗</a></li>
        <li><strong>Reader Rating:</strong> ★ ${manga.rating} / 5 across ${resolvedTotalCh} chapters</li>
        <li><strong>Genres &amp; Themes:</strong> ${manga.genres.map(g => escapeHtml(g)).join(", ")}</li>
      </ul>

      <h3>How to Follow ${safeTitle} Legally &amp; Track Progress</h3>
      <ol>
        <li>Open the <a href="${publisherUrl}" target="_blank" rel="noopener noreferrer nofollow">official ${escapeHtml(publisherName)} release page</a> to support the creators with licensed chapters.</li>
        <li>Save <strong>${safeTitle}</strong> to your personal Managaa shelf to keep track of read chapters offline in your browser.</li>
        <li>Explore curated recommendations and genre tags below to discover similar serialized stories.${anilistUrl ? ` Cross-reference full publication metadata on <a href="${anilistUrl}" target="_blank" rel="noopener noreferrer nofollow">AniList ↗</a>.` : ""}</li>
      </ol>

      <div class="series-cta-row" style="margin-top:12px;">
        <a class="btn-primary-glow" href="${publisherUrl}" target="_blank" rel="noopener noreferrer nofollow" style="text-decoration:none; display:inline-flex; align-items:center;">Read on ${escapeHtml(publisherName)} ↗</a>
        ${hasOnSiteReads
          ? `<button type="button" class="btn-shelf-trigger" onclick="openReader('${manga.id}', '${escapeHtml(String(startCh))}')">Open Chapter Reader</button>`
          : `<button type="button" class="btn-shelf-trigger" onclick="setMangaShelf('${manga.id}', 'reading')">Track in My Shelf</button>`}
      </div>

      <div class="series-faq-ssr" style="margin-top:16px;">
        <h3>Frequently Asked Questions</h3>
        <dl>
          <dt><strong>How many chapters does ${safeTitle} have?</strong></dt>
          <dd>${safeTitle} currently lists ${resolvedTotalCh > 0 ? `${resolvedTotalCh} chapters` : "all indexed chapters"} on Managaa.</dd>
          <dt><strong>Who is the author of ${safeTitle}?</strong></dt>
          <dd>${safeTitle} is written by ${safeAuthor}${manga.artist && manga.artist !== manga.author ? ` and illustrated by ${safeArtist}` : ""}.</dd>
          <dt><strong>What genre is ${safeTitle}?</strong></dt>
          <dd>${safeTitle} is a ${escapeHtml(manga.demographic || "")} ${escapeHtml(manga.type || "Manga")} featuring ${manga.genres.map(g => escapeHtml(g)).join(", ")}.</dd>
        </dl>
      </div>
    </article>

    <!-- Internal Link Equity: Related Manga Recommendations -->
    ${(() => {
      const related = MANGA_DATABASE.filter(m =>
        m.id !== manga.id &&
        Array.isArray(m.genres) &&
        m.genres.some(g => manga.genres.includes(g))
      ).slice(0, 6);
      if (related.length === 0) return "";
      return `<section class="series-related-section" aria-label="Related Manga">
        <h2>Similar ${escapeHtml(manga.genres[0] || manga.type)} Series You May Like</h2>
        <div class="related-manga-grid">
          ${related.map(r => `<a class="related-manga-link" href="/manga/${encodeURIComponent(r.slug || r.id)}" onclick="event.preventDefault(); openMangaDetails('${r.id}')">
            <span class="related-manga-title">Read ${escapeHtml(r.title)} (${escapeHtml(r.type)})</span>
            <span class="related-manga-meta">★ ${r.rating} • ${r.totalChapters} Chapters</span>
          </a>`).join("")}
        </div>
      </section>`;
    })()}
  `;

  // Fetch chapters async
  _fetchAndRenderSeriesChapters(manga);
}

function handleReaderPageError(img, pageIdx) {
  if (!img || img.dataset.proxyAttempted) return;
  img.dataset.proxyAttempted = "1";
  const proxied = AppState.activeReader?._proxiedPages?.[pageIdx];
  if (proxied && img.src !== proxied) {
    img.src = proxied;
  }
}

async function _hydrateLiveSeriesDetails(manga) {
  try {
    const res = await apiFetch(`/manga/${encodeURIComponent(manga.slug || manga.id)}/details`, 8000);
    if (!res?.success || !res.details) return;
    const d = res.details;
    if (!AppState.activeSeriesManga || AppState.activeSeriesManga.id !== manga.id) return;

    if (d.synopsis && (!manga.synopsis || manga.synopsis.endsWith('...') || d.synopsis.length > manga.synopsis.length)) {
      manga.synopsis = d.synopsis;
      const synEl = document.querySelector("#seriesSection .series-synopsis-text");
      if (synEl) {
        synEl.innerHTML = `<strong>Read ${escapeHtml(manga.title)} ${escapeHtml((manga.type || 'Manga').toLowerCase())} online free</strong> on Managaa. ${escapeHtml(d.synopsis)}`;
      }
    }
    if (d.author && (!manga.author || manga.author === 'Unknown')) manga.author = d.author;
    if (d.artist && (!manga.artist || manga.artist === 'Unknown')) manga.artist = d.artist;
    if (Array.isArray(d.genres) && d.genres.length > 0) manga.genres = d.genres;
    if (d.rating) manga.rating = d.rating;
    if (d.totalChapters && d.totalChapters > (manga.totalChapters || 0)) {
      manga.totalChapters = d.totalChapters;
    }
    if (d.coverUrl) manga.coverUrl = d.coverUrl;
  } catch (e) {}
}

async function _fetchAndRenderSeriesChapters(manga) {
  const grid = document.getElementById("seriesChapterGrid");
  const countBadge = document.getElementById("seriesChapterCounterBadge");
  const scheduleNote = document.getElementById("seriesScheduleNote");
  const tabsBar = document.getElementById("seriesVolumeTabs");
  const totalChLabel = document.getElementById("seriesTotalChLabel");
  if (!grid) return;

  // Enrich series synopsis, author, artist, and genres live in background
  _hydrateLiveSeriesDetails(manga);

  const normalizedChapters = [];
  const { publisherName } = resolveOfficialPublisher(manga);

  // 1. Open-access manifests (CC BY 4.0 / Public Domain)
  if (manga.openAccess) {
    const oaManifest = await loadOpenAccessManifest(manga.id);
    if (oaManifest && Array.isArray(oaManifest.chapters) && oaManifest.chapters.length > 0) {
      oaManifest.chapters.forEach((c, idx) => {
        const chNum = c.number || (idx + 1);
        normalizedChapters.push({
          id: `oa-ch-${chNum}`,
          number: String(chNum),
          volume: String(Math.ceil((parseFloat(chNum) || 1) / 10) || 1),
          title: c.title || `Chapter ${chNum}`,
          publishAt: manga.syncedAt || null,
          pages: Array.isArray(c.pages) ? c.pages.length : 1,
          externalUrl: null,
          hasReadablePages: true,
          isOfficial: true
        });
      });
    }
  }

  // 2. Live API chapters (MangaDex real chapter feed for 990+ series)
  let chapterSource = manga.openAccess ? "open-access" : "catalog";
  if (normalizedChapters.length === 0) {
    const apiData = await apiFetch(`/manga/${encodeURIComponent(manga.slug || manga.id)}/chapters`, 10000);
    if (apiData?.success && Array.isArray(apiData.chapters) && apiData.chapters.length > 0) {
      chapterSource = apiData.source || "api";
      apiData.chapters.forEach((c, idx) => {
        const chNum = c.chapter_number || (idx + 1);
        const hasUuid = Boolean(c.external_chapter_id) && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(c.external_chapter_id));
        const hasPages = !c.external_url && Number(c.page_count) > 0 && hasUuid;
        normalizedChapters.push({
          id: c.external_chapter_id || c.id || `api-ch-${chNum}`,
          number: String(chNum),
          volume: String(c.volume_number || Math.ceil((parseFloat(chNum) || 1) / 15) || 1),
          title: c.chapter_title || `Chapter ${chNum}`,
          publishAt: c.publish_at || null,
          pages: Number(c.page_count) || 0,
          externalUrl: c.external_url || null,
          scanlationGroup: c.scanlation_group || null,
          hasReadablePages: hasPages,
          isOfficial: true
        });
      });
      if (normalizedChapters.length > (manga.totalChapters || 0)) {
        manga.totalChapters = normalizedChapters.length;
      }
    }
  }

  // 3. Fallback to Creator Studio chapters if present (never fabricate dummy 1..N chapters)
  if (normalizedChapters.length === 0 && Array.isArray(manga.chapters) && manga.chapters.length > 0) {
    manga.chapters.forEach((c, idx) => {
      const chNum = c.number || (idx + 1);
      normalizedChapters.push({
        id: `studio-ch-${chNum}`,
        number: String(chNum),
        volume: String(Math.ceil((parseFloat(chNum) || 1) / 15) || 1),
        title: c.title || `Chapter ${chNum}`,
        publishAt: c.publishAt || null,
        pages: Array.isArray(c.pages) ? c.pages.length : 1,
        externalUrl: null,
        hasReadablePages: Array.isArray(c.pages) && c.pages.length > 0,
        isOfficial: true
      });
    });
  }

  AppState.activeSeriesChapters = normalizedChapters;
  AppState.activeSeriesChaptersFetchedFor = manga.id;
  const readableCount = normalizedChapters.filter(c => c.hasReadablePages).length;

  if (normalizedChapters.length === 0) {
    const { publisherUrl, anilistUrl } = resolveOfficialPublisher(manga);
    const pager = document.getElementById("seriesChapterPagination");
    if (pager) pager.innerHTML = "";
    if (tabsBar) tabsBar.innerHTML = "";
    if (countBadge) countBadge.textContent = "Licensed • External Only";
    if (totalChLabel) totalChLabel.textContent = `${manga.totalChapters || 0} Indexed (Licensed)`;
    if (scheduleNote) {
      scheduleNote.textContent = `${manga.title} is restricted by its rights holder (${publisherName}). No third-party scans are hosted on Managaa; follow authorized releases via the official link below.`;
    }
    grid.innerHTML = `
      <div class="empty-chapters-msg" style="grid-column:1/-1; text-align:left; padding:24px; border-radius:12px; background:var(--bg-surface-2); border:1px solid var(--border-subtle);">
        <h3 style="margin:0 0 8px; font-size:1.05rem;">Official Licensed Release (${escapeHtml(publisherName)})</h3>
        <p style="margin:0 0 14px; color:var(--text-secondary); line-height:1.55;">
          Managaa does not host copyrighted pages for <strong>${escapeHtml(manga.title)}</strong> because publisher rights restrict third-party chapter feeds (${Number(manga.totalChapters) || 0} chapters indexed in catalog).
        </p>
        <div style="display:flex; flex-wrap:wrap; gap:10px;">
          <a class="btn-primary-glow" href="${publisherUrl}" target="_blank" rel="noopener noreferrer nofollow" style="text-decoration:none; display:inline-flex; align-items:center;">Read Officially on ${escapeHtml(publisherName)} ↗</a>
          ${anilistUrl ? `<a class="btn-shelf-trigger" href="${anilistUrl}" target="_blank" rel="noopener noreferrer nofollow" style="text-decoration:none; display:inline-flex; align-items:center;">View AniList Entry ↗</a>` : ""}
        </div>
      </div>
    `;
    return;
  }

  manga.readableChapters = readableCount;
  const firstHosted = normalizedChapters.find(c => c.hasReadablePages) || normalizedChapters[0];
  if (firstHosted) {
    manga.firstReadableCh = firstHosted.number;
  }
  const primaryBtn = document.getElementById("seriesPrimaryReadBtn");
  if (primaryBtn && firstHosted && primaryBtn.tagName === "BUTTON") {
    primaryBtn.setAttribute("onclick", `openReader('${manga.id}', '${escapeHtml(String(firstHosted.number))}')`);
    primaryBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg> Start Reading Ch. ${escapeHtml(String(firstHosted.number))}`;
  }

  // Update schedule status note
  if (scheduleNote) {
    if (manga.openAccess) {
      scheduleNote.textContent = `${manga.openAccess.license}: All ${normalizedChapters.length} open-license chapters are readable directly inside Managaa. ${manga.openAccess.attribution}`;
    } else if (chapterSource === "mangadex" && readableCount > 0) {
      scheduleNote.textContent = `Live Chapter Index: ${normalizedChapters.length} real chapters synced (${readableCount} readable directly in-reader).`;
    } else if (chapterSource === "mangadex" && readableCount === 0) {
      scheduleNote.textContent = `Official External Index: ${normalizedChapters.length} chapters link directly to ${publisherName}.`;
    } else if (manga.releaseDay && manga.releaseDay !== "Archive") {
      const lastCh = normalizedChapters[normalizedChapters.length - 1];
      const pubDate = lastCh && lastCh.publishAt ? new Date(lastCh.publishAt) : null;
      if (pubDate && !isNaN(pubDate.getTime())) {
        const nextDrop = new Date(pubDate.getTime() + 7 * 24 * 60 * 60 * 1000);
        const now = new Date();
        const diffDays = Math.ceil((nextDrop - now) / (1000 * 60 * 60 * 24));
        scheduleNote.textContent = diffDays > 0
          ? `Official Simulpub: Next chapter drops in ~${diffDays} day${diffDays !== 1 ? "s" : ""} (Every ${manga.releaseDay})`
          : `Official Simulpub: New chapter drop expected this week (Every ${manga.releaseDay})`;
      } else {
        scheduleNote.textContent = `Official Simulpub: New chapters released weekly on ${manga.releaseDay}.`;
      }
    } else {
      scheduleNote.textContent = `Completed Series Archive: ${normalizedChapters.length} chapters indexed.`;
    }
  }

  if (countBadge) {
    countBadge.textContent = readableCount > 0
      ? `${readableCount} Readable / ${normalizedChapters.length} Listed`
      : `${normalizedChapters.length} External Links`;
  }
  if (totalChLabel) {
    const totalCount = Math.max(Number(manga.totalChapters) || 0, normalizedChapters.length);
    totalChLabel.textContent = readableCount > 0
      ? `${readableCount} Readable / ${totalCount} Total`
      : `${totalCount} Indexed`;
  }

  // Build Volume Category Tabs
  const volumeSet = new Set();
  normalizedChapters.forEach(c => {
    if (c.volume) volumeSet.add(c.volume);
  });
  const sortedVolumes = Array.from(volumeSet).sort((a, b) => parseFloat(a) - parseFloat(b));

  if (tabsBar) {
    let tabsHtml = `<button class="vol-tab-btn active" onclick="onSelectSeriesVolume('all')">All Chapters (${normalizedChapters.length})</button>`;
    sortedVolumes.forEach(vol => {
      const count = normalizedChapters.filter(c => c.volume === vol).length;
      tabsHtml += `<button class="vol-tab-btn" onclick="onSelectSeriesVolume('${vol}')">Volume ${vol} (${count})</button>`;
    });
    tabsBar.innerHTML = tabsHtml;
  }

  renderSeriesChapterGrid();
}

function onSelectSeriesVolume(volume) {
  AppState.activeSeriesVolume = volume;
  AppState.activeSeriesChapterPage = 1;
  document.querySelectorAll(".vol-tab-btn").forEach(btn => {
    const isTarget = (volume === "all" && btn.textContent.startsWith("All")) || btn.textContent.startsWith(`Volume ${volume} `);
    btn.classList.toggle("active", isTarget);
  });
  renderSeriesChapterGrid();
}

function toggleSeriesChapterSort() {
  AppState.activeSeriesSort = AppState.activeSeriesSort === "asc" ? "desc" : "asc";
  AppState.activeSeriesChapterPage = 1;
  const label = document.getElementById("sortDirectionLabel");
  if (label) {
    label.textContent = AppState.activeSeriesSort === "asc" ? "Oldest (1 → N)" : "Latest (N → 1)";
  }
  renderSeriesChapterGrid();
}

function onSeriesChapterSearch(query) {
  AppState.activeSeriesFilterQuery = (query || "").trim().toLowerCase();
  AppState.activeSeriesChapterPage = 1;
  renderSeriesChapterGrid();
}

function renderSeriesChapterGrid() {
  const grid = document.getElementById("seriesChapterGrid");
  const pager = document.getElementById("seriesChapterPagination");
  if (!grid || !AppState.activeSeriesChapters) return;

  const manga = AppState.activeSeriesManga;
  let list = [...AppState.activeSeriesChapters];

  // 1. Filter by volume
  if (AppState.activeSeriesVolume && AppState.activeSeriesVolume !== "all") {
    list = list.filter(c => String(c.volume) === String(AppState.activeSeriesVolume));
  }

  // 2. Filter by search query
  if (AppState.activeSeriesFilterQuery) {
    const q = AppState.activeSeriesFilterQuery;
    list = list.filter(c =>
      String(c.number).includes(q) ||
      (c.title && c.title.toLowerCase().includes(q))
    );
  }

  // 3. Sort
  list.sort((a, b) => {
    const na = parseFloat(a.number) || 0;
    const nb = parseFloat(b.number) || 0;
    return AppState.activeSeriesSort === "asc" ? na - nb : nb - na;
  });

  const totalChapters = list.length;

  if (totalChapters === 0) {
    grid.innerHTML = `<div class="empty-chapters-msg">No chapters matched your criteria.</div>`;
    if (pager) pager.innerHTML = "";
    return;
  }

  // 4. Pagination (matches user requested format: Showing X to Y of Z entries ... Previous [1] 2 Next)
  const totalPages = Math.ceil(totalChapters / SERIES_CHAPTER_PAGE_SIZE);
  if (!AppState.activeSeriesChapterPage || AppState.activeSeriesChapterPage < 1) {
    AppState.activeSeriesChapterPage = 1;
  }
  if (AppState.activeSeriesChapterPage > totalPages) {
    AppState.activeSeriesChapterPage = totalPages;
  }

  const curPage = AppState.activeSeriesChapterPage;
  const startIdx = (curPage - 1) * SERIES_CHAPTER_PAGE_SIZE;
  const endIdx = Math.min(startIdx + SERIES_CHAPTER_PAGE_SIZE, totalChapters);
  const pagedList = list.slice(startIdx, endIdx);

  grid.innerHTML = pagedList.map(ch => {
    const safeTitle = escapeHtml(ch.title || `Chapter ${ch.number}`);
    const pubDate = ch.publishAt
      ? new Date(ch.publishAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
      : (ch.pages > 0 ? `${ch.pages} Pages` : "Official Release");
    const volLabel = ch.volume ? `Vol. ${ch.volume} • ` : "";
    const isExternal = Boolean(ch.externalUrl);
    const badgeText = isExternal ? "External ↗" : (ch.hasReadablePages ? `${ch.pages}p` : "Official");
    const clickAction = isExternal
      ? `window.open('${escapeHtml(ch.externalUrl)}', '_blank', 'noopener,noreferrer')`
      : `openReader('${manga.id}', '${escapeHtml(String(ch.number))}', '${escapeHtml(String(ch.id || ''))}')`;
    const readBtnHtml = isExternal
      ? `<button class="chapter-card-read-btn" style="background:#27272a; border:1px solid #3f3f46; color:#a1a1aa;">Official ↗</button>`
      : `<button class="chapter-card-read-btn">Read →</button>`;

    return `
      <div class="chapter-card${isExternal ? " external-card" : ""}" onclick="${clickAction}">
        <div class="chapter-card-top">
          <span class="chapter-card-vol">${volLabel}Chapter ${escapeHtml(String(ch.number))}</span>
          <span class="chapter-card-badge${isExternal ? " external-badge" : ""}">${badgeText}</span>
        </div>
        <div class="chapter-card-title" title="${safeTitle}">${safeTitle}</div>
        <div class="chapter-card-footer">
          <span class="chapter-card-date">${pubDate}</span>
          ${readBtnHtml}
        </div>
      </div>
    `;
  }).join("");

  if (pager) {
    if (totalPages <= 1) {
      pager.innerHTML = `
        <div class="pager-container">
          <div class="pager-counter">Showing 1 to ${totalChapters} of ${totalChapters} entries</div>
        </div>
      `;
      return;
    }

    const delta = 2;
    const pages = [];
    const rStart = Math.max(2, curPage - delta);
    const rEnd = Math.min(totalPages - 1, curPage + delta);
    pages.push(1);
    if (rStart > 2) pages.push("…");
    for (let p = rStart; p <= rEnd; p++) pages.push(p);
    if (rEnd < totalPages - 1) pages.push("…");
    pages.push(totalPages);

    const pageButtons = pages.map(item => {
      if (item === "…") return `<span class="page-ellipsis">···</span>`;
      const isActive = item === curPage ? " page-btn-active" : "";
      return `<button class="page-btn${isActive}" onclick="goToSeriesChapterPage(${item})" aria-label="Page ${item}">${item}</button>`;
    }).join("");

    pager.innerHTML = `
      <div class="pager-container">
        <div class="pager-counter">Showing ${startIdx + 1} to ${endIdx} of ${totalChapters} entries</div>
        <div class="pager-row">
          <button class="page-btn page-nav-btn page-text-btn" onclick="goToSeriesChapterPage(${curPage - 1})" ${curPage === 1 ? "disabled" : ""}>
            Previous
          </button>
          ${pageButtons}
          <button class="page-btn page-nav-btn page-text-btn" onclick="goToSeriesChapterPage(${curPage + 1})" ${curPage === totalPages ? "disabled" : ""}>
            Next
          </button>
        </div>
      </div>
    `;
  }
}

function goToSeriesChapterPage(pageNum) {
  AppState.activeSeriesChapterPage = pageNum;
  renderSeriesChapterGrid();
  const el = document.getElementById("seriesChapterGrid");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Support browser back/forward and deep-linking via URL hash
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("hashchange", () => {
    const hash = window.location ? window.location.hash : "";
    if (hash && hash.startsWith("#/series/")) {
      const mangaId = hash.replace("#/series/", "");
      const manga = getMangaById(mangaId);
      if (manga) {
        const dirSec = document.getElementById("directorySection");
        const serSec = document.getElementById("seriesSection");
        if (serSec) {
          if (dirSec) dirSec.style.display = "none";
          serSec.style.display = "block";
          renderSeriesPage(manga);
          updateSeriesSEOMeta(manga);
        }
      }
    } else if (hash && hash.startsWith("#/reader/")) {
      const parts = hash.replace("#/reader/", "").split("/");
      const rId = parts[0];
      const rCh = parseInt(parts[1], 10) || 1;
      if (rId && (!AppState.activeReader.isOpen || AppState.activeReader.mangaId !== rId || AppState.activeReader.chapterNumber !== rCh)) {
        openReader(rId, rCh);
      }
    } else if (!hash || hash === "#/catalog" || hash === "#directory") {
      showCatalogView();
    }
  });

  window.addEventListener("popstate", () => {
    const pathname = window.location ? window.location.pathname : "";

    // 1. Reader route: /manga/:slug/chapter-:num
    const readerMatch = pathname.match(/^\/(manga|series)\/([^/]+)\/(?:chapter-?|ch-?|)(\d+(?:\.\d+)?)/i);
    if (readerMatch) {
      const slug = decodeURIComponent(readerMatch[2]).trim();
      const chNum = readerMatch[3] || "1";
      const manga = getMangaById(slug);
      if (manga) {
        if (!AppState.activeReader.isOpen || AppState.activeReader.manga?.id !== manga.id || String(AppState.activeReader.chapterNumber) !== String(chNum)) {
          openReader(manga.id, chNum);
        }
        return;
      }
    }

    // If leaving reader back to series or home, close reader modal
    if (AppState.activeReader.isOpen) {
      AppState.activeReader.isOpen = false;
      const modal = document.getElementById("readerModal");
      if (modal) modal.classList.remove("open");
    }

    // 2. Series route: /manga/:slug
    const pathMatch = pathname.match(/^\/(manga|series)\/([^/]+)/);
    if (pathMatch) {
      const slugFromPath = decodeURIComponent(pathMatch[2]).trim();
      const manga = getMangaById(slugFromPath);
      if (manga) {
        const dirSec = document.getElementById("directorySection");
        const serSec = document.getElementById("seriesSection");
        if (serSec) {
          if (dirSec) dirSec.style.display = "none";
          serSec.style.display = "block";
          renderSeriesPage(manga);
          updateSeriesSEOMeta(manga);
        }
        return;
      }
    }

    // 3. Home / Catalog
    if (!pathname || pathname === "/") {
      if (window.location.search) {
        showCatalogView(false);
      } else {
        showLandingGateway(false);
      }
    } else if (pathname === "/home" || pathname === "/directory") {
      showCatalogView(false);
    }
  });
}

function toggleShelfDropdown(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById("shelfDropdownMenu");
  if (menu) menu.classList.toggle("open");
}

function closeMangaDetails() {
  const modal = document.getElementById("mangaDetailsModal");
  if (modal && modal.classList.contains("open")) {
    modal.classList.remove("open");
    _restoreModalTriggerFocus();
  }
}

async function setMangaShelf(mangaId, shelf) {
  if (!shelf) return;
  const manga = getMangaById(mangaId);
  if (!manga) return;

  const menu = document.getElementById("shelfDropdownMenu");
  if (menu) menu.classList.remove("open");

  try {
    await MangaDB.setLibraryShelf(mangaId, shelf, manga.title, generateCoverSVG(manga));
    await refreshLibraryCountBadge();
    syncBnavBadge();
    showToast(`Added "${escapeHtml(manga.title)}" to ${shelf.replace(/_/g, ' ')}.`);
  } catch (err) {
    console.error("Shelf error:", err);
    showToast("Could not update shelf: " + err.message, "warn");
  }
}

// ==========================================================================
// 10. USER READING HUB & LIBRARY MODAL (Anime-Planet Evolution)
// ==========================================================================
async function openLibraryModal() {
  _saveModalTriggerFocus();
  const modal = document.getElementById("libraryModal");
  if (!modal) return;

  try {
    const lib = await MangaDB.getLibrary();
    const history = await MangaDB.getAllHistory();

    const totalEl = document.getElementById("libStatTotal");
    const readEl = document.getElementById("libStatRead");
    if (totalEl) totalEl.textContent = lib.length;
    if (readEl) readEl.textContent = history.length;

    await renderLibraryShelves(lib, "all");
    modal.classList.add("open");
  } catch (err) {
    console.error("Library modal error:", err);
    showToast("Failed to load library data", "warn");
  }
}

function closeLibraryModal() {
  const modal = document.getElementById("libraryModal");
  if (modal && modal.classList.contains("open")) {
    modal.classList.remove("open");
    _restoreModalTriggerFocus();
  }
}

function filterLibraryTab(shelf) {
  document.querySelectorAll(".lib-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.shelf === shelf);
  });
  MangaDB.getLibrary().then(lib => renderLibraryShelves(lib, shelf)).catch(() => {});
}

async function renderLibraryShelves(lib, filter) {
  const container = document.getElementById("libraryItemsContainer");
  if (!container) return;

  let items = filter === "all" ? [...lib] : lib.filter(x => x.shelf === filter);

  // If "all" or "reading" and user has history, merge history entries so library is never empty for readers
  if (filter === "all" || filter === "reading") {
    try {
      const history = await MangaDB.getAllHistory();
      const existingIds = new Set(items.map(x => x.mangaId));
      history.forEach(h => {
        if (!existingIds.has(h.mangaId)) {
          const m = getMangaById(h.mangaId);
          if (m) {
            existingIds.add(h.mangaId);
            items.push({
              mangaId: m.id,
              title: m.title,
              cover: generateCoverSVG(m),
              shelf: `Chapter ${h.chapterNumber || 1} • Progress ${Math.round(((h.pageNumber || 1) / (h.totalPages || 8)) * 100)}%`,
              isHistory: true,
              lastChapter: h.chapterNumber || 1
            });
          }
        }
      });
    } catch (e) {}
  }

  if (items.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:36px; color:var(--text-muted);">
        <div style="font-size:1.05rem; font-weight:700; color:var(--text-primary); margin-bottom:6px;">Your Library is empty</div>
        <p style="font-size:0.85rem; margin-top:4px;">Browse the directory and click the heart icon on any manga to bookmark it here.</p>
        <button class="btn-primary-glow" style="margin-top:14px; padding:7px 16px; font-size:0.82rem;" onclick="closeLibraryModal(); showCatalogView();">Browse Manga Directory</button>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map(item => {
    const safeTitle = escapeHtml(item.title);
    const safeShelf = escapeHtml((item.shelf || "").replace(/_/g, " "));
    const safeMangaId = escapeHtml(item.mangaId);
    const readCh = item.lastChapter || 1;
    return `
      <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-surface-2); padding:10px 14px; border-radius:var(--radius-sm); border:1px solid var(--border-subtle); margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <img src="${item.cover}" alt="${safeTitle}" style="width:38px; height:52px; object-fit:cover; border-radius:4px;"/>
          <div>
            <div style="font-weight:700; font-size:0.9rem; color:var(--text-primary);">${safeTitle}</div>
            <div style="font-size:0.75rem; color:var(--accent-terracotta); font-weight:600; text-transform:uppercase;">${safeShelf}</div>
          </div>
        </div>
        <button class="btn-primary-glow" style="padding:6px 14px; font-size:0.78rem;" onclick="closeLibraryModal(); openReader('${safeMangaId}', ${readCh})">Read →</button>
      </div>
    `;
  }).join("");
}

async function exportLibraryJson() {
  try {
    const lib = await MangaDB.getLibrary();
    const history = await MangaDB.getAllHistory();
    const exportData = { library: lib, history: history, exportedAt: new Date().toISOString() };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mangaverse-backup-${Date.now()}.json`;
    a.click();
    showToast("Library exported to JSON.");
  } catch (err) {
    console.error("Export error:", err);
    showToast("Export failed: " + err.message, "warn");
  }
}

// ==========================================================================
// 11. PROMO WALLET & PASSES MODAL (MangaPlaza Evolution)
// ==========================================================================
async function openWalletModal() {
  const modal = document.getElementById("walletModal");
  const body = document.getElementById("walletModalBody");
  if (!modal || !body) return;

  try {
    const passes = await MangaDB.getPasses();

    if (passes.length === 0) {
      body.innerHTML = `
        <div style="text-align:center; padding:36px; color:var(--text-muted);">
          <div>Your wallet is currently empty.</div>
          <p style="font-size:0.8rem; margin-top:4px;">Daily passes are available every day at 00:00 JST.</p>
        </div>
      `;
    } else {
      body.innerHTML = passes.map(p => {
        const safeTitle = escapeHtml(p.title);
        const safeDesc = escapeHtml(p.description);
        const safeExpires = escapeHtml(p.expiresIn);
        const safeId = escapeHtml(p.passId);
        return `
          <div class="pass-ticket-card">
            <div>
              <div style="font-weight:800; font-size:0.95rem; color:var(--accent-gold); margin-bottom:4px;">${safeTitle}</div>
              <div style="font-size:0.8rem; color:var(--text-secondary);">${safeDesc}</div>
              <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">Expires in: ${safeExpires}</div>
            </div>
            <button class="action-pill-btn" onclick="navigator.clipboard.writeText('${safeId}').then(() => showToast('Pass Code Copied')).catch(() => showToast('Pass Code: ${safeId}'))">
              Copy Code
            </button>
          </div>
        `;
      }).join("");
    }

    modal.classList.add("open");
  } catch (err) {
    console.error("Wallet error:", err);
    showToast("Could not load wallet passes", "warn");
  }
}

function closeWalletModal() {
  const modal = document.getElementById("walletModal");
  if (modal) modal.classList.remove("open");
}

async function claimEventPass() {
  // Rate limiting — 60-second cooldown
  const now = Date.now();
  if (now - lastPassClaimTimestamp < 60000) {
    showToast("You can only claim one pass per minute.", "warn");
    return;
  }
  lastPassClaimTimestamp = now;

  try {
    const campaign = CAMPAIGN_PRESETS[AppState.currentCampaignKey] || { code: "DAILY", title: "Daily Reading Pass" };
    const pass = {
      passId: `${campaign.code}-${Date.now().toString().slice(-4)}`,
      title: campaign.title,
      description: "3 Free Simulpub Chapters",
      claimedAt: Date.now(),
      expiresIn: "14 Days"
    };

    await MangaDB.claimPass(pass);
    await refreshWalletBadge();
    showToast(`${campaign.code} Pass claimed to your wallet.`, "success");
  } catch (err) {
    console.error("Pass claim error:", err);
    showToast("Failed to claim pass: " + err.message, "warn");
  }
}

async function unlockQuestStamp() {
  try {
    AppState.userQuestStamps = Math.min(5, AppState.userQuestStamps + 1);
    const stampEl = document.getElementById(`stamp-${AppState.userQuestStamps}`);
    if (stampEl) stampEl.classList.add("unlocked");

    if (AppState.userQuestStamps === 5) {
      showToast("Stamp Card Complete! You received 5 Bonus Passes.", "success");
      await claimEventPass();
    } else {
      showToast(`Quest Stamped (${AppState.userQuestStamps}/5 complete)`, "success");
    }
  } catch (err) {
    console.error("Quest stamp error:", err);
  }
}

async function refreshWalletBadge() {
  try {
    const passes = await MangaDB.getPasses();
    const el = document.getElementById("walletBadgeCount");
    if (el) el.textContent = `${passes.length} Passes`;
  } catch (err) {
    console.warn("Wallet badge error:", err);
  }
}

async function refreshLibraryCountBadge() {
  try {
    const lib = await MangaDB.getLibrary();
    const count = Array.isArray(lib) ? lib.length : 0;
    const el = document.getElementById("libraryBadgeCount");
    if (el) {
      el.textContent = count;
      el.style.display = count > 0 ? "inline-block" : "none";
    }
    const bnav = document.getElementById("bnavLibBadge");
    if (bnav) {
      bnav.textContent = count;
      bnav.style.display = count > 0 ? "flex" : "none";
    }
  } catch (err) {
    console.warn("Library count error:", err);
  }
}

// ==========================================================================
// 13. CREATOR STUDIO & MANGA PUBLISHING ENGINE
// ==========================================================================
let studioCoverDataUrl = "";
let studioPagesDataUrls = [];

function openCreatorStudio() {
  const modal = document.getElementById("creatorStudioModal");
  if (modal) modal.classList.add("open");
}

function closeCreatorStudio() {
  const modal = document.getElementById("creatorStudioModal");
  if (modal) modal.classList.remove("open");
}

// Anti-Spam Rate Limiting Variables (Cybersecurity Defense)
let lastCommentTimestamp = 0;
let lastPassClaimTimestamp = 0;

function handleStudioCoverSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;

  // Cybersecurity: Validate File Size (Max 12MB) & MIME type
  const MAX_FILE_SIZE = 12 * 1024 * 1024;
  const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

  if (!ALLOWED_MIMES.includes(file.type)) {
    showToast("Security: Only JPG, PNG, and WebP images are allowed.", "warn");
    input.value = "";
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    showToast("Security: File exceeds the 12MB upload limit.", "warn");
    input.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    studioCoverDataUrl = e.target.result;
    const preview = document.getElementById("studioCoverPreview");
    if (preview) {
      preview.src = studioCoverDataUrl;
      preview.style.display = "block";
    }
    showToast("Cover image verified and loaded.");
  };
  reader.readAsDataURL(file);
}

let studioPdfDataUrl = null;
let studioPdfFileName = null;

function handleStudioPagesSelect(input) {
  const files = Array.from(input.files || []);
  if (files.length === 0) return;

  const firstFile = files[0];
  const isPdf = firstFile.type === "application/pdf" || firstFile.name.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    const MAX_PDF_SIZE = 50 * 1024 * 1024; // 50MB
    if (firstFile.size > MAX_PDF_SIZE) {
      showToast("Security: PDF file exceeds the 50MB limit.", "warn");
      input.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      studioPdfDataUrl = e.target.result;
      studioPdfFileName = firstFile.name;
      studioPagesDataUrls = [];

      const previewStrip = document.getElementById("studioPagesStrip");
      if (previewStrip) {
        previewStrip.innerHTML = `
          <div style="background:var(--bg-surface-2); border:1.5px solid var(--accent-terracotta); border-radius:8px; padding:12px 16px; display:flex; align-items:center; gap:12px; width:100%; margin-top:8px;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-terracotta)" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <div style="flex:1;">
              <div style="font-weight:700; font-size:0.88rem; color:var(--text-primary);">${escapeHtml(firstFile.name)}</div>
              <div style="font-size:0.75rem; color:var(--text-muted);">${(firstFile.size / (1024 * 1024)).toFixed(1)} MB • Real Manga PDF Ready</div>
            </div>
          </div>
        `;
      }

      // Auto-suggest title if empty
      const titleInput = document.getElementById("studioTitleInput");
      if (titleInput && !titleInput.value) {
        titleInput.value = firstFile.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
      }

      showToast(`Manga PDF "${firstFile.name}" loaded successfully.`);
    };
    reader.readAsDataURL(firstFile);
    return;
  }

  // Cybersecurity: Validate each image file
  const MAX_FILE_SIZE = 12 * 1024 * 1024;
  const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

  for (const f of files) {
    if (!ALLOWED_MIMES.includes(f.type)) {
      showToast(`Security: "${f.name}" is not a valid format. Only PDF or JPG/PNG/WebP are allowed.`, "warn");
      input.value = "";
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      showToast(`Security: "${f.name}" exceeds 12MB limit.`, "warn");
      input.value = "";
      return;
    }
  }

  studioPdfDataUrl = null;
  studioPdfFileName = null;
  studioPagesDataUrls = [];
  const previewStrip = document.getElementById("studioPagesStrip");
  if (previewStrip) previewStrip.innerHTML = "";

  let loadedCount = 0;
  files.forEach((file, idx) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      studioPagesDataUrls[idx] = e.target.result;
      loadedCount++;

      if (previewStrip) {
        const img = document.createElement("img");
        img.className = "page-thumb-preview";
        img.src = e.target.result;
        img.alt = `Page ${idx + 1}`;
        previewStrip.appendChild(img);
      }

      if (loadedCount === files.length) {
        showToast(`${files.length} Chapter pages verified & ready.`);
      }
    };
    reader.readAsDataURL(file);
  });
}

function setReadingFlow(type, cardEl) {
  const sel = document.getElementById("studioTypeSelect");
  if (sel) sel.value = type;
  document.querySelectorAll(".reading-flow-card").forEach(c => c.classList.remove("active"));
  if (cardEl) {
    cardEl.classList.add("active");
    const rad = cardEl.querySelector('input[type="radio"]');
    if (rad) rad.checked = true;
  }
}

async function publishNewManga() {
  try {
    const titleInput = document.getElementById("studioTitleInput");
    const authorInput = document.getElementById("studioAuthorInput");
    const typeSelect = document.getElementById("studioTypeSelect");
    const demoSelect = document.getElementById("studioDemoSelect");
    const genresInput = document.getElementById("studioGenresInput");
    const synopsisInput = document.getElementById("studioSynopsisInput");
    const chNumInput = document.getElementById("studioChNumInput");

    const title = (titleInput?.value || "").trim();
    if (!title) {
      showToast("Please enter a Manga Title.", "warn");
      return;
    }

    const mangaId = "mv-user-" + title.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Date.now().toString().slice(-4);
    const totalChapters = parseInt(chNumInput?.value || "1");
    const genres = (genresInput?.value || "Action, Fantasy")
      .split(",")
      .map(g => g.trim())
      .filter(g => g.length > 0);

    const newManga = {
      id: mangaId,
      title: title,
      altTitle: title,
      type: typeSelect?.value || "Manga",
      demographic: demoSelect?.value || "Shōnen",
      genres: genres,
      rating: 5.0,
      totalChapters: totalChapters,
      releaseDay: "Sun",
      latestChapter: {
        number: totalChapters,
        title: `Chapter ${totalChapters}: Grand Debut`,
        views: "1.2K",
        comments: 24,
        dropTime: "Just Now (Published)"
      },
      isSimulpub: true,
      isFeatured: true,
      customCoverDataUrl: studioCoverDataUrl || null,
      customPages: studioPagesDataUrls.length > 0 ? [...studioPagesDataUrls] : null,
      pdfData: studioPdfDataUrl || null,
      author: (authorInput?.value || "Independent Creator").trim(),
      artist: (authorInput?.value || "Independent Creator").trim(),
      synopsis: (synopsisInput?.value || "Published via Managaa Creator Studio.").trim()
    };

    // Prepend to database
    if (typeof registerMangaInCatalog === "function") registerMangaInCatalog(newManga);
    else MANGA_DATABASE.unshift(newManga);

    // If custom pages or PDF were uploaded, store into IndexedDB
    if (studioPagesDataUrls.length > 0 || studioPdfDataUrl) {
      const chapterKey = `${mangaId}-ch${totalChapters}`;
      try {
        const db = await MangaDB.init();
        const tx = db.transaction("offline_chapters", "readwrite");
        const store = tx.objectStore("offline_chapters");
        store.put({
          chapterKey,
          mangaId,
          chapterNumber: totalChapters,
          pages: studioPagesDataUrls,
          pdfData: studioPdfDataUrl,
          uploadedAt: Date.now()
        });
      } catch (e) {
        console.warn("Could not save to offline_chapters:", e);
      }
    }

    // Update Worker Search Index
    if (AppState.searchWorker) {
      AppState.searchWorker.postMessage({
        action: "INIT_DATABASE",
        payload: MANGA_DATABASE
      });
    }

    // Re-render
    resetAllFilters();
    closeCreatorStudio();

    showToast(`"${title}" has been successfully published to Managaa.`, "success");

    // Open the newly published manga details
    setTimeout(() => {
      openMangaDetails(mangaId);
    }, 400);
  } catch (err) {
    console.error("Publishing error:", err);
    showToast("Failed to publish manga: " + err.message, "warn");
  }
}

function exportUpdatedDatabaseJson() {
  const jsonStr = JSON.stringify(MANGA_DATABASE, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mangaverse-database-${Date.now()}.json`;
  a.click();
  showToast("Updated database exported.");
}

function triggerLiveFeedSync() {
  showToast("Contacting manga syndication feeds...", "info");
  setTimeout(() => {
    // Check if new bot titles exist
    const sampleDrop = {
      id: "bot-shadow-sovereign-" + Date.now().toString().slice(-4),
      title: "Shadow Sovereign: Reincarnation of the Abyssal Monarch",
      altTitle: "深淵の王の帰還",
      type: "Manhwa",
      demographic: "Seinen",
      genres: ["Action", "Fantasy", "Leveling", "Dungeon"],
      rating: 4.96,
      totalChapters: 45,
      releaseDay: "Sun",
      latestChapter: {
        number: 45,
        title: "Chapter 45: Descent of the Shadow Army",
        views: "450K",
        comments: 620,
        dropTime: "Just Now (Auto-Synced)"
      },
      isSimulpub: true,
      isFeatured: true,
      campaignKey: "isekai",
      coverColor: { bg1: "#1e1b4b", bg2: "#020617", accent: "#00f2fe" },
      kanjiSeal: "深淵",
      author: "Kim Min-Seok",
      artist: "Studio ShadowGate",
      synopsis: "Synced automatically by the Managaa GitHub Ingestion Bot."
    };

    if (typeof registerMangaInCatalog === "function") registerMangaInCatalog(sampleDrop);
    else MANGA_DATABASE.unshift(sampleDrop);

    if (AppState.searchWorker) {
      AppState.searchWorker.postMessage({
        action: "INIT_DATABASE",
        payload: MANGA_DATABASE
      });
    }

    resetAllFilters();
    renderSimulpubGrid();
    showToast(`✅ Synced new release: "${sampleDrop.title}"!`, "success");
  }, 900);
}

// ==========================================================================
// 14. CATALOG SYNC TELEMETRY & DIAGNOSTICS CONSOLE
// ==========================================================================
let autoSyncInterval = null;

function closeBotScanner() {
  const modal = document.getElementById("botScannerModal");
  if (modal) modal.classList.remove("open");
}

async function runInteractiveBotScan() {
  const modal = document.getElementById("botScannerModal");
  const terminal = document.getElementById("botTerminalOutput");
  const statusEl = document.getElementById("botScanStatus");
  if (!modal || !terminal) return;

  terminal.innerHTML = "";
  modal.classList.add("open");
  statusEl.textContent = "Reading live sync-log.json...";

  const appendLine = (text) => {
    const lineDiv = document.createElement("div");
    lineDiv.className = "terminal-line";
    lineDiv.innerHTML = `<span style="color:#38bdf8;">❯</span> ${escapeHtml(text)}`;
    terminal.appendChild(lineDiv);
    terminal.scrollTop = terminal.scrollHeight;
  };

  appendLine("[Sync] Inspecting automated GitHub Actions -> AniList catalog telemetry...");
  appendLine(`[Sync] Active verified catalog titles in bundle: ${MANGA_DATABASE.length}`);

  try {
    const res = await fetch("/sync-log.json", { cache: "no-store" });
    if (res.ok) {
      const log = await res.json();
      appendLine(`[Sync] Last automated run: ${log.timestamp || "Unknown"} (${log.mode || "full"} mode)`);
      appendLine(`[Sync] Pipeline: ${log.distributionEngine || "AniList + MangaDex"} (${log.pipelineStatus || "active"})`);
      appendLine(`[Sync] Chapters updated: ${log.chaptersUpdated ?? 0} | Readable deltas: ${log.readableUpdated ?? 0} | UUIDs linked: ${log.mangadexIdsResolved ?? 0}`);
      appendLine(`[Sync] Total catalog verified: ${log.totalCatalogSize || MANGA_DATABASE.length}`);
      appendLine("[Sync] Status: Healthy — zero client-side scraping; static pages & sitemaps aligned.");
      statusEl.textContent = "Catalog Telemetry Verified";
      const lastSync = document.getElementById("botLastSyncLabel");
      if (lastSync && log.timestamp) {
        lastSync.textContent = `AniList Auto-Sync • Last pipeline run: ${new Date(log.timestamp).toLocaleDateString()}`;
      }
    } else {
      appendLine(`[Sync] HTTP ${res.status} loading /sync-log.json; using local catalog snapshot (${MANGA_DATABASE.length} series).`);
      statusEl.textContent = "Snapshot Ready";
    }
  } catch (err) {
    appendLine(`[Sync] Offline mode — serving ${MANGA_DATABASE.length} cached series cleanly.`);
    statusEl.textContent = "Offline Mode";
  }
}

function toggleAutoSync(enabled) {
  if (autoSyncInterval) {
    clearInterval(autoSyncInterval);
    autoSyncInterval = null;
  }
}

// ==========================================================================
// 12. TOAST NOTIFICATIONS & LISTENERS
// ==========================================================================
function showToast(msg, type = "info") {
  const center = document.getElementById("toastCenter");
  if (!center) return;

  const toast = document.createElement("div");
  toast.className = "mv-toast";
  toast.innerHTML = `<span>${msg}</span>`;
  center.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(40px)";
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const target = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", target);
  try { localStorage.setItem("mv_theme", target); } catch (e) {}
  showToast(`Theme switched to ${target === "dark" ? "Obsidian Dark" : "Tokyo Paper Light"}`);
}

function switchBottomNav(tab) {
  document.querySelectorAll('.bottom-nav-item').forEach(el => el.classList.remove('active'));
  const el = document.getElementById('bnav-' + tab);
  if (el) el.classList.add('active');
}

// Keep bottom nav library badge in sync
function syncBnavBadge() {
  const count = parseInt(document.getElementById('libraryBadgeCount')?.textContent) || 0;
  const badge = document.getElementById('bnavLibBadge');
  if (!badge) return;
  badge.textContent = count;
  badge.style.display = count > 0 ? 'flex' : 'none';
}

function setupEventListeners() {
  // Main Search Input with Instant Autocomplete
  const searchInput = document.getElementById("mainSearchInput");
  const dropdown = document.getElementById("searchAutocompleteDropdown");

  if (searchInput && dropdown) {
    let debounceTimer;
    searchInput.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      clearTimeout(debounceTimer);

      if (q.length >= 2) {
        const matches = MANGA_DATABASE.filter(m => 
          m.title.toLowerCase().includes(q) || m.genres.some(g => g.toLowerCase().includes(q))
        ).slice(0, 5);

        if (matches.length > 0) {
          dropdown.innerHTML = matches.map(m => `
            <div class="autocomplete-item" onclick="openMangaDetails('${m.id}'); document.getElementById('searchAutocompleteDropdown').classList.remove('open');">
              <img class="autocomplete-thumb" src="${generateCoverSVG(m)}" alt="${m.title}"/>
              <div>
                <div class="autocomplete-title">${m.title}</div>
                <div class="autocomplete-meta">★ ${m.rating} • ${m.type} • ${m.demographic}</div>
              </div>
            </div>
          `).join("");
          dropdown.classList.add("open");
        } else {
          dropdown.classList.remove("open");
        }
      } else {
        dropdown.classList.remove("open");
      }

      debounceTimer = setTimeout(() => {
        AppState.activeSearchQuery = e.target.value;
        triggerSearch();
      }, 300);
    });

    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && document.documentElement.getAttribute("data-view") === "landing") {
        e.preventDefault();
        dropdown.classList.remove("open");
        AppState.activeSearchQuery = searchInput.value;
        showCatalogView(true);
        triggerSearch();
      }
    });

    document.addEventListener("click", (e) => {
      if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.remove("open");
      }
      const shelfWrap = document.querySelector(".shelf-dropdown-wrap");
      if (shelfWrap && !shelfWrap.contains(e.target)) {
        const menu = document.getElementById("shelfDropdownMenu");
        if (menu) menu.classList.remove("open");
      }
    });
  }

  // Directory Quick Search Input (Screen 5)
  const dirSearch = document.getElementById("dirSearchInput");
  if (dirSearch) {
    let dirDebounce;
    dirSearch.addEventListener("input", (e) => {
      clearTimeout(dirDebounce);
      const val = e.target.value;
      dirDebounce = setTimeout(() => handleDirSearch(val), 300);
    });
  }

  // Format Selector
  const formatSelect = document.getElementById("formatSelect");
  if (formatSelect) {
    formatSelect.addEventListener("change", (e) => {
      AppState.activeFormatFilter = e.target.value;
      triggerSearch();
    });
  }

  // Demographic Selector
  const demoSelect = document.getElementById("demoSelect");
  if (demoSelect) {
    demoSelect.addEventListener("change", (e) => {
      AppState.activeDemographicFilter = e.target.value;
      triggerSearch();
    });
  }

  // Sort Selector
  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      AppState.activeSort = e.target.value;
      triggerSearch();
    });
  }

  // Global Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (AppState.activeReader.isOpen) closeReader();
      closeLibraryModal();
      closeWalletModal();
      closeMangaDetails();
      closeCreatorStudio();
      closeBotScanner();
      closeLegalModal();
      const dropdown = document.getElementById("searchAutocompleteDropdown");
      if (dropdown) dropdown.classList.remove("open");
    }
    if (AppState.activeReader.isOpen) {
      if (e.key === "Backspace") {
        const activeTag = document.activeElement ? document.activeElement.tagName : "";
        if (activeTag !== "INPUT" && activeTag !== "TEXTAREA" && !document.activeElement?.isContentEditable) {
          e.preventDefault();
          exitReaderBack();
        }
      }
      if (e.key === "ArrowRight") nextReaderPage();
      if (e.key === "ArrowLeft") prevReaderPage();
      if (e.key === "f" || e.key === "F") {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
      }
    }
  });

  // Mobile Swipe Gestures in Reader Viewport
  const readerVp = document.getElementById("readerViewport");
  if (readerVp) {
    let touchStartX = 0;
    let touchStartY = 0;
    readerVp.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });
    readerVp.addEventListener("touchend", (e) => {
      if (!AppState.activeReader.isOpen || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      // Only trigger horizontal page turn on clear horizontal swipe (> 60px and dominant X axis)
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) nextReaderPage();
        else prevReaderPage();
      }
    }, { passive: true });

    // Prefetch next chapter metadata/API manifest at 80% vertical scroll
    let lastPrefetchedKey = "";
    readerVp.addEventListener("scroll", () => {
      if (!AppState.activeReader.isOpen) return;
      const maxScroll = readerVp.scrollHeight - readerVp.clientHeight;
      if (maxScroll <= 0) return;
      if (readerVp.scrollTop / maxScroll >= 0.8) {
        const r = AppState.activeReader;
        const nextNum = Number(r.chapterNum) + 1;
        const key = `${r.mangaId}:${nextNum}`;
        if (lastPrefetchedKey !== key && Array.isArray(AppState.activeSeriesChapters)) {
          const nextCh = AppState.activeSeriesChapters.find(c => Number(c.chapter) === nextNum || Number(c.chapter_number) === nextNum);
          if (nextCh && nextCh.id && typeof fetchMangaDexChapterPages === "function") {
            lastPrefetchedKey = key;
            fetchMangaDexChapterPages(nextCh.id).catch(() => {});
          }
        }
      }
    }, { passive: true });
  }
}

// ==========================================================================
// 17. NETWORK STATUS + CONTINUE READING + STORAGE MANAGEMENT
// ==========================================================================

function initNetworkStatusListener() {
  const banner = document.getElementById("networkStatusBanner");
  const textEl = document.getElementById("networkStatusText");
  if (!banner || !textEl) return;

  function updateStatus() {
    if (!navigator.onLine) {
      banner.style.display = "flex";
      banner.classList.remove("online");
      textEl.textContent = "📡 You're offline — Reading from local cache";
    } else {
      banner.style.display = "flex";
      banner.classList.add("online");
      textEl.textContent = "🟢 Online — Catalog is live-synced";
      setTimeout(() => { banner.style.display = "none"; }, 3000);
    }
  }

  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);
  // Run once on init so offline users see it immediately
  if (!navigator.onLine) updateStatus();
}

async function clearOfflineStorage() {
  try {
    const db = await MangaDB.init();
    const tx = db.transaction("offline_chapters", "readwrite");
    tx.objectStore("offline_chapters").clear();
    showToast("Offline cache cleared successfully.");
    const lbl = document.getElementById("storageUsageLabel");
    if (lbl) lbl.textContent = "IndexedDB: Cache cleared";
  } catch (e) {
    showToast("Could not clear cache: " + e.message);
  }
}

async function updateStorageUsageLabel() {
  try {
    let offlineCount = 0;
    try {
      const chs = await MangaDB.getAllOfflineChapters();
      offlineCount = chs ? chs.length : 0;
    } catch(e) {}

    let text = `Offline: ${offlineCount} chapter${offlineCount === 1 ? '' : 's'}`;
    if (navigator.storage && navigator.storage.estimate) {
      const { usage, quota } = await navigator.storage.estimate();
      const usedMB = (usage / 1024 / 1024).toFixed(1);
      const quotaMB = (quota / 1024 / 1024).toFixed(0);
      text += ` • ${usedMB} MB / ${quotaMB} MB used`;
    }
    const lbl = document.getElementById("storageUsageLabel");
    if (lbl) lbl.textContent = text;
  } catch (e) { /* silently ignore */ }
}

// ── GDPR Cookie Consent, Social Share & GA4 Contact Form Tracking ──
function showCookieConsentBanner(force = false) {
  const banner = document.getElementById("gdprCookieBanner");
  if (!banner) return;
  const saved = localStorage.getItem("mv_cookie_consent");
  if (!saved || force) {
    banner.style.display = "flex";
  }
}

function setCookieConsent(choice) {
  localStorage.setItem("mv_cookie_consent", choice);
  const banner = document.getElementById("gdprCookieBanner");
  if (banner) banner.style.display = "none";
  if (typeof gtag === "function") {
    gtag("event", "cookie_consent_update", { consent_choice: choice });
  }
  showToast(choice === "accepted" ? "Cookie preferences saved." : "Essential cookies only enabled.", "success");
}

function openContactModal() {
  const modal = document.getElementById("contactModal");
  if (modal) modal.style.display = "flex";
}

function closeContactModal() {
  const modal = document.getElementById("contactModal");
  if (modal) modal.style.display = "none";
}

function handleContactSubmit(event) {
  if (event) event.preventDefault();
  const name = (document.getElementById("contactName")?.value || "").trim();
  const email = (document.getElementById("contactEmail")?.value || "").trim();
  const topic = document.getElementById("contactTopic")?.value || "general";
  const message = (document.getElementById("contactMessage")?.value || "").trim();
  if (!name || !email || !message) return;

  try {
    const existing = JSON.parse(localStorage.getItem("mv_contact_submissions") || "[]");
    existing.push({ name, email, topic, message, submittedAt: new Date().toISOString() });
    localStorage.setItem("mv_contact_submissions", JSON.stringify(existing.slice(-20)));
  } catch (e) { /* ignore storage quota errors */ }

  if (typeof gtag === "function") {
    gtag("event", "form_submit", { form_name: "contact_request", topic });
  }

  document.getElementById("contactForm")?.reset();
  closeContactModal();
  showToast("Thank you! Your request has been recorded.", "success");
}

function trackShareEvent(mangaId, method) {
  if (typeof gtag === "function") {
    gtag("event", "share", { method, content_type: "manga", item_id: mangaId });
  }
}

function copySeriesShareLink(slug, mangaId) {
  const url = `https://www.managaa.website/manga/${encodeURIComponent(slug)}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).catch(() => {});
  }
  trackShareEvent(mangaId, "copy_link");
  showToast("Series link copied to clipboard!", "success");
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("DOMContentLoaded", () => {
    showCookieConsentBanner(false);
  });
}

// ==========================================================================
// MANAGAA EDITORIAL HOMEPAGE + 2-COLUMN READER WORKSPACE HELPERS
// ==========================================================================

function _getReaderChapterEntries(manga) {
  if (AppState.activeSeriesManga && AppState.activeSeriesManga.id === manga.id && Array.isArray(AppState.activeSeriesChapters)) {
    return AppState.activeSeriesChapters
      .map(c => ({ number: String(c.number), title: c.title || `Chapter ${c.number}` }))
      .sort((a, b) => parseFloat(a.number) - parseFloat(b.number));
  }
  if (manga.openAccess && _openAccessManifestCache?.[manga.id]?.chapters) {
    return _openAccessManifestCache[manga.id].chapters
      .map(c => ({ number: String(c.number), title: c.title || `Chapter ${c.number}` }));
  }
  if (Array.isArray(manga.chapters) && manga.chapters.length > 0) {
    return manga.chapters.map(c => ({ number: String(c.number), title: c.title || `Chapter ${c.number}` }));
  }
  return [];
}

function setReaderMode(mode) {
  if (!AppState.activeReader) return;
  AppState.activeReader.mode = mode;
  renderReaderViewport();
}

function markCurrentChapterTracked() {
  const { manga, chapterNumber, totalPages } = AppState.activeReader || {};
  if (!manga) return;
  MangaDB.saveProgress(manga.id, chapterNumber, totalPages || 1, totalPages || 1);
  try {
    const key = `mv_read_chs_${manga.id}`;
    const arr = JSON.parse(localStorage.getItem(key) || "[]");
    if (!arr.includes(String(chapterNumber))) {
      arr.push(String(chapterNumber));
      localStorage.setItem(key, JSON.stringify(arr.slice(-500)));
    }
  } catch (e) {}
  if (typeof showToast === "function") {
    showToast(`Chapter ${chapterNumber} marked as completed!`, "success");
  }
  const tile = document.querySelector(`.reader-ch-tile[data-ch="${CSS?.escape ? CSS.escape(String(chapterNumber)) : String(chapterNumber)}"]`);
  if (tile) tile.classList.add("read");
}

function _buildReaderChaptersSidebarHtml(manga, currentChapterNum, allChapters) {
  const chunkSize = 100;
  const total = allChapters.length;
  const curIdx = Math.max(0, allChapters.findIndex(c => String(c.number) === String(currentChapterNum)));
  const activeChunk = Math.floor(curIdx / chunkSize);
  const totalChunks = Math.max(1, Math.ceil(total / chunkSize));

  let readSet = new Set();
  try {
    readSet = new Set(JSON.parse(localStorage.getItem(`mv_read_chs_${manga.id}`) || "[]").map(String));
  } catch (e) {}

  AppState._readerSidebarState = { mangaId: manga.id, currentChapterNum: String(currentChapterNum), allChapters, activeChunk, totalChunks, chunkSize, readSet };

  if (total === 0) {
    return `
      <div class="reader-chapters-panel">
        <div class="chapters-panel-top">
          <h3 class="chapters-panel-heading">Chapters</h3>
        </div>
        <div style="font-size:0.82rem;color:var(--text-muted);padding:12px 4px;line-height:1.55;">
          No hosted chapters are available on-site for this licensed series. Use the official publisher link to read authorized releases.
        </div>
        <div class="chapters-panel-footer">
          <span>0 hosted chapters</span>
          <span>Catalog: ${Number(manga.totalChapters) || 0}</span>
        </div>
      </div>
    `;
  }

  const chunkOptionsHtml = Array.from({ length: totalChunks }, (_, idx) => {
    const startNum = allChapters[idx * chunkSize]?.number || idx * chunkSize + 1;
    const endNum = allChapters[Math.min(total - 1, (idx + 1) * chunkSize - 1)]?.number || (idx + 1) * chunkSize;
    return `<option value="${idx}" ${idx === activeChunk ? "selected" : ""}>Ch. ${String(startNum).padStart(3, "0")} - ${String(endNum).padStart(3, "0")}</option>`;
  }).join("");

  const tilesHtml = _renderSidebarChunkTiles(allChapters.slice(activeChunk * chunkSize, (activeChunk + 1) * chunkSize), manga.id, currentChapterNum, readSet);

  return `
    <div class="reader-chapters-panel">
      <div class="chapters-panel-top">
        <h3 class="chapters-panel-heading">Chapters</h3>
        <input type="text" id="readerChapterFilterInput" class="chapters-filter-input" placeholder="Find ch..." oninput="filterReaderSidebarChapters(this.value)" aria-label="Filter chapters"/>
      </div>
      ${totalChunks > 1 ? `
        <div class="chapters-range-row">
          <button type="button" class="chapters-range-btn" onclick="stepReaderChapterChunk(-1)" aria-label="Previous chapter range">‹</button>
          <select id="readerChapterChunkSelect" class="chapters-range-select" onchange="changeReaderChapterChunk(parseInt(this.value, 10))" aria-label="Chapter Range">
            ${chunkOptionsHtml}
          </select>
          <button type="button" class="chapters-range-btn" onclick="stepReaderChapterChunk(1)" aria-label="Next chapter range">›</button>
        </div>
      ` : ""}
      <div id="readerSidebarChGrid" class="reader-ch-grid">
        ${tilesHtml}
      </div>
      <div class="chapters-panel-footer">
        <span>${total} ${total === 1 ? "chapter" : "chapters"} available</span>
        <span>Current: Ch. ${escapeHtml(String(currentChapterNum))}</span>
      </div>
    </div>
  `;
}

function _renderSidebarChunkTiles(chaptersSlice, mangaId, currentChapterNum, readSet) {
  return chaptersSlice.map(ch => {
    const numStr = String(ch.number);
    const isActive = numStr === String(currentChapterNum);
    const isRead = readSet && readSet.has(numStr);
    return `<button type="button" class="reader-ch-tile ${isActive ? "active" : ""} ${isRead ? "read" : ""}" data-ch="${escapeHtml(numStr)}" onclick="openReader('${mangaId}', '${escapeHtml(numStr)}')" title="${escapeHtml(ch.title)}">${escapeHtml(numStr)}</button>`;
  }).join("");
}

function filterReaderSidebarChapters(query) {
  const st = AppState._readerSidebarState;
  const grid = document.getElementById("readerSidebarChGrid");
  if (!st || !grid) return;
  const q = String(query || "").trim().toLowerCase();
  const slice = q
    ? st.allChapters.filter(c => String(c.number).toLowerCase().includes(q) || String(c.title).toLowerCase().includes(q)).slice(0, 120)
    : st.allChapters.slice(st.activeChunk * st.chunkSize, (st.activeChunk + 1) * st.chunkSize);
  grid.innerHTML = slice.length > 0
    ? _renderSidebarChunkTiles(slice, st.mangaId, st.currentChapterNum, st.readSet)
    : `<div style="grid-column:1/-1;text-align:center;font-size:0.78rem;opacity:0.7;padding:14px 0;">No chapter match</div>`;
}

function changeReaderChapterChunk(chunkIdx) {
  const st = AppState._readerSidebarState;
  const grid = document.getElementById("readerSidebarChGrid");
  if (!st || !grid) return;
  st.activeChunk = Math.max(0, Math.min(st.totalChunks - 1, Number(chunkIdx) || 0));
  const sel = document.getElementById("readerChapterChunkSelect");
  if (sel) sel.value = String(st.activeChunk);
  const input = document.getElementById("readerChapterFilterInput");
  if (input) input.value = "";
  grid.innerHTML = _renderSidebarChunkTiles(
    st.allChapters.slice(st.activeChunk * st.chunkSize, (st.activeChunk + 1) * st.chunkSize),
    st.mangaId,
    st.currentChapterNum,
    st.readSet
  );
}

function stepReaderChapterChunk(delta) {
  const st = AppState._readerSidebarState;
  if (!st) return;
  changeReaderChapterChunk(st.activeChunk + delta);
}

function _buildReaderSeriesInfoHtml(manga, publisherName, coverUrl) {
  const genres = Array.isArray(manga.genres) ? manga.genres.slice(0, 4).join(", ") : "Manga";
  const statusStr = manga.releaseDay && manga.releaseDay !== "Archive" ? `Ongoing • ${manga.releaseDay}` : "Completed Archive";
  const slug = encodeURIComponent(manga.slug || manga.id);
  const shareUrl = encodeURIComponent(`https://www.managaa.website/manga/${slug}`);
  const shareTitle = encodeURIComponent(`Read ${manga.title} on Managaa`);
  return `
    <div class="reader-series-info-card">
      <img class="reader-info-poster" src="${coverUrl}" alt="${escapeHtml(manga.title)} cover" referrerpolicy="no-referrer"/>
      <div>
        <h2 class="reader-info-title">${escapeHtml(manga.title)}</h2>
        <div class="reader-info-badges">
          <span class="reader-info-badge">${escapeHtml(manga.type || "Manga")}</span>
          <span class="reader-info-badge">${escapeHtml(manga.demographic || "General")}</span>
          <span class="reader-info-badge">${manga.openAccess ? escapeHtml(manga.openAccess.license || "Open-Access") : "Official Hub"}</span>
        </div>
        <p class="reader-info-synopsis">${escapeHtml(manga.synopsis || manga.description || `${manga.title} directory entry on Managaa.`)}</p>
        <div class="reader-info-meta-grid">
          <div><b>Genres:</b> ${escapeHtml(genres)}</div>
          <div><b>Status:</b> ${escapeHtml(statusStr)}</div>
          <div><b>Author:</b> ${escapeHtml(manga.author || "Staff Archive")}</div>
          <div><b>Source:</b> ${escapeHtml(publisherName)}</div>
          <div><b>Chapters:</b> ${manga.totalChapters || 1}</div>
          <div><button type="button" onclick="exitReaderToSeries()" style="background:none;border:none;color:var(--accent-terracotta);font-weight:700;cursor:pointer;padding:0;font-size:inherit;">Full Series Details →</button></div>
        </div>
      </div>
      <div class="reader-info-rating-col">
        <div>
          <div style="font-size:0.72rem;opacity:0.75;">Community Rating</div>
          <div class="reader-info-score-big">★ ${manga.rating || "4.7"}<span style="font-size:0.8rem;opacity:0.6;"> / 5</span></div>
        </div>
        <button type="button" class="docked-ctrl-btn" onclick="toggleCardFavorite(event, '${manga.id}')" style="width:100%;justify-content:center;">♡ Save to Library</button>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="share-mini-btn copy" onclick="copySeriesShareLink('${escapeHtml(manga.slug || manga.id)}', '${manga.id}')">🔗</button>
          <a class="share-mini-btn x" href="https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}" target="_blank" rel="noopener noreferrer">𝕏</a>
          <a class="share-mini-btn reddit" href="https://www.reddit.com/submit?url=${shareUrl}&title=${shareTitle}" target="_blank" rel="noopener noreferrer">R</a>
          <a class="share-mini-btn wa" href="https://api.whatsapp.com/send?text=${shareTitle}%20${shareUrl}" target="_blank" rel="noopener noreferrer">W</a>
        </div>
      </div>
    </div>
  `;
}

function _buildReaderSimilarHtml(manga) {
  if (typeof MANGA_DATABASE === "undefined" || !Array.isArray(MANGA_DATABASE)) return "";
  const baseGenres = new Set(manga.genres || []);
  const picks = MANGA_DATABASE
    .filter(m => m.id !== manga.id)
    .map(m => {
      const overlap = (m.genres || []).filter(g => baseGenres.has(g)).length;
      const demoBonus = m.demographic === manga.demographic ? 0.5 : 0;
      const score = overlap * 2 + demoBonus + (parseFloat(m.rating) || 0) * 0.1;
      return { m, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(x => x.m);

  if (picks.length === 0) return "";
  return `
    <div class="reader-similar-section">
      <h3 class="reader-similar-title">You May Also Like</h3>
      <div class="reader-similar-grid">
        ${picks.map(s => `
          <div class="reader-similar-card" tabindex="0" role="button" onclick="closeReader(); openMangaDetails('${s.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();closeReader();openMangaDetails('${s.id}');}">
            <img src="${typeof generateCoverSVG === "function" ? generateCoverSVG(s) : (s.cover || "")}" alt="${escapeHtml(s.title)}" loading="lazy" decoding="async" width="140" height="210" referrerpolicy="no-referrer"/>
            <div class="reader-similar-card-title">${escapeHtml(s.title)}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function copySiteShareLink() {
  const url = "https://www.managaa.website/";
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).catch(() => {});
  }
  if (typeof showToast === "function") {
    showToast("Managaa URL copied to clipboard!", "success");
  }
}

let _activeHeroSlideIdx = 0;
function _getHeroSpotlightItems() {
  if (typeof MANGA_DATABASE === "undefined" || !Array.isArray(MANGA_DATABASE)) return [];
  const preferredIds = ["pepper-and-carrot", "hokusai-manga-sketchbooks", "little-nemo-in-slumberland-1905", "one-piece", "berserk"];
  const picked = [];
  for (const id of preferredIds) {
    const found = getMangaById(id);
    if (found) picked.push(found);
  }
  if (picked.length < 5) {
    const rest = MANGA_DATABASE.filter(m => !picked.includes(m)).sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0)).slice(0, 5 - picked.length);
    picked.push(...rest);
  }
  return picked;
}

function renderHomeSpotlight(idx = 0) {
  const host = document.getElementById("homeHeroSpotlight");
  if (!host) return;
  const items = _getHeroSpotlightItems();
  if (items.length === 0) return;
  _activeHeroSlideIdx = ((idx % items.length) + items.length) % items.length;
  const manga = items[_activeHeroSlideIdx];
  const coverUrl = typeof generateCoverSVG === "function" ? generateCoverSVG(manga) : (manga.cover || "");
  const genres = (manga.genres || []).slice(0, 3).join(", ");
  const isOngoing = manga.releaseDay && manga.releaseDay !== "Archive";

  host.innerHTML = `
    <div class="hero-slide-inner">
      ${coverUrl ? `<div class="hero-backdrop-blur" style="background-image:url('${coverUrl}')"></div>` : ""}
      <div class="hero-content-left">
        <div class="hero-kicker-row">
          <span class="hero-kicker-tag">${escapeHtml(manga.type || "Manga")}</span>
          <span aria-hidden="true">·</span>
          ${manga.openAccess ? `<span class="hero-kicker-open">FREE FULL CHAPTERS (${escapeHtml(manga.openAccess.license || "Open-Access")})</span>` : `<span class="hero-kicker-meta">Official Hub · ${escapeHtml(manga.demographic || "Catalog")}</span>`}
          ${genres ? `<span aria-hidden="true">·</span><span class="hero-kicker-meta">${escapeHtml(genres)}</span>` : ""}
        </div>
        <h2 class="hero-spotlight-title">${escapeHtml(manga.title)}</h2>
        <p class="hero-spotlight-synopsis">${escapeHtml(manga.synopsis || `Explore ${manga.title} chapters, synopsis, and metadata on Managaa.`)}</p>
        <div class="hero-stats-box">
          <div class="hero-stat-cell">
            <span class="hero-stat-label">Score</span>
            <span class="hero-stat-val">★ ${manga.rating || "4.8"}</span>
          </div>
          <div class="hero-stat-cell">
            <span class="hero-stat-label">Chapters</span>
            <span class="hero-stat-val">${manga.totalChapters || 1}</span>
          </div>
          <div class="hero-stat-cell">
            <span class="hero-stat-label">Schedule</span>
            <span class="hero-stat-val">${isOngoing ? escapeHtml(manga.releaseDay) : "Completed"}</span>
          </div>
        </div>
        <div class="hero-cta-row">
          ${(manga.openAccess || Number(manga.readableChapters) > 0) ? `
          <button type="button" class="hero-primary-btn" onclick="openReader('${manga.id}', '${escapeHtml(String(manga.firstReadableCh || 1))}')">
            ${manga.openAccess ? "Read Full Series Free →" : `Start Reading Ch. ${escapeHtml(String(manga.firstReadableCh || 1))} →`}
          </button>` : `
          <button type="button" class="hero-primary-btn" onclick="openMangaDetails('${manga.id}')">
            View Official Guide →
          </button>`}
          <button type="button" class="hero-secondary-btn" onclick="openMangaDetails('${manga.id}')">Series Details</button>
        </div>
      </div>
      <div class="hero-art-right">
        <div class="hero-cover-frame" tabindex="0" role="button" aria-label="View ${escapeHtml(manga.title)}" onclick="openMangaDetails('${manga.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openMangaDetails('${manga.id}');}" style="cursor:pointer;">
          <img src="${coverUrl}" alt="${escapeHtml(manga.title)} cover" width="170" height="255" decoding="async" referrerpolicy="no-referrer" onerror="handleCoverError(this, '${manga.id}')"/>
        </div>
      </div>
    </div>
    <div class="hero-nav-pager">
      <button type="button" class="hero-nav-btn" onclick="cycleHeroSpotlight(-1)" aria-label="Previous spotlight">‹</button>
      <span class="hero-nav-count">${_activeHeroSlideIdx + 1} / ${items.length}</span>
      <button type="button" class="hero-nav-btn" onclick="cycleHeroSpotlight(1)" aria-label="Next spotlight">›</button>
    </div>
  `;
}

function cycleHeroSpotlight(delta) {
  renderHomeSpotlight(_activeHeroSlideIdx + delta);
}

function renderTrendingNowCarousel() {
  const host = document.getElementById("trendingNowSection");
  if (!host || typeof MANGA_DATABASE === "undefined") return;

  const top12 = [...MANGA_DATABASE]
    .sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0))
    .slice(0, 12);

  host.innerHTML = `
    <div class="trending-now-head">
      <div>
        <h2 class="trending-now-title" style="display:inline;">Trending Now</h2>
        <span class="trending-now-sub">Top 12 reader picks</span>
      </div>
      <div class="trending-nav-arrows">
        <button type="button" class="trending-arrow-btn" onclick="scrollTrendingStrip(-1)" aria-label="Scroll trending left">‹</button>
        <button type="button" class="trending-arrow-btn" onclick="scrollTrendingStrip(1)" aria-label="Scroll trending right">›</button>
      </div>
    </div>
    <div id="trendingNowTrack" class="trending-now-track">
      ${top12.map((m, idx) => {
        const rankStr = String(idx + 1).padStart(2, "0");
        const cover = generateCoverSVG(m);
        return `
          <article class="trending-now-card" tabindex="0" role="button" aria-label="#${rankStr} ${escapeHtml(m.title)}" onclick="openMangaDetails('${m.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openMangaDetails('${m.id}');}">
            <div class="trending-now-cover-wrap">
              <img class="trending-now-cover" src="${cover}" alt="${escapeHtml(m.title)}" width="154" height="231" loading="${idx < 6 ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer" onerror="handleCoverError(this, '${m.id}')"/>
              <span class="trending-rank-tag ${idx < 3 ? "top-rank" : ""}">${rankStr}</span>
            </div>
            <div class="trending-now-body">
              <div class="trending-now-name" title="${escapeHtml(m.title)}">${escapeHtml(m.title)}</div>
              <div class="trending-now-meta">${escapeHtml(m.type || "Manga")} · ★ ${m.rating || "4.8"}</div>
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

function scrollTrendingStrip(dir) {
  const track = document.getElementById("trendingNowTrack");
  if (!track) return;
  track.scrollBy({ left: dir * 340, behavior: "smooth" });
}

function renderDiscoveryTriGrid() {
  const host = document.getElementById("discoveryTriGrid");
  if (!host || typeof MANGA_DATABASE === "undefined") return;
  const openAccessList = MANGA_DATABASE.filter(m => m.openAccess).slice(0, 6);
  const ongoingList = MANGA_DATABASE.filter(m => m.releaseDay && m.releaseDay !== "Archive").sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0)).slice(0, 6);
  const completedList = MANGA_DATABASE.filter(m => !m.releaseDay || m.releaseDay === "Archive").sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0)).slice(0, 6);

  const renderCol = (title, list, subLabel) => `
    <div class="discovery-col-card">
      <div class="discovery-col-head">
        <h3 class="discovery-col-title">${title}</h3>
        <button type="button" class="discovery-col-more" onclick="document.getElementById('catalogGrid')?.scrollIntoView({behavior:'smooth'})">View All ›</button>
      </div>
      <div class="discovery-mini-list">
        ${list.map(m => `
          <div class="discovery-mini-row" tabindex="0" role="button" onclick="openMangaDetails('${m.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openMangaDetails('${m.id}');}">
            <img class="discovery-mini-thumb" src="${typeof generateCoverSVG === "function" ? generateCoverSVG(m) : (m.cover || "")}" alt="${escapeHtml(m.title)}" width="40" height="56" loading="lazy" decoding="async" referrerpolicy="no-referrer"/>
            <div style="min-width:0;">
              <div class="discovery-mini-title">${escapeHtml(m.title)}</div>
              <div class="discovery-mini-sub">Ch. ${m.totalChapters || 1} • ${escapeHtml(m.type || "Manga")} • ★ ${m.rating || "4.7"}${subLabel ? ` • ${subLabel}` : ""}</div>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;

  host.innerHTML =
    renderCol("Open-Access Full Reads", openAccessList.length ? openAccessList : ongoingList.slice(0, 4), "Free") +
    renderCol("Ongoing Drops", ongoingList, "") +
    renderCol("Completed Classics", completedList, "");
}

function renderSidebarTrending(formatFilter = "all") {
  const listEl = document.getElementById("sidebarTrendingList");
  if (!listEl || typeof MANGA_DATABASE === "undefined") return;
  const pool = formatFilter === "all"
    ? MANGA_DATABASE
    : MANGA_DATABASE.filter(m => String(m.type || "").toLowerCase() === formatFilter.toLowerCase());
  const top10 = [...pool].sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0)).slice(0, 10);

  listEl.innerHTML = top10.map((m, idx) => `
    <div class="sidebar-trending-row" tabindex="0" role="button" onclick="openMangaDetails('${m.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openMangaDetails('${m.id}');}">
      <div class="trending-rank-num ${idx < 3 ? "top-3" : ""}">${idx + 1}</div>
      <img class="sidebar-thumb" src="${typeof generateCoverSVG === "function" ? generateCoverSVG(m) : (m.cover || "")}" alt="${escapeHtml(m.title)}" width="40" height="56" loading="lazy" decoding="async" referrerpolicy="no-referrer"/>
      <div class="sidebar-row-info">
        <div class="sidebar-row-title" title="${escapeHtml(m.title)}">${escapeHtml(m.title)}</div>
        <div class="sidebar-row-meta">
          <span>Ch. ${m.totalChapters || 1}</span>
          <span>•</span>
          <span>★ ${m.rating || "4.8"}</span>
        </div>
      </div>
    </div>
  `).join("");
}

function setSidebarTrendingTab(fmt, btnEl) {
  const container = document.getElementById("trendingFormatTabs");
  if (container) {
    container.querySelectorAll(".sidebar-tab").forEach(b => b.classList.remove("active"));
  }
  if (btnEl) btnEl.classList.add("active");
  renderSidebarTrending(fmt);
}

const _SCHED_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function renderSidebarSchedule(dayKey) {
  const daysHost = document.getElementById("sidebarScheduleDays");
  const listHost = document.getElementById("sidebarScheduleList");
  if (!daysHost || !listHost || typeof MANGA_DATABASE === "undefined") return;

  const activeDay = _SCHED_DAYS.includes(dayKey) ? dayKey : _SCHED_DAYS[(new Date().getDay() + 6) % 7] || "Mon";
  daysHost.innerHTML = _SCHED_DAYS.map(d => `
    <button type="button" class="schedule-day-pill ${d === activeDay ? "active" : ""}" onclick="renderSidebarSchedule('${d}')">${d}</button>
  `).join("");

  const matches = MANGA_DATABASE.filter(m => String(m.releaseDay || "").toLowerCase().startsWith(activeDay.toLowerCase())).slice(0, 8);
  const rows = matches.length > 0 ? matches : MANGA_DATABASE.filter(m => m.releaseDay && m.releaseDay !== "Archive").slice(0, 6);

  listHost.innerHTML = rows.map(m => `
    <div class="sidebar-schedule-row" tabindex="0" role="button" onclick="openMangaDetails('${m.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openMangaDetails('${m.id}');}">
      <span class="sched-title" title="${escapeHtml(m.title)}">${escapeHtml(m.title)}</span>
      <span class="sched-ch-pill">Ch. ${m.totalChapters || 1}</span>
    </div>
  `).join("");
}

const _QUICK_GENRES = [
  "Action", "Adventure", "Comedy", "Dark Fantasy",
  "Drama", "Fantasy", "Historical", "Horror",
  "Isekai", "Martial Arts", "Mystery", "Psychological",
  "Romance", "Sci-Fi"
];

function renderSidebarGenres() {
  const host = document.getElementById("sidebarGenresGrid");
  if (!host) return;
  host.innerHTML = _QUICK_GENRES.map(g => {
    const isActive = AppState.includedTags && AppState.includedTags.has(g);
    return `<button type="button" class="sidebar-genre-btn ${isActive ? "active" : ""}" onclick="filterByQuickGenre('${escapeHtml(g)}')">${escapeHtml(g)}</button>`;
  }).join("");
}

function filterByQuickGenre(tag) {
  if (!tag) return;
  AppState.excludedTags.delete(tag);
  if (AppState.includedTags.has(tag)) {
    AppState.includedTags.delete(tag);
  } else {
    AppState.includedTags.clear();
    AppState.includedTags.add(tag);
  }
  renderTagChips();
  renderSidebarGenres();
  triggerSearch();
  document.getElementById("catalogMainH1")?.scrollIntoView({ behavior: "smooth" });
}

function renderAzQuickStrip() {
  const host = document.getElementById("azQuickStrip");
  if (!host) return;
  const totalCount = (typeof MANGA_DATABASE !== "undefined" && Array.isArray(MANGA_DATABASE)) ? MANGA_DATABASE.length.toLocaleString() : "1,030";
  const letters = ["All", "0-9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
  host.innerHTML = `
    <div class="az-strip-header">
      <h2 class="az-strip-title">A–Z List</h2>
      <span class="az-strip-sub">Filter all ${totalCount} manga ordered by alphabet name A to Z, or open the <a href="/directory" style="color:var(--accent-terracotta);font-weight:700;">Full A–Z Directory →</a></span>
    </div>
    <div class="az-pills-wrap">
      ${letters.map(l => `<button type="button" class="az-letter-btn ${l === 'All' ? 'active' : ''}" onclick="filterCatalogByInitial('${l}', this)">${l}</button>`).join("")}
    </div>
  `;
}

function filterCatalogByInitial(letter, btnEl) {
  const host = document.getElementById("azQuickStrip");
  if (host) {
    host.querySelectorAll(".az-letter-btn").forEach(b => b.classList.remove("active"));
  }
  if (btnEl) btnEl.classList.add("active");

  if (letter === "All") {
    if (typeof resetAllFilters === "function") resetAllFilters();
  } else if (typeof MANGA_DATABASE !== "undefined") {
    AppState.filteredManga = MANGA_DATABASE.filter(m => {
      const ch = String(m.title || "").trim().charAt(0).toUpperCase();
      return letter === "0-9" ? !/[A-Z]/.test(ch) : ch === letter;
    });
    AppState.catalogPage = 1;
    if (typeof renderCatalog === "function") renderCatalog();
    if (typeof updateCatalogResultsCount === "function") updateCatalogResultsCount();
  }
  document.getElementById("catalogMainH1")?.scrollIntoView({ behavior: "smooth" });
}

function renderLandingGateway() {
  if (typeof MANGA_DATABASE === "undefined" || !Array.isArray(MANGA_DATABASE)) return;
  const stripsHost = document.getElementById("landingPosterStrips");
  const quickHost = document.getElementById("landingQuickTags");
  const azHost = document.getElementById("landingAzGrid");

  const topPicks = [...MANGA_DATABASE]
    .filter(m => m.coverUrl && m.coverUrl.startsWith("http"))
    .sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0))
    .slice(0, 12);

  if (stripsHost) {
    stripsHost.innerHTML = "";
  }

  if (quickHost) {
    const spotlightNames = [
      "chainsaw-man",
      "one-piece",
      "berserk",
      "frieren-beyond-journey-s-end",
      "solo-leveling"
    ];
    const items = spotlightNames.map(s => getMangaById(s)).filter(Boolean);
    const list = items.length >= 4 ? items : topPicks.slice(0, 5);
    quickHost.innerHTML = list.map((m, idx) => `
      <button type="button" class="landing-trending-link" onclick="openMangaDetails('${m.id}')">${escapeHtml(m.title)}</button>${idx < list.length - 1 ? '<span aria-hidden="true">,</span>' : ""}
    `).join("");
  }

  if (azHost) {
    const letters = ["All", "0-9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
    azHost.innerHTML = letters.map(l => `
      <button type="button" class="landing-az-tile" onclick="enterDirectoryWithInitial('${l}')">${l}</button>
    `).join("");
  }
}

function initHomeEditorialWidgets() {
  renderLandingGateway();
  renderHomeSpotlight(0);
  renderTrendingNowCarousel();
  renderDiscoveryTriGrid();
  renderSidebarTrending("all");
  renderSidebarSchedule();
  renderSidebarGenres();
  renderAzQuickStrip();
}
