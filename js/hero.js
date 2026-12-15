/* ============ HERO 3D : SYSTÈME SOLAIRE (avec bloom) ============ */
(async function () {
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("solar-canvas");
  if (!hero || !canvas) return;

  try {
    const THREE = await import("three");
    const { EffectComposer } = await import("three/addons/postprocessing/EffectComposer.js");
    const { RenderPass } = await import("three/addons/postprocessing/RenderPass.js");
    const { UnrealBloomPass } = await import("three/addons/postprocessing/UnrealBloomPass.js");
    const { OutputPass } = await import("three/addons/postprocessing/OutputPass.js");

    /* Copie locale, isolée dans ce module, des éléments orbitaux et de la résolution de Kepler
       déjà utilisés par le moteur d'éphémérides du site (voir plus haut « CALCUL CÉLESTE ») :
       mêmes données, même formule, aucune incidence sur les calculs du thème natal. */
    const D = Math.PI / 180;
    const EL3D = {
      Terre:   [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
      Mercure: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
      Venus:   [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
      Mars:    [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
      Jupiter: [5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
      Saturne: [9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
      Uranus:  [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589],
      Neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664]
    };
    function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
    function helio3D(key, T) {
      const p = EL3D[key];
      const a = p[0] + p[1] * T, e = p[2] + p[3] * T, I = (p[4] + p[5] * T) * D;
      const L = p[6] + p[7] * T, wv = p[8] + p[9] * T, Om = (p[10] + p[11] * T) * D;
      const M = norm360(L - wv + 180) - 180, Mr = M * D;
      let E = Mr;
      for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
      const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
      const w = wv * D - Om, cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(I), sI = Math.sin(I);
      const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
      const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
      return [x, y];
    }

    /* Données réelles affichées sur les étiquettes et le panneau d'information :
       distances moyennes au Soleil (millions de km et UA), période orbitale, lunes connues.
       Copie locale, cohérente avec l'onglet Astronomie mais indépendante de lui. */
    const REAL = {
      Soleil:  { label: "Soleil" },
      Mercure: { label: "Mercure", distKm: 57.9,   au: 0.39,  periodDays: 88,    moons: 0 },
      Venus:   { label: "Vénus",   distKm: 108.2,  au: 0.72,  periodDays: 225,   moons: 0 },
      Terre:   { label: "Terre",   distKm: 149.6,  au: 1.00,  periodDays: 365,   moons: 1 },
      Mars:    { label: "Mars",    distKm: 227.9,  au: 1.52,  periodDays: 687,   moons: 2 },
      Jupiter: { label: "Jupiter", distKm: 778.3,  au: 5.20,  periodDays: 4333,  moons: 95 },
      Saturne: { label: "Saturne", distKm: 1427,   au: 9.54,  periodDays: 10759, moons: 146 },
      Uranus:  { label: "Uranus",  distKm: 2871,   au: 19.19, periodDays: 30687, moons: 28 },
      Neptune: { label: "Neptune", distKm: 4497,   au: 30.07, periodDays: 60190, moons: 16 }
    };
    function fmtDist(km) {
      const s = km < 1000 ? km.toFixed(1).replace(".", ",") : Math.round(km).toLocaleString("fr-FR");
      return s + " M km";
    }
    function fmtPeriod(days) {
      if (days < 1000) return Math.round(days) + " jours";
      const years = days / 365.25;
      return (years >= 10 ? Math.round(years) : years.toFixed(1)).toString().replace(".", ",") + " ans";
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, hero.clientWidth / Math.max(hero.clientHeight, 1), 0.1, 2000);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(hero.clientWidth, hero.clientHeight);
    renderer.setClearColor(0x05070f, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(hero.clientWidth, hero.clientHeight), 0.55, 0.3, 0.72);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const texLoader = new THREE.TextureLoader();
    function loadTex(file, isColor) {
      const t = texLoader.load("textures/" + file);
      if (isColor && "colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }

    /* Fond : voie lactée réelle (Solar System Scope) + étoiles proches en points */
    const milky = loadTex("2k_stars_milky_way.jpg", true);
    if ("mapping" in milky) milky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = milky;

    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 300 + Math.random() * 480;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xe8e3d4, size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0.7 });
    scene.add(new THREE.Points(starGeo, starMat));

    /* Soleil, texture réelle ; le halo est désormais le bloom (post-traitement), plus de sprite peint à la main. */
    const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 48, 48), new THREE.MeshBasicMaterial({ map: loadTex("2k_sun.jpg", true) }));
    scene.add(sun);

    scene.add(new THREE.PointLight(0xfff3d6, 2.4, 0, 0));
    scene.add(new THREE.AmbientLight(0x404868, 0.4));

    /* Position de départ réelle : longitude héliocentrique du jour, via la copie locale du moteur d'éphémérides. */
    function heliocentricAngleNow(elKey) {
      try {
        const JD = Date.now() / 86400000 + 2440587.5;
        const T = (JD - 2451545) / 36525;
        const [x, y] = helio3D(elKey, T);
        return Math.atan2(y, x);
      } catch (e) { return Math.random() * Math.PI * 2; }
    }

    const PLANET_3D = [
      { elKey: "Mercure", tex: "2k_mercury.jpg", size: 0.9, orbit: 12, speed: 4.15, tilt: 0.03 },
      { elKey: "Venus", tex: "2k_venus_surface.jpg", atmosTex: "2k_venus_atmosphere.jpg", size: 1.4, orbit: 16, speed: 1.62, tilt: 0.05 },
      { elKey: "Terre", tex: "2k_earth_daymap.jpg", cloudsTex: "2k_earth_clouds.jpg", moon: true, size: 1.5, orbit: 21, speed: 1.00, tilt: 0.41 },
      { elKey: "Mars", tex: "2k_mars.jpg", size: 1.1, orbit: 26, speed: 0.53, tilt: 0.44 },
      { elKey: "Jupiter", tex: "2k_jupiter.jpg", size: 3.6, orbit: 36, speed: 0.084, tilt: 0.05 },
      { elKey: "Saturne", tex: "2k_saturn.jpg", ringTex: "2k_saturn_ring_alpha.png", size: 3.1, orbit: 46, speed: 0.034, tilt: 0.47, ring: true },
      { elKey: "Uranus", tex: "2k_uranus.jpg", size: 2.1, orbit: 55, speed: 0.012, tilt: 1.71 },
      { elKey: "Neptune", tex: "2k_neptune.jpg", size: 2.0, orbit: 63, speed: 0.006, tilt: 0.49 }
    ];

    const moonPivots = [];
    const pivots = PLANET_3D.map(p => {
      const inclDeg = (EL3D[p.elKey] && EL3D[p.elKey][4]) || 0;
      const inclineGroup = new THREE.Object3D();
      inclineGroup.rotation.x = inclDeg * D;
      scene.add(inclineGroup);

      const pivot = new THREE.Object3D();
      pivot.rotation.y = heliocentricAngleNow(p.elKey);
      inclineGroup.add(pivot);

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(p.size, 48, 48),
        new THREE.MeshStandardMaterial({ map: loadTex(p.tex, true), roughness: 0.9, metalness: 0.0 })
      );
      mesh.position.x = p.orbit;
      mesh.rotation.z = p.tilt;
      pivot.add(mesh);

      if (p.cloudsTex) {
        const clouds = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 1.015, 48, 48),
          new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: loadTex(p.cloudsTex, false), transparent: true, depthWrite: false, roughness: 1 })
        );
        mesh.add(clouds);
      }
      if (p.atmosTex) {
        const atmos = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 1.02, 32, 32),
          new THREE.MeshBasicMaterial({ map: loadTex(p.atmosTex, true), transparent: true, opacity: 0.55, depthWrite: false })
        );
        mesh.add(atmos);
      }
      if (p.moon) {
        const moonPivot = new THREE.Object3D();
        mesh.add(moonPivot);
        const moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.size * 0.27, 24, 24),
          new THREE.MeshStandardMaterial({ map: loadTex("2k_moon.jpg", true), roughness: 1 })
        );
        moonMesh.position.x = p.size * 3.4;
        moonPivot.add(moonMesh);
        moonPivots.push(moonPivot);
      }
      if (p.ring) {
        const inner = p.size * 1.4, outer = p.size * 2.3;
        const ringGeo = new THREE.RingGeometry(inner, outer, 128, 1);
        const posAttr = ringGeo.attributes.position, uvAttr = ringGeo.attributes.uv, v3 = new THREE.Vector3();
        for (let i = 0; i < posAttr.count; i++) {
          v3.fromBufferAttribute(posAttr, i);
          uvAttr.setXY(i, (v3.length() - inner) / (outer - inner), 1);
        }
        uvAttr.needsUpdate = true;
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: loadTex(p.ringTex, true), side: THREE.DoubleSide, transparent: true }));
        ring.rotation.x = Math.PI / 2 - p.tilt;
        mesh.add(ring);
      }

      const orbitPts = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        orbitPts.push(new THREE.Vector3(Math.cos(a) * p.orbit, 0, Math.sin(a) * p.orbit));
      }
      inclineGroup.add(new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(orbitPts),
        new THREE.LineBasicMaterial({ color: 0x3a4568, transparent: true, opacity: 0.5 })
      ));
      return { pivot, speed: p.speed, mesh };
    });

    /* ============ CORPS NAVIGABLES : étiquettes + sélection planète par planète ============ */
    const bodies = [{ key: "Soleil", mesh: sun, size: 7 }];
    pivots.forEach((pv, i) => { bodies.push({ key: PLANET_3D[i].elKey, mesh: pv.mesh, size: PLANET_3D[i].size }); });

    const labelLayer = document.createElement("div");
    labelLayer.className = "planet-labels";
    hero.appendChild(labelLayer);

    const labelEls = bodies.map(b => {
      const real = REAL[b.key];
      const el = document.createElement("button");
      el.type = "button";
      el.className = "planet-label";
      el.innerHTML = '<span class="planet-label-name">' + real.label + "</span>" +
        (real.distKm ? '<span class="planet-label-dist">' + fmtDist(real.distKm) + "</span>" : "");
      el.addEventListener("click", (e) => { e.stopPropagation(); selectBody(b.key); });
      labelLayer.appendChild(el);
      return el;
    });

    const infoPanel = document.createElement("div");
    infoPanel.className = "hero-info";
    hero.appendChild(infoPanel);

    function renderInfo(key) {
      if (!key) { infoPanel.classList.remove("visible"); return; }
      const real = REAL[key];
      let html = '<button type="button" class="hero-info-back">← Vue d\'ensemble</button><h4>' + real.label + "</h4>";
      if (key === "Soleil") {
        html += "<p>Étoile naine jaune (type G2V), centre du système. Rayon d'environ 696 000 km, soit 109 fois celui de la Terre.</p>";
      } else {
        html += '<ul>' +
          '<li><span>Distance au Soleil</span><strong>' + fmtDist(real.distKm) + " (" + real.au.toString().replace(".", ",") + ' UA)</strong></li>' +
          '<li><span>Période orbitale</span><strong>' + fmtPeriod(real.periodDays) + "</strong></li>" +
          '<li><span>Lunes connues</span><strong>' + real.moons + "</strong></li>" +
          "</ul>";
      }
      infoPanel.innerHTML = html;
      infoPanel.classList.add("visible");
      infoPanel.querySelector(".hero-info-back").addEventListener("click", () => selectBody(null));
    }

    let focusKey = null;
    function selectBody(key) {
      focusKey = key;
      renderInfo(key);
      if (key === null) { radius = 95; return; }
      if (key === "Soleil") { radius = 20; return; }
      const b = bodies.find(x => x.key === key);
      if (b) radius = Math.max(b.size * 7, 11);
    }

    let radius = 95, theta = 0.9, phi = 1.15;
    let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
    const focusTarget = new THREE.Vector3();
    function currentTarget() {
      if (!focusKey || focusKey === "Soleil") return focusTarget.set(0, 0, 0);
      const b = bodies.find(x => x.key === focusKey);
      if (b) b.mesh.getWorldPosition(focusTarget); else focusTarget.set(0, 0, 0);
      return focusTarget;
    }
    function updateCamera() {
      const t = currentTarget();
      camera.position.set(
        t.x + radius * Math.sin(phi) * Math.cos(theta),
        t.y + radius * Math.cos(phi),
        t.z + radius * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(t);
    }

    document.getElementById("hero-enter")?.addEventListener("click", () => {
      hero.classList.add("revealed");
    });

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    function pickAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(bodies.map(b => b.mesh), false);
      if (hits.length) {
        const hit = bodies.find(b => b.mesh === hits[0].object);
        if (hit) selectBody(hit.key);
      }
    }

    canvas.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; lastY = e.clientY; downX = e.clientX; downY = e.clientY; });
    window.addEventListener("pointerup", e => {
      if (dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && hero.classList.contains("revealed")) {
        pickAt(e.clientX, e.clientY);
      }
      dragging = false;
    });
    window.addEventListener("pointermove", e => {
      if (!dragging) return;
      theta -= (e.clientX - lastX) * 0.005;
      phi = Math.min(Math.max(phi - (e.clientY - lastY) * 0.005, 0.3), Math.PI - 0.3);
      lastX = e.clientX; lastY = e.clientY;
    });
    canvas.addEventListener("wheel", e => {
      if (!e.ctrlKey && !e.metaKey) return; // laisse la molette faire défiler la page normalement
      e.preventDefault();
      let min = 28, max = 220;
      if (focusKey === "Soleil") { min = 10; max = 120; }
      else if (focusKey) {
        const b = bodies.find(x => x.key === focusKey);
        if (b) { min = b.size * 1.8; max = b.size * 45; }
      }
      radius = Math.min(Math.max(radius + e.deltaY * 0.08, min), max);
    }, { passive: false });

    window.addEventListener("resize", () => {
      camera.aspect = hero.clientWidth / Math.max(hero.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(hero.clientWidth, hero.clientHeight);
      composer.setSize(hero.clientWidth, hero.clientHeight);
    });

    const labelPos = new THREE.Vector3();
    function updateLabels() {
      const w = hero.clientWidth, h = hero.clientHeight;
      bodies.forEach((b, i) => {
        b.mesh.getWorldPosition(labelPos);
        labelPos.project(camera);
        const el = labelEls[i];
        if (labelPos.z > 1 || labelPos.z < -1) { el.style.display = "none"; return; }
        el.style.display = "";
        const x = (labelPos.x * 0.5 + 0.5) * w;
        const y = (1 - (labelPos.y * 0.5 + 0.5)) * h;
        el.style.transform = "translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px) translate(-50%, -135%)";
      });
    }

    updateCamera();

    let last = performance.now();
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = (now - last) / 1000;
      last = now;
      if (!reduceMotion) {
        pivots.forEach(p => { p.pivot.rotation.y += dt * p.speed * 0.12; });
        moonPivots.forEach(m => { m.rotation.y += dt * 0.6; });
        sun.rotation.y += dt * 0.05;
      }
      updateCamera();
      updateLabels();
      composer.render();
    }
    requestAnimationFrame(animate);
  } catch (err) {
    hero.classList.add("no-3d");
    document.getElementById("hero-enter")?.remove();
  }
})();
