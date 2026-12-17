/* Station spatiale internationale en temps réel.
   - Position : éléments orbitaux (TLE) du suivi NORAD publiés par CelesTrak, propagés dans le navigateur (SGP4, satellite.js).
   - Globe : CesiumJS (open source, Apache 2.0) avec l'imagerie publique de la NASA (GIBS) : aucune clé, aucun service payant.
   - Quatre vues : Terre entière, Orbite (caméra qui suit la station), Station (maquette vue de près), Cupola (point de vue des astronautes). */

const CESIUM = "1.148.1";
const CBASE = "https://cdn.jsdelivr.net/npm/cesium@" + CESIUM + "/Build/Cesium/";
const SATJS = "https://cdn.jsdelivr.net/npm/satellite.js@5.0.0/dist/satellite.min.js";
const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
/* Éléments de secours (CelesTrak, 16 déc. 2026) : servent seulement si aucune source n'est joignable. */
const FALLBACK = {
  name: "ISS (ZARYA)", source: "secours",
  line1: "1 25544U 98067A   26350.86939867  .00005630  00000+0  10689-3 0  9992",
  line2: "2 25544  51.6312 115.9453 0007056 136.8403 223.3140 15.49902583600075"
};
const RE = 6378.137; // km
const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const WIND = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
const compass = az => WIND[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
const nf0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const VIEWS = {
  terre: { label: "Terre", hint: "Le globe entier, avec la trajectoire de la station." },
  orbite: { label: "Orbite", hint: "La caméra suit la station sur son orbite." },
  station: { label: "Station", hint: "La station vue de près (maquette simplifiée)." },
  cupola: { label: "Cupola", hint: "Le point de vue des astronautes depuis la Cupola." }
};

const scripts = new Map();
function loadScript(src) {
  if (!scripts.has(src)) scripts.set(src, new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = src; s.async = true; s.crossOrigin = "anonymous";
    s.onload = ok; s.onerror = () => { scripts.delete(src); ko(new Error("chargement impossible : " + src)); };
    document.head.appendChild(s);
  }));
  return scripts.get(src);
}
let tlePromise = null;
const tleOnce = () => tlePromise || (tlePromise = getTle());
/* À appeler dès qu'on devine que la vue va s'ouvrir (survol du bouton, approche de la Terre) : télécharge en avance. */
export function preloadISS() { loadLibs().catch(() => {}); tleOnce(); }
async function loadLibs() {
  window.CESIUM_BASE_URL = CBASE;
  if (!document.getElementById("cesium-css")) {
    const l = document.createElement("link");
    l.id = "cesium-css"; l.rel = "stylesheet"; l.href = CBASE + "Widgets/widgets.css";
    document.head.appendChild(l);
  }
  await Promise.all([loadScript(CBASE + "Cesium.js"), loadScript(SATJS)]);
  if (!window.Cesium || !window.satellite) throw new Error("bibliothèques absentes");
}

/* ---- Éléments orbitaux ---- */
function tleEpoch(l1) {
  const yy = +l1.slice(18, 20), day = parseFloat(l1.slice(20, 32));
  return Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (day - 1) * 86400000;
}
function parseTle(text) {
  const lines = String(text).split(/\r?\n/).map(l => l.trimEnd()).filter(Boolean);
  const i = lines.findIndex(l => l.startsWith("1 25544"));
  if (i < 0 || !(lines[i + 1] || "").startsWith("2 25544")) return null;
  return { name: "ISS (ZARYA)", line1: lines[i], line2: lines[i + 1] };
}
async function getTle() {
  const tries = [
    async () => { const r = await fetch("/api/iss"); if (!r.ok) throw 0; const d = await r.json(); if (!d.line1) throw 0; return { ...d }; },
    async () => { const r = await fetch("https://api.wheretheiss.at/v1/satellites/25544/tles?format=text"); if (!r.ok) throw 0; const t = parseTle(await r.text()); if (!t) throw 0; return { ...t, source: "wheretheiss.at" }; }
  ];
  for (const t of tries) {
    try { const tle = await t(); tle.epoch = tleEpoch(tle.line1); localStorage.setItem("almageste-iss-tle", JSON.stringify(tle)); return tle; } catch { /* source suivante */ }
  }
  try { const c = JSON.parse(localStorage.getItem("almageste-iss-tle")); if (c && c.line1) { c.source = (c.source || "") + " (mémorisé)"; c.epoch = tleEpoch(c.line1); return c; } } catch { /* rien en mémoire */ }
  return { ...FALLBACK, epoch: tleEpoch(FALLBACK.line1) };
}

