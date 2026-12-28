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
  const blank = () => ({ name: '', stackName: '', profile: { name: '', icon: 'crown', color: '#0c5a41', photo: '' }, goals: {}, books: [] });
  const cleanGoals = g => Object.fromEntries(Object.entries(g && typeof g === 'object' ? g : {}).filter(([y, n]) => /^\d{4}$/.test(y) && +n > 0).map(([y, n]) => [y, Math.min(9999, Math.round(+n))]));
  const cleanProfile = p => ({ name: str(p?.name).trim().slice(0, 24), icon: /^[a-z]+$/.test(str(p?.icon)) ? p.icon : 'crown', color: /^#[0-9a-f]{6}$/i.test(str(p?.color)) ? p.color : '#0c5a41', photo: /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(str(p?.photo)) ? p.photo : '' });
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
      cover: /^(\d+|https:\/\/.+|data:image\/jpeg;base64,[\w+/=]+)$/.test(str(b.cover)) ? str(b.cover) : '',
      coverTry: num(b.coverTry), // how many ways of finding a picture have been used up
      tint: /^#[0-9a-f]{6}$/i.test(str(b.tint)) ? b.tint : '', // cloth colour taken from the real cover
      status: Lib.SHELVES[b.status] ? b.status : 'want',
      fav: !!b.fav,
      rating: Math.min(5, Math.round(num(b.rating) * 2) / 2),
      review: str(b.review),
      started: str(b.started), finished: str(b.finished),
      page: num(b.page), added: str(b.added) || Lib.today(),
      arc: !!b.arc, arcDone: !!b.arc && !!b.arcDone, due: /^\d{4}-\d\d-\d\d$/.test(str(b.due)) ? b.due : '', // advance copies and when the review is due
      stack: b.stack && b.status !== 'read' ? 'soon' : '',
      past: Array.isArray(b.past) ? b.past.map(str).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)) : [], // earlier finish dates, for rereads
      grId: str(b.grId).replace(/\D/g, ''), tags: Array.isArray(b.tags) ? b.tags.map(str) : [],
    };
  }

  Lib.today = () => {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };

  Lib.monthName = s => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+s.slice(5, 7) - 1];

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
        if (raw && Array.isArray(raw.books)) data = { name: str(raw.name) === 'The Castle Library' ? '' : str(raw.name), profile: cleanProfile(raw.profile?.name || raw.profile?.photo ? raw.profile : { ...raw.profile, color: raw.profile?.color === '#7d1f2b' ? '' : raw.profile?.color }), stackName: str(raw.stackName).slice(0, 18), goals: cleanGoals(raw.goals), books: raw.books.map(clean) };

      } catch (e) { console.warn('Could not read saved books', e); }
    },
    save(quiet) {
      let ok = true;
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { ok = false; }
      if (!quiet) listeners.forEach(f => f(ok));
      return ok;
    },
    onChange(f) { listeners.push(f); },

    get stackName() { return data.stackName || 'Read soon'; },
    set stackName(v) { data.stackName = str(v).trim().slice(0, 18); this.save(); },
    goal: y => data.goals[y] || 0,
    setGoal(y, n) { data.goals = cleanGoals({ ...data.goals, [y]: n }); return this.save(true); },
    // Every finish, newest first. A book read twice counts twice.
    get log() { return data.books.flatMap(b => [...(b.status === 'read' && b.finished ? [b.finished] : []), ...b.past].map(date => ({ b, date }))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); },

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
            if (!old[k] && n[k]) { old[k] = n[k]; if (k === 'isbn') old.coverTry = 0; }
          if (!old.tags.length) old.tags = n.tags;
          if (n.arc && !old.arc) Object.assign(old, { arc: true, arcDone: n.arcDone, due: n.due });
          if (!old.past.length) old.past = n.past;
          if (!old.stack && old.status !== 'read') old.stack = n.stack;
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
      if (!data.stackName) data.stackName = str(raw.stackName).slice(0, 18);
      data.goals = { ...cleanGoals(raw.goals), ...data.goals };
      if (!data.profile.name && raw.profile) data.profile = cleanProfile(raw.profile);
      if (!data.name && raw.name && raw.name !== 'The Castle Library') data.name = str(raw.name).slice(0, 40);
      return this.merge(raw.books);
    },
  };

  // Reads a pasted list: one book per line, as "Title by Author", "Title - Author" or just the title
  Lib.readList = text => text.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean).map(l => { const m = /^(.+)\s+by\s+(.+)$/i.exec(l) || /^(.+?)\s+[-–—]\s+(.+)$/.exec(l) || /^(.+?)\t+(.+)$/.exec(l); return m ? { title: m[1].trim(), author: m[2].trim() } : { title: l, author: '' }; });

  // Where a book physically stands in the room.
  Lib.placeOf = b => (b.stack ? 'stack' : b.arc && !b.arcDone ? 'arc' : b.fav ? 'fav' : b.status);
  Lib.placeName = p => (p === 'arc' ? 'ARC shelf' : p === 'stack' ? store.stackName : p === 'fav' ? 'Favorites' : Lib.SHELVES[p]);
  // How long until an ARC review is due. level: 2 late or within 3 days, 1 within 10 days, 0 later
  Lib.dueIn = b => {
    if (!b.arc || b.arcDone) return null; if (!b.due) return { days: Infinity, level: 0, text: 'No due date yet' };
    const at = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }, days = Math.round((at(b.due) - at(Lib.today())) / 864e5), n = Math.abs(days), w = `${n} day${n === 1 ? '' : 's'}`;
    return { days, level: days <= 3 ? 2 : days <= 10 ? 1 : 0, text: days < 0 ? `${w} late` : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${w}` };
  };
  Lib.byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || Lib.byAuthor(a, b);
  Lib.byAuthor = (a, b) => Lib.surname(a.author).localeCompare(Lib.surname(b.author)) || a.author.localeCompare(b.author) || a.title.localeCompare(b.title);
  Lib.matches = (b, q) => { const hay = flat(`${b.title} ${b.author} ${b.series}`); return flat(q).split(/\s+/).every(w => hay.includes(w)); };
})();
