/* ============ NOYAU ASTROLOGIQUE DE LA TÉTRABIBLE ============
   Thèmes, aspects, dignités, progressions, retours solaires, synastrie, composite, transits.
   Les positions viennent de ephemeris.js ; ici, tout est lecture et géométrie. */
import * as E from "./ephemeris.js?v=2";
export { loadEphemeris, julianDay, jdToDate, HOUSE_SYSTEMS } from "./ephemeris.js?v=2";

const norm = x => ((x % 360) + 360) % 360;
const sd = x => ((x + 540) % 360) - 180; // différence signée dans ]-180 ; 180]
const TX = "︎"; // présentation « texte » des symboles (évite les émojis)

export const SIGNS = [
  { n: "Bélier", g: "♈", el: "feu", mod: "cardinal", ruler: "Mars", kw: "élan, initiative, franchise" },
  { n: "Taureau", g: "♉", el: "terre", mod: "fixe", ruler: "Vénus", kw: "stabilité, sens, constance" },
  { n: "Gémeaux", g: "♊", el: "air", mod: "mutable", ruler: "Mercure", kw: "échange, curiosité, agilité" },
  { n: "Cancer", g: "♋", el: "eau", mod: "cardinal", ruler: "Lune", kw: "soin, mémoire, attachement" },
  { n: "Lion", g: "♌", el: "feu", mod: "fixe", ruler: "Soleil", kw: "rayonnement, cœur, création" },
  { n: "Vierge", g: "♍", el: "terre", mod: "mutable", ruler: "Mercure", kw: "analyse, service, précision" },
  { n: "Balance", g: "♎", el: "air", mod: "cardinal", ruler: "Vénus", kw: "relation, équilibre, esthétique" },
  { n: "Scorpion", g: "♏", el: "eau", mod: "fixe", ruler: "Mars", modern: "Pluton", kw: "profondeur, intensité, transformation" },
  { n: "Sagittaire", g: "♐", el: "feu", mod: "mutable", ruler: "Jupiter", kw: "quête de sens, horizon, liberté" },
  { n: "Capricorne", g: "♑", el: "terre", mod: "cardinal", ruler: "Saturne", kw: "structure, ambition, endurance" },
  { n: "Verseau", g: "♒", el: "air", mod: "fixe", ruler: "Saturne", modern: "Uranus", kw: "collectif, innovation, indépendance" },
  { n: "Poissons", g: "♓", el: "eau", mod: "mutable", ruler: "Jupiter", modern: "Neptune", kw: "intuition, compassion, imaginaire" }
].map(s => ({ ...s, g: s.g + TX }));
SIGNS[7].modern = "Pluton"; SIGNS[0].modern = undefined;

/* Corps affichés. « kind » : planete, point (nœuds, Lilith), angle. */
export const META = {
  Soleil: { n: "Soleil", g: "☉", kind: "planete", kw: "identité, vitalité, volonté" },
  Lune: { n: "Lune", g: "☽", kind: "planete", kw: "émotions, besoins, habitudes" },
  Mercure: { n: "Mercure", g: "☿", kind: "planete", kw: "pensée, langage, échanges" },
  Venus: { n: "Vénus", g: "♀", kind: "planete", kw: "goûts, affection, valeurs" },
  Mars: { n: "Mars", g: "♂", kind: "planete", kw: "action, désir, énergie" },
  Jupiter: { n: "Jupiter", g: "♃", kind: "planete", kw: "expansion, confiance, sagesse" },
  Saturne: { n: "Saturne", g: "♄", kind: "planete", kw: "limites, discipline, maturité" },
  Uranus: { n: "Uranus", g: "♅", kind: "planete", kw: "rupture, originalité, liberté" },
  Neptune: { n: "Neptune", g: "♆", kind: "planete", kw: "rêve, idéal, dissolution" },
  Pluton: { n: "Pluton", g: "♇", kind: "planete", kw: "transformation, pouvoir, renaissance" },
  Chiron: { n: "Chiron", g: "⚷", kind: "point", kw: "blessure, guérison, transmission" },
  Noeud: { n: "Nœud nord", g: "☊", kind: "point", kw: "direction d'évolution" },
  NoeudSud: { n: "Nœud sud", g: "☋", kind: "point", kw: "acquis, ce que l'on quitte" },
  Lilith: { n: "Lune noire", g: "⚸", kind: "point", kw: "ombre, désir brut, indépendance" },
  Asc: { n: "Ascendant", g: "AS", kind: "angle", kw: "manière d'aborder le monde" },
  MC: { n: "Milieu du Ciel", g: "MC", kind: "angle", kw: "vocation, direction, réputation" },
  Desc: { n: "Descendant", g: "DS", kind: "angle", kw: "l'autre, la relation" },
  IC: { n: "Fond du Ciel", g: "IC", kind: "angle", kw: "racines, foyer, intimité" }
};
Object.values(META).forEach(m => { if (m.kind !== "angle") m.g += TX; });

