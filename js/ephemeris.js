/* ============ MOTEUR D'ÉPHÉMÉRIDES DE LA TÉTRABIBLE ============
   Sans licence payante, sans appel réseau pour calculer.
   - Soleil et planètes : VSOP87D (Bretagnon & Francou), tronqué à ~0,04″ ; temps de lumière, aberration, nutation.
   - Lune, nœuds lunaires, Lilith : séries de Jean Meeus ; Pluton : Meeus (1885–2099).
   Les valeurs sont des longitudes écliptiques apparentes (équinoxe vrai de la date), comme dans les logiciels d'astrologie.
   Données : js/data (générées par server/build-ephem.mjs, paquet « astronomia », licence MIT). */
import { moonPosition, trueNode, meanPerigee, plutoHelio } from "./data/meeus.js?v=1";

const D2R = Math.PI / 180, R2D = 180 / Math.PI, TAU = 2 * Math.PI;
const norm = x => ((x % 360) + 360) % 360;
const ARC = 1 / 3600;

let VSOP = null, CHIRON = null;
export async function loadEphemeris() {
  if (!VSOP) {
    const [v, c] = await Promise.all([
      fetch(new URL("./data/vsop87.json?v=1", import.meta.url)).then(r => r.json()),
      fetch(new URL("./data/chiron.json?v=1", import.meta.url)).then(r => r.json())
    ]);
    VSOP = v; CHIRON = c;
  }
}
export function useEphemerisData(vsop, chiron) { VSOP = vsop; CHIRON = chiron || null; } // tests et usage hors navigateur

