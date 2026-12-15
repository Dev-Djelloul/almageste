/* ============ DONNÉES ============ */
const D = Math.PI / 180, RD = 180 / Math.PI;
const norm = x => ((x % 360) + 360) % 360;

const SIGNS = [
  { n: "Bélier",     g: "♈", el: "feu",   mod: "cardinal", ruler: "Mars",     kw: "élan, initiative, affirmation de soi" },
  { n: "Taureau",    g: "♉", el: "terre", mod: "fixe",     ruler: "Vénus",    kw: "stabilité, sens, plaisir, constance" },
  { n: "Gémeaux",    g: "♊", el: "air",   mod: "mutable",  ruler: "Mercure",  kw: "échange, curiosité, pensée agile" },
  { n: "Cancer",     g: "♋", el: "eau",   mod: "cardinal", ruler: "Lune",     kw: "soin, mémoire, attachement, protection" },
  { n: "Lion",       g: "♌", el: "feu",   mod: "fixe",     ruler: "Soleil",   kw: "rayonnement, cœur, générosité, création" },
  { n: "Vierge",     g: "♍", el: "terre", mod: "mutable",  ruler: "Mercure",  kw: "analyse, service, précision, discernement" },
  { n: "Balance",    g: "♎", el: "air",   mod: "cardinal", ruler: "Vénus",    kw: "relation, équilibre, justice, esthétique" },
  { n: "Scorpion",   g: "♏", el: "eau",   mod: "fixe",     ruler: "Mars",     kw: "profondeur, transformation, intensité" },
  { n: "Sagittaire", g: "♐", el: "feu",   mod: "mutable",  ruler: "Jupiter",  kw: "quête de sens, horizon, liberté" },
  { n: "Capricorne", g: "♑", el: "terre", mod: "cardinal", ruler: "Saturne",  kw: "structure, ambition, responsabilité, temps" },
  { n: "Verseau",    g: "♒", el: "air",   mod: "fixe",     ruler: "Saturne",  kw: "collectif, innovation, indépendance" },
  { n: "Poissons",   g: "♓", el: "eau",   mod: "mutable",  ruler: "Jupiter",  kw: "intuition, compassion, imaginaire, fusion" }
];

/* Clés de calcul et noms d'affichage */
const PLANETS = [
  { k: "Soleil",   name: "Soleil",    g: "☉", kw: "identité, vitalité, volonté" },
  { k: "Lune",     name: "Lune",      g: "☽", kw: "émotions, besoins, habitudes, mémoire" },
  { k: "Mercure",  name: "Mercure",   g: "☿", kw: "pensée, langage, échanges" },
  { k: "Venus",    name: "Vénus",     g: "♀", kw: "goûts, affection, valeurs, plaisir" },
  { k: "Mars",     name: "Mars",      g: "♂", kw: "action, désir, énergie, conflit" },
  { k: "Jupiter",  name: "Jupiter",   g: "♃", kw: "expansion, croyances, chance, sagesse" },
  { k: "Saturne",  name: "Saturne",   g: "♄", kw: "limites, discipline, temps, maturité" },
  { k: "Uranus",   name: "Uranus",    g: "♅", kw: "rupture, originalité, liberté" },
  { k: "Neptune",  name: "Neptune",   g: "♆", kw: "rêve, idéal, compassion, flou" },
  { k: "Pluton",   name: "Pluton",    g: "♇", kw: "transformation, pouvoir, profondeur" },
  { k: "Noeud",    name: "Nœud nord", g: "☊", kw: "direction d'évolution, ce vers quoi l'on tend" }
];
const BODY_KEYS = PLANETS.map(p => p.k);
const PLANET_KEYS = BODY_KEYS.filter(k => k !== "Noeud");

const HOUSES = [
  "le soi, l'apparence, l'élan personnel",
  "ressources, valeurs, possessions",
  "communication, frères et sœurs, entourage proche",
  "racines, foyer, intimité, famille",
  "création, plaisir, amour, enfants",
  "travail quotidien, santé, service",
  "relations, partenaires, miroir de soi",
  "transformation, intimité partagée, ressources communes",
  "philosophie, voyages, quête de sens",
  "carrière, vocation, réputation",
  "amitiés, projets collectifs, avenir",
  "retrait, inconscient, dépassement"
];

const ASPECTS = [
  { n: "Conjonction", a: 0,   orb: 8, c: "#d7b274", kw: "fusion, intensité, un seul élan" },
  { n: "Sextile",     a: 60,  orb: 4, c: "#9cc3ea", kw: "ouverture, opportunité à saisir" },
  { n: "Carré",       a: 90,  orb: 6, c: "#e08f8f", kw: "friction, tension qui pousse à agir" },
  { n: "Trigone",     a: 120, orb: 7, c: "#86c4bc", kw: "facilité, talent naturel, fluidité" },
  { n: "Opposition",  a: 180, orb: 8, c: "#e7a25a", kw: "polarité, dialogue entre deux pôles" }
];

