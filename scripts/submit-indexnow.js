/**
 * IndexNow Submission Script for Managaa
 * Submits changed /manga/:slug URLs from sync-log.json plus core entrypoints
 * so search engines (Bing, Yandex, Seznam, Naver) re-crawl fresh chapters immediately.
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const SITE_HOST = 'www.managaa.website';
const SITE_ORIGIN = `https://${SITE_HOST}`;
const INDEXNOW_KEY = 'a3eb2e9182608f942ad7c40e4624c75a';
const KEY_LOCATION = `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

function parseArgValue(prefix, fallback) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const logRel = parseArgValue('--changed-from=', 'sync-log.json');
  const logPath = path.isAbsolute(logRel) ? logRel : path.join(ROOT_DIR, logRel);

  if (!fs.existsSync(logPath)) {
    console.log(`[IndexNow] No sync log found at ${logPath}; nothing to submit.`);
    return;
  }

  let log;
  try {
    log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  } catch (err) {
    console.warn(`[IndexNow] Could not parse ${logPath}: ${err.message}`);
    return;
  }

  const changedSlugs = Array.isArray(log.changedSlugs) ? log.changedSlugs.filter(Boolean) : [];
  if (changedSlugs.length === 0) {
    console.log('[IndexNow] 0 changed series in sync-log.json; skipping submission.');
    return;
  }

  const urlSet = new Set([
    `${SITE_ORIGIN}/`,
    `${SITE_ORIGIN}/directory`,
  ]);
  for (const slug of changedSlugs) {
    urlSet.add(`${SITE_ORIGIN}/manga/${encodeURIComponent(slug)}`);
  }

  const urlList = Array.from(urlSet).slice(0, 10000);
  const payload = {
    host: SITE_HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };

  console.log(`[IndexNow] Prepared ${urlList.length} URL(s) from ${changedSlugs.length} changed series.`);
  if (dryRun) {
    console.log('[IndexNow] Dry run sample:', urlList.slice(0, 5));
    return;
  }

  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'Managaa-IndexNow/1.0 (https://www.managaa.website)',
      },
      body: JSON.stringify(payload),
    });
    if (res.ok || res.status === 202) {
      console.log(`[IndexNow] Accepted HTTP ${res.status} for ${urlList.length} URL(s).`);
    } else {
      const txt = await res.text().catch(() => '');
      console.warn(`[IndexNow] Non-OK HTTP ${res.status}: ${txt.slice(0, 200)}`);
    }
  } catch (err) {
    console.warn(`[IndexNow] Submission skipped due to network error: ${err.message}`);
  } finally {
    clearTimeout(tid);
  }
}

main();
