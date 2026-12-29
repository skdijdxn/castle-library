/* Buttons, search, the open book, lists and imports. */
(() => {
  const $ = id => document.getElementById(id), store = Lib.store, room = Lib.room;
  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
    e.append(...kids.flat().filter(k => k != null && k !== false)); return e;
  };
  const PLACES = [['hall', 'The hall'], ['stack', ''], ['reading', 'Reading now'], ['arc', 'ARCs'], ['next', 'To be read'], ['fav', 'Favorites'], ['read', 'Finished'], ['want', 'Want to read']];
  const ICON = {
    hall: '<path d="M3 21V9h3v2h3V7h2V4h2v3h2v4h3V9h3v12z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>', reading: '<path d="M12 6.500C9 4.500 6 4.500 3 5v14c3-.5 6-.5 9 1.500 3-2 6-2 9-1.500V5c-3-.5-6-.5-9 1.500zM12 6.500v14"/>',
    next: '<path d="M7 3h10v18l-5-4.500L7 21z"/>', fav: '<path d="M12 20S4 14.500 4 8.800A4.300 4.300 0 0 1 12 6.700a4.300 4.300 0 0 1 8 2.100C20 14.500 12 20 12 20z"/>', read: '<circle cx="12" cy="12" r="9"/><path d="m8 12.500 2.800 2.800L16.500 9"/>',
    want: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>', search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/>', import: '<path d="M12 3v11m0 0-4-4m4 4 4-4M4 16v4h16v-4"/>',
    stack: '<path d="M4 16h16v4H4zM6 11h13v5H6zM4.500 6H17v5H4.500z"/>', log: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    hill: '<path d="M2 19 8.500 8l4 6.500L15 11l7 8z"/><circle cx="17.500" cy="5.500" r="2"/>',
    arc: '<path d="M12 21H5V3h10l4 4v4"/><path d="M9 8h5M9 12h2"/><circle cx="17" cy="17" r="4.500"/><path d="M17 14.800V17l1.500 1"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
    crown: '<path d="M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5z"/>', cat: '<path d="M5 20c-1.500-3-1.500-9 0-15l4 3.500h6L19 5c1.500 6 1.500 12 0 15z"/><path d="M9 13v1M15 13v1M11 17h2"/>', book: '<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 18a2 2 0 0 1 2-2h13"/>', moon: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>', rose: '<circle cx="12" cy="9" r="5.500"/><path d="M12 9a2 2 0 1 1 2-2c0 2.500-2 4-4.500 3.500M12 14.500V22M12 19c2 0 4-1 5-3M12 20.500c-2 0-3.500-.8-4.500-2.500"/>', shield: '<path d="M12 3l8 2.500V12c0 5-3.500 7.500-8 9.500C7.500 19.500 4 17 4 12V5.500zM12 3v18M4 11h16"/>',
  };
  const icon = n => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ICON.crown}</svg>`; return t.content.firstChild; };
  const placeLabel = p => (p === 'outside' ? 'Outside' : Lib.placeName(p));
  const ABOUT = { arc: 'Advance copies, soonest review first', stack: 'Up next. Finish one and it goes back on the shelf.', reading: "The books you're in the middle of", next: "The ones you can't wait to start", fav: 'Books you love most', read: 'Everything you have read', want: 'Books that sound good, for someday' };
  document.querySelectorAll('[data-i]').forEach(e => e.append(icon(e.dataset.i)));
  $('openSearch').append(icon('search'), h('span', {}, 'Find ', h('span', { className: 'lg' }, 'or add '), h('span', { className: 'wd' }, 'a book'))); $('openImport').append(icon('import'), 'Import'); $('openList').append(icon('list'), h('span', { className: 'wd' }, 'My books'), h('span', { className: 'sm' }, 'Books')); $('openLog').append(icon('log'), h('span', { className: 'lg' }, 'Reading log'), h('span', { className: 'md' }, 'Log')); $('back').append(icon('hall'), 'Back to the hall'); $('prevB').append(icon('left')); $('nextB').append(icon('right'));
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;

  /* ---------- little message ---------- */
  let toastT;
  function toast(text, label, act) {
    clearTimeout(toastT); (document.querySelector('dialog[open]') || document.body).append($('toast')); $('toast').replaceChildren(text, ...(label ? [h('button', { onclick: () => { $('toast').replaceChildren(); act(); } }, label)] : []));
    toastT = setTimeout(() => $('toast').replaceChildren(), 6000);
  }

  /* ---------- dialogs ---------- */
  const anyOpen = () => !!document.querySelector('dialog[open]');
  const sync = () => { room.paused = anyOpen(); if (!anyOpen()) document.body.append($('toast')); welcome(); };
  function openD(id) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); $(id).showModal(); $('tip').hidden = true; sync(); }
  document.querySelectorAll('dialog').forEach(d => {
    d.addEventListener('close', sync); d.addEventListener('click', e => { if (e.target === d && down === d) d.close(); });
    d.querySelector('.close')?.addEventListener('click', () => d.close());
  });
  let down; addEventListener('pointerdown', e => { down = e.target; }, true);

  /* ---------- places ---------- */
  function drawPlaces() {
    const n = {}; store.books.forEach(b => { const p = Lib.placeOf(b); n[p] = (n[p] || 0) + 1; });
    const here = room.ok ? room.where() : '';
    $('places').replaceChildren(...PLACES.filter(p => room.ok || p[0] !== 'hall').map(([id, l]) => [id, l || store.stackName]).map(([id, label]) => h('button', { onclick: () => goTo(id), 'aria-current': String(here === id), 'aria-label': id === 'hall' ? label : `${label}, ${plural(n[id] || 0, 'book')}` }, icon(id), label, n[id] ? h('i', {}, n[id].toLocaleString()) : '')));
  }
  function goTo(id) { if (room.ok) room.go(id); else { openList(id); } }
  function welcome() { $('welcome').hidden = store.books.length > 0 || anyOpen() || (room.ok && room.where() !== 'hall'); }
  let hinted = false; try { hinted = !!localStorage.getItem('castle-hinted'); } catch (e) { /* private window */ }
  const learned = () => { hinted = true; $('hint').hidden = true; try { localStorage.setItem('castle-hinted', '1'); } catch (e) { /* private window */ } };
  function signs(s) { // the card that says which shelf this is
    const w = $('where'); w.hidden = $('back').hidden = !s; $('hint').hidden = true; if (!s) return;
    const n = store.books.filter(b => Lib.placeOf(b) === s.place).length; w.querySelector('h2').textContent = placeLabel(s.place);
    w.querySelector('p').textContent = s.place === 'outside' ? Lib.outside.describe() : n ? ABOUT[s.place] : { arc: 'Press the gold book to add an advance copy and its review date.', fav: 'Empty for now. Open a book and press the heart.', stack: 'Press the gold book to pick what you want to read next.', next: "Empty for now. Open a book you can't wait for and choose To be read." }[s.place] || 'Empty for now. Press the gold book to add one.';
    if (s.place === 'arc' && n) { const L = store.books.filter(b => Lib.placeOf(b) === 'arc' && b.due).sort(Lib.byDue)[0]; if (L) w.querySelector('p').textContent = `Next review: ${L.title.split(':')[0]}. ${Lib.dueIn(L).text}.`; }
    $('nameIt').hidden = s.place !== 'stack';
    const t = w.querySelector('.turn'); t.hidden = s.of < 2; const pick = t.querySelector('select'), key = s.ranges.join(); if (pick.dataset.k !== key) { pick.dataset.k = key; pick.replaceChildren(...s.ranges.map((x, i) => h('option', { value: i }, `${i + 1}. ${x}`))); } pick.value = s.at - 1; $('prevB').disabled = s.at < 2; $('nextB').disabled = s.at >= s.of;
    if (n && !hinted) { $('hint').textContent = 'Tap a book to rate or review it. Drag to look around.'; $('hint').hidden = false; }
  }
  $('prevB').onclick = () => room.turn(-1); $('nextB').onclick = () => room.turn(1); $('pickB').onchange = e => room.jump(+e.target.value); $('back').onclick = () => room.go('hall');
  room.on('pan', signs); $('stepOut').append(icon('hill'), 'Step outside'); $('stepOut').onclick = () => room.go('outside');
  function remind() { // reviews that are close
    const L = store.books.filter(b => { const d = Lib.dueIn(b); return d && d.days <= 10; }).sort(Lib.byDue), n = $('dueNote'); n.hidden = !L.length || (room.ok && room.where() !== 'hall'); if (!L.length) return; const late = L.filter(b => Lib.dueIn(b).days < 0).length;
    n.dataset.l = Lib.dueIn(L[0]).level; n.replaceChildren(icon('arc'), h('span', {}, h('b', {}, L.length === 1 ? L[0].title.split(':')[0] : late ? `${late} ARC review${late > 1 ? 's' : ''} late` : `${L.length} ARC reviews due soon`), h('small', {}, L.length === 1 ? `Review ${Lib.dueIn(L[0]).text.toLowerCase()}` : `Next: ${(L.find(b => Lib.dueIn(b).days >= 0) || L[0]).title.split(':')[0]}`)));
  }
  $('dueNote').onclick = () => openList('arc');
  room.on('move', () => { drawPlaces(); welcome(); remind(); $('stepOut').hidden = room.where() !== 'hall'; });
  room.on('hover', (b, x, y) => { const t = $('tip'); if (!b) { t.hidden = true; return; } t.replaceChildren(h('b', {}, b.title), b.author); t.hidden = false; const w = t.offsetWidth; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 16)) + 'px'; t.style.top = Math.max(8, y - t.offsetHeight - 12) + 'px'; });
  room.on('pick', b => takeDown(b.id));
  room.on('add', p => openSearch('', p));
  room.on('blank', p => toast('Those old ones are decoration. Your books have titles.', 'Add a book', () => openSearch('', p)));

  /* ---------- pictures ---------- */
  function cover(b, size, alt = '') {
    const own = () => { const c = Lib.tex.cover(b, size === 'L' ? 400 : 120); c.className = 'c'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', alt || 'Cover'); return c; };
    const url = Lib.coverURL(b, size); if (!url) return own();
    const img = h('img', { className: 'c', alt, loading: 'lazy', referrerPolicy: 'no-referrer' }); img.onerror = () => img.replaceWith(own()); img.src = url; return img;
  }

  /* ---------- the open book ---------- */
  const where = b => Lib.placeOf(b), whereName = b => Lib.placeName(Lib.placeOf(b));
  let current = null, before = '';
  async function takeDown(id) {
    const b = store.byId(id); if (!b) return; learned();
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    if (room.ok) { if (room.where() !== Lib.placeOf(b) || !room.has(id)) { room.go(Lib.placeOf(b), { book: id }); await new Promise(r => setTimeout(r, 750)); } await room.pull(id); }
    current = b; before = where(b); drawBook(); openD('book'); $('book').scrollTop = 0; room.hideHeld();
  }
  const STAR = 'M20 5l4.6 9.6 10.4 1.4-7.6 7.3 1.9 10.4L20 28.700l-9.300 5 1.900-10.400L5 16l10.400-1.400z';
  function stars(b) {
    const say = h('span'), ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 200 44'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><clipPath id="sc"><rect width="0" height="44"/></clipPath></defs>${[0, 1].map(k => `<g ${k ? 'clip-path="url(#sc)" fill="#e0a231"' : ''}>${[0, 1, 2, 3, 4].map(i => `<path transform="translate(${i * 40} 2)" d="${STAR}"/>`).join('')}</g>`).join('')}`;
    const r = h('input', { type: 'range', min: 0, max: 5, step: .5, 'aria-label': 'Your rating' }); r.value = b.rating;
    const clear = h('button', { className: 'link', type: 'button', onclick: () => { set(0); } }, 'Clear');
    const show = () => { svg.querySelector('rect').setAttribute('width', b.rating * 40); say.textContent = b.rating ? `${b.rating} of 5` : b.status === 'read' ? 'Tap to rate' : 'Marks it as finished'; r.setAttribute('aria-valuetext', b.rating ? `${b.rating} of 5 stars` : 'Not rated'); clear.hidden = !b.rating; };
    const set = v => { b.rating = v; r.value = v; show(); store.save(true); };
    const at = e => { const q = r.getBoundingClientRect(); return Math.max(.5, Math.min(5, Math.ceil((e.clientX - q.left) / q.width * 10) / 2)); };
    let on = false;
    r.addEventListener('pointerdown', e => { e.preventDefault(); r.focus({ focusVisible: false }); on = true; r.setPointerCapture(e.pointerId); set(at(e)); }); r.addEventListener('pointermove', e => { if (on) set(at(e)); }); ['pointerup', 'pointercancel'].forEach(k => r.addEventListener(k, () => { on = false; rated(); }));
    // Rating a book she hadn't marked yet means she has read it
    const rated = () => { if (!b.rating || b.status === 'read') return; b.status = 'read'; b.stack = ''; if (!b.finished) b.finished = Lib.today(); store.save(true); drawBook(); $('book').querySelector('.stars input').focus({ focusVisible: false }); };
    r.addEventListener('input', () => { if (!on) { set(+r.value); rated(); } }); show();
    return h('div', { className: 'rate' }, h('b', {}, b.status === 'read' ? 'Your rating' : 'Rate it'), h('div', { className: 'stars' }, svg, r), say, clear);
  }
  function drawBook() {
    const b = current, d = $('book'); d.style.setProperty('--cloth', Lib.cloth(b)[0]);
    const save = () => store.save(true);
    const field = (label, input) => h('label', { className: 'f' }, label, input);
    const dateIn = (k, label) => field(label, h('input', { type: 'date', value: b[k], onchange: e => { b[k] = e.target.value; save(); } }));
    const heart = h('button', { className: 'fav', type: 'button', 'aria-pressed': String(b.fav), onclick: () => { b.fav = !b.fav; save(); drawBook(); d.querySelector('.fav').focus(); } }); heart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 14.500 4 8.800A4.300 4.300 0 0 1 12 6.700a4.300 4.300 0 0 1 8 2.100C20 14.500 12 20 12 20z"/></svg>'; heart.append(b.fav ? 'A favorite' : 'Add to favorites');
    const pic = cover(b, 'L', `Cover of ${b.title}`), end = h('div', { className: 'end' });
    const ask = () => end.replaceChildren(h('div', { className: 'warn' }, 'Remove this book, with its rating and review?', h('div', { className: 'row' }, h('button', { className: 'main', onclick: () => { const t = b.title, copy = { ...b }; current = null; store.remove(b.id); d.close(); toast(`Removed ${t}`, 'Undo', () => { store.books.push(copy); store.save(); }); } }, 'Remove'), h('button', { className: 'plain', onclick: drawEnd }, 'Keep it'))));
    const drawEnd = () => end.replaceChildren(...[h('button', { className: 'link', onclick: () => pickCover(b) }, 'Change cover'), b.grId && h('a', { className: 'link', href: 'https://www.goodreads.com/book/show/' + b.grId, target: '_blank', rel: 'noopener' }, 'See on Goodreads'), h('button', { className: 'link', onclick: ask }, 'Remove book')].filter(Boolean)); drawEnd();
    const left = h('div', { className: 'lp' }, pic, h('h2', { id: 'bTitle' }, b.title), h('p', { className: 'by' }, b.author || 'Unknown author'), h('p', { className: 'meta' }, [b.series, b.year && `First published ${b.year}`, b.pages && plural(b.pages, 'page')].filter(Boolean).join(', ')), end);

    const seg = h('fieldset', { className: 'seg' }, h('legend', {}, b.fav ? "It's on your Favorites shelf. Have you read it?" : 'Which shelf?'), ['want', 'next', 'reading', 'read'].map(s => h('label', {}, h('input', { type: 'radio', name: 'shelf', value: s, checked: b.status === s, onchange: () => {
      b.status = s; if (s === 'read') b.stack = ''; if (s === 'read' && !b.finished) b.finished = Lib.today(); if (s === 'reading' && !b.started) b.started = Lib.today(); save(); drawBook(); d.querySelector('.seg input:checked').focus();
    } }), icon(s), Lib.SHELVES[s])));
    const pile = b.status !== 'read' && h('button', { className: 'soon', type: 'button', 'aria-pressed': String(!!b.stack), onclick: () => { b.stack = b.stack ? '' : 'soon'; save(); drawBook(); d.querySelector('.soon').focus(); } }, icon('stack'), b.stack ? `In your ${store.stackName} stack. Press to take it off` : `Add to my ${store.stackName} stack`);
    const d1 = Lib.dueIn(b), arc = b.arc ? h('div', { className: 'arc', 'data-l': d1 ? d1.level : 'done' }, h('div', { className: 'arch' }, icon('arc'), h('b', {}, b.arcDone ? 'ARC, review turned in' : d1.text), h('button', { className: 'link', type: 'button', onclick: () => { Object.assign(b, { arc: false, arcDone: false, due: '' }); save(); drawBook(); } }, 'Not an ARC')),
      h('div', { className: 'arcr' }, field('Review due by', h('input', { type: 'date', value: b.due, onchange: e => { b.due = e.target.value; save(); drawBook(); } })), h('button', { className: b.arcDone ? 'plain' : 'main', type: 'button', onclick: () => { b.arcDone = !b.arcDone; save(); drawBook(); } }, b.arcDone ? 'Not turned in yet' : 'I turned in my review')))
      : h('button', { className: 'soon quiet', type: 'button', onclick: () => { b.arc = true; b.arcDone = false; save(); drawBook(); d.querySelector('.arc input').focus(); } }, icon('arc'), 'This is an ARC');
    const review = h('textarea', { rows: 4, value: b.review, placeholder: b.status === 'read' ? 'What did you think of it?' : 'Write a review, or a note about why you want to read it', oninput: e => { b.review = e.target.value; save(); } });
    const bits = [];
    if (b.status === 'reading') bits.push(h('div', { className: 'two' }, field(b.pages ? `Page you're on, of ${b.pages}` : "Page you're on", h('input', { type: 'number', min: 0, max: b.pages || 9999, inputMode: 'numeric', value: b.page || '', oninput: e => { b.page = Math.max(0, Math.min(b.pages || 9999, +e.target.value || 0)); save(); } })), dateIn('started', 'Started')));
    if (b.status === 'read') bits.push(h('div', { className: 'two' }, dateIn('started', 'Started'), dateIn('finished', 'Finished')), h('div', {}, b.past.length > 0 && h('span', {}, `Read ${b.past.length + 1} times. `), h('button', { className: 'link', type: 'button', onclick: () => { if (b.finished) b.past.push(b.finished); Object.assign(b, { finished: '', started: Lib.today(), page: 0, status: 'reading' }); save(); drawBook(); } }, 'Read it again')));
    const right = h('div', { className: 'rp' }, h('div', { className: 'bar' }, heart, h('button', { className: 'done', onclick: () => d.close() }, 'Save and put back')), stars(b), field('Your review', review), b.arc && arc, h('div', { className: 'pair' }, pile, !b.arc && arc), seg, bits);
    d.replaceChildren(h('div', { className: 'pages' }, left, right));
    if (!b.cover && b.coverTry < 3) Lib.fetchCover(b).then(ok => { if (ok && current === b) d.querySelector('.lp .c')?.replaceWith(cover(b, 'L', `Cover of ${b.title}`)); if (ok) room.refresh(); }).catch(() => {});
  }
  $('book').addEventListener('close', async () => {
    const b = current; current = null; const moved = b && where(b) !== before;
    if (!moved) await room.putBack();
    store.save(); if (moved) await room.putBack();
    if (moved) toast(`${b.stack ? 'Added' : 'Moved'} to ${whereName(b)}`, room.ok ? 'Go there' : '', () => room.go(Lib.placeOf(b), { book: b.id }));
  });

  /* ---------- naming the stack, choosing a cover ---------- */
  const rename = () => { $('nStack').value = store.stackName; openD('namer'); $('nStack').select(); };
  room.on('rename', rename); $('nameIt').onclick = rename;
  $('nForm').addEventListener('submit', e => { e.preventDefault(); store.stackName = $('nStack').value; $('putOn').lastElementChild.textContent = store.stackName; $('namer').close(); toast(`This stack is now called ${store.stackName}`); });
  let dressing = null;
  function useCover(c) { const b = dressing; if (!b) return; b.cover = c; b.tint = ''; b.coverTry = 0; store.save(); takeDown(b.id); }
  async function pickCover(b) {
    dressing = b; openD('covers'); $('cTitle').textContent = b.title; const box = $('cGrid'); box.replaceChildren(h('p', {}, 'Looking for covers…'));
    try { const l = await Lib.coverChoices(b); if (dressing !== b) return; box.replaceChildren(...(l.length ? l.map((c, i) => h('button', { 'aria-label': `Cover ${i + 1}`, 'aria-pressed': String(b.cover === c), onclick: () => useCover(c) }, h('img', { src: Lib.coverURL({ cover: c }), alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' }))) : [h('p', {}, 'No covers found for this one. Use your own picture instead.')])); }
    catch (e) { if (dressing === b) box.replaceChildren(h('p', {}, "The cover site didn't answer. Try again in a minute, or use your own picture.")); }
  }
  $('cOwn').onclick = () => $('cFile').click();
  $('cFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, 360 / i.naturalHeight); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); useCover(c.toDataURL('image/jpeg', .8)); }; i.onerror = () => toast("That picture can't be opened. Try a JPG or PNG."); i.src = u; e.target.value = ''; };

  // How the cover hunt is going
  function hunt() { const n = Lib.coversLeft(), c = $('hunt'); c.hidden = !n; c.textContent = `Finding covers, ${n.toLocaleString()} to go`; }

  /* ---------- search ---------- */
  $('putOn').append(...['want', 'next', 'reading', 'read'].map(s => h('option', { value: s }, Lib.SHELVES[s])), h('option', { value: 'fav' }, 'Favorites'), h('option', { value: 'arc' }, 'ARC shelf'), h('option', { value: 'stack' }, store.stackName));
  const isArc = () => $('putOn').value === 'arc'; $('putOn').addEventListener('change', () => { $('dueBox').hidden = !isArc(); });
  $('putOn').addEventListener('change', () => { if (!$('q').value.trim()) ideas(); else mine($('q').value.trim(), true); });
  const month = () => ($('putOn').value === 'stack' ? 'soon' : '');
  // Stacking a book she already has
  function ownButton(b) {
    if (isArc() && !(b.arc && !b.arcDone)) { const go = h('button', { className: 'main', onclick: () => { Object.assign(b, { arc: true, arcDone: false, due: $('dueAt').value }); store.save(); const o = h('button', { className: 'plain', onclick: () => takeDown(b.id) }, 'Open'); go.replaceWith(o); o.focus(); toast('Added to the ARC shelf'); } }, 'Add to ARCs'); return go; }
    const m = month(); if (!m || b.status === 'read' || b.stack === m) return h('button', { className: 'plain', onclick: () => takeDown(b.id) }, 'Open');
    const btn = h('button', { className: 'main', onclick: () => { b.stack = m; store.save(); const o = h('button', { className: 'plain', onclick: () => { b.stack = ''; store.save(); o.replaceWith(ownButton(b)); } }, 'Take off'); btn.replaceWith(o); o.focus(); toast(`Added to ${store.stackName}`); } }, 'Add to stack'); return btn;
  }
  function ideas() {
    const m = month() || isArc(), own = m ? store.books.filter(b => b.status !== 'read' && (isArc() ? !b.arc : b.stack !== m)).sort((a, b) => (b.status === 'next') - (a.status === 'next') || Lib.byAuthor(a, b)) : [];
    $('results').replaceChildren(...(own.length ? [h('h3', {}, 'Pick from your shelves'), ...own.slice(0, 60).map(b => line(b, ownButton(b))), ...(own.length > 60 ? [h('p', {}, `${own.length - 60} more. Type a title to find them.`)] : [])] : [h('p', {}, 'Type a title or an author. You can also find books already on your shelves.')]));
  }
  let ctl = null;
  function openSearch(q = '', place) { if (place && place !== 'hall' && place !== 'outside') $('putOn').value = place; $('dueBox').hidden = !isArc(); $('q').value = q; ideas(); openD('search'); $('search').scrollTop = 0; $('q').focus(); if (q) mine(q); }
  const line = (b, act) => h('div', { className: 'hit' }, cover(b, 'M'), h('div', {}, h('b', {}, b.title), h('span', {}, [b.author, b.year || ''].filter(Boolean).join(', '))), act);
  function putBook(b) { const p = $('putOn').value, stack = month(), arc = isArc(), fav = p === 'fav', status = fav ? 'read' : stack || arc ? 'want' : p; return store.add({ ...b, fav, status, stack, arc, due: arc ? $('dueAt').value : '', coverTry: 0, started: status === 'reading' ? Lib.today() : '' }); }
  function addButton(b) {
    const have = store.find(b);
    if (have) return h('button', { className: 'plain', onclick: () => takeDown(have.id) }, 'Open');
    const btn = h('button', { className: 'main', onclick: () => { const n = putBook(b); const o = h('button', { className: 'plain', onclick: () => takeDown(n.id) }, 'Open'); btn.replaceWith(o); o.focus(); o.closest('.hit')?.querySelector('span').append(`. Added to ${whereName(n)}`); } }, 'Add'); return btn;
  }
  function byHand(q) {
    const t = h('input', { placeholder: 'Title', 'aria-label': 'Title', required: true, value: q }), a = h('input', { placeholder: 'Author', 'aria-label': 'Author' });
    return [h('h3', {}, "Can't find it? Add it yourself"), h('form', { className: 'byhand', onsubmit: e => { e.preventDefault(); if (!t.value.trim()) return; const n = putBook({ title: t.value, author: a.value }); takeDown(n.id); } }, t, a, h('button', { className: 'main' }, 'Add book'))];
  }
  function mine(q, again) { if (again) { clearTimeout(typeT); typeT = setTimeout(web, 50); } const m = store.books.filter(b => Lib.matches(b, q)).sort(Lib.byAuthor).slice(0, 8); $('results').replaceChildren(...(m.length ? [h('h3', {}, 'On your shelves'), ...m.map(b => line(b, ownButton(b)))] : [])); return m; }
  async function web() {
    const q = $('q').value.trim(); if (!q) return; ctl?.abort(); const my = ctl = new AbortController(); mine(q);
    const box = h('div', { 'aria-live': 'polite' }, h('p', {}, 'Looking through the big libraries…')); $('results').append(box);
    try {
      const r = (await Lib.searchBooks(q, my.signal)).filter(b => !store.find(b)); if (my !== ctl) return;
      box.replaceChildren(...(r.length ? [h('h3', {}, 'More books'), ...r.map(b => line(b, addButton(b)))] : [h('p', {}, 'No other books found. Check the spelling, or try just the title.')]), ...byHand(q));
    } catch (e) { if (my !== ctl || my.signal.aborted) return; box.replaceChildren(h('p', {}, "Book search didn't answer. Check the internet connection and press Search again, or add the book below."), ...byHand(q)); }
  }
  $('sForm').addEventListener('submit', e => { e.preventDefault(); clearTimeout(typeT); web(); });
  let typeT; $('q').addEventListener('input', () => { clearTimeout(typeT); ctl?.abort(); const q = $('q').value.trim(); if (!q) { ideas(); return; } mine(q); if (q.length > 2) typeT = setTimeout(web, 700); });

  /* ---------- list ---------- */
  let shelf = '';
  const chips = () => $('lShelf').replaceChildren(...[['', 'All'], ...PLACES.slice(1)].map(([v, l]) => [v, l || store.stackName]).map(([v, l]) => h('button', { 'aria-pressed': String(shelf === v), onclick: () => { shelf = v; shown = 100; chips(); drawList(); } }, l)));
  let shown = 100;
  function drawList() {
    const q = $('lq').value.trim(), s = shelf, by = $('lSort').value, B = store.books;
    const desc = k => (a, b) => (a[k] < b[k] ? 1 : a[k] > b[k] ? -1 : Lib.byAuthor(a, b));
    const l = B.filter(b => (!s || Lib.placeOf(b) === s || (s === 'fav' ? b.fav : s === 'arc' ? b.arc : b.status === s)) && (!q || Lib.matches(b, q))).sort({ author: Lib.byAuthor, title: (a, b) => a.title.localeCompare(b.title), rating: desc('rating'), finished: desc('finished'), added: desc('added') }[by]); if (s === 'arc') l.sort((a, b) => a.arcDone - b.arcDone || Lib.byDue(a, b));
    $('rows').replaceChildren(...(l.length ? l.slice(0, shown).map(b => h('button', { className: 'rowb', onclick: () => takeDown(b.id) }, cover(b, 'M'), h('div', {}, h('b', {}, b.title), h('span', {}, b.author)), h('span', { className: 'sh' + (Lib.dueIn(b)?.level ? ' l' + Lib.dueIn(b).level : '') }, b.arc && (s === 'arc' || !b.stack) ? (b.arcDone ? 'Review turned in' : b.due ? `${Lib.dueIn(b).text}, ${Lib.monthName(b.due).slice(0, 3)} ${+b.due.slice(8)}` : 'ARC, no date yet') : b.stack ? store.stackName : b.fav ? 'Favorites' : Lib.SHELVES[b.status]), h('em', {}, b.rating ? '★'.repeat(Math.floor(b.rating)) + (b.rating % 1 ? '½' : '') : ''))) : [h('p', {}, B.length ? 'No books match. Try another shelf or fewer words.' : 'No books yet. Search for one, or bring in your Goodreads list.')]), ...(l.length > shown ? [h('p', {}, h('button', { className: 'plain', onclick: () => { shown += 200; drawList(); } }, `Show more (${l.length - shown} left)`))] : []));
  }
  function openList(s = '') { shelf = s === 'hall' ? '' : s; shown = 100; chips(); drawList(); openD('list'); }
  ['lq', 'lSort'].forEach(i => $(i).addEventListener('input', () => { shown = 100; drawList(); }));

  /* ---------- reading log ---------- */
  let year = Lib.today().slice(0, 4);
  function drawLog() {
    const all = store.log, now = Lib.today().slice(0, 4), years = [...new Set([String(+now + 1), now, ...all.map(e => e.date.slice(0, 4))])].sort().reverse(), L = all.filter(e => e.date.startsWith(year)), pages = L.reduce((a, e) => a + e.b.pages, 0), goal = store.goal(year);
    $('gYears').replaceChildren(...years.map(y => h('button', { 'aria-pressed': String(y === year), onclick: () => { year = y; drawLog(); } }, y)));
    const by = Array.from({ length: 12 }, (_, i) => L.filter(e => +e.date.slice(5, 7) === i + 1).reverse()), most = Math.max(1, ...by.map(m => m.length)), size = Math.min(20, 170 / most), mName = i => Lib.monthName(`2000-${String(i + 1).padStart(2, '0')}`);
    $('gCount').replaceChildren(h('b', {}, L.length.toLocaleString()), h('span', {}, `${L.length === 1 ? 'book' : 'books'} read in ${year}`, pages ? h('small', {}, `${pages.toLocaleString()} pages`) : ''));
    $('gGoal').value = goal || ''; $('gGoalL').textContent = `Goal for ${year}`; const left = goal - L.length; $('gBar').hidden = !goal; $('gBar').firstElementChild.style.width = Math.min(100, L.length / (goal || 1) * 100) + '%'; $('gLeft').textContent = !goal ? 'Set one to see how close you are.' : left > 0 ? `${left} to go` : 'You did it!';
    $('gChart').replaceChildren(...by.map((m, i) => h('div', { role: 'img', 'aria-label': `${mName(i)}, ${plural(m.length, 'book')}` }, h('b', {}, m.length || ''), ...m.map((e, k) => h('u', { title: e.b.title, style: `height:${size}px;background-color:${Lib.cloth(e.b)[0]};width:${82 + (e.b.title.length * 7 + k * 5) % 19}%` })).reverse(), h('span', {}, mName(i).slice(0, 3)))));
    const out = []; by.map((m, i) => [m, i]).reverse().forEach(([m, i]) => { if (m.length) out.push(h('h3', {}, `${mName(i)}, ${plural(m.length, 'book')}`), ...m.reverse().map(e => h('button', { className: 'rowb', onclick: () => takeDown(e.b.id) }, h('u', { style: `background:${Lib.cloth(e.b)[0]}` }), h('div', {}, h('b', {}, e.b.title), h('span', {}, e.b.author)), h('span', { className: 'sh' }, `${mName(i).slice(0, 3)} ${+e.date.slice(8)}`), h('em', {}, e.b.rating ? '★'.repeat(Math.floor(e.b.rating)) + (e.b.rating % 1 ? '½' : '') : '')))); });
    if (!L.length) out.push(h('p', {}, year > now ? `${year} hasn't started yet. Set your goal now, and books you finish in ${year} show up here by themselves.` : year === now ? 'Nothing yet this year. Mark a book Finished and it shows up here by itself.' : `Nothing logged in ${year}.`));
    const lost = store.books.filter(b => b.status === 'read' && !b.finished).sort(Lib.byAuthor);
    if (lost.length) out.push(h('details', {}, h('summary', {}, `${plural(lost.length, 'finished book')} with no date, so not counted`), h('p', {}, 'Open one and fill in when you finished it to add it to your log.'), ...lost.slice(0, 200).map(b => h('button', { className: 'rowb', onclick: () => takeDown(b.id) }, h('u', { style: `background:${Lib.cloth(b)[0]}` }), h('div', {}, h('b', {}, b.title), h('span', {}, b.author))))));
    $('gRows').replaceChildren(...out);
  }
  $('gGoal').addEventListener('change', e => { store.setGoal(year, +e.target.value || 0); drawLog(); });
  $('openLog').onclick = () => { year = Lib.today().slice(0, 4); drawLog(); openD('log'); $('log').scrollTop = 0; };

  /* ---------- bringing books in ---------- */
  $('phoneNote').hidden = !matchMedia('(pointer: coarse)').matches;
  $('pasteOn').append(...['want', 'next', 'reading', 'read'].map(s => h('option', { value: s }, Lib.SHELVES[s])));
  function openImport(p) { $('tGood').setAttribute('aria-pressed', String(!p)); $('tPaste').setAttribute('aria-pressed', String(!!p)); $('pGood').hidden = !!p; $('pPaste').hidden = !p; $('gOut').replaceChildren(); if (!$('import').open) openD('import'); }
  $('tGood').onclick = () => openImport(false); $('tPaste').onclick = () => openImport(true);
  function confirmBooks(books, odd) { // says exactly what will happen, then one big button
    const c = s => books.filter(b => b.status === s && !b.fav && !b.arc).length, fresh = books.filter(b => !store.find(b)).length, favs = books.filter(b => b.fav).length;
    const li = (i, n, t) => n > 0 && h('li', {}, icon(i), h('b', {}, n.toLocaleString()), t), out = $('gOut');
    out.replaceChildren(h('div', { className: 'got' }, h('h3', {}, `Found ${plural(books.length, 'book')}`), h('ul', {}, li('read', c('read'), 'Finished'), li('fav', favs, 'Favorites'), li('reading', c('reading'), 'Reading now'), li('arc', books.filter(b => b.arc).length, 'ARCs. Open each one to add its review date'), li('next', c('next'), 'To be read'), li('want', c('want'), 'Want to read'),
      fresh < books.length && h('li', { className: 's' }, `${(books.length - fresh).toLocaleString()} already here. Your ratings and reviews for those stay as they are.`), odd > 0 && h('li', { className: 's' }, `${odd} came from a Goodreads shelf you made, so check where they landed.`)),
    h('button', { className: 'main', onclick: () => { const r = store.merge(books); $('import').close(); out.replaceChildren(); $('paste').value = ''; if (room.ok) room.go('hall'); toast(r.added ? `${plural(r.added, 'book')} put on your shelves. Their covers will fill in over the next few minutes.` : 'Nothing new. Your shelves are up to date.'); Lib.fillCovers(hunt); hunt(); } }, fresh ? `Put ${plural(fresh, 'book')} on my shelves` : 'Update my books')));
    out.querySelector('.main').focus({ preventScroll: true }); out.scrollIntoView({ block: 'nearest' });
  }
  async function readCSV(file) {
    if (!file) return; if (/\.json$/i.test(file.name)) return loadBackup(file); openImport(false);
    try { const { books, odd } = Lib.readGoodreads(await file.text()); if (!books.length) throw 0; confirmBooks(books, odd); }
    catch (e) { $('gOut').replaceChildren(h('p', { className: 'warn' }, `${file.name} isn't the Goodreads file. Look in Downloads for one called goodreads_library_export.csv.`)); }
  }
  $('csv').addEventListener('change', e => { const f = e.target.files[0]; readCSV(f); e.target.value = ''; });
  $('pasteGo').onclick = () => { const l = Lib.readList($('paste').value).map(b => ({ ...b, status: $('pasteOn').value, fav: false })); if (l.length) confirmBooks(l, 0); else $('gOut').replaceChildren(h('p', { className: 'warn' }, 'Type or paste at least one title first.')); };
  // The file can be dropped anywhere on the page
  ['dragover', 'dragleave', 'drop'].forEach(k => addEventListener(k, e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); $('drop').classList.toggle('over', k === 'dragover'); if (k === 'dragover' && !$('import').open) openImport(false); if (k === 'drop') readCSV(e.dataTransfer.files[0]); }));

  /* ---------- more ---------- */
  $('mSave').onclick = () => { const a = h('a', { href: URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })), download: `castle-library-${Lib.today()}.json` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup saved to your downloads'); };
  $('mLoad').onclick = () => $('mFile').click();
  async function loadBackup(f) { try { const r = store.restore(await f.text()); document.querySelectorAll('dialog[open]').forEach(d => d.close()); drawMe(); room.rename(); toast(`Backup loaded. ${plural(r.added, 'book')} added.`); } catch (x) { toast("That file isn't a library backup"); } }
  $('mFile').onchange = e => { const f = e.target.files[0]; if (f) loadBackup(f); e.target.value = ''; };

  /* ---------- profile ---------- */
  const COLORS = [['#0c5a41', 'Emerald'], ['#1f4a5c', 'Blue'], ['#7d1f2b', 'Red'], ['#5a3170', 'Purple'], ['#a8492a', 'Orange'], ['#8a6414', 'Gold']];
  function drawMe() {
    const p = store.profile, who = p.name || (Lib.account.user ? 'My profile' : 'Guest');
    document.querySelectorAll('.me').forEach(e => { e.style.backgroundColor = p.color; e.style.backgroundImage = p.photo ? `url(${p.photo})` : 'none'; e.replaceChildren(p.photo ? '' : icon(p.icon)); });
    document.querySelector('.who').textContent = who; $('openMe').setAttribute('aria-label', `Your profile, ${who}`);
    $('name').textContent = document.title = store.name; $('uLib').placeholder = store.customName ? 'The Castle Library' : store.name;
  }
  let plaqueT; const setMe = ch => { if (!store.setProfile({ ...store.profile, ...ch }, $('uLib').value)) toast("This browser isn't saving. Turn off private browsing."); drawMe(); picks(); clearTimeout(plaqueT); plaqueT = setTimeout(() => room.rename(), 500); };
  function picks() {
    const p = store.profile, keep = document.activeElement?.closest('.pick') && document.activeElement.getAttribute('aria-label');
    $('uIcons').replaceChildren(...['crown', 'cat', 'book', 'moon', 'rose', 'shield'].map(i => h('button', { type: 'button', 'aria-label': i, 'aria-pressed': String(!p.photo && p.icon === i), onclick: () => setMe({ icon: i, photo: '' }) }, icon(i))), h('button', { type: 'button', className: 'txt', 'aria-pressed': String(!!p.photo), onclick: () => $('uPhoto').click() }, 'Use a photo'));
    $('uColors').replaceChildren(...COLORS.map(([c, n]) => h('button', { type: 'button', style: `background:${c}`, 'aria-label': n, 'aria-pressed': String(p.color === c), onclick: () => setMe({ color: c }) }))); $('uColors').hidden = !!p.photo;
    if (keep) document.querySelector(`.pick [aria-label="${keep}"]`)?.focus();
  }
  $('uPhoto').onchange = e => { const f = e.target.files[0]; if (!f) return; const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { const c = document.createElement('canvas'), s = Math.min(i.naturalWidth, i.naturalHeight); c.width = c.height = 192; c.getContext('2d').drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) / 2, s, s, 0, 0, 192, 192); URL.revokeObjectURL(u); setMe({ photo: c.toDataURL('image/jpeg', .85) }); }; i.onerror = () => toast("That picture can't be opened. Try a JPG or PNG."); i.src = u; e.target.value = ''; };
  $('uName').addEventListener('input', e => setMe({ name: e.target.value })); $('uLib').addEventListener('input', () => setMe({})); $('uForm').addEventListener('submit', e => { e.preventDefault(); $('me').close(); });
  $('openMe').onclick = () => {
    const B = store.books, read = B.filter(b => b.status === 'read'), y = Lib.today().slice(0, 4), ty = store.log.filter(e => e.date.startsWith(y)), rated = B.filter(b => b.rating);
    $('stats').replaceChildren(...[[B.length, 'books in all'], [read.length, 'finished'], [ty.length, `finished in ${y}`], [rated.length ? (rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(1) : 'None', 'average rating']].map(([n, t]) => h('div', {}, h('dt', {}, t), h('dd', {}, n.toLocaleString()))));
    $('uName').value = store.profile.name; $('uLib').value = store.customName; picks(); drawAcct(); openD('me');
  };

  /* ---------- account ---------- */
  const acct = Lib.account, SAVED = { saving: 'Saving your changes', saved: 'Everything is saved to your account', offline: "Can't reach your account right now. Changes are kept in this browser and sent when it answers.", blocked: "Your account works, but Firebase won't let it save. Paste database-rules.json into the Realtime Database rules, then press Publish." };
  function drawAcct() {
    const u = acct.user, box = $('acct'), n = acct.strays(), key = [u?.uid, u ? acct.state : '', n].join(); $('wAcct').hidden = !!u;
    $('safe').textContent = u ? 'Your library is saved to your account, with a copy in this browser.' : "Without an account, everything is saved only in this browser, and clearing the browser's site data erases it. Create an account or save a backup now and then.";
    if (box.dataset.k === key) return; box.dataset.k = key;
    if (!u) { box.replaceChildren(h('h3', {}, 'Account'), h('p', {}, 'Keep your library safe and open it on any phone or computer.'), h('div', { className: 'row start' }, h('button', { className: 'main', onclick: () => openSign('new') }, 'Create account'), h('button', { className: 'plain', onclick: () => openSign('in') }, 'Sign in'))); return; }
    box.replaceChildren(h('h3', {}, 'Account'), h('p', {}, 'Signed in as ', h('b', {}, u.name)), h('p', { className: 'st', 'data-s': acct.state, role: 'status' }, SAVED[acct.state] || ''),
      n > 0 && h('p', {}, `${plural(n, 'book')} saved in this browser before you signed in. `, h('button', { className: 'link', onclick: adopt }, 'Add to my account')) || '',
      h('div', { className: 'row start' }, h('button', { className: 'plain', onclick: signOut }, 'Sign out'), h('button', { className: 'link', onclick: () => openSign('change') }, 'Change password'), h('button', { className: 'link', onclick: () => openSign('erase') }, 'Delete account')));
  }
  async function adopt() { const n = await acct.adopt(); drawAcct(); toast(`${plural(n, 'book')} added to your account`); Lib.fillCovers(hunt); }
  async function signOut(e) { e.target.disabled = true; e.target.textContent = 'Signing out'; const left = await acct.signOut(); $('me').close(); if (room.ok) room.go('hall'); toast(left ? 'Signed out. Your last changes will be sent the next time you sign in here.' : 'Signed out'); }
  const SIGN = {
    new: { title: 'Create an account', go: 'Create account', wait: 'Creating your account', pass: 'Password, at least 6 characters', auto: 'new-password' },
    in: { title: 'Sign in', go: 'Sign in', wait: 'Signing in', pass: 'Password', auto: 'current-password' },
    change: { title: 'Change password', go: 'Change password', wait: 'Changing it', pass: 'Current password', auto: 'current-password' },
    erase: { title: 'Delete account', go: 'Delete my account', wait: 'Deleting', pass: 'Password', auto: 'current-password' },
  };
  let how = 'new', signing = false;
  function openSign(m) {
    how = m; const s = SIGN[m], n = store.books.length, out = m === 'new' || m === 'in'; $('aH').textContent = s.title; $('aGo').textContent = s.go; $('aPassL').firstElementChild.textContent = s.pass; $('aPass').autocomplete = s.auto; $('aPass').minLength = m === 'new' ? 6 : 0;
    $('aTabs').hidden = !out; $('aNew').setAttribute('aria-pressed', String(m === 'new')); $('aIn').setAttribute('aria-pressed', String(m === 'in'));
    $('aUserL').hidden = !out; $('aUser').disabled = !out; $('aNextL').hidden = m !== 'change'; $('aNext').required = m === 'change'; $('aSay').textContent = ''; $('aSay').className = '';
    $('aWhy').textContent = m === 'new' ? `${n ? `Your ${plural(n, 'book')} here will be saved to it. ` : ''}Write your password down, because a forgotten one can't be reset.` : m === 'erase' ? 'This deletes your account and its online copy for good. Your books stay in this browser.' : ''; $('aWhy').hidden = !$('aWhy').textContent;
    $('aPass').value = $('aNext').value = ''; if (!$('sign').open) openD('sign'); (out && !$('aUser').value ? $('aUser') : $('aPass')).focus();
  }
  const say = (t, good) => { $('aSay').textContent = t; $('aSay').className = good ? 'good' : 'bad'; };
  $('aNew').onclick = () => openSign('new'); $('aIn').onclick = $('wSign').onclick = () => openSign('in');
  $('aShow').onchange = e => { $('aPass').type = $('aNext').type = e.target.checked ? 'text' : 'password'; };
  $('sign').addEventListener('close', () => { $('aPass').value = $('aNext').value = ''; });
  $('aForm').addEventListener('submit', async e => {
    e.preventDefault(); if (signing) return; signing = true; const m = how, name = $('aUser').value.trim(), pass = $('aPass').value, s = SIGN[m], ctl = [...$('sign').querySelectorAll('.tabs button, #aGo')]; ctl.forEach(b => { b.disabled = true; }); $('aGo').textContent = s.wait; say('');
    try {
      let t;
      if (m === 'new') { const r = await acct.create(name, pass); t = !r.ok ? '' : r.moved ? `Account created. ${plural(r.moved, 'book')} saved to it.` : 'Account created'; }
      else if (m === 'in') { const r = await acct.signIn(name, pass); t = r.ok ? 'Signed in' : ''; }
      else if (m === 'change') { await acct.changePassword(pass, $('aNext').value); t = 'Password changed'; }
      else { await acct.erase(pass); t = 'Account deleted. Your books are still in this browser.'; }
      $('sign').close(); drawMe(); drawAcct(); if (room.ok && (m === 'new' || m === 'in')) room.go('hall');
      const n = m === 'in' ? acct.strays() : 0;
      if (t === '') toast(acct.state === 'blocked' ? SAVED.blocked : "You're signed in, but your library couldn't be reached. It will keep trying."); else if (n) toast(`Signed in. ${plural(n, 'book')} from before ${n === 1 ? "isn't" : "aren't"} in your account.`, 'Add', adopt); else toast(t);
      if (store.books.length) Lib.fillCovers(hunt); hunt();
    } catch (x) { say(x.message); if (!x.code) console.error(x); }
    signing = false; ctl.forEach(b => { b.disabled = false; }); $('aGo').textContent = SIGN[how].go;
  });
  acct.onChange(() => { drawMe(); drawAcct(); });
  acct.onEnd(() => { toast('Your sign-in ran out. Sign in again to open your library.', 'Sign in', () => openSign('in')); });

  $('mSky').value = 'clock'; try { const v = localStorage.getItem('castle-sky'); if (v) { Lib.outside.mode = v; $('mSky').value = v; } } catch (e) { /* private window */ }
  $('mSky').onchange = e => { store.set('sky', e.target.value); Lib.outside.mode = e.target.value; Lib.outside.apply(); if (room.ok) signs(room.shelf()); try { localStorage.setItem('castle-sky', e.target.value); } catch (x) { /* private window */ } };

  /* ---------- version ---------- */
  const V = Lib.VERSION; let state = { key: 'checking' };
  const newer = (a, b) => { const A = String(a).split('.').map(Number), B = String(b).split('.').map(Number); for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return Math.sign(d); } return 0; };
  const STATE = {
    checking: ['Checking GitHub', 'Looking at the version on GitHub.'],
    current: ['Up to date', 'This is the newest version on GitHub.'],
    outdated: ['Outdated', 'GitHub has a newer version than this copy.'],
    unreleased: ['Unreleased', "This copy has changes that aren't on GitHub yet. Upload the files to release them."],
    offline: ["Can't check", "GitHub didn't answer, so this copy can't be compared right now."],
  };
  function drawVersion() {
    const [short, long] = STATE[state.key], b = $('ver'); b.dataset.s = state.key; b.querySelector('small').textContent = `v${V.number}`; b.lastElementChild.textContent = `Version ${V.number}, ${short === "Can't check" ? 'not checked' : short.toLowerCase()}`; b.setAttribute('aria-label', `Version ${V.number}, ${short}. Open version details`);
    $('vState').dataset.s = state.key; $('vState').replaceChildren(h('b', {}, short), h('span', {}, state.why || long));
    const when = d => (d ? new Date(d).toLocaleString([], { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
    const rows = [['This copy', `${V.number}, made ${new Date(V.date + 'T12:00').toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}`], ['On GitHub', state.there ? state.there : state.key === 'checking' ? 'Checking' : state.key === 'offline' ? 'Unknown' : 'An older version with no number'], state.pushed && ['Last upload', when(state.pushed)], state.changed?.length && ['Different files', state.changed.join(', ')]].filter(Boolean);
    $('vRows').replaceChildren(...rows.map(([a, c]) => h('div', {}, h('dt', {}, a), h('dd', {}, c)))); $('vNotes').replaceChildren(...(state.key === 'outdated' && state.notes?.length ? state.notes : V.notes).map(t => h('li', {}, t))); $('vNotesH').textContent = state.key === 'outdated' && state.notes?.length ? `New in ${state.there}` : `New in ${V.number}`; $('vGo').hidden = state.key !== 'outdated';
  }
  const ask = async (url, how, ms = 8000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error(url), { status: r.status }); return await r[how](); } finally { clearTimeout(t); } };
  // GitHub names each file by a fingerprint of its contents, so two copies can be compared without downloading everything
  async function print(buf) { const head = new TextEncoder().encode(`blob ${buf.byteLength}\0`), all = new Uint8Array(head.length + buf.byteLength); all.set(head); all.set(new Uint8Array(buf), head.length); return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function checkVersion() {
    state = { key: 'checking' }; drawVersion(); const raw = `https://raw.githubusercontent.com/${V.repo}/${V.branch}/`, api = `https://api.github.com/repos/${V.repo}/`, next = {};
    // 1. The number. A missing version file means GitHub still has a version from before numbers.
    let text = null, missing = false; for (const u of [raw + 'js/version.js?t=' + Date.now(), `https://cdn.jsdelivr.net/gh/${V.repo}@${V.branch}/js/version.js`]) { try { text = await ask(u, 'text'); break; } catch (e) { if (e.status === 404) { missing = true; break; } } }
    if (text) { next.there = /number:\s*'([\d.]+)'/.exec(text)?.[1]; const n = /notes:\s*\[([\s\S]*?)\]/.exec(text)?.[1]; next.notes = n ? [...n.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'")) : []; }
    // 2. When it was last uploaded. Skipped quietly if GitHub's hourly limit is used up.
    let tree = null; try { const c = await ask(api + 'commits/' + V.branch, 'json'); next.pushed = c.commit?.committer?.date; tree = (await ask(api + `git/trees/${c.sha}?recursive=1`, 'json')).tree; } catch (e) { /* the number is enough */ }
    if (!next.there && !missing) { state = { ...next, key: 'offline' }; return drawVersion(); }
    const cmp = missing ? 1 : newer(V.number, next.there); next.key = cmp > 0 ? 'unreleased' : cmp < 0 ? 'outdated' : 'current';
    // 3. Same number? Compare the files themselves, to catch edits made without changing the number.
    if (!cmp && tree && location.protocol.startsWith('http') && window.crypto?.subtle && !window.castleVersion) {
      try { const mine = ['index.html', ...[...document.querySelectorAll('link[rel=stylesheet],script[src]')].map(e => e.getAttribute('href') || e.getAttribute('src'))].filter(p => !/^[a-z]+:/i.test(p)), diff = [];
        await Promise.all(mine.map(async p => { const t = tree.find(x => x.path === p), f = await fetch(p, { cache: 'no-cache' }); if (f.ok && t?.sha !== await print(await f.arrayBuffer())) diff.push(p); }));
        if (diff.length) { next.changed = diff.sort(); if (/\.github\.io$/.test(location.hostname)) { next.key = 'outdated'; next.why = 'New files were just uploaded and the website is still catching up. Try again in a minute or two.'; } else { next.key = 'unreleased'; next.why = "This copy has the same number as GitHub, but some files are different. Raise the number in js/version.js, then upload."; } }
      } catch (e) { /* the number is enough */ }
    }
    state = next; drawVersion();
  }
  $('ver').onclick = $('mVer').onclick = () => { drawVersion(); openD('about'); }; $('vCheck').onclick = checkVersion;
  $('vGo').onclick = async () => { $('vGo').textContent = 'Updating'; if (!window.castleVersion && location.protocol.startsWith('http')) await Promise.all([location.href.split('#')[0], ...[...document.querySelectorAll('link[rel=stylesheet],script[src]')].map(e => e.href || e.src)].map(u => fetch(u, { cache: 'reload' }).catch(() => {}))); location.reload(); };

  const flip = (id, v) => { $(id).setAttribute('aria-pressed', String(v)); $(id).querySelector('em').textContent = v ? 'On' : 'Off'; };
  try { if (localStorage.getItem('castle-fast')) { room.fast = true; flip('mFast', true); } } catch (e) { /* private window */ }
  try { if (localStorage.getItem('castle-covers')) { room.spines = false; flip('mCovers', true); } } catch (e) { /* private window */ }
  $('mCovers').onclick = () => { const v = room.spines; if (room.ok) room.setSpines(!v); else room.spines = !v; flip('mCovers', v); store.set('covers', v ? 'on' : 'off'); try { v ? localStorage.setItem('castle-covers', '1') : localStorage.removeItem('castle-covers'); } catch (e) { /* private window */ } };
  $('mFast').onclick = () => { const v = $('mFast').getAttribute('aria-pressed') !== 'true'; if (room.ok) room.setFast(v); flip('mFast', v); try { v ? localStorage.setItem('castle-fast', '1') : localStorage.removeItem('castle-fast'); } catch (e) { /* private window */ } };
  // Settings that follow her account. Fire sound and the simpler picture stay with each device.
  function useSettings() {
    const { sky, covers } = store.settings;
    if (sky && sky !== $('mSky').value) { $('mSky').value = sky; $('mSky').onchange({ target: { value: sky } }); }
    if (covers && covers !== ($('mCovers').getAttribute('aria-pressed') === 'true' ? 'on' : 'off')) $('mCovers').onclick();
  }
  // A crackling fire, made from noise
  let audio = null;
  $('mSound').onclick = () => {
    if (audio) { audio.close(); audio = null; } else {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; audio = new C(); const n = audio.sampleRate * 8, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0); let low = 0;
      for (let i = 0; i < n; i++) { low = low * .985 + (Math.random() * 2 - 1) * .015; d[i] = low * 1.6; }
      for (let k = 0; k < 90; k++) { const at = Math.random() * (n - 3000) | 0, len = 60 + Math.random() * 900, v = Math.random() ** 3 * .5; for (let i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * v * Math.exp(-i / len * 6); }
      const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = buf; s.loop = true; g.gain.value = .5; s.connect(g).connect(audio.destination); s.start();
    }
    flip('mSound', !!audio);
  };

  $('openSearch').onclick = () => openSearch('', room.ok ? room.where() : ''); $('wFind').onclick = () => openSearch();
  $('openList').onclick = () => openList();
  $('wGood').onclick = $('openImport').onclick = () => openImport(false); $('wPaste').onclick = () => openImport(true);
  addEventListener('keydown', e => { if (e.key === '/' && !anyOpen()) { e.preventDefault(); openSearch(); } if (e.key === 'Escape' && !anyOpen() && room.ok) room.go('hall'); });

  /* ---------- begin ---------- */
  acct.begin(); drawAcct();
  if (!acct.user) { if (!store.settings.sky && $('mSky').value !== 'clock') store.set('sky', $('mSky').value); if (!store.settings.covers && $('mCovers').getAttribute('aria-pressed') === 'true') store.set('covers', 'on'); } let sign = store.name; const resign = () => { if (store.name !== sign) { sign = store.name; room.rename(); } }; acct.onChange(resign);
  store.onChange(ok => { room.layout(store.books); drawMe(); resign(); useSettings(); drawPlaces(); remind(); welcome(); if (!ok) toast("This browser isn't saving. Turn off private browsing, or save a backup."); });
  const spines = [['#7d1f2b', 92], ['#1f4a5c', 104], ['#b98a2e', 84], ['#2f5a3a', 98], ['#4b2a5e', 106], ['#a8492a', 88], ['#22335f', 100], ['#8c3b46', 82], ['#176661', 95], ['#6d2a4f', 103]].map(([c, t]) => { const u = document.createElement('u'); u.style.cssText = `background-color:${c};height:${t}px`; return u; });
  document.querySelector('.stack').append(...spines);
  let shelved = 0, due = 0; const drip = setInterval(() => { if (shelved < due) spines[shelved++].classList.add('in'); }, 70);
  const step = (f, text) => { due = Math.round(f * spines.length); $('loadText').textContent = text; };
  const pause = ms => new Promise(r => setTimeout(r, ms)), t0 = performance.now();
  (async () => {
    drawMe(); step(.1, 'Finding the keys');
    try { await Promise.all(['600 40px "Grenze Gotisch"', '700 40px Alegreya', '500 40px "Alegreya Sans"', '700 40px "Alegreya Sans"'].map(f => document.fonts.load(f))); } catch (e) { /* falls back to Georgia */ }
    let ok = false; try { ok = await room.start($('room'), step); } catch (e) { console.error(e); } if (!ok) room.ok = false;
    step(1, 'Come in'); await pause(Math.max(500, 1500 - (performance.now() - t0))); while (shelved < spines.length) await pause(60); await pause(350); clearInterval(drip);
    drawPlaces(); welcome(); remind(); $('stepOut').hidden = !room.ok; if (room.ok) room.run(); useSettings();
    $('loader').classList.add('open'); await pause(matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 1050); $('loader').classList.add('gone'); setTimeout(() => { $('loader').hidden = true; }, 500);
    if (!room.ok) { $('room').hidden = true; if (store.books.length) openList(); toast("This device can't draw the 3D room, so your books are shown as a list."); }
    navigator.storage?.persist?.().catch(() => {});
    if (store.books.length) Lib.fillCovers(hunt); hunt(); checkVersion(); if (acct.user) acct.sync(true);
  })();
})();
