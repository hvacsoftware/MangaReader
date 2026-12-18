const fs = require('fs');
const path = require('path');
const { ROOT_DIR, loadCatalog, slugify } = require('./catalog-io');

const SITE_ORIGIN = 'https://www.managaa.website';

function parseCliArgs(argv) {
  let part = null;
  let totalParts = 20;
  let gscBatch = false;
  let onlySlugs = null;
  for (const arg of argv) {
    if (arg.startsWith('--part=')) {
      part = Math.max(1, parseInt(arg.split('=')[1], 10) || 1);
    } else if (arg.startsWith('--total-parts=')) {
      totalParts = Math.max(1, parseInt(arg.split('=')[1], 10) || 20);
    } else if (arg === '--gsc-batch') {
      gscBatch = true;
    } else if (arg.startsWith('--only=')) {
      onlySlugs = new Set(arg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean));
    }
  }
  return { part, totalParts, gscBatch, onlySlugs };
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function stripTagsToWords(html) {
  const cleaned = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.split(' ').filter(Boolean) : [];
}

function auditCoreFiles() {
  const issues = [];
  const coreFiles = [
    { file: 'index.html', expectedCanonical: `${SITE_ORIGIN}/`, maxTitle: 65 },
    { file: 'about.html', expectedCanonical: `${SITE_ORIGIN}/about`, maxTitle: 70 },
    { file: 'contact.html', expectedCanonical: `${SITE_ORIGIN}/contact`, maxTitle: 70 },
    { file: 'privacy.html', expectedCanonical: `${SITE_ORIGIN}/privacy`, maxTitle: 70 },
    { file: 'terms.html', expectedCanonical: `${SITE_ORIGIN}/terms`, maxTitle: 70 },
    { file: 'dmca.html', expectedCanonical: `${SITE_ORIGIN}/dmca`, maxTitle: 70 },
    { file: 'directory.html', expectedCanonical: `${SITE_ORIGIN}/directory`, maxTitle: 70 },
  ];

  for (const item of coreFiles) {
    const fullPath = path.join(ROOT_DIR, item.file);
    if (!fs.existsSync(fullPath)) {
      issues.push({ file: item.file, error: 'Missing core HTML file' });
      continue;
    }
    const html = fs.readFileSync(fullPath, 'utf8');
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeHtml(titleMatch[1].trim()) : '';
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    const desc = descMatch ? decodeHtml(descMatch[1].trim()) : '';
    const canonMatch = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i);
    const canon = canonMatch ? canonMatch[1].trim() : '';
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    const hasOg = (html.match(/property="og:/gi) || []).length >= 4;
    const hasTw = (html.match(/name="twitter:/gi) || []).length >= 3;
    const isLight = /<html[^>]*data-theme="light"/i.test(html);

    if (!isLight) issues.push({ file: item.file, error: 'Missing data-theme="light" on <html>' });
    if (!title || title.length > item.maxTitle) issues.push({ file: item.file, error: `Title length ${title.length} outside 1..${item.maxTitle}` });
    if (!desc || desc.length < 70 || desc.length > 165) issues.push({ file: item.file, error: `Meta description length ${desc.length} outside 70..165` });
    if (canon !== item.expectedCanonical) issues.push({ file: item.file, error: `Canonical ${canon} !== ${item.expectedCanonical}` });
    if (h1Count !== 1) issues.push({ file: item.file, error: `Expected 1 <h1>, found ${h1Count}` });
    if (!hasOg) issues.push({ file: item.file, error: 'Incomplete Open Graph tags (<4)' });
    if (!hasTw) issues.push({ file: item.file, error: 'Incomplete Twitter Card tags (<3)' });
  }

  const robotsPath = path.join(ROOT_DIR, 'robots.txt');
  const robotsTxt = fs.existsSync(robotsPath) ? fs.readFileSync(robotsPath, 'utf8') : '';
  if (!robotsTxt.includes(`${SITE_ORIGIN}/sitemap.xml`)) issues.push({ file: 'robots.txt', error: 'Missing sitemap.xml directive' });
  if (!robotsTxt.includes(`${SITE_ORIGIN}/sitemap-index.xml`)) issues.push({ file: 'robots.txt', error: 'Missing sitemap-index.xml directive' });

  const llmsPath = path.join(ROOT_DIR, 'llms.txt');
  const llmsTxt = fs.existsSync(llmsPath) ? fs.readFileSync(llmsPath, 'utf8') : '';
  if (!llmsTxt.includes('1,030')) issues.push({ file: 'llms.txt', error: 'Does not match 1,030 catalog total' });

  const sitemapPath = path.join(ROOT_DIR, 'sitemap.xml');
  const sitemapXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, 'utf8') : '';
  if (!sitemapXml.includes('<urlset')) issues.push({ file: 'sitemap.xml', error: 'Invalid or missing sitemap.xml' });

  return { checked: coreFiles.length + 3, issues };
}

function auditSeriesPages(db, targetList) {
  const validSlugs = new Set(db.map((m) => m.slug || slugify(m.title)));
  const issues = [];
  let minWords = Infinity;
  let maxTitleLen = 0;
  let maxDescLen = 0;

  for (const manga of targetList) {
    const slug = manga.slug || slugify(manga.title);
    const filePath = path.join(ROOT_DIR, 'manga', `${slug}.html`);
    if (!fs.existsSync(filePath)) {
      issues.push({ slug, error: 'Missing static HTML file' });
      continue;
    }

    const html = fs.readFileSync(filePath, 'utf8');
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeHtml(titleMatch[1].trim()) : '';
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
    const desc = descMatch ? decodeHtml(descMatch[1].trim()) : '';
    const canonMatch = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i);
    const canon = canonMatch ? canonMatch[1].trim() : '';

    maxTitleLen = Math.max(maxTitleLen, title.length);
    maxDescLen = Math.max(maxDescLen, desc.length);

    if (!/<html[^>]*data-theme="light"/i.test(html)) {
      issues.push({ slug, error: 'Missing data-theme="light"' });
    }
    if (!title || title.length > 60) {
      issues.push({ slug, error: `Title > 60 chars (${title.length}): ${title}` });
    }
    if (!desc || desc.length < 90 || desc.length > 160) {
      issues.push({ slug, error: `Meta description length ${desc.length} out of bounds` });
    }
    const expectedCanon = `${SITE_ORIGIN}/manga/${encodeURIComponent(slug)}`;
    if (canon !== expectedCanon) {
      issues.push({ slug, error: `Canonical mismatch: ${canon}` });
    }
    if (html.includes('id="landingGatewaySection"') || html.includes('id="directorySection"')) {
      issues.push({ slug, error: 'Contains hidden landing/directory section boilerplate' });
    }

    const h1Count = (html.match(/<h1\b/gi) || []).length;
    const h2Count = (html.match(/<h2\b/gi) || []).length;
    if (h1Count !== 1) issues.push({ slug, error: `Expected 1 <h1>, found ${h1Count}` });
    if (h2Count < 2) issues.push({ slug, error: `Expected >= 2 <h2> headings, found ${h2Count}` });

    const mainMatch = html.match(/<main id="mainContent"[\s\S]*?<\/main>/i);
    const words = stripTagsToWords(mainMatch ? mainMatch[0] : '');
    if (words.length < minWords) minWords = words.length;
    if (words.length < 180) {
      issues.push({ slug, error: `Thin SSR series content (${words.length} words)` });
    }

    const ldMatch = html.match(/<script id="dynamic-series-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (!ldMatch) {
      issues.push({ slug, error: 'Missing dynamic-series-jsonld script' });
    } else {
      try {
        const parsed = JSON.parse(ldMatch[1]);
        const types = (parsed['@graph'] || []).map((n) => n['@type']);
        if (!types.includes('Book') || !types.includes('BreadcrumbList') || !types.includes('FAQPage')) {
          issues.push({ slug, error: `Incomplete JSON-LD graph types: ${types.join(',')}` });
        }
      } catch {
        issues.push({ slug, error: 'Invalid JSON-LD syntax' });
      }
    }

    const extLinks = html.match(/<a\b[^>]*href="https?:\/\/(?!www\.managaa\.website)[^"]*"[^>]*>/gi) || [];
    for (const tag of extLinks) {
      if (!/rel="[^"]*nofollow[^"]*"/i.test(tag)) {
        issues.push({ slug, error: `External link missing nofollow: ${tag.slice(0, 90)}` });
        break;
      }
    }

    if (!html.includes('series-aeo-capsule')) {
      issues.push({ slug, error: 'Missing AEO Quick Answer capsule' });
    }

    const intMangaLinks = html.match(/href="\/manga\/([^"#?]+)"/gi) || [];
    for (const hrefAttr of intMangaLinks) {
      const m = hrefAttr.match(/href="\/manga\/([^"\/#?]+)/i);
      const linkedSlug = m ? decodeURIComponent(m[1]) : '';
      if (linkedSlug && !validSlugs.has(linkedSlug)) {
        issues.push({ slug, error: `Broken internal manga link: /manga/${linkedSlug}` });
        break;
      }
    }
  }

  return {
    checked: targetList.length,
    minWords: minWords === Infinity ? 0 : minWords,
    maxTitleLen,
    maxDescLen,
    issues,
  };
}

function main() {
  const { part, totalParts, gscBatch, onlySlugs } = parseCliArgs(process.argv.slice(2));
  const { db: rawDb } = loadCatalog();
  const seen = new Set();
  const db = rawDb.map((m) => {
    let s = m.slug || slugify(m.title) || String(m.id || '').toLowerCase();
    if (seen.has(s)) {
      const suffix = String(m.id || '').replace(/^mv-(?:al-)?/, '');
      s = suffix ? `${s}-${suffix}` : `${s}-${seen.size + 1}`;
    }
    seen.add(s);
    return { ...m, slug: s };
  });

  let targetList = db;
  let scopeLabel = 'Full Catalog';
  if (onlySlugs && onlySlugs.size > 0) {
    targetList = db.filter((m) => onlySlugs.has(m.slug));
    scopeLabel = `Targeted (${targetList.length} series)`;
  } else if (gscBatch) {
    const { GSC_SLUGS } = require('./sync-gsc-batch');
    const slugSet = new Set(GSC_SLUGS);
    targetList = db.filter((m) => slugSet.has(m.slug));
    scopeLabel = `GSC Priority Batch (${targetList.length} series)`;
  } else if (part !== null) {
    const safePart = Math.min(Math.max(1, part), totalParts);
    const groupSize = Math.ceil(db.length / totalParts);
    const startIdx = (safePart - 1) * groupSize;
    targetList = db.slice(startIdx, startIdx + groupSize);
    scopeLabel = `Partition ${safePart}/${totalParts}`;
  }

  const coreResult = auditCoreFiles();
  const seriesResult = auditSeriesPages(db, targetList);

  const report = {
    generatedAt: new Date().toISOString(),
    scope: scopeLabel,
    core: coreResult,
    series: seriesResult,
  };

  fs.mkdirSync(path.join(ROOT_DIR, 'data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT_DIR, 'data', 'seo-audit-report.json'), JSON.stringify(report, null, 2), 'utf8');

  console.log(`=== SEO & GEO AUDIT (${report.scope}) ===`);
  console.log(`Core files checked: ${coreResult.checked} | Issues: ${coreResult.issues.length}`);
  console.log(`Series pages checked: ${seriesResult.checked} | Min SSR words: ${seriesResult.minWords} | Max title: ${seriesResult.maxTitleLen} chars | Max desc: ${seriesResult.maxDescLen} chars | Issues: ${seriesResult.issues.length}`);

  const totalIssues = coreResult.issues.length + seriesResult.issues.length;
  if (totalIssues > 0) {
    console.error('[SEO AUDIT] Sample issues:', [...coreResult.issues, ...seriesResult.issues].slice(0, 15));
    process.exit(1);
  }
  console.log('[SEO AUDIT PASSED] 0 issues detected. Report written to data/seo-audit-report.json');
}

if (require.main === module) {
  main();
}