/* ---- Calculs ---- */
function makeOrbit(tle) {
  const sat = window.satellite;
  const rec = sat.twoline2satrec(tle.line1, tle.line2);
  const periodMin = 2 * Math.PI / rec.no;
  function at(date) {
    const pv = sat.propagate(rec, date);
    if (!pv || !pv.position || typeof pv.position.x !== "number") return null;
    const gm = sat.gstime(date);
    const ecf = sat.eciToEcf(pv.position, gm);
    const gd = sat.eciToGeodetic(pv.position, gm);
    const v = pv.velocity;
    return { ecf, lat: gd.latitude * DEG, lon: ((gd.longitude * DEG + 540) % 360) - 180, alt: gd.height, speed: Math.hypot(v.x, v.y, v.z) };
  }
  return { rec, at, periodMin };
}
/* Direction du Soleil dans le repère terrestre (précision ~0,01°, suffisante pour jour/nuit). */
function sunUnit(date) {
  const n = date.getTime() / 864e5 + 2440587.5 - 2451545.0;
  const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (((280.460 + 0.9856474 * n) % 360) + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const x = Math.cos(lam), y = Math.cos(eps) * Math.sin(lam), z = Math.sin(eps) * Math.sin(lam);
  const th = window.satellite.gstime(date), c = Math.cos(th), s = Math.sin(th);
  return [x * c + y * s, -x * s + y * c, z];
}
function isLit(ecf, date) {
  const s = sunUnit(date);
  const dot = ecf.x * s[0] + ecf.y * s[1] + ecf.z * s[2];
  if (dot > 0) return true;
  return ecf.x * ecf.x + ecf.y * ecf.y + ecf.z * ecf.z - dot * dot > RE * RE;
}
function nextSunEvent(orbit, from) {
  const first = orbit.at(from); if (!first) return null;
  const lit0 = isLit(first.ecf, from);
  for (let t = from.getTime() + 15000; t < from.getTime() + 110 * 60000; t += 15000) {
    const d = new Date(t), p = orbit.at(d);
    if (p && isLit(p.ecf, d) !== lit0) return { t, toLit: !lit0 };
  }
  return null;
}
function findPasses(orbit, latDeg, lonDeg, start, days) {
  const sat = window.satellite;
  const gd = { latitude: latDeg * RAD, longitude: lonDeg * RAD, height: 0 };
  const up = [Math.cos(gd.latitude) * Math.cos(gd.longitude), Math.cos(gd.latitude) * Math.sin(gd.longitude), Math.sin(gd.latitude)];
  const out = []; let cur = null;
  const end = start + days * 864e5;
  for (let t = start; t < end; t += 20000) {
    const d = new Date(t), p = orbit.at(d);
    if (!p) continue;
    const la = sat.ecfToLookAngles(gd, p.ecf), el = la.elevation * DEG, az = la.azimuth * DEG;
    if (el > 0) {
      const s = sunUnit(d), sunEl = Math.asin(up[0] * s[0] + up[1] * s[1] + up[2] * s[2]) * DEG;
      const seen = el >= 10 && sunEl < -6 && isLit(p.ecf, d);
      if (!cur) cur = { start: t, startAz: az, max: 0, vis: false, visStart: 0, visEnd: 0 };
      cur.end = t; cur.endAz = az;
      if (el > cur.max) { cur.max = el; cur.maxT = t; cur.maxAz = az; }
      if (seen) { if (!cur.vis) { cur.vis = true; cur.visStart = t; cur.visStartAz = az; } cur.visEnd = t; cur.visEndAz = az; }
    } else if (cur) { out.push(cur); cur = null; }
  }
  return out;
}

/* ---- Interface ---- */
const state = { root: null, viewer: null, orbit: null, tle: null, view: "orbite", busy: null, hero: null, timer: 0, passes: null };

function buildDom(hero) {
  const root = document.createElement("section");
  root.className = "iss"; root.hidden = true;
  root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Station spatiale internationale en direct");
  root.innerHTML =
    '<div class="iss-globe"></div>' +
    '<div class="iss-cupola" hidden></div>' +
    '<div class="iss-load"><div class="iss-earth" aria-hidden="true"></div><span>Chargement du globe…</span></div>' +
    '<header class="iss-top">' +
      '<div class="iss-title"><b>Station spatiale internationale</b><span class="iss-live" id="iss-live">● EN DIRECT</span></div>' +
      '<div class="iss-views" role="tablist"></div>' +
      '<button type="button" class="iss-close" aria-label="Fermer la vue de la station" title="Fermer (Échap)">✕</button>' +
    '</header>' +
    '<aside class="iss-data" id="iss-data" aria-live="off">' +
      '<button type="button" class="iss-fold" aria-expanded="true" title="Replier ce panneau"></button><span class="iss-fold-label">Position</span>' +
      '<div class="iss-grid">' +
        '<div><small>Latitude</small><b id="iss-lat">—</b></div><div><small>Longitude</small><b id="iss-lon">—</b></div>' +
        '<div><small>Altitude</small><b id="iss-alt">—</b></div><div><small>Vitesse</small><b id="iss-spd">—</b></div>' +
      '</div>' +
      '<div class="iss-sun" id="iss-sun"></div>' +
      '<div class="iss-meta" id="iss-meta"></div>' +
    '</aside>' +
    '<aside class="iss-pass" id="iss-passbox">' +
      '<button type="button" class="iss-fold" aria-expanded="true" title="Replier ce panneau"></button><span class="iss-fold-label">Passages visibles</span>' +
      '<button type="button" class="iss-pass-btn" id="iss-pass-btn">Quand la voir depuis chez moi ?</button>' +
      '<form class="iss-pass-form" id="iss-pass-form"><input id="iss-pass-in" inputmode="decimal" placeholder="ou latitude, longitude (48.85, 2.35)" aria-label="Latitude et longitude"><button type="submit">OK</button></form>' +
      '<div class="iss-pass-out" id="iss-pass-out"></div>' +
    '</aside>' +
    '<footer class="iss-foot">' +
      '<div class="iss-time">' +
        '<button type="button" data-rate="1" class="is-on" title="Temps réel">Direct</button>' +
        '<button type="button" data-rate="10" title="Dix fois plus vite">×10</button>' +
        '<button type="button" data-rate="100" title="Cent fois plus vite">×100</button>' +
        '<button type="button" data-rate="0" title="Figer le temps">❚❚</button>' +
        '<span id="iss-clock"></span>' +
      '</div>' +
      '<div class="iss-opts">' +
        '<label><input type="checkbox" id="iss-o-track" checked> Trajectoire</label>' +
        '<label><input type="checkbox" id="iss-o-night" checked> Lumières des villes</label>' +
        '<label title="Image réelle de la veille (nuages compris) ; des bandes noires subsistent entre les passages du satellite."><input type="checkbox" id="iss-o-day"> Imagerie de la veille</label>' +
      '</div>' +
      '<div class="iss-credit"></div>' +
    '</footer>';
  hero.appendChild(root);
  const tabs = root.querySelector(".iss-views");
  Object.entries(VIEWS).forEach(([k, v]) => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.view = k; b.setAttribute("role", "tab"); b.textContent = v.label; b.title = v.hint;
    tabs.appendChild(b);
  });
  return root;
}

