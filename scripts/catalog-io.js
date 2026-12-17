/**
 * Shared Catalog I/O Helper
 * Safely parses and serializes MANGA_DATABASE inside catalog-data.js
 * without breaking trailing Map/lookup helper functions.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '..');

function getCatalogPath() {
  const catalogData = path.join(ROOT_DIR, 'catalog-data.js');
  if (fs.existsSync(catalogData)) return catalogData;
  return path.join(ROOT_DIR, 'app.js');
}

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

function findArrayBounds(source) {
  const marker = source.indexOf('const MANGA_DATABASE');
  if (marker === -1) return null;
  const arrStart = source.indexOf('[', marker);
  if (arrStart === -1) return null;

  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let i = arrStart; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quote) {
        inString = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inString = true;
      quote = ch;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        let endIdx = i + 1;
        while (endIdx < source.length && (source[endIdx] === ' ' || source[endIdx] === '\t')) endIdx++;
        if (source[endIdx] === ';') endIdx++;
        return { marker, arrStart, arrEnd: i + 1, stmtEnd: endIdx };
      }
    }
  }
  return null;
}

function loadCatalog(filePath = getCatalogPath()) {
  const source = fs.readFileSync(filePath, 'utf8');
  const bounds = findArrayBounds(source);
  if (!bounds) {
    throw new Error(`Could not locate MANGA_DATABASE in ${filePath}`);
  }
  const arrayLiteral = source.slice(bounds.arrStart, bounds.arrEnd);
  const db = vm.runInNewContext(arrayLiteral);
  if (!Array.isArray(db)) {
    throw new Error(`MANGA_DATABASE in ${filePath} is not an array`);
  }
  return { filePath, source, bounds, db };
}

function saveCatalog(db, filePath = getCatalogPath()) {
  const source = fs.readFileSync(filePath, 'utf8');
  const bounds = findArrayBounds(source);
  if (!bounds) {
    throw new Error(`Could not locate MANGA_DATABASE in ${filePath}`);
  }
  const before = source.slice(0, bounds.marker);
  let after = source.slice(bounds.stmtEnd);
  if (after && !after.startsWith('\n')) {
    after = '\n' + after;
  }
  const serialized = `const MANGA_DATABASE = ${JSON.stringify(db, null, 2)};`;
  fs.writeFileSync(filePath, before + serialized + after, 'utf8');
}

module.exports = {
  ROOT_DIR,
  getCatalogPath,
  slugify,
  loadCatalog,
  saveCatalog,
};
