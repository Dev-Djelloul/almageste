/* Objets du catalogue (astéroïdes, planètes naines, comètes, lunes, sondes) :
   créés dans la scène à la demande, pour ne pas l'encombrer. */
import { SMALL, MOONS_ALL, CRAFT, CRAFT_EPHEM } from "./catalog.js?v=2";
import { createShapes, NASA_SHAPES } from "./shapes.js?v=5";
import { SB } from "./smallbodies.js?v=1";
import { NASA_CRAFT, BUILDERS, stripFrames } from "./craftmodels.js?v=1";
import { missionHtml, MISSIONS, toJD } from "./missions.js?v=2";
import { SMALL_DESC, RELATED_CRAFT, FAMILY, ORBIT_CLASS } from "./smallfacts.js?v=2";

const D = Math.PI / 180;
const K = 0.01720209895; // constante de Gauss (rad/jour, UA)
const AU_KM = 1.495978707e8;

/* Position héliocentrique écliptique (UA) depuis les éléments [e, q, i, Ω, ω, Tp]. */
function kepler(el, jd) {
  const [e, q, i, Om, w, Tp] = el;
  const dt = jd - Tp;
  let x, y;
  if (e < 0.9999) {
    const a = q / (1 - e);
    let M = (K / Math.pow(a, 1.5) * dt) % (2 * Math.PI);
    if (M > Math.PI) M -= 2 * Math.PI; else if (M < -Math.PI) M += 2 * Math.PI;
    let E = e > 0.8 ? Math.PI * Math.sign(M || 1) : M;
    for (let n = 0; n < 50; n++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-10) break;
    }
    x = a * (Math.cos(E) - e); y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  } else if (e > 1.0001) {
    const a = q / (e - 1), M = K / Math.pow(a, 1.5) * dt;
    let H = Math.asinh(M / e);
    for (let n = 0; n < 60; n++) {
      const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1);
      H -= d;
      if (Math.abs(d) < 1e-10) break;
    }
    x = a * (e - Math.cosh(H)); y = a * Math.sqrt(e * e - 1) * Math.sinh(H);
  } else { // quasi parabolique : équation de Barker
    const W = 3 * K / Math.sqrt(2 * q * q * q) * dt;
    const s = Math.cbrt(W / 2 + Math.sqrt(W * W / 4 + 1));
    const t = s - 1 / s;
    x = q * (1 - t * t); y = 2 * q * t;
  }
  return toEcliptic(x, y, i, Om, w);
}
function toEcliptic(x, y, i, Om, w) {
  const cw = Math.cos(w * D), sw = Math.sin(w * D), cO = Math.cos(Om * D), sO = Math.sin(Om * D), ci = Math.cos(i * D), si = Math.sin(i * D);
  const xp = x * cw - y * sw, yp = x * sw + y * cw;
  return [xp * cO - yp * ci * sO, xp * sO + yp * ci * cO, yp * si];
}

const FR_MOON = {
  Lune: "Moon", Europe: "Europa", Hélické: "Helike", Lysithée: "Lysithea", Amalthée: "Amalthea", Thébé: "Thebe", Adrastée: "Adrastea", Aédée: "Aoede", Magaclite: "Megaclite",
  Encelade: "Enceladus", Téthys: "Tethys", Dioné: "Dione", Rhéa: "Rhea", Japet: "Iapetus", Phoebé: "Phoebe", Pollux: "Polydeuces",
  Épiméthée: "Epimetheus", Prométhée: "Prometheus", Pandore: "Pandora", Égéon: "Aegaeon", Cupidon: "Cupid", Rosalinde: "Rosalind",
  Juliette: "Juliet", Desdémone: "Desdemona", Ophélie: "Ophelia", Naïade: "Naiad", Galatée: "Galatea", Hippocampe: "Hippocamp",
  Protée: "Proteus", Néréide: "Nereid", Psamathée: "Psamathe", Laomédie: "Laomedeia"
};
export const fold = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const STORIES = [
  { date: "2026-04-01", label: "1er avril 2026", title: "Lancement d'Artemis II", target: "sc~artemis_2",
    text: "Le premier vol habité autour de la Lune depuis 1972." },
  { date: "2026-08-30", label: "30 août 2026", title: "Lancement du télescope Roman", target: "sc~roman_space_telescope",
    text: "Le télescope spatial Nancy Grace Roman part rejoindre le point de Lagrange L2." },
  { date: "2026-11-18", label: "18 novembre 2026", title: "Voyager 1 à un jour-lumière", target: "Voyager1",
    text: "La lumière met désormais près de 24 heures pour aller de la Terre à Voyager 1." },
  { date: "2026-11-21", label: "21 novembre 2026", title: "BepiColombo arrive à Mercure", target: "BepiColombo",
    text: "Mise en orbite de la mission européenne et japonaise autour de Mercure." },
  { date: "2026-12-03", label: "3 décembre 2026", title: "Europa Clipper frôle la Terre", target: "EuropaClipper",
    text: "Assistance gravitationnelle par la Terre, en route vers Jupiter." }
];