const $ = id => state.root.querySelector("#" + id);

async function pickDailyDate() {
  for (let back = 1; back <= 3; back++) {
    const d = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10);
    try {
      const r = await fetch(GIBS + "/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/" + d + "/GoogleMapsCompatible_Level9/3/2/4.jpg", { method: "HEAD" });
      if (r.ok) return d;
    } catch { /* on essaie la veille de la veille */ }
  }
  return null;
}

async function buildViewer() {
  const C = window.Cesium;
  const box = state.root.querySelector(".iss-globe");
  const viewer = new C.Viewer(box, {
    baseLayer: false, animation: false, timeline: false, baseLayerPicker: false, geocoder: false, homeButton: false,
    sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
    vrButton: false, creditContainer: state.root.querySelector(".iss-credit"), msaaSamples: 4
  });
  const scene = viewer.scene, globe = scene.globe;
  globe.baseColor = C.Color.fromCssColorString("#0a1a33");
  globe.enableLighting = true;
  globe.showGroundAtmosphere = true;
  globe.nightFadeOutDistance = 4e7; globe.nightFadeInDistance = 1e5;
  scene.skyAtmosphere.show = true;
  scene.highDynamicRange = false;
  viewer.useBrowserRecommendedResolution = false;
  viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
  scene.fog.enabled = false;
  viewer.clock.shouldAnimate = true;
  viewer.clock.currentTime = C.JulianDate.now();

  const tile = (url, max, credit, ext) => new C.UrlTemplateImageryProvider({
    url, maximumLevel: max, credit, minimumLevel: 0
  });
  const layers = viewer.imageryLayers;
  const base = layers.addImageryProvider(tile(GIBS + "/BlueMarble_NextGeneration/default/2004-08/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg", 8, "NASA GIBS · Blue Marble"));
  base.dayAlpha = 1; base.nightAlpha = 0.18; // la face nuit reste sombre
  const night = layers.addImageryProvider(tile(GIBS + "/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png", 8, "NASA GIBS · VIIRS Black Marble"));
  night.dayAlpha = 0; night.nightAlpha = 1; night.brightness = 1.6;
  return { viewer, night, layers, tile };
}