export const HOUSE_KW = [
  "le soi, l'apparence, l'élan personnel", "ressources, valeurs, possessions", "communication, fratrie, entourage proche",
  "racines, foyer, famille", "création, plaisir, amour, enfants", "travail quotidien, santé, service",
  "relations, partenaires, miroir de soi", "transformation, intimité partagée, ressources communes",
  "philosophie, voyages, quête de sens", "carrière, vocation, réputation", "amitiés, projets collectifs, avenir",
  "retrait, inconscient, dépassement"
];

export const ASPECT_DEFS = [
  { id: "conj", n: "Conjonction", a: 0, orb: 8, major: true, c: "#d7b274", kw: "fusion, intensité, un seul élan" },
  { id: "opp", n: "Opposition", a: 180, orb: 8, major: true, c: "#e7a25a", kw: "polarité, dialogue entre deux pôles" },
  { id: "tri", n: "Trigone", a: 120, orb: 7, major: true, c: "#86c4bc", kw: "facilité, talent naturel, fluidité" },
  { id: "car", n: "Carré", a: 90, orb: 6, major: true, c: "#e08f8f", kw: "friction, tension qui pousse à agir" },
  { id: "sex", n: "Sextile", a: 60, orb: 4, major: true, c: "#9cc3ea", kw: "ouverture, opportunité à saisir" },
  { id: "qui", n: "Quinconce", a: 150, orb: 2.5, major: false, c: "#b9a6d8", kw: "ajustement, inconfort fécond" },
  { id: "dsx", n: "Semi-sextile", a: 30, orb: 1.5, major: false, c: "#8fb59a", kw: "voisinage discret, ajustement léger" },
  { id: "dca", n: "Semi-carré", a: 45, orb: 1.5, major: false, c: "#cf9f9f", kw: "irritation légère, impulsion" },
  { id: "sca", n: "Sesqui-carré", a: 135, orb: 1.5, major: false, c: "#cf9f9f", kw: "tension qui se décharge par à-coups" }
];
export const ORB_PRESETS = { serre: { n: "Serrés", f: 0.6 }, classique: { n: "Classiques", f: 1 }, large: { n: "Larges", f: 1.3 } };

/* Dignités essentielles (7 planètes classiques ; Mars, Jupiter, Saturne avec leur co-gouvernance traditionnelle) */
const DIGN = {
  Soleil: { dom: [4], exa: [0], det: [10], cha: [6] },
  Lune: { dom: [3], exa: [1], det: [9], cha: [7] },
  Mercure: { dom: [2, 5], exa: [5], det: [8, 11], cha: [11] },
  Venus: { dom: [1, 6], exa: [11], det: [7, 0], cha: [5] },
  Mars: { dom: [0, 7], exa: [9], det: [6, 1], cha: [3] },
  Jupiter: { dom: [8, 11], exa: [3], det: [2, 5], cha: [9] },
  Saturne: { dom: [9, 10], exa: [6], det: [3, 4], cha: [0] }
};
export function dignityOf(key, signIdx) {
  const d = DIGN[key]; if (!d) return null;
  if (d.dom.includes(signIdx)) return "domicile";
  if (d.exa.includes(signIdx)) return "exaltation";
  if (d.det.includes(signIdx)) return "exil";
  if (d.cha.includes(signIdx)) return "chute";
  return null;
}

/* ---------- mise en forme ---------- */
export function splitLon(lon) {
  const l = norm(lon), si = Math.floor(l / 30), within = l - si * 30;
  let deg = Math.floor(within), min = Math.round((within - deg) * 60);
  if (min === 60) { min = 0; deg += 1; }
  return { sign: si, deg, min, within };
}
export const fmtDeg = lon => { const s = splitLon(lon); return `${s.deg}°${String(s.min).padStart(2, "0")}′`; };
export const fmtPos = lon => { const s = splitLon(lon); return `${s.deg}°${String(s.min).padStart(2, "0")}′ ${SIGNS[s.sign].n}`; };