/* Éléments de Keplerian approximatifs (JPL, 1800–2050) : a, ȧ, e, ė, I, İ, L, L̇, ϖ, ϖ̇, Ω, Ω̇ */
const EL = {
  Terre:   [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  Mercure: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  Venus:   [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  Mars:    [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  Jupiter: [5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  Saturne: [9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
  Uranus:  [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589],
  Neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
  Pluton:  [39.48211675, -0.00031596, 0.24882730, 0.00005170, 17.14001206, 0.00004818, 238.92903833, 145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482]
};

const TIMELINE = [
  { t: "Vers 3000–2000 av. J.-C.", h: "Mésopotamie : le ciel comme écriture", p: "Les scribes de Sumer et de Babylone notent les levers, les couchers et les conjonctions des astres. Le ciel est un présage : une éclipse ou l'apparition de Vénus annoncent des événements pour le roi et le royaume. C'est une divination collective, pas encore individuelle." },
  { t: "Vers 500–100 av. J.-C.", h: "Babylone : astronomie mathématique", p: "Les astronomes babyloniens calculent les mouvements planétaires avec des tables numériques précises. Le zodiaque de douze secteurs de trente degrés apparaît, lié aux constellations et au cycle annuel du soleil." },
  { t: "410 av. J.-C.", h: "Le plus ancien thème natal connu", p: "Une tablette babylonienne fournit la position des planètes pour une naissance précise. C'est le signe d'un passage de la lecture collective du ciel à la lecture de la vie d'une personne." },
  { t: "Vers 150 apr. J.-C.", h: "Ptolémée et le Tétrabiblos", p: "Claude Ptolémée, astronome et géographe à Alexandrie, rédige la grande synthèse grecque : signes, planètes, maisons, aspects, lecture des tempéraments. Il s'efforce de fonder l'astrologie sur une physique des influences, ce qui fait débat dès l'Antiquité." },
  { t: "Vers 300–500 apr. J.-C.", h: "L'Inde : jyotisha et zodiaque sidéral", p: "La tradition védique développe son propre système. Elle utilise le zodiaque sidéral, aligné sur les étoiles plutôt que sur les saisons : l'écart avec le zodiaque occidental, appelé tropical, atteint près de vingt-quatre degrés aujourd'hui. Elle ajoute les nakshatras, vingt-sept mansions lunaires, et les périodes planétaires." },
  { t: "VIIIe–XIIe siècle", h: "Transmission arabe et persane", p: "Des savants comme Abû Maʿshar ou Al-Kindi traduisent et commentent les textes grecs et indiens. Ils affinent les méthodes de calcul, multiplient les traités médicaux liés au ciel, et transmettent l'ensemble vers l'Europe latine." },
  { t: "XIIe–XVIe siècle", h: "L'Europe médiévale et la Renaissance", p: "Les traductions latines nourrissent les universités. Astrologie et médecine restent liées : on consulte la position de la Lune avant une saignée. À la Renaissance, Marsile Ficin et Pic de la Mirandole la rattachent à la philosophie néoplatonicienne." },
  { t: "XVIIe siècle", h: "La rupture avec l'astronomie", p: "Kepler, Galilée puis Newton fondent l'astronomie moderne sur l'observation et la physique. Les lois du mouvement ne tiennent plus compte des qualités symboliques des astres. L'astrologie reste une pratique culturelle, mais elle n'est plus une science au sens nouveau." },
  { t: "XIXe–XXe siècle", h: "Renouveau psychologique", p: "Des auteurs comme Alfred Witt, Dane Rudhyar ou Liz Greene reformulent l'astrologie en langage psychologique : les planètes deviennent des fonctions de la psyché. Carl Jung s'intéresse à la notion de synchronicité, sans en faire une méthode de prédiction." },
  { t: "Aujourd'hui", h: "Un objet d'étude à plusieurs entrées", p: "On peut l'étudier comme histoire des savoirs, comme langage symbolique, comme pratique réflexive ou comme objet de critique scientifique. Cet atelier vous propose ces regards : calculer, lire, comparer, situer." }
];

const QUIZ = [
  { q: "Quel élément regroupe le Bélier, le Lion et le Sagittaire ?", opts: ["Terre", "Feu", "Air", "Eau"], a: 1, why: "Ce sont les trois signes de feu : élan, rayonnement, quête." },
  { q: "Quelle planète gouverne le signe du Taureau dans la tradition classique ?", opts: ["Mars", "Mercure", "Vénus", "Saturne"], a: 2, why: "Vénus régit le Taureau et la Balance : plaisir, valeurs, relation." },
  { q: "Quelle modalité caractérise le Capricorne, le Cancer, la Balance et le Bélier ?", opts: ["Fixe", "Mutable", "Cardinal", "Double"], a: 2, why: "Ce sont les quatre signes cardinaux, qui ouvrent les saisons." },
  { q: "Quel aspect relie deux planètes à 90° d'écart ?", opts: ["Sextile", "Trigone", "Carré", "Opposition"], a: 2, why: "Le carré est une friction qui pousse à agir ; le trigone est une facilité." },
  { q: "Dans un thème, quelle maison est associée à la carrière et à la vocation ?", opts: ["La 4e", "La 7e", "La 10e", "La 12e"], a: 2, why: "La maison 10 est le sommet du ciel : vocation, réputation, carrière." }
];

const ASTRO = [
  { k: "Soleil", type: "Étoile (naine jaune, type G2V)", distance: "Centre du système, à environ 26 000 années-lumière du cœur de la galaxie", diameter: "1 392 700 km (109 × la Terre)", period: "Rotation d'environ 25 jours à l'équateur", moons: "—", fact: "Le Soleil concentre 99,8 % de la masse du système solaire ; sa lumière met 8 minutes et 20 secondes à nous atteindre.", diameterKm: 1392700, distanceMkm: null, periodDays: 25, moonCount: 0 },
  { k: "Mercure", type: "Planète tellurique", distance: "57,9 millions de km du Soleil (0,39 UA)", diameter: "4 879 km", period: "88 jours (orbite) · 59 jours (rotation)", moons: "0", fact: "Un jour solaire mercurien dure environ 176 jours terrestres, soit deux années de la planète.", diameterKm: 4879, distanceMkm: 57.9, periodDays: 88, moonCount: 0 },
  { k: "Venus", type: "Planète tellurique", distance: "108,2 millions de km (0,72 UA)", diameter: "12 104 km", period: "225 jours (orbite) · 243 jours (rotation rétrograde)", moons: "0", fact: "Vénus tourne en sens rétrograde, si lentement qu'un jour vénusien dure plus longtemps qu'une année vénusienne.", diameterKm: 12104, distanceMkm: 108.2, periodDays: 225, moonCount: 0 },
  { k: "Terre", type: "Planète tellurique", distance: "149,6 millions de km du Soleil (1 UA)", diameter: "12 742 km", period: "365,25 jours (orbite) · 23 h 56 (rotation)", moons: "1 (la Lune)", fact: "La Terre est la seule planète connue à abriter une vie confirmée, et la seule dont la surface est en grande partie recouverte d'eau liquide.", diameterKm: 12742, distanceMkm: 149.6, periodDays: 365.25, moonCount: 1 },
  { k: "Lune", type: "Satellite naturel de la Terre", distance: "384 400 km de la Terre, en moyenne", diameter: "3 474 km", period: "27,3 jours, en rotation synchrone avec son orbite", moons: "—", fact: "La Lune s'éloigne de la Terre d'environ 3,8 cm par an ; verrouillée par gravité, elle montre toujours la même face.", diameterKm: 3474, distanceMkm: null, periodDays: 27.3, moonCount: 0 },
  { k: "Mars", type: "Planète tellurique", distance: "227,9 millions de km (1,52 UA)", diameter: "6 779 km", period: "687 jours (orbite) · 24 h 37 (rotation)", moons: "2 (Phobos, Deimos)", fact: "Mars abrite Olympus Mons, le plus grand volcan connu du système solaire, culminant à environ 22 km.", diameterKm: 6779, distanceMkm: 227.9, periodDays: 687, moonCount: 2 },
  { k: "Jupiter", type: "Géante gazeuse", distance: "778,3 millions de km (5,20 UA)", diameter: "139 820 km (11 × la Terre)", period: "11,86 ans (orbite) · 9 h 56 (rotation)", moons: "95 connues, dont Io, Europe, Ganymède, Callisto", fact: "La Grande Tache rouge est une tempête anticyclonique plus large que la Terre, observée depuis au moins 350 ans.", diameterKm: 139820, distanceMkm: 778.3, periodDays: 4333, moonCount: 95 },
  { k: "Saturne", type: "Géante gazeuse", distance: "1,43 milliard de km (9,54 UA)", diameter: "116 460 km", period: "29,5 ans (orbite) · 10 h 33 (rotation)", moons: "146 connues, dont Titan et Encelade", fact: "Ses anneaux, surtout de la glace d'eau, s'étendent sur des centaines de milliers de km pour quelques dizaines de mètres d'épaisseur.", diameterKm: 116460, distanceMkm: 1433.5, periodDays: 10767, moonCount: 146 },
  { k: "Uranus", type: "Géante de glace", distance: "2,87 milliards de km (19,2 UA)", diameter: "50 724 km", period: "84 ans (orbite) · 17 h 14 (rotation rétrograde)", moons: "27 connues", fact: "Son axe est incliné à 98° : Uranus semble rouler sur son orbite plutôt que tourner comme les autres planètes.", diameterKm: 50724, distanceMkm: 2870.9, periodDays: 30660, moonCount: 27 },
  { k: "Neptune", type: "Géante de glace", distance: "4,50 milliards de km (30,1 UA)", diameter: "49 244 km", period: "165 ans (orbite) · 16 h 06 (rotation)", moons: "14 connues, dont Triton en orbite rétrograde", fact: "Neptune enregistre les vents les plus rapides du système solaire, dépassant 2 000 km/h.", diameterKm: 49244, distanceMkm: 4495.1, periodDays: 60225, moonCount: 14 },
  { k: "Pluton", type: "Planète naine (ceinture de Kuiper)", distance: "5,91 milliards de km en moyenne (39,5 UA)", diameter: "2 377 km", period: "248 ans (orbite) · 6,4 jours (rotation)", moons: "5, dont Charon, presque aussi grande qu'elle", fact: "Pluton et Charon orbitent autour d'un centre de gravité commun situé hors de Pluton, tant leurs masses sont proches.", diameterKm: 2377, distanceMkm: 5906.4, periodDays: 90560, moonCount: 5 },
  { k: "TESS TNO-2", type: "Objet trans-neptunien, candidat planète naine (statut non confirmé)", distance: "Au-delà de Neptune, dans le disque épars", diameter: "Estimé entre 700 et 900 km", period: "Orbite encore à affiner par de nouvelles observations", moons: "Inconnu", fact: "Repéré en 2025 dans des images TESS de la NASA par un doctorant de l'Université de Toronto assisté de Claude, qui cherchait en réalité la très hypothétique « Planète 9 » ; confirmé indépendamment par une équipe du MIT parmi onze nouveaux objets trans-neptuniens. Ce n'est pas la Planète 9, qui reste non observée.", diameterKm: 800, distanceMkm: null, periodDays: null, moonCount: null }
];

let currentNatal = null;
const TRANSIT_ORBS = { "Conjonction": 3, "Opposition": 3, "Carré": 2, "Trigone": 2, "Sextile": 1.5 };
const SYNASTRY_ORBS = { "Conjonction": 6, "Opposition": 6, "Carré": 5, "Trigone": 5, "Sextile": 3 };

/* ============ CALCUL CÉLESTE ============ */

/* Jour julien à partir d'une date civile locale et de son fuseau (en heures, Est +). */
function julianFromLocal(y, mo, d, h, mi, off) {
  const ms = Date.UTC(y, mo - 1, d, h, mi) - off * 3600000;
  return ms / 86400000 + 2440587.5;
}

/* Position héliocentrique écliptique (x, y) d'un corps, par résolution de l'équation de Kepler. */
function helio(key, T) {
  const p = EL[key];
  const a = p[0] + p[1] * T;
  const e = p[2] + p[3] * T;
  const I = (p[4] + p[5] * T) * D;
  const L = p[6] + p[7] * T;
  const wv = p[8] + p[9] * T;
  const Om = (p[10] + p[11] * T) * D;
  const M = norm(L - wv + 180) - 180;
  const Mr = M * D;
  let E = Mr;
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = wv * D - Om;
  const cw = Math.cos(w), sw = Math.sin(w);
  const cO = Math.cos(Om), sO = Math.sin(Om);
  const cI = Math.cos(I), sI = Math.sin(I);
  const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
  const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  return [x, y];
}

/* Longitudes écliptiques géocentriques de tous les corps. */
function positions(JD) {
  const T = (JD - 2451545) / 36525;
  const d = JD - 2451545;
  const E = helio("Terre", T);
  const pos = {};
  pos.Soleil = norm(Math.atan2(-E[1], -E[0]) * RD);
  for (const k of ["Mercure", "Venus", "Mars", "Jupiter", "Saturne", "Uranus", "Neptune", "Pluton"]) {
    const h = helio(k, T);
    pos[k] = norm(Math.atan2(h[1] - E[1], h[0] - E[0]) * RD);
  }
  /* Lune : termes principaux de Meeus, précision environ 0,3° */
  const Lm = 218.316 + 13.176396 * d;
  const Mm = (134.963 + 13.064993 * d) * D;
  const Fm = (93.272 + 13.229350 * d) * D;
  const Dm = (297.850 + 12.190749 * d) * D;
  const Ms = (357.529 + 0.98560028 * d) * D;
  pos.Lune = norm(Lm
    + 6.289 * Math.sin(Mm) + 1.274 * Math.sin(2 * Dm - Mm) + 0.658 * Math.sin(2 * Dm)
    + 0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * Fm)
    + 0.059 * Math.sin(2 * Dm - 2 * Mm) + 0.057 * Math.sin(2 * Dm - Ms - Mm)
    + 0.053 * Math.sin(2 * Dm + Mm) + 0.046 * Math.sin(2 * Dm - Ms));
  /* Nœud nord moyen */
  pos.Noeud = norm(125.04452 - 1934.136261 * T);
  return pos;
}

/* Ascendant, Milieu du ciel et maisons égales (cuspides). */
function angles(JD, lat, lon) {
  const d = JD - 2451545;
  const T = d / 36525;
  const gmst = norm(280.46061837 + 360.98564736629 * d);
  const ramc = norm(gmst + lon) * D;
  const eps = (23.439291 - 0.0130042 * T) * D;
  const phi = lat * D;
  const asc = norm(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * RD);
  const mc = norm(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * RD);
  return { asc, mc };
}

function makeChart(JD, lat, lon) {
  const pos = positions(JD);
  const { asc, mc } = angles(JD, lat, lon);
  const houses = Array.from({ length: 12 }, (_, i) => norm(asc + 30 * i));
  return { jd: JD, pos, asc, mc, houses };
}

function aspectsOf(pos) {
  const keys = PLANET_KEYS;
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const diff = norm(pos[keys[j]] - pos[keys[i]]);
      const ang = diff > 180 ? 360 - diff : diff;
      for (const asp of ASPECTS) {
        const orb = Math.abs(ang - asp.a);
        if (orb <= asp.orb) {
          out.push({ a: keys[i], b: keys[j], asp, orb, ang });
          break;
        }
      }
    }
  }
  return out;
}

/* Aspects entre deux ensembles de positions (transit↔natal, ou thème B↔thème A). */
function aspectsBetween(outerPos, innerPos, orbs) {
  const out = [];
  for (const ok of PLANET_KEYS) {
    for (const ik of PLANET_KEYS) {
      const diff = norm(outerPos[ok] - innerPos[ik]);
      const ang = diff > 180 ? 360 - diff : diff;
      for (const asp of ASPECTS) {
        const orb = Math.abs(ang - asp.a);
        if (orb <= orbs[asp.n]) {
          out.push({ t: ok, n: ik, asp, orb });
          break;
        }
      }
    }
  }
  return out.sort((p, q) => p.orb - q.orb);
}

/* ============ FORMATAGE ============ */
const signOf = lon => SIGNS[Math.floor(norm(lon) / 30)];
const degOf = lon => {
  const dg = norm(lon) % 30;
  const deg = Math.floor(dg);
  const min = Math.floor((dg - deg) * 60);
  return deg + "° " + String(min).padStart(2, "0") + "′";
};
const planetOf = k => PLANETS.find(p => p.k === k);
const houseOf = (lon, cusps) => Math.floor(norm(lon - cusps[0]) / 30) + 1;
const elClass = el => "el-" + el;

/* ============ ROUE ============ */
function wheel(ch, withHouses, asps) {
  const c = 280;
  const base = ch.asc ?? 0;
  const P = (lon, r) => {
    const th = (180 - (lon - base)) * D;
    return [(c + r * Math.cos(th)).toFixed(1), (c - r * Math.sin(th)).toFixed(1)];
  };
  let s = '<svg viewBox="0 0 560 560" role="img" aria-label="Roue zodiacale">';
  s += '<circle cx="280" cy="280" r="272" class="w-ring"/>';
  s += '<circle cx="280" cy="280" r="200" class="w-ring"/>';
  s += '<circle cx="280" cy="280" r="150" class="w-ring faint"/>';

  for (let k = 0; k < 12; k++) {
    const [x1, y1] = P(30 * k, 272), [x2, y2] = P(30 * k, 200);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-line"/>`;
    const [gx, gy] = P(30 * k + 15, 236);
    s += `<text x="${gx}" y="${gy}" class="w-sign" text-anchor="middle" dominant-baseline="central">${SIGNS[k].g}</text>`;
  }

  if (withHouses) {
    for (let i = 0; i < 12; i++) {
      const lon = ch.houses[i];
      const [x1, y1] = P(lon, 200), [x2, y2] = P(lon, 150);
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-line"/>`;
      const [hx, hy] = P(lon + 15, 124);
      s += `<text x="${hx}" y="${hy}" class="w-house" text-anchor="middle" dominant-baseline="central">${i + 1}</text>`;
    }
    const axes = [[ch.asc, "ASC"], [norm(ch.asc + 180), "DSC"], [ch.mc, "MC"], [norm(ch.mc + 180), "IC"]];
    for (const [lon] of axes) {
      const [x2, y2] = P(lon, 272);
      s += `<line x1="280" y1="280" x2="${x2}" y2="${y2}" class="w-angle"/>`;
    }
  }

  if (asps && asps.length) {
    for (const x of asps) {
      const [x1, y1] = P(ch.pos[x.a], 140), [x2, y2] = P(ch.pos[x.b], 140);
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-asp" stroke="${x.asp.c}"/>`;
    }
  }

  const ordered = PLANET_KEYS.map(k => ({ k, lon: norm(ch.pos[k]) })).concat([{ k: "Noeud", lon: norm(ch.pos.Noeud) }])
    .sort((a, b) => a.lon - b.lon);
  let level = 0, prev = -99;
  for (const o of ordered) {
    level = (o.lon - prev < 8) ? level + 1 : 0;
    prev = o.lon;
    o.r = 180 - (level % 3) * 20;
  }
  for (const o of ordered) {
    const [x, y] = P(o.lon, o.r);
    const p = planetOf(o.k);
    s += `<text x="${x}" y="${y}" class="w-planet" text-anchor="middle" dominant-baseline="central"><title>${p.name} ${degOf(o.lon)} ${signOf(o.lon).n}</title>${p.g}</text>`;
  }
  s += "</svg>";
  return s;
}

/* ============ RENDU : THÈME NATAL ============ */
function legendAspects() {
  return '<div class="legend">' + ASPECTS.map(a => `<span><i style="background:${a.c}"></i>${a.n} ${a.a}°</span>`).join("") + "</div>";
}

const CITIES = [
  { name: "Paris", country: "France", lat: 48.8566, lon: 2.3522, off: 1 },
  { name: "Lyon", country: "France", lat: 45.764, lon: 4.8357, off: 1 },
  { name: "Marseille", country: "France", lat: 43.2965, lon: 5.3698, off: 1 },
  { name: "Toulouse", country: "France", lat: 43.6047, lon: 1.4442, off: 1 },
  { name: "Nice", country: "France", lat: 43.7102, lon: 7.2620, off: 1 },
  { name: "Nantes", country: "France", lat: 47.2184, lon: -1.5536, off: 1 },
  { name: "Strasbourg", country: "France", lat: 48.5734, lon: 7.7521, off: 1 },
  { name: "Bordeaux", country: "France", lat: 44.8378, lon: -0.5792, off: 1 },
  { name: "Lille", country: "France", lat: 50.6292, lon: 3.0573, off: 1 },
  { name: "Bruxelles", country: "Belgique", lat: 50.8503, lon: 4.3517, off: 1 },
  { name: "Genève", country: "Suisse", lat: 46.2044, lon: 6.1432, off: 1 },
  { name: "Zurich", country: "Suisse", lat: 47.3769, lon: 8.5417, off: 1 },
  { name: "Luxembourg", country: "Luxembourg", lat: 49.6117, lon: 6.1319, off: 1 },
  { name: "Londres", country: "Royaume-Uni", lat: 51.5074, lon: -0.1278, off: 0 },
  { name: "Dublin", country: "Irlande", lat: 53.3498, lon: -6.2603, off: 0 },
  { name: "Madrid", country: "Espagne", lat: 40.4168, lon: -3.7038, off: 1 },
  { name: "Barcelone", country: "Espagne", lat: 41.3874, lon: 2.1686, off: 1 },
  { name: "Lisbonne", country: "Portugal", lat: 38.7223, lon: -9.1393, off: 0 },
  { name: "Rome", country: "Italie", lat: 41.9028, lon: 12.4964, off: 1 },
  { name: "Milan", country: "Italie", lat: 45.4642, lon: 9.1900, off: 1 },
  { name: "Berlin", country: "Allemagne", lat: 52.5200, lon: 13.4050, off: 1 },
  { name: "Munich", country: "Allemagne", lat: 48.1351, lon: 11.5820, off: 1 },
  { name: "Amsterdam", country: "Pays-Bas", lat: 52.3676, lon: 4.9041, off: 1 },
  { name: "Vienne", country: "Autriche", lat: 48.2082, lon: 16.3738, off: 1 },
  { name: "Prague", country: "Tchéquie", lat: 50.0755, lon: 14.4378, off: 1 },
  { name: "Varsovie", country: "Pologne", lat: 52.2297, lon: 21.0122, off: 1 },
  { name: "Stockholm", country: "Suède", lat: 59.3293, lon: 18.0686, off: 1 },
  { name: "Oslo", country: "Norvège", lat: 59.9139, lon: 10.7522, off: 1 },
  { name: "Copenhague", country: "Danemark", lat: 55.6761, lon: 12.5683, off: 1 },
  { name: "Athènes", country: "Grèce", lat: 37.9838, lon: 23.7275, off: 2 },
  { name: "Istanbul", country: "Turquie", lat: 41.0082, lon: 28.9784, off: 3 },
  { name: "Moscou", country: "Russie", lat: 55.7558, lon: 37.6173, off: 3 },
  { name: "Le Caire", country: "Égypte", lat: 30.0444, lon: 31.2357, off: 2 },
  { name: "Alger", country: "Algérie", lat: 36.7538, lon: 3.0588, off: 1 },
  { name: "Oran", country: "Algérie", lat: 35.6971, lon: -0.6308, off: 1 },
  { name: "Tunis", country: "Tunisie", lat: 36.8065, lon: 10.1815, off: 1 },
  { name: "Rabat", country: "Maroc", lat: 34.0209, lon: -6.8416, off: 1 },
  { name: "Casablanca", country: "Maroc", lat: 33.5731, lon: -7.5898, off: 1 },
  { name: "Dakar", country: "Sénégal", lat: 14.6928, lon: -17.4467, off: 0 },
  { name: "Abidjan", country: "Côte d'Ivoire", lat: 5.3600, lon: -4.0083, off: 0 },
  { name: "Lagos", country: "Nigéria", lat: 6.5244, lon: 3.3792, off: 1 },
  { name: "Nairobi", country: "Kenya", lat: -1.2921, lon: 36.8219, off: 3 },
  { name: "Johannesburg", country: "Afrique du Sud", lat: -26.2041, lon: 28.0473, off: 2 },
  { name: "Beyrouth", country: "Liban", lat: 33.8938, lon: 35.5018, off: 2 },
  { name: "Dubaï", country: "Émirats arabes unis", lat: 25.2048, lon: 55.2708, off: 4 },
  { name: "New Delhi", country: "Inde", lat: 28.6139, lon: 77.2090, off: 5.5 },
  { name: "Bangkok", country: "Thaïlande", lat: 13.7563, lon: 100.5018, off: 7 },
  { name: "Singapour", country: "Singapour", lat: 1.3521, lon: 103.8198, off: 8 },
  { name: "Hong Kong", country: "Chine", lat: 22.3193, lon: 114.1694, off: 8 },
  { name: "Pékin", country: "Chine", lat: 39.9042, lon: 116.4074, off: 8 },
  { name: "Shanghai", country: "Chine", lat: 31.2304, lon: 121.4737, off: 8 },
  { name: "Tokyo", country: "Japon", lat: 35.6762, lon: 139.6503, off: 9 },
  { name: "Séoul", country: "Corée du Sud", lat: 37.5665, lon: 126.9780, off: 9 },
  { name: "Sydney", country: "Australie", lat: -33.8688, lon: 151.2093, off: 10 },
  { name: "Melbourne", country: "Australie", lat: -37.8136, lon: 144.9631, off: 10 },
  { name: "Auckland", country: "Nouvelle-Zélande", lat: -36.8485, lon: 174.7633, off: 12 },
  { name: "New York", country: "États-Unis", lat: 40.7128, lon: -74.0060, off: -5 },
  { name: "Los Angeles", country: "États-Unis", lat: 34.0522, lon: -118.2437, off: -8 },
  { name: "Chicago", country: "États-Unis", lat: 41.8781, lon: -87.6298, off: -6 },
  { name: "Miami", country: "États-Unis", lat: 25.7617, lon: -80.1918, off: -5 },
  { name: "Montréal", country: "Canada", lat: 45.5017, lon: -73.5673, off: -5 },
  { name: "Québec", country: "Canada", lat: 46.8139, lon: -71.2080, off: -5 },
  { name: "Toronto", country: "Canada", lat: 43.6532, lon: -79.3832, off: -5 },
  { name: "Mexico", country: "Mexique", lat: 19.4326, lon: -99.1332, off: -6 },
  { name: "São Paulo", country: "Brésil", lat: -23.5505, lon: -46.6333, off: -3 },
  { name: "Rio de Janeiro", country: "Brésil", lat: -22.9068, lon: -43.1729, off: -3 },
  { name: "Buenos Aires", country: "Argentine", lat: -34.6037, lon: -58.3816, off: -3 }
];

function normalizeCity(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function setupCityAutocomplete(prefix) {
  const input = document.getElementById(prefix + "-city");
  const list = document.getElementById(prefix + "-city-list");
  if (!input || !list) return;
  let filtered = [];
  let activeIndex = -1;

  function close() {
    list.classList.remove("open");
    list.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    activeIndex = -1;
  }

  function open(items) {
    filtered = items;
    activeIndex = -1;
    if (!items.length) {
      list.innerHTML = '<li class="empty">Aucune ville trouvée</li>';
    } else {
      list.innerHTML = items.map((c, i) =>
        `<li role="option" data-i="${i}">${c.name}<span class="city-country">${c.country}</span></li>`
      ).join("");
    }
    list.classList.add("open");
    input.setAttribute("aria-expanded", "true");
  }

  function search() {
    const q = normalizeCity(input.value);
    if (!q) { close(); return; }
    const found = CITIES.filter(c => normalizeCity(c.name).includes(q) || normalizeCity(c.country).includes(q)).slice(0, 8);
    open(found);
  }

  function choose(c) {
    input.value = `${c.name}, ${c.country}`;
    document.getElementById(prefix + "-lat").value = c.lat;
    document.getElementById(prefix + "-lon").value = c.lon;
    document.getElementById(prefix + "-off").value = c.off;
    close();
  }

  function highlight() {
    [...list.children].forEach((li, i) => li.classList.toggle("active", i === activeIndex));
    const el = list.children[activeIndex];
    if (el) el.scrollIntoView({ block: "nearest" });
  }

  input.addEventListener("input", search);
  input.addEventListener("focus", search);
  input.addEventListener("blur", () => setTimeout(close, 150));
  input.addEventListener("keydown", e => {
    if (!list.classList.contains("open")) return;
    if (e.key === "ArrowDown") { e.preventDefault(); activeIndex = Math.min(activeIndex + 1, filtered.length - 1); highlight(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); activeIndex = Math.max(activeIndex - 1, 0); highlight(); }
    else if (e.key === "Enter") { if (activeIndex >= 0 && filtered[activeIndex]) { e.preventDefault(); choose(filtered[activeIndex]); } }
    else if (e.key === "Escape") { close(); }
  });
  list.addEventListener("mousedown", e => {
    const li = e.target.closest("li[data-i]");
    if (li) choose(filtered[Number(li.dataset.i)]);
  });
}

function readPerson(prefix) {
  const [y, mo, d] = document.getElementById(prefix + "-date").value.split("-").map(Number);
  const [h, mi] = document.getElementById(prefix + "-time").value.split(":").map(Number);
  const off = parseFloat(document.getElementById(prefix + "-off").value) || 0;
  const lat = parseFloat(document.getElementById(prefix + "-lat").value);
  const lon = parseFloat(document.getElementById(prefix + "-lon").value);
  if (!y || isNaN(lat) || isNaN(lon)) return null;
  const JD = julianFromLocal(y, mo, d, h, mi, off);
  return makeChart(JD, lat, lon);
}

function renderNatal() {
  const ch = readPerson("f");
  if (!ch) return;
  const asps = aspectsOf(ch.pos);
  currentNatal = ch;

  document.getElementById("wheel-natal").innerHTML = wheel(ch, true, asps) + legendAspects();

  let rows = PLANET_KEYS.concat(["Noeud"]).map(k => {
    const p = planetOf(k);
    const lo = norm(ch.pos[k]);
    const sg = signOf(lo);
    return `<tr><td><span class="glyph">${p.g}</span> ${p.name}</td><td><span class="glyph">${sg.g}</span> ${sg.n}</td><td class="num">${degOf(lo)}</td><td class="num">${houseOf(lo, ch.houses)}</td></tr>`;
  }).join("");
  const ascS = signOf(ch.asc), mcS = signOf(ch.mc);
  rows += `<tr><td>Ascendant</td><td><span class="glyph">${ascS.g}</span> ${ascS.n}</td><td class="num">${degOf(ch.asc)}</td><td class="num">1</td></tr>`;
  rows += `<tr><td>Milieu du ciel</td><td><span class="glyph">${mcS.g}</span> ${mcS.n}</td><td class="num">${degOf(ch.mc)}</td><td class="num">10</td></tr>`;
  document.getElementById("natal-table").innerHTML =
    `<table><thead><tr><th>Corps</th><th>Signe</th><th class="num">Degré</th><th class="num">Maison</th></tr></thead><tbody>${rows}</tbody></table>`;

  const arows = asps.map(x => {
    const pa = planetOf(x.a), pb = planetOf(x.b);
    return `<tr><td>${pa.g} ${pa.name}</td><td style="color:${x.asp.c}">${x.asp.n}</td><td>${pb.g} ${pb.name}</td><td class="num">${x.orb.toFixed(1)}°</td></tr>`;
  }).join("");
  document.getElementById("natal-aspects").innerHTML = asps.length
    ? `<table><thead><tr><th>Planète</th><th>Aspect</th><th>Planète</th><th class="num">Écart</th></tr></thead><tbody>${arows}</tbody></table>`
    : "<p>Aucun aspect majeur dans les orbes retenus.</p>";

  const reads = PLANET_KEYS.map(k => {
    const p = planetOf(k);
    const lo = norm(ch.pos[k]);
    const sg = signOf(lo);
    const hn = houseOf(lo, ch.houses);
    return `<article class="card">
      <div class="big"><span class="glyph">${p.g}</span></div>
      <h3>${p.name} en ${sg.n}</h3>
      <div class="chips"><span class="chip ${elClass(sg.el)}">${sg.el}</span><span class="chip">${sg.mod}</span><span class="chip">maison ${hn}</span></div>
      <p class="fact-insight">${p.kw[0].toUpperCase() + p.kw.slice(1)}, teinté de ${sg.kw.split(",")[0]}. Cette énergie se déploie dans le domaine de la maison ${hn} : ${HOUSES[hn - 1]}.</p>
    </article>`;
  }).join("");
  document.getElementById("readings").innerHTML = reads;
}

/* ============ RENDU : CIEL DU MOMENT ============ */
function renderSky() {
  const JD = Date.now() / 86400000 + 2440587.5;
  const ch = makeChart(JD, 0, 0);
  document.getElementById("sky-stamp").textContent = "Positions calculées à l'instant : " + new Date().toLocaleString("fr-FR");
  document.getElementById("wheel-now").innerHTML = wheel({ pos: ch.pos, asc: 0, houses: ch.houses }, false, []) + legendAspects().replace(/<div class="legend">/, '<div class="legend" aria-label="Aspects">');
  const rows = BODY_KEYS.map(k => {
    const p = planetOf(k);
    const lo = norm(ch.pos[k]);
    const sg = signOf(lo);
    return `<tr><td><span class="glyph">${p.g}</span> ${p.name}</td><td><span class="glyph">${sg.g}</span> ${sg.n}</td><td class="num">${degOf(lo)}</td></tr>`;
  }).join("");
  document.getElementById("sky-table").innerHTML =
    `<table><thead><tr><th>Corps</th><th>Signe</th><th class="num">Degré</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/* ============ TRANSITS ============ */
function transitAspects(transPos, natalPos) {
  return aspectsBetween(transPos, natalPos, TRANSIT_ORBS);
}

function doubleWheel(natalCh, outerPos, asps, label) {
  const c = 300;
  const base = natalCh.asc;
  const P = (lon, r) => {
    const th = (180 - (lon - base)) * D;
    return [(c + r * Math.cos(th)).toFixed(1), (c - r * Math.sin(th)).toFixed(1)];
  };
  let s = `<svg viewBox="0 0 600 600" role="img" aria-label="${label || 'Roue des transits sur le thème natal'}">`;
  s += `<circle cx="${c}" cy="${c}" r="292" class="w-ring"/>`;
  s += `<circle cx="${c}" cy="${c}" r="256" class="w-ring"/>`;
  s += `<circle cx="${c}" cy="${c}" r="170" class="w-ring faint"/>`;
  s += `<circle cx="${c}" cy="${c}" r="120" class="w-ring faint"/>`;

  for (let k = 0; k < 12; k++) {
    const [x1, y1] = P(30 * k, 292), [x2, y2] = P(30 * k, 256);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-line"/>`;
    const [gx, gy] = P(30 * k + 15, 274);
    s += `<text x="${gx}" y="${gy}" class="w-sign" text-anchor="middle" dominant-baseline="central">${SIGNS[k].g}</text>`;
  }

  const axes = [natalCh.asc, norm(natalCh.asc + 180), natalCh.mc, norm(natalCh.mc + 180)];
  for (const lon of axes) {
    const [x2, y2] = P(lon, 292);
    s += `<line x1="${c}" y1="${c}" x2="${x2}" y2="${y2}" class="w-angle"/>`;
  }
  for (let i = 0; i < 12; i++) {
    const lon = natalCh.houses[i];
    const [x1, y1] = P(lon, 170), [x2, y2] = P(lon, 120);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-line"/>`;
  }

  for (const x of asps) {
    const [x1, y1] = P(outerPos[x.t], 230);
    const [x2, y2] = P(natalCh.pos[x.n], 140);
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-asp" stroke="${x.asp.c}"/>`;
  }

  const natOrdered = PLANET_KEYS.map(k => ({ k, lon: norm(natalCh.pos[k]) })).sort((a, b) => a.lon - b.lon);
  let lvl = 0, prev = -99;
  for (const o of natOrdered) { lvl = (o.lon - prev < 8) ? lvl + 1 : 0; prev = o.lon; o.r = 150 - (lvl % 2) * 20; }
  for (const o of natOrdered) {
    const [x, y] = P(o.lon, o.r);
    const p = planetOf(o.k);
    s += `<text x="${x}" y="${y}" class="w-planet" text-anchor="middle" dominant-baseline="central" style="fill:var(--muted)"><title>${p.name}</title>${p.g}</text>`;
  }

  const outOrdered = PLANET_KEYS.map(k => ({ k, lon: norm(outerPos[k]) })).sort((a, b) => a.lon - b.lon);
  lvl = 0; prev = -99;
  for (const o of outOrdered) { lvl = (o.lon - prev < 8) ? lvl + 1 : 0; prev = o.lon; o.r = 240 - (lvl % 2) * 20; }
  for (const o of outOrdered) {
    const [x, y] = P(o.lon, o.r);
    const p = planetOf(o.k);
    s += `<text x="${x}" y="${y}" class="w-planet" text-anchor="middle" dominant-baseline="central"><title>${p.name}</title>${p.g}</text>`;
  }
  s += "</svg>";
  return s;
}

function renderTransits() {
  const wheelBox = document.getElementById("wheel-transits");
  const tableBox = document.getElementById("transits-table");
  const readBox = document.getElementById("transits-readings");
  if (!currentNatal) {
    wheelBox.innerHTML = "";
    tableBox.innerHTML = '<p class="note" style="border:0;padding:0">Calculez d\'abord un thème dans l\'onglet « Thème natal ».</p>';
    readBox.innerHTML = "";
    document.getElementById("transits-stamp").textContent = "";
    return;
  }
  const JD = Date.now() / 86400000 + 2440587.5;
  const transPos = positions(JD);
  const asps = transitAspects(transPos, currentNatal.pos);
  document.getElementById("transits-stamp").textContent = "Transits calculés à l'instant : " + new Date().toLocaleString("fr-FR") + " — anneau extérieur : planètes du jour ; anneau intérieur : thème natal.";
  wheelBox.innerHTML = doubleWheel(currentNatal, transPos, asps);

  const rows = asps.map(x => {
    const pt = planetOf(x.t), pn = planetOf(x.n);
    return `<tr><td>${pt.g} ${pt.name}</td><td style="color:${x.asp.c}">${x.asp.n}</td><td>${pn.g} ${pn.name} natal</td><td class="num">${x.orb.toFixed(1)}°</td></tr>`;
  }).join("");
  tableBox.innerHTML = asps.length
    ? `<table><thead><tr><th>Transit</th><th>Aspect</th><th>Natal</th><th class="num">Écart</th></tr></thead><tbody>${rows}</tbody></table>`
    : "<p>Aucun transit majeur en ce moment, selon les orbes retenues.</p>";

  readBox.innerHTML = asps.slice(0, 9).map(x => {
    const pt = planetOf(x.t), pn = planetOf(x.n);
    return `<article class="card">
      <div class="big" style="color:${x.asp.c}">${pt.g} → ${pn.g}</div>
      <h3>${pt.name} en ${x.asp.n.toLowerCase()} au ${pn.name} natal</h3>
      <p class="fact-insight">${x.asp.kw.charAt(0).toUpperCase() + x.asp.kw.slice(1)}, entre l'énergie du ciel actuel et le ${pn.name} de votre thème.</p>
    </article>`;
  }).join("");
}

/* ============ SYNASTRIE ============ */
function renderSynastry() {
  const nameA = document.getElementById("sa-name").value.trim() || "Personne A";
  const nameB = document.getElementById("sb-name").value.trim() || "Personne B";
  const chA = readPerson("sa");
  const chB = readPerson("sb");
  const wheelBox = document.getElementById("wheel-synastry");
  const tableBox = document.getElementById("syn-table");
  const readBox = document.getElementById("syn-readings");
  const summary = document.getElementById("syn-summary");
  if (!chA || !chB) {
    summary.textContent = "Complétez les deux dates de naissance pour lancer la comparaison.";
    return;
  }
  const asps = aspectsBetween(chB.pos, chA.pos, SYNASTRY_ORBS);
  const sunA = signOf(chA.pos.Soleil), moonA = signOf(chA.pos.Lune), ascA = signOf(chA.asc);
  const sunB = signOf(chB.pos.Soleil), moonB = signOf(chB.pos.Lune), ascB = signOf(chB.asc);
  summary.textContent = `${nameA} — Soleil ${sunA.n}, Lune ${moonA.n}, Ascendant ${ascA.n}   ·   ${nameB} — Soleil ${sunB.n}, Lune ${moonB.n}, Ascendant ${ascB.n}`;

  wheelBox.innerHTML = doubleWheel(chA, chB.pos, asps, `Comparaison des thèmes de ${nameA} et ${nameB}`) + legendAspects();

  const rows = asps.map(x => {
    const pb = planetOf(x.t), pa = planetOf(x.n);
    return `<tr><td>${pb.g} ${pb.name} (${nameB})</td><td style="color:${x.asp.c}">${x.asp.n}</td><td>${pa.g} ${pa.name} (${nameA})</td><td class="num">${x.orb.toFixed(1)}°</td></tr>`;
  }).join("");
  tableBox.innerHTML = asps.length
    ? `<table><thead><tr><th>${nameB}</th><th>Aspect</th><th>${nameA}</th><th class="num">Écart</th></tr></thead><tbody>${rows}</tbody></table>`
    : "<p>Aucun aspect majeur entre ces deux thèmes dans les orbes retenues.</p>";

  readBox.innerHTML = asps.slice(0, 9).map(x => {
    const pb = planetOf(x.t), pa = planetOf(x.n);
    return `<article class="card">
      <div class="big" style="color:${x.asp.c}">${pb.g} → ${pa.g}</div>
      <h3>${pb.name} (${nameB}) en ${x.asp.n.toLowerCase()} avec ${pa.name} (${nameA})</h3>
      <p class="fact-insight">${x.asp.kw.charAt(0).toUpperCase() + x.asp.kw.slice(1)}, entre ${pb.kw.split(",")[0]} de ${nameB} et ${pa.kw.split(",")[0]} de ${nameA}.</p>
    </article>`;
  }).join("");
}

/* ============ RENDU : ATLAS ============ */
function renderAtlas() {
  document.getElementById("atlas-signs").innerHTML = SIGNS.map((s, i) => `
    <article class="card">
      <div class="big"><span class="glyph">${s.g}</span> ${s.n}</div>
      <div class="chips"><span class="chip ${elClass(s.el)}">${s.el}</span><span class="chip">${s.mod}</span><span class="chip">maître : ${s.ruler}</span></div>
      <div class="fact-stats"><div class="fact-stat"><span>Étendue écliptique</span><strong>${i * 30}° à ${i * 30 + 30}°</strong></div></div>
      <p class="fact-insight">${s.kw.charAt(0).toUpperCase() + s.kw.slice(1)}.</p>
    </article>`).join("");

  document.getElementById("atlas-planets").innerHTML = PLANETS.map(p => `
    <article class="card">
      <div class="big"><span class="glyph">${p.g}</span> ${p.name}</div>
      <p class="fact-insight">${p.kw.charAt(0).toUpperCase() + p.kw.slice(1)}.</p>
    </article>`).join("");

  document.getElementById("atlas-houses").innerHTML = HOUSES.map((h, i) => `
    <article class="card">
      <div class="big">Maison ${i + 1}</div>
      <p class="fact-insight">${h.charAt(0).toUpperCase() + h.slice(1)}.</p>
    </article>`).join("");

  document.getElementById("atlas-aspects").innerHTML = ASPECTS.map(a => `
    <article class="card">
      <div class="big" style="color:${a.c}">${a.n}</div>
      <div class="fact-stats"><div class="fact-stat"><span>Angle</span><strong>${a.a}°</strong></div><div class="fact-stat"><span>Orbe retenu</span><strong>${a.orb}°</strong></div></div>
      <p class="fact-insight">${a.kw.charAt(0).toUpperCase() + a.kw.slice(1)}.</p>
    </article>`).join("");
}

/* ============ RENDU : ASTRONOMIE ============ */
function renderAstronomie() {
  document.getElementById("astro-cards").innerHTML = ASTRO.map(a => {
    const p = planetOf(a.k);
    return `<article class="card">
      <div class="big"><span class="glyph">${p ? p.g : "✶"}</span> ${p ? p.name : a.k}</div>
      <div class="meta">${a.type}</div>
      <div class="fact-stats">
        <div class="fact-stat"><span>Distance</span><strong>${a.distance}</strong></div>
        <div class="fact-stat"><span>Diamètre</span><strong>${a.diameter}</strong></div>
        <div class="fact-stat"><span>Période</span><strong>${a.period}</strong></div>
        <div class="fact-stat"><span>Lunes</span><strong>${a.moons}</strong></div>
      </div>
      <p class="fact-insight">${a.fact}</p>
    </article>`;
  }).join("");
}

const STARS = [
  { k: "Proxima du Centaure", type: "Naine rouge (M5.5Ve)", distanceLy: 4.25, radiusSolar: 0.154, tempK: 3042, fact: "L'étoile la plus proche du Soleil ; trop faible pour être vue à l'œil nu malgré sa proximité." },
  { k: "Alpha du Centaure A", type: "Naine jaune (G2V)", distanceLy: 4.37, radiusSolar: 1.22, tempK: 5790, fact: "Quasi-jumelle du Soleil par la taille et la température, dans le système stellaire le plus proche du nôtre." },
  { k: "Soleil", type: "Naine jaune (G2V)", distanceLy: 0.0000158, radiusSolar: 1, tempK: 5778, fact: "Sert de référence (1 rayon solaire) à toutes les autres étoiles de ce comparateur." },
  { k: "Sirius A", type: "Naine blanche-bleue (A1V)", distanceLy: 8.6, radiusSolar: 1.71, tempK: 9940, fact: "L'étoile la plus brillante du ciel nocturne, accompagnée d'une naine blanche compagnon, Sirius B." },
  { k: "Pollux", type: "Géante orange (K0III)", distanceLy: 34, radiusSolar: 9.06, tempK: 4666, fact: "La plus proche géante connue à héberger une planète confirmée, Pollux b." },
  { k: "Arcturus", type: "Géante rouge (K1.5III)", distanceLy: 37, radiusSolar: 25.4, tempK: 4286, fact: "L'étoile la plus brillante de l'hémisphère céleste nord après le Soleil." },
  { k: "Aldebaran", type: "Géante rouge (K5III)", distanceLy: 65, radiusSolar: 44.2, tempK: 3900, fact: "Semble être l'œil du Taureau, mais se trouve en réalité bien plus proche de nous que l'amas des Hyades qu'elle semble marquer." },
  { k: "Rigel", type: "Supergéante bleue (B8Ia)", distanceLy: 860, radiusSolar: 78.9, tempK: 12100, fact: "Environ 120 000 fois plus lumineuse que le Soleil, malgré un rayon bien plus modeste que les supergéantes rouges." },
  { k: "Antares", type: "Supergéante rouge (M1.5Iab)", distanceLy: 550, radiusSolar: 680, tempK: 3660, fact: "Son nom signifie « rivale de Mars », en référence à sa couleur rouge-orangé proche de celle de la planète." },
  { k: "Bételgeuse", type: "Supergéante rouge (M1-M2Ia-ab)", distanceLy: 548, radiusSolar: 764, tempK: 3600, fact: "Si elle remplaçait le Soleil, sa surface engloutirait Mercure, Vénus, la Terre, Mars et irait presque jusqu'à Jupiter ; son rayon varie, l'étoile pulsant de manière irrégulière." },
  { k: "VY Canis Majoris", type: "Hypergéante rouge (M3-M4.5Ia)", distanceLy: 3900, radiusSolar: 1420, tempK: 3490, fact: "Longtemps considérée comme l'une des plus grandes étoiles connues ; sa taille exacte reste incertaine et révisée à la baisse par des mesures récentes." },
  { k: "UY Scuti", type: "Hypergéante rouge (M4Ia)", distanceLy: 9500, radiusSolar: 1708, tempK: 3365, fact: "L'une des plus grandes étoiles connues par le rayon ; sa distance et sa taille exactes restent debattues, les mesures variant selon les études." }
];

const GALAXIES = [
  { k: "Voie lactée", type: "Spirale barrée", diameterLy: 105700, distanceLy: 0, fact: "Notre propre galaxie, vue de l'intérieur ; le Système solaire met environ 230 millions d'années à en faire le tour." },
  { k: "Grand Nuage de Magellan", type: "Naine irrégulière", diameterLy: 14000, distanceLy: 163000, fact: "La plus grande galaxie satellite de la Voie lactée, visible à l'œil nu depuis l'hémisphère sud." },
  { k: "Petit Nuage de Magellan", type: "Naine irrégulière", diameterLy: 7000, distanceLy: 200000, fact: "Compagne du Grand Nuage de Magellan, les deux étant liées par un pont de gaz, le Flux Magellanique." },
  { k: "Galaxie d'Andromède", type: "Spirale", diameterLy: 220000, distanceLy: 2537000, fact: "La plus grande galaxie du Groupe local ; elle entrera en collision avec la Voie lactée dans environ 4,5 milliards d'années." },
  { k: "Galaxie du Triangle", type: "Spirale", diameterLy: 60000, distanceLy: 2730000, fact: "Troisième plus grande galaxie du Groupe local, parfois visible à l'œil nu sous un ciel très sombre." },
  { k: "Galaxie du Tourbillon", type: "Spirale", diameterLy: 60000, distanceLy: 23000000, fact: "Ses bras spiraux spectaculaires sont déformés par l'interaction gravitationnelle avec une petite galaxie compagne." },
  { k: "Galaxie du Cigare", type: "Irrégulière à flambée d'étoiles", diameterLy: 37000, distanceLy: 12000000, fact: "Connaît un sursaut de formation d'étoiles déclenché par sa proximité avec M81, avec des vents galactiques visibles sur des milliers d'années-lumière." },
  { k: "Galaxie du Sombrero", type: "Lenticulaire", diameterLy: 50000, distanceLy: 31000000, fact: "Son bulbe central lumineux et son fin disque de poussière lui donnent la silhouette d'un chapeau mexicain." },
  { k: "NGC 1300", type: "Spirale barrée", diameterLy: 110000, distanceLy: 61000000, fact: "Considérée comme l'un des exemples les plus nets de spirale barrée, avec une barre centrale très prononcée." },
  { k: "IC 1101", type: "Elliptique supergéante", diameterLy: 4000000, distanceLy: 1045000000, fact: "Longtemps citée comme l'une des plus grandes galaxies connues ; sa taille exacte reste débattue, des réanalyses récentes suggérant une extension bien plus modeste que les premières estimations." }
];

const BLACKHOLES = [
  { k: "Gaia BH1", type: "Trou noir stellaire", massSolar: 9.8, radiusKm: 28.9, distanceLy: 1560, fact: "Le trou noir connu le plus proche de nous, découvert en 2022 grâce aux légères oscillations qu'il impose à l'étoile qui l'orbite." },
  { k: "V616 Monocerotis", type: "Trou noir stellaire", massSolar: 6.6, radiusKm: 19.5, distanceLy: 3000, fact: "Longtemps considéré comme le trou noir le plus proche connu, avant la découverte de candidats plus proches comme Gaia BH1." },
  { k: "Cygnus X-1", type: "Trou noir stellaire", massSolar: 21, radiusKm: 62, distanceLy: 7200, fact: "L'un des tout premiers candidats sérieux à trou noir, identifié dès les années 1960-1970 par son rayonnement X intense." },
  { k: "GRO J1655-40", type: "Trou noir stellaire", massSolar: 5.4, radiusKm: 15.9, distanceLy: 11000, fact: "Un microquasar qui éjecte de la matière à des vitesses proches de celle de la lumière, sous forme de jets relativistes." },
  { k: "Sagittaire A*", type: "Trou noir supermassif", massSolar: 4300000, radiusKm: 12685000, distanceLy: 26000, fact: "Le trou noir au centre de notre propre galaxie, dont l'ombre a été photographiée en 2022 par le réseau de radiotélescopes Event Horizon Telescope." },
  { k: "M87*", type: "Trou noir supermassif", massSolar: 6500000000, radiusKm: 19175000000, distanceLy: 53000000, fact: "Le tout premier trou noir jamais photographié directement, en 2019, au centre de la galaxie elliptique M87." },
  { k: "Trou noir de NGC 1277", type: "Trou noir supermassif", massSolar: 17000000000, radiusKm: 50150000000, distanceLy: 220000000, fact: "D'une masse démesurée pour la taille relativement modeste de sa galaxie hôte, un déséquilibre encore mal expliqué." },
  { k: "OJ 287 (primaire)", type: "Trou noir ultramassif", massSolar: 18000000000, radiusKm: 53100000000, distanceLy: 5000000000, fact: "Au cœur d'un système binaire de trous noirs supermassifs, dont les collisions périodiques produisent des éruptions de lumière observées depuis plus d'un siècle sur des plaques photographiques." },
  { k: "TON 618", type: "Trou noir ultramassif", massSolar: 66000000000, radiusKm: 194700000000, distanceLy: 10400000000, fact: "L'un des trous noirs les plus massifs jamais estimés ; son horizon des événements dépasserait la taille de notre Système solaire tout entier." },
  { k: "Phoenix A*", type: "Trou noir ultramassif (candidat)", massSolar: 100000000000, radiusKm: 295000000000, distanceLy: 5800000000, fact: "Candidat parmi les plus massifs jamais proposés, au cœur de l'amas de galaxies Phoenix ; cette estimation reste très incertaine et débattue." }
];

/* ============ COMPARATEUR DE CORPS ============ */
function fmtNum(n, digits) {
  if (n == null || isNaN(n)) return "—";
  return n.toLocaleString("fr-FR", { maximumFractionDigits: digits || 0 });
}
function fmtPeriod(days) {
  if (days == null) return "—";
  if (days < 1) return fmtNum(days * 24, 1) + " h";
  if (days < 400) return fmtNum(days, 1) + " jours";
  return fmtNum(days / 365.25, 2) + " ans";
}
function statBarRow(item, cls, fmt) {
  if (item.value == null) {
    return `<div class="stat-bar-row">
      <span class="stat-bar-name"><i class="dot ${cls}"></i>${item.name}</span>
      <span class="stat-bar-track"></span>
      <span class="stat-bar-value">${item.valueLabel || "non disponible"}</span>
    </div>`;
  }
  return `<div class="stat-bar-row">
    <span class="stat-bar-name"><i class="dot ${cls}"></i>${item.name}</span>
    <span class="stat-bar-track"><span class="stat-bar-fill ${cls}" style="width:${item.pct}%"></span></span>
    <span class="stat-bar-value">${item.valueLabel || fmt(item.value)}</span>
  </div>`;
}
function statBar(label, a, b, fmt) {
  const vals = [a.value, b.value].filter(v => v != null && isFinite(v) && v >= 0);
  const max = vals.length ? Math.max(...vals) : 0;
  const withPct = (item) => Object.assign({}, item, { pct: (item.value != null && max > 0) ? Math.max((item.value / max) * 100, 3) : 0 });
  return `<div class="stat-block">
    <div class="stat-block-label">${label}</div>
    ${statBarRow(withPct(a), "a", fmt)}
    ${statBarRow(withPct(b), "b", fmt)}
  </div>`;
}
function ratioHeadline(ratio, nameIfA, nameIfB, suffix) {
  const big = ratio >= 1 ? ratio : 1 / ratio;
  const winner = ratio >= 1 ? nameIfA : nameIfB;
  return `<div class="compare-headline">${fmtNum(big, big >= 10 ? 0 : 1)}×<span class="sub">${winner} est plus ${suffix}</span></div>`;
}
function populateComparator() {
  const opts = ASTRO.map((a, i) => `<option value="${i}">${a.k}</option>`).join("");
  const selA = document.getElementById("cmp-a"), selB = document.getElementById("cmp-b");
  if (!selA || !selB) return;
  selA.innerHTML = opts;
  selB.innerHTML = opts;
  selA.value = ASTRO.findIndex(a => a.k === "Terre");
  selB.value = ASTRO.findIndex(a => a.k === "Jupiter");
}
function renderComparator() {
  const out = document.getElementById("cmp-result");
  const selA = document.getElementById("cmp-a"), selB = document.getElementById("cmp-b");
  if (!out || !selA || !selB || !selA.value || !selB.value) return;
  const a = ASTRO[Number(selA.value)], b = ASTRO[Number(selB.value)];

  const maxD = Math.max(a.diameterKm, b.diameterKm);
  const da = Math.max((a.diameterKm / maxD) * 130, 6);
  const db = Math.max((b.diameterKm / maxD) * 130, 6);
  const body = (x, size) => `<div class="compare-body">
      <div class="compare-circle" style="width:${size}px;height:${size}px"></div>
      <div class="compare-name">${x.k}</div>
      <div class="meta">${x.type}</div>
    </div>`;

  const distItem = (x) => {
    if (x.distanceMkm != null) return { name: x.k, value: x.distanceMkm };
    if (x.k === "Soleil") return { name: x.k, value: null, valueLabel: "centre du système" };
    if (x.k === "Lune") return { name: x.k, value: null, valueLabel: "en orbite terrestre" };
    return { name: x.k, value: null, valueLabel: "non établie" };
  };
  const periodItem = (x) => x.periodDays != null ? { name: x.k, value: x.periodDays } : { name: x.k, value: null, valueLabel: "à affiner" };
  const moonItem = (x) => x.moonCount != null ? { name: x.k, value: x.moonCount } : { name: x.k, value: null, valueLabel: "inconnu" };

  out.innerHTML = `<div class="panel">
    <div class="compare-visual">${body(a, da)}${body(b, db)}</div>
    ${ratioHeadline(a.diameterKm / b.diameterKm, a.k, b.k, "grand en diamètre")}
    ${statBar("Diamètre", { name: a.k, value: a.diameterKm }, { name: b.k, value: b.diameterKm }, v => fmtNum(v) + " km")}
    ${statBar("Distance au Soleil", distItem(a), distItem(b), v => fmtNum(v, 1) + " millions de km")}
    ${statBar("Période orbitale", periodItem(a), periodItem(b), v => fmtPeriod(v))}
    ${statBar("Lunes", moonItem(a), moonItem(b), v => fmtNum(v))}
  </div>`;
}

/* ============ COMPARATEUR D'ÉTOILES ============ */
function populateStarComparator() {
  const opts = STARS.map((s, i) => `<option value="${i}">${s.k}</option>`).join("");
  const selA = document.getElementById("cmp-star-a"), selB = document.getElementById("cmp-star-b");
  if (!selA || !selB) return;
  selA.innerHTML = opts;
  selB.innerHTML = opts;
  selA.value = STARS.findIndex(s => s.k === "Soleil");
  selB.value = STARS.findIndex(s => s.k === "Bételgeuse");
}
function renderStarComparator() {
  const out = document.getElementById("cmp-star-result");
  const selA = document.getElementById("cmp-star-a"), selB = document.getElementById("cmp-star-b");
  if (!out || !selA || !selB || !selA.value || !selB.value) return;
  const a = STARS[Number(selA.value)], b = STARS[Number(selB.value)];

  const maxR = Math.max(a.radiusSolar, b.radiusSolar);
  const da = Math.max((a.radiusSolar / maxR) * 130, 6);
  const db = Math.max((b.radiusSolar / maxR) * 130, 6);
  const body = (x, size) => `<div class="compare-body">
      <div class="compare-circle star" style="width:${size}px;height:${size}px"></div>
      <div class="compare-name">${x.k}</div>
      <div class="meta">${x.type}</div>
    </div>`;

  out.innerHTML = `<div class="panel">
    <div class="compare-visual">${body(a, da)}${body(b, db)}</div>
    ${ratioHeadline(a.radiusSolar / b.radiusSolar, a.k, b.k, "grand en rayon")}
    ${statBar("Rayon (en rayons solaires)", { name: a.k, value: a.radiusSolar }, { name: b.k, value: b.radiusSolar }, v => fmtNum(v, 2))}
    ${statBar("Distance", { name: a.k, value: a.distanceLy }, { name: b.k, value: b.distanceLy }, v => fmtNum(v, v < 1 ? 5 : 1) + " années-lumière")}
    ${statBar("Température de surface", { name: a.k, value: a.tempK }, { name: b.k, value: b.tempK }, v => fmtNum(v) + " K")}
  </div>`;
}

/* ============ COMPARATEUR DE GALAXIES ============ */
function populateGalaxyComparator() {
  const opts = GALAXIES.map((g, i) => `<option value="${i}">${g.k}</option>`).join("");
  const selA = document.getElementById("cmp-gal-a"), selB = document.getElementById("cmp-gal-b");
  if (!selA || !selB) return;
  selA.innerHTML = opts;
  selB.innerHTML = opts;
  selA.value = GALAXIES.findIndex(g => g.k === "Voie lactée");
  selB.value = GALAXIES.findIndex(g => g.k === "Galaxie d'Andromède");
}
function renderGalaxyComparator() {
  const out = document.getElementById("cmp-gal-result");
  const selA = document.getElementById("cmp-gal-a"), selB = document.getElementById("cmp-gal-b");
  if (!out || !selA || !selB || !selA.value || !selB.value) return;
  const a = GALAXIES[Number(selA.value)], b = GALAXIES[Number(selB.value)];

  const maxD = Math.max(a.diameterLy, b.diameterLy);
  const da = Math.max((a.diameterLy / maxD) * 130, 6);
  const db = Math.max((b.diameterLy / maxD) * 130, 6);
  const body = (x, size) => `<div class="compare-body">
      <div class="compare-circle galaxy" style="width:${size}px;height:${size}px"></div>
      <div class="compare-name">${x.k}</div>
      <div class="meta">${x.type}</div>
    </div>`;

  const distItem = (g) => g.distanceLy === 0 ? { name: g.k, value: null, valueLabel: "nous sommes à l'intérieur" } : { name: g.k, value: g.distanceLy };

  out.innerHTML = `<div class="panel">
    <div class="compare-visual">${body(a, da)}${body(b, db)}</div>
    ${ratioHeadline(a.diameterLy / b.diameterLy, a.k, b.k, "grande en diamètre")}
    ${statBar("Diamètre", { name: a.k, value: a.diameterLy }, { name: b.k, value: b.diameterLy }, v => fmtNum(v) + " années-lumière")}
    ${statBar("Distance", distItem(a), distItem(b), v => fmtNum(v) + " années-lumière")}
  </div>`;
}

/* ============ COMPARATEUR DE TROUS NOIRS ============ */
function populateBlackHoleComparator() {
  const opts = BLACKHOLES.map((h, i) => `<option value="${i}">${h.k}</option>`).join("");
  const selA = document.getElementById("cmp-bh-a"), selB = document.getElementById("cmp-bh-b");
  if (!selA || !selB) return;
  selA.innerHTML = opts;
  selB.innerHTML = opts;
  selA.value = BLACKHOLES.findIndex(h => h.k === "Sagittaire A*");
  selB.value = BLACKHOLES.findIndex(h => h.k === "M87*");
}
function renderBlackHoleComparator() {
  const out = document.getElementById("cmp-bh-result");
  const selA = document.getElementById("cmp-bh-a"), selB = document.getElementById("cmp-bh-b");
  if (!out || !selA || !selB || !selA.value || !selB.value) return;
  const a = BLACKHOLES[Number(selA.value)], b = BLACKHOLES[Number(selB.value)];

  const maxR = Math.max(a.radiusKm, b.radiusKm);
  const da = Math.max((a.radiusKm / maxR) * 130, 6);
  const db = Math.max((b.radiusKm / maxR) * 130, 6);
  const body = (x, size) => `<div class="compare-body">
      <div class="compare-circle blackhole" style="width:${size}px;height:${size}px"></div>
      <div class="compare-name">${x.k}</div>
      <div class="meta">${x.type}</div>
    </div>`;

  out.innerHTML = `<div class="panel">
    <div class="compare-visual">${body(a, da)}${body(b, db)}</div>
    ${ratioHeadline(a.massSolar / b.massSolar, a.k, b.k, "massif")}
    ${statBar("Masse (en masses solaires)", { name: a.k, value: a.massSolar }, { name: b.k, value: b.massSolar }, v => fmtNum(v))}
    ${statBar("Rayon de l'horizon des événements", { name: a.k, value: a.radiusKm }, { name: b.k, value: b.radiusKm }, v => fmtNum(v) + " km")}
    ${statBar("Distance", { name: a.k, value: a.distanceLy }, { name: b.k, value: b.distanceLy }, v => fmtNum(v) + " années-lumière")}
  </div>`;
}

/* ============ RENDU : HISTOIRE ============ */
function renderHistory() {
  document.getElementById("timeline").innerHTML = TIMELINE.map(t => `
    <li><div class="when">${t.t}</div><h3>${t.h}</h3><p class="fact-insight">${t.p}</p></li>`).join("");
}

/* ============ QUIZ ============ */
let quizIndex = 0, quizScore = 0;
function renderQuiz() {
  const box = document.getElementById("quiz-box");
  if (quizIndex >= QUIZ.length) {
    box.innerHTML = `<p class="quiz-q">Terminé</p><div class="score">${quizScore} / ${QUIZ.length}</div>
      <p>Revenez sur l'Atlas pour revoir les notions manquées.</p>
      <button class="primary" type="button" id="quiz-restart">Recommencer</button>`;
    document.getElementById("quiz-restart").onclick = () => { quizIndex = 0; quizScore = 0; renderQuiz(); };
    return;
  }
  const q = QUIZ[quizIndex];
  box.innerHTML = `
    <p class="meta" style="color:var(--muted);font-size:14px">Question ${quizIndex + 1} sur ${QUIZ.length}</p>
    <p class="quiz-q">${q.q}</p>
    <div class="quiz-opts" id="quiz-opts">${q.opts.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join("")}</div>
    <div class="feedback" id="quiz-fb" aria-live="polite"></div>
    <button class="primary" type="button" id="quiz-next" style="margin-top:12px;display:none">Question suivante</button>`;
  box.querySelectorAll("#quiz-opts button").forEach(btn => {
    btn.onclick = () => {
      const i = +btn.dataset.i;
      box.querySelectorAll("#quiz-opts button").forEach(b => b.disabled = true);
      const fb = document.getElementById("quiz-fb");
      if (i === q.a) { btn.classList.add("ok"); quizScore++; fb.textContent = "Bonne réponse. " + q.why; }
      else {
        btn.classList.add("ko");
        box.querySelectorAll("#quiz-opts button")[q.a].classList.add("ok");
        fb.textContent = "Ce n'est pas celle-ci. " + q.why;
      }
      const next = document.getElementById("quiz-next");
      next.style.display = "inline-block";
      next.onclick = () => { quizIndex++; renderQuiz(); };
    };
  });
}

/* ============ INTERACTION ============ */
document.querySelectorAll(".tabs button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", "false"));
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    btn.setAttribute("aria-selected", "true");
    document.getElementById(btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "ciel") renderSky();
    if (btn.dataset.tab === "transits") renderTransits();
  });
});

