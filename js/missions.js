/* Grandes étapes des missions, façon « Events » de NASA Eyes.
   Chaque étape : [date ISO (jour, mois ou année), intitulé, clé de la cible dans la scène, nom affiché].
   Dates recoupées en ligne le 17 déc. 2026 (NASA, ESA, JAXA, SwRI) ; les étapes à venir restent prévisionnelles. */

const T = ["Terre", "Terre"], J = ["Jupiter", "Jupiter"], S = ["Saturne", "Saturne"], V = ["Venus", "Vénus"], M = ["Mercure", "Mercure"], MA = ["Mars", "Mars"];
const sb = (id, name) => ["sb~" + id, name];
const BENNU = sb("101955_bennu", "Bennu"), APOPHIS = sb("99942_apophis", "Apophis"), C67P = sb("67p_churyumov_gerasimenko", "67P");
const step = (date, label, target) => [date, label, ...(target || [])];

export const MISSIONS = {
  Voyager1: [
    step("1977-09-05", "Lancement", T), step("1979-03-05", "Survol de Jupiter", J), step("1980-11-12", "Survol de Saturne et de Titan", S),
    step("1990-02-14", "Portrait de famille et « point bleu pâle »"), step("2012-08-25", "Entrée dans l'espace interstellaire"),
    step("2026-11-18", "À un jour-lumière de la Terre")
  ],
  Voyager2: [
    step("1977-08-20", "Lancement", T), step("1979-07-09", "Survol de Jupiter", J), step("1981-08-25", "Survol de Saturne", S),
    step("1986-01-24", "Premier survol d'Uranus", ["Uranus", "Uranus"]), step("1989-08-25", "Premier survol de Neptune", ["Neptune", "Neptune"]),
    step("2018-11-05", "Entrée dans l'espace interstellaire")
  ],
  NewHorizons: [
    step("2006-01-19", "Lancement", T), step("2007-02-28", "Assistance gravitationnelle de Jupiter", J),
    step("2015-07-14", "Survol de Pluton", sb("134340_pluto", "Pluton")), step("2019-01-01", "Survol d'Arrokoth", sb("486958_arrokoth", "Arrokoth"))
  ],
  Parker: [
    step("2018-08-12", "Lancement", T), step("2018-10-03", "Premier survol de Vénus", V), step("2018-11-05", "Premier passage près du Soleil", ["Soleil", "Soleil"]),
    step("2021-04-28", "Traversée de la couronne solaire", ["Soleil", "Soleil"]), step("2024-11-06", "Septième et dernier survol de Vénus", V),
    step("2024-12-24", "Passage record, à 6,1 millions de km", ["Soleil", "Soleil"])
  ],
  BepiColombo: [
    step("2018-10-20", "Lancement", T), step("2020-04-10", "Survol de la Terre", T), step("2020-10-15", "Premier survol de Vénus", V),
    step("2021-08-10", "Second survol de Vénus", V), step("2021-10-01", "Premier des six survols de Mercure", M),
    step("2025-01-08", "Sixième survol de Mercure", M), step("2026-11-21", "Arrivée en orbite de Mercure", M), step("2026-12-09", "Séparation des deux orbiteurs", M), step("2027-04", "Début de la campagne scientifique", M)
  ],
  EuropaClipper: [
    step("2024-10-14", "Lancement", T), step("2025-03-01", "Survol de Mars", MA), step("2026-12-03", "Survol de la Terre", T),
    step("2030-04", "Arrivée autour de Jupiter", J), step("2031", "Début des survols d'Europe", ["Jupiter:Europe", "Europe"])
  ],
  Juno: [
    step("2011-08-05", "Lancement", T), step("2013-10-09", "Survol de la Terre", T), step("2016-07-05", "Mise en orbite de Jupiter", J),
    step("2021-06-07", "Survol de Ganymède", ["Jupiter:Ganymède", "Ganymède"]), step("2022-09-29", "Survol d'Europe", ["Jupiter:Europe", "Europe"]),
    step("2023-12-30", "Survol rapproché d'Io", ["Jupiter:Io", "Io"])
  ],
  Lucy: [
    step("2021-10-16", "Lancement", T), step("2022-10-16", "Survol de la Terre", T), step("2023-11-01", "Survol de Dinkinesh", sb("152830_dinkinesh", "Dinkinesh")),
    step("2024-12-13", "Survol de la Terre", T), step("2025-04-20", "Survol de Donaldjohanson", sb("52246_donaldjohanson", "Donaldjohanson")),
    step("2027-08-11", "Survol d'Eurybate", sb("3548_eurybates", "Eurybates")), step("2027-09-15", "Survol de Polymèle", sb("15094_polymele", "Polymele")),
    step("2028-04-18", "Survol de Leucus", sb("11351_leucus", "Leucus")), step("2028-11-11", "Survol d'Orus", sb("21900_orus", "Orus")),
    step("2030-12-25", "Survol de la Terre", T), step("2033-03-03", "Survol de Patrocle et Ménétios", sb("617_patroclus", "Patroclus"))
  ],
  "sc~psyche": [
    step("2023-10-13", "Lancement", T), step("2026-05-15", "Survol de Mars", MA), step("2029-08", "Arrivée autour de Psyché", sb("16_psyche", "16 Psyche"))
  ],
  "sc~juice": [
    step("2023-04-14", "Lancement", T), step("2024-08-20", "Survol de la Lune et de la Terre", T), step("2025-08-31", "Survol de Vénus", V),
    step("2026-09-28", "Survol de la Terre", T), step("2029-01", "Dernier survol de la Terre", T), step("2031-07", "Arrivée autour de Jupiter", J),
    step("2034-12", "Mise en orbite de Ganymède", ["Jupiter:Ganymède", "Ganymède"])
  ],
  "sc~hayabusa_2": [
    step("2014-12-03", "Lancement", T), step("2018-06-27", "Arrivée à Ryugu", sb("162173_ryugu", "Ryugu")),
    step("2020-12-06", "Retour des échantillons sur Terre", T), step("2026-07-05", "Survol de Torifune", sb("98943_torifune", "Torifune")),
    step("2031-07", "Rendez-vous avec 1998 KY26", sb("1998_ky26", "1998 KY26"))
  ],
  "sc~osiris_rex": [
    step("2016-09-08", "Lancement", T), step("2018-12-03", "Arrivée à Bennu", BENNU), step("2020-10-20", "Prélèvement d'échantillons", BENNU),
    step("2023-09-24", "Retour de la capsule sur Terre", T), step("2029", "Rendez-vous avec Apophis (OSIRIS-APEX)", APOPHIS)
  ],
  "sc~cassini": [
    step("1997-10-15", "Lancement", T), step("2004-07-01", "Mise en orbite de Saturne", S), step("2005-01-14", "Huygens se pose sur Titan", ["Saturne:Titan", "Titan"]),
    step("2017-09-15", "Plongeon final dans Saturne", S)
  ],
  "sc~galileo": [
    step("1989-10-18", "Lancement", T), step("1991-10-29", "Survol de Gaspra", sb("951_gaspra", "Gaspra")), step("1993-08-28", "Survol d'Ida", sb("243_ida", "Ida")),
    step("1995-12-07", "Mise en orbite de Jupiter", J), step("2003-09-21", "Plongeon final dans Jupiter", J)
  ],
  "sc~rosetta": [
    step("2004-03-02", "Lancement", T), step("2008-09-05", "Survol de Šteins", sb("2867_steins", "Šteins")), step("2010-07-10", "Survol de Lutetia", sb("21_lutetia", "Lutetia")),
    step("2014-08-06", "Arrivée à la comète 67P", C67P), step("2014-11-12", "Philae se pose", C67P), step("2016-09-30", "Fin de mission sur la comète", C67P)
  ],
  "sc~dawn": [
    step("2007-09-27", "Lancement", T), step("2011-07-16", "Orbite de Vesta", sb("4_vesta", "Vesta")), step("2015-03-06", "Orbite de Cérès", sb("1_ceres", "Cérès")),
    step("2018-11-01", "Fin de mission", sb("1_ceres", "Cérès"))
  ],
  "sc~near_shoemaker": [
    step("1996-02-17", "Lancement", T), step("1997-06-27", "Survol de Mathilde", sb("253_mathilde", "Mathilde")),
    step("2000-02-14", "Mise en orbite d'Eros", sb("433_eros", "Eros")), step("2001-02-12", "Atterrissage sur Eros", sb("433_eros", "Eros"))
  ],
  "sc~dart": [step("2021-11-24", "Lancement", T), step("2022-09-26", "Impact sur Dimorphos", sb("65803_didymos", "Didymos"))],
  "sc~stardust": [
    step("1999-02-07", "Lancement", T), step("2002-11-02", "Survol d'Annefrank", sb("5535_annefrank", "Annefrank")), step("2004-01-02", "Collecte de poussières de Wild 2", sb("81p_wild_2", "Wild 2")),
    step("2006-01-15", "Retour de la capsule", T), step("2011-02-14", "Survol de Tempel 1", sb("9p_tempel_1", "Tempel 1"))
  ],
  "sc~hubble_space_telescope": [step("1990-04-24", "Lancement", T), step("1993-12", "Correction de l'optique par des astronautes", T), step("2009-05", "Dernière mission d'entretien", T)],
  "sc~jwst": [step("2021-12-25", "Lancement", T), step("2022-01-24", "Arrivée au point de Lagrange L2"), step("2022-07-12", "Premières images scientifiques")],
  "sc~mars_reconnaissance_orbiter": [step("2005-08-12", "Lancement", T), step("2006-03-10", "Mise en orbite de Mars", MA)],
  "sc~mars_science_laboratory": [step("2011-11-26", "Lancement", T), step("2012-08-06", "Curiosity se pose dans le cratère Gale", MA)],
  "sc~mars_2020": [step("2020-07-30", "Lancement", T), step("2021-02-18", "Perseverance se pose dans le cratère Jezero", MA), step("2021-04-19", "Premier vol d'Ingenuity", MA)]
};

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const label = date => {
  const [y, m, d] = date.split("-");
  return (d ? +d + " " : "") + (m ? MONTHS[m - 1] + " " : "") + y;
};
export const toJD = date => {
  const [y, m = 7, d = date.length === 4 ? 1 : 15] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
};

