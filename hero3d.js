(() => {
  const hero = document.getElementById('hero');
  const cv = document.getElementById('sky');
  if (!hero || !cv || typeof THREE === 'undefined') return;

  const V = THREE;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const C = (h) => new V.Color(h).convertSRGBToLinear();

  // --- Aircraft Geometry ---
  function foil(n, t) {
    const up = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const x = (1 - Math.cos(Math.PI * i / n)) / 2;
      const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
      up.push([x, yt + 0.02 * x * (1 - x)]);
      lo.push([x, -yt + 0.02 * x * (1 - x)]);
    }
    return up.reverse().concat(lo.slice(1));
  }

  function loft(st, t) {
    const f = foil(16, t), m = f.length, pos = [], idx = [];
    st.forEach((s) => f.forEach(([x, y]) => pos.push(s.s, y * s.c, s.le - x * s.c)));
    for (let i = 0; i < st.length - 1; i++) {
      for (let j = 0; j < m - 1; j++) {
        const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    [0, st.length - 1].forEach((i, k) => {
      const base = pos.length / 3, s = st[i];
      pos.push(s.s, 0, s.le - 0.4 * s.c);
      for (let j = 0; j < m - 1; j++) {
        const a = i * m + j;
        k ? idx.push(base, a, a + 1) : idx.push(base, a + 1, a);
      }
    });
    const g = new V.BufferGeometry();
    g.setAttribute('position', new V.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function pod(L, R) {
    const p = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      p.push(new V.Vector2(Math.max(1e-4, R * Math.pow(Math.sin(Math.PI * t), 0.6) * (0.7 + 0.3 * t)), t * L));
    }
    return new V.LatheGeometry(p, 40);
  }

  function wst(s) {
    const a = Math.abs(s);
    if (a <= 0.7) return { s, le: 0.21, c: 0.42 };
    const k = (a - 0.7) / 0.4;
    return { s, le: 0.21 - k * 0.23, c: 0.42 - k * 0.22 };
  }

  function aircraft() {
    const mL = new V.MeshStandardMaterial({ color: C(0xd9d4cc), roughness: 0.55, metalness: 0.05, side: V.DoubleSide });
    const mD = new V.MeshStandardMaterial({ color: C(0x1d1e21), roughness: 0.32, metalness: 0.35, side: V.DoubleSide });
    const mP = new V.MeshStandardMaterial({ color: C(0x8c8e92), roughness: 0.4, metalness: 0.4 });
    const mDisc = new V.MeshBasicMaterial({ color: 0xece6dd, transparent: true, opacity: 0.06, side: V.DoubleSide, depthWrite: false });
    const root = new V.Group(), body = new V.Group();
    root.add(body);
    const add = (g, m) => { const x = new V.Mesh(g, m); body.add(x); return x; };
    add(loft([wst(-1.1), wst(-0.86)], 0.10), mL);
    add(loft([wst(-0.86), wst(-0.7), wst(0.7), wst(0.86)], 0.12), mD);
    add(loft([wst(0.86), wst(1.1)], 0.10), mL);
    const nose = add(pod(0.66, 0.088), mL);
    nose.rotation.x = Math.PI / 2; nose.scale.set(1.3, 1, 0.9); nose.position.set(0, 0.02, -0.22);
    const hump = add(pod(0.46, 0.06), mL);
    hump.rotation.x = Math.PI / 2; hump.scale.set(2.5, 1, 0.8); hump.position.set(0, 0.035, -0.24);
    const tail = new V.Mesh(loft([{ s: -0.3, le: 0.0, c: 0.2 }, { s: 0.3, le: 0.0, c: 0.2 }], 0.12), mD);
    tail.rotation.z = Math.PI / 2; body.add(tail);
    const props = [];
    [[0.5, 0, 0.21, 1], [-0.5, 0, 0.21, -1], [0, 0.3, 0, -1], [0, -0.3, 0, 1]].forEach(([x, y, z, d], i) => {
      const nac = add(new V.CylinderGeometry(0.022, 0.028, 0.14, 20), mD);
      nac.rotation.x = Math.PI / 2; nac.position.set(x, y, z + 0.05);
      if (i < 2) { const py = add(new V.BoxGeometry(0.05, 0.045, 0.17), mL); py.position.set(x, 0.0, z - 0.02); }
      const pr = new V.Group(); pr.position.set(x, y, z + 0.13); pr.userData.d = d;
      for (let k = 0; k < 3; k++) {
        const h = new V.Group(); h.rotation.z = k * 2 * Math.PI / 3;
        const b = new V.Mesh(new V.BoxGeometry(0.022, 0.16, 0.005), mP);
        b.position.y = 0.085; b.rotation.y = 0.38 * d; h.add(b); pr.add(h);
      }
      pr.add(new V.Mesh(new V.SphereGeometry(0.018, 12, 8), mP));
      const disc = new V.Mesh(new V.CircleGeometry(0.168, 48), mDisc);
      pr.add(disc); pr.userData.disc = disc;
      body.add(pr); props.push(pr);
    });
    return { root, body, props };
  }

  function spin(props, dt, rate) {
    props.forEach((p) => {
      p.rotation.z += p.userData.d * rate * dt;
      p.userData.disc.material.opacity = 0.02 + 0.07 * clamp(rate / 40);
    });
  }

  function dotTex(c1, c2) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, c1); g.addColorStop(0.35, c2); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new V.CanvasTexture(c);
  }

  function ridge(w, h, seed, color, fog) {
    const sh = new V.Shape(); sh.moveTo(-w / 2, -60); const n = 180;
    for (let i = 0; i <= n; i++) {
      const t = i / n, xx = -w / 2 + w * t;
      const y = h * (0.55 + 0.25 * Math.sin(t * 9 + seed) + 0.12 * Math.sin(t * 23 + seed * 2) + 0.06 * Math.sin(t * 61 + seed * 3) + 0.03 * Math.sin(t * 140 + seed));
      sh.lineTo(xx, y);
    }
    sh.lineTo(w / 2, -60); sh.lineTo(-w / 2, -60);
    return new V.Mesh(new V.ShapeGeometry(sh), new V.MeshBasicMaterial({ color: C(color), fog }));
  }

  // --- Procedural Campus & Hyde Park Materials ---
  let ANISO = 4, ENV = null;
  const TN = innerWidth < 700 ? 256 : 512;
  function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function tex(c, rx, ry) { const t = new V.CanvasTexture(c); t.encoding = V.sRGBEncoding; t.anisotropy = ANISO; if (rx) { t.wrapS = t.wrapT = V.RepeatWrapping; t.repeat.set(rx, ry || rx); } return t; }
  function rnd(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function arch(x, cx, top, w, h) { x.beginPath(); x.moveTo(cx - w / 2, top + h); x.lineTo(cx - w / 2, top + w / 2); x.arc(cx, top + w / 2, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, top + h); x.closePath(); x.fill(); }
  function hsh(i, j, s) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function vn(x, y, s, p) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (k) => ((k % p) + p) % p; const a = hsh(m(i), m(j), s), b = hsh(m(i + 1), m(j), s), c = hsh(m(i), m(j + 1), s), d = hsh(m(i + 1), m(j + 1), s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fb(x, y, s, base, oct) { let t = 0, a = 0.5, f = base; for (let k = 0; k < oct; k++) { t += a * vn(x * f, y * f, s + k * 7, f); f *= 2; a *= 0.5; } return t; }
  function hx(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function tile(N, fn, str) {
    const [c, x] = cnv(N, N), im = x.createImageData(N, N), d = im.data, H = new Float32Array(N * N);
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) { const o = fn(px / N, 1 - py / N, px, py), k = py * N + px; d[k * 4] = o[0]; d[k * 4 + 1] = o[1]; d[k * 4 + 2] = o[2]; d[k * 4 + 3] = 255; H[k] = o[3]; }
    x.putImageData(im, 0, 0);
    const [c2, x2] = cnv(N, N), im2 = x2.createImageData(N, N), e = im2.data, w = (i) => (i + N) % N;
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) { const dx = (H[py * N + w(px + 1)] - H[py * N + w(px - 1)]) * str, dy = (H[w(py - 1) * N + px] - H[w(py + 1) * N + px]) * str, l = Math.hypot(dx, dy, 1), k = (py * N + px) * 4; e[k] = (-dx / l * 0.5 + 0.5) * 255; e[k + 1] = (-dy / l * 0.5 + 0.5) * 255; e[k + 2] = (1 / l * 0.5 + 0.5) * 255; e[k + 3] = 255; }
    x2.putImageData(im2, 0, 0); const n = new V.CanvasTexture(c2); n.wrapS = n.wrapT = V.RepeatWrapping; n.anisotropy = ANISO;
    return { map: tex(c, 1, 1), normalMap: n };
  }
  const clr = (c, k) => [Math.max(0, Math.min(255, c[0] * k)), Math.max(0, Math.min(255, c[1] * k)), Math.max(0, Math.min(255, c[2] * k))];

  function brickTile(base, mortar, seed) {
    const B = hx(base), M = hx(mortar);
    return tile(TN, (u, v) => {
      const X = u * 9, Y = v * 26, row = Math.floor(Y), fy = Y - row, off = (row % 2) * 0.5, xx = X + off, col = Math.floor(xx), fx = xx - col;
      const mort = fy < 0.14 || fx < 0.045, n = fb(u, v, seed, 16, 3);
      if (mort) return [...clr(M, 0.85 + n * 0.3), 0.15];
      const r = hsh(((col % 9) + 9) % 9, row, seed), k = 0.72 + r * 0.5 + (n - 0.5) * 0.35, burn = r > 0.9 ? 0.7 : 1;
      return [...clr(B, k * burn), 0.75 + n * 0.25];
    }, 2.2);
  }
  function stoneTile(base, seed) {
    const B = hx(base);
    return tile(TN, (u, v) => {
      const X = u * 3, Y = v * 4, row = Math.floor(Y), fy = Y - row, xx = X + (row % 2) * 0.5, col = Math.floor(xx), fx = xx - col;
      const joint = fy < 0.025 || fx < 0.012, n = fb(u, v, seed, 8, 5), sp = hsh(Math.floor(u * 512), Math.floor(v * 512), seed) > 0.985 ? 0.85 : 1;
      const blk = 0.94 + hsh(((col % 3) + 3) % 3, row, seed + 1) * 0.1;
      return joint ? [...clr(B, 0.72), 0.2] : [...clr(B, (0.86 + n * 0.24) * blk * sp), 0.8 + n * 0.2];
    }, 1.6);
  }
  function concreteTile(base, seed) {
    const B = hx(base);
    return tile(TN, (u, v) => {
      const Y = v * 20, b = Math.floor(Y), fy = Y - b, n = fb(u, v, seed, 6, 5), g = fb(u, v, seed + 3, 24, 3);
      const tie = Math.hypot((u * 5) % 1 - 0.5, (v * 5) % 1 - 0.5) < 0.03 ? 0.55 : 1, seam = fy < 0.03 ? 0.86 : 1;
      const k = (0.82 + n * 0.3 + (hsh(b, 0, seed) - 0.5) * 0.08 + (g - 0.5) * 0.12) * tie * seam;
      return [...clr(B, k), 0.6 + g * 0.3 + (fy < 0.03 ? -0.3 : 0)];
    }, 1.4);
  }
  function pavingTile(base, seed) {
    const B = hx(base);
    return tile(TN, (u, v) => {
      const X = u * 4, Y = v * 6, row = Math.floor(Y), fy = Y - row, xx = X + (row % 2) * 0.5, col = Math.floor(xx), fx = xx - col;
      const joint = fy < 0.02 || fx < 0.012, gr = hsh(Math.floor(u * 512), Math.floor(v * 512), seed), sp = gr > 0.93 ? 1.35 : gr < 0.08 ? 0.6 : 1;
      const n = fb(u, v, seed, 8, 4), slab = 0.9 + hsh(((col % 4) + 4) % 4, row, seed + 2) * 0.2;
      return joint ? [...clr(B, 0.45), 0.1] : [...clr(B, (0.85 + n * 0.25) * slab * sp), 0.8];
    }, 1.2);
  }
  function copperTile(seed) {
    return tile(TN, (u, v) => {
      const n = fb(u, v, seed, 6, 5), m = fb(u, v, seed + 5, 3, 3), st = fb(u * 0.25, v, seed + 9, 4, 3), sx = (u * 4) % 1, seam = sx < 0.04;
      const g = [79 + n * 40, 140 + n * 40, 118 + n * 30], dk = [58, 70, 52], t = Math.max(0, Math.min(1, (m - 0.45) * 4));
      let c = [g[0] * (1 - t * 0.6) + dk[0] * t * 0.6, g[1] * (1 - t * 0.6) + dk[1] * t * 0.6, g[2] * (1 - t * 0.6) + dk[2] * t * 0.6];
      c = clr(c, 0.85 + st * 0.3);
      return [...(seam ? clr(c, 1.15) : c), seam ? 1 : 0.5 + n * 0.1];
    }, 2.0);
  }
  function barkTile(seed) {
    const P = [hx('#b9b18e'), hx('#7f7b5c'), hx('#5e5a4b'), hx('#9a9474')];
    return tile(256, (u, v) => {
      const n = fb(u, v * 0.5, seed, 4, 4), m = fb(u, v * 0.5, seed + 11, 8, 3);
      const i = Math.min(3, Math.floor((n * 0.7 + m * 0.6) * 4.2 - 0.6));
      return [...clr(P[Math.max(0, i)], 0.9 + m * 0.2), n];
    }, 2);
  }
  function tmat(T, rep, o) {
    const m = T.map.clone(), n = T.normalMap.clone(); m.needsUpdate = n.needsUpdate = true;
    m.repeat.set(rep[0], rep[1]); n.repeat.copy(m.repeat);
    return new V.MeshStandardMaterial(Object.assign({ map: m, normalMap: n, normalScale: new V.Vector2(0.8, 0.8), roughness: 0.9 }, o || {}));
  }
  function wbox(w, h, d) {
    const g = new V.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + w / 2, y = p.getY(i) + h / 2, z = p.getZ(i) + d / 2;
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z, y);
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x, z);
      else uv.setXY(i, x, y);
    }
    return g;
  }
  function mergeStatic(parent) {
    const by = new Map();
    parent.children.slice().forEach((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
      const g = o.geometry; if (!g.index || !g.attributes.uv) return; o.updateMatrix();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const groups = Array.isArray(o.material) ? g.groups : [{ start: 0, count: g.index.count, materialIndex: 0 }];
      groups.forEach((gr) => {
        const m = mats[gr.materialIndex];
        if (!by.has(m)) by.set(m, { items: [], ro: o.renderOrder });
        by.get(m).items.push([o, gr]);
      });
      parent.remove(o);
    });
    by.forEach(({ items, ro }, mat) => {
      const P = [], N = [], U = [], I = [], nm = new V.Matrix3(), v = new V.Vector3(); let base = 0;
      items.forEach(([o, gr]) => {
        const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index, map = new Map();
        nm.getNormalMatrix(o.matrix);
        for (let k = gr.start; k < gr.start + gr.count; k++) {
          const i = ix.getX(k);
          if (!map.has(i)) {
            map.set(i, base++);
            v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z);
            v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
            U.push(u.getX(i), u.getY(i));
          }
          I.push(map.get(i));
        }
      });
      const G = new V.BufferGeometry();
      G.setAttribute('position', new V.Float32BufferAttribute(P, 3));
      G.setAttribute('normal', new V.Float32BufferAttribute(N, 3));
      G.setAttribute('uv', new V.Float32BufferAttribute(U, 2));
      G.setIndex(I);
      const m = new V.Mesh(G, mat); m.renderOrder = ro; parent.add(m);
    });
  }

  function paneTex(lit, bars) {
    const W = 128, H = 256, [c, x] = cnv(W, H), r = rnd(lit ? 11 : 12);
    if (lit) {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#fff2d6'); g.addColorStop(0.18, '#ffd9a0'); g.addColorStop(0.7, '#c98d55'); g.addColorStop(1, '#6b4429');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(255,250,235,.9)'; x.fillRect(W * 0.15, H * 0.05, W * 0.7, H * 0.03);
      for (let i = 0; i < 5; i++) {
        x.fillStyle = 'rgba(40,24,14,' + (0.3 + r() * 0.4) + ')';
        const w = W * (0.12 + r() * 0.25), h = H * (0.1 + r() * 0.25);
        x.fillRect(r() * W, H - h - H * 0.05 * r(), w, h);
      }
      if (bars > 1) { x.fillStyle = 'rgba(60,40,25,.25)'; for (let y = 0; y < H * 0.5; y += 6) x.fillRect(0, y, W, 2); }
    } else {
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#3a4a58'); g.addColorStop(0.5, '#141a20'); g.addColorStop(1, '#1c252d');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    }
    x.fillStyle = '#2b2622'; x.fillRect(0, 0, W, 7); x.fillRect(0, H - 9, W, 9); x.fillRect(0, 0, 7, H); x.fillRect(W - 7, 0, 7, H);
    if (bars) {
      x.fillRect(W / 2 - 3, 0, 6, H); x.fillRect(0, H * 0.32, W, 5);
      if (bars > 1) { x.fillRect(W / 4 - 2, 0, 4, H * 0.32); x.fillRect(W * 3 / 4 - 2, 0, 4, H * 0.32); }
    }
    return tex(c);
  }

  const PARTS = {};
  function part(key, m4, col) { (PARTS[key] = PARTS[key] || { m: [], c: [] }).m.push(m4); PARTS[key].c.push(col || null); }
  const _o = new V.Object3D();
  function M(x, y, z, ry, sx, sy, sz, rx, rz) { _o.position.set(x, y, z); _o.rotation.set(rx || 0, ry || 0, rz || 0); _o.scale.set(sx, sy, sz); _o.updateMatrix(); return _o.matrix.clone(); }
  function faces(w, d) { return [[0, 1, w, d / 2, 0], [0, -1, w, d / 2, Math.PI], [1, 0, d, w / 2, Math.PI / 2], [-1, 0, d, w / 2, -Math.PI / 2]]; }

  function glaze(cx, cz, w, d, h, o) {
    const r = rnd(o.seed || 5), y0 = o.y0 || 0;
    faces(w, d).forEach(([nx, nz, L, off, ry]) => {
      const tx = -nz, tz = nx, cols = Math.max(1, Math.floor((L - 2 * (o.margin ?? 1.2)) / o.bay)), rows = Math.max(1, Math.floor((h - (o.base ?? 1) - (o.top ?? 1.2)) / o.fl));
      const start = -(cols - 1) * o.bay / 2;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const s = start + i * o.bay, y = y0 + (o.base ?? 1) + j * o.fl + o.fl * 0.5;
        const ou = o.out ?? 0.03, px = cx + nx * (off + ou) + tx * s, pz = cz + nz * (off + ou) + tz * s;
        const lit = r() < o.lit, warm = r() < (o.cool ?? 0.2) ? [0.75, 0.85, 1.0] : [1.0, 0.82 + r() * 0.12, 0.62 + r() * 0.15], k = 0.55 + r() * 0.5;
        part(lit ? (o.bars > 1 ? 'litB' : 'lit') : 'dark', M(px, y, pz, ry, o.ww, o.wh, 1), lit ? warm.map((v) => v * k) : null);
        if (o.sill) part('sill', M(cx + nx * (off + 0.08) + tx * s, y - o.wh / 2 - 0.06, cz + nz * (off + 0.08) + tz * s, ry, o.ww + 0.2, 0.12, 0.18), o.sill);
        if (o.surround) {
          [[-1, 0], [1, 0]].forEach(([a]) => part('sill', M(cx + nx * (off + 0.06) + tx * (s + a * (o.ww / 2 + 0.1)), y, cz + nz * (off + 0.06) + tz * (s + a * (o.ww / 2 + 0.1)), ry, 0.2, o.wh + 0.1, 0.12), o.surround));
          part('sill', M(cx + nx * (off + 0.08) + tx * s, y + o.wh / 2 + 0.2, cz + nz * (off + 0.08) + tz * s, ry, o.ww + 0.5, 0.4, 0.16), o.surround);
        }
      }
    });
  }
  function fins(cx, cz, w, d, h, every, fw, depth, col, y0) {
    faces(w, d).forEach(([nx, nz, L, off, ry]) => {
      const tx = -nz, tz = nx, n = Math.floor(L / every);
      for (let i = 0; i <= n; i++) { const s = -L / 2 + i * L / n; part('sill', M(cx + nx * (off + depth / 2) + tx * s, (y0 || 0) + h / 2, cz + nz * (off + depth / 2) + tz * s, ry, fw, h, depth), col); }
    });
  }
  function bands(cx, cz, w, d, ys, bh, depth, col) {
    ys.forEach((y) => faces(w, d).forEach(([nx, nz, L, off, ry]) => part('sill', M(cx + nx * (off + depth / 2), y, cz + nz * (off + depth / 2), ry, L + 2 * depth, bh, depth), col)));
  }
  function archTex() {
    const W = 128, H = 256, [c, x] = cnv(W, H);
    x.fillStyle = '#d7cdb9'; arch(x, W / 2, 0, W, H);
    x.fillStyle = '#1a1512'; arch(x, W / 2, 12, W - 24, H - 12);
    x.fillStyle = 'rgba(255,200,140,.10)'; arch(x, W / 2, 40, W - 60, H - 40);
    x.strokeStyle = '#3a2f28'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2, 30); x.lineTo(W / 2, H); x.stroke();
    return tex(c);
  }
  function belfryFace() {
    const W = 256, H = 256, [c, x] = cnv(W, H);
    x.fillStyle = '#d4cab6'; x.fillRect(0, 0, W, H);
    const r = rnd(4); for (let i = 0; i < 2500; i++) { x.fillStyle = 'rgba(80,60,40,' + r() * 0.08 + ')'; x.fillRect(r() * W, r() * H, 2, 2); }
    x.fillStyle = 'rgba(0,0,0,.15)'; for (let y = 0; y < H; y += 16) x.fillRect(0, y, W, 1);
    x.globalCompositeOperation = 'destination-out';[0.29, 0.71].forEach((f) => arch(x, W * f, H * 0.12, W * 0.3, H * 0.88)); x.globalCompositeOperation = 'source-over';
    x.strokeStyle = '#bfb39d'; x.lineWidth = 6;[0.29, 0.71].forEach((f) => { x.beginPath(); x.arc(W * f, H * 0.12 + W * 0.15, W * 0.15 + 3, Math.PI, 0); x.stroke(); });
    return tex(c);
  }
  function louvreTex() {
    const [c, x] = cnv(64, 256); x.fillStyle = '#14100e'; x.fillRect(0, 0, 64, 256);
    for (let y = 4; y < 256; y += 14) { const g = x.createLinearGradient(0, y, 0, y + 10); g.addColorStop(0, '#4a3c30'); g.addColorStop(1, '#1a1410'); x.fillStyle = g; x.fillRect(0, y, 64, 10); }
    return tex(c, 4, 1);
  }
  function octTex() {
    const W = 512, H = 128, [c, x] = cnv(W, H); x.fillStyle = '#d6ccb8'; x.fillRect(0, 0, W, H); x.fillStyle = '#8f4632'; x.fillRect(0, H * 0.82, W, H * 0.08);
    for (let i = 0; i < 8; i++) { x.fillStyle = '#191411'; arch(x, (i + 0.5) * W / 8, H * 0.18, W / 8 * 0.36, H * 0.58); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(i * W / 8, 0, 2, H); }
    return tex(c);
  }

  function towerHQ(T) {
    const g = new V.Group(), Tq = new V.Group(); g.add(Tq);
    const fl = { emissive: C(0xdce6f2), emissiveIntensity: 0.02 };
    const stone = tmat(T.stone, [1 / 2.7, 1 / 1.8], Object.assign({ color: C(0xc2cad6), emissiveMap: null }, fl)); stone.emissiveMap = stone.map;
    const brick = tmat(T.brickRed, [1 / 2.025, 1 / 1.95], Object.assign({}, fl)); brick.emissiveMap = brick.map;
    const cu = tmat(T.copper, [4, 3], { roughness: 0.45, metalness: 0.55, envMap: ENV, envMapIntensity: 0.9, emissive: C(0x16302a), emissiveIntensity: 0.6 });
    const gold = new V.MeshStandardMaterial({ color: C(0xd9a845), roughness: 0.22, metalness: 1, envMap: ENV, envMapIntensity: 1.6, emissive: C(0x5a3c10), emissiveIntensity: 0.5 });
    const dark = new V.MeshStandardMaterial({ color: C(0x15110f), roughness: 1 });
    const archM = new V.MeshStandardMaterial({ map: archTex(), alphaTest: 0.5, roughness: 0.85, color: C(0xc8cfd9), emissive: C(0xdce6f2), emissiveIntensity: 0.02 }); archM.emissiveMap = archM.map;
    const add = (geo, m, x, y, z, ry) => { const o = new V.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; Tq.add(o); return o; };
    add(wbox(10, 56, 10), stone, 0, 28, 0);
    for (let m = 3.2; m < 54; m += 3.6) { add(wbox(10.04, 0.8, 10.04), brick, 0, m + 0.4, 0); add(wbox(10.22, 0.14, 10.22), stone, 0, m + 0.87, 0); }
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => add(wbox(1.3, 56, 1.3), stone, a * 4.7, 28, b * 4.7));
    faces(10, 10).forEach(([nx, nz, L, off, ry]) => {
      const tx = -nz, tz = nx;
      [-1.7, 1.7].forEach((s) => add(wbox(0.6, 56, 0.24), stone, nx * (off + 0.12) + tx * s, 28, nz * (off + 0.12) + tz * s, ry));
      const pane = (s, y, w, h) => add(new V.PlaneGeometry(w, h), archM, nx * (off + 0.02) + tx * s, y, nz * (off + 0.02) + tz * s, ry);
      [10.5, 18, 25.5, 33].forEach((y) => pane(0, y, 1.0, 2.6));
      [-0.85, 0.85].forEach((s) => pane(s, 49.5, 1.3, 7)); pane(0, 44, 2.4, 2.2); pane(0, 3.4, 4.6, 6.8);
    });
    const bal = new V.CylinderGeometry(0.07, 0.1, 0.72, 6), pos = [];
    [20, 38, 56].forEach((y) => {
      add(wbox(11.2, 0.7, 11.2), stone, 0, y - 0.45, 0); add(wbox(12, 0.45, 12), stone, 0, y, 0);
      faces(11.7, 11.7).forEach(([nx, nz, L, off, ry]) => {
        const tx = -nz, tz = nx;
        for (let s = -L / 2 + 0.3; s <= L / 2 - 0.3; s += 0.36) pos.push([nx * off + tx * s, y + 0.6, nz * off + tz * s]);
        add(wbox(L + 0.3, 0.16, 0.32), stone, nx * off, y + 1.03, nz * off, ry);
      });
    });
    const bi = new V.InstancedMesh(bal, stone, pos.length); pos.forEach((p, i) => bi.setMatrixAt(i, M(p[0], p[1], p[2], 0, 1, 1, 1))); Tq.add(bi);
    add(wbox(8.2, 9.6, 8.2), new V.MeshStandardMaterial({ map: louvreTex(), roughness: 1 }), 0, 61.2, 0);
    const bf = new V.MeshStandardMaterial({ map: belfryFace(), alphaTest: 0.5, roughness: 0.9, side: V.DoubleSide, emissive: C(0xffd7a8), emissiveIntensity: 0.13 }); bf.emissiveMap = bf.map;
    faces(9.2, 9.2).forEach(([nx, nz, L, off, ry]) => { add(new V.PlaneGeometry(9.2, 9.6), bf, nx * off, 61.2, nz * off, ry); add(wbox(9.8, 1.3, 0.7), stone, nx * (off + 0.1), 66.6, nz * (off + 0.1), ry); });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => {
      add(new V.CylinderGeometry(1.05, 1.15, 14, 12), stone, a * 4.7, 63, b * 4.7);
      for (let y = 58; y < 70; y += 2.6) add(new V.CylinderGeometry(1.2, 1.2, 0.18, 12), stone, a * 4.7, y, b * 4.7);
      add(new V.SphereGeometry(1.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cu, a * 4.7, 70, b * 4.7);
      add(new V.ConeGeometry(0.2, 1.5, 8), gold, a * 4.7, 71.8, b * 4.7);
    });
    const om = new V.MeshStandardMaterial({ map: octTex(), roughness: 0.9, emissive: C(0xffd7a8), emissiveIntensity: 0.12 }); om.emissiveMap = om.map;
    add(new V.CylinderGeometry(4.0, 4.3, 6, 8), om, 0, 69.7, 0);
    add(new V.CylinderGeometry(4.75, 4.6, 0.6, 8), stone, 0, 72.9, 0);
    const prof = []; for (let i = 0; i <= 28; i++) { const t = i / 28; prof.push(new V.Vector2(Math.max(0.05, 4.5 * Math.pow(Math.cos(t * Math.PI / 2), 0.9) * (1 - 0.12 * t)), t * 8.4)); }
    add(new V.LatheGeometry(prof, 32), cu, 0, 73.2, 0);
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + Math.PI / 8, pts = prof.slice(0, 26).map((p) => new V.Vector3(Math.cos(a) * (p.x + 0.06), p.y + 73.2, Math.sin(a) * (p.x + 0.06)));
      Tq.add(new V.Mesh(new V.TubeGeometry(new V.CatmullRomCurve3(pts), 40, 0.1, 5, false), cu));
    }
    add(new V.CylinderGeometry(1.5, 1.6, 0.35, 16), stone, 0, 81.5, 0);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; add(new V.CylinderGeometry(0.11, 0.11, 2.2, 6), stone, Math.cos(a) * 1.15, 82.8, Math.sin(a) * 1.15); }
    add(new V.CylinderGeometry(0.95, 0.95, 2.2, 12), dark, 0, 82.8, 0); add(new V.CylinderGeometry(1.5, 1.4, 0.3, 16), stone, 0, 84, 0);
    add(new V.SphereGeometry(1.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), cu, 0, 84.1, 0);
    add(new V.SphereGeometry(0.42, 14, 10), gold, 0, 85.8, 0); add(new V.ConeGeometry(0.22, 2.4, 8), gold, 0, 87.2, 0); add(new V.CylinderGeometry(0.08, 0.12, 0.6, 8), gold, 0, 85.25, 0);
    mergeStatic(Tq);
    return g;
  }

  function pip(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
  function segD(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
  function lineD(px, pz, L) { let d = 1e9; for (let i = 1; i < L.length; i++) d = Math.min(d, segD(px, pz, L[i - 1], L[i])); return d; }
  function strip(C, W) { const l = [], r = []; C.forEach((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz); l.push([p[0] - dz / n * W[i], p[1] + dx / n * W[i]]); r.push([p[0] + dz / n * W[i], p[1] - dx / n * W[i]]); }); return l.concat(r.reverse()); }
  function along(L, step, fn) { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / step)); for (let k = 0; k < n; k++) { const t = k / n; fn(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / len, (b[1] - a[1]) / len); } } }

  const PARK = [[-960, -320], [120, -320], [400, -335], [760, -392], [1100, -402], [1580, -460], [1400, -1000], [1130, -1570], [500, -1500], [0, -1435], [-850, -1324], [-960, -1100]];
  const SERP = strip([[152, -712], [300, -705], [450, -690], [650, -650], [850, -605], [1000, -560], [1135, -515]], [45, 55, 60, 60, 55, 45, 28]);
  const LONGW = strip([[152, -712], [130, -820], [95, -950], [55, -1080], [10, -1190], [-30, -1262]], [40, 35, 35, 32, 30, 22]);
  const POND = [-540, -735, 100, 75];
  const inWater = (x, z, m) => pip(SERP, x, z) || pip(LONGW, x, z) || Math.hypot((x - POND[0]) / (POND[2] + (m || 0)), (z - POND[1]) / (POND[3] + (m || 0))) < 1 || (m && (lineD(x, z, [[152, -712], [300, -705], [450, -690], [650, -650], [850, -605], [1000, -560], [1135, -515]]) < 55 + m || lineD(x, z, [[152, -712], [130, -820], [95, -950], [55, -1080], [10, -1190], [-30, -1262]]) < 38 + m));
  const PATHS = [
    [[[300, -385], [1560, -447]], 12, '#6f5d47', 35, true],
    [[[300, -360], [1560, -425]], 9, '#26221f', 0, false],
    [[[125, -322], [140, -650], [150, -712], [175, -770], [260, -1100], [360, -1425]], 10, '#26221f', 30, false],
    [[[175, -655], [450, -628], [700, -588], [950, -528], [1150, -472]], 7, '#5d564b', 30, true],
    [[[360, -1425], [1130, -1545]], 9, '#26221f', 30, false],
    [[[1500, -482], [1330, -1000], [1110, -1525]], 10, '#5d564b', 28, true],
    [[[1540, -462], [1150, -1000]], 6, '#5d564b', 0, false], [[[1540, -462], [700, -1400]], 6, '#5d564b', 0, false], [[[900, -560], [600, -1300]], 6, '#5d564b', 0, false],
    [[[-820, -330], [-820, -1300]], 12, '#5d564b', 30, true],
    [[[-600, -362], [-210, -362]], 5, '#5d564b', 0, false],
    [[[-175, -410], [-160, -1360]], 6, '#5d564b', 30, true],
    [[[-540, -735], [-30, -1262]], 5, '#5d564b', 0, false], [[[-540, -735], [120, -500]], 5, '#5d564b', 0, false], [[[-540, -735], [-820, -1100]], 5, '#5d564b', 0, false],
    [[[-540, -735], [-190, -395]], 5, '#5d564b', 0, false], [[[-540, -735], [-820, -400]], 5, '#5d564b', 0, false]
  ];

  function parkTex() {
    const W = innerWidth < 700 ? 1024 : 2048, H = W / 2, X0 = -1000, Z0 = -1600, SX = W / 2700, SZ = H / 1350, [c, x] = cnv(W, H), im = x.createImageData(W, H), d = im.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = i / W, v = j / H, n = vn(u * 24, v * 12, 61, 24) * 0.6 + vn(u * 110, v * 55, 62, 110) * 0.4, s = hsh(i, j, 63), o = (j * W + i) * 4, k = 0.62 + n * 0.55 + (s - 0.5) * 0.18;
      d[o] = 70 * k; d[o + 1] = 92 * k; d[o + 2] = 46 * k; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); const P = (px, pz) => [(px - X0) * SX, (pz - Z0) * SZ];
    x.lineCap = 'round'; x.lineJoin = 'round';
    PATHS.forEach(([L, w, col]) => { x.strokeStyle = col; x.lineWidth = Math.max(1.5, w * SX); x.beginPath(); L.forEach((p, i) => { const q = P(p[0], p[1]); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.stroke(); });
    x.globalCompositeOperation = 'destination-in'; x.beginPath(); PARK.forEach((p, i) => { const q = P(p[0], p[1]); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.globalCompositeOperation = 'source-over';
    return tex(c);
  }

  function buildLondon(TX) {
    const L = new V.Group(); site.add(L);
    const shapeMesh = (poly, mat, y) => { const sh = new V.Shape(poly.map(([px, pz]) => new V.Vector2(px, -pz))); const m = new V.Mesh(new V.ShapeGeometry(sh), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; L.add(m); return m; };
    const pg = new V.Mesh(new V.PlaneGeometry(2700, 1350), new V.MeshStandardMaterial({ map: parkTex(), alphaTest: 0.5, roughness: 1 })); pg.rotation.x = -Math.PI / 2; pg.position.set(350, 0.03, -925); L.add(pg);
    const wm = new V.MeshStandardMaterial({ color: C(0x0a1216), roughness: 0.06, metalness: 0.9, envMap: ENV, envMapIntensity: 1.4 });
    shapeMesh(SERP, wm, 0.08); shapeMesh(LONGW, wm, 0.08);
    const pond = []; for (let k = 0; k < 48; k++) { const a = k / 48 * 6.283; pond.push([POND[0] + Math.cos(a) * POND[2], POND[1] + Math.sin(a) * POND[3]]); } shapeMesh(pond, wm, 0.08);
    const edgeM = new V.MeshStandardMaterial({ color: C(0x8a8274), roughness: 0.9 });
    [SERP, LONGW, pond].forEach((poly) => { const st = [...poly, poly[0]]; for (let i = 1; i < st.length; i++) { const a = st[i - 1], b = st[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1) continue; const m = new V.Mesh(new V.BoxGeometry(len, 0.4, 1.2), edgeM); m.position.set((a[0] + b[0]) / 2, 0.2, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); L.add(m); } });
    const stone = tmat(TX.stone, [1 / 2.7, 1 / 1.8], { roughness: 0.88 });
    { const a = [128, -662], b = [176, -766], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]); const g = new V.Group(); g.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); g.rotation.y = ry; L.add(g); const dk = new V.Mesh(wbox(len, 1.6, 14), stone); dk.position.y = 4.2; g.add(dk); [-7.2, 7.2].forEach((s) => { const p = new V.Mesh(wbox(len, 1.1, 0.6), stone); p.position.set(0, 5.5, s); g.add(p); }); for (let k = 0; k < 6; k++) { const pr = new V.Mesh(wbox(3, 4, 14), stone); pr.position.set(-len / 2 + k * len / 5, 1.8, 0); g.add(pr); } mergeStatic(g); }
    const gold = new V.MeshStandardMaterial({ color: C(0xd9a845), roughness: 0.25, metalness: 1, envMap: ENV, envMapIntensity: 1.6, emissive: C(0x4a3008), emissiveIntensity: 0.6 });
    { const g = new V.Group(); g.position.set(-173, 0, -389); L.add(g); const add = (geo, m, x, y, z, ry) => { const o = new V.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; g.add(o); }; add(wbox(64, 1.2, 64), stone, 0, 0.6, 0); add(wbox(44, 3, 44), stone, 0, 2.7, 0); add(wbox(22, 4, 22), stone, 0, 6.2, 0); const gran = new V.MeshStandardMaterial({ color: C(0x6a2f2a), roughness: 0.4 }); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => { add(new V.CylinderGeometry(0.7, 0.8, 12, 10), gran, a * 6.5, 14.2, b * 6.5); add(wbox(5, 3, 5), stone, a * 19, 5.5, b * 19); }); add(wbox(16, 4, 16), stone, 0, 22.2, 0); add(new V.ConeGeometry(11.3, 12, 4), new V.MeshStandardMaterial({ color: C(0x3b4a52), roughness: 0.5, metalness: 0.4, envMap: ENV }), 0, 30.2, 0, Math.PI / 4); add(new V.ConeGeometry(2.4, 18, 8), gold, 0, 45.2, 0); add(new V.CylinderGeometry(0.12, 0.12, 3, 6), gold, 0, 55.5, 0); add(wbox(2.6, 3.4, 2.4), gold, 0, 10.9, 0); mergeStatic(g); }
    { const g = new V.Group(); g.position.set(-153, 0, -234); L.add(g); const rb = tmat(TX.brickRed, [245 / 2.025, 26 / 1.95], { roughness: 0.9 }); const drum = new V.Mesh(new V.CylinderGeometry(1, 1, 1, 64, 1, true), rb); drum.scale.set(41.5, 26, 36); drum.position.y = 13; g.add(drum); const fr = new V.Mesh(new V.CylinderGeometry(1, 1, 1, 64, 1, true), new V.MeshStandardMaterial({ color: C(0xb0825a), roughness: 0.8 })); fr.scale.set(41.9, 1.8, 36.4); fr.position.y = 22.5; g.add(fr); const [wc, wx] = cnv(1024, 64); wx.clearRect(0, 0, 1024, 64); for (let k = 0; k < 64; k++) { wx.fillStyle = k % 3 ? '#ffc781' : '#2a2018'; arch(wx, k * 16 + 8, 8, 9, 48); } const wt = tex(wc); const wmat = new V.MeshBasicMaterial({ map: wt, alphaTest: 0.5, side: V.DoubleSide }); const wr = new V.Mesh(new V.CylinderGeometry(1, 1, 1, 64, 1, true), wmat); wr.scale.set(41.7, 5.5, 36.2); wr.position.y = 15; g.add(wr); const dm = new V.Mesh(new V.SphereGeometry(1, 48, 12, 0, 6.283, 0, Math.PI / 2), new V.MeshStandardMaterial({ color: C(0x2a2c30), roughness: 0.3, metalness: 0.7, envMap: ENV, envMapIntensity: 1.2 })); dm.scale.set(40, 14, 34.5); dm.position.y = 26; g.add(dm); const cap = new V.Mesh(new V.CylinderGeometry(4, 4.5, 2.5, 16), new V.MeshBasicMaterial({ color: C(0xffd8a0) })); cap.position.y = 40.3; g.add(cap); const top = new V.Mesh(new V.CylinderGeometry(42.3, 42.3, 0.6, 64), stone); top.scale.set(1, 1, 36.6 / 42.3); top.position.y = 26; g.add(top); }
    { const m = new V.Mesh(wbox(32, 94, 20), tmat(TX.conc, [1 / 3, 1 / 3], { roughness: 0.92 })); m.position.set(763, 47, -322); L.add(m); glaze(763, -322, 32, 20, 94, { bay: 3.2, ww: 2.2, wh: 2, fl: 3.6, lit: 0.35, seed: 71 }); }
    const NT = innerWidth < 700 ? 2400 : 4600, tr = rnd(81), tp = [], okT = (x, z) => pip(PARK, x, z) && !inWater(x, z, 6) && PATHS.every(([L, w]) => lineD(x, z, L) > w / 2 + 4);
    const tree = (x, z, s) => { if (tp.length < NT && okT(x, z)) tp.push([x, z, s]); };
    PATHS.forEach(([Lp, w, , , av]) => { if (av) along(Lp, 14, (x, z, dx, dz) => [-1, 1].forEach((sg) => tree(x - dz * (w / 2 + 6) * sg, z + dx * (w / 2 + 6) * sg, 0.9 + tr() * 0.2))); });
    for (let c = 0; c < 170 && tp.length < NT; c++) { let cx, cz; do { cx = -960 + tr() * 2540; cz = -1570 + tr() * 1250; } while (!pip(PARK, cx, cz)); const n = 6 + tr() * (cx < 120 ? 34 : 22), rad = 25 + tr() * 45; for (let k = 0; k < n; k++) { const a = tr() * 6.283, r = rad * Math.sqrt(tr()); tree(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.8 + tr() * 0.45); } }
    for (let k = 0; k < 4000 && tp.length < NT; k++) tree(-960 + tr() * 2540, -1570 + tr() * 1250, 0.75 + tr() * 0.4);
    const crown = new V.IcosahedronGeometry(1, 1), cm = [], cc = [], tk = []; tp.forEach(([x, z, s]) => { const w = (5 + tr() * 3) * s, h = (5.5 + tr() * 2.5) * s; cm.push(M(x, h + 3.5 * s, z, tr() * 6.3, w, h, w * (0.85 + tr() * 0.3))); tk.push(M(x, 2.2 * s, z, 0, 0.5 * s, 4.4 * s, 0.5 * s)); const g = 0.6 + tr() * 0.6; cc.push(new V.Color().setRGB(0.21 * g + tr() * 0.05, 0.29 * g, 0.15 * g).convertSRGBToLinear()); });
    const im = (geo, mat, ms, cols) => { const m = new V.InstancedMesh(geo, mat, ms.length); ms.forEach((q, i) => { m.setMatrixAt(i, q); if (cols) m.setColorAt(i, cols[i]); }); L.add(m); return m; };
    im(crown, new V.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), cm, cc); im(new V.CylinderGeometry(0.4, 0.6, 1, 4, 1, true), new V.MeshStandardMaterial({ color: C(0x3a3328), roughness: 1 }), tk);
    const NB = innerWidth < 700 ? 2200 : 4200, br = rnd(91), bm = [], bc = [], PAL = ['#5b4436', '#6b5040', '#d2c8b6', '#b9ae9c', '#7a3a2a', '#8d8577', '#4a4038', '#c4b49a'].map((h) => C(h));
    const freeB = (x, z, r) => !(pip(PARK, x, z) || (x > -135 - r && x < 210 + r && z > -145 - r && z < 130 + r) || (x > -215 - r && x < -90 + r && z > -292 - r && z < -176 + r) || (x > 735 - r && x < 792 + r && z > -345 - r && z < -300 + r)) && lineD(x, z, PARK.concat([PARK[0]])) > 8 + r;
    for (let gx = -1800; gx < 2600 && bm.length < NB; gx += 76) for (let gz = -2200; gz < 1400 && bm.length < NB; gz += 72) { const cx = gx + (br() - 0.5) * 14, cz = gz + (br() - 0.5) * 14, ry = (br() - 0.5) * 0.25; const n = 1 + Math.floor(br() * 3); for (let k = 0; k < n; k++) { const w = n === 1 ? 62 : 62 / n - 3, x = cx + (n === 1 ? 0 : (k - (n - 1) / 2) * (62 / n)), d = 54 + br() * 10; if (!freeB(x, cz, Math.max(w, d) / 2)) continue; const h = br() < 0.04 ? 45 + br() * 50 : 16 + br() * 16; bm.push(M(x, 0, cz, ry, w, h, d)); bc.push(PAL[Math.floor(br() * PAL.length)]); } }
    const bg = new V.BoxGeometry(1, 1, 1); bg.translate(0, 0.5, 0);
    const cmat = new V.MeshStandardMaterial({ roughness: 0.9, envMap: ENV, envMapIntensity: 0.15 }); cmat.extensions = { derivatives: true };
    cmat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWP;\nvarying vec3 vWN;\nvarying vec2 vBid;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);vBid=instanceMatrix[3].xz;');
      sh.fragmentShader = 'varying vec3 vWP;\nvarying vec3 vWN;\nvarying vec2 vBid;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(abs(vWN.y)<0.5){vec2 cl=vec2(dot(vWP.xz,vec2(-vWN.z,vWN.x))/3.3,(vWP.y-0.4)/3.4);vec2 f=fract(cl),id=floor(cl);
          float win=step(0.22,f.x)*step(f.x,0.78)*step(0.3,f.y)*step(f.y,0.82);float hh=fract(sin(dot(id+vBid*0.37,vec2(12.9898,78.233)))*43758.5453);
          float lit=win*step(0.58,hh);float fw=clamp((fwidth(cl.x)+fwidth(cl.y))*1.5-0.3,0.0,1.0);win=mix(win,0.3,fw);lit=mix(lit,0.12,fw);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.02,0.022,0.026),win*0.85);
          totalEmissiveRadiance+=lit*mix(vec3(1.0,0.6,0.28),vec3(0.7,0.82,1.0),step(0.9,hh))*(0.5+0.7*fract(hh*7.0))*0.6;}
        else diffuseColor.rgb*=0.3;`);
    };
    im(bg, cmat, bm, bc);
    const lp = [], lr = rnd(95), addL = (x, z, y) => { lp.push(x, y || 4, z); if (inWater(x, z, 22)) lp.push(x, -(y || 4) + 0.16, z); };
    PATHS.forEach(([Lp, w, , step]) => { if (step) along(Lp, step, (x, z, dx, dz) => addL(x - dz * (w / 2 + 1.5), z + dx * (w / 2 + 1.5))); });
    along([[-960, -302], [120, -302], [400, -317], [760, -372], [1100, -382], [1585, -440]], 24, (x, z) => addL(x, z, 5));
    along([[1600, -470], [1420, -1000], [1150, -1590]], 24, (x, z) => addL(x, z, 5)); along([[1130, -1592], [500, -1520], [0, -1455], [-850, -1344]], 26, (x, z) => addL(x, z, 5));
    for (let gx = -1500; gx < 2300; gx += 88) for (let gz = -1900; gz < 800; gz += 84) { const x = gx + 44, z = gz + 42; if (!freeB(x, z, 0)) continue; if (lr() < 0.7) lp.push(x + (lr() - 0.5) * 60, 4.5, z); if (lr() < 0.7) lp.push(x, 4.5, z + (lr() - 0.5) * 60); }
    const lg = new V.BufferGeometry(); lg.setAttribute('position', new V.Float32BufferAttribute(lp, 3));
    const pts = new V.Points(lg, new V.PointsMaterial({ size: 3.2, map: dotTex('rgba(255,236,200,1)', 'rgba(255,160,80,.55)'), color: C(0xffd9a8), transparent: true, depthWrite: false, blending: V.AdditiveBlending })); pts.frustumCulled = false; L.add(pts);
    mergeStatic(L);
  }

  function leafTex() {
    const W = 256, [c, x] = cnv(W, W), r = rnd(21); x.clearRect(0, 0, W, W);
    for (let i = 0; i < 34; i++) {
      const cx = 24 + r() * 208, cy = 24 + r() * 208, s = 14 + r() * 16, a = r() * 6.28, g = 150 + r() * 80;
      x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = 'rgb(' + (g * 0.85 | 0) + ',' + (g | 0) + ',' + (g * 0.7 | 0) + ')';
      for (let k = 0; k < 5; k++) { const b = (k - 2) * 0.55; x.beginPath(); x.ellipse(Math.sin(b) * s * 0.45, -Math.cos(b) * s * 0.45, s * 0.32, s * 0.5, b, 0, 6.28); x.fill(); }
      x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, s * 0.6); x.lineTo(0, -s * 0.7); x.stroke(); x.restore();
    }
    return tex(c);
  }
  function aoTex(round) {
    const N = 128, [c, x] = cnv(N, N), im = x.createImageData(N, N), d = im.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = Math.abs(i / N - 0.5), v = Math.abs(j / N - 0.5);
      const e = round ? Math.hypot(u, v) / 0.5 : Math.hypot(Math.max(0, u - 0.3), Math.max(0, v - 0.3)) / 0.2;
      const a = Math.max(0, 1 - e); d[(j * N + i) * 4 + 3] = 255 * a * a * (3 - 2 * a);
    }
    x.putImageData(im, 0, 0); return tex(c);
  }
  function panelTile() {
    const P = ['#1d3f7a', '#24509a', '#183565', '#2e5ca8', '#142b52', '#3a6cb8'].map(hx);
    return tile(256, (u, v) => { const X = u * 4, Y = v * 2, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, g = fx < 0.03 || fy < 0.02; const c = P[Math.floor(hsh(i, j, 31) * 6)]; const n = fb(u, v, 32, 8, 3); return g ? [12, 16, 24, 0] : [...clr(c, 0.9 + n * 0.2), 0.7 + 0.1 * hsh(i, j, 33)]; }, 2);
  }
  function rustTile() { return tile(128, (u, v) => { const n = fb(u, v, 41, 4, 5), m = fb(u, v, 42, 16, 3); return [...clr([122, 58, 30], 0.7 + n * 0.5 + (m - 0.5) * 0.3), n]; }, 1.5); }
  function lion(m) {
    const g = new V.Group(), bx = (w, h, d, x, y, z) => { const b = new V.Mesh(wbox(w, h, d), m); b.position.set(x, y, z); g.add(b); };
    bx(1.6, 1.2, 2.8, 0, 0.6, 0); bx(1.0, 0.7, 2.0, 0, 1.55, -0.1); bx(0.9, 1.0, 0.9, 0, 2.0, 1.0); bx(0.7, 0.5, 0.6, 0, 1.8, 1.6); bx(1.15, 1.15, 0.5, 0, 2.05, 0.75);
    return g;
  }
  function alertFig(m) {
    const g = new V.Group(), bx = (w, h, d, x, y, z, rz = 0) => { const b = new V.Mesh(wbox(w, h, d), m); b.position.set(x, y, z); b.rotation.z = rz; g.add(b); };
    bx(1.1, 2.2, 1.2, -0.7, 1.1, 0.2); bx(1.1, 2.2, 1.2, 0.7, 1.1, -0.2); bx(2.4, 1.4, 2.2, 0, 2.7, 0.1); bx(2.2, 1.6, 1.9, 0, 4.1, -0.2, 0.12); bx(1.2, 1.1, 1.2, 0.2, 5.5, -0.4); bx(0.8, 2.2, 0.9, -1.4, 3.8, 0.6, 0.4); bx(0.8, 2.0, 0.9, 1.4, 3.6, 0.4, -0.5);
    return g;
  }
  function lawnTex2() {
    const W = innerWidth < 700 ? 512 : 1024, H = W, [c, x] = cnv(W, H), im = x.createImageData(W, H), d = im.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = i / W, v = j / H, st = Math.floor(u * 16) % 2 ? 1.07 : 0.93, n = fb(u, v, 51, 12, 4), m = vn(u * 40, v * 40, 52, 40), s = hsh(i, j, 53);
      const ed = Math.min(u, v, 1 - u, 1 - v), wear = ed < 0.015 ? 0.8 : 1, clov = vn(u * 6, v * 6, 54, 6) > 0.68 ? [0.9, 1.08, 0.85] : [1, 1, 1];
      const k = (0.7 + n * 0.45 + (m - 0.5) * 0.25 + (s - 0.5) * 0.22) * st * wear, o = (j * W + i) * 4;
      d[o] = 40 * k * clov[0]; d[o + 1] = 62 * k * clov[1]; d[o + 2] = 30 * k * clov[2]; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const q = W / 1024, L = Math.hypot(W, H), ang = Math.atan2(H, W); x.save(); x.rotate(ang);
    x.fillStyle = '#77716a'; x.fillRect(0, -36 * q, L, 72 * q); const r = rnd(55);
    for (let i = 0; i < 9000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(20,16,14,' + r() * 0.25 + ')' : 'rgba(230,220,205,' + r() * 0.18 + ')'; x.fillRect(r() * L, (-36 + r() * 72) * q, 2, 2); }
    x.fillStyle = 'rgba(25,20,18,.55)'; for (let s = 0; s < L; s += 22 * q) x.fillRect(s, -36 * q, 2, 72 * q); x.fillRect(0, -1, L, 2);
    x.fillStyle = 'rgba(30,26,22,.7)'; x.fillRect(0, -38 * q, L, 3); x.fillRect(0, 35 * q, L, 3); x.restore();
    return tex(c);
  }

  let GU = { uT: { value: 0 }, uWash: { value: new V.Vector3() }, uWashK: { value: 0 } }, siteTick = () => {};

  function buildCampus() {
    site.updateMatrixWorld(true);
    try { ANISO = Math.min(8, R.capabilities.getMaxAnisotropy()); } catch (e) {}
    try {
      const es = new V.Scene(), gm = new V.Mesh(new V.CircleGeometry(39, 32), new V.MeshBasicMaterial({ color: C(0x060f1a) }));
      es.add(new V.Mesh(new V.SphereGeometry(40, 32, 16), skyMat)); gm.rotation.x = -Math.PI / 2; gm.position.y = -2; es.add(gm);
      const pm = new V.PMREMGenerator(R); ENV = pm.fromScene(es, 0.02).texture; pm.dispose();
    } catch (e) { ENV = null; }

    const TX = {
      stone: stoneTile('#d8cfbd', 3), brickRed: brickTile('#8e3c28', '#c9bba6', 4), brickBrown: brickTile('#5b3a2a', '#9d9384', 5), stock: brickTile('#8a6a4a', '#b8ad98', 6),
      conc: concreteTile('#8a8377', 7), pave: pavingTile('#5a544d', 8), copper: copperTile(9), bark: barkTile(10), panel: panelTile(), rust: rustTile()
    };
    const flat = (w, d, mat, x, z, y) => { const m = new V.Mesh(new V.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); site.add(m); return m; };
    flat(240, 120, tmat(TX.pave, [240 / 3.6, 120 / 3.6], { roughness: 0.8, envMap: ENV, envMapIntensity: 0.25 }), 40, 0, 0.05);
    flat(46, 38, new V.MeshStandardMaterial({ map: lawnTex2(), roughness: 1 }), 11, -3, 0.12);
    const kerbM = tmat(TX.stone, [1 / 2.7, 1 / 1.8], { roughness: 0.85 });
    [[46.5, 0.3, 11, -22.1], [46.5, 0.3, 11, 16.1], [0.3, 38, -12.1, -3], [0.3, 38, 34.1, -3]].forEach(([w, d, x, z]) => { const k = new V.Mesh(wbox(w, 0.16, d), kerbM); k.position.set(x, 0.1, z); site.add(k); });
    const aoR = aoTex(false), aoC = aoTex(true);
    const aoM = {}, ao = (w, d, x, z, round, op) => { const k = (round ? 'r' : 'q') + (op || 0.7); const m = flat(w, d, aoM[k] || (aoM[k] = new V.MeshBasicMaterial({ map: round ? aoC : aoR, color: 0, transparent: true, opacity: op || 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), x, z, round ? 0.135 : 0.08); m.renderOrder = 1; return m; };
    const [gc, gx] = cnv(4, 64), gi0 = gx.createImageData(4, 64); for (let j = 0; j < 64; j++) for (let i = 0; i < 4; i++) { const t = j / 63; gi0.data[(j * 4 + i) * 4 + 3] = 255 * (1 - t) * (1 - t); } gx.putImageData(gi0, 0, 0); const gT = tex(gc);
    const skM = new V.MeshBasicMaterial({ map: gT, color: 0, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const skirt = (cx, cz, w, d, sw) => faces(w, d).forEach(([nx, nz, L, off, ry]) => { const m = new V.Mesh(new V.PlaneGeometry(L + sw, sw), skM); m.rotation.set(-Math.PI / 2, ry, 0, 'YXZ'); m.position.set(cx + nx * (off + sw / 2), 0.08, cz + nz * (off + sw / 2)); m.renderOrder = 1; site.add(m); });
    const glowM = new V.MeshBasicMaterial({ color: C(0xffe2b0) });
    for (let k = 0; k <= 12; k++) { const t = k / 12, x = 34 - 46 * t, z = 16 - 38 * t; [-1, 1].forEach((s) => { const d = new V.Mesh(new V.CylinderGeometry(0.09, 0.09, 0.06, 10), glowM); d.position.set(x + s * 1.4 * 0.64, 0.15, z - s * 1.4 * 0.77); site.add(d); }); }
    const QT = towerHQ(TX); QT.position.copy(TS); site.add(QT); skirt(TS.x, TS.z, 10.7, 10.7, 3);
    const stoneM = tmat(TX.stone, [1 / 2.7, 1 / 1.8], { emissive: C(0xffd2a0), emissiveIntensity: 0.1 }); stoneM.emissiveMap = stoneM.map;
    [-4, 4].forEach((s) => { const l = lion(stoneM); l.position.set(TS.x - 8, 0.6, TS.z + s); l.rotation.y = -Math.PI / 2; site.add(l); const p = new V.Mesh(wbox(2.2, 0.6, 3.4), stoneM); p.position.set(TS.x - 8, 0.3, TS.z + s); site.add(p); });
    const AL = alertFig(tmat(TX.rust, [1 / 1.5, 1 / 1.5], { roughness: 0.95, metalness: 0.15 })); AL.position.set(52, 0, 24); AL.rotation.y = 0.4; site.add(AL); ao(6, 6, 52, 24, true, 0.6);

    const COL = { concL: C(0x9a9285), concD: C(0x6f685e), stone: C(0xd9d0be), bronze: C(0x5e4a33), mull: C(0x2c2a28), stucco: C(0xd8d0c2), wood: C(0x5a4030), iron: C(0x1d1a18) };
    const bodyMat = {
      conc: () => tmat(TX.conc, [1 / 3, 1 / 3], { roughness: 0.92 }),
      stone: () => { const m = tmat(TX.stone, [1 / 2.7, 1 / 1.8], { roughness: 0.88, emissive: C(0xffd7a8), emissiveIntensity: 0.05 }); m.emissiveMap = m.map; return m; },
      brickRed: () => tmat(TX.brickRed, [1 / 2.025, 1 / 1.95]), brickBrown: () => tmat(TX.brickBrown, [1 / 2.025, 1 / 1.95]), stock: () => tmat(TX.stock, [1 / 2.025, 1 / 1.95]),
      panel: () => tmat(TX.panel, [1 / 4.8, 1 / 6.8], { roughness: 0.35, metalness: 0.35, envMap: ENV, envMapIntensity: 0.8 }),
      glass: () => new V.MeshStandardMaterial({ color: C(0x161d22), roughness: 0.12, metalness: 0.7, envMap: ENV, envMapIntensity: 1 })
    };
    const BM = {}, roofM = new V.MeshStandardMaterial({ color: C(0x1b1714), roughness: 1 });
    const box = (x0, x1, z0, z1, h, mat, y0) => { const w = x1 - x0, d = z1 - z0, m = new V.Mesh(wbox(w, h, d), [mat, mat, roofM, roofM, mat, mat]); m.position.set((x0 + x1) / 2, (y0 || 0) + h / 2, (z0 + z1) / 2); site.add(m); return m; };
    const B = (x0, x1, z0, z1, h, mat, o) => {
      o = o || {}; const y0 = o.y0 || 0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      box(x0, x1, z0, z1, h, BM[mat] || (BM[mat] = bodyMat[mat]()), y0);
      if (o.g) glaze(cx, cz, w, d, h, Object.assign({ y0 }, o.g));
      if (o.g2) glaze(cx, cz, w, d, h, Object.assign({ y0 }, o.g2));
      if (o.fins) fins(cx, cz, w, d, o.fins[4] || h, o.fins[0], o.fins[1], o.fins[2], o.fins[3], y0 + (o.fins[5] || 0));
      (o.bands || []).forEach((b) => bands(cx, cz, w, d, b[0], b[1], b[2], b[3]));
      if (o.cornice !== false) bands(cx, cz, w, d, [y0 + h - 0.25], 0.5, o.cornice || 0.3, o.coping || COL.concD);
      if (!y0) skirt(cx, cz, w, d, 3.5);
    };
    const floors = (y0, h, fl, off) => { const a = []; for (let y = y0 + fl + (off || 0); y < y0 + h - 0.6; y += fl) a.push(y); return a; };

    B(-58, -24, -34, 14, 20, 'conc', { g: { bay: 2.4, ww: 1.7, wh: 2.6, fl: 4, lit: 0.5, cool: 0.6, seed: 2 }, fins: [1.2, 0.22, 0.5, COL.concL] });
    B(-58, -24, -34, 14, 8, 'glass', { y0: 20, g: { bay: 1.6, ww: 1.5, wh: 3.3, fl: 4, lit: 0.85, cool: 0.8, base: 0.35, top: 0.35, margin: 0.4, seed: 3 }, fins: [1.6, 0.1, 0.3, COL.mull], cornice: 0.4 });
    B(-40, 60, -56, -34, 22, 'conc', { g: { bay: 1.8, ww: 1.7, wh: 1.9, fl: 3.6, lit: 0.4, seed: 4 }, bands: [[floors(0, 22, 3.6, -0.95), 1.1, 0.25, COL.concL]] });
    B(60, 96, -62, -40, 14, 'conc', { g: { bay: 1.8, ww: 1.7, wh: 1.9, fl: 3.6, lit: 0.35, seed: 5 }, bands: [[floors(0, 14, 3.6, -0.95), 1.1, 0.25, COL.concL]] });
    B(100, 132, -34, -2, 30, 'panel', { g: { bay: 2.4, ww: 2.0, wh: 2.2, fl: 3.4, lit: 0.3, cool: 0.9, seed: 6 }, cornice: 0.2, coping: C(0x152c55) });
    B(96, 170, -84, -64, 22, 'stone', { g: { bay: 4, ww: 1.5, wh: 2.6, fl: 5, lit: 0.4, bars: 2, sill: COL.stone, surround: COL.stone, seed: 7 }, bands: [[[0.6], 1.2, 0.2, COL.stone], [[5.2], 0.3, 0.18, COL.stone]], cornice: 0.6, coping: COL.stone });
    B(-70, -5, 34, 64, 24, 'brickBrown', { g: { bay: 3, ww: 1.9, wh: 2.0, fl: 3.8, lit: 0.5, seed: 8 }, bands: [[floors(0, 24, 3.8, -1.2), 0.5, 0.12, COL.concL]] });
    B(-5, 20, 34, 52, 20, 'brickRed', { g: { bay: 3.6, ww: 1.4, wh: 2.6, fl: 5, lit: 0.45, bars: 2, sill: COL.stone, surround: COL.stone, seed: 9 }, bands: [[[0.5], 1.0, 0.15, COL.stone], [[5.1], 0.3, 0.15, COL.stone]], cornice: 0.5, coping: COL.stone });
    B(20, 56, 34, 58, 34, 'conc', { g: { bay: 3, ww: 2.4, wh: 2.4, fl: 3.6, lit: 0.5, seed: 10 }, fins: [3, 0.6, 0.6, COL.concL], bands: [[floors(0, 34, 3.6, -1.4), 0.5, 0.6, COL.concL]] });
    B(62, 135, 34, 76, 30, 'glass', { g: { bay: 1.8, ww: 1.7, wh: 3.6, fl: 4.2, lit: 0.6, cool: 0.55, margin: 0.3, base: 0.5, top: 0.4, seed: 11 }, fins: [0.9, 0.12, 0.9, COL.bronze], cornice: 0.5, coping: COL.bronze });
    [[-150, -82, -96, -50, 22], [-150, -90, 30, 90, 24], [140, 215, -40, 20, 26], [150, 235, 40, 95, 22], [0, 85, -130, -92, 25], [-85, -5, -135, -95, 28], [180, 260, -115, -62, 24], [-40, 40, 80, 130, 22], [60, 140, 96, 150, 26], [-130, -60, -170, -130, 24], [230, 300, -10, 60, 30]]
      .forEach(([x0, x1, z0, z1, h], i) => {
        B(x0, x1, z0, z1, h, 'stock', {
          g: { bay: 3.4, ww: 1.3, wh: 2.3, fl: 3.6, base: 4.6, lit: 0.5, bars: 2, sill: COL.stucco, seed: 20 + i },
          g2: { bay: 4.2, ww: 3, wh: 2.8, fl: 4.2, base: 0, top: h - 4.2, lit: 0.7, out: 0.12, seed: 40 + i }, bands: [[[2.1], 4.2, 0.08, COL.stucco]], cornice: 0.45, coping: COL.stucco
        });
      });

    const lampTex = dotTex('rgba(255,236,200,1)', 'rgba(255,170,90,.5)');
    for (let x = -50; x <= 130; x += 18) {
      part('sill', M(x, 2.1, 24.5, 0, 0.12, 4.2, 0.12), COL.iron); part('sill', M(x, 4.3, 24.5, 0, 0.5, 0.25, 0.5), COL.iron);
      const g = new V.Sprite(new V.SpriteMaterial({ map: lampTex, color: C(0xffe0b8), blending: V.AdditiveBlending, depthWrite: false, transparent: true }));
      g.position.set(x, 4.05, 24.5); g.scale.set(1.6, 1.6, 1); site.add(g); ao(4, 4, x, 24.5, true, 0.35);
    }
    for (let x = -6; x <= 30; x += 7) {
      [[-0.25, 0.45], [0, 0.45], [0.25, 0.45]].forEach(([dz, y]) => part('sill', M(x, y, 17.3 + dz, 0, 1.8, 0.05, 0.18), COL.wood));
      [-0.8, 0.8].forEach((dx) => part('sill', M(x + dx, 0.22, 17.3, 0, 0.12, 0.44, 0.7), COL.iron));
      part('sill', M(x, 0.75, 17.62, 0, 1.8, 0.5, 0.05, 0.2), COL.wood);
    }

    const trunks = [], boughs = [], leaves = [], lc = [], rr = rnd(77);
    for (let x = -60; x <= 140; x += 10) [19, 30].forEach((z, j) => {
      if (Math.abs(x - 52) < 6 && j === 0) return;
      const tx = x + (j ? 5 : 0), s = 0.85 + (((x * 7 + j * 13) % 10 + 10) % 10) / 30, ry = x + j;
      trunks.push(M(tx, 3.6 * s, z, ry, s, 7.2 * s, s));
      for (let b = 0; b < 5; b++) boughs.push(M(tx, 6.4 * s, z, ry + b * 1.26, s * 0.8, (3 + rr()) * s, s * 0.8, 0, 0.5 + rr() * 0.35));
      for (let k = 0; k < 100; k++) {
        let px, py, pz; do { px = rr() * 2 - 1; py = rr() * 2 - 1; pz = rr() * 2 - 1; } while (px * px + py * py + pz * pz > 1);
        const sc = (2 + rr() * 0.9) * s; leaves.push(M(tx + px * 5.2 * s, 11.6 * s + py * 4 * s, z + pz * 5.2 * s, rr() * 6.3, sc, sc, 1, rr() * 6.3, rr() * 6.3));
        const g = 0.65 + rr() * 0.6, y = rr(); lc.push(new V.Color().setRGB((0.22 + y * 0.06) * g, 0.29 * g, 0.15 * g).convertSRGBToLinear());
      }
      ao(10, 10, tx, z, true, 0.55);
    });
    const barkM = tmat(TX.bark, [2, 3], { roughness: 0.9 });
    const inst = (geo, mat, ms, cols) => { const m = new V.InstancedMesh(geo, mat, ms.length); ms.forEach((q, i) => { m.setMatrixAt(i, q); if (cols) m.setColorAt(i, cols[i]); }); m.instanceMatrix.needsUpdate = true; site.add(m); return m; };
    inst(new V.CylinderGeometry(0.32, 0.5, 1, 10), barkM, trunks);
    const bg = new V.CylinderGeometry(0.1, 0.24, 1, 7); bg.translate(0, 0.5, 0);
    inst(bg, barkM, boughs);
    inst(new V.PlaneGeometry(1, 1), new V.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.45, side: V.DoubleSide, roughness: 0.9 }), leaves, lc);
    buildLondon(TX);

    const pane = {
      lit: new V.MeshBasicMaterial({ map: paneTex(true, 1) }),
      litB: new V.MeshBasicMaterial({ map: paneTex(true, 2) }),
      dark: new V.MeshStandardMaterial({ map: paneTex(false, 1), roughness: 0.12, metalness: 0.6, envMap: ENV, envMapIntensity: 1.1 })
    };
    Object.values(pane).forEach((m) => { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; });
    const toC = (c) => c == null ? null : c.isColor ? c : Array.isArray(c) ? new V.Color(c[0], c[1], c[2]) : C(c);
    Object.keys(PARTS).forEach((k) => {
      const P = PARTS[k], geo = k === 'sill' ? new V.BoxGeometry(1, 1, 1) : new V.PlaneGeometry(1, 1), mat = k === 'sill' ? new V.MeshStandardMaterial({ roughness: 0.85 }) : pane[k];
      inst(geo, mat, P.m, P.c[0] ? P.c.map(toC) : null);
    });

    const GN = innerWidth < 700 ? 14000 : 30000;
    if (GN) {
      const gg = new V.BufferGeometry(), w = 0.5;
      gg.setAttribute('position', new V.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, 0.5, 0, w * 0.6, 0.5, 0, 0, 1, 0], 3));
      gg.setAttribute('normal', new V.Float32BufferAttribute([0, 0.6, 0.8, 0, 0.6, 0.8, 0, 0.7, 0.7, 0, 0.7, 0.7, 0, 0.8, 0.6], 3));
      gg.setAttribute('color', new V.Float32BufferAttribute([0.35, 0.4, 0.3, 0.35, 0.4, 0.3, 0.7, 0.75, 0.65, 0.7, 0.75, 0.65, 1, 1, 1], 3));
      gg.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
      const gm = new V.MeshStandardMaterial({ vertexColors: true, side: V.DoubleSide, roughness: 0.85 });
      gm.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, GU);
        sh.vertexShader = 'uniform float uT;\nuniform vec3 uWash;\nuniform float uWashK;\n' + sh.vertexShader.replace('#include <project_vertex>',
          'vec4 ip=instanceMatrix*vec4(transformed,1.0);float hh=position.y*position.y;vec2 rt=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);' +
          'float sw=sin(uT*1.7+rt.x*0.35+rt.y*0.27)*0.5+sin(uT*3.1+rt.x*1.3)*0.25;vec2 dd=rt-uWash.xz;float rl=length(dd)+0.001;' +
          'float k=uWashK*exp(-rl*0.22)*(0.75+0.25*sin(uT*26.0-rl*3.0));vec2 bd=vec2(0.6,0.3)*sw*0.035+dd/rl*k*0.16;' +
          'ip.xz+=bd*hh;ip.y-=length(bd)*hh*0.5;vec4 mvPosition=modelViewMatrix*ip;gl_Position=projectionMatrix*mvPosition;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', V.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
      };
      const camL = site.worldToLocal(new V.Vector3(-3.4, 0, 3.6)), fw = TS.clone().sub(camL).setY(0).normalize(), pathD = new V.Vector2(46, 38).normalize(), ms = [], cs = [], gr = rnd(91);
      let tries = 0;
      while (ms.length < GN && tries++ < GN * 30) {
        const x = -12 + gr() * 46, z = -22 + gr() * 38, dx = x - camL.x, dz = z - camL.z, dist = Math.hypot(dx, dz);
        if (dist > 26 || dx * fw.x + dz * fw.z < -1) continue;
        if (gr() > Math.min(1, Math.pow(5 / Math.max(dist, 0.1), 1.3))) continue;
        const px = x - 34, pz = z - 16; if (Math.abs(px * pathD.y - pz * pathD.x) < 1.9) continue;
        const fade = 1 - Math.max(0, (dist - 18) / 8), hgt = (0.07 + gr() * 0.09) * fade;
        ms.push(M(x, 0.12, z, gr() * 6.3, 0.03 + gr() * 0.02, hgt, 1, (gr() - 0.5) * 0.5, (gr() - 0.5) * 0.5));
        const g = 0.75 + gr() * 0.5, y = gr() < 0.12 ? 1 : 0;
        cs.push(new V.Color().setRGB((0.17 + y * 0.13) * g, (0.27 + y * 0.03) * g, (0.12 + y * 0.02) * g).convertSRGBToLinear());
      }
      const gi = inst(gg, gm, ms, cs); gi.frustumCulled = false;
    }
    mergeStatic(site);
    const cs0 = new V.Mesh(new V.PlaneGeometry(1, 1), new V.MeshBasicMaterial({ map: aoC, color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    cs0.rotation.x = -Math.PI / 2; cs0.renderOrder = 2; S.add(cs0);
    const wl = new V.Vector3();
    siteTick = (t, p, ac, sp) => {
      GU.uT.value = RM ? 0 : t; site.worldToLocal(wl.copy(ac)); GU.uWash.value.copy(wl);
      GU.uWashK.value = (1 - ss(0.08, 0.3, p)) * sp * Math.exp(-Math.max(0, ac.y - 0.3) * 0.25);
      cs0.position.set(ac.x, 0.14, ac.z); const k = 1 + ac.y * 0.6; cs0.scale.set(1.6 * k, 1.6 * k, 1); cs0.material.opacity = 0.6 * (1 - ss(0.4, 6, ac.y));
    };
  }

  // --- Scene Setup ---
  const R = new V.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  R.outputEncoding = V.sRGBEncoding;
  R.toneMapping = V.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.05;

  const S = new V.Scene();
  S.fog = new V.FogExp2(C(0x06101c), 0.0028);
  const cam = new V.PerspectiveCamera(36, 1, 0.2, 2400);

  const skyMat = new V.ShaderMaterial({
    side: V.BackSide, depthWrite: false, fog: false,
    uniforms: { dir: { value: new V.Vector3(0.69, 0, -0.73) }, sunD: { value: new V.Vector3(-0.345, 0.30, 0.89).normalize() }, day: { value: 0.5 } },
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 dir;uniform vec3 sunD;uniform float day;varying vec3 vP;void main(){float y=vP.y;vec3 top=vec3(.0,.015,.045);vec3 mid=vec3(.008,.045,.105);vec3 hz=vec3(.03,.16,.30);float f=max(dot(normalize(vec3(vP.x,0.,vP.z)),dir),0.);float g=pow(f,3.0);vec3 c=mix(mid,top,smoothstep(.0,.55,y));c=mix(c,mix(vec3(.02,.09,.18),hz,g),smoothstep(.22,.0,abs(y-.01))*(.45+.55*g));if(y<0.)c=mix(c,vec3(.0,.01,.03),smoothstep(0.,-.08,y));vec3 d=mix(vec3(.64,.74,.84),vec3(.18,.40,.66),smoothstep(.0,.6,y));d=mix(d,mix(vec3(.78,.86,.94),vec3(.88,.94,1.0),g),smoothstep(.28,.0,abs(y-.01)));float sd=max(dot(vP,sunD),0.);d+=vec3(.88,.94,1.)*(pow(sd,6.)*.22+pow(sd,60.)*.38)+vec3(1.,.98,.95)*smoothstep(.9994,.9998,sd);if(y<0.)d=mix(d,vec3(.38,.44,.52),smoothstep(0.,-.08,y));c=mix(c,min(d,vec3(1.)),day);gl_FragColor=vec4(c,1.);}'
  });
  const sky = new V.Mesh(new V.SphereGeometry(2200, 32, 16), skyMat);
  S.add(sky);

  const ground = new V.Mesh(new V.PlaneGeometry(6000, 6000), new V.MeshStandardMaterial({ color: C(0x263447), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  S.add(ground);

  const site = new V.Group();
  site.rotation.y = Math.atan2(0.73, 0.69);
  S.add(site);
  const TS = new V.Vector3(68.6, 0, -12.3);
  buildCampus();

  const flood = new V.SpotLight(0xe4edf7, 0.45, 0, 0.42, 0.7, 1);
  site.add(flood); site.add(flood.target);
  flood.position.set(30, 2, 8); flood.target.position.set(TS.x, 44, TS.z);

  const DIR = new V.Vector3(0.69, 0, -0.73), RY = Math.atan2(-0.69, 0.73);
  const ridges = [].map(([w, h, s, c, d, f]) => {
    const m = ridge(w, h, s, c, true); m.rotation.y = RY; m.userData = { d, f }; S.add(m); return m;
  });

  const fireTex = dotTex('rgba(255,210,150,1)', 'rgba(255,90,30,.55)');
  const fires = new V.Group(); S.add(fires);
  for (let i = 0; i < 46; i++) {
    const sp = new V.Sprite(new V.SpriteMaterial({ map: fireTex, blending: V.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.30 }));
    const x = -120 + i * 5.4 + Math.sin(i * 3.1) * 3;
    sp.position.set(x, 6 + Math.sin(i * 1.7) * 2.5, 0);
    const s = 5 + Math.abs(Math.sin(i * 2.3)) * 9;
    sp.scale.set(s, s * 1.3, 1); sp.userData = { s, ph: i * 1.37 }; fires.add(sp);
  }
  fires.rotation.y = RY;

  const DUSK = 0.88;
  const hemi = new V.HemisphereLight(0xa4c2e0, 0x0b1826, 0.85); S.add(hemi);
  const sun = new V.DirectionalLight(0xffd2a0, 0); S.add(sun); S.add(sun.target);
  const SUND = new V.Vector3(-0.345, 0.30, 0.89).normalize().multiplyScalar(120);
  const LC = { hN: C(0xa4c2e0), hD: C(0xddebfa), gN: C(0x162436), gD: C(0x526478), fN: C(0x16283d), fD: C(0xbdd3ea) };
  const key = new V.DirectionalLight(0xcdd6ea, 1.1); key.position.set(-4, 8, 6); S.add(key);
  const glow = new V.DirectionalLight(0x38bdf8, 0.85); S.add(glow); S.add(glow.target);

  const A = aircraft(); S.add(A.root); A.root.rotation.y = -Math.PI / 2;

  const EN = RM ? 0 : 520, eg = new V.BufferGeometry(), ep = new Float32Array(EN * 3), ev = [];
  for (let i = 0; i < EN; i++) { ep[i * 3] = (Math.random() - 0.5) * 60; ep[i * 3 + 1] = Math.random() * 30; ep[i * 3 + 2] = (Math.random() - 0.5) * 60; ev.push(0.4 + Math.random() * 1.2, Math.random() * 6.28); }
  eg.setAttribute('position', new V.BufferAttribute(ep, 3));
  const embers = new V.Points(eg, new V.PointsMaterial({ size: 0.06, opacity: 0, map: dotTex('rgba(255,230,180,1)', 'rgba(255,110,40,.8)'), transparent: true, depthWrite: false, blending: V.AdditiveBlending, fog: false }));
  embers.visible = false; S.add(embers);

  const WN = 600, wg = new V.BufferGeometry(), wp = new Float32Array(WN * 3).fill(-999), wv = new Float32Array(WN * 3), wl = new Float32Array(WN);
  wg.setAttribute('position', new V.BufferAttribute(wp, 3));
  const water = new V.Points(wg, new V.PointsMaterial({ size: 0.035, map: dotTex('rgba(235,248,255,1)', 'rgba(170,215,255,.6)'), transparent: true, depthWrite: false, blending: V.AdditiveBlending, fog: false }));
  water.visible = false; water.frustumCulled = false; S.add(water);
  let wi = 0; const tmp = new V.Vector3();

  const ui = {
    title: document.getElementById('title'),
    cue: document.getElementById('cue'),
    ph: [...document.querySelectorAll('#phases li')],
    mode: document.getElementById('r-mode'),
    pitch: document.getElementById('r-pitch')
  };
  const modes = ['hover', 'vertical climb', 'transition', 'wing-borne', 'payload release'];
  let P = 0, lastPh = -1, lastPitch = -1;

  function size() {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w < 700 ? 64 : 62;
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(cv);
  size();

  function state(p, t) {
    const alt = 0.23 + ss(0.1, 0.46, p) * 70 + ss(0.46, 1, p) * 25 + (RM ? 0 : Math.sin(t * 1.3) * 0.04 * (1 - ss(0.1, 0.3, p)));
    const fwd = ss(0.4, 0.75, p) * 18 + clamp((p - 0.6) / 0.4) * 70;
    const pitch = lerp(90, 5, ss(0.42, 0.7, p));
    const bank = Math.sin(clamp((p - 0.72) / 0.28) * Math.PI) * 12;
    return { alt, fwd, pitch, bank };
  }

  let tPrev = performance.now(), visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { rootMargin: '100px' }).observe(hero);

  function frame(now) {
    const dt = Math.min(0.05, (now - tPrev) / 1000);
    tPrev = now;
    const t = now / 1000;
    const target = prog(hero);
    P += (target - P) * (RM ? 1 : Math.min(1, dt * 4));

    if (visible) {
      const s = state(P, t);
      A.root.position.set(-s.fwd, s.alt, 0);
      A.body.rotation.set(-s.pitch * Math.PI / 180, 0, s.bank * Math.PI / 180, 'ZXY');
      spin(A.props, dt, RM ? 0 : lerp(8, 55, ss(0.02, 0.12, P)));
      siteTick(t, P, A.root.position, RM ? 0 : 0.15 + 0.85 * ss(0.02, 0.12, P));

      const a = ss(0.12, 0.42, P), b = ss(0.45, 0.82, P), z = ss(0.15, 0.92, P);
      const off = new V.Vector3(lerp(lerp(-4.6, -3.2, a), -0.5, b), lerp(lerp(0.3, -0.65, a), 0.2, b), lerp(lerp(4.9, 3.4, a), 3, b));
      const mob = innerWidth < 700;
      const baseFov = (mob ? 64 : 62) - 15;
      cam.fov = lerp(baseFov , baseFov - 15, z);
      cam.updateProjectionMatrix();
      off.multiplyScalar(mob ? 1.25 : 1.0);
      const look = A.root.position;
      cam.position.copy(look).add(off);
      cam.lookAt(look); cam.rotateY(0.05);
      cam.rotateX(mob ? lerp(lerp(-0.08, 0.1, a), 0, b) : lerp(lerp(0.38, 0.14, a), 0, b));
      cam.translateX(mob ? lerp(-0.35, -0.15, z) : lerp(-0.85, -0.35, z)); cam.position.y = Math.max(0.3, cam.position.y);

      sky.position.copy(cam.position);
      const sink = -70 * (1 - ss(0.45, 0.85, P));
      const dayK = DUSK;
      S.fog.density = lerp(0.0009, 0.0024, ss(0.42, 0.8, P));
      skyMat.uniforms.day.value = dayK;
      R.toneMappingExposure = lerp(0.95, 1.0, dayK);
      hemi.intensity = lerp(0.75, 1.15, dayK);
      hemi.color.copy(LC.hN).lerp(LC.hD, dayK);
      hemi.groundColor.copy(LC.gN).lerp(LC.gD, dayK);
      sun.intensity = 1.55 * dayK;
      sun.position.copy(A.root.position).add(SUND);
      sun.target.position.copy(A.root.position);
      key.intensity = lerp(1.1, 0.45, dayK);
      glow.intensity = lerp(1.6, 0.35, dayK);
      S.fog.color.copy(LC.fN).lerp(LC.fD, dayK);

      ridges.forEach((m) => { const { d, f } = m.userData; m.position.set(A.root.position.x * f + DIR.x * d, sink, DIR.z * d); });
      fires.position.set(A.root.position.x * 0.75 + DIR.x * 247, sink, DIR.z * 247);
      fires.children.forEach((sp) => { const k = RM ? 1 : 0.82 + 0.18 * Math.sin(t * 3 + sp.userData.ph) + 0.08 * Math.sin(t * 11 + sp.userData.ph * 2); sp.scale.set(sp.userData.s * k, sp.userData.s * 1.3 * k, 1); });
      glow.position.copy(A.root.position).add(new V.Vector3(DIR.x * 40, -4, DIR.z * 40));
      glow.target.position.copy(A.root.position);
      embers.material.opacity = 0;

      if (EN) {
        const pa = eg.attributes.position.array; const cx = A.root.position.x, cy = A.root.position.y;
        for (let i = 0; i < EN; i++) {
          const v = ev[i * 2], ph = ev[i * 2 + 1];
          pa[i * 3 + 1] += v * dt; pa[i * 3] += Math.sin(t * 0.7 + ph) * 0.3 * dt + 0.4 * dt; pa[i * 3 + 2] += Math.cos(t * 0.5 + ph) * 0.2 * dt;
          if (pa[i * 3 + 1] > cy + 16 || pa[i * 3 + 1] < cy - 14) pa[i * 3 + 1] = cy - 12 + Math.random() * 2;
          if (Math.abs(pa[i * 3] - cx) > 30) pa[i * 3] = cx + (Math.random() - 0.5) * 60;
        }
        eg.attributes.position.needsUpdate = true;
      }

      const pa = wg.attributes.position.array;
      if (false) {
        for (let k = 0; k < 6; k++) {
          A.body.localToWorld(tmp.set((Math.random() - 0.5) * 0.25, 0.01, -0.3));
          wp[wi * 3] = tmp.x; wp[wi * 3 + 1] = tmp.y; wp[wi * 3 + 2] = tmp.z;
          wv[wi * 3] = -6 + (Math.random() - 0.5); wv[wi * 3 + 1] = -0.5 - Math.random(); wv[wi * 3 + 2] = (Math.random() - 0.5) * 0.8;
          wl[wi] = 2.2; wi = (wi + 1) % WN;
        }
      }
      for (let i = 0; i < WN; i++) {
        if (wl[i] <= 0) { pa[i * 3 + 1] = -999; continue; }
        wl[i] -= dt; wv[i * 3 + 1] -= 9.8 * dt * 0.6;
        pa[i * 3] += wv[i * 3] * dt; pa[i * 3 + 1] += wv[i * 3 + 1] * dt; pa[i * 3 + 2] += wv[i * 3 + 2] * dt;
      }
      wg.attributes.position.needsUpdate = true;
      R.render(S, cam);

      const ph = P < 0.12 ? 0 : P < 0.42 ? 1 : P < 0.68 ? 2 : P < 0.86 ? 3 : 4;
      if (ph !== lastPh) {
        ui.ph.forEach((l, i) => l.classList.toggle('on', i === ph));
        if (ui.mode) ui.mode.textContent = modes[ph];
        lastPh = ph;
      }
      const pv = Math.round(s.pitch);
      if (pv !== lastPitch) {
        if (ui.pitch) ui.pitch.textContent = pv + '°';
        lastPitch = pv;
      }
      if (ui.title) {
        const fade = 1 - ss(0.3, 0.5, P);
        ui.title.style.opacity = fade;
        ui.title.style.transform = 'translateY(' + (-(1 - fade) * 30) + 'px)';
        ui.title.style.visibility = fade < 0.02 ? 'hidden' : 'visible';
      }
      if (ui.cue) ui.cue.style.opacity = 1 - ss(0.02, 0.08, P);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();