/* Maquette simplifiée de la station : x = sens de marche, y = poutre, z = vers la Terre. */
function addModel(viewer, frame) {
  const C = window.Cesium;
  const parts = [];
  const mat = (css) => C.Color.fromCssColorString(css);
  const local = new C.Cartesian3(), world = new C.Cartesian3();
  const place = (off, rotQ) => ({
    position: new C.CallbackProperty(time => {
      frame.ensure(time);
      if (!frame.pos) return undefined;
      C.Cartesian3.fromElements(off[0], off[1], off[2], local);
      C.Matrix3.multiplyByVector(frame.rot, local, world);
      return C.Cartesian3.add(frame.pos, world, new C.Cartesian3());
    }, false),
    orientation: new C.CallbackProperty(time => (frame.ensure(time), rotQ) ? C.Quaternion.multiply(frame.q, rotQ, new C.Quaternion()) : frame.q, false)
  });
  const box = (dims, off, color) => parts.push(viewer.entities.add({ ...place(off), box: { dimensions: new C.Cartesian3(...dims), material: mat(color) } }));
  const alongX = C.Quaternion.fromAxisAngle(C.Cartesian3.UNIT_Y, Math.PI / 2);
  const cyl = (len, r, off, color) => parts.push(viewer.entities.add({ ...place(off, alongX), cylinder: { length: len, topRadius: r, bottomRadius: r, material: mat(color) } }));
  box([3, 109, 3], [0, 0, 0], "#b9bcc4");                       // poutre principale
  [-45.5, -28.5, 28.5, 45.5].forEach(y => { box([35, 12, 0.4], [18.5, y, -2], "#26407a"); box([35, 12, 0.4], [-18.5, y, -2], "#26407a"); }); // panneaux solaires
  box([10, 3, 7], [0, -12, 3], "#e8e8ee"); box([10, 3, 7], [0, 12, 3], "#e8e8ee"); // radiateurs
  cyl(44, 2.2, [0, 0, 5], "#d4d6dc");                            // modules habités
  cyl(14, 2.2, [-27, 0, 5], "#c6c8cf"); cyl(10, 1.8, [27, 0, 5], "#c6c8cf");
  cyl(12, 2, [0, 0, 11], "#d4d6dc");                             // module perpendiculaire (vers la Terre)
  return parts;
}

