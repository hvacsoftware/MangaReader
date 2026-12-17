const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { loadCatalog, slugify } = require('./scripts/catalog-io');

const ROOT = __dirname;
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const html = read('index.html');
const catalogSrc = read('catalog-data.js');
const js = read('app.js');
const css = read('styles.css');
const dbJs = read('db.js');
const worker = read('search-worker.js');
const sw = read('sw.js');
const serverJs = read('server.js');

console.log('=== 1. CODEBASE WEIGHT & ASSET INVENTORY ===');
console.log('HTML Document:       ', (html.length / 1024).toFixed(2), 'KB');
console.log('CSS Stylesheet:      ', (css.length / 1024).toFixed(2), 'KB');
console.log('Core Application JS: ', (js.length / 1024).toFixed(2), 'KB');
console.log('Catalog Data JS:     ', (catalogSrc.length / 1024).toFixed(2), 'KB');
console.log('IndexedDB Engine:    ', (dbJs.length / 1024).toFixed(2), 'KB');
console.log('Search Web Worker:   ', (worker.length / 1024).toFixed(2), 'KB');
console.log('Service Worker:      ', (sw.length / 1024).toFixed(2), 'KB');
console.log('Express Server JS:   ', (serverJs.length / 1024).toFixed(2), 'KB');

let failures = 0;
function check(label, cond, detail = '') {
  if (cond) {
    console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
    failures++;
  }
}

console.log('\n=== 2. SEMANTIC HTML, UX & ACCESSIBILITY ===');
const h1s = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/gi) || []).map((h) => h.replace(/<[^>]+>/g, '').trim());
check('Single <h1> on index.html', h1s.length === 1, `count=${h1s.length}`);
check('Skip-to-content link present', html.includes('class="skip-link"'));
check('No intrusive continue-reading banners', !html.includes('id="continueReadingBanner"') && !html.includes('id="continueReadingBar"'));
check('aria-labels >= 10', (html.match(/aria-label="[^"]*"/g) || []).length >= 10);

console.log('\n=== 3. SEO, SITEMAPS & SOCIAL GRAPH ===');
const title = (html.match(/<title>(.*?)<\/title>/) || [])[1] || '';
const desc = (html.match(/<meta name="description" content="(.*?)"/i) || [])[1] || '';
check('Page title set', title.length > 10 && title.length <= 75, `${title.length} chars`);
check('Meta description <= 160 chars', desc.length >= 50 && desc.length <= 160, `${desc.length} chars`);
check('Canonical link present', html.includes('rel="canonical"'));
check('Open Graph tags >= 4', (html.match(/property="og:/g) || []).length >= 4);
check('Twitter card tags >= 3', (html.match(/name="twitter:/g) || []).length >= 3);
check('Static og-managaa.png present', fs.existsSync(path.join(ROOT, 'og-managaa.png')));
check('Static sitemap.xml present', fs.existsSync(path.join(ROOT, 'sitemap.xml')));
check('Static sitemap-index.xml present', fs.existsSync(path.join(ROOT, 'sitemap-index.xml')));
check('Static directory.html present', fs.existsSync(path.join(ROOT, 'directory.html')));

const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
let jsonLdValid = false;
if (jsonLdMatch) {
  try {
    const parsed = JSON.parse(jsonLdMatch[1]);
    jsonLdValid = Boolean(parsed['@context'] && Array.isArray(parsed['@graph']));
  } catch {}
}
check('Valid JSON-LD @graph on index.html', jsonLdValid);

console.log('\n=== 4. CATALOG DEDUPLICATION & STATIC MANGA PAGES ===');
const { db } = loadCatalog();
const idSet = new Set();
const slugSet = new Set();
let dupIds = 0;
let dupSlugs = 0;
db.forEach((m) => {
  if (!m.id || idSet.has(m.id)) dupIds++;
  else idSet.add(m.id);
  const s = m.slug || slugify(m.title);
  if (!s || slugSet.has(s)) dupSlugs++;
  else slugSet.add(s);
});
check('Catalog loaded & non-empty', db.length > 500, `${db.length} titles`);
check('Zero duplicate catalog IDs', dupIds === 0, `dups=${dupIds}`);
check('Zero duplicate catalog slugs', dupSlugs === 0, `dups=${dupSlugs}`);

const mangaDir = path.join(ROOT, 'manga');
const htmlFiles = fs.existsSync(mangaDir)
  ? fs.readdirSync(mangaDir).filter((f) => f.endsWith('.html'))
  : [];
check('Generated manga/*.html matches catalog count', htmlFiles.length === db.length, `${htmlFiles.length}/${db.length}`);

let overlongDesc = 0;
let badSeriesH1 = 0;
for (const file of htmlFiles) {
  const pageHtml = fs.readFileSync(path.join(mangaDir, file), 'utf8');
  const dm = pageHtml.match(/<meta name="description" content="([^"]*)"/i);
  if (dm && dm[1].length > 160) overlongDesc++;
  const h1Matches = pageHtml.match(/<h1\b/gi) || [];
  if (h1Matches.length !== 1 || pageHtml.includes('id="landingGatewaySection"')) badSeriesH1++;
}
check('All manga/*.html meta descriptions <= 160 chars', overlongDesc === 0, `overlong=${overlongDesc}`);
check('All manga/*.html have single <h1> and series view', badSeriesH1 === 0, `bad=${badSeriesH1}`);

if (failures > 0) {
  console.error(`\n[AUDIT FAILED] ${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\n[AUDIT PASSED] All checks green.');
