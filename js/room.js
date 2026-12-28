/* The castle hall in 3D: walls, fire, shelves, and every book standing on them. */
(() => {
  const T = Lib.tex, H = Lib.hall, R = Lib.room = { ok: false, paused: false, fast: false, spines: true };
  const { PITCH, BAYW, ROWS, FACE, rowY, mats, HALF } = H, OWN = 5, USABLE = 2.42;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let THREE, renderer, scene, cam, el, built, booksGroup, nb = 0, glow = null;
  let lights = {}, lantern, dust, clock = 0;
  let bays = [], stations = {}, items = [], itemById = new Map(), bookMeshes = [], hitPlanes = [], blankMesh, ranges = {};
  let held = null, hover = null;
  const cb = { pick() {}, blank() {}, add() {}, move() {}, hover() {}, pan() {}, rename() {} };
  R.on = (k, f) => { cb[k] = f; };
  const tex = (...a) => H.tex(...a), at = (...a) => H.at(...a), dispose = o => H.dispose(o);
  function buildHall(n) {
    if (built) { scene.remove(built.group); dispose(built.group); }
    nb = n; built = H.build(n); scene.add(built.group); bays = built.bays; stations = built.stations; hitPlanes = built.hits; R.depth = built.depth; R.cat = built.cat; if (Lib.outside.light) Lib.outside.onlight(Lib.outside.light); freshShadows();
  }
  const freshShadows = () => { for (const l of [lights.fire, lights.top]) if (l) l.shadow.needsUpdate = true; };

  /* ---------- books ---------- */
  const dims = b => { const h = T.hash(b.title + b.author), p = b.pages || 320; return { t: .064 + Math.min(p, 1100) / 1100 * .085, h: .47 + (h % 97) / 97 * .11, d: .33 + (h >> 8) % 50 / 50 * .06 }; };
  // Rounded spine, two boards, and a page block set in from the edges. Unit size, stretched per book.
  function bookGeo() {
    const p = [], n = [], u = [], ix = [], quad = (P, N, U) => { const k = p.length / 3; P.forEach(v => p.push(...v)); N.forEach(v => n.push(...v)); U.forEach(v => u.push(...v)); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const S = 8, curve = i => { const x = -.5 + i / S, t = x * 2; return { x, z: .5 - .1 * t * t, nx: t * .9, nz: 1 - Math.abs(t) * .35 }; };
    for (let i = 0; i < S; i++) { const a = curve(i), b = curve(i + 1), na = [a.nx, 0, a.nz], nb = [b.nx, 0, b.nz], ua = i / S, ub = (i + 1) / S; quad([[a.x, -.5, a.z], [b.x, -.5, b.z], [b.x, .5, b.z], [a.x, .5, a.z]], [na, nb, nb, na], [[ua, 0], [ub, 0], [ub, .975], [ua, .975]]); const y = [0, 1, 0]; quad([[a.x, .5, a.z], [b.x, .5, b.z], [b.x, .5, .37], [a.x, .5, .37]], [y, y, y, y], [[ua, .3], [ub, .3], [ub, .31], [ua, .31]]); }
    const c = [.3, .45], C = [c, c, c, c], g = [.5, .992], G = [g, g, g, g], X = s => [[s, 0, 0], [s, 0, 0], [s, 0, 0], [s, 0, 0]], Y = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];
    quad([[.5, -.5, .4], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .4]], X(1), C); quad([[-.5, -.5, -.5], [-.5, -.5, .4], [-.5, .5, .4], [-.5, .5, -.5]], X(-1), C);
    [[-.5, -.42], [.42, .5]].forEach(([l, r]) => quad([[l, .5, .4], [r, .5, .4], [r, .5, -.5], [l, .5, -.5]], Y, C)); quad([[.42, .5, -.5], [.42, .5, .4], [.42, .47, .4], [.42, .47, -.5]].reverse(), X(-1), C); quad([[-.42, .5, -.5], [-.42, .5, .4], [-.42, .47, .4], [-.42, .47, -.5]], X(1), C);
    quad([[-.42, .475, .4], [.42, .475, .4], [.42, .475, -.47], [-.42, .475, -.47]], Y, G);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); return q;
  }
  function bookMat(map) {
    const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .8, roughness: .52, envMapIntensity: .7 });
    m.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 cell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vMapUv * cell.zw + cell.xy;\n vBumpMapUv = vBumpMapUv * cell.zw + cell.xy;'); };
    return m;
  }
  /* Books are painted into a few big sheets. Only books standing in the room right now have a place on one. */
  const GOLD = 16;
  function sheet(cw, ch, rows, mat, paint, sigOf) {
    const cols = Math.floor(4096 / cw), cap = cols * rows, A = { pages: [], cells: new Map(), free: [], next: 0 };
    A.ensure = list => {
      const live = new Set(list.map(b => b.id)), dirty = new Set();
      for (const [id, c] of A.cells) if (!live.has(id)) { A.free.push(c.n); A.cells.delete(id); }
      for (const b of list) {
        const sig = sigOf(b); let c = A.cells.get(b.id);
        if (!c) { c = { n: A.free.length ? A.free.pop() : A.next++, sig: '' }; A.cells.set(b.id, c); }
        if (c.sig === sig) continue; c.sig = sig; c.shown = '';
        const pg = Math.floor(c.n / cap), k = c.n % cap; c.page = pg; c.x = (k % cols) * cw; c.y = Math.floor(k / cols) * ch;
        if (!A.pages[pg]) { const cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = rows * ch; const t = tex(cv); A.pages[pg] = { cv, g: cv.getContext('2d'), tex: t, mat: mat(t) }; }
        const P = A.pages[pg]; paint(P.g, c.x, c.y, cw, ch, b); dirty.add(P); c.uv = [c.x / P.cv.width, 1 - (c.y + ch) / P.cv.height, cw / P.cv.width, ch / P.cv.height];
      }
      dirty.forEach(p => { p.tex.needsUpdate = true; });
    };
    // Repaint one book and send only that patch to the graphics card
    A.redo = (b, img) => { const c = A.cells.get(b.id); if (!c) return null; const P = A.pages[c.page]; paint(P.g, c.x, c.y, cw, ch, b, img); c.sig = sigOf(b); return { P, x: c.x, y: P.cv.height - c.y - ch, sx: c.x, sy: c.y, cw, ch }; };
    A.drop = () => A.pages.forEach(p => { p.tex.dispose(); p.mat.dispose(); });
    return A;
  }
  const tagSig = b => { const d = Lib.dueIn(b); return d ? b.due + d.level : ''; }, spineSig = b => [b.title, b.author, b.rating, b.pages, b.tint, tagSig(b)].join('|'), paintSpine = (g, x, y, w, h, b) => { const d = dims(b); T.spine(g, x, y, w, h, b, d.t / d.h); };
  let fronts = null, spines = null, spineBig = true;
  const frontMat = map => { const m = bookMat(map); m.bumpMap = null; m.roughness = .5; m.color.set('#d6d2cc'); m.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 cell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vMapUv * cell.zw + cell.xy;'); }; m.customProgramCacheKey = () => 'front'; return m; };
  // Face-out book: front board, back board, pages between
  function frontGeo() {
    const G = [], cream = [.5, .992], edge = [.012, .5], box = (x0, x1, y0, y1, z0, z1, uvOf) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const u = g.attributes.uv; for (let k = 0; k < 24; k++) { const v = uvOf(k >> 2, u.getX(k), u.getY(k)); u.setXY(k, v[0], v[1]); } G.push(g); };
    box(-.5, .5, -.5, .5, .4, .5, (f, a, b) => (f === 4 ? [a, b * .974] : edge)); box(-.5, .5, -.5, .5, -.5, -.4, () => edge); box(-.5, -.47, -.5, .5, -.4, .4, () => edge); box(-.47, .47, -.49, .485, -.4, .4, () => cream);
    const B = new H.Batch(); G.forEach(g => B.add(g)); const m = B.mesh(null); return m.geometry;
  }

  /* Real covers arrive a few at a time and replace the cloth ones */
  let wanted = new Map(), loading = 0, patches = [], patchAt = 0, tintT = 0; const failed = new Set();
  function wantCovers() {
    wanted = new Map();
    for (const it of items) { const b = it.b; if (!b.cover || failed.has(b.id + b.cover)) continue; const c = it.face && fronts.cells.get(b.id); if (c ? c.shown !== b.cover : !b.tint) wanted.set(b.id, b); }
    while (loading < 6 && pump());
  }
  function pump() {
    let b = null; for (const x of wanted.values()) { if (focus && Lib.placeOf(x) === focus.place) { b = x; break; } b = b || x; } if (!b) return false;
    wanted.delete(b.id); loading++; const id = b.cover;
    Lib.loadCover(b, itemById.get(b.id)?.face ? 'M' : 'S').then(img => {
      if (b.cover !== id) return; const t = T.tint(img); if (t !== b.tint) { b.tint = t; clearTimeout(tintT); tintT = setTimeout(() => Lib.store.save(true), 1500); }
      const c = itemById.get(b.id)?.face && fronts.cells.get(b.id); if (c) { patches.push(fronts.redo(b, img)); c.shown = id; } if (spines.cells.has(b.id)) patches.push(spines.redo(b));
    }).catch(() => failed.add(b.id + id)).finally(() => { loading--; pump(); });
    return true;
  }
  function sendPatches() {
    if (!patches.length || clock - patchAt < .22) return; patchAt = clock; const by = new Map(); patches.splice(0, 24).filter(Boolean).forEach(p => by.set(p.P, [...(by.get(p.P) || []), p]));
    for (const [P, list] of by) list.forEach((p, i) => {
      const c = document.createElement('canvas'); c.width = p.cw; c.height = p.ch; c.getContext('2d').drawImage(P.cv, p.sx, p.sy, p.cw, p.ch, 0, 0, p.cw, p.ch); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      P.tex.generateMipmaps = i === list.length - 1; renderer.copyTextureToTexture(new THREE.Vector2(p.x, p.y), t, P.tex); P.tex.generateMipmaps = true; t.dispose();
    });
  }

  let blankMat, blankN, geoB, geoF, signs3d = [];
  const COVER = { w: .305, h: .457, slot: .345 };
  let pages = {}, win = { read: 0, want: 0, fav: 0, next: 0, arc: 0 }, shelved = [];
  const COUNT = { read: 4, want: 3, fav: 1, next: 1, arc: 1 };
  R.layout = books => {
    if (!R.ok) return; shelved = books;
    const by = { fav: [], next: [], read: [], want: [], reading: [], stack: [], arc: [] }, face = !R.spines;
    [...books].sort(Lib.byAuthor).forEach(b => by[Lib.placeOf(b)].push(b));
    by.arc.sort(Lib.byDue);
    const wide = b => (face ? COVER.slot : dims(b).t + .004);
    for (const p of ['read', 'want', 'fav', 'next', 'arc']) { // a page is what fits in one bookcase
      const rows = [[]]; let x = 0; for (const b of by[p]) { const w = wide(b); if (x + w > USABLE) { rows.push([]); x = 0; } rows[rows.length - 1].push([b, x + w / 2]); x += w; }
      const L = pages[p] = []; if (by[p].length) for (let i = 0; i < rows.length; i += OWN) L.push(rows.slice(i, i + OWN)); if (rows.length % OWN === 0 && x + .17 > USABLE) L.push([]); // room for the gold book
    }
    if (booksGroup) { scene.remove(booksGroup); dispose(booksGroup); }
    booksGroup = new THREE.Group(); scene.add(booksGroup);
    items = []; itemById = new Map(); hover = null; R.live = []; R.prev = null; signs3d = [];
    for (const p in COUNT) { stations[p].bays = Math.min(COUNT[p], Math.max(1, pages[p].length)); win[p] = Math.max(0, Math.min(pages[p].length - stations[p].bays, win[p])); }
    const blanks = [], P = H.propBatches(); ranges = {};
    const ADD = .15, addBook = (place, M, x, y, z = FACE - .19) => blanks.push({ M, x: x + ADD / 2, y: y + .28, z, w: ADD, h: .56, d: .34, c: GOLD, add: place });

    const fillBay = (bay, rows, isLast) => {
      const r = T.rng(T.hash(bay.kind + bay.i)), start = Math.floor((OWN - Math.max(1, rows.length)) / 2), mineAt = row => (row < OWN && rows[OWN - 1 - row - start]) || null;
      let addRow = -1;
      if (isLast) { const last = rows[rows.length - 1], tail = last && last[last.length - 1]; addRow = OWN - 1 - start - Math.max(0, rows.length - 1); if (tail && tail[1] + wide(tail[0]) / 2 + ADD + .02 > USABLE) addRow--; }
      for (let row = 0; row < ROWS; row++) {
        const mine = mineAt(row), y = rowY(row); let x = -USABLE / 2;
        if (mine) {
          mine.forEach(([b, cx]) => { const d = dims(b); if (face) return items.push({ b, M: bay.M, x: -USABLE / 2 + cx, y: y + COVER.h / 2 + .004, z: FACE - .085, w: COVER.w, h: COVER.h, d: d.t * .8, n: bay.n, s: 0, face: 1, tilt: -.13 }); items.push({ b, M: bay.M, x: -USABLE / 2 + cx, y: y + d.h / 2, z: FACE - d.d / 2 - (T.hash(b.id) % 9) * .003, w: d.t, h: d.h, d: d.d, n: bay.n, s: 0 }); });
          const last = mine[mine.length - 1]; x += last[1] + wide(last[0]) / 2 + .012;
        }
        if (row === addRow) { addBook(bay.place, bay.M, x, y); x += ADD; }
        if (mine || row === addRow) { // her rows stay clear of filler, so every book there is hers
          let k = r() * 4 | 0; x += .28; while (x < USABLE / 2 - .16) { H.prop(P, k++ % 4, bay.M, x, y); x += .5 + r() * .55; } continue;
        }
        while (x < USABLE / 2 - .1) {
          const q = r();
          if (q < .035 && x < USABLE / 2 - .5) { let yy = y; const n = 2 + (r() * 3 | 0), len = .42; for (let i = 0; i < n; i++) { const t = .06 + r() * .05; blanks.push({ M: bay.M, x: x + len / 2, y: yy + t / 2, z: FACE - .22, w: t, h: len - r() * .05, d: .32, flat: 1, c: r() * 16 | 0 }); yy += t; } x += len + .03; continue; }
          if (q < .06) { x += .05 + r() * .09; continue; }
          const t = .05 + r() * .055, h = .4 + r() * .15; if (x + t > USABLE / 2) break;
          blanks.push({ M: bay.M, x: x + t / 2, y: y + h / 2, z: FACE - .22 - r() * .03, w: t, h, d: .33, c: r() * 16 | 0 }); x += t + .003;
        }
      }
    };
    const L = b => { const s = Lib.surname(b.author).slice(0, 3); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : '?'; };
    for (const p in COUNT) ranges[p] = pages[p].map(rows => { if (!rows.length) return 'Add more'; const a = L(rows[0][0][0]), lr = rows[rows.length - 1], z = L(lr[lr.length - 1][0]); return a === z ? a : `${a} to ${z}`; });
    for (const bay of bays) {
      const p = bay.place, n = stations[p].bays, used = bay.i < n, j = win[p] + (bay.kind === 'L' ? n - 1 - bay.i : bay.i), rows = (used && pages[p][j]) || [];
      fillBay(bay, rows, used && j >= pages[p].length - 1);
      if (used) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .32), new THREE.MeshStandardMaterial({ map: tex(T.sign(Lib.placeName(p), pages[p].length > 1 ? ranges[p][j] : '')), transparent: true, emissive: '#5a3310', emissiveIntensity: .7, roughness: .5 })); m.userData.own = true; m.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 4.02, .57).premultiply(bay.M)); booksGroup.add(m); }
    }
    { // the table
      if (by.reading.length && by.reading.length < 6) { // propped up, showing their covers
        const s = stations.reading, n = by.reading.length, step = .38, M = at(s.table.x, 0, s.table.z), x0 = -(n * step + ADD) / 2;
        by.reading.forEach((b, i) => { items.push({ b, M, x: x0 + step * (i + .5), y: s.table.y + COVER.h / 2, z: .1, w: COVER.w, h: COVER.h, d: dims(b).t * .8, n: s.n, s: 0, face: 1, tilt: -.2 }); const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .2), mats.woodDark); m.position.set(s.table.x + x0 + step * (i + .5), s.table.y + .13, s.table.z - .06); m.rotation.x = -.2; m.castShadow = true; booksGroup.add(m); });
        addBook('reading', M, x0 + n * step + .02, s.table.y, .1);
      } else {
      const s = stations.reading, tot = by.reading.reduce((a, b) => a + dims(b).t + .004, 0), k = Math.min(1, 1.6 / (tot || 1)), full = tot * k + ADD; let x = -full / 2; const M = at(s.table.x, 0, s.table.z);
      by.reading.forEach(b => { const d = dims(b), w = d.t * k; items.push({ b, M, x: x + w / 2, y: s.table.y + d.h / 2, z: .28 - d.d / 2, w, h: d.h, d: d.d, n: s.n, s: 0 }); x += w + .004; });
      addBook('reading', M, x + .004, s.table.y, .1);
      [-1, 1].forEach(q => { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .28), mats.trim), o = new THREE.Mesh(new THREE.SphereGeometry(.055, 16, 12), mats.brass); m.position.set(s.table.x + q * (full / 2 + .045), s.table.y + .15, s.table.z + .09); o.position.copy(m.position); o.position.y += .2; m.castShadow = o.castShadow = true; booksGroup.add(m, o); });
    } }
    { // the Read soon stack: one pile, then a second and third as it grows
      const s = stations.stack, M = at(s.table.x, 0, s.table.z), list = books.filter(b => b.stack), piles = Math.max(1, Math.min(3, Math.ceil((list.length + 1) / 8))), each = Math.max(8, Math.ceil((list.length + 1) / 3)), spots = [[0], [-.34, .34], [-.61, 0, .61]][piles - 1];
      for (let i = 0; i < piles; i++) {
        const mine = list.slice(i * each, (i + 1) * each), tall = mine.reduce((a, b) => a + dims(b).t, 0), k = Math.min(1, 1.1 / (tall || 1)); let y = s.table.y;
        mine.forEach(b => { const d = dims(b), w = d.t * k; items.push({ b, M, x: spots[i] + (T.hash(b.id) % 11 - 5) * .004, y: y + w / 2, z: .27 - d.d / 2 - (T.hash(b.id) % 7) * .004, w: w - .002, h: d.h, d: d.d, n: s.n, s: 0, flat: 1 }); y += w; });
        if (i === piles - 1) blanks.push({ M, x: spots[i], y: y + .06, z: .1, w: .12, h: .53, d: .34, c: GOLD, add: 'stack', flat: 1 });
      }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.86, .161), new THREE.MeshStandardMaterial({ map: tex(T.sign(Lib.store.stackName)), transparent: true, emissive: '#5a3310', emissiveIntensity: .7, roughness: .5 })); m.userData.own = true; m.position.set(s.table.x, .29, s.table.z + .335); booksGroup.add(m); m.updateMatrixWorld(); signs3d.push(m);
    }
    for (const [k, b] of Object.entries(P)) if (b.p.length) booksGroup.add(b.mesh(mats[k]));

    const mk = (geo, mat, list, cellOf) => {
      const g = geo.clone(), cell = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach((it, i) => { cell.set(cellOf(it), i * 4); it.mesh = m; it.i = i; place(it); }); g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 4)); m.userData.list = list; m.castShadow = m.receiveShadow = true; booksGroup.add(m); m.updateMatrixWorld(); return m;
    };
    const F = items.filter(i => i.face), B = items.filter(i => !i.face), big = B.length <= 200;
    fronts = fronts || sheet(160, 246, 8, frontMat, T.front, b => [b.title, b.author, b.cover ? b.cover.slice(0, 40) + b.cover.length : '', tagSig(b)].join('|'));
    if (!spines || big !== spineBig) { spines?.drop(); spineBig = big; spines = big ? sheet(102, 682, 3, bookMat, paintSpine, spineSig) : sheet(64, 512, 8, bookMat, paintSpine, spineSig); }
    fronts.ensure(F.map(i => i.b)); spines.ensure(B.map(i => i.b)); geoB = geoB || bookGeo(); geoF = geoF || frontGeo(); bookMeshes = [];
    for (const [A, list, geo] of [[fronts, F, geoF], [spines, B, geoB]]) A.pages.forEach((p, n) => { const l = list.filter(it => A.cells.get(it.b.id).page === n); if (l.length) bookMeshes.push(mk(geo, p.mat, l, it => A.cells.get(it.b.id).uv)); });
    blankMesh = blanks.length ? mk(geoB, blankMat, blanks, it => [it.c / blankN, 0, 1 / blankN, 1]) : null;
    items.forEach(it => itemById.set(it.b.id, it));
    if (focus) clampFocus();
    freshShadows(); wantCovers(); cb.pan(R.shelf());
  };
  R.inView = () => items.map(i => i.b.id);
  R.has = id => itemById.has(id);
  // Called when lookups have found new covers
  R.refresh = () => { if (R.ok && fronts) { fronts.ensure(items.filter(i => i.face).map(i => i.b)); wantCovers(); } };
  R.setSpines = v => { R.spines = v; for (const p in win) win[p] = 0; R.layout(shelved); if (focus) R.go(focus.place); };
  const _m = () => new THREE.Matrix4();
  function local(it, out = 0) {
    const m = _m().makeTranslation(it.x, it.y, it.z + out).premultiply(it.M);
    if (it.flat) m.multiply(_m().makeRotationZ(Math.PI / 2)); if (it.tilt) m.multiply(_m().makeRotationX(it.tilt));
    return m;
  }
  function place(it) { const m = local(it, it.s || 0); if (it.gone) m.scale(new THREE.Vector3(0, 0, 0)); else m.scale(new THREE.Vector3(it.w, it.h, it.d)); it.mesh.setMatrixAt(it.i, m); it.mesh.instanceMatrix.needsUpdate = true; R.dirty = true; }

  /* ---------- moving around ---------- */
  let focus = null, out = false, look = { yaw: 0, pitch: 0 };
  const goal = { p: null, q: null, fov: 55 }, SENS = {};
  const aspect = () => el.clientWidth / Math.max(1, el.clientHeight);
  function clampFocus() {
    const S = stations[focus.place], span = (S.bays - 1) * PITCH, e = S.table ? (S.place === 'stack' ? .95 : .7) : BAYW / 2 - .1;
    const lo = S.dir < 0 ? -span - e : -e, hi = S.dir < 0 ? e : span + e;
    const half = Math.min((hi - lo) / 2, focus.w / 2 - .15);
    focus.s = Math.max(lo + half, Math.min(hi - half, focus.s)); focus.y = Math.max(S.y0, Math.min(S.y1, focus.y)); focus.w = Math.max(.7, Math.min(3.6, focus.w));
  }
  function aim() {
    const M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), tall = aspect() < 1;
    if (out) { goal.fov = tall ? 78 : 60; goal.p.set(0, 6.9, -2.1); const y = look.yaw, p = look.pitch + .03; goal.q.setFromRotationMatrix(M.lookAt(goal.p, goal.p.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p))), up)); }
    else if (!focus) {
      goal.fov = tall ? 74 : 56; goal.p.set(0, 2.15, Math.min(R.depth - 1, 12.4));
      const y = look.yaw, p = look.pitch + (tall ? .1 : .09);
      const t = goal.p.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p))); goal.q.setFromRotationMatrix(M.lookAt(goal.p, t, up));
    } else {
      const S = stations[focus.place]; goal.fov = 50;
      const d = Math.min(4.6, focus.w / (2 * Math.tan(25 * Math.PI / 180) * aspect()));
      const c = S.o.clone().addScaledVector(S.r, focus.s).addScaledVector(S.n, S.face); c.y = focus.y;
      goal.p.copy(c).addScaledVector(S.n, d); goal.p.y += S.table ? S.table.lift : .04;
      goal.q.setFromRotationMatrix(M.lookAt(goal.p, c, up));
    }
    R.dirty = true;
  }
  const firstY = place => { const l = items.filter(i => Lib.placeOf(i.b) === place); return l.length ? Math.max(...l.map(i => i.y)) : rowY(2) + .28; };
  R.go = (place, opt = {}) => {
    if (!R.ok) return;
    const was = out; out = place === 'outside'; if (was !== out) look.yaw = look.pitch = 0; else if (out) look.yaw = look.pitch = 0;
    if (out || !place || place === 'hall') { focus = null; look.yaw = look.pitch = 0; }
    else {
      if (pages[place]) { // bring the right bookcases into the room first
        const at = opt.book ? pages[place].findIndex(rows => rows.some(l => l.some(([b]) => b.id === opt.book))) : -1, n = stations[place].bays;
        if (at >= 0 ? at < win[place] || at >= win[place] + n : opt.bay == null && win[place]) { win[place] = Math.max(0, at - (n >> 1)); R.layout(shelved); }
      }
      const S = stations[place], tall = aspect() < 1; let s = 0, y = S.table ? S.table.look : firstY(place) - (tall ? .4 : .17);
      if (opt.bay != null) s = S.dir * Math.min(opt.bay, S.bays - 1) * PITCH; else if (S.dir < 0) s = -(S.bays - 1) * PITCH;
      let w = tall ? 1.35 : Math.min(3.1, 1.75 * aspect()); if (S.table) w = S.table.w[+tall];
      const it = opt.book && itemById.get(opt.book); if (it) { s = it.x + (S.dir * (S.dir ? bayOf(it, S) : 0)); y = it.y; if (S.table) y = S.table.look; else w = Math.min(w, 2.2); }
      else if (tall && !S.table) s -= .6;
      focus = { place, s, y, w }; clampFocus();
    }
    aim(); if (calm) snap(); cb.move(R.where()); cb.pan(R.shelf());
  };
  // Which bookcase she is standing at, counted left to right
  const chunkNow = () => { const S = stations[focus.place]; return Math.max(0, Math.min(S.bays - 1, Math.round(focus.s / PITCH + (S.dir < 0 ? S.bays - 1 : 0)))); };
  R.shelf = () => { if (out) return { place: 'outside', at: 1, of: 1, ranges: [] }; if (!focus) return null; const p = focus.place, L = pages[p] || [], j = chunkNow() + (win[p] || 0); return { place: p, at: j + 1, of: Math.max(1, L.length), ranges: ranges[p] || [] }; };
  // The hall has four bookcases a side. When she walks past the last one, the books slide along so the row never ends.
  function slide(p, to) {
    const S = stations[p], d = to - win[p]; if (!d) return; win[p] = to; R.layout(shelved);
    if (Math.abs(d) < S.bays) { focus.s -= d * PITCH; cam.position.addScaledVector(S.r, -d * PITCH); clampFocus(); }
  }
  function walkOn() { const p = focus.place, L = pages[p]; if (!L) return; const n = stations[p].bays, j = chunkNow(); if (n > 1 && ((j === 0 && win[p] > 0) || (j === n - 1 && win[p] + n < L.length))) { slide(p, Math.max(0, Math.min(L.length - n, win[p] + j - (n >> 1)))); aim(); } }
  R.jump = j => {
    if (!focus || !pages[focus.place]) return; const p = focus.place, S = stations[p], n = S.bays; j = Math.max(0, Math.min(pages[p].length - 1, j));
    if (j < win[p] || j >= win[p] + n || (n > 1 && (j === win[p] || j === win[p] + n - 1))) slide(p, Math.max(0, Math.min(pages[p].length - n, j - (n >> 1))));
    focus.s = (j - win[p] - (S.dir < 0 ? n - 1 : 0)) * PITCH - Math.max(0, BAYW - focus.w) / 2 + .05; const l = items.filter(i => Lib.placeOf(i.b) === p); if (l.length) focus.y = Math.max(...l.map(i => i.y)) - (aspect() < 1 ? .4 : .17); clampFocus(); aim(); cb.pan(R.shelf());
  };
  R.turn = d => { const s = R.shelf(); if (s) R.jump(s.at - 1 + d); };
  const bayOf = (it, S) => { const c = new THREE.Vector3().setFromMatrixPosition(it.M); return Math.abs(c.sub(S.o).dot(S.r)); };
  function snap() { cam.position.copy(goal.p); cam.quaternion.copy(goal.q); cam.fov = goal.fov; cam.updateProjectionMatrix(); }
  R.where = () => (out ? 'outside' : focus ? focus.place : 'hall');

  /* ---------- taking a book down ---------- */
  function heldMesh(it) {
    const sp = document.createElement('canvas'); sp.width = 128; sp.height = 768; T.spine(sp.getContext('2d'), 0, 0, 128, 768, it.b, dims(it.b).t / dims(it.b).h);
    const S = o => new THREE.MeshStandardMaterial({ roughness: .55, envMapIntensity: .6, ...o }), cloth = S({ color: Lib.cloth(it.b)[0] }), page = S({ color: '#e8d9b4' }), sm = S({ map: tex(sp) }), cv = S({ map: tex(T.cover(it.b)), color: '#d0ccc6' });
    const g = new THREE.Group(), part = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); }, h = it.h, w = it.face ? it.d : it.w, d = it.face ? it.w : it.d, e = .006;
    part(e, h, d, w / 2 - e / 2, 0, 0, [cv, cloth, cloth, cloth, cloth, cloth]); part(e, h, d, -w / 2 + e / 2, 0, 0, cloth); part(w - e * 2, h - .02, d - .02, 0, 0, 0, page);
    const sg = new THREE.CylinderGeometry(w / 2, w / 2, h, 16, 1, true, -Math.PI / 2, Math.PI); sg.scale(1, 1, .35); const sq = new THREE.Mesh(sg, sm); sq.position.z = d / 2 - .002; g.add(sq);
    g.userData.ready = !it.b.cover; const ok = () => { g.userData.ready = true; };
    if (it.b.cover) Lib.loadCover(it.b).then(i => { const c = document.createElement('canvas'); c.width = 400; c.height = 600; c.getContext('2d').drawImage(i, 0, 0, 400, 600); cv.map.dispose(); cv.map = tex(c); cv.needsUpdate = true; }).catch(() => {}).finally(ok);
    return g;
  }
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  R.pull = id => new Promise(done => {
    const it = itemById.get(id); if (!R.ok || !it || held) return done(false);
    const m = heldMesh(it), a = local(it); a.decompose(m.position, m.quaternion, m.scale); if (it.face) m.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2));
    scene.add(m); it.gone = true; place(it);
    held = { it, m, p0: m.position.clone(), q0: m.quaternion.clone(), t: calm ? 1 : 0, dir: 1, done };
  });
  R.putBack = () => new Promise(done => {
    if (!held) return done(); const it = itemById.get(held.it.b.id);
    if (it && it.x === held.it.x && it.b.id === held.it.b.id && Lib.placeOf(it.b) === held.place0) { it.gone = true; place(it); held.it = it; held.dir = -1; held.done = done; held.m.visible = true; if (calm) held.t = 0; }
    else { scene.remove(held.m); held = null; done(); }
  });
  function stepHeld(dt) {
    if (!held || !held.dir) return;
    held.place0 = held.place0 || Lib.placeOf(held.it.b);
    held.t = Math.max(0, Math.min(1, held.t + held.dir * dt / .95)); held.wait = (held.wait || 0) + dt;
    if (held.dir > 0 && !held.m.userData.ready && held.wait < 2.2) held.t = Math.min(held.t, .3); // half off the shelf until its real cover is here
    const t = held.t, out = ease(Math.min(1, t / .38)), fly = ease(Math.max(0, (t - .3) / .7)), n = held.it.n;
    const p1 = held.p0.clone().addScaledVector(n, .44 * out);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), p2 = cam.position.clone().addScaledVector(fwd, .95 / Math.min(1, aspect() * 1.25));
    held.m.position.lerpVectors(p1, p2, fly);
    const q2 = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2 + .12)); held.m.quaternion.slerpQuaternions(held.q0, q2, fly);
    R.dirty = true;
    if ((held.dir > 0 && t >= 1) || (held.dir < 0 && t <= 0)) {
      const d = held.done, back = held.dir < 0; held.dir = 0;
      if (back) { scene.remove(held.m); held.it.gone = false; place(held.it); held = null; } d(true);
    }
  }
  R.hideHeld = () => { if (held) held.m.visible = false; };

  /* ---------- pointer ---------- */
  function rayAt(e) {
    const b = el.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(v, cam);
    const shelf = rc.intersectObjects(hitPlanes, false)[0];
    const h = rc.intersectObjects(blankMesh ? [...bookMeshes, blankMesh] : bookMeshes, false)[0];
    const sg = focus?.place === 'stack' && rc.intersectObjects(signs3d, false)[0];
    return { shelf, item: sg ? { rename: 1 } : h && h.object.userData.list[h.instanceId] };
  }
  function setHover(it) {
    if (hover === it) return; if (hover) hover.want = 0; hover = it; if (it) it.want = .07;
    el.style.cursor = it ? 'pointer' : ''; R.dirty = true;
  }
  function bind() {
    const ptr = new Map(); let moved = 0, pinch = 0;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; else { moved = 99; pinch = 0; } });
    el.addEventListener('pointermove', e => {
      if (R.paused || held) return;
      const p = ptr.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') { const r = rayAt(e); setHover(focus && r.item && (r.item.b || r.item.add) ? r.item : null); el.style.cursor = (focus ? r.item && (r.item.b || r.item.add || r.item.rename) : r.shelf && !out) ? 'pointer' : 'grab'; cb.hover(focus ? r.item?.b || (r.item?.rename && { title: Lib.store.stackName, author: 'Click to rename this stack' }) || (r.item?.add && { title: 'Add a book', author: 'Put a new one on this shelf' }) : r.shelf && !out && (r.shelf.object.userData.place === 'outside' ? { title: 'Outside', author: 'Click to step onto the balcony' } : { title: Lib.placeName(r.shelf.object.userData.place), author: 'Click to walk over' }), e.clientX, e.clientY); } return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.hypot(dx, dy);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && focus) { focus.w *= pinch / d; clampFocus(); aim(); } pinch = d; return; }
      if (moved < 7) return; cb.hover(null);
      if (focus) { const k = focus.w / el.clientWidth; focus.s -= dx * k; focus.y += dy * k; clampFocus(); walkOn(); cb.pan(R.shelf()); }
      else { const Y = out ? 1e9 : 1.1; look.yaw = Math.max(-Y, Math.min(Y, look.yaw - dx * .0032)); look.pitch = Math.max(out ? -.8 : -.35, Math.min(out ? 1.1 : .65, look.pitch + dy * .0028)); }
      aim();
    });
    const up = e => {
      const had = ptr.delete(e.pointerId); if (e.type !== 'pointerup' || !had || moved >= 7 || R.paused || held || ptr.size) return;
      const r = rayAt(e); cb.hover(null);
      if (focus && r.item && (!r.shelf || r.shelf.object.userData.place === focus.place)) { if (r.item.b) cb.pick(r.item.b); else if (r.item.add) cb.add(r.item.add); else if (r.item.rename) cb.rename(); else cb.blank(focus.place); }
      else if (r.shelf && !out) R.go(r.shelf.object.userData.place, { bay: r.shelf.object.userData.bay });
      if (e.pointerType !== 'mouse') setHover(null);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { setHover(null); cb.hover(null); });
    el.addEventListener('wheel', e => { e.preventDefault(); if (R.paused) return; if (!focus) { return; } if (e.ctrlKey) focus.w *= Math.exp(e.deltaY * .008); else { const k = focus.w / el.clientWidth * .8; if (e.shiftKey) focus.s += (e.deltaY || e.deltaX) * k; else { focus.s += e.deltaX * k; focus.y -= e.deltaY * k; } } clampFocus(); walkOn(); aim(); cb.pan(R.shelf()); }, { passive: false });
    el.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (d) { e.preventDefault(); if (focus) { focus.s += d[0] * .5; focus.y += d[1] * .5; clampFocus(); walkOn(); cb.pan(R.shelf()); } else { { const Y = out ? 1e9 : 1.1; look.yaw = Math.max(-Y, Math.min(Y, look.yaw + d[0] * .15)); } look.pitch = Math.max(-.35, Math.min(.65, look.pitch + d[1] * .1)); } aim(); }
      if ((e.key === '+' || e.key === '=' || e.key === '-') && focus) { focus.w *= e.key === '-' ? 1.2 : .83; clampFocus(); aim(); }
    });
  }
  R.zoom = k => { if (focus) { focus.w *= k; clampFocus(); aim(); } };

  /* ---------- running ---------- */
  let last = 0, slow = 0, ratio = 1;
  function resize() { if (!el.clientWidth) return; renderer.setPixelRatio(ratio); renderer.setSize(el.clientWidth, el.clientHeight, false); glow?.size(el.clientWidth * ratio | 0, el.clientHeight * ratio | 0); cam.aspect = aspect(); cam.updateProjectionMatrix(); if (focus) clampFocus(); aim(); }
  R.step = dt => { // one frame
    clock += dt; stepHeld(dt); sendPatches(); if (lightened !== R.fast) lighten();
    const k = 1 - Math.exp(-dt * 4.2);
    cam.position.lerp(goal.p, k); cam.quaternion.slerp(goal.q, k); if (Math.abs(cam.fov - goal.fov) > .01) { cam.fov += (goal.fov - cam.fov) * k; cam.updateProjectionMatrix(); }
    for (const it of R.live || []) { it.s += (it.want - it.s) * Math.min(1, dt * 14); place(it); }
    R.live = (R.live || []).filter(it => Math.abs(it.s - it.want) > .001); if (hover && !R.live.includes(hover) && Math.abs(hover.s - hover.want) > .001) R.live.push(hover);
    if (R.prev && R.prev !== hover && Math.abs((R.prev.s || 0)) > .001 && !R.live.includes(R.prev) && R.prev.mesh?.parent) { R.prev.want = 0; R.live.push(R.prev); } R.prev = hover || R.prev;
    if (!calm) {
      mats.fire.uniforms.t.value = clock; if (built.embers) built.embers.material.uniforms.t.value = clock;
      const f = .86 + .09 * Math.sin(clock * 9.1) + .06 * Math.sin(clock * 14.7 + 1) + .05 * Math.sin(clock * 23.3); lights.fire.intensity = FIRE * f; lights.hearth.intensity = 9 * f; mats.flame.size = .2 + .012 * Math.sin(clock * 11); mats.halo.opacity = .75 + .1 * Math.sin(clock * 5.3);
      dust.rotation.y = clock * .012; dust.position.y = Math.sin(clock * .2) * .15; if (R.cat) R.cat.scale.y = 1.3 * (1 + .018 * Math.sin(clock * 1.7));
    }
    Lib.outside.tick(clock); if (Lib.outside.group) { const side = focus && (focus.place === 'read' || focus.place === 'want'); Lib.outside.group.visible = !side || cam.position.z < 0; Lib.outside.near(out || cam.position.z < 2); built.glass.opacity += ((Math.abs(cam.position.z) < 1.3 ? 0 : 1) - built.glass.opacity) * k; }
    lantern.position.copy(cam.position).add(new THREE.Vector3(0, .5, 0)); lantern.intensity += ((focus ? 4.2 : out ? 2.6 : 0) - lantern.intensity) * k;
    if (glow && !R.fast) glow.render(scene, cam, EXPO); else { renderer.setRenderTarget(null); renderer.render(scene, cam); }
  };
  const EXPO = 1.15, FIRE = 44;
  // Simpler picture: no glow, fewer lights, no moving shadows of the fire, and the view outside only when standing in it
  function lighten() { const f = R.fast; lights.fire.castShadow = !f; lights.sky.visible = lights.far.visible = lights.hearth.visible = !f; if (dust) dust.visible = !f; lightened = f; freshShadows(); }
  let lightened = false;
  R.setFast = v => { R.fast = v; ratio = Math.min(devicePixelRatio || 1, v ? 1 : 2); slow = 0; resize(); };
  function loop(now) {
    if (!R.manual) requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now;
    if (R.paused && !(held && held.dir)) return;
    R.step(Math.min(.05, raw));
    if (raw < .5) { slow = slow * .96 + raw * .04; if (slow > .036) { slow = .01; if (ratio > 1) { ratio = Math.max(1, ratio * .8); resize(); } else if (!R.fast) R.fast = true; else if (ratio > .7) { ratio = Math.max(.7, ratio * .85); resize(); } } }
  }

  R.start = async (canvas, step) => {
    THREE = window.THREE; el = canvas; const tick = () => new Promise(r => setTimeout(r, 24));
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPO; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
    scene = new THREE.Scene(); scene.background = new THREE.Color('#0e0806'); scene.fog = new THREE.Fog('#1c100c', 12, 36);
    cam = new THREE.PerspectiveCamera(56, 1, .08, 420); goal.p = new THREE.Vector3(); goal.q = new THREE.Quaternion();
    { // a tiny candlelit room, only seen as reflections in brass and polish
      const e = new THREE.Scene(), b = (c, k, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); e.add(m); };
      b('#6b4a35', .5, 12, 8, 12, 0, 2, 0); b('#ff9a4a', 9, 2, 1.4, .2, 0, 0, -5.5); b('#8fb4ff', 5, 2.4, 3, .2, 0, 4, -5.6); for (let i = 0; i < 6; i++) b('#ffdca0', 22, .3, .5, .3, Math.cos(i) * 4, 4.5, Math.sin(i) * 4);
      const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; pm.dispose(); dispose(e);
    }
    lights.hemi = new THREE.HemisphereLight('#ffd6b0', '#5a3826', .6); scene.add(lights.hemi);
    const P = (c, i, x, y, z, d) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(x, y, z); scene.add(l); return l; };
    lights.fire = P('#ff8f45', FIRE, 0, .95, 1.75, 17); lights.fire.castShadow = true; lights.fire.shadow.mapSize.set(1024, 1024); lights.fire.shadow.bias = -.004; lights.fire.shadow.normalBias = .03; lights.fire.shadow.radius = 5;
    lights.hearth = P('#ff7a2c', 9, 0, .75, .72, 3); lights.far = P('#ffc282', 24, 0, 5.4, 9.5, 18); lights.sky = P('#7ea6ff', 17, 0, 7.6, 2.0, 11); lantern = P('#ffe9d0', 0, 0, 2, 5, 9);
    const top = lights.top = new THREE.SpotLight('#ffc88c', 190, 24, 1.12, .85, 1.7); top.position.set(0, 8.6, 6.2); top.target.position.set(0, 0, 5.2); top.castShadow = true; top.shadow.mapSize.set(2048, 2048); top.shadow.bias = -.0006; top.shadow.normalBias = .035; top.shadow.radius = 5; top.shadow.camera.near = 1; scene.add(top, top.target);
    for (const l of [lights.fire, top]) l.shadow.autoUpdate = false;
    step(.2, 'Laying the stones'); await tick(); await H.materials(renderer, tick);
    step(.5, 'Lighting the candles'); await tick();
    const ba = T.blankAtlas(); blankMat = bookMat(tex(ba.canvas)); blankN = ba.n;
    const dp = []; for (let i = 0; i < 260; i++) dp.push((Math.random() - .5) * 9, Math.random() * 7, (Math.random() - .5) * 13);
    dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)), new THREE.PointsMaterial({ map: tex(T.radial([[0, 'rgba(255,225,170,.7)'], [1, 'rgba(255,200,120,0)']])), size: .035, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); const dg = new THREE.Group(); dg.position.z = 6; dg.add(dust); scene.add(dg);
    ratio = Math.min(devicePixelRatio || 1, R.fast ? 1 : 2); glow = Lib.glow(renderer); R.ok = true;
    buildHall(4); step(.6, 'Opening the shutters'); await tick();
    Lib.outside.onlight = s => { lights.sky.color.set(s.room[0]); lights.sky.intensity = s.room[1]; lights.hemi.intensity = s.hemi; built.pool.opacity = s.pool; }; Lib.outside.build(scene); step(.68, 'Putting your books on the shelves'); await tick();
    R.layout(Lib.store.books); step(.86, 'Warming up the fire'); await tick();
    bind(); resize(); new ResizeObserver(resize).observe(el); snap(); R.step(.016); step(1, 'Come in'); await tick();
    if (!calm) cam.position.z += 3.4;
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    return true;
  };
  R.run = () => requestAnimationFrame(t => { last = t; loop(t); });
  R.rename = () => { const p = built?.plaque; if (p) { p.material.map.dispose(); p.material.map = tex(T.sign(Lib.store.name)); p.material.needsUpdate = true; } };
  R.debug = { screenOf: id => { const it = itemById.get(id); const v = new THREE.Vector3().setFromMatrixPosition(local(it)).project(cam); return [(v.x + 1) / 2 * el.clientWidth, (1 - v.y) / 2 * el.clientHeight]; }, snap: () => snap(), info: () => ({ ...renderer.info.render, nb, fronts: fronts.pages.length, spines: spines.pages.length, items: items.length, loading, wanted: wanted.size, patches: patches.length, win: { ...win } }), pages: () => pages };
})();