function buildScene(ctx) {
  const C = window.Cesium, { viewer } = ctx;
  const frame = { pos: null, rot: new C.Matrix3(), q: new C.Quaternion(), heading: 0, speed: 0 };
  ctx.frame = frame;
  const issEntity = viewer.entities.add({
    position: new C.CallbackProperty(time => (frame.ensure(time), frame.pos), false),
    point: { pixelSize: 10, color: C.Color.fromCssColorString("#ffd98a"), outlineColor: C.Color.fromCssColorString("#0c1224"), outlineWidth: 2, disableDepthTestDistance: Infinity },
    label: { text: "ISS", font: "600 14px Inter, sans-serif", fillColor: C.Color.fromCssColorString("#ffd98a"), outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(16, -14), disableDepthTestDistance: Infinity }
  });
  ctx.issEntity = issEntity;
  ctx.model = addModel(viewer, frame);
  /* Trajectoire : dix minutes passées, une orbite à venir, et sa projection sur le sol. */
  ctx.track = { past: [], future: [], gpast: [], gfuture: [], base: 0 };
  const line = (get, color, width) => viewer.entities.add({ polyline: { positions: new C.CallbackProperty(get, false), width, material: color, arcType: C.ArcType.NONE } });
  const gold = C.Color.fromCssColorString("#ffd98a");
  ctx.lines = [
    line(() => ctx.track.future, gold.withAlpha(0.95), 2.5),
    line(() => ctx.track.past, gold.withAlpha(0.35), 2),
    line(() => ctx.track.gfuture, C.Color.fromCssColorString("#86c4bc").withAlpha(0.8), 2),
    line(() => ctx.track.gpast, C.Color.fromCssColorString("#86c4bc").withAlpha(0.3), 1.5)
  ];

  const tmp = new C.Cartesian3();
  function updateFrame(time) {
    const date = C.JulianDate.toDate(time);
    const p = ctx.orbit.at(date); if (!p) return;
    ctx.cur = p; ctx.date = date;
    const pos = C.Cartesian3.fromElements(p.ecf.x * 1000, p.ecf.y * 1000, p.ecf.z * 1000, frame.pos || new C.Cartesian3());
    const p2 = ctx.orbit.at(new Date(date.getTime() + 4000));
    const ahead = p2 ? C.Cartesian3.fromElements(p2.ecf.x * 1000, p2.ecf.y * 1000, p2.ecf.z * 1000, new C.Cartesian3()) : null;
    frame.pos = pos;
    if (ahead) {
      const enu = C.Transforms.eastNorthUpToFixedFrame(pos);
      const inv = C.Matrix4.inverseTransformation(enu, new C.Matrix4());
      const d = C.Matrix4.multiplyByPointAsVector(inv, C.Cartesian3.subtract(ahead, pos, tmp), new C.Cartesian3());
      frame.heading = Math.atan2(d.x, d.y);
      const xv = C.Cartesian3.normalize(C.Cartesian3.subtract(ahead, pos, new C.Cartesian3()), new C.Cartesian3());
      const zv = C.Cartesian3.negate(C.Cartesian3.normalize(pos, new C.Cartesian3()), new C.Cartesian3());
      const yv = C.Cartesian3.normalize(C.Cartesian3.cross(zv, xv, new C.Cartesian3()), new C.Cartesian3());
      const xo = C.Cartesian3.normalize(C.Cartesian3.cross(yv, zv, new C.Cartesian3()), new C.Cartesian3());
      C.Matrix3.fromArray([xo.x, xo.y, xo.z, yv.x, yv.y, yv.z, zv.x, zv.y, zv.z], 0, frame.rot);
      C.Quaternion.fromRotationMatrix(frame.rot, frame.q);
    }
    if (Math.abs(date.getTime() - ctx.track.base) > 30000 || !ctx.track.future.length) rebuildTrack(date);
  }
  function rebuildTrack(date) {
    const t = ctx.track; t.base = date.getTime();
    t.past = []; t.future = []; t.gpast = []; t.gfuture = [];
    for (let m = -12; m <= 96; m += 1) {
      const p = ctx.orbit.at(new Date(date.getTime() + m * 60000)); if (!p) continue;
      const a = C.Cartesian3.fromElements(p.ecf.x * 1000, p.ecf.y * 1000, p.ecf.z * 1000);
      const g = C.Cartesian3.fromDegrees(p.lon, p.lat, 2000);
      if (m <= 0) { t.past.push(a); t.gpast.push(g); }
      if (m >= 0) { t.future.push(a); t.gfuture.push(g); }
    }
  }
  /* Les entités sont mises à jour avant la scène : la position se calcule à la demande, pour la même date, sans retard d'une image. */
  let lastT = null;
  frame.ensure = time => { if (lastT && C.JulianDate.equals(lastT, time)) return; lastT = C.JulianDate.clone(time); updateFrame(time); };
  viewer.scene.preUpdate.addEventListener((scene, time) => frame.ensure(time));
  return frame;
}

/* ---- Caméra ---- */
const cam = { az: 0.6, el: -0.45, range: { orbite: 3.4e6, station: 260 }, yaw: 0, pitch: -0.5, fov: 70 };
const LIMITS = { orbite: [3e5, 3e7], station: [25, 3000] };

function applyCamera() {
  const ctx = state, C = window.Cesium, v = ctx.viewer, f = ctx.ctx && ctx.ctx.frame;
  if (!v || !f || !f.pos) return;
  const view = ctx.view;
  if (view === "orbite" || view === "station") {
    v.camera.lookAt(f.pos, new C.HeadingPitchRange(cam.az, cam.el, cam.range[view]));
  } else if (view === "cupola") {
    v.camera.setView({ destination: f.pos, orientation: { heading: f.heading + cam.yaw, pitch: cam.pitch, roll: 0 } });
  }
}

