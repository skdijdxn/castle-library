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

  // A picture the 3D room is allowed to draw. If the cover site is having trouble, a free image relay is tried.
  const image = url => new Promise((ok, no) => { const i = new Image(), t = setTimeout(() => { i.src = ''; no(new Error('slow')); }, 20000); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.onload = () => { clearTimeout(t); i.naturalWidth > 20 ? ok(i) : no(new Error('blank')); }; i.onerror = () => { clearTimeout(t); no(new Error('failed')); }; i.src = url; });
  Lib.loadCover = async (b, size) => {
    const u = Lib.coverURL(b, size); if (!u) throw new Error('none'); if (u.startsWith('data:')) return image(u);
    if (/^\d+$/.test(b.cover)) try { return await image(u); } catch (e) { if (e.message === 'blank') throw e; }
    return image('https://wsrv.nl/?w=180&output=jpg&url=' + encodeURIComponent(u.replace(/^https?:\/\//, '')));
  };

  /* Goodreads files have no pictures. They are looked up in the background, many books per question:
     first by ISBN, which gives her exact edition, then by title and author for the rest. */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const flat = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(.*?\)/g, '').split(':')[0].replace(/[^\p{L}\p{N}]/gu, '');
  const words = s => s.replace(/\(.*?\)/g, ' ').split(':')[0].replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\b(AND|OR|NOT)\b/g, w => w.toLowerCase()).replace(/\s+/g, ' ').trim();
  const isbn = b => (/^(\d{13}|\d{9}[\dXx])$/.test(b.isbn) ? b.isbn : '');
  const EURL = 'https://openlibrary.org/search.json?fields=key,title,author_name,cover_i,number_of_pages_median';

  async function byISBN(list) { // this address answers for dozens of books at once; the search page times out
    const j = await getJSON('https://openlibrary.org/api/books?format=json&bibkeys=' + list.map(b => 'ISBN:' + isbn(b)).join(','));
    return list.filter(b => { const c = /\/b\/id\/(\d+)-/.exec(j['ISBN:' + isbn(b)]?.thumbnail_url || '')?.[1]; if (c) b.cover = c; else b.coverTry = Math.max(b.coverTry, 1); return c; });
  }
  async function byTitle(list) {
    const j = await getJSON(`${EURL}&limit=100&q=${encodeURIComponent(list.map(b => `(title:"${words(b.title)}"${b.author ? ` AND author:"${words(Lib.surname(b.author))}"` : ''})`).join(' OR '))}`);
    const docs = (j.docs || []).filter(d => d.cover_i > 0);
    return list.filter(b => {
      const t = flat(b.title), who = flat(Lib.surname(b.author)), mine = docs.filter(d => !who || (d.author_name || []).some(a => flat(a).includes(who)));
      const d = mine.find(x => flat(x.title) === t) || mine.find(x => flat(x.title).startsWith(t)); if (d) { b.cover = String(d.cover_i); if (!b.pages) b.pages = d.number_of_pages_median || 0; } else b.coverTry = 2; return d;
    });
  }
  Lib.fetchCover = async b => { if (b.cover || b.coverTry > 2 || !words(b.title)) return false; const ok = (await byTitle([b])).length > 0; if (!ok) b.coverTry = 3; Lib.store.save(true); return ok; };

  let running = false; const need = () => Lib.store.books.filter(b => !b.cover && b.coverTry < 2 && words(b.title));
  Lib.coversLeft = () => (running ? need().length : 0);
  Lib.fillCovers = async tell => {
    if (running) return; running = true; let fails = 0;
    try {
      for (;;) {
        const all = need(); if (!all.length) break;
        if (document.hidden) { await wait(3000); continue; }
        const near = new Set(Lib.room.inView()); all.sort((a, b) => near.has(b.id) - near.has(a.id)); // what she can see comes first
        const exact = isbn(all[0]) && !all[0].coverTry, list = all.filter(b => !!(isbn(b) && !b.coverTry) === !!exact).slice(0, exact ? 40 : 8);
        try { const got = await (exact ? byISBN : byTitle)(list); fails = 0; Lib.store.save(true); if (got.length) Lib.room.refresh(); tell?.(); } catch (e) { fails++; if (exact && fails > 1) list.forEach(b => { b.coverTry = Math.max(b.coverTry, 1); }); await wait(Math.min(60000, 4000 * fails)); } // keep trying, less and less often
        await wait(900);
      }
    } finally { running = false; tell?.(); }
  };

  // Other pictures for the same book, for when the wrong one turns up
  Lib.coverChoices = async b => {
    const j = await getJSON(`${EURL}&limit=12&q=${encodeURIComponent(`title:"${words(b.title)}"${b.author ? ` AND author:"${words(Lib.surname(b.author))}"` : ''}`)}`), docs = j.docs || [], ids = new Set(docs.map(d => d.cover_i));
    if (docs[0]) try { const e = await getJSON(`https://openlibrary.org${docs[0].key}/editions.json?limit=100`); (e.entries || []).forEach(x => (x.covers || []).slice(0, 1).forEach(c => ids.add(c))); } catch (e) { /* the first few are enough */ }
    return [...ids].filter(c => c > 0).slice(0, 30).map(String);
  };
})();
