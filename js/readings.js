/* ============ LECTURES ============
   Textes composés à partir des correspondances traditionnelles (mots-clés des signes, planètes, maisons et aspects).
   Ce sont des repères de lecture, pas des prédictions : l'astrologie est un langage symbolique. */
import { SIGNS, META, HOUSE_KW } from "./astro-core.js?v=1";

const CORE = {
  Soleil: "Le Soleil dit à quoi l'on s'identifie et où l'on puise sa vitalité.",
  Lune: "La Lune décrit le monde intérieur : ce qui rassure, les besoins, les habitudes et la mémoire affective.",
  Mercure: "Mercure règle la façon de penser, d'apprendre, de parler et d'échanger.",
  Venus: "Vénus dit ce que l'on aime, ce que l'on valorise et la manière d'entrer en relation.",
  Mars: "Mars est l'énergie d'action, le désir, la manière d'agir, de se défendre et de s'affirmer.",
  Jupiter: "Jupiter indique où l'on cherche à s'élargir : confiance, sens, générosité et croissance.",
  Saturne: "Saturne pose les limites et les exigences ; il marque là où la maturité se gagne avec le temps.",
  Uranus: "Uranus est le besoin de liberté et de rupture avec ce qui s'est figé.",
  Neptune: "Neptune ouvre sur l'idéal, l'imaginaire et l'intuition, mais aussi sur le flou.",
  Pluton: "Pluton désigne ce qui se transforme en profondeur : pouvoir, perte, renaissance.",
  Chiron: "Chiron évoque une sensibilité ancienne, une blessure qui devient, avec le temps, capacité à soigner ou à transmettre.",
  Noeud: "Le nœud nord indique une direction d'évolution : ce vers quoi l'on gagne à aller, même si c'est moins familier.",
  NoeudSud: "Le nœud sud représente les acquis et les automatismes dont on gagne à ne pas dépendre.",
  Lilith: "La Lune noire (apogée lunaire) évoque la part d'ombre, le désir brut et le refus de se plier."
};
const STYLE = [
  "avec franchise et un élan direct", "avec patience, sens du concret et attachement", "avec curiosité, vivacité et goût de l'échange",
  "avec sensibilité, protection et mémoire", "avec chaleur, fierté et envie de briller", "avec méthode, discernement et souci du détail",
  "avec tact, sens de l'équilibre et recherche d'harmonie", "avec intensité, profondeur et goût de la vérité",
  "avec enthousiasme, franchise et goût du large", "avec sérieux, endurance et sens des responsabilités",
  "avec indépendance, originalité et recul", "avec empathie, intuition et sens de l'imaginaire"
];
const DIGN_TXT = {
  domicile: "Elle est chez elle dans ce signe : son expression est naturelle et directe.",
  exaltation: "Elle est exaltée dans ce signe : ses qualités sont mises en valeur.",
  exil: "Elle est en exil dans ce signe : elle doit s'adapter, ce qui demande souvent plus d'effort et de conscience.",
  chute: "Elle est en chute dans ce signe : elle s'exprime moins facilement et gagne à être travaillée."
};

export function readPoint(p) {
  const sg = SIGNS[p.sign];
  let t = `${CORE[p.key]} En ${sg.n}, cela s'exprime ${STYLE[p.sign]} (${sg.kw}).`;
  if (p.house) t += ` En maison ${p.house}, cela concerne surtout : ${HOUSE_KW[p.house - 1]}.`;
  if (p.dignity) t += " " + DIGN_TXT[p.dignity];
  if (p.retro && p.key !== "Noeud") t += " Rétrograde, son mouvement apparent s'inverse : l'énergie se tourne volontiers vers l'intérieur, la révision, le retour sur soi.";
  return t;
}
export function readAngle(a) {
  const sg = SIGNS[a.sign];
  const intro = { Asc: "L'Ascendant décrit la manière d'aborder le monde et l'impression que l'on donne d'abord.", MC: "Le Milieu du Ciel indique la direction que l'on prend dans le monde : vocation, réputation, ambitions visibles.", Desc: "Le Descendant montre ce que l'on cherche chez l'autre et ce que l'on projette.", IC: "Le Fond du Ciel dit les racines, le foyer et l'intimité." };
  return `${intro[a.key]} En ${sg.n}, cela passe ${STYLE[a.sign]}.`;
}
export function readAspect(a) {
  const A = META[a.a.key], B = META[a.b.key];
  return `${A.n} ${a.def.n.toLowerCase()} ${B.n} : ${a.def.kw}. Ici, ${A.kw} rencontre ${B.kw}.`;
}

