(() => {
  const isoCv = document.getElementById('sponsor-iso-canvas');
  const closeCv = document.getElementById('sponsor-closeup-canvas');
  if ((!isoCv && !closeCv) || typeof THREE === 'undefined') return;

  const V = THREE;

  function makeLogoDecal(tier, w, h) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#002147';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, c.width - 6, c.height - 6);

    // Tier label on left
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px "Space Grotesk", Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(tier, 22, 56);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '500 21px "Roboto Mono", monospace';
    ctx.fillText('SPONSOR PLACEMENT', 22, 108);

    // "YOUR LOGO" icon box on right
    const bx = 356, by = 22, bw = 134, bh = 116;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#d4effc';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.restore();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx + 44, by + 18, 46, 34);
    ctx.beginPath();
    ctx.moveTo(bx + 50, by + 46);
    ctx.lineTo(bx + 62, by + 32);
    ctx.lineTo(bx + 72, by + 42);
    ctx.lineTo(bx + 80, by + 35);
    ctx.lineTo(bx + 86, by + 46);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "Roboto Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('YOUR LOGO', bx + bw / 2, by + 84);

    const tex = new V.CanvasTexture(c);
    tex.anisotropy = 4;
    const mat = new V.MeshBasicMaterial({
      map: tex,
      side: V.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    return new V.Mesh(new V.PlaneGeometry(w, h), mat);
  }

  function buildDecalGroup() {
    const g = new V.Group();

    // 1. Mission Partner — large primary decal on port wing upper surface
    const mp = makeLogoDecal('MISSION PARTNER', 0.44, 0.135);
    mp.position.set(0.02, 0.082, -0.54);
    mp.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    g.add(mp);

    // 2. Cruise — large upper-wing decal on starboard wing
    const cr = makeLogoDecal('CRUISE', 0.40, 0.125);
    cr.position.set(0.02, 0.048, 0.54);
    cr.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    g.add(cr);

    // 3. Transition — medium decal on forward fuselage side
    const tr = makeLogoDecal('TRANSITION', 0.24, 0.078);
    tr.position.set(0.165, 0.015, 0.134);
    tr.rotation.set(0, 0.22, 0);
    g.add(tr);

    // 4. Hover — small decal on upper vertical fin
    const hv = makeLogoDecal('HOVER', 0.17, 0.056);
    hv.position.set(0.245, 0.245, 0.046);
    hv.rotation.set(0, 0, 0);
    g.add(hv);

    return g;
  }

  function setupViewport(cv, camPos, targetVec, fov) {
    if (!cv) return null;
    const R = new V.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.outputEncoding = V.sRGBEncoding;

    const S = new V.Scene();
    const cam = new V.PerspectiveCamera(fov, 1, 0.05, 100);
    cam.position.copy(camPos);
    cam.lookAt(targetVec);

    const grid = new V.GridHelper(5, 20, 0x1d4ed8, 0x0b1f3a);
    grid.position.y = -0.42;
    S.add(grid);

    S.add(new V.HemisphereLight(0x93c5fd, 0x050d1a, 1.2));
    const key = new V.DirectionalLight(0xffffff, 1.35);
    key.position.set(3, 5, 4);
    S.add(key);
    const rim = new V.DirectionalLight(0x38bdf8, 0.95);
    rim.position.set(-4, 2, -3);
    S.add(rim);

    const pivot = new V.Group();
    S.add(pivot);

    let dragging = false, lx = 0, ly = 0, rotY = 0, rotX = 0;
    cv.addEventListener('pointerdown', (e) => {
      dragging = true; lx = e.clientX; ly = e.clientY;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointerup', () => { dragging = false; });
    cv.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lx) * 0.008;
      rotX = Math.max(-0.85, Math.min(0.85, rotX + (e.clientY - ly) * 0.006));
      lx = e.clientX; ly = e.clientY;
    });

    function resize() {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      R.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    new ResizeObserver(resize).observe(cv);
    resize();

    let visible = true;
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);

    return { R, S, cam, targetVec, pivot, render: () => {
      if (!visible) return;
      pivot.rotation.y = rotY;
      pivot.rotation.x = rotX;
      cam.lookAt(targetVec);
      R.render(S, cam);
    }};
  }

  const isoView = setupViewport(isoCv, new V.Vector3(1.65, 1.05, 1.85), new V.Vector3(0, 0.02, 0), 32);
  const closeView = setupViewport(closeCv, new V.Vector3(0.72, 0.42, 0.88), new V.Vector3(0.08, 0.06, -0.14), 30);

  const solidMat = new V.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.42,
    metalness: 0.22,
    side: V.DoubleSide
  });

  if (typeof V.GLTFLoader === 'function') {
    const loader = new V.GLTFLoader();
    loader.load('assets/concept-geometry.glb', (gltf) => {
      const base = gltf.scene;
      base.traverse((o) => { if (o.isMesh) o.material = solidMat; });
      base.rotation.x = -Math.PI / 2;
      const box = new V.Box3().setFromObject(base);
      const center = box.getCenter(new V.Vector3());
      base.position.sub(center);

      const decals = buildDecalGroup();

      if (isoView) {
        isoView.pivot.add(base.clone());
        isoView.pivot.add(decals.clone());
      }
      if (closeView) {
        closeView.pivot.add(base.clone());
        closeView.pivot.add(decals.clone());
      }
    });
  }

  function loop() {
    if (isoView) isoView.render();
    if (closeView) closeView.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
