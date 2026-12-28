/* Everything painted: book spines, covers, stone, wood, rug, window. All drawn here, no image files. */
(() => {
  const T = Lib.tex = {};
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  T.hash = hash; T.rng = rng;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  // cloth, foil
  const CLOTH = [
    ['#7d1f2b', '#f0cf86'], ['#1f4a5c', '#f2dca6'], ['#2f5a3a', '#f0d890'], ['#4b2a5e', '#ecc9a0'], ['#a8492a', '#fbe6b8'],
    ['#22335f', '#e9cf8f'], ['#b98a2e', '#3a1c12'], ['#6d2a4f', '#f3d2b0'], ['#176661', '#f6e2ae'], ['#e2d3b0', '#6a1f26'],
    ['#8c3b46', '#fae3c0'], ['#3d3a2c', '#e6c77c'], ['#c06a4c', '#3b130f'], ['#54708a', '#fdf0cf'], ['#93a37c', '#2b2a16'], ['#2b1d2e', '#e7b9a6'],
  ];
  const light = c => { const n = parseInt(c.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255; };
  Lib.cloth = b => (b.tint ? [b.tint, light(b.tint) > .52 ? '#2a140c' : '#f8e6ba'] : CLOTH[hash(b.title + b.author) % CLOTH.length]);
  // The colour of a real cover along its spine edge
  T.tint = img => { const [c, g] = make(1, 1); g.drawImage(img, 0, 0, img.naturalWidth * .12, img.naturalHeight, 0, 0, 1, 1); return '#' + [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''); };

  function fit(g, text, font, max, start, min) {
    let s = start;
    for (; s > min; s -= 1) { g.font = font(s); if (g.measureText(text).width <= max) return [text, s]; }
    g.font = font(min);
    if (g.measureText(text).width <= max) return [text, min];
    while (text.length > 3 && g.measureText(text + '…').width > max) text = text.slice(0, -1);
    return [text.trim() + '…', min];
  }

  function clothFill(g, w, h, base, r) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.globalAlpha = .05;
    for (let i = 0; i < h; i += 3) { g.fillStyle = r() > .5 ? '#fff' : '#000'; g.fillRect(0, i, w, 1); }
    g.globalAlpha = 1;
  }
  function roundShade(g, w, h) {
    const s = g.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(.14, 'rgba(0,0,0,.04)'); s.addColorStop(.38, 'rgba(255,240,210,.07)');
    s.addColorStop(.7, 'rgba(0,0,0,.06)'); s.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,.42)'); v.addColorStop(.22, 'rgba(0,0,0,0)'); v.addColorStop(.9, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }
  const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.fill(); };

  /* A spine in a cell of the atlas. The top 2% is page colour, used for the top of the block.
     `thick` is spine width / height in the room, so lettering keeps its proportions. */
  T.spine = (ctx, X, Y, W, H, b, thick) => {
    const [cloth, foil] = Lib.cloth(b), r = rng(hash(b.title));
    // paint in true proportion, then squash into the cell
    const h = H, w = Math.max(20, H * thick), k = W / w;
    ctx.save(); ctx.beginPath(); ctx.rect(X, Y, W, H); ctx.clip();
    ctx.translate(X, Y); ctx.scale(k, 1);
    clothFill(ctx, w, h, cloth, r);
    ctx.fillStyle = foil; ctx.strokeStyle = foil;
    const style = hash(b.author + 'x') % 4;
    const line = (y, t = h * .004) => ctx.fillRect(0, y, w, t);
    if (style === 0) { line(h * .07, h * .006); line(h * .085); line(h * .9); line(h * .915, h * .006); }
    if (style === 1) { [.08, .24, .8, .92].forEach(y => { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, h * y + 4, w, 5); ctx.fillStyle = cloth; ctx.fillRect(0, h * y - 3, w, 7); ctx.fillStyle = foil; line(h * y - 5, 1.6); line(h * y + 8, 1.6); }); }
    if (style === 2) { ctx.globalAlpha = .9; ctx.fillRect(0, h * .05, w, h * .035); ctx.fillRect(0, h * .905, w, h * .035); ctx.globalAlpha = 1; }
    if (style === 3) { line(h * .1); line(h * .88); const c = w / 2; ctx.save(); ctx.translate(c, h * .065); ctx.rotate(Math.PI / 4); const s = Math.min(w * .2, 12); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore(); }

    // lettering runs top to bottom
    const top = h * (b.arc && !b.arcDone ? .2 : style === 1 ? .1 : .12), bot = h * (b.rating ? .825 : .86), len = bot - top;
    ctx.save(); ctx.translate(w / 2, top); ctx.rotate(Math.PI / 2);
    ctx.textBaseline = 'middle'; ctx.fillStyle = foil;
    const title = b.title.split(':')[0], who = Lib.surname(b.author);
    const f = hash(b.title + 'f') % 3;
    const tf = s => (f === 0 ? `600 ${s * 1.12}px "Grenze Gotisch"` : f === 1 ? `700 ${s}px Alegreya` : `700 ${s}px "Alegreya Sans"`);
    const [au, as] = fit(ctx, who, s => `500 ${s}px "Alegreya Sans"`, len * .27, Math.min(w * .4, h * .042), 8);
    const aw = who ? ctx.measureText(au).width + h * .03 : 0;
    const [ti] = fit(ctx, title, tf, len - aw, Math.min(w * .62, h * .085), Math.min(w * .36, h * .034));
    ctx.textAlign = 'left'; ctx.fillText(ti, 0, 1);
    if (who) { ctx.font = `500 ${as}px "Alegreya Sans"`; ctx.textAlign = 'right'; ctx.globalAlpha = .88; ctx.fillText(au, len, 1); ctx.globalAlpha = 1; }
    ctx.restore();
    if (b.rating) { // her stars, stamped at the foot
      const n = Math.ceil(b.rating), s = Math.min(w / 12, h * .011); ctx.fillStyle = foil;
      for (let i = 0; i < n; i++) star(ctx, w / 2 + (i - (n - 1) / 2) * s * 2.05, h * .858, s);
    }
    roundShade(ctx, w, h); if (b.arc && !b.arcDone) T.tag(ctx, w * .06, h * .035, w * .88, Math.min(h * .14, w * 1.15), b);
    ctx.fillStyle = '#e8d9b4'; ctx.fillRect(0, 0, w, h * .02);
    ctx.restore();
  };

  // Untitled old books that fill the spare shelves
  T.blankAtlas = () => {
    const N = 17, W = 100, H = 680, [c, g] = make(N * W, H), r = rng(77);
    const old = ['#4a2a1c', '#5b3420', '#3c2a1e', '#5a2420', '#33392a', '#2b343c', '#6a4a2c', '#46302c'];
    for (let i = 0; i < N - 1; i++) {
      g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0);
      clothFill(g, W, H, old[i % 8], r);
      const bands = 2 + (i % 4);
      for (let b = 0; b < bands; b++) {
        const y = H * (.12 + .74 * b / (bands - 1));
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y + 5, W, 5); g.fillStyle = 'rgba(214,168,92,.6)'; g.fillRect(0, y - 3, W, 2); g.fillRect(0, y + 6, W, 2);
      }
      if (i % 3 === 0) { g.fillStyle = i % 2 ? '#64201c' : '#2c3a2a'; g.fillRect(4, H * .22, W - 8, H * .13); g.fillStyle = 'rgba(214,168,92,.55)'; for (let j = 0; j < 3; j++) g.fillRect(14, H * (.25 + j * .03), W - 28, 3); }
      roundShade(g, W, H); g.fillStyle = '#bfa980'; g.fillRect(0, 0, W, H * .02);
      g.restore();
    }
    { // the bright one that says what it does
      g.save(); g.translate(16 * W, 0); g.fillStyle = '#f3cf7c'; g.fillRect(0, 0, W, H); g.fillStyle = '#0c5a41'; [.05, .93].forEach(y => g.fillRect(0, H * y, W, 7));
      g.beginPath(); g.ellipse(W / 2, H * .17, 30, 34, 0, 0, 7); g.fill(); g.fillStyle = '#fff4d6'; g.fillRect(W / 2 - 17, H * .17 - 5, 34, 10); g.fillRect(W / 2 - 5, H * .17 - 19, 10, 38);
      g.fillStyle = '#07412e'; g.translate(W / 2, H * .27); g.rotate(Math.PI / 2); g.textBaseline = 'middle'; g.font = '700 58px "Alegreya Sans"'; g.fillText('Add a book', 0, 3, H * .62); g.restore();
      g.fillStyle = '#e8d9b4'; g.fillRect(16 * W, 0, W, H * .02);
    }
    return { canvas: c, n: N };
  };

  // The paper tag on an ARC: when its review is due
  const TAG = [['#fbf1d6', '#1d3a2c', '#0c5a41'], ['#ffd98a', '#4a2a00', '#c07a10'], ['#ffc9bd', '#5c0f0a', '#c2281c']];
  T.tag = (g, x, y, w, h, b) => {
    const d = Lib.dueIn(b); if (!d) return; const [bg, ink, edge] = TAG[d.level], m = b.due && ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+b.due.slice(5, 7) - 1];
    g.save(); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 1, y + 3, w, h); g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = edge; g.fillRect(x, y, w, h * .13); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (m) { g.font = `700 ${h * .3}px "Alegreya Sans"`; g.fillText(m, x + w / 2, y + h * .34, w * .9); g.font = `700 ${h * .46}px "Alegreya Sans"`; g.fillText(+b.due.slice(8), x + w / 2, y + h * .71, w * .86); } else { g.font = `700 ${h * .36}px "Alegreya Sans"`; g.fillText('ARC', x + w / 2, y + h * .58, w * .88); } g.restore();
  };

  // One face-out book in the atlas: a strip of page colour, then the front
  T.front = (ctx, X, Y, W, H, b, img) => {
    ctx.fillStyle = '#eadcb9'; ctx.fillRect(X, Y, W, 6); const h = H - 6;
    if (!img) { ctx.drawImage(T.cover(b, W), X, Y + 6, W, h); if (b.arc && !b.arcDone) T.tag(ctx, X + W * .7, Y + 12, W * .26, W * .3, b); return; }
    const k = Math.max(W / img.naturalWidth, h / img.naturalHeight), w = W / k, t = h / k; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - t) / 2, w, t, X, Y + 6, W, h);
    const s = ctx.createLinearGradient(X, 0, X + W * .09, 0); s.addColorStop(0, 'rgba(0,0,0,.3)'); s.addColorStop(.45, 'rgba(255,255,255,.14)'); s.addColorStop(.75, 'rgba(0,0,0,.18)'); s.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = s; ctx.fillRect(X, Y + 6, W * .09, h); if (b.arc && !b.arcDone) T.tag(ctx, X + W * .7, Y + 12, W * .26, W * .3, b);
  };

  // A cloth cover, for books with no picture and for the book in her hand
  T.cover = (b, w = 400) => {
    const h = Math.round(w * 1.5), [c, g] = make(w, h), [cloth, foil] = Lib.cloth(b), r = rng(hash(b.title));
    clothFill(g, w, h, cloth, r);
    g.strokeStyle = g.fillStyle = foil; g.lineWidth = w * .012; g.strokeRect(w * .07, w * .07, w * .86, h - w * .14);
    g.lineWidth = w * .004; g.strokeRect(w * .095, w * .095, w * .81, h - w * .19);
    [[.07, .07], [.93, .07], [.07, h / w - .07], [.93, h / w - .07]].forEach(([x, y]) => { g.save(); g.translate(x * w, y * w); g.rotate(Math.PI / 4); g.fillRect(-w * .03, -w * .03, w * .06, w * .06); g.restore(); });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const title = b.title.split(':')[0];
    let size = w * .17, lines;
    for (; ; size -= 2) {
      g.font = `600 ${size}px "Grenze Gotisch"`; lines = ['']; let wide = false;
      for (const word of title.split(/\s+/)) {
        const t = (lines[lines.length - 1] + ' ' + word).trim();
        if (g.measureText(t).width <= w * .74) lines[lines.length - 1] = t; else { if (lines[lines.length - 1]) lines.push(word); else lines[0] = word; if (g.measureText(word).width > w * .74) wide = true; }
      }
      if ((lines.length * size <= h * .46 && !wide) || size < 14) break;
    }
    lines.forEach((l, i) => g.fillText(l, w / 2, h * .4 + (i - (lines.length - 1) / 2) * size * 1.02));
    g.font = `500 ${w * .062}px "Alegreya Sans"`; g.fillText(b.author, w / 2, h * .82, w * .74);
    const s = g.createLinearGradient(0, 0, w * .12, 0); s.addColorStop(0, 'rgba(0,0,0,.35)'); s.addColorStop(.5, 'rgba(255,255,255,.12)'); s.addColorStop(.7, 'rgba(0,0,0,.25)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.fillRect(0, 0, w * .12, h);
    return c;
  };


  // soft cloudy noise that repeats without a seam, laid over everything to age it
  let cloud;
  function noise() {
    if (cloud) return cloud; const N = 256, [c, g] = make(N, N), im = g.createImageData(N, N), v = new Float32Array(N * N); let amp = .5;
    for (let f = 4; f <= 128; f *= 2, amp *= .62) { const r = rng(f), L = Float32Array.from({ length: f * f }, r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0; let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = (m, n) => L[(n % f) * f + (m % f)]; v[y * N + x] += amp * ((p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b - .5); } }
    for (let i = 0; i < N * N; i++) { const k = Math.max(0, Math.min(255, 128 + v[i] * 330)); im.data.set([k, k, k, 255], i * 4); } g.putImageData(im, 0, 0); return (cloud = c);
  }
  function age(g, S, sizes, a, H = S) { g.save(); g.globalCompositeOperation = 'overlay'; for (const z of sizes) { g.globalAlpha = a; for (let y = 0; y < H; y += z) for (let x = 0; x < S; x += z) g.drawImage(noise(), x, y, z, z); } g.restore(); }
  const two = (w, h) => { const a = make(w, h), b = make(w, h); return [a[0], a[1], b[0], b[1]]; };
  const slab = (b, x, y, w, h, l) => [[0, .45], [3, .75], [7, .95], [11, 1]].forEach(([i, k]) => { const q = l * k | 0; b.fillStyle = `rgb(${q},${q},${q})`; b.beginPath(); b.roundRect(x + i, y + i, w - 2 * i, h - 2 * i, 12); b.fill(); });

  T.stone = () => { // 2.4m tile of coursed blocks, with a height map
    const S = 1024, [c, g, d, b] = two(S, S), r = rng(5); g.fillStyle = '#5d4e43'; g.fillRect(0, 0, S, S); b.fillStyle = '#222'; b.fillRect(0, 0, S, S);
    const rows = 7, rh = S / rows;
    for (let y = 0; y < rows; y++) {
      const off = (y % 2) * 80 + r() * 50, cells = []; let sum = 0; while (sum < S - 60) { const w = 130 + r() * 150; cells.push(w); sum += w; }
      let x = -off; cells.forEach(cw => { const w = cw * S / sum, l = 50 + r() * 15, hu = 26 + r() * 12, st = 11 + r() * 8, hi = 185 + r() * 60;
        [x, x + S].forEach(X => { g.fillStyle = `hsl(${hu} ${st + 6}% ${l - 3}%)`; g.beginPath(); g.roundRect(X + 4, y * rh + 4, w - 8, rh - 8, 12); g.fill(); slab(b, X + 3, y * rh + 3, w - 6, rh - 6, hi); }); x += w; });
    }
    age(g, S, [512, 256, 128], .2); age(b, S, [256, 128, 64], .32); return [c, d];
  };
  T.block = () => { const S = 512, [c, g, d, b] = two(S, S); g.fillStyle = '#a98f74'; g.fillRect(0, 0, S, S); b.fillStyle = '#999'; b.fillRect(0, 0, S, S); age(g, S, [256, 128], .16); age(b, S, [128, 64], .5); return [c, d]; };
  T.floor = () => {
    const S = 1024, [c, g, d, b] = two(S, S), r = rng(9), n = 4, q = S / n; g.fillStyle = '#2a211c'; g.fillRect(0, 0, S, S); b.fillStyle = '#333'; b.fillRect(0, 0, S, S);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? `hsl(16 26% ${22 + r() * 5}%)` : `hsl(30 26% ${39 + r() * 7}%)`; g.beginPath(); g.roundRect(x * q + 3, y * q + 3, q - 6, q - 6, 7); g.fill(); slab(b, x * q + 2, y * q + 2, q - 4, q - 4, 200 + r() * 40); }
    age(g, S, [512, 256, 128], .17); age(b, S, [512, 128], .15);
    g.globalAlpha = .16; g.lineWidth = 1.5; for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S; g.strokeStyle = r() > .4 ? '#f2e2c8' : '#1a100c'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += r() * 50 - 25; y += r() * 50 - 25; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; return [c, d];
  };
  T.wood = () => {
    const S = 1024, [c, g, d, b] = two(S, S), r = rng(3); g.fillStyle = '#63432b'; g.fillRect(0, 0, S, S); b.fillStyle = '#999'; b.fillRect(0, 0, S, S);
    for (const [G, a] of [[g, .2], [b, .25]]) { G.globalCompositeOperation = 'overlay'; G.globalAlpha = a; for (const h of [128, 48]) for (let y = 0; y < S; y += h) G.drawImage(noise(), 0, y, S, h); G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; }
    for (let i = 0; i < 420; i++) { const y = r() * S, k = r() * 14 - 7, m = r() * 14 - 7, dk = r() > .4; g.strokeStyle = dk ? `rgba(38,18,8,${r() * .34})` : `rgba(205,155,105,${r() * .2})`; g.lineWidth = b.lineWidth = .5 + r() * 2.2; b.strokeStyle = dk ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.12)'; for (const G of [g, b]) { G.beginPath(); G.moveTo(0, y); G.bezierCurveTo(S * .3, y + k, S * .6, y + m, S, y); G.stroke(); } }
    return [c, d];
  };
  T.nap = () => { const [c, g] = make(256, 256); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); age(g, 256, [128, 64], .7); return c; };
  T.ao = () => { const [c, g] = make(128, 64), i = g.createLinearGradient(0, 0, 0, 64); i.addColorStop(0, 'rgba(8,2,0,.86)'); i.addColorStop(.45, 'rgba(8,2,0,.3)'); i.addColorStop(.8, 'rgba(8,2,0,.18)'); i.addColorStop(1, 'rgba(8,2,0,.55)'); g.fillStyle = i; g.fillRect(0, 0, 128, 64); const s = g.createLinearGradient(0, 0, 128, 0); s.addColorStop(0, 'rgba(8,2,0,.7)'); s.addColorStop(.1, 'rgba(8,2,0,0)'); s.addColorStop(.9, 'rgba(8,2,0,0)'); s.addColorStop(1, 'rgba(8,2,0,.7)'); g.fillStyle = s; g.fillRect(0, 0, 128, 64); return c; };
  T.weave = () => { const [c, g] = make(128, 128); g.fillStyle = '#777'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#aaa' : '#555'; g.fillRect(x + 1, y + 1, 6, 6); } return c; };
  T.fur = () => { const [c, g] = make(256, 256), r = rng(6); g.fillStyle = '#cf7d38'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#96481a'; for (let i = 0; i < 9; i++) { g.lineWidth = 7 + r() * 7; const x = i * 28 + 8; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14, 80, x - 14, 170, x + 5, 256); g.stroke(); } for (let i = 0; i < 5000; i++) { g.strokeStyle = r() > .5 ? 'rgba(255,215,160,.22)' : 'rgba(90,35,10,.2)'; g.lineWidth = 1; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y + 7); g.stroke(); } return c; };
  T.globe = () => { const [c, g] = make(512, 256), r = rng(21); g.fillStyle = '#3f7486'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c9a35e'; for (let k = 0; k < 7; k++) { const X = r() * 512, Y = 60 + r() * 130; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(X + r() * 80 - 40, Y + r() * 60 - 30, 8 + r() * 16, 0, 7); g.fill(); } } g.strokeStyle = 'rgba(60,30,10,.35)'; for (let x = 0; x < 512; x += 43) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } for (let y = 32; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } return c; };
  T.embers = () => { const [c, g] = make(256, 256); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const im = noise().getContext('2d').getImageData(0, 0, 256, 256), o = g.getImageData(0, 0, 256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.max(0, 1 - Math.abs(im.data[i] - 128) / 16) ** 2 * 255; o.data[i] = o.data[i + 1] = o.data[i + 2] = v; } g.putImageData(o, 0, 0); return c; };
  T.windowPool = w => { const [s, q] = make(24, 32); q.drawImage(w, 0, 0, 24, 32); const [c, g] = make(192, 256); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, 192, 256); g.globalCompositeOperation = 'destination-in'; g.save(); g.scale(1, 256 / 192); const f = g.createRadialGradient(96, 96, 10, 96, 96, 96); f.addColorStop(0, '#000'); f.addColorStop(.5, 'rgba(0,0,0,.7)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 192, 192); g.restore(); return c; };
  T.rug = () => {
    const W = 512, H = 1024, [c, g] = make(W * 2, H * 2), r = rng(4); g.scale(2, 2); g.fillStyle = '#025244'; g.fillRect(0, 0, W, H);
    const box = (i, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(i, i, W - 2 * i, H - 2 * i); };
    box(12, '#d3a24c', 8); box(38, '#04281f', 34); box(62, '#d3a24c', 5); box(76, '#0f7d66', 6);
    g.fillStyle = '#d9b266'; for (let y = 38; y < H - 20; y += 34) [38, W - 38].forEach(x => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); });
    for (let x = 72; x < W - 40; x += 34) [38, H - 38].forEach(y => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); });
    for (let k = 0; k < 3; k++) { const y = H * (.22 + k * .28); g.save(); g.translate(W / 2, y);
      for (const [s, col] of [[118, '#d3a24c'], [106, '#04281f'], [78, '#d3a24c'], [70, '#066a56'], [34, '#e5c983']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? s * .72 : s; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } g.restore(); }
    g.setTransform(1, 0, 0, 1, 0, 0); age(g, W * 2, [512, 128], .22, H * 2); for (let i = 0; i < H * 2; i += 4) { g.fillStyle = `rgba(0,0,0,${.03 + r() * .06})`; g.fillRect(0, i, W * 2, 1); } for (let i = 0; i < 26000; i++) { g.fillStyle = r() > .5 ? 'rgba(255,245,215,.07)' : 'rgba(0,10,8,.12)'; g.fillRect(r() * W * 2, r() * H * 2, 1.5, 4); } return c;
  };

  const lancet = (g, x, y, w, h) => { const s = y + w * .95; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, s); g.quadraticCurveTo(x + w * .04, y + w * .35, x + w / 2, y); g.quadraticCurveTo(x + w * .96, y + w * .35, x + w, s); g.lineTo(x + w, y + h); g.closePath(); };
  T.window = glass => { // a moonlit triple window, stained glass round clear panes
    const W = 768, H = 1024, [c, g] = make(W, H), r = rng(12);
    if (!glass) { g.fillStyle = '#5d4b3f'; lancet(g, 0, 0, W, H); g.fill(); }
    const scene = () => {
      if (glass) { const s = g.createLinearGradient(0, 200, W, H); s.addColorStop(0, 'rgba(190,215,235,.10)'); s.addColorStop(.5, 'rgba(255,240,215,.03)'); s.addColorStop(1, 'rgba(160,195,225,.09)'); g.fillStyle = s; g.fillRect(0, 0, W, H); return; }
      const s = g.createLinearGradient(0, 100, 0, H); s.addColorStop(0, '#16295c'); s.addColorStop(.5, '#3c6aa0'); s.addColorStop(.8, '#8fb7c9'); s.addColorStop(1, '#e8c9a8'); g.fillStyle = s; g.fillRect(0, 0, W, H);
      const m = g.createRadialGradient(500, 420, 20, 500, 420, 260); m.addColorStop(0, 'rgba(255,248,220,.95)'); m.addColorStop(.2, 'rgba(255,244,210,.35)'); m.addColorStop(1, 'rgba(255,244,210,0)'); g.fillStyle = m; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(500, 420, 46, 0, 7); g.fill();
      const rr = rng(8); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,240,${.4 + rr() * .6})`; const q = 1 + rr() * 2.6; g.fillRect(rr() * W, rr() * 620, q, q); }
      g.fillStyle = '#5f86a0'; g.beginPath(); g.moveTo(0, 850); [[120, 720], [230, 800], [360, 690], [520, 810], [640, 730], [768, 820]].forEach(p => g.lineTo(...p)); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      g.fillStyle = '#25405a'; g.fillRect(90, 760, 40, 260); g.fillRect(150, 810, 60, 210); g.fillRect(220, 730, 34, 290);
      [[82, 760, 56], [212, 730, 50]].forEach(([x, y, w]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y - 70); g.lineTo(x + w, y); g.fill(); });
      g.fillStyle = '#ffcf73'; [[106, 800], [232, 770], [176, 850]].forEach(([x, y]) => g.fillRect(x, y, 8, 14));
      g.fillStyle = '#1b3044'; g.beginPath(); g.moveTo(0, 940); g.quadraticCurveTo(200, 880, 420, 950); g.quadraticCurveTo(600, 900, 768, 940); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    };
    const jewel = ['#c23a3a', '#e0a231', '#2f8f86', '#7b4aa8', '#d8632f', '#3b6fc4'];
    const pane = (x, y, w, h) => {
      g.save(); lancet(g, x, y, w, h); g.clip(); scene();
      const e = 26; for (let i = 0; i < h / 44; i++) [x, x + w - e].forEach((X, s) => { g.fillStyle = jewel[(i + s * 2) % 6]; g.globalAlpha = .82; g.fillRect(X, y + i * 44, e, 41); });
      for (let i = 0; i < 40; i++) { g.fillStyle = jewel[(r() * 6) | 0]; g.globalAlpha = .72; const a = r() * 6.3, X = x + w / 2, Y = y + w * .62; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, w * .62, a, a + .42); g.fill(); }
      g.globalAlpha = 1; g.strokeStyle = 'rgba(20,16,20,.8)'; g.lineWidth = 2.5;
      g.beginPath(); for (let d = -h; d < w + h; d += 58) { g.moveTo(x + d, y); g.lineTo(x + d + h * .6, y + h); g.moveTo(x + d, y); g.lineTo(x + d - h * .6, y + h); } g.stroke();
      g.restore(); lancet(g, x, y, w, h); g.lineWidth = 9; g.strokeStyle = '#33271f'; g.stroke();
    };
    pane(54, 360, 200, 620); pane(284, 250, 200, 730); pane(514, 360, 200, 620);
    // little rose at the top
    g.save(); g.translate(384, 150); g.fillStyle = '#33271f'; g.beginPath(); g.arc(0, 0, 74, 0, 7); g.fill();
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.fillStyle = jewel[i % 6]; g.beginPath(); g.ellipse(0, -42, 13, 24, 0, 0, 7); g.fill(); } g.fillStyle = '#ffe3a0'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.restore();
    return c;
  };
  T.banner = (cloth, i) => {
    const [c, g] = make(256, 640); g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 520); g.lineTo(128, 640); g.lineTo(0, 520); g.closePath(); g.fillStyle = cloth; g.fill(); g.clip();
    g.strokeStyle = '#d8ab55'; g.lineWidth = 14; g.stroke();
    g.fillStyle = g.strokeStyle = '#e5bf6e'; g.translate(128, 260);
    if (i % 2) { g.lineWidth = 8; g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(-40, -55, -78, -36); g.lineTo(-78, 44); g.quadraticCurveTo(-40, 26, 0, 60); g.quadraticCurveTo(40, 26, 78, 44); g.lineTo(78, -36); g.quadraticCurveTo(40, -55, 0, -20); g.lineTo(0, 60); g.stroke(); star(g, 0, -90, 26); }
    else { g.fillRect(-54, -30, 108, 90); [-54, -14, 26].forEach(x => g.fillRect(x, -56, 28, 30)); g.fillStyle = cloth; g.beginPath(); g.arc(0, 26, 18, Math.PI, 0); g.lineTo(18, 60); g.lineTo(-18, 60); g.fill(); }
    return c;
  };
  T.sign = (text, sub) => {
    const [c, g] = make(768, 144); g.fillStyle = '#0a2a1f'; g.beginPath(); g.roundRect(0, 0, 768, 144, 20); g.fill(); g.strokeStyle = '#d9ac57'; g.lineWidth = 5; g.beginPath(); g.roundRect(9, 9, 750, 126, 14); g.stroke();
    g.fillStyle = '#f4d591'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 92px "Grenze Gotisch"';
    let t = text; if (sub) { const a = g.measureText(text).width; g.font = '500 48px "Alegreya Sans"'; const b = g.measureText(sub).width, x = 384 - (a + b + 30) / 2; g.textAlign = 'left'; g.fillText(sub, x + a + 30, 80); g.font = '600 92px "Grenze Gotisch"'; g.fillText(t, x, 70); } else g.fillText(t, 384, 70, 710);
    return c;
  };
  T.radial = stops => { const [c, g] = make(128, 128), s = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, col]) => s.addColorStop(o, col)); g.fillStyle = s; g.fillRect(0, 0, 128, 128); return c; };
  T.flame = () => { const [c, g] = make(64, 128); const s = g.createRadialGradient(32, 88, 2, 32, 74, 50); s.addColorStop(0, '#fffbe0'); s.addColorStop(.35, '#ffd070'); s.addColorStop(.75, 'rgba(255,120,30,.75)'); s.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(32, 8); g.bezierCurveTo(40, 45, 58, 66, 50, 96); g.bezierCurveTo(44, 120, 20, 120, 14, 96); g.bezierCurveTo(6, 66, 24, 45, 32, 8); g.fill(); return c; };
})();