const PLACE_TEXT = {
  E: "En orbite terrestre", L1: "Au point de Lagrange L1", L2: "Au point de Lagrange L2", M: "En orbite autour de la Lune",
  O: "En orbite", S: "Posé à la surface", H: "En orbite autour du Soleil", V: "En croisière", X: "Mission terminée", C: "Projet ou lancement à venir"
};
const TARGET_KEY = {
  Terre: "Terre", Lune: "Terre:Lune", Mars: "Mars", Mercure: "Mercure", Saturne: "Saturne", Jupiter: "Jupiter", Titan: "Saturne:Titan",
  Vénus: "Venus", Soleil: "Soleil", Dimorphos: "sb~65803_didymos", Cérès: "sb~1_ceres", "67P": "sb~67p_churyumov_gerasimenko",
  Éros: "sb~433_eros", "Tempel 1": "sb~9p_tempel_1"
};

export function createExtras(ctx) {
  const { THREE, scene, allBodies, planets, moons, eclToScene, auToSceneRadius, moonColor, real, spacecraft, keepOutsidePlanets, addLabel, getJD, mergeVertices, envMap, lightCraft, gltfLoader } = ctx;
  const shapes = createShapes(THREE, mergeVertices, envMap);
  const follow = {};
  const planet = key => planets.find(p => p.elKey === key);
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 10000) / 10000; };
  const fmt = (n, d) => n.toLocaleString("fr-FR", { maximumFractionDigits: d || 0 });
  const day = jd => new Date((jd - 2440587.5) * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  /* ---------- Inventaire ---------- */
  const entries = {}; // clé -> fiche
  const items = [];
  const add = (key, data, item) => { entries[key] = data; items.push({ key, ...item }); };

  items.push({ key: "Soleil", name: "Soleil", cat: "planet" });
  planets.forEach(pp => items.push({ key: pp.elKey, name: real[pp.elKey].label, cat: "planet" }));

  const known = new Set();
  Object.keys(moons).forEach(pk => moons[pk].forEach(m => {
    known.add(pk + "~" + fold(FR_MOON[m.name] || m.name));
    items.push({ key: pk + ":" + m.name, name: m.name, cat: "planet", sub: real[pk].label });
  }));

  const smallById = {};
  SMALL.forEach(s => {
    const id = s.k.slice(3), key = "sb~" + id;
    smallById[id] = s;
    const cat = s.t === "comet" ? "comet" : "small";
    add(key, { type: "small", s, id }, { name: s.n, cat });
  });

  MOONS_ALL.forEach(([parent, name, a, P, r]) => {
    if (parent.startsWith("sb:")) {
      const id = parent.slice(3), host = smallById[id];
      if (!host) return;
      add("mn~" + id + "~" + name, { type: "moon", name, a, P, r, host: "sb~" + id, hostName: host.n }, { name, cat: "planet", sub: host.n });
    } else {
      const pk = parent === "Vénus" ? "Venus" : parent;
      if (known.has(pk + "~" + fold(name))) return;
      add("mn~" + pk + "~" + name, { type: "moon", name, a, P, r, host: pk, hostName: real[pk].label }, { name, cat: "planet", sub: real[pk].label });
    }
  });

  spacecraft.forEach(s => items.push({ key: s.key, name: s.name, cat: "craft" }));
  CRAFT.forEach(c => {
    const key = "sc~" + c.k.slice(3);
    add(key, { type: "craft", c }, { name: c.n, cat: "craft", sub: c.p === "X" ? "terminée" : c.p === "C" ? "projet" : "" });
  });

  /* ---------- Construction à la demande ---------- */
  const built = {};
  const lines = []; // orbites des objets du catalogue
  const persistent = new Set(["sb~1_ceres", "sb~134340_pluto"]);

  /* Survols : à la date d'une rencontre, la sonde et son astéroïde sont au même point de la scène (distances compressées).
     La cible est alors affichée avec la sonde et écartée d'elle, pour que les deux restent visibles. */
  const ENC = {}; // clé de la cible -> [{ craft, jd }]
  Object.keys(MISSIONS).forEach(craft => MISSIONS[craft].forEach(st => {
    if (st[2] && st[2].startsWith("sb~")) (ENC[st[2]] = ENC[st[2]] || []).push({ craft, jd: toJD(st[0]) });
  }));
  const ENC_DAYS = 12;
  let focusKey = null, partners = new Set(), partnerJD = -1e9;

  function marker(key, name, geo, color, radius) {
    const hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(radius, 0.5), 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    if (geo) hit.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.2, emissive: color, emissiveIntensity: 0.25 })));
    scene.add(hit);
    return hit;
  }
  function loop(points, color, opacity, closed) {
    const Line = closed ? THREE.LineLoop : THREE.Line;
    const line = new Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    scene.add(line);
    lines.push(line);
    return line;
  }
  function orbitPoints(el, count) {
    const [e, q, i, Om, w] = el, pts = [];
    const at = (x, y) => eclToScene(toEcliptic(x, y, i, Om, w));
    if (e < 0.97) {
      const a = q / (1 - e), b = a * Math.sqrt(1 - e * e);
      for (let n = 0; n <= count; n++) { const E = n / count * 2 * Math.PI; pts.push(at(a * (Math.cos(E) - e), b * Math.sin(E))); }
    } else { // orbite très allongée ou ouverte : on s'arrête à 190 UA
      const p = q * (1 + e), c = (p / 190 - 1) / e;
      const nuMax = Math.acos(Math.max(-1, Math.min(1, c)));
      for (let n = 0; n <= count; n++) {
        const nu = -nuMax + n / count * 2 * nuMax, r = p / (1 + e * Math.cos(nu));
        pts.push(at(r * Math.cos(nu), r * Math.sin(nu)));
      }
    }
    return pts;
  }
  /* Orbite de l'objet consulté, plus vive que celles du calque. */
  function smallOrbit(el, color) {
    const line = loop(orbitPoints(el, 360), color, 0.65, false);
    line.userData.small = true;
    return line;
  }

  const worldOf = key => { const b = allBodies[key] || ensure(key); return b.mesh.getWorldPosition(new THREE.Vector3()); };
  const ringOffset = (key, r, tilt) => {
    const a = hash(key) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a * 3) * r * (tilt || 0.35), Math.sin(a) * r);
  };

  function build(key) {
    const d = entries[key];
    if (!d) return null;
    const b = { kind: "extra", size: 0.3, extra: d, title: "", viewRadius: 4, shown: false, parts: [] };
    if (d.type === "small") {
      const s = d.s, comet = s.t === "comet";
      const color = comet ? 0x9fe3ea : s.t === "dwarf" ? 0xd9c7a8 : 0xa79a8a;
      const size = s.r ? Math.min(Math.max(Math.pow(s.r, 0.4) * 0.06, 0.34), 0.7) : 0.36;
      b.size = size; b.title = s.n; b.viewRadius = size * 6;
      b.mesh = marker(key, s.n, null, color, size + 0.15);
      const look = shapes.body(d.id, s.t, SB[d.id], size);
      b.mesh.add(look.object);
      b.parts.push(smallOrbit(s.el, color));
      b.offset = new THREE.Vector3(); // direction du Soleil : la caméra arrive du côté éclairé
      b.place = jd => {
        const at = kepler(s.el, jd);
        b.mesh.position.copy(keepOutsidePlanets(eclToScene(at)));
        b.viewRadius = size * 6;
        (ENC[key] || []).forEach(e => {
          if (Math.abs(jd - e.jd) > ENC_DAYS) return;
          const probe = allBodies[e.craft];
          if (!probe || !probe.mesh) return;
          const gap = size * 3 + 1.6, d = b.mesh.position.clone().sub(probe.mesh.getWorldPosition(new THREE.Vector3()));
          b.viewRadius = Math.max(b.viewRadius, gap * 2.3); // cadrage assez large pour voir aussi la sonde
          if (d.length() >= gap) return;
          if (d.length() < 1e-3) d.set(-b.mesh.position.z, 0, b.mesh.position.x);
          b.mesh.position.copy(b.mesh.position).sub(d).add(d.setLength(gap));
        });
        b.offset.copy(b.mesh.position).negate();
        look.animate(jd, b.mesh.position, Math.hypot(...at));
      };
    } else if (d.type === "moon") {
      const planetHost = planet(d.host);
      const size = d.r ? Math.max(Math.min(Math.pow(d.r, 0.4) * 0.065, 0.5), 0.07) : 0.07;
      let orbit;
      if (planetHost) {
        const list = moons[d.host] || [];
        const lo = Math.log(Math.min(...list.map(m => m.aKm))), hi = Math.log(Math.max(...list.map(m => m.aKm)));
        const rMin = Math.max(planetHost.size * 1.8, planetHost.hitRadius * 1.3), rMax = planetHost.size * 13;
        const f = hi > lo ? (Math.log(d.a) - lo) / (hi - lo) : 0.5;
        orbit = rMin + Math.min(Math.max(f, 0), 1.1) * (rMax - rMin);
        b.parentKey = d.host;
      } else orbit = (allBodies[d.host] || ensure(d.host)).size + 0.3 + hash(key) * 0.3;
      b.size = size; b.title = d.name; b.periodDays = d.P; b.viewRadius = Math.max(size * 14, 2.5);
      b.host = d.host;
      if (planetHost) b.mesh = marker(key, d.name, new THREE.SphereGeometry(size, 10, 10), moonColor(d.name), Math.max(size, 0.16) - 0.3);
      else { b.mesh = marker(key, d.name, null, 0, size + 0.15); b.mesh.add(shapes.moonlet(d.name, Math.max(size, 0.09))); }
      const ring = loop(Array.from({ length: 97 }, (_, i) => new THREE.Vector3(Math.cos(i / 96 * 2 * Math.PI) * orbit, 0, Math.sin(i / 96 * 2 * Math.PI) * orbit)), 0x8b93a8, 0.35, false);
      b.parts.push(ring);
      b.place = jd => {
        const c = worldOf(d.host), a = (hash(key) + (jd / (d.P || 1)) % 1) * Math.PI * 2;
        ring.position.copy(c);
        b.mesh.position.set(c.x + Math.cos(a) * orbit, c.y, c.z + Math.sin(a) * orbit);
      };
    } else {
      const c = d.c, target = TARGET_KEY[c.to] || "Soleil", tp = planet(target);
      b.title = c.n;
      b.host = target.startsWith("sb~") ? target : null;
      const eph = CRAFT_EPHEM[c.k];
      const placed = c.p === "V" ? !!eph : c.p === "H" ? !!c.el : c.p !== "X" && c.p !== "C";
      b.placed = placed;
      if (target.startsWith("Terre:") || target.startsWith("Saturne:")) b.parentKey = target.split(":")[0];
      else if (tp) b.parentKey = target;
      const id = c.k.slice(3), has3d = !!(NASA_CRAFT[id] || BUILDERS[id]);
      b.mesh = marker(key, c.n, placed && !has3d ? new THREE.OctahedronGeometry(0.22, 0) : null, 0xf0b35a, 0.5);
      const isIss = c.k === "sc:iss"; // la station est dessinée par la scène elle-même (modèle stylisé autour de la Terre)
      if (has3d && !isIss) attachModel(b, id);
      if (!placed && !has3d) {
        b.viewRadius = tp ? Math.max(tp.size * 8, 12) : target === "Soleil" ? 40 : 6;
        b.place = () => b.mesh.position.copy(worldOf(target));
      } else if (placed && c.p === "V") {
        const pts = [];
        for (let i = 0; i < eph.v.length; i += 3) pts.push(eclToScene(eph.v.slice(i, i + 3)));
        b.parts.push(loop(pts, 0xf0b35a, 0.45, false));
        b.place = jd => {
          const n = eph.v.length / 3, f = Math.min(Math.max((jd - eph.jd0) / eph.step, 0), n - 1), i = Math.min(Math.floor(f), n - 2), u = f - i;
          b.mesh.position.copy(keepOutsidePlanets(eclToScene([0, 1, 2].map(k => eph.v[i * 3 + k] * (1 - u) + eph.v[i * 3 + 3 + k] * u))));
        };
      } else if (placed && c.p === "H") {
        b.parts.push(smallOrbit(c.el, 0xf0b35a));
        b.place = jd => b.mesh.position.copy(keepOutsidePlanets(eclToScene(kepler(c.el, jd))));
      } else if (placed && (c.p === "L1" || c.p === "L2")) {
        const earth = planet("Terre"), jitter = ringOffset(key, 0.55, 1);
        b.place = () => {
          const e = worldOf("Terre"), sunward = e.clone().normalize().multiplyScalar(c.p === "L1" ? -1 : 1);
          b.mesh.position.copy(e).addScaledVector(sunward, earth.hitRadius + 2).add(jitter);
        };
      } else {
        const body = () => allBodies[target] || ensure(target);
        const r = target === "Soleil" ? 11 + hash(key + "r") * 4 : c.p === "S" ? (tp ? tp.size * 1.04 : body().size + 0.05) : tp ? tp.hitRadius + 0.5 + hash(key + "r") * 0.6 : 0.6 + hash(key + "r") * 0.4;
        /* Placé du côté éclairé de l'astre, avec un écart propre à chaque engin. */
        const spread = (hash(key) - 0.5) * 1.5, lift = (hash(key + "y") - 0.5) * (c.p === "S" ? 0.8 : 0.5);
        const off = new THREE.Vector3();
        b.offset = off;
        b.place = () => {
          const at = worldOf(target), angle = Math.atan2(-at.z, -at.x) + spread;
          off.set(Math.cos(angle), lift, Math.sin(angle)).setLength(r);
          b.mesh.position.copy(at).add(off);
        };
        b.viewRadius = tp ? Math.max(tp.size * 6, 6) : 4;
      }
      if (has3d) {
        b.viewRadius = 2.6;
        if (!b.offset) { // trajectoire : la caméra arrive du côté éclairé
          const place = b.place;
          b.offset = new THREE.Vector3();
          b.place = jd => { place(jd); b.offset.copy(b.mesh.position).negate(); };
        }
      }
      if (isIss) { // la fiche et la caméra suivent le modèle de la scène, sans second modèle ni second repère
        const base = b.place;
        b.place = jd => { base(jd); const p = follow.iss && follow.iss(); if (p) b.mesh.position.copy(p); if (b.offset) b.offset.copy(b.mesh.position).negate(); };
      }
    }
    b.mesh.visible = true;
    b.real = null;
    built[key] = b;
    allBodies[key] = b;
    return b;
  }

  /* Modèle 3D d'un engin du catalogue, chargé la première fois qu'on le consulte. */
  async function attachModel(b, id) {
    try {
      let model;
      if (BUILDERS[id]) model = BUILDERS[id].build(THREE);
      else { model = (await gltfLoader.loadAsync(NASA_CRAFT[id])).scene; stripFrames(model); }
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
      const top = Math.max(size.x, size.y, size.z);
      if (!top || !isFinite(top)) throw new Error("modèle vide");
      model.position.sub(box.getCenter(new THREE.Vector3()));
      const wrapper = new THREE.Group();
      wrapper.add(model);
      wrapper.scale.setScalar(0.9 / top);
      lightCraft(wrapper);
      b.mesh.add(wrapper);
    } catch { // repli : le repère en losange
      b.mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xf0b35a, emissive: 0xf0b35a, emissiveIntensity: 0.25 })));
    }
  }

  function ensure(key) {
    if (allBodies[key]) return allBodies[key];
    const b = build(key);
    if (!b) return null;
    setShown(b, false);
    addLabel(key, b.title);
    b.place(getJD());
    b.mesh.updateMatrixWorld();
    return b;
  }
  function setShown(b, on) {
    b.shown = on;
    b.mesh.visible = on;
    b.parts.forEach(p => { p.userData.shown = on; p.visible = on && lineOn(p); });
  }
  let orbitsOn = true, smallOrbitsOn = true;
  const lineOn = l => l.userData.small ? smallOrbitsOn : orbitsOn;

  /* À la sélection : montre l'objet choisi, ses lunes ou son hôte ; masque les autres. */
  function syncPartners() {
    partnerJD = getJD();
    const next = new Set();
    if (focusKey && !focusKey.startsWith("sb~")) {
      Object.keys(ENC).forEach(t => { if (entries[t] && ENC[t].some(e => e.craft === focusKey && Math.abs(partnerJD - e.jd) <= ENC_DAYS)) next.add(t); });
    }
    next.forEach(t => { ensure(t); const b = built[t]; if (b && !b.shown) { setShown(b, true); b.place(partnerJD); b.mesh.updateMatrixWorld(); } });
    partners.forEach(t => { if (!next.has(t) && built[t] && t !== focusKey && !persistent.has(t)) setShown(built[t], false); });
    partners = next;
  }
  function focus(key) {
    focusKey = key || null;
    partners = new Set();
    if (entries[key]) ensure(key);
    if (key && key.startsWith("sb~")) {
      Object.keys(entries).forEach(k => { if (entries[k].type === "moon" && entries[k].host === key) ensure(k); });
    }
    const host = key && built[key] ? built[key].host : null;
    if (host && entries[host]) ensure(host);
    Object.keys(built).forEach(k => {
      const b = built[k];
      setShown(b, k === key || persistent.has(k) || (!!key && b.extra.type === "moon" && b.host === key) || k === host);
    });
    if (key && built[key]) { built[key].place(getJD()); built[key].mesh.updateMatrixWorld(); }
    syncPartners();
  }

  /* Nuage discret : tous les petits corps à leur place à la date affichée. */
  const cloudGeo = new THREE.BufferGeometry();
  cloudGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SMALL.length * 3), 3));
  const cloud = new THREE.Points(cloudGeo, new THREE.PointsMaterial({ color: 0xc9bfa6, size: 3.2, sizeAttenuation: false, transparent: true, opacity: 0.9 }));
  cloud.frustumCulled = false;
  scene.add(cloud);
  let cloudJD = -1e9;

  /* Calque des orbites : toutes les courbes en un seul objet, discrètes. */
  const orbitPos = [], orbitCol = [];
  SMALL.forEach(s => {
    const c = new THREE.Color(s.t === "comet" ? 0x8fefff : s.t === "dwarf" ? 0xd9c7a8 : 0x9c8a6c), pts = orbitPoints(s.el, 240);
    for (let n = 1; n < pts.length; n++) [pts[n - 1], pts[n]].forEach(v => { orbitPos.push(v.x, v.y, v.z); orbitCol.push(c.r, c.g, c.b); });
  });
  const orbitGeo = new THREE.BufferGeometry();
  orbitGeo.setAttribute("position", new THREE.Float32BufferAttribute(orbitPos, 3));
  orbitGeo.setAttribute("color", new THREE.Float32BufferAttribute(orbitCol, 3));
  const allOrbits = new THREE.LineSegments(orbitGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false }));
  allOrbits.frustumCulled = false;
  scene.add(allOrbits);

  function update(jd) {
    if (focusKey && Math.abs(jd - partnerJD) > 0.5) syncPartners();
    if (cloud.visible && Math.abs(jd - cloudJD) > 0.2) {
      const a = cloudGeo.attributes.position;
      SMALL.forEach((s, i) => { const v = eclToScene(kepler(s.el, jd)); a.setXYZ(i, v.x, v.y, v.z); });
      a.needsUpdate = true;
      cloudJD = jd;
    }
    Object.keys(built).forEach(k => { const b = built[k]; if (b.shown) { b.place(jd); b.mesh.updateMatrixWorld(); } });
  }

  ["sb~1_ceres", "sb~134340_pluto"].forEach(k => { ensure(k); setShown(built[k], true); });

  /* ---------- Fiches ---------- */
  const row = (a, b) => "<li><span>" + a + "</span><strong>" + b + "</strong></li>";
  const cell = (a, b, wide) => "<li" + (wide ? ' class="wide"' : "") + "><span>" + a + "</span><strong>" + b + "</strong></li>";
  const MONTHS = { Jan: "janvier", Feb: "février", Mar: "mars", Apr: "avril", May: "mai", Jun: "juin", Jul: "juillet", Aug: "août", Sep: "septembre", Oct: "octobre", Nov: "novembre", Dec: "décembre" };
  const frDate = text => { const [y, m, day] = String(text).split("-"); return MONTHS[m] ? (+day === 1 ? "1er" : +day) + " " + MONTHS[m] + " " + y : text; };
  const length = km => km >= 1 ? fmt(km, km < 10 ? 2 : 0) + " km" : fmt(km * 1000) + " m";
  const spin = hours => hours < 72 ? fmt(hours, 2) + " h" : fmt(hours / 24, 1) + " jours";
  const chips = (label, keys) => keys.length ? '<p class="hero-info-related-label">' + label + '</p><div class="hero-info-related">' +
    keys.map(([key, name]) => '<button type="button" class="hero-info-chip" data-goto="' + key + '">' + name + "</button>").join("") + "</div>" : "";
  const nameOf = key => (items.find(it => it.key === key) || {}).name;

  function smallInfo(d, jd) {
    const s = d.s, data = SB[d.id] || {}, [e, q, i] = s.el, a = q / (1 - e), pos = kepler(s.el, jd);
    const kind = s.t === "comet" ? "☄ Comète" : s.t === "dwarf" ? "● Planète naine" : s.neo ? "◆ Astéroïde géocroiseur" : s.tno ? "◆ Objet au-delà de Neptune" : "◆ Astéroïde";
    const period = e < 0.999 ? 2 * Math.PI / (K / Math.pow(a, 1.5)) : null;
    const diameter = data.d || (s.r ? s.r * 2 : 0);
    const desc = SMALL_DESC[d.id] || [
      ORBIT_CLASS[data.cls] ? (s.t === "comet" ? "Comète" : "Petit corps") + " (" + ORBIT_CLASS[data.cls].toLowerCase() + ")" : "Petit corps du Système solaire",
      data.dd ? ", repéré le " + frDate(data.dd) + (data.loc ? " (" + data.loc + ")" : "") : "",
      diameter ? ". Il mesure environ " + length(diameter) + "." : "."
    ].join("");
    let stats = "";
    if (ORBIT_CLASS[data.cls]) stats += cell("Famille d'orbite", ORBIT_CLASS[data.cls], true);
    if (diameter) stats += cell("Diamètre moyen", length(diameter));
    if (data.ext) stats += cell("Dimensions (km)", String(data.ext).replace(/x/g, " × ").replace(/\./g, ","));
    if (data.rot) stats += cell("Rotation", spin(data.rot));
    stats += cell("Période orbitale", period ? (period < 1000 ? fmt(period) + " jours" : fmt(period / 365.25, period < 36525 ? 1 : 0) + " ans") : "sans retour prévu");
    stats += cell("Distance au Soleil", fmt(Math.hypot(...pos), 2) + " UA") + cell("Périhélie", fmt(q, 3) + " UA");
    if (period) stats += cell("Aphélie", fmt(a * (1 + e), 3) + " UA");
    stats += cell("Excentricité", fmt(e, 3)) + cell("Inclinaison", fmt(i, 1) + "°");
    if (data.alb) stats += cell("Albédo (réflexion)", fmt(data.alb * 100, 1) + " %");
    if (data.spec) stats += cell("Type spectral", data.spec);
    if (data.dens) stats += cell("Densité", fmt(data.dens, 2) + " g/cm³");
    if (data.moid !== undefined) stats += cell("Écart min. avec l'orbite terrestre", data.moid < 0.1 ? fmt(data.moid * 149.6, 2) + " M km" : fmt(data.moid, 2) + " UA");
    if (data.dd) stats += cell("Découverte", frDate(data.dd) + (data.who ? " · " + data.who : "") + (data.loc ? " · " + data.loc : ""), true);

    const moonsOf = Object.keys(entries).filter(k => entries[k].type === "moon" && entries[k].host === "sb~" + d.id).map(k => [k, entries[k].name]);
    const craft = (RELATED_CRAFT[d.id] || []).map(k => [k, nameOf(k)]).filter(c => c[1]);
    const family = FAMILY.includes(d.id) ? FAMILY.filter(id => id !== d.id && entries["sb~" + id]).map(id => ["sb~" + id, entries["sb~" + id].s.n]) : [];
    const look = NASA_SHAPES[d.id] ? "Forme : modèle 3D publié par la NASA ; teinte illustrative."
      : "Apparence générée : la forme, le relief et la teinte sont illustratifs" + (data.ext ? " (proportions d'après les dimensions connues)" : "") + ".";
    return "<h4>" + s.n + '</h4><p class="hero-info-sub">' + kind + (data.pha ? " · sous surveillance" : "") + "</p><p>" + desc + "</p>" +
      '<ul class="hero-info-grid">' + stats + "</ul>" + chips("Lunes", moonsOf) + chips("Missions", craft) + chips("Autres cibles de Lucy", family) +
      '<p class="hero-info-note">' + look + (s.t === "comet" ? " Chevelure et queue ne sont figurées que près du Soleil." : "") +
      " Données : JPL (relevé du 16 déc. 2026) ; loin de cette date, la position est approximative.</p>";
  }

  function info(key) {
    const d = entries[key], jd = getJD();
    if (!d) return "";
    if (d.type === "small") return smallInfo(d, jd);
    if (d.type === "moon") {
      return "<h4>" + d.name + '</h4><p class="hero-info-sub">☾ Lune de ' + d.hostName + "</p><ul>" +
        row("Distance moyenne", d.a < 1000 ? fmt(d.a, 1) + " km" : fmt(d.a) + " km") +
        row("Période orbitale", fmt(Math.abs(d.P), Math.abs(d.P) < 10 ? 2 : 0) + " jours") +
        (d.r ? row("Diamètre approximatif", fmt(d.r * 2, d.r < 5 ? 1 : 0) + " km") : "") +
        '</ul><p class="hero-info-note">Données orbitales JPL. La place de la lune sur son orbite est schématique.</p>';
    }
    const c = d.c, b = built[key];
    let status = PLACE_TEXT[c.p];
    if (c.p === "O" || c.p === "S") status += c.p === "O" ? " autour de " + c.to : " (" + c.to + ")";
    const id = c.k.slice(3), has3d = !!(NASA_CRAFT[id] || BUILDERS[id]);
    const look = id === "iss" ? " Modèle stylisé ; le modèle 3D publié par la NASA est visible dans le comparateur de tailles." : NASA_CRAFT[id] ? " Modèle 3D publié par la NASA." : BUILDERS[id] ? " Modèle reconstruit d'après les caractéristiques publiées (simplifié)." : "";
    let note;
    if (b && !b.placed && has3d) note = (c.p === "X" ? "Mission terminée" : c.p === "C" ? "Pas encore en vol" : "Position précise non disponible") + " : le modèle est montré à titre d'illustration près de sa destination.";
    else if (b && !b.placed) note = c.p === "X" ? "Mission terminée : l'engin n'est pas représenté ; la vue montre sa destination."
      : c.p === "C" ? "Pas encore en vol : la vue montre sa destination." : "Position précise non disponible ici : la vue montre sa destination.";
    else if (c.p === "V" || c.p === "H") note = "Position d'après JPL Horizons (relevé du 16 déc. 2026) ; distances compressées comme la scène.";
    else note = "Placement schématique près de " + c.to + " : ce n'est pas la position réelle à cet instant.";
    const eph = CRAFT_EPHEM[c.k], range = eph ? [eph.jd0, eph.jd0 + eph.step * (eph.v.length / 3 - 1)] : null;
    return "<h4>" + c.n + '</h4><p class="hero-info-sub">🛰 ' + status + (c.y ? " · Lancement : " + c.y : "") + "</p><p>" + c.d + "</p>" +
      '<p class="hero-info-note">' + note + look + " Statut relevé le 16 déc. 2026 (agences spatiales et registre CelesTrak).</p>" +
      missionHtml(key, range, Date.now() / 86400000 + 2440587.5);
  }

  /* Pour le comparateur : corps de taille connue et notable. */
  const compareItems = [];
  SMALL.forEach(s => {
    if (s.r < 5 || s.t === "comet") return;
    compareItems.push({ key: "sb~" + s.k.slice(3), label: s.n, group: "Petits corps", sizeM: s.r * 2000, statLabel: "Diamètre", type: s.t === "dwarf" ? "Planète naine" : "Astéroïde" });
  });
  MOONS_ALL.forEach(([parent, name, , , r]) => {
    if (name !== "Charon") return;
    compareItems.push({ key: "mn~134340_pluto~Charon", label: name, group: "Petits corps", sizeM: r * 2000, statLabel: "Diamètre", type: "Lune de Pluton" });
  });

  function positionAU(key, planetAU) {
    const d = entries[key];
    if (!d) return null;
    if (d.type === "small") return kepler(d.s.el, getJD());
    if (d.type === "moon") return d.host.startsWith("sb~") ? positionAU(d.host, planetAU) : planetAU(d.host);
    return null;
  }

  return {
    items, stories: STORIES, compareItems, lines, cloud,
    follow, has: key => !!entries[key], ensure, focus, update, info, positionAU,
    setOrbits(on) { orbitsOn = on; lines.forEach(l => { l.visible = lineOn(l) && !!l.userData.shown; }); },
    setSmallOrbits(on) { smallOrbitsOn = on; allOrbits.visible = on; lines.forEach(l => { l.visible = lineOn(l) && !!l.userData.shown; }); },
    refreshCloud() { cloudJD = -1e9; }
  };
}
