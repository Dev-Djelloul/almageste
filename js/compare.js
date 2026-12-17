/* ============ COMPARATEUR DE TAILLES, façon "Compare Size" de NASA Eyes ============
   Les deux corps partagent la même échelle (pixels par km) et sont rendus sans perspective :
   leurs proportions à l'écran sont les vraies. Le zoom agrandit les deux à la fois. */
export function createCompare({ THREE, hero, items, loadTex, moonColor, distance }) {
  const panel = document.createElement("div");
  panel.className = "hero-cmp";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Comparer les tailles");
  const side = i =>
    '<section class="cmp-side" data-side="' + i + '">' +
      '<div class="cmp-stage"><p class="cmp-tiny"></p></div>' +
      '<div class="cmp-pick">' +
        '<button type="button" class="cmp-arrow" data-step="-1" aria-label="Objet précédent">‹</button>' +
        '<select aria-label="' + (i ? "Second" : "Premier") + ' objet"></select>' +
        '<button type="button" class="cmp-arrow" data-step="1" aria-label="Objet suivant">›</button>' +
      "</div>" +
      '<p class="cmp-facts"></p>' +
      '<button type="button" class="cmp-focus">⊕ Zoom sur cet objet</button>' +
    "</section>";
  panel.innerHTML =
    "<canvas></canvas>" +
    '<header class="cmp-head"><span class="cmp-crumb"></span><button type="button" class="cmp-exit">Quitter ✕</button></header>' +
    '<div class="cmp-sides">' + side(0) + side(1) + "</div>" +
    '<footer class="cmp-foot">' +
      '<div class="cmp-distance"></div>' +
      '<div class="cmp-zoom">' +
        '<button type="button" data-zoom="0.667" aria-label="Dézoomer">−</button>' +
        '<span class="cmp-scale"></span>' +
        '<button type="button" data-zoom="1.5" aria-label="Zoomer">+</button>' +
        '<button type="button" class="cmp-reset">Vue d\'ensemble</button>' +
      "</div>" +
    "</footer>";
  hero.appendChild(panel);

  const canvas = panel.querySelector("canvas");
  const sides = [...panel.querySelectorAll(".cmp-side")].map(el => ({
    el, stage: el.querySelector(".cmp-stage"), select: el.querySelector("select"), facts: el.querySelector(".cmp-facts"),
    tiny: el.querySelector(".cmp-tiny"), key: "", item: null, body: null, scene: null
  }));
  let renderer = null, zoom = 1, goal = 1, raf = 0, last = 0, refreshed = 0;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);

  const byKey = key => items.find(it => it.key === key);
  const radiusKm = it => it.sizeM / 2000;
  const fmt = (n, digits = 3) => n.toLocaleString("fr-FR", { maximumSignificantDigits: digits });
  const plural = (n, word) => fmt(n) + " " + word + (n >= 2 ? "s" : "");
  const fmtKm = km => km >= 1e9 ? plural(km / 1e9, "milliard") + " de km" : km >= 1e6 ? plural(km / 1e6, "million") + " de km" : km >= 1 ? fmt(km, 4) + " km" : fmt(km * 1000) + " m";

  /* ----- apparence : sphère de rayon 1 (mise à l'échelle à chaque image) ou modèle 3D de sonde ----- */
  function buildBody(it) {
    const group = new THREE.Group();
    if (it.model) { // sonde : modèle NASA en mètres, ramené à une dimension maximale de 2 unités
      const clone = it.model.clone(true);
      clone.scale.setScalar(2 / it.sizeM);
      group.add(clone);
      group.rotation.x = 0.35;
      return group;
    }
    const sphere = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 96, 96), mat);
    const tex = {
      Soleil: "2k_sun.jpg", Mercure: "2k_mercury.jpg", Venus: "2k_venus_atmosphere.jpg", Terre: "2k_earth_daymap.jpg", Mars: "2k_mars.jpg",
      Jupiter: "2k_jupiter.jpg", Saturne: "2k_saturn.jpg", Uranus: "2k_uranus.jpg", Neptune: "2k_neptune.jpg", "Terre:Lune": "2k_moon.jpg"
    }[it.key];
    const mat = it.key === "Soleil" ? new THREE.MeshBasicMaterial({ map: loadTex(tex, true) })
      : new THREE.MeshStandardMaterial(tex ? { map: loadTex(tex, true), roughness: 0.95 } : { color: moonColor(it.label), roughness: 0.95 });
    const globe = sphere(1, mat);
    group.add(globe);
    if (it.key === "Terre") globe.add(sphere(1.008, new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: loadTex("2k_earth_clouds.jpg", false), transparent: true, depthWrite: false, roughness: 1 })));
    if (it.key === "Saturne") { // anneaux principaux : de 1,24 à 2,27 rayons
      const inner = 1.24, outer = 2.27, geo = new THREE.RingGeometry(inner, outer, 160, 1);
      const pos = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - inner) / (outer - inner), 1); }
      const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: loadTex("2k_saturn_ring_alpha.png", true), side: THREE.DoubleSide, transparent: true }));
      ring.rotation.x = -Math.PI / 2 + 0.42;
      group.add(ring);
    }
    return group;
  }
  function setSide(i, key) {
    const s = sides[i], it = byKey(key);
    if (!it) return;
    s.key = key; s.item = it; s.select.value = key;
    s.scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xfff6e5, 2.4);
    sun.position.set(-1, 0.6, 1.2);
    s.scene.add(sun, new THREE.AmbientLight(0x8890b0, it.model ? 1.6 : 0.35));
    s.body = buildBody(it);
    s.scene.add(s.body);
  }
  function fillSelects() {
    const groups = {};
    items.forEach(it => (groups[it.group] = groups[it.group] || []).push(it));
    const html = Object.keys(groups).map(g => '<optgroup label="' + g + '">' +
      groups[g].map(it => '<option value="' + it.key + '">' + it.label + "</option>").join("") + "</optgroup>").join("");
    sides.forEach(s => { s.select.innerHTML = html; s.select.value = s.key; });
  }

  function facts() {
    const [a, b] = sides.map(s => s.item);
    sides.forEach((s, i) => {
      const it = s.item, probe = !!it.model;
      const size = probe ? (it.statLabel === "Envergure" ? "Envergure" : "Longueur") + " <strong>" + fmtKm(it.sizeM / 1000) + "</strong>" : "Rayon <strong>" + fmtKm(radiusKm(it)) + "</strong>";
      const k = b.sizeM / a.sizeM, big = n => "<strong>" + Math.round(Number(n.toPrecision(2))).toLocaleString("fr-FR") + " fois</strong> ";
      const compared = k < 0.01 ? big(1 / k) + "plus petit que " + a.label : k > 100 ? big(k) + "plus grand que " + a.label : "<strong>" + fmt(k, 2) + " ×</strong> " + a.label;
      const rel = i ? "<br><span class=\"cmp-rel\">" + compared + "</span>" : "";
      const look = (it.group === "Lunes" && it.key !== "Terre:Lune") || it.group === "Petits corps" ? "<br><small>Aspect schématique (pas de texture)</small>" : "";
      s.facts.innerHTML = "<span>Type <strong>" + it.type + "</strong></span><span>" + size + "</span>" + rel + look;
    });
    panel.querySelector(".cmp-crumb").textContent = "Almageste › " + a.label + " › Comparer les tailles";
    distanceLine();
  }
  function distanceLine() {
    const [a, b] = sides.map(s => s.item), out = panel.querySelector(".cmp-distance");
    const d = a.key === b.key ? null : distance(a.key, b.key);
    if (!d) { out.innerHTML = "Choisissez deux objets différents pour connaître leur distance."; return; }
    const light = km => { const s = km / 299792.458; return s < 60 ? fmt(s, 2) + " s" : s < 3600 ? fmt(s / 60, 2) + " min" : fmt(s / 3600, 2) + " h"; };
    out.innerHTML = "<span>Distance " + a.label + " – " + b.label + "</span> <strong>" + d.text(fmtKm) + "</strong>" +
      (d.km ? " <span>· " + (d.km > 7.5e6 ? fmt(d.km / 1.495978707e8, 3) + " UA · " : "") + "lumière : " + light(d.km) + "</span>" : "") +
      (d.note ? "<small>" + d.note + "</small>" : "");
  }

  /* ----- échelle : à zoom 1, le plus grand objet tient dans sa moitié ----- */
  const extent = it => radiusKm(it) * (it.key === "Saturne" ? 2.3 : 1);
  function fitScale() {
    const r = sides[0].stage.getBoundingClientRect();
    const room = Math.max(Math.min(r.width, r.height) * 0.42, 20);
    return room / Math.max(extent(sides[0].item), extent(sides[1].item));
  }
  const maxZoom = () => Math.max(...sides.map(s => extent(s.item))) / Math.min(...sides.map(s => extent(s.item))) * 1.5;
  function setZoom(z) { goal = Math.min(Math.max(z, 0.5), Math.max(maxZoom(), 4)); }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    zoom = Math.exp(Math.log(zoom) + (Math.log(goal) - Math.log(zoom)) * Math.min(dt * 7, 1));
    const box = panel.getBoundingClientRect();
    if (canvas.width !== Math.round(box.width * renderer.getPixelRatio()) || canvas.height !== Math.round(box.height * renderer.getPixelRatio())) renderer.setSize(box.width, box.height, false);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const scale = fitScale() * zoom;
    sides.forEach(s => {
      const r = s.stage.getBoundingClientRect();
      const x = r.left - box.left, y = box.bottom - r.bottom;
      renderer.setViewport(x, y, r.width, r.height);
      renderer.setScissor(x, y, r.width, r.height);
      const px = radiusKm(s.item) * scale; // rayon à l'écran, en pixels
      s.body.scale.setScalar(px);
      s.body.children[0].rotation.y += dt * 0.08;
      const depth = Math.max(px * 3, 1);
      camera.left = -r.width / 2; camera.right = r.width / 2; camera.top = r.height / 2; camera.bottom = -r.height / 2;
      camera.near = depth * 0.1; camera.far = depth * 4; camera.position.set(0, 0, depth * 2);
      camera.updateProjectionMatrix();
      renderer.render(s.scene, camera);
      const tiny = px * 2 < 4;
      s.tiny.classList.toggle("visible", tiny);
      if (tiny) s.tiny.dataset.label = "Trop petit à cette échelle (" + fmt(px * 2, 2) + " px)";
      const huge = !s.item.model && px > Math.hypot(r.width, r.height); // le globe déborde largement du cadre
      s.tiny.classList.toggle("huge", huge);
      if (huge) s.tiny.dataset.label = "Gros plan : seule une infime partie de sa surface est visible";
    });
    panel.querySelector(".cmp-scale").textContent = "×" + fmt(zoom, zoom < 10 ? 2 : 3);
    if (now - refreshed > 1000) { refreshed = now; distanceLine(); }
  }

  function close() {
    panel.classList.remove("visible");
    cancelAnimationFrame(raf); raf = 0;
  }
  function open(key) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }
    const first = byKey(key) ? key : sides[0].key || "Terre";
    const second = sides[1].key && sides[1].key !== first ? sides[1].key : first === "Mercure" ? "Terre" : "Mercure";
    setSide(0, first); setSide(1, second);
    fillSelects(); facts();
    zoom = goal = 1;
    panel.classList.add("visible");
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  sides.forEach((s, i) => {
    const change = key => { setSide(i, key); zoom = goal = 1; facts(); };
    s.select.addEventListener("change", () => change(s.select.value));
    s.el.querySelectorAll(".cmp-arrow").forEach(btn => btn.addEventListener("click", () => {
      const at = items.findIndex(it => it.key === s.key);
      change(items[(at + Number(btn.dataset.step) + items.length) % items.length].key);
    }));
    s.el.querySelector(".cmp-focus").addEventListener("click", () =>
      setZoom(Math.max(...sides.map(x => extent(x.item))) / extent(s.item)));
    /* Glisser pour faire tourner l'objet ; pincer pour zoomer. */
    const pointers = new Map();
    s.stage.addEventListener("pointerdown", e => { pointers.set(e.pointerId, e); s.stage.setPointerCapture(e.pointerId); });
    s.stage.addEventListener("pointermove", e => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      if (pointers.size === 1) {
        s.body.children[0].rotation.y += (e.clientX - prev.clientX) * 0.009;
        s.body.rotation.x = Math.min(Math.max(s.body.rotation.x + (e.clientY - prev.clientY) * 0.005, -1.2), 1.2);
      } else {
        const other = [...pointers.values()].find(p => p.pointerId !== e.pointerId);
        const before = Math.hypot(prev.clientX - other.clientX, prev.clientY - other.clientY);
        const after = Math.hypot(e.clientX - other.clientX, e.clientY - other.clientY);
        if (before > 0) setZoom(goal * after / before);
      }
      pointers.set(e.pointerId, e);
    });
    ["pointerup", "pointercancel"].forEach(t => s.stage.addEventListener(t, e => pointers.delete(e.pointerId)));
    s.stage.addEventListener("wheel", e => { e.preventDefault(); setZoom(goal * Math.exp(-e.deltaY * 0.002)); }, { passive: false });
  });
  panel.querySelectorAll("[data-zoom]").forEach(btn => btn.addEventListener("click", () => setZoom(goal * Number(btn.dataset.zoom))));
  panel.querySelector(".cmp-reset").addEventListener("click", () => setZoom(1));
  panel.querySelector(".cmp-exit").addEventListener("click", close);
  window.addEventListener("keydown", e => { if (e.key === "Escape" && raf) close(); });

  return { open, close, isOpen: () => raf !== 0, refresh: () => { if (raf) fillSelects(); } };
}