["f", "sa", "sb"].forEach(setupCityAutocomplete);

document.getElementById("natal-form").addEventListener("submit", e => {
  e.preventDefault();
  renderNatal();
});

document.getElementById("syn-compute").addEventListener("click", () => {
  renderSynastry();
});

renderAtlas();
renderAstronomie();
populateComparator();
renderComparator();
document.getElementById("cmp-a").addEventListener("change", renderComparator);
document.getElementById("cmp-b").addEventListener("change", renderComparator);
populateStarComparator();
renderStarComparator();
document.getElementById("cmp-star-a").addEventListener("change", renderStarComparator);
document.getElementById("cmp-star-b").addEventListener("change", renderStarComparator);
populateGalaxyComparator();
renderGalaxyComparator();
document.getElementById("cmp-gal-a").addEventListener("change", renderGalaxyComparator);
document.getElementById("cmp-gal-b").addEventListener("change", renderGalaxyComparator);
populateBlackHoleComparator();
renderBlackHoleComparator();
document.getElementById("cmp-bh-a").addEventListener("change", renderBlackHoleComparator);
document.getElementById("cmp-bh-b").addEventListener("change", renderBlackHoleComparator);
renderHistory();
renderQuiz();
renderNatal();
renderSky();
setInterval(() => {
  if (document.getElementById("ciel").classList.contains("active")) renderSky();
  if (document.getElementById("transits").classList.contains("active")) renderTransits();
}, 60000);

