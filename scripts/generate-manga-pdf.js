/**
 * Managaa PDF Chapter Manifest & Export Generator
 * Supports generating chapter PDF metadata and bundling page references across catalog partitions.
 */
const fs = require('fs');
const path = require('path');
const { loadCatalog, ROOT_DIR } = require('./catalog-io');

function main() {
  const args = process.argv.slice(2);
  const partArg = args.find(a => a.startsWith('--part='));
  const part = partArg ? parseInt(partArg.split('=')[1], 10) || 1 : null;
  const totalParts = 20;

  const { db } = loadCatalog();
  let pool = db;

  if (part !== null) {
    const chunkSize = Math.ceil(pool.length / totalParts);
    const start = (part - 1) * chunkSize;
    const end = Math.min(pool.length, start + chunkSize);
    pool = pool.slice(start, end);
    console.log(`[PDF Generator] Processing Part ${part} of ${totalParts} (${pool.length} series).`);
  } else {
    console.log(`[PDF Generator] Processing all ${pool.length} series in catalog.`);
  }

  const pdfOutputDir = path.join(ROOT_DIR, 'data', 'pdf-manifests');
  fs.mkdirSync(pdfOutputDir, { recursive: true });

  let generatedCount = 0;
  for (const manga of pool) {
    const manifest = {
      mangaId: manga.id,
      title: manga.title,
      author: manga.author || 'Unknown',
      totalChapters: Number(manga.totalChapters) || 1,
      mangadexId: manga.mangadexId || null,
      pdfReady: Boolean(manga.mangadexId || manga.openAccess),
      generatedAt: new Date().toISOString(),
      format: 'PDF-Vector-Ref'
    };
    const outPath = path.join(pdfOutputDir, `${manga.id}-pdf.json`);
    fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2), 'utf8');
    generatedCount++;
  }

  console.log(`[PDF Generator] Successfully compiled ${generatedCount} PDF chapter manifests in data/pdf-manifests/.`);
}

if (require.main === module) {
  main();
}

module.exports = { main };