/* ---------- heure locale → UT ---------- */
export function tzOffsetMinutes(tz, ms) {
  const dtf = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const p = Object.fromEntries(dtf.formatToParts(new Date(ms)).map(x => [x.type, +x.value]));
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUTC - ms) / 60000);
}
/* Fuseau : {tz:"Africa/Algiers"} (règles historiques du navigateur) ou {offset: heures} (saisie manuelle). */
export function utFromLocal(y, mo, d, h, mi, zone) {
  const localMs = Date.UTC(y, mo - 1, d, h, mi);
  let offMin;
  if (zone && zone.offset != null) offMin = Math.round(zone.offset * 60);
  else {
    try {
      offMin = tzOffsetMinutes(zone.tz, localMs);
      offMin = tzOffsetMinutes(zone.tz, localMs - offMin * 60000); // second passage : l'offset à l'instant UT
    } catch { offMin = 0; }
  }
  const ms = localMs - offMin * 60000;
  return { jd: ms / 86400000 + 2440587.5, offsetMin: offMin };
}
export const jdToISO = jd => new Date((jd - 2440587.5) * 86400000).toISOString();

/* ---------- aspects ---------- */
function orbFor(def, a, b, f, withMinor) {
  let orb = def.orb * f;
  const lum = k => k === "Soleil" || k === "Lune";
  if (lum(a.key) || lum(b.key)) orb *= 1.15;
  if (a.kind === "point" || b.kind === "point") orb *= 0.7;
  if (!def.major) orb = Math.min(orb, def.orb * Math.min(f, 1));
  return orb;
}
/* Aspects entre deux listes de points (ou à l'intérieur d'une liste si b est omis). */
export function findAspects(A, B, opts = {}) {
  const f = (ORB_PRESETS[opts.preset] || ORB_PRESETS.classique).f, minor = !!opts.minor;
  const fixedOrbs = opts.orbs || null; // { id: degrés } : remplace tout (transits, synastrie)
  const out = [], same = !B;
  const L = B || A;
  for (let i = 0; i < A.length; i++) {
    for (let j = same ? i + 1 : 0; j < L.length; j++) {
      const p = A[i], q = L[j];
      if (same && p.key === "NoeudSud" || q.key === "NoeudSud" || p.key === "NoeudSud") continue;
      if (same && p.kind === "angle" && q.kind === "angle") continue;
      const sep = Math.abs(sd(q.lon - p.lon));
      for (const def of ASPECT_DEFS) {
        if (!def.major && !minor) continue;
        const orb = fixedOrbs ? fixedOrbs[def.id] : orbFor(def, p, q, f, minor);
        if (!orb) continue;
        const dev = sep - def.a;
        if (Math.abs(dev) <= orb) {
          const rel = (q.speed || 0) - (p.speed || 0);
          const delta = sd(q.lon - p.lon - (sd(q.lon - p.lon) >= 0 ? def.a : -def.a)); // écart signé à l'exactitude
          out.push({ a: p, b: q, def, orb: Math.abs(dev), max: orb, applying: delta !== 0 && rel !== 0 ? delta * rel < 0 : null, exact: Math.abs(dev) < 0.1 });
          break;
        }
      }
    }
  }
  return out.sort((x, y) => x.orb / x.max - y.orb / y.max);
}

/* ---------- thème ---------- */
export const CHART_BODIES = ["Soleil", "Lune", "Mercure", "Venus", "Mars", "Jupiter", "Saturne", "Uranus", "Neptune", "Pluton", "Chiron", "Noeud", "NoeudSud", "Lilith"];
const PLANETS10 = CHART_BODIES.slice(0, 10);

function pointOf(key, raw) {
  const m = META[key], s = splitLon(raw.lon);
  return { key, kind: m.kind, name: m.n, glyph: m.g, lon: raw.lon, lat: raw.lat || 0, speed: raw.speed || 0, retro: !!raw.retro, sign: s.sign, deg: s.deg, min: s.min, dignity: m.kind === "planete" ? dignityOf(key, s.sign) : null };
}