function setView(name) {
  if (!VIEWS[name] || !state.viewer) return;
  const C = window.Cesium, v = state.viewer, sc = v.scene.screenSpaceCameraController;
  const prev = state.view;
  state.view = name;
  v.camera.lookAtTransform(C.Matrix4.IDENTITY);
  v.camera.frustum.fov = (name === "cupola" ? cam.fov : 60) * RAD;
  sc.enableInputs = name === "terre";
  state.ctx.issEntity.show = name !== "cupola";
  state.ctx.model.forEach(e => { e.show = name === "station"; });
  state.ctx.issEntity.point.show = name !== "station";
  state.ctx.issEntity.label.show = name !== "station";
  state.root.querySelector(".iss-cupola").hidden = name !== "cupola";
  state.root.querySelectorAll(".iss-views button").forEach(b => { const on = b.dataset.view === name; b.classList.toggle("is-on", on); b.setAttribute("aria-selected", on); });
  if (name === "terre") {
    const p = state.ctx.cur;
    v.camera.flyTo({ destination: C.Cartesian3.fromDegrees(p ? p.lon : 0, p ? p.lat : 20, 2.6e7), duration: prev ? 1.4 : 0 });
  } else if (name === "cupola") {
    cam.yaw = 0; cam.pitch = -0.5;
  } else if (name === "station") {
    cam.az = 0.9; cam.el = -0.35; cam.range.station = 260;
  } else {
    cam.az = 0.6; cam.el = -0.45; cam.range.orbite = Math.min(Math.max(cam.range.orbite, 8e5), 6e6);
  }
  applyCamera();
}

