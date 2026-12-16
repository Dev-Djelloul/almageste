/* Objets du catalogue (astéroïdes, planètes naines, comètes, lunes, sondes) :
   créés dans la scène à la demande, pour ne pas l'encombrer. */
import { SMALL, MOONS_ALL, CRAFT, CRAFT_EPHEM } from "./catalog.js?v=2";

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

/* Fiches des corps les plus connus ; les autres n'affichent que leurs données orbitales. */
const SMALL_DESC = {
  "1_ceres": "Le plus grand corps de la ceinture d'astéroïdes, visité par la sonde Dawn de 2015 à 2018.",
  "134340_pluto": "Planète naine de la ceinture de Kuiper, survolée par New Horizons en juillet 2015.",
  "136199_eris": "Planète naine lointaine, presque aussi grande que Pluton ; sa découverte a conduit à redéfinir le mot « planète ».",
  "136108_haumea": "Planète naine allongée qui tourne sur elle-même en moins de quatre heures.",
  "136472_makemake": "Planète naine glacée de la ceinture de Kuiper.",
  "90377_sedna": "Objet très lointain, sur une orbite de plusieurs milliers d'années.",
  "225088_gonggong": "Planète naine candidate, au-delà de Neptune.",
  "4_vesta": "L'un des plus gros astéroïdes, cartographié par Dawn en 2011-2012.",
  "16_psyche": "Astéroïde riche en métal, destination de la sonde Psyche.",
  "101955_bennu": "Petit astéroïde géocroiseur dont OSIRIS-REx a rapporté des échantillons en 2023.",
  "162173_ryugu": "Astéroïde géocroiseur échantillonné par la sonde japonaise Hayabusa 2.",
  "25143_itokawa": "Premier astéroïde dont des échantillons ont été rapportés sur Terre (Hayabusa, 2010).",
  "433_eros": "Astéroïde géocroiseur sur lequel NEAR Shoemaker s'est posée en 2001.",
  "99942_apophis": "Géocroiseur qui passera très près de la Terre, sans danger, le 13 avril 2029.",
  "65803_didymos": "Astéroïde double : sa petite lune Dimorphos a été déviée par la sonde DART en 2022.",
  "152830_dinkinesh": "Petit astéroïde survolé par Lucy en 2023, qui lui a découvert une lune.",
  "52246_donaldjohanson": "Astéroïde survolé par Lucy en avril 2025.",
  "486958_arrokoth": "Corps en forme de bonhomme de neige, survolé par New Horizons le 1er janvier 2019.",
  "243_ida": "Astéroïde survolé par Galileo ; premier chez qui l'on a découvert une lune.",
  "951_gaspra": "Premier astéroïde jamais survolé par une sonde (Galileo, 1991).",
  "253_mathilde": "Astéroïde sombre survolé par NEAR en 1997.",
  "21_lutetia": "Astéroïde survolé par Rosetta en 2010.",
  "2867_steins": "Astéroïde en forme de diamant, survolé par Rosetta en 2008.",
  "11351_leucus": "Astéroïde troyen de Jupiter, au programme de la sonde Lucy.",
  "15094_polymele": "Astéroïde troyen de Jupiter, au programme de la sonde Lucy.",
  "21900_orus": "Astéroïde troyen de Jupiter, au programme de la sonde Lucy.",
  "3548_eurybates": "Astéroïde troyen de Jupiter, au programme de la sonde Lucy.",
  "617_patroclus": "Astéroïde troyen double de Jupiter, au programme de la sonde Lucy.",
  "1p_halley": "La plus célèbre des comètes, de retour tous les 76 ans environ ; prochain passage en 2061.",
  "67p_churyumov_gerasimenko": "Comète escortée par Rosetta, où l'atterrisseur Philae s'est posé en 2014.",
  "9p_tempel_1": "Comète percutée par l'impacteur de Deep Impact en 2005.",
  "81p_wild_2": "Comète dont Stardust a rapporté des poussières en 2006.",
  "103p_hartley_2": "Petite comète très active, survolée en 2010.",
  "c_1995_o1": "La grande comète de 1997, visible à l'œil nu pendant des mois.",
  "c_2020_f3": "La belle comète de l'été 2020.",
  "c_2025_n1": "Troisième objet interstellaire connu, découvert en juillet 2025 : il ne fait que traverser le Système solaire.",
  "1i_oumuamua": "Premier objet interstellaire détecté, en 2017."
};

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
  const { THREE, scene, allBodies, planets, moons, eclToScene, auToSceneRadius, moonColor, real, spacecraft, keepOutsidePlanets, addLabel, getJD } = ctx;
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
  function smallOrbit(el, color) {
    const [e, q, i, Om, w] = el, pts = [];
    const at = (x, y) => eclToScene(toEcliptic(x, y, i, Om, w));
    if (e < 0.97) {
      const a = q / (1 - e), b = a * Math.sqrt(1 - e * e);
      for (let n = 0; n < 361; n++) { const E = n / 360 * 2 * Math.PI; pts.push(at(a * (Math.cos(E) - e), b * Math.sin(E))); }
    } else { // orbite très allongée ou ouverte : on s'arrête à 190 UA
      const p = q * (1 + e), c = (p / 190 - 1) / e;
      const nuMax = Math.acos(Math.max(-1, Math.min(1, c)));
      for (let n = 0; n <= 360; n++) {
        const nu = -nuMax + n / 360 * 2 * nuMax, r = p / (1 + e * Math.cos(nu));
        pts.push(at(r * Math.cos(nu), r * Math.sin(nu)));
      }
    }
    return loop(pts, color, 0.45, false);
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
      const size = s.r ? Math.min(Math.max(Math.pow(s.r, 0.4) * 0.045, 0.12), 0.6) : 0.14;
      b.size = size; b.title = s.n; b.viewRadius = Math.max(size * 12, 4);
      b.mesh = marker(key, s.n, new THREE.IcosahedronGeometry(size, s.t === "dwarf" ? 3 : 1), color, size + 0.15);
      b.parts.push(smallOrbit(s.el, color));
      b.place = jd => b.mesh.position.copy(keepOutsidePlanets(eclToScene(kepler(s.el, jd))));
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
      } else orbit = (allBodies[d.host] || ensure(d.host)).size + 0.7 + hash(key) * 0.7;
      b.size = size; b.title = d.name; b.periodDays = d.P; b.viewRadius = Math.max(size * 14, 2.5);
      b.host = d.host;
      b.mesh = marker(key, d.name, new THREE.SphereGeometry(size, 10, 10), moonColor(d.name), Math.max(size, 0.16) - 0.3);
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
      b.mesh = marker(key, c.n, placed ? new THREE.OctahedronGeometry(0.22, 0) : null, 0xf0b35a, 0.5);
      if (!placed) {
        b.viewRadius = tp ? Math.max(tp.size * 8, 12) : target === "Soleil" ? 40 : 6;
        b.place = () => b.mesh.position.copy(worldOf(target));
      } else if (c.p === "V") {
        const pts = [];
        for (let i = 0; i < eph.v.length; i += 3) pts.push(eclToScene(eph.v.slice(i, i + 3)));
        b.parts.push(loop(pts, 0xf0b35a, 0.45, false));
        b.place = jd => {
          const n = eph.v.length / 3, f = Math.min(Math.max((jd - eph.jd0) / eph.step, 0), n - 1), i = Math.min(Math.floor(f), n - 2), u = f - i;
          b.mesh.position.copy(keepOutsidePlanets(eclToScene([0, 1, 2].map(k => eph.v[i * 3 + k] * (1 - u) + eph.v[i * 3 + 3 + k] * u))));
        };
      } else if (c.p === "H") {
        b.parts.push(smallOrbit(c.el, 0xf0b35a));
        b.place = jd => b.mesh.position.copy(keepOutsidePlanets(eclToScene(kepler(c.el, jd))));
      } else if (c.p === "L1" || c.p === "L2") {
        const earth = planet("Terre"), jitter = ringOffset(key, 0.55, 1);
        b.place = () => {
          const e = worldOf("Terre"), sunward = e.clone().normalize().multiplyScalar(c.p === "L1" ? -1 : 1);
          b.mesh.position.copy(e).addScaledVector(sunward, earth.hitRadius + 2).add(jitter);
        };
      } else {
        const body = () => allBodies[target] || ensure(target);
        const r = c.p === "S" ? (tp ? tp.size * 1.04 : body().size + 0.05) : tp ? tp.hitRadius + 0.5 + hash(key + "r") * 0.6 : 0.6 + hash(key + "r") * 0.4;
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
    }
    b.mesh.visible = true;
    b.real = null;
    built[key] = b;
    allBodies[key] = b;
    return b;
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
    b.parts.forEach(p => { p.userData.shown = on; p.visible = on && orbitsOn; });
  }
  let orbitsOn = true;

  /* À la sélection : montre l'objet choisi, ses lunes ou son hôte ; masque les autres. */
  function focus(key) {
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
  }

  /* Nuage discret : tous les petits corps à leur place à la date affichée. */
  const cloudGeo = new THREE.BufferGeometry();
  cloudGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SMALL.length * 3), 3));
  const cloud = new THREE.Points(cloudGeo, new THREE.PointsMaterial({ color: 0x9a927f, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.7 }));
  cloud.frustumCulled = false;
  scene.add(cloud);
  let cloudJD = -1e9;

  function update(jd) {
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
  function info(key) {
    const d = entries[key], jd = getJD();
    if (!d) return "";
    if (d.type === "small") {
      const s = d.s, [e, q, i] = s.el;
      const kind = s.t === "comet" ? "☄ Comète" : s.t === "dwarf" ? "● Planète naine" : s.neo ? "◆ Astéroïde géocroiseur" : s.tno ? "◆ Objet au-delà de Neptune" : "◆ Astéroïde";
      const a = q / (1 - e), pos = kepler(s.el, jd);
      const period = e < 0.999 ? 2 * Math.PI / (K / Math.pow(a, 1.5)) : null;
      const desc = SMALL_DESC[d.id] ? "<p>" + SMALL_DESC[d.id] + "</p>" : "";
      return "<h4>" + s.n + '</h4><p class="hero-info-sub">' + kind + "</p>" + desc + "<ul>" +
        (s.r ? row("Diamètre approximatif", s.r >= 0.5 ? fmt(s.r * 2, s.r < 5 ? 1 : 0) + " km" : fmt(s.r * 2000) + " m") : "") +
        row("Distance au Soleil", fmt(Math.hypot(...pos), 2) + " UA") +
        row("Périhélie", fmt(q, 3) + " UA") +
        row("Excentricité", fmt(e, 3)) + row("Inclinaison", fmt(i, 1) + "°") +
        row("Période orbitale", period ? (period < 1000 ? fmt(period) + " jours" : fmt(period / 365.25, period < 36525 ? 1 : 0) + " ans") : "trajectoire sans retour prévisible") +
        '</ul><p class="hero-info-note">Orbite d\'après JPL Horizons (éléments du 16 déc. 2026) ; loin de cette date, la position est approximative. Distances compressées comme le reste de la scène.</p>';
    }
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
    let note;
    if (b && !b.placed) note = c.p === "X" ? "Mission terminée : l'engin n'est pas représenté ; la vue montre sa destination."
      : c.p === "C" ? "Pas encore en vol : la vue montre sa destination." : "Position précise non disponible ici : la vue montre sa destination.";
    else if (c.p === "V" || c.p === "H") note = "Position d'après JPL Horizons (relevé du 16 déc. 2026) ; distances compressées comme la scène.";
    else note = "Placement schématique près de " + c.to + " : ce n'est pas la position réelle à cet instant.";
    return "<h4>" + c.n + '</h4><p class="hero-info-sub">🛰 ' + status + (c.y ? " · Lancement : " + c.y : "") + "</p><p>" + c.d + "</p>" +
      '<p class="hero-info-note">' + note + " Statut relevé le 16 déc. 2026 (agences spatiales et registre CelesTrak).</p>";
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
    has: key => !!entries[key], ensure, focus, update, info, positionAU,
    setOrbits(on) { orbitsOn = on; lines.forEach(l => { l.visible = on && !!l.userData.shown; }); },
    refreshCloud() { cloudJD = -1e9; }
  };
}