/* Frise + tableau. range = [début, fin] des trajectoires disponibles (jours juliens), ou null. */
export function missionHtml(key, range, today) {
  const steps = MISSIONS[key];
  if (!steps) return "";
  const times = steps.map(s => toJD(s[0])), first = times[0], last = times[times.length - 1];
  const at = jd => (100 * Math.min(Math.max((jd - first) / (last - first || 1), 0), 1)).toFixed(1) + "%";
  const next = times.findIndex(t => t > today);
  const dots = steps.map((s, i) => '<i class="' + (times[i] <= today ? "past" : "") + (i === next ? " next" : "") + '" style="left:' + at(times[i]) + '" title="' + label(s[0]) + " · " + s[1] + '"></i>').join("");
  const rows = steps.map(([date, text, target, name], i) => {
    const reachable = range && times[i] >= range[0] && times[i] <= range[1];
    const what = reachable ? '<button type="button" class="ev-go" data-jd="' + times[i] + '" title="Placer la scène à cette date">' + text + "</button>" : "<span>" + text + "</span>";
    const to = target ? '<button type="button" class="hero-info-chip" data-goto="' + target + '">' + name + "</button>" : "";
    return '<div class="ev-row' + (times[i] <= today ? " past" : "") + (i === next ? " next" : "") + '"><time>' + label(date) + "</time>" + what + to + "</div>";
  }).join("");
  return '<p class="hero-info-related-label">Événements · ' + steps.length + "</p>" +
    '<div class="ev-line"><b style="width:' + at(today) + '"></b>' + dots + "</div>" +
    '<div class="ev-list">' + rows + "</div>" +
    (rows.includes("ev-go") ? '<p class="hero-info-note">Un événement souligné place la scène à sa date ; la cible s\'ouvre avec son bouton.</p>' : "");
}