function bindPointer(canvas) {
  const pts = new Map(); let last = 0;
  canvas.addEventListener("pointerdown", e => { if (state.view === "terre") return; pts.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId); last = 0; });
  const up = e => { pts.delete(e.pointerId); last = 0; };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId) || state.view === "terre") return;
    const [px, py] = pts.get(e.pointerId), dx = e.clientX - px, dy = e.clientY - py;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (last) zoomBy(last / d);
      last = d; return;
    }
    if (state.view === "cupola") {
      const k = cam.fov * RAD / canvas.clientHeight;
      cam.yaw -= dx * k; cam.pitch = Math.max(-Math.PI / 2, Math.min(0.5, cam.pitch + dy * k));
    } else {
      cam.az -= dx * 0.006; cam.el = Math.max(-1.5, Math.min(1.2, cam.el + dy * 0.005));
    }
  });
  canvas.addEventListener("wheel", e => { if (state.view === "terre") return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
}
function zoomBy(k) {
  const v = state.view;
  if (v === "cupola") { cam.fov = Math.max(25, Math.min(110, cam.fov * k)); state.viewer.camera.frustum.fov = cam.fov * RAD; }
  else if (LIMITS[v]) cam.range[v] = Math.max(LIMITS[v][0], Math.min(LIMITS[v][1], cam.range[v] * k));
}

/* ---- Tableau de bord ---- */
function fmtDur(ms) {
  const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60);
  return m + " min " + String(s % 60).padStart(2, "0") + " s";
}
function refreshPanel() {
  const ctx = state.ctx; if (!ctx || !ctx.cur) return;
  const p = ctx.cur, d = ctx.date;
  $("iss-lat").textContent = nf2.format(Math.abs(p.lat)) + "° " + (p.lat >= 0 ? "N" : "S");
  $("iss-lon").textContent = nf2.format(Math.abs(p.lon)) + "° " + (p.lon >= 0 ? "E" : "O");
  $("iss-alt").textContent = nf1.format(p.alt) + " km";
  $("iss-spd").textContent = nf0.format(p.speed * 3600) + " km/h";
  const lit = isLit(p.ecf, d);
  if (!ctx.ev || ctx.ev.t < d.getTime() || ctx.evAt > d.getTime() || d.getTime() - ctx.evAt > 20000) { ctx.ev = nextSunEvent(ctx.orbit, d); ctx.evAt = d.getTime(); }
  $("iss-sun").innerHTML = (lit ? "☀ En plein Soleil" : "☾ Dans l'ombre de la Terre") +
    (ctx.ev ? "<small>" + (ctx.ev.toLit ? "Lever du Soleil" : "Coucher du Soleil") + " orbital dans " + fmtDur(ctx.ev.t - d.getTime()) + "</small>" : "");
  const age = (d.getTime() - ctx.tle.epoch) / 864e5;
  $("iss-meta").innerHTML = "Un tour de la Terre en " + nf1.format(ctx.orbit.periodMin) + " min · 16 levers de Soleil par jour<br>" +
    "Éléments orbitaux du " + new Date(ctx.tle.epoch).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + " (" + (age < 1 ? "moins d'un jour" : nf1.format(age) + " j") + ") · " + ctx.tle.source +
    (age > 10 ? "<br><b class='iss-warn'>Éléments anciens : la position peut s'écarter de plusieurs dizaines de km.</b>" : "");
  const rate = state.viewer.clock.multiplier, live = state.viewer.clock.shouldAnimate && rate === 1 && Math.abs(d.getTime() - Date.now()) < 3000;
  const el = $("iss-live"); el.textContent = live ? "● EN DIRECT" : (state.viewer.clock.shouldAnimate ? "◔ SIMULATION ×" + rate : "❚❚ PAUSE");
  el.classList.toggle("is-sim", !live);
  $("iss-clock").textContent = d.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/* ---- Passages visibles ---- */
function showPasses(lat, lon, label) {
  const out = $("iss-pass-out");
  const list = findPasses(state.ctx.orbit, lat, lon, Date.now(), 5).filter(p => p.vis).slice(0, 6);
  state.passes = { lat, lon, list };
  if (!list.length) { out.innerHTML = "<p>Aucun passage visible à l'œil nu dans les 5 prochains jours " + label + ". Il faut que la station soit éclairée tandis que le ciel est sombre (crépuscule ou aube).</p>"; return; }
  const fmt = t => new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  out.innerHTML = "<p>Prochains passages visibles " + label + " (heure locale) :</p><ol>" + list.map(p =>
    "<li><b>" + fmt(p.visStart) + "</b><span>De " + compass(p.visStartAz) + " à " + compass(p.visEndAz) + " · hauteur max " + Math.round(p.max) + "° · " + fmtDur(p.visEnd - p.visStart + 20000) + "</span></li>").join("") + "</ol>" +
    "<p class='iss-small'>Calcul d'après les éléments orbitaux ; fiable pour quelques jours.</p>";
}
async function approxLocate(why) {
  const out = $("iss-pass-out");
  try {
    const r = await fetch("/api/where"); if (!r.ok) throw 0;
    const d = await r.json(); if (!isFinite(d.lat)) throw 0;
    showPasses(d.lat, d.lon, "près de " + (d.city || "chez vous") + " (position approximative)");
  } catch {
    out.innerHTML = "<p>" + why + " Saisissez latitude et longitude ci-dessus (par exemple 48.85, 2.35).</p>";
  }
}
function locate() {
  const out = $("iss-pass-out");
  if (!navigator.geolocation) { approxLocate("La localisation précise n'est pas disponible ici."); return; }
  out.innerHTML = "<p>Localisation en cours… le navigateur peut vous demander l'autorisation. La position reste dans votre navigateur.</p>";
  navigator.geolocation.getCurrentPosition(
    pos => showPasses(pos.coords.latitude, pos.coords.longitude, "chez vous"),
    err => approxLocate(err && err.code === 1
      ? "La localisation précise est bloquée (autorisation du site, ou service de localisation du système)."
      : "Votre appareil n'a pas pu donner sa position précise."),
    { timeout: 20000, maximumAge: 600000 });
}

/* ---- Ouverture / fermeture ---- */
export const _state = state; // pour les essais
export function issIsOpen() { return !!state.root && !state.root.hidden; }

export async function openISS(hero, view = "orbite") {
  state.hero = hero;
  if (!VIEWS[view]) view = "orbite";
  if (!state.root) {
    state.root = buildDom(hero);
    state.root.querySelector(".iss-close").addEventListener("click", closeISS);
    /* Les deux panneaux latéraux se replient ; le choix est mémorisé. */
    let folded = {};
    try { folded = JSON.parse(localStorage.getItem("almageste-iss-fold")) || {}; } catch { folded = {}; }
    state.root.querySelectorAll("aside").forEach(box => {
      const btn = box.querySelector(".iss-fold");
      const set = on => { box.classList.toggle("is-folded", on); btn.setAttribute("aria-expanded", String(!on)); btn.title = on ? "Déplier ce panneau" : "Replier ce panneau"; };
      set(!!folded[box.id]);
      btn.addEventListener("click", () => { const on = !box.classList.contains("is-folded"); set(on); folded[box.id] = on; try { localStorage.setItem("almageste-iss-fold", JSON.stringify(folded)); } catch { /* mémoire indisponible */ } });
    });
    state.root.querySelector(".iss-views").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setView(b.dataset.view); });
    state.root.querySelector("#iss-pass-btn").addEventListener("click", locate);
    state.root.querySelector("#iss-pass-form").addEventListener("submit", e => {
      e.preventDefault();
      const m = $("iss-pass-in").value.replace(",", " ").trim().split(/\s+/).map(Number);
      if (m.length === 2 && m.every(isFinite) && Math.abs(m[0]) <= 90 && Math.abs(m[1]) <= 180) showPasses(m[0], m[1], "à cet endroit");
      else $("iss-pass-out").innerHTML = "<p>Format attendu : latitude, longitude, par exemple 48.85, 2.35.</p>";
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && issIsOpen()) closeISS(); });
  }
  state.root.hidden = false;
  hero.classList.add("iss-open"); document.body.classList.add("iss-open");
  const load = state.root.querySelector(".iss-load");
  const hold = ms => new Promise(ok => setTimeout(ok, ms));
  /* La Terre reste à l'écran quelques secondes, pour le style (et laisser les images se poser). */
  if (state.viewer) { load.hidden = false; state.viewer.useDefaultRenderLoop = true; state.viewer.resize(); setView(view); await hold(1500); load.hidden = true; return issSummary(); }
  if (state.busy) { await state.busy; setView(view); return issSummary(); }
  const t0 = performance.now();
  load.hidden = false; load.querySelector("span").textContent = "Chargement du globe…";
  state.busy = (async () => {
    try {
      const tleP = tleOnce();
      await loadLibs();
      const [tle, built] = await Promise.all([tleP, buildViewer()]);
      state.tle = tle;
      state.orbit = makeOrbit(tle);
      const ctx = { ...built, orbit: state.orbit, tle };
      state.ctx = ctx; state.viewer = built.viewer;
      buildScene(ctx);
      ctx.viewer.scene.preRender.addEventListener(applyCamera);
      bindPointer(built.viewer.canvas);
      bindControls(built);
      state.timer = setInterval(refreshPanel, 500);
      // premier calcul de position avant d'afficher
      built.viewer.render();
      setView(view);
      refreshPanel();
      await hold(Math.max(0, 12000 - (performance.now() - t0)));
      load.hidden = true;
    } catch (err) {
      load.querySelector("span").textContent = "Impossible de charger le globe (" + (err && err.message ? err.message : "réseau") + "). Vérifiez la connexion et réessayez.";
      state.busy = null;
      throw err;
    }
  })();
  await state.busy;
  state.busy = null;
  return issSummary();
}

