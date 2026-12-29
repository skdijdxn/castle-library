/* Her books: loading, saving, adding, merging. Saved in this browser, and online too when she has an account (account.js). */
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
  const blank = () => ({ name: '', stackName: '', profile: { name: '', icon: 'crown', color: '#0c5a41', photo: '' }, goals: {}, settings: {}, books: [] });
  const cleanSettings = s => ({ ...(['clock', 'day', 'dusk', 'night'].includes(s?.sky) ? { sky: s.sky } : {}), ...(['on', 'off'].includes(s?.covers) ? { covers: s.covers } : {}) });
  const cleanGoals = g => Object.fromEntries(Object.entries(g && typeof g === 'object' ? g : {}).filter(([y, n]) => /^\d{4}$/.test(y) && +n > 0).map(([y, n]) => [y, Math.min(9999, Math.round(+n))]));
  const cleanProfile = p => ({ name: str(p?.name).trim().slice(0, 24), icon: /^[a-z]+$/.test(str(p?.icon)) ? p.icon : 'crown', color: /^#[0-9a-f]{6}$/i.test(str(p?.color)) ? p.color : '#0c5a41', photo: /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(str(p?.photo)) ? p.photo : '' });
  let data = blank();
  const listeners = [], savers = [];
  let who = ''; // whose library is open: '' is this browser's own, otherwise an account
  let mark = {}, rev = 0; // what the online copy looked like last time, as fingerprints
  const keyFor = id => (id ? `${KEY}:${id}` : KEY);

  const num = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

  // Makes any saved, imported or searched book safe and complete.
  function clean(b) {
    return {
      id: str(b.id).replace(/[^\w-]/g, '') || 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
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

  const read = raw => ({ name: str(raw.name) === 'The Castle Library' ? '' : str(raw.name), profile: cleanProfile(raw.profile?.name || raw.profile?.photo ? raw.profile : { ...raw.profile, color: raw.profile?.color === '#7d1f2b' ? '' : raw.profile?.color }), stackName: str(raw.stackName).slice(0, 18), goals: cleanGoals(raw.goals), settings: cleanSettings(raw.settings), books: raw.books.map(clean) });

  // The library as small sheets of details, with the empty ones left out
  const lean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v && !(Array.isArray(v) && !v.length)));
  const sheets = d => { const s = { info: lean({ name: d.name, stackName: d.stackName }), profile: lean(d.profile), goals: lean(d.goals), settings: lean(d.settings) }; d.books.forEach(b => { const { id, ...rest } = b; s['books/' + id] = lean(rest); }); return s; };
  // A short fingerprint, so remembering the online copy takes little room
  const print = v => { if (v === undefined) return undefined; const t = JSON.stringify(v); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ b >>> 15) >>> 0).toString(36) + ((b ^ a >>> 13) >>> 0).toString(36); };
  const prints = s => Object.fromEntries(Object.entries(s).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([f, v]) => [f, print(v)]))]));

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
    get settings() { return data.settings; },
    set(k, v) { data.settings = cleanSettings({ ...data.settings, [k]: v }); return this.save(true); },
    setProfile(p, libName) { data.profile = cleanProfile(p); data.name = str(libName).trim().slice(0, 40); return this.save(true); },

    // Opens the library of one account, or this browser's own. With text, that library is used instead of the saved one.
    use(id, text) {
      who = id; data = blank(); mark = {}; rev = 0;
      try {
        const raw = JSON.parse(text || localStorage.getItem(keyFor(id)) || 'null');
        if (raw && Array.isArray(raw.books)) { data = read(raw); if (id && !text && raw.online) { mark = raw.online.mark || {}; rev = raw.online.rev || 0; } }
      } catch (e) { console.warn('Could not read saved books', e); }
      if (text) this.keep(); listeners.forEach(f => f(true));
    },
    keep() { try { localStorage.setItem(keyFor(who), JSON.stringify(who ? { ...data, online: { mark, rev } } : data)); return true; } catch (e) { return false; } },
    save(quiet) {
      const ok = this.keep();
      if (!quiet) listeners.forEach(f => f(ok));
      savers.forEach(f => f()); return ok;
    },
    onSave(f) { savers.push(f); },
    forget(id) { try { localStorage.removeItem(keyFor(id)); } catch (e) { /* private window */ } },
    guestText() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
    guestBooks() { try { const raw = JSON.parse(this.guestText() || 'null'); return Array.isArray(raw?.books) ? raw.books.map(clean) : []; } catch (e) { return []; } },

    /* The online copy. Every detail is compared three ways: here, online, and how it was when they last matched. */
    get rev() { return rev; },
    changes() {
      const now = sheets(data), patch = {}; let any = false;
      for (const k of new Set([...Object.keys(now), ...Object.keys(mark)])) {
        if (k.startsWith('books/') && !now[k]) { patch[k] = null; any = true; continue; }
        const a = now[k] || {}, b = mark[k] || {};
        for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) if (print(a[f]) !== b[f]) { patch[`${k}/${f}`] = a[f] ?? null; any = true; }
      }
      return any ? { patch, mark: prints(now) } : null;
    },
    sent(m) { mark = m; rev++; this.keep(); },
    take(there) {
      if (!there) mark = {}; // nothing online yet: everything here counts as new
      const now = sheets(data), online = sheets(read({ ...there?.info, profile: there?.profile, goals: there?.goals, settings: there?.settings, books: Object.entries(there?.books || {}).filter(([, b]) => b?.title).map(([id, b]) => ({ ...b, id })) }));
      const before = JSON.stringify(now), mix = k => {
        const a = now[k] || {}, o = online[k] || {}, m = mark[k], out = {};
        for (const f of new Set([...Object.keys(a), ...Object.keys(o)])) { const v = !m ? o[f] ?? a[f] : print(a[f]) === m[f] ? o[f] : a[f]; if (v !== undefined) out[f] = v; }
        return out;
      };
      const next = read({ ...(there ? { ...mix('info'), profile: mix('profile'), goals: mix('goals'), settings: mix('settings') } : data), books: [] });
      next.books = data.books.filter(b => {
        const k = 'books/' + b.id, was = mark[k], same = was && [...new Set([...Object.keys(was), ...Object.keys(now[k])])].every(f => print(now[k][f]) === was[f]);
        if (!online[k]) return !same; // taken off the shelf on another device, unless it was changed here since
        Object.assign(b, clean({ ...mix(k), id: b.id })); return true; // same object, so an open list keeps working
      });
      for (const k of Object.keys(online)) if (k.startsWith('books/') && !now[k] && !mark[k]) next.books.push(clean({ ...online[k], id: k.slice(6) }));
      data = next; mark = there ? prints(online) : {}; rev = there?.rev || 0; this.keep();
      if (JSON.stringify(sheets(data)) !== before) listeners.forEach(f => f(true));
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
      data.settings = { ...cleanSettings(raw.settings), ...data.settings };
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
