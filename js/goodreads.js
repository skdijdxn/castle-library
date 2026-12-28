/* Reads the file you get from Goodreads > My Books > Import and export > Export Library. */
(() => {
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = ''; if (row.length > 1) rows.push(row); row = [];
      } else cell += c;
    }
    row.push(cell); if (row.length > 1) rows.push(row);
    return rows;
  }

  const date = s => { const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(s || ''); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  const plain = html => {
    const t = (html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '');
    const doc = new DOMParser().parseFromString('<textarea>' + t.replace(/</g, '&lt;') + '</textarea>', 'text/html');
    return doc.querySelector('textarea').value.trim();
  };

  Lib.readGoodreads = text => {
    const rows = parseCSV(text), head = (rows.shift() || []).map(s => s.trim());
    const at = Object.fromEntries(head.map((name, i) => [name, i]));
    if (!('Title' in at) || !('Author' in at)) throw new Error('not goodreads');
    let odd = 0;
    const books = rows.map(r => {
      const g = n => (at[n] == null ? '' : (r[at[n]] || '').trim());
      const full = g('Title'), s = /^(.*\S)\s*\(([^()]*#[^()]*)\)$/.exec(full);
      const tags = g('Bookshelves').split(',').map(t => t.trim()).filter(Boolean);
      const ex = g('Exclusive Shelf');
      let status = { 'read': 'read', 'to-read': 'want', 'currently-reading': 'reading' }[ex];
      if (!status) { status = g('Date Read') || +g('My Rating') ? 'read' : 'want'; if (ex) odd++; }
      return {
        title: s ? s[1] : full, series: s ? s[2] : '', author: g('Author').replace(/\s+/g, ' '),
        isbn: (g('ISBN13') || g('ISBN')).replace(/[^\dXx]/g, ''),
        pages: g('Number of Pages'), year: g('Original Publication Year') || g('Year Published'),
        rating: g('My Rating'), review: plain(g('My Review')),
        finished: date(g('Date Read')), added: date(g('Date Added')), status,
        fav: tags.some(t => /^(all-time-)?fav(e|es|s|orites?|ourites?)?$/i.test(t)),
        arc: status !== 'read' && tags.some(t => /^(e-?)?(arcs?|galleys?|netgalley|edelweiss|advanced?-(reader|review|reading)s?-cop(y|ies))$/i.test(t)),
        tags: tags.filter(t => !['read', 'to-read', 'currently-reading'].includes(t)), grId: g('Book Id'),
      };
    }).filter(b => b.title);
    return { books, odd };
  };
})();