/* ---------- temps ---------- */
export function julianDay(y, mo, d, h = 0, mi = 0, s = 0) { // calendrier grégorien (jusqu'au 4 oct. 1582 : julien)
  let Y = y, M = mo;
  if (M <= 2) { Y -= 1; M += 12; }
  const frac = d + (h + (mi + s / 60) / 60) / 24;
  let B = 0;
  if (y > 1582 || (y === 1582 && (mo > 10 || (mo === 10 && d >= 15)))) { const A = Math.floor(Y / 100); B = 2 - A + Math.floor(A / 4); }
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + frac + B - 1524.5;
}
export function jdToDate(jd) { return new Date((jd - 2440587.5) * 86400000); }
/* ΔT = TT − UT en secondes (Espenak & Meeus, polynômes par époque) */
export function deltaT(year) {
  const y = year;
  if (y < 1900) { const u = (y - 1820) / 100; return -20 + 32 * u * u; }
  if (y < 1920) { const t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (y < 1941) { const t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t ** 2 + 0.0020936 * t ** 3; }
  if (y < 1961) { const t = y - 1950; return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547; }
  if (y < 1986) { const t = y - 1975; return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718; }
  if (y < 2005) { const t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (y < 2050) { const t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t ** 2; }
  const u = (y - 1820) / 100; return -20 + 32 * u * u - 0.5628 * (2150 - y);
}
const yearOf = jd => 2000 + (jd - 2451545) / 365.25;
const jdTT = jdUT => jdUT + deltaT(yearOf(jdUT)) / 86400;

/* ---------- nutation et obliquité (Meeus ch. 22, termes principaux, ~0,5″) ---------- */
export function nutation(jde) {
  const T = (jde - 2451545) / 36525;
  const Om = (125.04452 - 1934.136261 * T) * D2R;
  const L = (280.4665 + 36000.7698 * T) * D2R, Lp = (218.3165 + 481267.8813 * T) * D2R;
  const dpsi = (-17.20 * Math.sin(Om) - 1.32 * Math.sin(2 * L) - 0.23 * Math.sin(2 * Lp) + 0.21 * Math.sin(2 * Om)) * ARC;
  const deps = (9.20 * Math.cos(Om) + 0.57 * Math.cos(2 * L) + 0.10 * Math.cos(2 * Lp) - 0.09 * Math.cos(2 * Om)) * ARC;
  const eps0 = 23.439291111 - (46.836769 * T + 0.0001831 * T * T - 0.00200340 * T ** 3) * ARC;
  return { dpsi, deps, eps0, eps: eps0 + deps };
}

/* ---------- VSOP87 ---------- */
function vsop(name, tau) { // tau : millénaires juliens depuis J2000
  const body = VSOP[name], out = [];
  for (const k of "LBR") {
    let sum = 0, tp = 1;
    for (const series of body[k]) {
      let s = 0;
      for (const [a, b, c] of series) s += a * Math.cos(b + c * tau);
      sum += s * tp; tp *= tau;
    }
    out.push(sum);
  }
  return { L: out[0], B: out[1], R: out[2] };
}
const rect = (l, b, r) => [r * Math.cos(b) * Math.cos(l), r * Math.cos(b) * Math.sin(l), r * Math.sin(b)];

/* Héliocentrique, écliptique de la date (rad / UA) */
function helio(key, jde) {
  const tau = (jde - 2451545) / 365250;
  if (key === "Chiron") return chironHelio(jde);
  if (key === "Pluton") {
    const p = plutoHelio(jde), T = (jde - 2451545) / 36525;
    return { L: p.lon + (5029.0966 * T + 1.11113 * T * T) * ARC * D2R, B: p.lat, R: p.range };
  }
  const v = vsop(key, tau);
  return { L: ((v.L % TAU) + TAU) % TAU, B: v.B, R: v.R };
}
/* Chiron : table JPL Horizons (1900–2100, pas de 20 jours), interpolation de Lagrange sur 4 points,
   puis passage de l'écliptique J2000 à celui de la date (Meeus, ch. 21). */
function chironHelio(jde) {
  const f = (jde - CHIRON.jd0) / CHIRON.step, n = CHIRON.v.length / 3;
  if (f < 1 || f > n - 3) return null;
  const i = Math.floor(f), u = f - i, w = [-u * (u - 1) * (u - 2) / 6, (u + 1) * (u - 1) * (u - 2) / 2, -(u + 1) * u * (u - 2) / 2, (u + 1) * u * (u - 1) / 6];
  const xyz = [0, 1, 2].map(k => { let s = 0; for (let j = 0; j < 4; j++) s += w[j] * CHIRON.v[(i - 1 + j) * 3 + k]; return s; });
  const r = Math.hypot(...xyz), lon0 = Math.atan2(xyz[1], xyz[0]), lat0 = Math.asin(xyz[2] / r);
  const T = (jde - 2451545) / 36525;
  const eta = (47.0029 * T - 0.03302 * T * T) * ARC * D2R, Pi = (174.876384 - 869.8089 * T / 3600 * 1 + 0.03536 * T * T / 3600) * D2R;
  const pA = (5029.0966 * T + 1.11113 * T * T) * ARC * D2R;
  const A = Math.cos(eta) * Math.cos(lat0) * Math.sin(Pi - lon0) - Math.sin(eta) * Math.sin(lat0);
  const B = Math.cos(lat0) * Math.cos(Pi - lon0);
  const C = Math.cos(eta) * Math.sin(lat0) + Math.sin(eta) * Math.cos(lat0) * Math.sin(Pi - lon0);
  const lon = pA + Pi - Math.atan2(A, B);
  return { L: ((lon % TAU) + TAU) % TAU, B: Math.asin(C), R: r };
}
const VSOP_KEY = { Mercure: "mercury", Venus: "venus", Mars: "mars", Jupiter: "jupiter", Saturne: "saturn", Uranus: "uranus", Neptune: "neptune", Pluton: "Pluton", Chiron: "Chiron" };

/* Longitude, latitude, distance géocentriques apparentes d'un corps (degrés) */
function geocentric(key, jde, nut) {
  const T = (jde - 2451545) / 36525;
  const earth = helio("earth", jde);
  const E = rect(earth.L, earth.B, earth.R);
  if (key === "Soleil") {
    let lon = norm(earth.L * R2D + 180) + nut.dpsi - (20.4898 * ARC) / earth.R;
    return { lon: norm(lon), lat: -earth.B * R2D, dist: earth.R };
  }
  let tauL = 0, g, dist = 1;
  for (let i = 0; i < 3; i++) { // temps de lumière
    const p = helio(VSOP_KEY[key], jde - tauL);
    if (!p) return null;
    const P = rect(p.L, p.B, p.R);
    g = [P[0] - E[0], P[1] - E[1], P[2] - E[2]];
    dist = Math.hypot(g[0], g[1], g[2]);
    tauL = dist * 0.0057755183;
  }
  let lon = Math.atan2(g[1], g[0]) * R2D, lat = Math.asin(g[2] / dist) * R2D;
  // aberration annuelle (Meeus ch. 23)
  const sunLon = (earth.L * R2D + 180) * D2R, k = 20.49552 * ARC * D2R;
  const e = 0.016708634 - 0.000042037 * T, pi = (102.93735 + 1.71946 * T) * D2R, l = lon * D2R, b = lat * D2R;
  lon += ((-k * Math.cos(sunLon - l) + e * k * Math.cos(pi - l)) / Math.cos(b)) * R2D;
  lat += -k * Math.sin(b) * (Math.sin(sunLon - l) - e * Math.sin(pi - l)) * R2D;
  return { lon: norm(lon + nut.dpsi), lat, dist };
}
/* Corps hors de la plage des tables : null */

export const BODIES = ["Soleil", "Lune", "Mercure", "Venus", "Mars", "Jupiter", "Saturne", "Uranus", "Neptune", "Pluton", "Chiron", "Noeud", "Lilith"];

function bodyLon(key, jde, nut) {
  if (key === "Lune") { const m = moonPosition(jde); return { lon: norm(m.lon * R2D + nut.dpsi), lat: m.lat * R2D, dist: m.range }; }
  if (key === "Noeud") return { lon: norm(trueNode(jde) * R2D + nut.dpsi), lat: 0, dist: 0 };
  if (key === "Lilith") return { lon: norm(meanPerigee(jde) * R2D + 180 + nut.dpsi), lat: 0, dist: 0 };
  return geocentric(key, jde, nut);
}

/* Longitude apparente d'un seul corps (rapide : pour les recherches de dates exactes). */
export function longitude(key, jdUT) {
  const jde = jdTT(jdUT);
  return bodyLon(key, jde, nutation(jde)).lon;
}
export function obliquity(jdUT) { return nutation(jdTT(jdUT)).eps; }

/* Positions de tous les corps à un instant (jdUT). Vitesse en °/jour ; rétrograde si vitesse < 0. */
export function bodiesAt(jdUT) {
  if (!VSOP) throw new Error("Éphémérides non chargées : appelez loadEphemeris() d'abord.");
  const jde = jdTT(jdUT), nut = nutation(jde), out = {};
  const dt = 0.25;
  for (const key of BODIES) {
    const k = key;
    if (key === "Chiron" && (!CHIRON || jde < CHIRON.jd0 + 80 || jde > CHIRON.jd0 + CHIRON.step * (CHIRON.v.length / 3 - 4))) continue;
    const at = (j) => { const n = nutation(j); return bodyLon(k, j, n); };
    const p = bodyLon(k, jde, nut), a = at(jde - dt), b = at(jde + dt);
    let dl = b.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    out[key] = { lon: p.lon, lat: p.lat, dist: p.dist, speed: dl / (2 * dt), retro: dl < 0 && key !== "Soleil" && key !== "Lune" };
  }
  out.Noeud.retro = false;
  out.NoeudSud = { lon: norm(out.Noeud.lon + 180), lat: 0, dist: 0, speed: out.Noeud.speed, retro: false };
  return out;
}

/* ---------- angles et maisons ---------- */
function gmst(jdUT) { // degrés
  const T = (jdUT - 2451545) / 36525;
  return norm(280.46061837 + 360.98564736629 * (jdUT - 2451545) + 0.000387933 * T * T - T ** 3 / 38710000);
}
const ascOf = (ramc, eps, phi) => norm(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * R2D);
const mcOf = (ramc, eps) => norm(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * R2D);
const raToLon = (ra, eps) => norm(Math.atan2(Math.sin(ra), Math.cos(ra) * Math.cos(eps)) * R2D);

export const HOUSE_SYSTEMS = [
  { id: "placidus", name: "Placidus" },
  { id: "regiomontanus", name: "Regiomontanus" },
  { id: "porphyry", name: "Porphyre" },
  { id: "equal", name: "Maisons égales (depuis l'Ascendant)" },
  { id: "whole", name: "Signes entiers" }
];

export function houses(jdUT, lat, lon, system = "placidus") {
  const jde = jdTT(jdUT), nut = nutation(jde);
  return housesFromRamc(norm(gmst(jdUT) + nut.dpsi * Math.cos(nut.eps * D2R) + lon), nut.eps, lat, system);
}
/* Maisons à partir de l'ascension droite du Milieu du Ciel (utile aussi pour le thème composite). */
export function housesFromRamc(ramcDeg, epsDeg, lat, system = "placidus") {
  const eps = epsDeg * D2R, phi = lat * D2R, ramc = ramcDeg * D2R;
  const nut = { eps: epsDeg };
  const asc = ascOf(ramc, eps, phi), mc = mcOf(ramc, eps);
  let used = system, note = null;
  const polar = Math.abs(lat) > 90 - nut.eps - 0.5;
  if ((system === "placidus" || system === "regiomontanus") && polar) { used = "porphyry"; note = "Aux latitudes polaires, ce système de maisons n'est pas défini : les maisons sont calculées en Porphyre."; }
  const c = new Array(12);
  const desc = norm(asc + 180), ic = norm(mc + 180);
  if (used === "equal") for (let i = 0; i < 12; i++) c[i] = norm(asc + 30 * i);
  else if (used === "whole") for (let i = 0; i < 12; i++) c[i] = (Math.floor(asc / 30) * 30 + 30 * i) % 360;
  else if (used === "porphyry") {
    const arc1 = norm(asc - mc), arc2 = norm(ic - asc);
    c[9] = mc; c[0] = asc; c[3] = ic; c[6] = desc;
    c[10] = norm(mc + arc1 / 3); c[11] = norm(mc + 2 * arc1 / 3);
    c[1] = norm(asc + arc2 / 3); c[2] = norm(asc + 2 * arc2 / 3);
    c[4] = norm(c[10] + 180); c[5] = norm(c[11] + 180); c[7] = norm(c[1] + 180); c[8] = norm(c[2] + 180);
  } else if (used === "regiomontanus") {
    const cusp = th => ascOf(ramc + (th - 90) * D2R, eps, Math.atan(Math.tan(phi) * Math.sin(th * D2R)));
    c[9] = mc; c[0] = asc; c[10] = cusp(30); c[11] = cusp(60); c[1] = cusp(120); c[2] = cusp(150);
    c[3] = ic; c[6] = desc; c[4] = norm(c[10] + 180); c[5] = norm(c[11] + 180); c[7] = norm(c[1] + 180); c[8] = norm(c[2] + 180);
  } else { // placidus
    const cusp = (offset, frac, diurnal) => {
      let ra = ramc + offset * D2R;
      for (let i = 0; i < 60; i++) {
        const dec = Math.atan(Math.tan(eps) * Math.sin(ra));
        const x = -Math.tan(phi) * Math.tan(dec), dsa = Math.acos(Math.max(-1, Math.min(1, x)));
        const next = diurnal ? ramc + frac * dsa : ramc + Math.PI - frac * (Math.PI - dsa);
        if (Math.abs(next - ra) < 1e-10) { ra = next; break; }
        ra = next;
      }
      return raToLon(ra, eps);
    };
    c[9] = mc; c[0] = asc; c[3] = ic; c[6] = desc;
    c[10] = cusp(30, 1 / 3, true); c[11] = cusp(60, 2 / 3, true); c[2] = cusp(150, 1 / 3, false); c[1] = cusp(120, 2 / 3, false);
    c[4] = norm(c[10] + 180); c[5] = norm(c[11] + 180); c[7] = norm(c[1] + 180); c[8] = norm(c[2] + 180);
  }
  return { system: used, requested: system, note, asc, mc, desc, ic, cusps: c, ramc: ramcDeg, eps: nut.eps };
}

export const houseOf = (lon, cusps) => {
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    const span = norm(b - a) || 360;
    if (norm(lon - a) < span) return i + 1;
  }
  return 1;
};
