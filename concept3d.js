(() => {
  const cv = document.getElementById('concept-canvas');
  if (!cv || typeof THREE === 'undefined') return;

  const V = THREE;
  const R = new V.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.outputEncoding = V.sRGBEncoding;
  R.toneMapping = V.ACESFilmicToneMapping;
  R.toneMappingExposure = 0.85;

  const S = new V.Scene();
  const cam = new V.PerspectiveCamera(34, 1, 0.1, 100);
  cam.position.set(2.1, 1.15, 2.3);
  cam.lookAt(0, 0, 0);

  const grid = new V.GridHelper(6, 24, 0x1d4ed8, 0x0b1f3a);
  grid.position.y = -0.55;
  S.add(grid);

  S.add(new V.HemisphereLight(0x60a5fa, 0x02060d, 0.52));
  const key = new V.DirectionalLight(0xe2e8f0, 0.72);
  key.position.set(3, 5, 4);
  S.add(key);
  const rim = new V.DirectionalLight(0x38bdf8, 0.55);
  rim.position.set(-4, 2, -3);
  S.add(rim);

  const solidMat = new V.MeshStandardMaterial({
    color: 0x7b8ea8,
    roughness: 0.52,
    metalness: 0.32,
    side: V.DoubleSide
  });
  const wireMat = new V.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.55
  });

  const pivot = new V.Group();
  S.add(pivot);

  let isWire = false;
  const toggleBtn = document.getElementById('cad-mode-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      isWire = !isWire;
      pivot.traverse((o) => {
        if (o.isMesh) o.material = isWire ? wireMat : solidMat;
      });
      toggleBtn.textContent = isWire ? 'VIEW: SOLID' : 'VIEW: WIREFRAME';
    });
  }

  if (typeof V.GLTFLoader === 'function') {
    const loader = new V.GLTFLoader();
    loader.load('assets/concept-geometry.glb', (gltf) => {
      const model = gltf.scene;
      model.traverse((o) => {
        if (o.isMesh) o.material = solidMat;
      });
      // Orient STEP axes (Z-up, Y-span) to Three.js (Y-up, X-span)
      model.rotation.x = -Math.PI / 2;
      model.rotation.z = Math.PI / 2;
      const box = new V.Box3().setFromObject(model);
      const center = box.getCenter(new V.Vector3());
      model.position.sub(center);
      pivot.add(model);
    });
  }

  let dragging = false, lx = 0, ly = 0, rotY = 0.55, rotX = -0.18;
  cv.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointerup', () => { dragging = false; });
  cv.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lx) * 0.008;
    rotX = Math.max(-1.1, Math.min(1.1, rotX + (e.clientY - ly) * 0.006));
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

  let prev = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (visible) {
      if (!dragging) rotY += dt * 0.35;
      pivot.rotation.y = rotY;
      pivot.rotation.x = rotX;
      R.render(S, cam);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