function bindControls(built) {
  const root = state.root, v = built.viewer;
  root.querySelector(".iss-time").addEventListener("click", e => {
    const b = e.target.closest("button[data-rate]"); if (!b) return;
    const r = +b.dataset.rate;
    if (r === 0) v.clock.shouldAnimate = false;
    else { v.clock.shouldAnimate = true; v.clock.multiplier = r; if (r === 1) v.clock.currentTime = window.Cesium.JulianDate.now(); }
    root.querySelectorAll(".iss-time button").forEach(x => x.classList.toggle("is-on", x === b));
    refreshPanel();
  });
  $("iss-o-track").addEventListener("change", e => state.ctx.lines.forEach(l => { l.show = e.target.checked; }));
  $("iss-o-night").addEventListener("change", e => { built.night.show = e.target.checked; });
  const day = $("iss-o-day");
  day.addEventListener("change", async e => {
    if (built.day === undefined) { // choisie à la demande : évite une requête au chargement
      day.disabled = true;
      const date = await pickDailyDate();
      built.day = date ? built.layers.addImageryProvider(built.tile(GIBS + "/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/" + date + "/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg", 9, "NASA GIBS · VIIRS " + date)) : null;
      if (built.day) built.day.nightAlpha = 0.1; else day.parentElement.title = "Imagerie de la veille indisponible pour le moment.";
      day.disabled = !built.day && true;
      if (!built.day) { day.checked = false; return; }
    }
    if (built.day) built.day.show = day.checked;
  });
}

export function closeISS() {
  if (!state.root) return;
  state.root.hidden = true;
  if (state.hero) state.hero.classList.remove("iss-open");
  document.body.classList.remove("iss-open");
  if (state.viewer) { state.viewer.useDefaultRenderLoop = false; }
}
export function issSummary() {
  const c = state.ctx;
  if (!c || !c.cur) return "La vue de la station est ouverte (chargement en cours).";
  const p = c.cur, lit = isLit(p.ecf, c.date);
  return "Vue ISS ouverte (" + VIEWS[state.view].label + "). La station est à " + nf2.format(Math.abs(p.lat)) + "° " + (p.lat >= 0 ? "N" : "S") + ", " + nf2.format(Math.abs(p.lon)) + "° " + (p.lon >= 0 ? "E" : "O") +
    ", à " + nf0.format(p.alt) + " km d'altitude, à " + nf0.format(p.speed * 3600) + " km/h ; " + (lit ? "elle est en plein Soleil." : "elle est dans l'ombre de la Terre.") +
    " Éléments orbitaux du " + new Date(c.tle.epoch).toLocaleDateString("fr-FR") + " (" + c.tle.source + ").";
}
