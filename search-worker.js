/**
 * Managaa Off-Main-Thread Search & Filter Web Worker
 * Executes instant multi-token search, 3-state tag algebra, and sorting.
 */
let DATABASE = [];

self.onmessage = function (event) {
  const { action, payload } = event.data || {};

  if (action === 'INIT_DATABASE') {
    DATABASE = Array.isArray(payload) ? payload : [];
    return;
  }

  if (action === 'FILTER_QUERY') {
    const q = String(payload?.query || '').trim().toLowerCase();
    const type = payload?.type || 'All';
    const demographic = payload?.demographic || 'All';
    const sort = payload?.sort || 'popularity';
    const readability = payload?.readability || 'all';
    const includedTags = Array.isArray(payload?.includedTags) ? payload.includedTags : [];
    const excludedTags = Array.isArray(payload?.excludedTags) ? payload.excludedTags : [];

    let results = DATABASE.filter((m) => {
      if (readability === 'readable') {
        const isReadable =
          m.openAccess ||
          m.readStatus === 'open-access' ||
          m.readStatus === 'readable' ||
          m.readStatus === 'partial' ||
          (Number(m.readableChapters) || 0) > 0;
        if (!isReadable) return false;
      }

      if (q) {
        const titleMatch = (m.title || '').toLowerCase().includes(q);
        const altMatch = (m.altTitle || '').toLowerCase().includes(q);
        const authorMatch = (m.author || '').toLowerCase().includes(q);
        const genreMatch = Array.isArray(m.genres) && m.genres.some((g) => g.toLowerCase().includes(q));
        if (!titleMatch && !altMatch && !authorMatch && !genreMatch) return false;
      }

      if (type && type !== 'All' && m.type !== type) {
        return false;
      }

      if (demographic && demographic !== 'All' && m.demographic !== demographic) {
        return false;
      }

      if (includedTags.length > 0) {
        const genres = Array.isArray(m.genres) ? m.genres : [];
        if (!includedTags.every((tag) => genres.includes(tag))) return false;
      }

      if (excludedTags.length > 0) {
        const genres = Array.isArray(m.genres) ? m.genres : [];
        if (excludedTags.some((tag) => genres.includes(tag))) return false;
      }

      return true;
    });

    if (sort === 'rating') {
      results.sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0));
    } else if (sort === 'chapters') {
      results.sort((a, b) => (Number(b.totalChapters) || 0) - (Number(a.totalChapters) || 0));
    } else if (sort === 'newest') {
      results.sort((a, b) => {
        const ta = a.syncedAt ? Date.parse(a.syncedAt) || 0 : 0;
        const tb = b.syncedAt ? Date.parse(b.syncedAt) || 0 : 0;
        if (tb !== ta) return tb - ta;
        return (Number(b.latestChapter?.number) || 0) - (Number(a.latestChapter?.number) || 0);
      });
    } else if (sort === 'alphabetical') {
      results.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    }

    self.postMessage({ action: 'FILTER_RESULTS', results });
  }
};
