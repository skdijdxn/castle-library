/* Her books: loading, saving, adding, merging. Everything lives in this browser. */
window.Lib = window.Lib || {};
(() => {
  const KEY = 'castle-library-v1';

  Lib.SHELVES = {
    reading: 'Reading now',
    next: 'To be read',
    want: 'Want to read',
    read: 'Finished',
  };

  const str = v => (v == null ? '' : String(v));
  const blank = () => ({ name: '', profile: { name: '', icon: 'crown', color: '#7d1f2b', photo: '' }, books: [] });
  const cleanProfile = p => ({ name: str(p?.name).trim().slice(0, 24), icon: /^[a-z]+$/.test(str(p?.icon)) ? p.icon : 'crown', color: /^#[0-9a-f]{6}$/i.test(str(p?.color)) ? p.color : '#7d1f2b', photo: /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(str(p?.photo)) ? p.photo : '' });
  let data = blank();
  const listeners = [];

  const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

  // Makes any saved, imported or searched book safe and complete.
  function clean(b) {
    return {
      id: str(b.id) || 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      title: str(b.title).trim() || 'Untitled',
      author: str(b.author).trim(),
      series: str(b.series),
      year: num(b.year), pages: num(b.pages), isbn: str(b.isbn),
      cover: /^(\d+|https:\/\/.+)$/.test(str(b.cover)) ? str(b.cover) : '',
      coverTried: !!b.coverTried,
      status: Lib.SHELVES[b.status] ? b.status : 'want',
      fav: !!b.fav,
      rating: Math.min(5, Math.round(num(b.rating) * 2) / 2),
      review: str(b.review),
      started: str(b.started), finished: str(b.finished),
      page: num(b.page), added: str(b.added) || Lib.today(),
      grId: str(b.grId).replace(/\D/g, ''), tags: Array.isArray(b.tags) ? b.tags.map(str) : [],
    };
  }

  Lib.today = () => {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };

  // Same book, even when one title has a subtitle or series in brackets.
  const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  Lib.surname = a => { const w = a.split(',')[0].trim().split(/\s+/); return w[w.length - 1] || ''; };
  const keyOf = b => flat(b.title).replace(/\(.*?\)/g, '').split(':')[0].replace(/[^\p{L}\p{N}]/gu, '') + '|' + flat(Lib.surname(b.author));

  const store = Lib.store = {
    get books() { return data.books; },
    // Her own library name if she set one, else made from her name
    get name() { const n = data.profile.name; return data.name || (n ? `${n}'${/s$/i.test(n) ? '' : 's'} Library` : 'The Castle Library'); },
    get customName() { return data.name; },
    get profile() { return data.profile; },
    setProfile(p, libName) { data.profile = cleanProfile(p); data.name = str(libName).trim().slice(0, 40); return this.save(true); },

    load() {
      try {
        const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (raw && Array.isArray(raw.books)) data = { name: str(raw.name) === 'The Castle Library' ? '' : str(raw.name), profile: cleanProfile(raw.profile), books: raw.books.map(clean) };
      } catch (e) { console.warn('Could not read saved books', e); }
    },
    save(quiet) {
      let ok = true;
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { ok = false; }
      if (!quiet) listeners.forEach(f => f(ok));
      return ok;
    },
    onChange(f) { listeners.push(f); },

    byId: id => data.books.find(b => b.id === id),
    find: b => { const k = keyOf(b); return data.books.find(x => (b.grId && x.grId === b.grId) || keyOf(x) === k); },
    add(b) { const n = clean({ ...b, id: '' }); data.books.push(n); this.save(); return n; },
    remove(id) { data.books = data.books.filter(b => b.id !== id); this.save(); },

    // Bring in a list. Books already here keep her rating, review and shelf; only blanks are filled.
    merge(list) {
      const seen = new Map();
      data.books.forEach(b => { seen.set(keyOf(b), b); if (b.grId) seen.set('g' + b.grId, b); });
      let added = 0, updated = 0;
      for (const raw of list) {
        const n = clean({ ...raw, id: '' });
        const old = (n.grId && seen.get('g' + n.grId)) || seen.get(keyOf(n));
        if (old) {
          for (const k of ['series', 'year', 'pages', 'isbn', 'cover', 'rating', 'review', 'started', 'finished', 'grId'])
            if (!old[k] && n[k]) old[k] = n[k];
          if (!old.tags.length) old.tags = n.tags;
          updated++;
        } else {
          data.books.push(n); added++;
          seen.set(keyOf(n), n); if (n.grId) seen.set('g' + n.grId, n);
        }
      }
      this.save();
      return { added, updated };
    },

    exportText: () => JSON.stringify({ app: 'castle-library', ...data }, null, 1),
    restore(text) {
      const raw = JSON.parse(text);
      if (!raw || !Array.isArray(raw.books)) throw new Error('not a backup');
      if (!data.profile.name && raw.profile) data.profile = cleanProfile(raw.profile);
      if (!data.name && raw.name && raw.name !== 'The Castle Library') data.name = str(raw.name).slice(0, 40);
      return this.merge(raw.books);
    },
  };

  // Reads a pasted list: one book per line, as "Title by Author", "Title - Author" or just the title
  Lib.readList = text => text.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean).map(l => { const m = /^(.+)\s+by\s+(.+)$/i.exec(l) || /^(.+?)\s+[-–—]\s+(.+)$/.exec(l) || /^(.+?)\t+(.+)$/.exec(l); return m ? { title: m[1].trim(), author: m[2].trim() } : { title: l, author: '' }; });

  // Where a book physically stands in the room.
  Lib.placeOf = b => (b.fav ? 'fav' : b.status);
  Lib.placeName = p => (p === 'fav' ? 'Favorites' : Lib.SHELVES[p]);
  Lib.byAuthor = (a, b) => Lib.surname(a.author).localeCompare(Lib.surname(b.author)) || a.author.localeCompare(b.author) || a.title.localeCompare(b.title);
  Lib.matches = (b, q) => { const hay = flat(`${b.title} ${b.author} ${b.series}`); return flat(q).split(/\s+/).every(w => hay.includes(w)); };
})();