export function buildChart({ jdUT, lat, lon, system = "placidus", timeKnown = true, preset = "classique", minor = false }) {
  const raw = E.bodiesAt(jdUT);
  const h = E.houses(jdUT, lat, lon, system);
  const points = CHART_BODIES.filter(k => raw[k]).map(k => pointOf(k, raw[k]));
  const angles = timeKnown ? [
    pointOf("Asc", { lon: h.asc }), pointOf("MC", { lon: h.mc }), pointOf("Desc", { lon: h.desc }), pointOf("IC", { lon: h.ic })
  ] : [];
  const chart = { jdUT, lat, lon, system: h.system, requestedSystem: system, houseNote: h.note, timeKnown, points, angles, cusps: timeKnown ? h.cusps : null, eps: h.eps, ramc: h.ramc, preset, minor };
  if (timeKnown) points.forEach(p => { p.house = E.houseOf(p.lon, h.cusps); });
  finishChart(chart);
  return chart;
}
function finishChart(chart) {
  const { points, angles } = chart;
  const asp = [...points, ...angles.filter(a => a.key === "Asc" || a.key === "MC")];
  chart.aspects = findAspects(asp, null, { preset: chart.preset, minor: chart.minor });
  /* équilibre éléments / modalités : 10 planètes, Soleil, Lune et Ascendant comptés double */
  const el = { feu: 0, terre: 0, air: 0, eau: 0 }, mo = { cardinal: 0, fixe: 0, mutable: 0 };
  const add = (sign, w) => { el[SIGNS[sign].el] += w; mo[SIGNS[sign].mod] += w; };
  points.filter(p => PLANETS10.includes(p.key)).forEach(p => add(p.sign, p.key === "Soleil" || p.key === "Lune" ? 2 : 1));
  const asc = angles.find(a => a.key === "Asc");
  if (asc) add(asc.sign, 2);
  chart.balance = { el, mo };
  const sun = points.find(p => p.key === "Soleil"), moon = points.find(p => p.key === "Lune");
  if (asc && sun) {
    chart.diurnal = sun.house >= 7;
    const fortune = chart.diurnal ? asc.lon + moon.lon - sun.lon : asc.lon + sun.lon - moon.lon;
    chart.fortune = norm(fortune);
    const rulerName = SIGNS[asc.sign].ruler;
    chart.ruler = points.find(p => META[p.key].n === rulerName) || null;
  }
  const hemis = { haut: 0, bas: 0, est: 0, ouest: 0 }; // haut : maisons 7–12 ; est : maisons 10 à 3
  if (asc) points.filter(p => PLANETS10.includes(p.key)).forEach(p => {
    if (p.house >= 7) hemis.haut += 1; else hemis.bas += 1;
    if (p.house >= 10 || p.house <= 3) hemis.est += 1; else hemis.ouest += 1;
  });
  chart.hemispheres = hemis;
}

/* ---------- autres thèmes ---------- */
export const AGE_YEAR = 365.242189;
export function progressedChart(natal, targetJD) {
  const ageYears = (targetJD - natal.jdUT) / AGE_YEAR;
  const jd = natal.jdUT + ageYears; // un jour pour une année
  const c = buildChart({ jdUT: jd, lat: natal.lat, lon: natal.lon, system: natal.requestedSystem, timeKnown: natal.timeKnown, preset: natal.preset, minor: natal.minor });
  c.ageYears = ageYears; c.progressedFor = targetJD;
  return c;
}
/* Retour solaire : instant où le Soleil retrouve sa longitude natale, l'année demandée. */
export function solarReturnJD(natal, year) {
  const target = natal.points.find(p => p.key === "Soleil").lon;
  const nat = E.jdToDate(natal.jdUT);
  let jd = E.julianDay(year, nat.getUTCMonth() + 1, nat.getUTCDate(), 12);
  for (let i = 0; i < 12; i++) { // Newton : le Soleil avance de ~0,9856°/jour
    const diff = sd(target - E.longitude("Soleil", jd));
    jd += diff / 0.98565;
    if (Math.abs(diff) < 1e-6) break;
  }
  return jd;
}
export function returnChart(natal, year, place) {
  const jd = solarReturnJD(natal, year);
  const c = buildChart({ jdUT: jd, lat: place.lat, lon: place.lon, system: natal.requestedSystem, timeKnown: true, preset: natal.preset, minor: natal.minor });
  c.returnYear = year;
  return c;
}
const mid = (a, b) => { const d = sd(b - a); return norm(a + d / 2); }; // milieu sur le plus court arc
export function compositeChart(A, B) {
  const points = CHART_BODIES.filter(k => k !== "NoeudSud").map(k => {
    const p = A.points.find(x => x.key === k), q = B.points.find(x => x.key === k);
    if (!p || !q) return null;
    return pointOf(k, { lon: mid(p.lon, q.lon), lat: (p.lat + q.lat) / 2, speed: (p.speed + q.speed) / 2 });
  }).filter(Boolean);
  const ns = points.find(p => p.key === "Noeud"); if (ns) points.push(pointOf("NoeudSud", { lon: norm(ns.lon + 180) }));
  const timeKnown = A.timeKnown && B.timeKnown;
  const c = { jdUT: A.jdUT, lat: (A.lat + B.lat) / 2, lon: (A.lon + B.lon) / 2, system: A.system, requestedSystem: A.requestedSystem, timeKnown, points, angles: [], cusps: null, preset: A.preset, minor: A.minor, composite: true, eps: A.eps };
  if (timeKnown) {
    const ramc = mid(A.ramc, B.ramc), h = E.housesFromRamc(ramc, A.eps, c.lat, A.requestedSystem);
    c.cusps = h.cusps; c.system = h.system; c.houseNote = h.note; c.ramc = ramc;
    c.angles = [pointOf("Asc", { lon: h.asc }), pointOf("MC", { lon: h.mc }), pointOf("Desc", { lon: h.desc }), pointOf("IC", { lon: h.ic })];
    points.forEach(p => { p.house = E.houseOf(p.lon, h.cusps); });
  }
  finishChart(c);
  return c;
}

