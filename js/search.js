/* Finds real books and their covers. Open Library first, Google Books if that fails. Both are free, no key. */
(() => {
  async function getJSON(url, signal) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    if (signal) signal.addEventListener('abort', () => c.abort());
    try {
      const r = await fetch(url, { signal: c.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const FIELDS = 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median';
  const OL = 'https://openlibrary.org/search.json?fields=' + FIELDS;

  async function openLibrary(q, signal) {
    const j = await getJSON(`${OL}&limit=24&q=${encodeURIComponent(q)}`, signal);
    return (j.docs || []).map(d => ({
      title: d.title, author: (d.author_name || [])[0] || '', year: d.first_publish_year,
      cover: d.cover_i > 0 ? String(d.cover_i) : '', pages: d.number_of_pages_median,
    }));
  }
  async function google(q, signal) {
    const j = await getJSON(`https://www.googleapis.com/books/v1/volumes?maxResults=24&printType=books&q=${encodeURIComponent(q)}`, signal);
    return (j.items || []).map(({ volumeInfo: v = {} }) => ({
      title: v.title, author: (v.authors || [])[0] || '', year: parseInt(v.publishedDate) || 0,
      cover: (v.imageLinks?.thumbnail || '').replace(/^http:/, 'https:'), pages: v.pageCount,
    }));
  }

  Lib.searchBooks = async (q, signal) => {
    let out = null;
    try { out = await openLibrary(q, signal); } catch (e) { if (signal?.aborted) throw e; }
    if (!out || !out.length) {
      try { out = await google(q, signal); } catch (e) { if (!out || signal?.aborted) throw e; }
    }
    return out.filter(b => b.title);
  };

  Lib.coverURL = (b, size = 'M') => (!b.cover ? '' : /^\d+$/.test(b.cover) ? `https://covers.openlibrary.org/b/id/${b.cover}-${size}.jpg` : b.cover);

  // Goodreads files have no pictures, so covers are looked up one at a time, slowly, in the background.
  let running = false, fails = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  Lib.fetchCover = async b => {
    if (b.cover || b.coverTried) return false;
    const u = `${OL}&limit=5&title=${encodeURIComponent(b.title.split(':')[0])}${b.author ? '&author=' + encodeURIComponent(b.author) : ''}`;
    const j = await getJSON(u);
    b.coverTried = true;
    const d = (j.docs || []).find(x => x.cover_i > 0);
    if (d) { b.cover = String(d.cover_i); if (!b.pages) b.pages = d.number_of_pages_median || 0; }
    Lib.store.save(true);
    return !!d;
  };
  Lib.fillCovers = async () => {
    if (running) return; running = true;
    try {
      while (fails < 3) {
        const b = Lib.store.books.find(x => !x.cover && !x.coverTried);
        if (!b) break;
        if (!document.hidden) { try { await Lib.fetchCover(b); fails = 0; } catch (e) { fails++; } }
        await wait(1800);
      }
    } finally { running = false; }
  };
})();
