/* Builds the hall: stone, vault, bookcases, fireplace, furniture, the cat. */
(() => {
  const T = Lib.tex, H = Lib.hall = {};
  const HALF = H.HALF = 5.5, PITCH = H.PITCH = 3.1, BAYW = H.BAYW = 2.6, FIRST = 2.9, SPRING = 5.7, PEAK = 11.9;
  const ROWS = H.ROWS = 7, ROWH = .68, ROW0 = .6; H.FACE = .46;
  const rowY = H.rowY = r => ROW0 + r * ROWH;
  const mats = H.mats = {};
  let THREE, renderer;

  const tex = H.tex = (canvas, rx, ry, raw) => {
    const t = new THREE.CanvasTexture(canvas); if (!raw) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t;
  };
  // Joins many small pieces into one mesh so the room stays fast.
  class Batch {
    constructor(grain) { this.p = []; this.n = []; this.u = []; this.i = []; this.grain = grain; }
    add(geo, m = new THREE.Matrix4()) {
      const base = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(U.getX(k), U.getY(k));
      }
      if (geo.index) for (const k of geo.index.array) this.i.push(base + k); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
      geo.dispose(); return this;
    }
    box(w, h, d, x, y, z, M, rot) {
      const g = new THREE.BoxGeometry(w, h, d), U = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], o = Math.abs(x * 7.3 + y * 3.1 + z * 5.7) % 1, turn = this.grain && h > w && h > d;
      for (let k = 0; k < 24; k++) { const [a, b] = dims[k >> 2], s = U.getX(k) * a + o, t = U.getY(k) * b + o; if (turn) U.setXY(k, t, s); else U.setXY(k, s, t); }
      const m = new THREE.Matrix4().makeTranslation(x, y, z); if (rot) m.multiply(rot); if (M) m.premultiply(M);
      return this.add(g, m);
    }
    mesh(mat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i);
      const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
    }
  }
  H.Batch = Batch;
  const at = H.at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const on = (M, m) => (M ? m.premultiply(M) : m);
  const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
  const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
  const vaultPoints = n => { // pointed arch, left foot to right foot
    const Y = PEAK - SPRING, a = (Y * Y - HALF * HALF) / (2 * HALF), rad = HALF + a, end = Math.acos(-a / rad), L = [];
    for (let i = 0; i <= n; i++) { const t = Math.PI + (end - Math.PI) * i / n; L.push([a + Math.cos(t) * rad, SPRING + Math.sin(t) * rad]); }
    L[n] = [0, PEAK]; return L.concat(L.slice(0, n).reverse().map(([x, y]) => [-x, y]));
  };
  // Pointed window outlines, in the same units as the painted glass
  const wx = x => (x - 384) * 3.9 / 768, wy = y => 4.75 + (1024 - y) * 5.2 / 1024;
  const lancet = (p, x, y, w, h) => { const s = y + w * .95; p.moveTo(wx(x), wy(y + h)); p.lineTo(wx(x), wy(s)); p.quadraticCurveTo(wx(x + w * .04), wy(y + w * .35), wx(x + w / 2), wy(y)); p.quadraticCurveTo(wx(x + w * .96), wy(y + w * .35), wx(x + w), wy(s)); p.lineTo(wx(x + w), wy(y + h)); p.closePath(); return p; };
  const PANES = [[54, 360, 200, 620], [284, 250, 200, 730], [514, 360, 200, 620]];
  H.lancet = lancet; H.PANES = PANES;
  // Leaves hanging in strands, all drawn in one go
  H.leaves = (list, geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, list.length), q = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4(), c = new THREE.Color(); list.forEach(([x, y, z, s, rx, ry, rz, col], i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))); m.setColorAt(i, c.set(col)); }); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; return m; };
  const leafGeo = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-.5, .1, -.62, .5, -.34, .62); s.bezierCurveTo(-.3, .85, -.08, .95, 0, 1.12); s.bezierCurveTo(.08, .95, .3, .85, .34, .62); s.bezierCurveTo(.62, .5, .5, .1, 0, 0); const g = new THREE.ShapeGeometry(s, 4), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -Math.abs(P.getX(i)) * .35 + P.getY(i) * .12); g.translate(0, -1, 0); g.computeVertexNormals(); return g; };

  H.dispose = o => o.traverse(m => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.userData.own) { m.material.map?.dispose(); m.material.dispose(); } });

  /* ---------- materials ---------- */
  H.materials = async (r, tick) => {
    THREE = window.THREE; renderer = r;
    const S = o => new THREE.MeshStandardMaterial({ roughness: .85, envMapIntensity: .5, ...o });
    const pair = ([c, b], rx, ry) => ({ map: tex(c, rx, ry), bumpMap: tex(b, rx, ry, true) });
    const st = T.stone(); await tick();
    mats.stone = S({ ...pair(st, 1 / 2.4, 1 / 2.4), bumpScale: 5, side: THREE.DoubleSide, roughness: .95, envMapIntensity: .25 });
    mats.trim = S({ ...pair(T.block(), .5, .5), bumpScale: 1.5, roughness: .8 });
    mats.floor = S({ ...pair(T.floor(), 1 / 3, 1 / 3), bumpScale: 2, roughness: .42, envMapIntensity: .55 }); await tick();
    const wd = pair(T.wood(), 1, 1);
    mats.wood = S({ ...wd, bumpScale: 1.2, roughness: .5, envMapIntensity: .6 });
    mats.woodDark = S({ ...wd, bumpScale: 1, color: '#6f5a4c', roughness: .75 });
    const weave = tex(T.weave(), 9, 9, true); await tick();
    const rug = T.rug(); mats.rug = S({ map: tex(rug), bumpMap: tex(rug, 0, 0, true), bumpScale: 1.5, roughness: 1, envMapIntensity: .1 });
    mats.soot = S({ ...pair(st, .8, .8), color: '#4a3a32', bumpScale: 4, emissive: '#5c1c04', emissiveIntensity: .5, side: THREE.DoubleSide });
    mats.black = new THREE.MeshBasicMaterial({ color: '#120806' });
    mats.iron = S({ color: '#26221f', metalness: .7, roughness: .5, envMapIntensity: 1 }); mats.brass = S({ color: '#d9a03f', metalness: .95, roughness: .28, envMapIntensity: 1.5 });
    mats.wax = S({ color: '#f6e8c6', emissive: '#a0601c', emissiveIntensity: .55, roughness: .5 });
    const nap = tex(T.nap(), 5, 5, true), V2 = (color, sheen) => new THREE.MeshPhysicalMaterial({ color, roughness: .78, bumpMap: nap, bumpScale: .45, sheen: 1, sheenRoughness: .42, sheenColor: new THREE.Color(sheen), envMapIntensity: .3 });
    mats.velvet = V2('#04503f', '#3fae8c'); mats.velvetLight = V2('#0a6650', '#55c2a0');
    mats.ao = new THREE.MeshBasicMaterial({ map: tex(T.ao()), transparent: true, depthWrite: false }); mats.ivy = S({ color: '#ffffff', roughness: .55, side: THREE.DoubleSide, envMapIntensity: .5 }); mats.soil = S({ color: '#2a1a12' }); mats.wicker = S({ color: '#9a7142', bumpMap: weave, bumpScale: 4 });
    mats.nose = S({ color: '#b5636a' });
    mats.pillow = S({ color: '#c79a45', bumpMap: weave, bumpScale: 2 }); mats.knit = S({ color: '#e6d8bd', bumpMap: weave, bumpScale: 5, side: THREE.DoubleSide });
    mats.cat = S({ map: tex(T.fur()), roughness: 1, envMapIntensity: .15 }); mats.catLight = S({ color: '#f4dcb8', roughness: 1 }); mats.ink = S({ color: '#3a1d12' });
    mats.leaf = S({ color: '#4f7a3a', roughness: .6, side: THREE.DoubleSide }); mats.clay = S({ color: '#b5623c' }); mats.china = S({ color: '#e9e2d0', roughness: .25, envMapIntensity: 1 }); mats.blue = S({ color: '#2f6277', roughness: .3, envMapIntensity: 1 });
    mats.globe = S({ map: tex(T.globe()), roughness: .4 }); mats.glass = S({ color: '#cfe6ea', transparent: true, opacity: .35, roughness: .08, envMapIntensity: 2 }); mats.page = S({ color: '#efe2c2', side: THREE.DoubleSide });
    mats.ember = new THREE.MeshStandardMaterial({ color: '#2a1108', emissive: '#ff4a0c', emissiveMap: tex(T.embers(), 2, 1), emissiveIntensity: 5, roughness: 1 });
    const flame = tex(T.flame()), halo = tex(T.radial([[0, 'rgba(255,190,100,.6)'], [.22, 'rgba(255,150,60,.2)'], [1, 'rgba(255,120,40,0)']]));
    const pts = (map, size, boost) => new THREE.PointsMaterial({ map, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(boost, boost, boost) });
    mats.flame = pts(flame, .2, 2.6); mats.halo = pts(halo, 1.0, 1);
    mats.shadow = new THREE.MeshBasicMaterial({ map: tex(T.radial([[0, 'rgba(10,3,0,.7)'], [.5, 'rgba(10,3,0,.35)'], [1, 'rgba(10,3,0,0)']])), transparent: true, depthWrite: false });
    const V = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
    mats.fire = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: V,
      fragmentShader: `varying vec2 u;uniform float t;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec2 p=vec2(u.x*4.2,u.y*2.3-t*1.7);float w=(n(p*1.3+9.)-.5)*.5*u.y;float x=abs(u.x-.5+w)*2.;
        float k=n(p)*.55+n(p*2.3+vec2(0.,-t))*.3+n(p*5.)*.15;
        float tongues=.62+.38*n(vec2(u.x*6.,t*.9));float s=(1.-pow(x,2.4))*smoothstep(0.,.08,u.y)*(1.-u.y/tongues);
        float f=smoothstep(.12,.72,s*1.1+(k-.5)*(.35+u.y*1.1));
        vec3 c=mix(vec3(1.4,.16,.01),vec3(2.4,.95,.14),smoothstep(.15,.65,f));c=mix(c,vec3(3.2,2.3,1.),smoothstep(.72,1.,f)*(1.-u.y));gl_FragColor=vec4(c*f,f);}`,
    });
    mats.shaft = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: V, fragmentShader: 'varying vec2 u;void main(){float a=sin(u.x*3.1416)*pow(u.y,1.3)*.1*smoothstep(1.,.9,u.y);gl_FragColor=vec4(vec3(.42,.62,1.)*a,a);}' });
    H.V = V;
  };

  H.frame = (kind, i) => {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    if (kind === 'L') return { M: at(-HALF, 0, FIRST + i * PITCH, Math.PI / 2), o: v(-HALF, 0, FIRST + i * PITCH), r: v(0, 0, -1), n: v(1, 0, 0) };
    if (kind === 'R') return { M: at(HALF, 0, FIRST + i * PITCH, -Math.PI / 2), o: v(HALF, 0, FIRST + i * PITCH), r: v(0, 0, 1), n: v(-1, 0, 0) };
    const x = kind === 'F' ? -3.55 : 3.55; return { M: at(x, 0, 0), o: v(x, 0, 0), r: v(1, 0, 0), n: v(0, 0, 1) };
  };

  // soft-edged slab for upholstery
  const pad = (w, h, d, r = .07, puff = .05) => { const s = new THREE.Shape(), a = Math.max(.001, w / 2 - r - puff), b = Math.max(.001, h / 2 - r - puff); s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, d - puff * 2), bevelThickness: puff, bevelSize: puff, bevelSegments: 6, curveSegments: 10 }); g.translate(0, 0, -(d - puff * 2) / 2); return g; };

  function armchair() {
    const g = new THREE.Group(), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); p.castShadow = p.receiveShadow = true; g.add(p); return p; };
    add(pad(1.12, .32, .98), mats.velvet, 0, .37, 0); add(pad(.78, .2, .86, .06, .07), mats.velvetLight, 0, .6, .07);
    const back = new THREE.Group(); back.position.set(0, .5, -.4); back.rotation.x = -.16; g.add(back);
    const bk = new THREE.Shape(); bk.moveTo(-.5, 0); bk.lineTo(-.53, .72); bk.bezierCurveTo(-.55, 1.0, -.3, .98, 0, 1.12); bk.bezierCurveTo(.3, .98, .55, 1.0, .53, .72); bk.lineTo(.5, 0); bk.closePath();
    const bg = new THREE.ExtrudeGeometry(bk, { depth: .1, bevelThickness: .06, bevelSize: .05, bevelSegments: 6, curveSegments: 16 }); bg.translate(0, 0, -.1);
    const put = (geo, m, x, y, z) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = p.receiveShadow = true; back.add(p); return p; };
    put(bg, mats.velvet, 0, 0, 0); put(pad(.72, .74, .16, .12, .07), mats.velvetLight, 0, .52, .05);
    [[-.18, .7], [0, .74], [.18, .7], [-.09, .54], [.09, .54], [-.18, .38], [0, .36], [.18, .38]].forEach(([x, y]) => put(new THREE.SphereGeometry(.018, 8, 6), mats.brass, x, y, .135));
    [-1, 1].forEach(s => { // wings, then rolled arms
      const w = new THREE.Shape(); w.moveTo(0, .1); w.lineTo(0, .92); w.bezierCurveTo(.2, .96, .33, .8, .28, .55); w.bezierCurveTo(.25, .38, .36, .3, .36, .1); w.closePath();
      const wg = new THREE.ExtrudeGeometry(w, { depth: .05, bevelThickness: .035, bevelSize: .035, bevelSegments: 5, curveSegments: 12 }); wg.rotateY(-Math.PI / 2); put(wg, mats.velvet, s * .5 + (s > 0 ? .03 : .03), 0, .02);
      add(pad(.17, .5, .9, .05), mats.velvet, s * .5, .56, .03); const roll = cyl(.115, .115, .9, 20); roll.rotateX(Math.PI / 2); add(roll, mats.velvet, s * .52, .84, .05);
      const cap = new THREE.SphereGeometry(.115, 20, 12); cap.scale(1, 1, .3); add(cap, mats.velvetLight, s * .52, .84, .5); add(new THREE.SphereGeometry(.026, 10, 8), mats.brass, s * .52, .84, .54);
    });
    [[-.44, .4], [.44, .4], [-.44, -.38], [.44, -.38]].forEach(([x, z]) => add(lathe([[0, 0], [.03, 0], [.035, .03], [.026, .08], [.05, .15], [.05, .22], [0, .22]], 12), mats.woodDark, x, 0, z));
    add(pad(.4, .38, .15, .06, .07), mats.pillow, -.14, .83, -.04, -.35, .15, .12);
    // a knitted blanket over the arm
    const cl = new THREE.PlaneGeometry(.55, 1.0, 8, 20), P = cl.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) + .5, a = Math.min(1, Math.max(0, (y - .32) / .36)) * Math.PI, wob = Math.sin(x * 22) * .008; let X, Y; if (y < .32) { X = .135; Y = -(.32 - y); } else if (y < .68) { X = Math.cos(a) * .135; Y = Math.sin(a) * .135; } else { X = -.135; Y = -(y - .68) * .5; } P.setXYZ(i, X + wob, Y, x); } cl.computeVertexNormals(); add(cl, mats.knit, .52, .84, .08);
    return g;
  }

  function sleepingCat() {
    const g = new THREE.Group(), ball = (r, x, y, z, sx, sy, sz, m = mats.cat, rz = 0) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.rotation.z = rz; b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    const cushion = new THREE.Mesh(lathe([[0, 0], [.34, 0], [.42, .035], [.43, .07], [.38, .115], [.2, .095], [0, .09]], 32), mats.pillow); cushion.castShadow = cushion.receiveShadow = true; g.add(cushion);
    ball(.2, -.02, .2, -.02, 1.4, .72, 1.05); ball(.15, -.18, .2, .02, 1, .9, 1.15); ball(.13, .1, .2, -.04, 1.1, .9, 1.1);
    const head = new THREE.Group(); head.position.set(.2, .2, .13); head.rotation.set(.15, .35, -.16); g.add(head);
    const hb = (r, x, y, z, sx, sy, sz, m) => { const b = ball(r, 0, 0, 0, sx, sy, sz, m); g.remove(b); b.position.set(x, y, z); head.add(b); };
    hb(.105, 0, 0, 0, 1.12, .92, 1, mats.cat); hb(.045, -.024, -.03, .086, 1, .72, .8, mats.catLight); hb(.045, .024, -.03, .086, 1, .72, .8, mats.catLight); hb(.012, 0, -.012, .122, 1.3, .8, .8, mats.nose);
    [-1, 1].forEach(s => {
      const e = new THREE.Mesh(new THREE.ConeGeometry(.042, .085, 14), mats.cat); e.scale.z = .5; e.position.set(s * .066, .1, 0); e.rotation.z = -s * .3; e.castShadow = true; head.add(e);
      const inn = new THREE.Mesh(new THREE.ConeGeometry(.024, .055, 10), mats.nose); inn.scale.z = .3; inn.position.set(s * .066, .092, .016); inn.rotation.z = -s * .3; head.add(inn);
      const eye = new THREE.Mesh(new THREE.TorusGeometry(.019, .0042, 6, 12, Math.PI), mats.ink); eye.rotation.z = Math.PI; eye.position.set(s * .045, .02, .097); eye.rotation.y = s * .35; head.add(eye);
    });
    ball(.045, .1, .13, .2, 1.7, .65, .9, mats.catLight);
    const path = new THREE.CatmullRomCurve3([[-.28, .16, -.1], [-.36, .14, .06], [-.28, .135, .22], [-.1, .13, .27], [.04, .135, .26]].map(p => new THREE.Vector3(...p))); const tail = new THREE.Mesh(new THREE.TubeGeometry(path, 30, .038, 12), mats.cat); tail.castShadow = true; g.add(tail); ball(.039, .045, .135, .26, 1.3, 1, 1, mats.catLight);
    return g;
  }

  // Little things that keep a half-empty shelf company
  H.prop = (B, kind, M, x, y) => {
    const m = (dx, dy, dz, ry = 0) => on(M, at(x + dx, y + dy, .26 + dz, ry));
    if (kind === 0) { B.brass.add(lathe([[0, 0], [.09, 0], [.085, .02], [.02, .035], [.018, .07], [0, .07]]), m(0, 0, 0)); B.globe.add(new THREE.SphereGeometry(.125, 28, 20), m(0, .2, 0, 1)); const r = new THREE.TorusGeometry(.142, .007, 8, 36); r.rotateZ(.4); B.brass.add(r, m(0, .2, 0)); }
    if (kind === 1) B.blue.add(lathe([[0, 0], [.055, 0], [.06, .02], [.1, .1], [.105, .16], [.07, .24], [.04, .28], [.045, .31], [.06, .33], [.05, .33], [.03, .3]], 28), m(0, 0, 0));
    if (kind === 2) { B.clay.add(lathe([[0, 0], [.065, 0], [.085, .12], [.095, .12], [.095, .15], [.08, .15], [.075, .13], [0, .13]], 22), m(0, 0, 0)); const r = T.rng(x * 99 | 0); for (let i = 0; i < 22; i++) { const l = new THREE.SphereGeometry(.05, 8, 6); l.scale(.45, 1.5, .14); l.translate(0, .07, 0); l.rotateX(.25 + r() * 1.1); l.rotateY(i * 2.4); B.leaf.add(l, m(0, .13 + r() * .07, 0)); } }
    if (kind === 3) { B.brass.add(cyl(.075, .075, .018, 20), m(0, .01, 0)).add(cyl(.075, .075, .018, 20), m(0, .29, 0)); [0, 1, 2].forEach(k => B.brass.add(cyl(.006, .006, .28, 6), m(Math.cos(k * 2.1) * .062, .15, Math.sin(k * 2.1) * .062))); B.glass.add(lathe([[.012, .14], [.05, .19], [.052, .24], [.03, .27]], 18), m(0, .01, 0)).add(lathe([[.03, .01], [.052, .04], [.05, .09], [.012, .14]], 18), m(0, .01, 0)); B.pillow.add(new THREE.ConeGeometry(.044, .06, 16), m(0, .05, 0)); }
  };
  H.propBatches = () => Object.fromEntries(['brass', 'globe', 'blue', 'clay', 'leaf', 'glass', 'pillow'].map(k => [k, new Batch()]));

  /* ---------- the whole hall ---------- */
  H.build = nb => {
    const hall = new THREE.Group(), out = { group: hall, bays: [], hits: [] }, D = out.depth = FIRST - PITCH / 2 + nb * PITCH + 3;
    const B = { trim: new Batch(), wood: new Batch(true), woodDark: new Batch(true), iron: new Batch(), brass: new Batch(), wax: new Batch(), china: new Batch(), page: new Batch(), velvetLight: new Batch(), ao: new Batch(), soil: new Batch(), clay: new Batch(), wicker: new Batch(), blue: new Batch(), globe: new Batch() }, flames = [];
    const { trim, wood, woodDark: dark, iron, brass, wax } = B;
    const candle = (x, y, z, h = .16) => { wax.add(lathe([[0, 0], [.036, 0], [.031, .02], [.03, h * .5], [.034, h * .62], [.029, h * .75], [.031, h], [.02, h - .008], [0, h - .012]], 12), at(x, y, z)); iron.add(cyl(.003, .003, .03, 4), at(x, y + h, z)); flames.push([x, y + h + .085, z]); };
    const basic = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); hall.add(m); return m; };
    const recv = m => { m.receiveShadow = true; hall.add(m); return m; };

    // shell
    const V = vaultPoints(16), uv = [], pos = [], idx = []; let run = 0; const segs = Math.ceil(D / 1.5);
    V.forEach(([x, y], i) => { if (i) run += Math.hypot(x - V[i - 1][0], y - V[i - 1][1]); for (let s = 0; s <= segs; s++) { pos.push(x, y, D * s / segs); uv.push(D * s / segs, run); } });
    for (let i = 0; i < V.length - 1; i++) for (let s = 0; s < segs; s++) { const a = i * (segs + 1) + s, b = a + segs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); vg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); vg.setIndex(idx); vg.computeVertexNormals(); recv(new THREE.Mesh(vg, mats.stone));
    [-1, 1].forEach(s => { const g = new THREE.PlaneGeometry(D, SPRING), U = g.attributes.uv; for (let k = 0; k < 4; k++) U.setXY(k, U.getX(k) * D, U.getY(k) * SPRING); const m = recv(new THREE.Mesh(g, mats.stone)); m.position.set(s * HALF, SPRING / 2, D / 2); m.rotation.y = -s * Math.PI / 2; });
    const wallShape = new THREE.Shape([[-HALF, 0], ...V, [HALF, 0]].map(p => new THREE.Vector2(...p))); wallShape.holes.push(lancet(new THREE.Path(), 0, 0, 768, 1024)); recv(new THREE.Mesh(new THREE.ShapeGeometry(wallShape), mats.stone));
    { // the entrance end: a wall, tall doors, two torches, a tapestry above
      const w = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-HALF, 0], ...V, [HALF, 0]].map(p => new THREE.Vector2(...p)))), mats.stone); w.position.z = D - .01; recv(w); const z = D - .12, dr = new THREE.Shape(); dr.moveTo(-1.5, 0); dr.lineTo(-1.5, 2.6); dr.quadraticCurveTo(-1.4, 4.0, 0, 4.7); dr.quadraticCurveTo(1.4, 4.0, 1.5, 2.6); dr.lineTo(1.5, 0); dr.closePath(); wood.add(new THREE.ExtrudeGeometry(dr, { depth: .1, bevelEnabled: false, curveSegments: 16 }), at(0, 0, z - .1)); for (let i = -4; i <= 4; i++) dark.box(.025, 3.4, .03, i * .33, 1.7, z - .12); [.7, 2.3].forEach(y => iron.box(2.9, .13, .04, 0, y, z - .13)); [-.2, .2].forEach(x => { const t = new THREE.TorusGeometry(.13, .02, 8, 24); iron.add(t, at(x, 1.5, z - .17)); });
      const p = dr.getPoints(18); for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (Math.abs(a.y) + Math.abs(b.y) < .01) continue; const l = a.distanceTo(b), n = Math.atan2(b.y - a.y, b.x - a.x); trim.add(new THREE.BoxGeometry(l * 1.04, .34, .3), new THREE.Matrix4().makeRotationZ(n).setPosition((a.x + b.x) / 2 * 1.08, (a.y + b.y) / 2 * 1.03, z)); } [-2.3, 2.3].forEach(x => { iron.box(.05, .5, .2, x, 2.5, z); candle(x, 2.76, z - .16, .22); }); }
    const fg = new THREE.PlaneGeometry(HALF * 2, D), fu = fg.attributes.uv; for (let k = 0; k < 4; k++) fu.setXY(k, fu.getX(k) * HALF * 2, fu.getY(k) * D); const fl = recv(new THREE.Mesh(fg, mats.floor)); fl.rotation.x = -Math.PI / 2; fl.position.z = D / 2;

    // ribs and columns
    const up = new THREE.Vector3(0, 1, 0), beam = (a, b, r) => { const A = new THREE.Vector3(...a), C = new THREE.Vector3(...b), len = A.distanceTo(C), q = new THREE.Quaternion().setFromUnitVectors(up, C.clone().sub(A).normalize()); const g = cyl(r, r, len * 1.04, 8), U = g.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) * .7, U.getY(k) * len); trim.add(g, new THREE.Matrix4().compose(A.add(C).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1))); };
    const pull = ([x, y], k) => [x * k, SPRING + (y - SPRING) * k];
    for (let c = 0; c <= nb; c++) {
      const z = FIRST - PITCH / 2 + c * PITCH, m = V.length - 1;
      for (let i = 0; i < m; i++) {
        const a = pull(V[i], .975), b = pull(V[i + 1], .975); beam([a[0], a[1], z], [b[0], b[1], z], .17); [-.17, .17].forEach(o => beam([a[0] * 1.012, a[1], z + o], [b[0] * 1.012, b[1], z + o], .07));
        if (c < nb) { const p = pull(V[i], .985), q = pull(V[i + 1], .985); beam([p[0], p[1], z + PITCH * i / m], [q[0], q[1], z + PITCH * (i + 1) / m], .085); beam([p[0], p[1], z + PITCH * (1 - i / m)], [q[0], q[1], z + PITCH * (1 - (i + 1) / m)], .085); }
      }
      [-1, 1].forEach(s => {
        const x = s * (HALF - .28); // a cluster of shafts with turned base and carved cap
        [[0, .15], [.13, .075], [-.13, .075]].forEach(([dz, r]) => { const g = cyl(r, r, SPRING - .9, 14), U = g.attributes.uv; for (let k = 0; k < U.count; k++) U.setY(k, U.getY(k) * 5); trim.add(g, at(x - (dz ? s * .08 : 0), SPRING / 2, z + dz)); });
        trim.box(.6, .3, .5, x, .15, z).add(lathe([[.27, 0], [.27, .06], [.22, .1], [.24, .15], [.2, .2], [.17, .24]], 16), at(x, .3, z)); trim.add(lathe([[.16, 0], [.2, .04], [.17, .08], [.19, .2], [.27, .34], [.28, .38]], 16), at(x, SPRING - .62, z)); trim.box(.62, .16, .54, x, SPRING - .16, z);
        const sx = s * (HALF - .78); iron.box(.3, .025, .03, s * (HALF - .62), 2.72, z).box(.03, .26, .03, s * (HALF - .49), 2.66, z); const cu = new THREE.TorusGeometry(.07, .01, 6, 14, 4.2); iron.add(cu, at(s * (HALF - .6), 2.63, z)); brass.add(lathe([[0, 0], [.03, .005], [.07, .035], [.075, .05], [.03, .045], [0, .045]]), at(sx, 2.73, z)); candle(sx, 2.77, z, .2);
        if (c) { const bg = new THREE.PlaneGeometry(.46, 1.15, 10, 4), P = bg.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 22 + c) * .018 * (1 - P.getY(i))); bg.computeVertexNormals(); const b = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: tex(T.banner((c + (s > 0)) % 2 ? '#07624e' : '#073f34', c)), alphaTest: .5, side: THREE.DoubleSide, roughness: .9 })); b.userData.own = true; b.castShadow = true; b.position.set(s * (HALF - .58), 4.2, z); b.rotation.y = -s * Math.PI / 2; hall.add(b); const rod = cyl(.014, .014, .56, 8); rod.rotateX(Math.PI / 2); brass.add(rod, at(s * (HALF - .58), 4.78, z)); }
      });
    }

    // bookcases with a carved gothic arch at the top
    const arch = () => { const w = BAYW / 2 - .03, s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, .78); s.lineTo(w, .78); s.lineTo(w, 0); s.lineTo(w - .06, 0); s.bezierCurveTo(w - .08, .36, w * .45, .52, 0, .7); s.bezierCurveTo(-w * .45, .52, -w + .08, .36, -w + .06, 0); s.closePath(); [-1, 1].forEach(k => { const h = new THREE.Path(); h.absarc(k * (w - .24), .57, .085, 0, Math.PI * 2, true); s.holes.push(h); }); return new THREE.ExtrudeGeometry(s, { depth: .03, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 14 }); };
    const bookcase = M => {
      dark.box(BAYW, 5.35, .05, 0, 2.7, .03, M);
      wood.box(.08, 5.4, .48, -BAYW / 2, 2.7, .24, M).box(.08, 5.4, .48, BAYW / 2, 2.7, .24, M);
      wood.box(BAYW + .18, .1, .58, 0, .05, .29, M).box(BAYW, .46, .44, 0, .32, .22, M).box(BAYW + .12, .045, .58, 0, .575, .29, M);
      [-.86, 0, .86].forEach(x => { dark.box(.78, .36, .02, x, .32, .445, M); wood.box(.7, .28, .025, x, .32, .452, M).box(.56, .16, .025, x, .32, .468, M); brass.add(new THREE.SphereGeometry(.026, 12, 8), on(M, at(x, .32, .5))); });
      for (let r = 1; r < ROWS; r++) { wood.box(BAYW - .06, .04, .45, 0, rowY(r) - .02, .24, M); B.ao.add(new THREE.PlaneGeometry(BAYW - .08, ROWH - .04), on(M, at(0, rowY(r - 1) + ROWH / 2 - .02, .062))); const e = cyl(.02, .02, BAYW - .06, 8); e.rotateZ(Math.PI / 2); wood.add(e, on(M, at(0, rowY(r) - .02, .465))); }
      wood.add(arch(), on(M, at(0, 4.6, .465)));
      wood.box(BAYW + .14, .1, .56, 0, 5.4, .28, M).box(BAYW + .22, .06, .63, 0, 5.48, .315, M).box(BAYW + .3, .05, .69, 0, 5.535, .345, M);
      [-1, 1].forEach(s => { const x = s * BAYW / 2; wood.add(cyl(.052, .052, 4.5, 14), on(M, at(x, 2.95, .5))).box(.15, .14, .12, x, .67, .5, M).box(.15, .14, .12, x, 5.27, .5, M); [.76, 2.9, 5.18].forEach(y => brass.add(lathe([[.05, 0], [.066, .012], [.066, .03], [.05, .042]], 14), on(M, at(x, y, .5)))); wood.add(lathe([[0, 0], [.06, 0], [.03, .03], [.065, .09], [.05, .14], [.015, .19], [0, .22]], 14), on(M, at(x, 5.56, .4))); });
    };
    const addBay = (kind, i, place, n = i) => { const f = H.frame(kind, i); bookcase(f.M); out.bays.push({ ...f, kind: place === 'arc' ? 'A' : kind, i: n, place }); };
    for (let i = 0; i < nb; i++) { addBay('L', i, 'read'); if (i) addBay('R', i, 'want', i - 1); else addBay('R', 0, 'arc'); } addBay('F', 0, 'fav'); addBay('N', 0, 'next');

    // fireplace
    [-1, 1].forEach(s => { trim.box(.52, .2, 1.0, s * 1.2, .1, .5).box(.42, 1.25, .86, s * 1.22, .72, .43); [.62, .9].forEach((z, i) => trim.add(cyl(.075, .075, 1.0, 14), at(s * (1.06 + i * .24), .74, .9))); trim.box(.56, .16, 1.04, s * 1.2, 1.3, .52); });
    { const w = 1.45, s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, .62); s.lineTo(w, .62); s.lineTo(w, 0); s.lineTo(.95, 0); s.bezierCurveTo(.85, .24, .4, .3, 0, .38); s.bezierCurveTo(-.4, .3, -.85, .24, -.95, 0); s.closePath(); trim.add(new THREE.ExtrudeGeometry(s, { depth: .88, bevelThickness: .03, bevelSize: .025, bevelSegments: 3, curveSegments: 14 }), at(0, 1.26, .04)); }
    trim.add(lathe([[0, 0], [.14, .02], [.16, .06], [.1, .1], [0, .12]], 8).rotateX(Math.PI / 2), at(0, 1.77, .96)); trim.box(3.3, .1, 1.7, 0, .05, .85);
    wood.box(3.1, .07, 1.12, 0, 1.92, .56).box(3.3, .06, 1.22, 0, 1.985, .61); [-1.2, -.4, .4, 1.2].forEach(x => wood.box(.1, .12, .1, x, 1.85, 1.02));
    { const g = new THREE.CylinderGeometry(1.0, 1.85, 2.5, 4, 6); g.rotateY(Math.PI / 4); g.scale(1, 1, .55); const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 9, u.getY(k) * 2.5); const f = g.toNonIndexed(); f.computeVertexNormals(); const h = recv(new THREE.Mesh(f, mats.stone)); h.position.set(0, 3.26, .1); h.castShadow = true; trim.box(1.6, .12, .9, 0, 4.52, .3); }
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, .9), mats.soot); box.position.set(0, .85, .47); const sg = box.geometry; sg.setIndex([...sg.index.array].filter((_, i) => !(i >= 24 && i < 30))); recv(box);
    const logs = new Batch(); [[-.27, .24, .5, .3, .11], [.27, .24, .58, -.25, .1], [0, .42, .52, .12, .1], [.05, .23, .34, 0, .09]].forEach(([x, y, z, r, q]) => { const g = cyl(q * .92, q, 1.05, 12); g.rotateZ(Math.PI / 2); logs.add(g, at(x, y, z, r)); }); hall.add(logs.mesh(mats.ember));
    [-.6, .6].forEach(x => { iron.box(.03, .06, .6, x, .16, .55).box(.035, .4, .035, x, .3, .86); brass.add(new THREE.SphereGeometry(.04, 12, 10), at(x, .53, .86)); });
    [[0, .82, .5, 1.5, 1.2, 0], [-.2, .72, .62, 1.05, .95, .3], [.22, .7, .4, 1.1, .95, -.4]].forEach(([x, y, z, w, h, r]) => { const f = basic(new THREE.PlaneGeometry(w, h), mats.fire, x, y, z); f.rotation.y = r; f.renderOrder = 3; });
    { const n = 46, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([(Math.random() - .5) * 1.1, 0, .35 + Math.random() * .4], i * 3); s[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); out.embers = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float s;uniform float t;varying float a;void main(){float k=fract(t*(.16+s*.2)+s*7.);vec3 p=position;p.y=.3+k*1.25;p.x+=sin(k*9.+s*40.)*.07;p.z+=k*.45*s;a=(1.-k)*smoothstep(0.,.1,k);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=(1.+s)*26./-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(3.,1.1,.2)*a*smoothstep(.5,.1,d),1.);}' })); out.embers.material.userData.own = true; out.embers.frustumCulled = false; hall.add(out.embers); }
    [-1.4, -1.2, -1.02, 1.12, 1.34].forEach((x, i) => candle(x, 2.015, .8 + (i % 2) * .12, .12 + (i * 7 % 5) * .035));
    { const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.05, .385), new THREE.MeshStandardMaterial({ map: tex(T.sign(Lib.store.name)), transparent: true, emissive: '#2a1606', roughness: .5 })); plaque.userData.own = true; plaque.position.set(0, 2.5, 1.04); hall.add(plaque); out.plaque = plaque; }

    // window, moonlight, and its colours on the floor
    const wc = T.window(), win = basic(new THREE.PlaneGeometry(3.9, 5.2), new THREE.MeshBasicMaterial({ map: tex(T.window(true)), transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 7.35, -.04); win.userData.own = true; win.renderOrder = 2; out.glass = win.material;
    { const s = lancet(new THREE.Shape(), 0, 0, 768, 1024); PANES.forEach(p => s.holes.push(lancet(new THREE.Path(), ...p))); const ro = new THREE.Path(); ro.absarc(0, wy(150), .37, 0, Math.PI * 2, true); s.holes.push(ro); const g = new THREE.ExtrudeGeometry(s, { depth: .3, bevelThickness: .03, bevelSize: .025, bevelSegments: 2, curveSegments: 18 }), U = g.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) * .8, U.getY(k) * .8); trim.add(g, at(0, 0, -.2)); }
    [-1, 1].forEach(s => { trim.add(cyl(.09, .09, 3.7, 12), at(s * 2.0, 6.6, .1)); trim.add(lathe([[.09, 0], [.14, .08], [.15, .13]], 12), at(s * 2.0, 8.42, .1)); }); trim.box(4.4, .16, .4, 0, 4.7, .2);
    { const L = [[-2.0, 8.5], [-1.92, 9.1], [-1.55, 9.6], [-.85, 9.98], [0, 10.2], [.85, 9.98], [1.55, 9.6], [1.92, 9.1], [2.0, 8.5]]; for (let i = 0; i < 8; i++) beam([...L[i], .1], [...L[i + 1], .1], .1); }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1.5, 9, .2, 1.5, 9, .2, -2.3, 0, 8.5, 2.3, 0, 8.5, -1.5, 5.2, .2, 1.5, 5.2, .2, -2, 0, 5.5, 2, 0, 5.5], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7]); hall.add(new THREE.Mesh(g, mats.shaft)); }
    { const s = basic(new THREE.PlaneGeometry(3.6, 4.4), new THREE.MeshBasicMaterial({ map: tex(T.windowPool(wc)), transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending }), 0, .035, 7.6); s.userData.own = true; out.pool = s.material; s.rotation.x = -Math.PI / 2; }

    // rug with fringe
    const rug = recv(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7.0), mats.rug)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .018, 5.5); for (let i = 0; i < 60; i++) [2.0, 9.0].forEach((z, k) => B.page.box(.018, .008, .13, -1.77 + i * .06, .012, z + (k ? .06 : -.06)));
    const shade = (x, z, w, d, y = .024) => { const m = basic(new THREE.PlaneGeometry(w, d), mats.shadow, x, y, z); m.rotation.x = -Math.PI / 2; };
    [-1, 1].forEach(s => shade(s * (HALF - .5), D / 2, 1.6, D * 1.15)); shade(0, .3, 12, 1.6);

    // reading table
    const tx = 2.15, tz = 4.6; shade(tx, tz, 3.2, 1.7);
    { const top = pad(2.6, .98, .08, .06, .025); top.rotateX(-Math.PI / 2); const U = top.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) * .9, U.getY(k) * .9); wood.add(top, at(tx, .8, tz)); }
    wood.box(2.34, .12, .78, tx, .7, tz).box(1.95, .05, .1, tx, .2, tz); brass.add(new THREE.SphereGeometry(.024, 10, 8), at(tx - .5, .7, tz + .4)).add(new THREE.SphereGeometry(.024, 10, 8), at(tx + .5, .7, tz + .4)); [-.5, .5].forEach(x => wood.box(.7, .08, .02, tx + x, .7, tz + .39));
    [-1.02, 1.02].forEach(x => { [-.3, .3].forEach(z => wood.add(lathe([[0, 0], [.05, 0], [.055, .05], [.035, .08], [.05, .14], [.032, .2], [.055, .32], [.06, .42], [.03, .5], [.05, .54], [.05, .66], [0, .66]], 14), at(tx + x, 0, tz + z))); wood.box(.07, .06, .6, tx + x, .2, tz); });
    // the bench that holds her monthly stacks
    const bx = -.72, bz = 5.75, bt = .42; shade(bx, bz, 2.6, 1.3);
    { const top = pad(1.92, .62, .07, .05, .022); top.rotateX(-Math.PI / 2); const U = top.attributes.uv; for (let k = 0; k < U.count; k++) U.setXY(k, U.getX(k) * .9, U.getY(k) * .9); wood.add(top, at(bx, bt - .035, bz)); wood.box(1.7, .13, .05, bx, .31, bz + .22).box(1.7, .13, .05, bx, .31, bz - .22).box(1.5, .04, .05, bx, .12, bz); [-.8, .8].forEach(x => { [-.21, .21].forEach(z => wood.add(lathe([[0, 0], [.035, 0], [.045, .05], [.028, .09], [.045, .17], [.03, .23], [.045, .28], [.045, .36], [0, .36]], 14), at(bx + x, 0, bz + z))); wood.box(.05, .04, .42, bx + x, .12, bz); }); }
    const stick = (x, y, z, h, c) => { brass.add(lathe([[0, 0], [.085, 0], [.09, .012], [.03, .03], [.018, .06], [.03, h * .4], [.016, h * .55], [.024, h * .8], [.06, h - .015], [.062, h], [0, h]], 20), at(x, y, z)); candle(x, y + h, z, c); };
    stick(tx + 1.1, .84, tz - .15, .26, .2); stick(tx - 1.12, .84, tz - .22, .16, .15); stick(tx - .98, .84, tz + .04, .1, .11);
    // an open book and a cup of tea by the chair
    const sx = -3.0, sz = 4.75; shade(sx, sz, 1.1, 1.0); { const g = cyl(.34, .34, .035, 36); wood.add(g, at(sx, .62, sz)); wood.add(lathe([[0, 0], [.05, 0], [.07, .1], [.03, .2], [.055, .36], [.03, .5], [.08, .6], [0, .6]], 16), at(sx, .02, sz)); [0, 1, 2].forEach(k => { const f = cyl(.018, .03, .3, 8); f.rotateX(1.2); f.translate(0, .06, .15); wood.add(f, at(sx, 0, sz, k * 2.094)); }); }
    B.china.add(lathe([[0, 0], [.03, 0], [.075, .012], [.07, .016], [0, .01]], 24), at(sx + .13, .64, sz + .12)).add(lathe([[0, .0], [.025, 0], [.045, .03], [.05, .075], [.046, .075], [.04, .03], [0, .012]], 24), at(sx + .13, .652, sz + .12)); { const h = new THREE.TorusGeometry(.022, .006, 8, 14); B.china.add(h, at(sx + .185, .692, sz + .12)); } dark.add(cyl(.043, .043, .002, 20), at(sx + .13, .712, sz + .12));
    [-1, 1].forEach(s => { const g = new THREE.PlaneGeometry(.17, .24, 8, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + .085; P.setXYZ(i, s * x, .012 + Math.sin(x / .17 * Math.PI) * .018, -P.getY(i)); } g.computeVertexNormals(); B.page.add(g, at(sx - .1, .64, sz - .05, .5)); B.velvetLight.box(.175, .008, .25, s * .088, .644, 0, at(sx - .1, 0, sz - .05, .5)); });

    const chair = armchair(); chair.position.set(-1.95, 0, 4.0); chair.rotation.y = .95; chair.scale.setScalar(1.08); hall.add(chair); shade(-1.95, 4.0, 2.2, 2.0);
    const cat = out.cat = sleepingCat(); cat.position.set(.62, .02, 2.75); cat.rotation.y = -.15; cat.scale.setScalar(1.3); hall.add(cat); shade(.62, 2.75, 1.5, 1.2, .03);

    // greenery: ivy along the bookcases, ferns by the columns, a winter garland on the mantel
    { const L = [], q = T.rng(8), green = ['#2f5f33', '#3d7440', '#274f30', '#5a8a48', '#1f4a34'], v = new THREE.Vector3(), leaf = (x, y, z, s, ry) => L.push([x, y, z, s * (.75 + q() * .6), .35 + q() * .7 - .3, ry + (q() - .5) * 1.7, (q() - .5) * 1.3, green[q() * 5 | 0]]);
      out.bays.forEach(b => { const ry = Math.atan2(b.n.x, b.n.z), put = (lx, y, lz, s) => { v.copy(b.o).addScaledVector(b.r, lx).addScaledVector(b.n, lz); leaf(v.x, y, v.z, s, ry); };
        for (let i = 0; i < 66; i++) put((q() - .5) * 2.75, 5.6 + q() * .12, .62 + q() * .14, .085);
        [-1.3, 1.3].forEach(e => { for (let k = 0; k < 2; k++) { const len = .5 + q() * 1.5, ph = q() * 9; for (let d = 0; d < len; d += .055) put(e + Math.sin(d * 5 + ph) * .05 + (q() - .5) * .07, 5.58 - d, .6 - Math.min(.02, d) + q() * .05, .085 - d * .018); } }); [-.7, .1, .75].forEach(e => { const len = .12 + q() * .3; for (let d = 0; d < len; d += .05) put(e + (q() - .5) * .08, 5.56 - d, .7, .075); }); });
      for (let c = 1; c <= nb; c++) [-1, 1].forEach(s => { if ((c + (s > 0)) % 2) return; const x = s * (HALF - .82), z = FIRST - PITCH / 2 + c * PITCH; B.clay.add(lathe([[0, 0], [.15, 0], [.21, .3], [.24, .3], [.24, .37], [.2, .37], [.19, .33], [0, .33]], 26), at(x, .02, z)); B.soil.add(new THREE.CylinderGeometry(.19, .19, .02, 20), at(x, .345, z)); shade(x, z, .95, .95, .028);
        for (let f = 0; f < 17; f++) { const a = f * 2.4, bend = .55 + q() * .55, len = .55 + q() * .4; for (let k = 2; k < 12; k++) { const t = k / 12, rr = Math.sin(t * bend * 1.6) * len * .55, yy = .36 + Math.sin(t * 1.9) * len * .78; [-1, 1].forEach(w => L.push([x + Math.sin(a) * rr, yy, z + Math.cos(a) * rr, .15 * (1.1 - t * .75), 1.2 + t * .7, a + w * 1.15, w * .3, green[(f + k) % 4]])); } } });
      if (Lib.outside.season() === 'winter') { for (let i = 0; i < 620; i++) { const x = (q() - .5) * 3.3, dip = .1 * Math.abs(Math.sin(x * 2.9)); L.push([x, 2.03 - dip + (q() - .5) * .1, 1.2 + q() * .09, .11 + q() * .05, q() * 2.6 - .8, q() * 6.3, q() * 6, ['#1d4a32', '#2a5e3c', '#17402c'][i % 3]]); } for (let i = 0; i < 17; i++) { const x = -1.58 + i * .1975; flames.push([x, 1.99 - .1 * Math.abs(Math.sin(x * 2.9)), 1.3]); } for (let i = 0; i < 22; i++) { const x = (q() - .5) * 3.1; brass.add(new THREE.SphereGeometry(.03, 12, 9), at(x, 1.97 - .1 * Math.abs(Math.sin(x * 2.9)), 1.29)); } }
      hall.add(H.leaves(L, leafGeo(), mats.ivy)); }
    // a big globe, logs for the fire, and books that never made it back to a shelf
    { const x = 3.05, z = 2.5, W = B.woodDark; shade(x, z, 1.2, 1.2); const ring = new THREE.TorusGeometry(.37, .025, 10, 44); ring.rotateX(Math.PI / 2); wood.add(ring, at(x, .78, z)); const mer = new THREE.TorusGeometry(.345, .012, 8, 44); mer.rotateZ(.4); brass.add(mer, at(x, .78, z)); B.globe.add(new THREE.SphereGeometry(.315, 40, 28), at(x, .78, z, 2.2)); [0, 1, 2].forEach(k => { const a = k * 2.094 + .4; wood.add(lathe([[0, 0], [.03, 0], [.035, .04], [.02, .1], [.032, .3], [.02, .5], [.034, .68], [.02, .77], [0, .77]], 12), at(x + Math.sin(a) * .36, 0, z + Math.cos(a) * .36)); }); const low = new THREE.TorusGeometry(.3, .016, 8, 36); low.rotateX(Math.PI / 2); wood.add(low, at(x, .2, z)); }
    { const x = -1.32, z = 1.72; B.wicker.add(lathe([[0, 0], [.22, 0], [.27, .12], [.29, .27], [.31, .27], [.31, .31], [.28, .31], [.25, .12], [0, .03]], 26), at(x, .1, z)); [[-.09, .3, 0, .5], [.09, .32, .05, -.3], [0, .42, -.04, .1], [.02, .28, .12, 1.2]].forEach(([a, b, c, ry]) => { const g = cyl(.06, .066, .5, 10); g.rotateZ(Math.PI / 2 - .12); dark.add(g, at(x + a, b, z + c, ry)); }); }
    { const q = T.rng(17), cols = ['velvetLight', 'blue', 'clay', 'woodDark']; [[-3.55, 3.1, 5], [-1.1, 4.95, 3], [3.75, 5.6, 4]].forEach(([x, z, n]) => { shade(x, z, .8, .8); let y = .025; for (let i = 0; i < n; i++) { const t = .05 + q() * .05, ry = q() * 1.2 - .6, m = at(x + (q() - .5) * .05, 0, z + (q() - .5) * .05, ry); B[cols[(i + n) % 4]].box(.34, .012, .46, 0, y + .006, 0, m).box(.34, .012, .46, 0, y + t, 0, m).box(.014, t, .46, -.165, y + t / 2, 0, m); B.page.box(.31, t - .012, .43, .006, y + t / 2, 0, m); y += t + .008; } }); }

    // chandeliers, tall candle stands
    for (let z = 5.2; z < D; z += 6.2) {
      const y = 7.7, g = new THREE.TorusGeometry(.95, .04, 10, 48); g.rotateX(Math.PI / 2); iron.add(g, at(0, y, z)); const g2 = new THREE.TorusGeometry(.5, .025, 8, 32); g2.rotateX(Math.PI / 2); iron.add(g2, at(0, y + .45, z)); iron.add(cyl(.018, .018, 3.2, 6), at(0, y + 2.5, z)); iron.box(1.9, .03, .04, 0, y, z).box(.04, .03, 1.9, 0, y, z); iron.add(lathe([[0, -.16], [.03, -.12], [.09, 0], [.05, .1], [.02, .5], [.05, .6], [0, .95]], 14), at(0, y, z));
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; brass.add(lathe([[0, 0], [.03, .01], [.06, .04], [0, .035]], 12), at(Math.cos(a) * .95, y + .03, z + Math.sin(a) * .95)); candle(Math.cos(a) * .95, y + .06, z + Math.sin(a) * .95, .15); if (k % 2) candle(Math.cos(a) * .5, y + .47, z + Math.sin(a) * .5, .13); }
    }
    [-1, 1].forEach(s => [0, 1, 2].forEach(k => { const x = s * 1.78 + (k - 1) * .13, z = .9 + (k === 1 ? .1 : 0), h = [.8, 1.05, .66][k]; iron.add(cyl(.012, .012, h, 8), at(x, h / 2, z)).add(cyl(.09, .1, .02, 16), at(x, .01, z)); brass.add(lathe([[0, 0], [.05, .02], [.05, .03], [0, .025]], 12), at(x, h, z)); candle(x, h + .025, z, .14); }));

    for (const [k, b] of Object.entries(B)) if (b.p.length) { const m = b.mesh(mats[k]); if (k === 'iron' || k === 'wax' || k === 'ao') m.castShadow = false; hall.add(m); }
    const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(flames.flat(), 3)); hall.add(new THREE.Points(pg, mats.flame), new THREE.Points(pg, mats.halo));

    // where a click walks you over
    const hit = (g, m, place, bay) => { const h = new THREE.Mesh(g, mats.black); h.visible = false; h.applyMatrix4(m); h.userData = { place, bay }; hall.add(h); h.updateMatrixWorld(); out.hits.push(h); };
    out.bays.forEach(b => hit(new THREE.BoxGeometry(BAYW, 5.6, .52), on(b.M, at(0, 2.8, .26)), b.place, b.i)); hit(new THREE.BoxGeometry(2.6, 1.6, 1), at(tx, .8, tz), 'reading'); hit(new THREE.BoxGeometry(2.0, 1.1, .7), at(bx, .55, bz), 'stack');
    hit(new THREE.BoxGeometry(3.7, 5, .3), at(0, 7.3, 0), 'outside');
    const S = (kind, place, i = 0) => { const f = H.frame(kind, i); return { place, o: f.o, r: f.r, n: f.n, face: H.FACE, y0: 1, y1: 4.7, bays: 1, dir: kind === 'L' ? -1 : 1 }; };
    out.stations = { fav: S('F', 'fav'), next: S('N', 'next'), read: S('L', 'read'), want: S('R', 'want', 1), arc: S('R', 'arc'), reading: { place: 'reading', o: new THREE.Vector3(tx, 0, tz), r: new THREE.Vector3(1, 0, 0), n: new THREE.Vector3(0, 0, 1), face: .3, y0: .95, y1: 1.5, bays: 1, dir: 1, table: { x: tx, y: .842, z: tz, look: 1.1, lift: .35, w: [2.7, 1.7] } },
      stack: { place: 'stack', o: new THREE.Vector3(bx, 0, bz), r: new THREE.Vector3(1, 0, 0), n: new THREE.Vector3(0, 0, 1), face: .3, y0: .5, y1: 1.5, bays: 1, dir: 1, table: { x: bx, y: bt, z: bz, look: .78, lift: .3, w: [2.6, 2.0] } } };
    return out;
  };
})();