/* Synthèse d'un thème */
export function synthesis(chart) {
  const out = [];
  const get = k => chart.points.find(p => p.key === k);
  const sun = get("Soleil"), moon = get("Lune"), asc = chart.angles.find(a => a.key === "Asc");
  out.push({ h: "Les trois piliers", p: `Soleil en ${SIGNS[sun.sign].n}, Lune en ${SIGNS[moon.sign].n}` + (asc ? `, Ascendant en ${SIGNS[asc.sign].n}` : "") + `. Le Soleil (${SIGNS[sun.sign].kw}) donne le cap ; la Lune (${SIGNS[moon.sign].kw}) dit ce qui nourrit` + (asc ? ` ; l'Ascendant (${SIGNS[asc.sign].kw}) est la porte d'entrée vers les autres.` : ".") });
  const { el, mo } = chart.balance;
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const [e1, e2] = top(el), [m1] = top(mo);
  const elTxt = { feu: "du feu (élan, initiative)", terre: "de la terre (concret, durée)", air: "de l'air (idées, relations)", eau: "de l'eau (sensibilité, intuition)" };
  const modName = { cardinal: "cardinale", fixe: "fixe", mutable: "mutable" };
  const low = top(el).filter(x => x[1] === 0).map(x => x[0]);
  let bal = `Le thème est surtout marqué par ${elTxt[e1[0]]}` + (e2[1] >= e1[1] - 1 && e2[1] > 0 ? ` et ${elTxt[e2[0]]}` : "") + `. La modalité dominante est ${modName[m1[0]]}.`;
  if (low.length) bal += ` ${low.length > 1 ? "Les éléments" : "L'élément"} ${low.join(" et ")} ${low.length > 1 ? "sont absents" : "est absent"} : ce qui s'y rapporte demande à être cultivé consciemment.`;
  out.push({ h: "Équilibre des éléments", p: bal });
  if (asc && chart.ruler) out.push({ h: "Le maître de thème", p: `L'Ascendant est en ${SIGNS[asc.sign].n}, signe gouverné par ${chart.ruler.name} : son état (${SIGNS[chart.ruler.sign].n}, maison ${chart.ruler.house}) donne le ton de l'ensemble.` });
  if (asc) {
    const h = chart.hemispheres, pick = (a, b, na, nb, mid) => a >= b + 3 ? na : b >= a + 3 ? nb : mid;
    out.push({ h: "Où se concentre l'énergie", p: [
      pick(h.haut, h.bas, "La majorité des planètes est au-dessus de l'horizon : une vie tournée vers l'extérieur, le visible.", "La majorité des planètes est sous l'horizon : une vie qui se construit d'abord à l'intérieur, dans l'intime.", "Les planètes se répartissent des deux côtés de l'horizon."),
      pick(h.est, h.ouest, "La prédominance de l'est (maisons 10 à 3) souligne l'initiative personnelle.", "La prédominance de l'ouest (maisons 4 à 9) souligne la place des autres et des circonstances.", ""),
      chart.diurnal ? "Thème diurne (Soleil au-dessus de l'horizon)." : "Thème nocturne (Soleil sous l'horizon)."].filter(Boolean).join(" ") });
  }
  const tight = chart.aspects.filter(a => a.def.major && a.orb < 1.2).slice(0, 3);
  if (tight.length) out.push({ h: "Aspects les plus exacts", p: tight.map(a => `${a.a.name} ${a.def.n.toLowerCase()} ${a.b.name} (${a.orb.toFixed(1)}°)`).join(" ; ") + ". Ces liaisons serrées ressortent dans la lecture." });
  return out;
}