/* ---------- transits ---------- */
export const TRANSIT_ORBS = { conj: 3, opp: 3, car: 2.5, tri: 2.5, sex: 1.5 };
export const SYNASTRY_ORBS = { conj: 6, opp: 6, car: 5, tri: 5, sex: 3 };

export function skyAt(jdUT, natal) {
  const raw = E.bodiesAt(jdUT);
  const points = CHART_BODIES.filter(k => raw[k] && k !== "NoeudSud").map(k => pointOf(k, raw[k]));
  if (natal && natal.cusps) points.forEach(p => { p.house = E.houseOf(p.lon, natal.cusps); });
  return { jdUT, points };
}
export function transitAspects(sky, natal) {
  const natPts = [...natal.points.filter(p => p.key !== "NoeudSud"), ...natal.angles.filter(a => a.key === "Asc" || a.key === "MC")];
  return findAspects(sky.points.filter(p => p.key !== "Lilith"), natPts, { orbs: TRANSIT_ORBS });
}
export function synastryAspects(A, B) {
  const pa = [...A.points.filter(p => p.key !== "NoeudSud"), ...A.angles.filter(a => a.key === "Asc" || a.key === "MC")];
  const pb = [...B.points.filter(p => p.key !== "NoeudSud"), ...B.angles.filter(a => a.key === "Asc" || a.key === "MC")];
  return findAspects(pa, pb, { orbs: SYNASTRY_ORBS });
}
/* Dates exactes des aspects des planètes lentes (Jupiter à Pluton, plus Mars et Soleil) au thème natal, sur une période. */
export function exactTransits(natal, fromJD, days) {
  const movers = ["Soleil", "Mercure", "Venus", "Mars", "Jupiter", "Saturne", "Uranus", "Neptune", "Pluton"];
  const targets = [...natal.points.filter(p => p.key !== "NoeudSud" && p.key !== "Lilith"), ...natal.angles.filter(a => a.key === "Asc" || a.key === "MC")];
  const defs = ASPECT_DEFS.filter(d => d.major);
  const out = [];
  const step = 1;
  const prev = {};
  for (let t = 0; t <= days; t += step) {
    const jd = fromJD + t;
    for (const m of movers) {
      const lon = E.longitude(m, jd);
      for (const tg of targets) for (const def of defs) for (const sgn of (def.a === 0 || def.a === 180 ? [1] : [1, -1])) {
        const key = m + tg.key + def.id + sgn;
        const f = sd(lon - tg.lon - sgn * def.a);
        if (key in prev && Math.sign(prev[key]) !== Math.sign(f) && Math.abs(f) < 20 && Math.abs(prev[key]) < 20) {
          let lo = jd - step, hi = jd; // dichotomie
          for (let i = 0; i < 30; i++) {
            const midJ = (lo + hi) / 2, fm = sd(E.longitude(m, midJ) - tg.lon - sgn * def.a);
            if (Math.sign(fm) === Math.sign(prev[key])) lo = midJ; else hi = midJ;
          }
          out.push({ jd: (lo + hi) / 2, mover: m, target: tg, def });
        }
        prev[key] = f;
      }
    }
  }
  return out.sort((a, b) => a.jd - b.jd);
}

export const lunarPhase = (sunLon, moonLon) => {
  const a = norm(moonLon - sunLon);
  const names = ["Nouvelle Lune", "Premier croissant", "Premier quartier", "Lune gibbeuse croissante", "Pleine Lune", "Lune gibbeuse décroissante", "Dernier quartier", "Dernier croissant"];
  return { angle: a, name: names[Math.round(a / 45) % 8], illum: (1 - Math.cos(a * Math.PI / 180)) / 2 };
};
