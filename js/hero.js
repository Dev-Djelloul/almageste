/* ============ HERO 3D : SYSTÈME SOLAIRE (bloom, lunes réelles, sondes, horloge simulée) ============ */
(async function () {
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("solar-canvas");
  if (!hero || !canvas) return;

  /* La scène ne doit jamais défiler : un focus clavier sur un champ interne (recherche du
     menu...) peut sinon décaler scrollLeft/scrollTop et désaligner tous les panneaux absolus. */
  hero.addEventListener("scroll", () => { hero.scrollLeft = 0; hero.scrollTop = 0; });

  try {
    const THREE = await import("three");
    const { EffectComposer } = await import("three/addons/postprocessing/EffectComposer.js");
    const { RenderPass } = await import("three/addons/postprocessing/RenderPass.js");
    const { UnrealBloomPass } = await import("three/addons/postprocessing/UnrealBloomPass.js");
    const { OutputPass } = await import("three/addons/postprocessing/OutputPass.js");
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");

    /* ===== Copie locale du moteur d'éphémérides (mêmes données/formule que le thème natal, isolées ici) ===== */
    const D = Math.PI / 180;
    const JD_REF = 2461000.5; // référence proche de la construction du site (15 déc. 2026)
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
    function angleAt(elKey, JD) {
      const T = (JD - 2451545) / 36525;
      const [x, y] = helio3D(elKey, T);
      return Math.atan2(y, x);
    }

    /* ===== Horloge simulée : pilote toutes les positions, comme le lecteur temporel d'Eyes on the Solar System ===== */
    function nowJD() { return Date.now() / 86400000 + 2440587.5; }
    let simJD = nowJD();
    /* 0.05 ajouté aux deux extrémités : sans ce palier, Phobos (période 0,3187 jour) ne pouvait
       jamais être suffisamment ralenti — le palier le plus lent disponible (0,5 j/s) lui faisait
       encore boucler en 0,64 s réelles, soit plusieurs tours par seconde à l'écran. */
    const RATE_LADDER = [-20000, -2000, -200, -20, -2, -0.5, -0.05, 0.05, 0.5, 2, 20, 200, 2000, 20000]; // jours simulés / seconde réelle
    let rateIdx = RATE_LADDER.indexOf(2); // 2 j/s par défaut
    let simRunning = true;

    /* ===== Données réelles des corps : distances, périodes, lunes (source JPL/SSD), sondes (sources publiques NASA/ESA) =====
       Lunes : Terre, Mars et Jupiter/Saturne transcrites verbatim depuis ssd.jpl.nasa.gov/sats/elem (JPL).
       Uranus/Neptune : extraites de la même source, non recoupées ligne à ligne — à confirmer si une rigueur
       absolue est requise. Rayons manquants (lunes irrégulières, non mesurées précisément) : non affichés plutôt qu'estimés. */
    const REAL = {
      Soleil:  { label: "Soleil", diameterKm: 1392700,
        desc: "Étoile naine jaune (type G2V), elle concentre 99,8 % de la masse du système solaire. Sa couronne atteint plusieurs millions de degrés, bien plus chaude que sa surface." },
      Mercure: { label: "Mercure", distKm: 57.9,   au: 0.39,  periodDays: 88,    moons: 0, diameterKm: 4879,
        desc: "La plus petite et la plus proche du Soleil. Sans atmosphère protectrice, ses écarts de température sont extrêmes : plus de 400°C le jour, moins de -180°C la nuit." },
      Venus:   { label: "Vénus",   distKm: 108.2,  au: 0.72,  periodDays: 225,   moons: 0, diameterKm: 12104,
        desc: "Enveloppée d'une atmosphère de CO₂ si dense qu'un effet de serre extrême en fait la planète la plus chaude du système, malgré sa distance au Soleil. Tourne sur elle-même à contre-sens des autres planètes." },
      Terre:   { label: "Terre",   distKm: 149.6,  au: 1.00,  periodDays: 365,   moons: 1, diameterKm: 12742,
        desc: "La seule planète connue abritant la vie, grâce à une température de surface stable et à de l'eau liquide. Son champ magnétique la protège du vent solaire." },
      Mars:    { label: "Mars",    distKm: 227.9,  au: 1.52,  periodDays: 687,   moons: 2, diameterKm: 6779,
        desc: "La planète rouge, colorée par l'oxyde de fer de son sol. Abrite Olympus Mons, le plus haut volcan du système solaire, et des traces d'eau liquide ancienne." },
      Jupiter: { label: "Jupiter", distKm: 778.3,  au: 5.20,  periodDays: 4333,  moons: 95, diameterKm: 139820,
        desc: "La plus grande planète du système, une géante gazeuse dont la Grande Tache rouge est une tempête plus large que la Terre, active depuis des siècles." },
      Saturne: { label: "Saturne", distKm: 1427,   au: 9.54,  periodDays: 10759, moons: 146, diameterKm: 116460,
        desc: "Célèbre pour ses anneaux, faits de glace et de roche, larges de centaines de milliers de km mais épais de quelques dizaines de mètres seulement. Moins dense que l'eau." },
      Uranus:  { label: "Uranus",  distKm: 2871,   au: 19.19, periodDays: 30687, moons: 28, diameterKm: 50724,
        desc: "Une géante de glace dont l'axe de rotation est couché à 98°, presque sur le côté — probablement la conséquence d'une collision ancienne avec un objet massif." },
      Neptune: { label: "Neptune", distKm: 4497,   au: 30.07, periodDays: 60190, moons: 16, diameterKm: 49244,
        desc: "La plus lointaine et venteuse des planètes : des vents y dépassent 2000 km/h. Découverte par le calcul, avant d'être observée, grâce aux perturbations qu'elle causait sur l'orbite d'Uranus." }
    };

    const MOONS = {
      Terre: [{ name: "Lune", aKm: 384400, periodDays: 27.322, radiusKm: 1737.4 }],
      Mars: [
        { name: "Phobos", aKm: 9375, periodDays: 0.3187, radiusKm: 11.08 },
        { name: "Deimos", aKm: 23457, periodDays: 1.2625, radiusKm: 6.2 }
      ],
      Jupiter: [
        { name: "Io", aKm: 421800, periodDays: 1.762732, radiusKm: 1821.49 },
        { name: "Europe", aKm: 671100, periodDays: 3.525463, radiusKm: 1560.80 },
        { name: "Ganymède", aKm: 1070400, periodDays: 7.155588, radiusKm: 2631.20 },
        { name: "Callisto", aKm: 1882700, periodDays: 16.690440, radiusKm: 2410.30 },
        { name: "Amalthée", aKm: 181400, periodDays: 0.499918, radiusKm: 83.50 },
        { name: "Thébé", aKm: 221900, periodDays: 0.676105, radiusKm: 49.30 },
        { name: "Adrastée", aKm: 129000, periodDays: 0.298260, radiusKm: 8.20 },
        { name: "Métis", aKm: 128000, periodDays: 0.294779, radiusKm: 21.50 },
        { name: "Himalia", aKm: 11439000, periodDays: 249.9090, radiusKm: 85.00 },
        { name: "Elara", aKm: 11710700, periodDays: 258.8861 },
        { name: "Pasiphaé", aKm: 23463200, periodDays: 734.4215 },
        { name: "Sinopé", aKm: 23679300, periodDays: 744.5951 },
        { name: "Lysithée", aKm: 11699100, periodDays: 258.5035 },
        { name: "Carmé", aKm: 23139200, periodDays: 719.2806 },
        { name: "Ananké", aKm: 21029500, periodDays: 623.1097 },
        { name: "Léda", aKm: 11145200, periodDays: 240.3264 },
        { name: "Callirrhoé", aKm: 23789400, periodDays: 749.7910 },
        { name: "Themisto", aKm: 7397000, periodDays: 129.9681 },
        { name: "Magaclite", aKm: 23640100, periodDays: 742.7715 },
        { name: "Taygète", aKm: 23103400, periodDays: 717.5917 },
        { name: "Chaldène", aKm: 22926300, periodDays: 709.3625 },
        { name: "Harpalyké", aKm: 20887500, periodDays: 616.7833 },
        { name: "Kalyké", aKm: 23298000, periodDays: 726.7007 },
        { name: "Iocaste", aKm: 21062300, periodDays: 624.5479 },
        { name: "Érinomé", aKm: 23027200, periodDays: 714.0542 },
        { name: "Isonoé", aKm: 22976300, periodDays: 711.6604 },
        { name: "Praxidiké", aKm: 20931100, periodDays: 618.7229 },
        { name: "Autonoé", aKm: 23785200, periodDays: 749.6097 },
        { name: "Thyoné", aKm: 20972700, periodDays: 620.5875 },
        { name: "Hermippé", aKm: 21103600, periodDays: 626.3799 },
        { name: "Aitné", aKm: 23059400, periodDays: 715.5396 },
        { name: "Eurydomé", aKm: 22894500, periodDays: 707.8569 },
        { name: "Euanthé", aKm: 20822900, periodDays: 613.9278 },
        { name: "Euporie", aKm: 19261900, periodDays: 546.1778 },
        { name: "Orthosie", aKm: 20897800, periodDays: 617.2347 },
        { name: "Sponde", aKm: 23538700, periodDays: 737.9542 },
        { name: "Kalé", aKm: 23047800, periodDays: 715.0160 },
        { name: "Pasithée", aKm: 22840800, periodDays: 705.4090 },
        { name: "Hégémone", aKm: 23342600, periodDays: 728.7743 },
        { name: "Mnémé", aKm: 20815800, periodDays: 613.6104 },
        { name: "Aédée", aKm: 23773100, periodDays: 749.0708 },
        { name: "Thelxinoé", aKm: 20972300, periodDays: 620.5458 },
        { name: "Arché", aKm: 23093200, periodDays: 717.1056 },
        { name: "Kallichore", aKm: 23017100, periodDays: 713.5931 },
        { name: "Hélické", aKm: 20911400, periodDays: 617.8625 },
        { name: "Carpo", aKm: 17039500, periodDays: 454.4000 },
        { name: "Eukeladé", aKm: 23062400, periodDays: 715.6868 },
        { name: "Cyllène", aKm: 23650000, periodDays: 743.2062 },
        { name: "Korè", aKm: 24203300, periodDays: 769.4229 },
        { name: "Hersé", aKm: 23146700, periodDays: 719.6264 },
        { name: "Dia", aKm: 12257900, periodDays: 277.2472 },
        { name: "Eirèné", aKm: 23051300, periodDays: 715.1910 },
        { name: "Philophrosyne", aKm: 22600200, periodDays: 694.2042 },
        { name: "Euphème", aKm: 20763400, periodDays: 611.3160 },
        { name: "Valetudo", aKm: 18690100, periodDays: 522.0743 },
        { name: "Pandia", aKm: 11479600, periodDays: 251.2319 },
        { name: "Ersa", aKm: 11399400, periodDays: 248.6153 }
      ],
      Saturne: [
        { name: "Mimas", aKm: 186000, periodDays: 0.942422, radiusKm: 198.20 },
        { name: "Encelade", aKm: 238400, periodDays: 1.370218, radiusKm: 252.10 },
        { name: "Téthys", aKm: 295000, periodDays: 1.887802, radiusKm: 531.10 },
        { name: "Dioné", aKm: 377700, periodDays: 2.736916, radiusKm: 561.40 },
        { name: "Rhéa", aKm: 527200, periodDays: 4.517503, radiusKm: 763.50 },
        { name: "Titan", aKm: 1221900, periodDays: 15.945448, radiusKm: 2574.76 },
        { name: "Hypérion", aKm: 1481500, periodDays: 21.276658, radiusKm: 135.00 },
        { name: "Japet", aKm: 3561700, periodDays: 79.331002, radiusKm: 734.30 },
        { name: "Phoebé", aKm: 12929400, periodDays: 550.303910, radiusKm: 106.50 },
        { name: "Hélène", aKm: 377600, periodDays: 2.736916, radiusKm: 18.00 },
        { name: "Télesto", aKm: 295000, periodDays: 1.887802 },
        { name: "Calypso", aKm: 295000, periodDays: 1.887803 },
        { name: "Méthone", aKm: 194700, periodDays: 1.009549 },
        { name: "Pollux", aKm: 377600, periodDays: 2.736916 },
        { name: "Janus", aKm: 151500, periodDays: 0.697353, radiusKm: 89.2 },
        { name: "Épiméthée", aKm: 151400, periodDays: 0.697012, radiusKm: 58.2 },
        { name: "Atlas", aKm: 137700, periodDays: 0.604602, radiusKm: 15.1 },
        { name: "Prométhée", aKm: 139400, periodDays: 0.615878, radiusKm: 43.1 },
        { name: "Pandore", aKm: 141700, periodDays: 0.631369, radiusKm: 40.6 },
        { name: "Pan", aKm: 133600, periodDays: 0.575051, radiusKm: 14.0 },
        { name: "Pallène", aKm: 212300, periodDays: 1.156059 },
        { name: "Daphnis", aKm: 136500, periodDays: 0.594080 },
        { name: "Anthé", aKm: 198100, periodDays: 1.038898 },
        { name: "Égéon", aKm: 167500, periodDays: 0.808115 },
        { name: "Ymir", aKm: 22955600, periodDays: 1298.6819 },
        { name: "Paaliaq", aKm: 14997700, periodDays: 685.7153 },
        { name: "Tarvos", aKm: 18216600, periodDays: 917.9840 },
        { name: "Ijiraq", aKm: 11344700, periodDays: 451.1201 },
        { name: "Suttungr", aKm: 19391900, periodDays: 1008.2451 },
        { name: "Kiviuq", aKm: 11307400, periodDays: 448.9076 },
        { name: "Mundilfari", aKm: 18588200, periodDays: 946.2903 },
        { name: "Albiorix", aKm: 16329200, periodDays: 779.0701 },
        { name: "Skathi", aKm: 15575400, periodDays: 725.7313 },
        { name: "Erriapus", aKm: 17506900, periodDays: 864.9236 },
        { name: "Siarnaq", aKm: 17881100, periodDays: 892.6799 },
        { name: "Thrymr", aKm: 20330500, periodDays: 1082.2292 },
        { name: "Narvi", aKm: 19285000, periodDays: 999.9417 },
        { name: "Aegir", aKm: 20664400, periodDays: 1109.1278 },
        { name: "Bebhionn", aKm: 17027300, periodDays: 829.6437 },
        { name: "Bergelmir", aKm: 19268100, periodDays: 998.6187 },
        { name: "Bestla", aKm: 20337800, periodDays: 1082.9444 },
        { name: "Farbauti", aKm: 20290700, periodDays: 1079.1243 },
        { name: "Fenrir", aKm: 22330800, periodDays: 1245.9215 },
        { name: "Fornjot", aKm: 24936800, periodDays: 1470.3618 },
        { name: "Hati", aKm: 19695000, periodDays: 1032.0236 },
        { name: "Hyrrokkin", aKm: 18340900, periodDays: 927.4569 },
        { name: "Kari", aKm: 22032100, periodDays: 1220.9757 },
        { name: "Loge", aKm: 22919200, periodDays: 1295.5243 },
        { name: "Skoll", aKm: 17623400, periodDays: 873.5736 },
        { name: "Surtur", aKm: 22748000, periodDays: 1281.1396 },
        { name: "Jarnsaxa", aKm: 19273500, periodDays: 999.1271 },
        { name: "Greip", aKm: 18380000, periodDays: 930.4389 },
        { name: "Tarqeq", aKm: 17751000, periodDays: 882.8514 },
        { name: "Gridr", aKm: 19250600, periodDays: 997.3319 },
        { name: "Angrboda", aKm: 20591500, periodDays: 1103.1986 },
        { name: "Skrymir", aKm: 21447400, periodDays: 1172.7215 },
        { name: "Gerd", aKm: 20947500, periodDays: 1131.9062 },
        { name: "Eggther", aKm: 19844600, periodDays: 1043.8035 },
        { name: "Beli", aKm: 20703700, periodDays: 1112.2687 },
        { name: "Gunnlod", aKm: 21141800, periodDays: 1147.7354 },
        { name: "Thiazzi", aKm: 23577500, periodDays: 1351.8319 },
        { name: "Alvaldi", aKm: 21993800, periodDays: 1217.8042 },
        { name: "Geirrod", aKm: 22259400, periodDays: 1240.0465 }
      ],
      Uranus: [
        { name: "Miranda", aKm: 129846, periodDays: 1.413479, radiusKm: 235.8 },
        { name: "Ariel", aKm: 190929, periodDays: 2.520379, radiusKm: 578.9 },
        { name: "Umbriel", aKm: 265986, periodDays: 4.144177, radiusKm: 584.7 },
        { name: "Titania", aKm: 436298, periodDays: 8.705869, radiusKm: 788.9 },
        { name: "Obéron", aKm: 583511, periodDays: 13.463237, radiusKm: 761.4 },
        { name: "Puck", aKm: 86004, periodDays: 0.761833 },
        { name: "Cordélia", aKm: 49755, periodDays: 0.3347 },
        { name: "Ophélie", aKm: 53765, periodDays: 0.3764 },
        { name: "Bianca", aKm: 59170, periodDays: 0.4347 },
        { name: "Cressida", aKm: 61770, periodDays: 0.4639 },
        { name: "Desdémone", aKm: 62663, periodDays: 0.4736 },
        { name: "Juliette", aKm: 64362, periodDays: 0.4931 },
        { name: "Portia", aKm: 66101, periodDays: 0.5132 },
        { name: "Rosalinde", aKm: 69930, periodDays: 0.5583 },
        { name: "Bélinda", aKm: 75258, periodDays: 0.6236 },
        { name: "Perdita", aKm: 76418, periodDays: 0.6382 },
        { name: "Mab", aKm: 97737, periodDays: 0.9229 },
        { name: "Cupidon", aKm: 74396, periodDays: 0.6125 },
        { name: "Caliban", aKm: 7167000, periodDays: 580 },
        { name: "Sycorax", aKm: 12193200, periodDays: 1286 },
        { name: "Prospero", aKm: 16221000, periodDays: 1974 },
        { name: "Setebos", aKm: 17519800, periodDays: 2215 },
        { name: "Stephano", aKm: 7951400, periodDays: 677 },
        { name: "Trinculo", aKm: 8502600, periodDays: 749 },
        { name: "Francisco", aKm: 4275700, periodDays: 267 },
        { name: "Margaret", aKm: 14425000, periodDays: 1655 },
        { name: "Ferdinand", aKm: 20421400, periodDays: 2788 }
      ],
      Neptune: [
        { name: "Naïade", aKm: 48300, periodDays: 0.2951, radiusKm: 29.00 },
        { name: "Thalassa", aKm: 50100, periodDays: 0.3118, radiusKm: 40.00 },
        { name: "Despina", aKm: 52600, periodDays: 0.3347, radiusKm: 74.00 },
        { name: "Galatée", aKm: 62000, periodDays: 0.4292, radiusKm: 79.00 },
        { name: "Larissa", aKm: 73600, periodDays: 0.5549, radiusKm: 96.00 },
        { name: "Hippocampe", aKm: 105300, periodDays: 0.9507 },
        { name: "Protée", aKm: 117700, periodDays: 1.1229, radiusKm: 208.00 },
        { name: "Triton", aKm: 354800, periodDays: 5.8792, radiusKm: 1352.60 },
        { name: "Néréide", aKm: 5513900, periodDays: 360.133039, radiusKm: 170.00 },
        { name: "Halimède", aKm: 16590500, periodDays: 1879 },
        { name: "Psamathée", aKm: 47646600, periodDays: 9149 },
        { name: "Sao", aKm: 22239900, periodDays: 2919 },
        { name: "Laomédie", aKm: 23499900, periodDays: 3168 },
        { name: "Néso", aKm: 49897800, periodDays: 9805 }
      ]
    };

    /* Descriptions pour les lunes les plus connues ; les autres (lunes mineures, bergères
       d'anneaux, irrégulières) reçoivent une phrase générique construite à l'affichage. */
    const MOON_DESC = {
      "Lune": "Notre satellite naturel, né il y a environ 4,5 milliards d'années d'une collision géante. Verrouillée par gravité, elle montre toujours la même face.",
      "Phobos": "La plus proche des deux lunes de Mars, criblée de cratères. Son orbite se resserre lentement : elle finira par se briser ou s'écraser sur Mars dans plusieurs millions d'années.",
      "Deimos": "La plus petite et la plus éloignée des lunes de Mars, de forme irrégulière — probablement un astéroïde capturé.",
      "Io": "La lune la plus volcanique du système solaire, sculptée par les forces de marée de Jupiter. Ses éruptions projettent de la matière à plus de 300 km d'altitude.",
      "Europe": "Une croûte de glace lisse cache un océan d'eau liquide, maintenu par la chaleur des marées joviennes — l'une des meilleures candidates à la recherche de vie extraterrestre.",
      "Ganymède": "La plus grande lune du système solaire, plus grande que Mercure. Seule lune connue à posséder son propre champ magnétique.",
      "Callisto": "La plus cratérisée du système solaire, témoin quasi intact de 4 milliards d'années de bombardements.",
      "Amalthée": "Petite lune interne de Jupiter, de couleur rougeâtre, probablement due au soufre provenant d'Io.",
      "Thébé": "Lune interne irrégulière de Jupiter, en orbite juste à l'extérieur de celle d'Amalthée.",
      "Adrastée": "L'une des plus petites lunes internes de Jupiter, orbitant à l'intérieur même de son anneau principal.",
      "Métis": "La lune la plus proche de Jupiter, orbitant en un peu plus de 7 heures — si vite qu'elle tourne plus rapidement que Jupiter elle-même.",
      "Himalia": "La plus grande des lunes irrégulières de Jupiter, probablement un astéroïde capturé par sa gravité.",
      "Mimas": "Marquée par un cratère géant, Herschel, qui lui donne des airs de l'Étoile noire de Star Wars.",
      "Encelade": "Des geysers de glace jaillissent de son pôle sud, révélant un océan souterrain — un autre site clé dans la recherche de vie.",
      "Téthys": "Lune glacée de Saturne, entaillée par Ithaca Chasma, un gigantesque canyon qui en fait presque le tour.",
      "Dioné": "Lune glacée de Saturne, dont un hémisphère est strié de falaises de glace brillante.",
      "Rhéa": "Deuxième plus grande lune de Saturne, probablement entourée d'un fin système d'anneaux — une première pour une lune.",
      "Titan": "La seule lune du système solaire dotée d'une atmosphère dense, et de lacs et rivières — mais de méthane liquide, pas d'eau.",
      "Hypérion": "Lune de Saturne à la forme très irrégulière, en chute libre chaotique : son orientation est imprévisible à long terme.",
      "Japet": "Étrangement bicolore, un hémisphère sombre comme du charbon et l'autre clair comme de la neige, séparés presque nettement.",
      "Phoebé": "Lune irrégulière de Saturne en orbite rétrograde, probablement un objet de la ceinture de Kuiper capturé.",
      "Miranda": "La plus petite des grandes lunes d'Uranus, au relief le plus chaotique et varié connu dans le système solaire — falaises, canyons et terrains disparates.",
      "Ariel": "Lune d'Uranus à la surface la plus claire et la plus jeune géologiquement de son système.",
      "Umbriel": "La plus sombre des grandes lunes d'Uranus, couverte d'un matériau peu réfléchissant encore mal expliqué.",
      "Titania": "La plus grande lune d'Uranus, marquée de vastes canyons témoignant d'une activité géologique passée.",
      "Obéron": "Lune d'Uranus fortement cratérisée, la plus externe de ses grandes lunes.",
      "Triton": "La plus grande lune de Neptune, en orbite rétrograde — signe qu'elle a été capturée plutôt que formée sur place. Possède des geysers d'azote actifs malgré une température de -235°C.",
      "Néréide": "Lune de Neptune à l'orbite la plus excentrique connue, l'éloignant de Neptune de 1,4 à 9,7 millions de km."
    };
    function moonDescFor(name, parentLabel) {
      return MOON_DESC[name] || ("Petite lune de " + parentLabel + ", découverte par observation directe ou par sonde spatiale ; peu de données détaillées sont disponibles à cette échelle.");
    }

    /* Sondes : sélection raisonnée de missions interplanétaires majeures, pas un registre exhaustif.
       Position et trajectoire simplifiées (non télémétrées en direct : JPL Horizons ne répond pas aux requêtes
       depuis un navigateur — aucune API publique ne permet un vrai suivi temps réel sans serveur intermédiaire).
       Distances données à titre indicatif, approximatives à la date de construction (déc. 2026). */
    const SPACECRAFT = [
      { key: "Voyager1", name: "Voyager 1", type: "escaping", launch: "5 sept. 1977", distAU: 167, auPerYear: 3.58, angleDeg: 35, incl: 35, color: 0x8fb3ff,
        desc: "L'objet le plus lointain jamais envoyé par l'humanité. Sorti de l'héliopause en 2012, elle vole aujourd'hui dans l'espace interstellaire." },
      { key: "Voyager2", name: "Voyager 2", type: "escaping", launch: "20 août 1977", distAU: 140, auPerYear: 3.3, angleDeg: -50, incl: -48, color: 0x7ad6c7,
        desc: "Seule sonde à avoir survolé les quatre géantes gazeuses. Dans l'espace interstellaire depuis 2018." },
      { key: "NewHorizons", name: "New Horizons", type: "escaping", launch: "19 janv. 2006", distAU: 62, auPerYear: 3.0, angleDeg: 100, incl: -15, color: 0xe6a05a,
        desc: "A survolé Pluton en 2015 puis l'objet de la ceinture de Kuiper Arrokoth en 2019. Poursuit sa route dans la ceinture de Kuiper." },
      { key: "Parker", name: "Parker Solar Probe", type: "orbiting", launch: "12 août 2018", orbit: 8, periodDays: 90, incl: 4, color: 0xd87a7a,
        desc: "L'objet qui s'est approché le plus près du Soleil (environ 6,1 millions de km de sa surface). Étudie la couronne solaire." },
      { key: "BepiColombo", name: "BepiColombo", type: "orbiting", launch: "20 oct. 2018", orbit: 11, periodDays: 120, incl: 9, color: 0xc9a6e8,
        desc: "Mission conjointe ESA/JAXA en approche de Mercure, orbite prévue en 2026." },
      { key: "EuropaClipper", name: "Europa Clipper", type: "orbiting", launch: "14 oct. 2024", orbit: 28, periodDays: 420, incl: 16, color: 0x7ac9e8,
        desc: "En croisière vers Jupiter, pour étudier l'océan sous la glace d'Europe. Arrivée prévue vers 2030." },
      { key: "Lucy", name: "Lucy", type: "trojan", launch: "16 oct. 2021", incl: 10, color: 0xe8d27a,
        desc: "En tournée des astéroïdes troyens de Jupiter — des corps piégés sur son orbite, 60° en avance ou en retard." },
      /* orbit relevé de 5,2 à 8,6 : à 5,2, Juno orbitait à l'intérieur de la sphère de clic
         invisible de Jupiter (rayon ~6,48) — un clic sur Juno retombait toujours sur Jupiter. */
      { key: "Juno", name: "Juno", type: "moon", parent: "Jupiter", orbit: 8.6, periodDays: 53, launch: "5 août 2011", color: 0xd8c08a,
        desc: "En orbite polaire autour de Jupiter depuis 2016, elle sonde son atmosphère et son champ magnétique." }
    ];

    /* Identifiants NAIF JPL Horizons de chaque sonde, vérifiés un par un contre l'API elle-même
       (OBJ_DATA) plutôt que recopiés d'une source tierce. Seules les sondes "escaping"
       (interstellaires, loin du Soleil) reçoivent une vraie position Horizons au chargement :
       leur mouvement angulaire est assez lent pour qu'un seul relevé par session soit fidèle.
       Les sondes en croisière ou en orbite proche (Parker, BepiColombo, Europa Clipper, Juno,
       Lucy) suivent des trajectoires réelles trop elliptiques/inclinées pour qu'une simple
       position instantanée les rende plus fidèles que l'approximation circulaire déjà en place —
       elles restent explicitement illustratives.
       Artemis I n'est pas incluse : mission achevée, capsule revenue sur Terre fin 2022, donc
       sans position actuelle à suivre dans un système solaire "en direct". */
    const SPACECRAFT_NAIF = { Voyager1: -31, Voyager2: -32, NewHorizons: -98 };
    const AU_KM = 1.495978707e8;

    /* Vrais modèles 3D NASA (CAO, format glTF), vérifiés un par un : existence, et surtout
       accessibilité CORS réelle depuis notre propre domaine (testé par requête, pas supposé).
       Lucy (NASA ne publie que ses instruments, pas la sonde entière) et BepiColombo (mission
       ESA/JAXA, absente du catalogue NASA Science) n'ont pas de source confirmée — elles gardent
       leur octaèdre stylisé plutôt qu'un modèle de remplacement improvisé. */
    const SPACECRAFT_MODEL = {
      Voyager1: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Voyager.glb",
      Voyager2: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Voyager.glb",
      NewHorizons: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/n/New_Horizons.glb",
      Parker: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/p/s/PSP.glb",
      EuropaClipper: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/c/clipper_spacecraft.glb",
      Juno: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/j/Juno.glb"
    };
    const gltfLoader = new GLTFLoader();

    /* Même principe que logOrbits, mais pour convertir une vraie distance héliocentrique (UA)
       en rayon de scène, calé sur les anchors Mercure/Neptune déjà utilisés pour les planètes —
       cohérent avec leur propre échelle compressée plutôt qu'une échelle linéaire séparée. */
    function auToSceneRadius(au) {
      const loAU = 0.387, hiAU = 30.069, loR = 12, hiR = 63;
      const t = (Math.log(Math.max(au, 0.05)) - Math.log(loAU)) / (Math.log(hiAU) - Math.log(loAU));
      return Math.min(Math.max(loR + t * (hiR - loR), 4), 92);
    }

    async function fetchHeliocentricKm(naifId) {
      const today = new Date().toISOString().slice(0, 10);
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const url = "/api/horizons?COMMAND='" + naifId + "'&EPHEM_TYPE='VECTORS'&CENTER='500@10'" +
        "&REF_PLANE='ECLIPTIC'&OUT_UNITS='KM-D'&START_TIME='" + today + "'&STOP_TIME='" + tomorrow + "'&STEP_SIZE='1d'&VEC_TABLE='1'";
      try {
        const r = await fetch(url);
        const j = await r.json();
        const m = /X\s*=\s*([\-0-9.Ee+]+)\s*Y\s*=\s*([\-0-9.Ee+]+)\s*Z\s*=\s*([\-0-9.Ee+]+)/.exec(j.result || "");
        if (!m) return null;
        return { x: parseFloat(m[1]), y: parseFloat(m[2]), z: parseFloat(m[3]) };
      } catch {
        return null;
      }
    }

    const MOON_PALETTE = {
      Lune: 0xcfc9bd, Phobos: 0x8a7d6e, Deimos: 0x8a7d6e,
      Io: 0xdccb6a, Europe: 0xd8cfc0, Ganymède: 0x9a8f7e, Callisto: 0x5e5346,
      Titan: 0xd9a86c, Encelade: 0xe8eef2, Mimas: 0xbcbcbc, Rhéa: 0xc9c9c9, Japet: 0x8f8070, Téthys: 0xcfcfcf, Dioné: 0xc3c3c3,
      Miranda: 0xa8a8a8, Ariel: 0xc7c7c7, Umbriel: 0x6b6b6b, Titania: 0x9c9c9c, Obéron: 0x8c8c8c,
      Triton: 0xd7e3ea
    };
    function moonColor(name) { return MOON_PALETTE[name] || 0x7a7a7a; }
    function logOrbits(list, rMin, rMax) {
      const ks = list.map(m => m.aKm);
      const lo = Math.log(Math.min(...ks)), hi = Math.log(Math.max(...ks));
      return list.map(m => ({ ...m, orbit: hi > lo ? rMin + (Math.log(m.aKm) - lo) / (hi - lo) * (rMax - rMin) : (rMin + rMax) / 2 }));
    }
    function fmtDist(km) {
      const s = km < 1000 ? km.toFixed(1).replace(".", ",") : Math.round(km).toLocaleString("fr-FR");
      return s + " M km";
    }
    function fmtPeriod(days) {
      if (Math.abs(days) < 1000) return Math.round(Math.abs(days)) + " jours";
      const years = Math.abs(days) / 365.25;
      return (years >= 10 ? Math.round(years) : years.toFixed(1)).toString().replace(".", ",") + " ans";
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, hero.clientWidth / Math.max(hero.clientHeight, 1), 0.05, 4000);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(hero.clientWidth, hero.clientHeight);
    renderer.setClearColor(0x05070f, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    /* Seuil relevé et intensité réduite : les surfaces blanches/dorées non texturées des sondes
       (bus, panneaux) partaient en bloom quasi plat sous l'éclairage direct du Soleil, effaçant
       leur détail réel au point de ressembler à un simple polygone plein. */
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(hero.clientWidth, hero.clientHeight), 0.4, 0.3, 0.85);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const texLoader = new THREE.TextureLoader();
    function loadTex(file, isColor) {
      const t = texLoader.load("textures/" + file);
      if (isColor && "colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }

    const milky = loadTex("2k_stars_milky_way.jpg", true);
    if ("mapping" in milky) milky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = milky;

    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 300 + Math.random() * 480;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      starPos[i * 3 + 2] = r * Math.cos(ph);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe8e3d4, size: 1.1, sizeAttenuation: true, transparent: true, opacity: 0.7 })));

    const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 48, 48), new THREE.MeshBasicMaterial({ map: loadTex("2k_sun.jpg", true) }));
    scene.add(sun);
    /* Intensité réduite (2,4 → 2,0) : sans atténuation par la distance (decay 0, volontaire pour
       que les planètes lointaines restent visibles), cette lumière s'applique à la même force
       partout — trop forte, elle aplatissait les grands panneaux non texturés des sondes en un
       unique ton surexposé, sans dégradé perceptible. */
    const sunLight = new THREE.PointLight(0xfff3d6, 2.0, 0, 0);
    scene.add(sunLight);
    const ambientLight = new THREE.AmbientLight(0x404868, 0.4);
    scene.add(ambientLight);
    let brightMode = false;
    function toggleBrightMode() {
      brightMode = !brightMode;
      ambientLight.intensity = brightMode ? 1.4 : 0.4;
      ambientLight.color.set(brightMode ? 0x9aa4c8 : 0x404868);
    }

    const PLANET_3D = [
      { elKey: "Mercure", tex: "2k_mercury.jpg", size: 0.9, orbit: 12, tilt: 0.03 },
      { elKey: "Venus", tex: "2k_venus_surface.jpg", atmosTex: "2k_venus_atmosphere.jpg", size: 1.4, orbit: 16, tilt: 0.05 },
      { elKey: "Terre", tex: "2k_earth_daymap.jpg", cloudsTex: "2k_earth_clouds.jpg", size: 1.5, orbit: 21, tilt: 0.41 },
      { elKey: "Mars", tex: "2k_mars.jpg", size: 1.1, orbit: 26, tilt: 0.44 },
      { elKey: "Jupiter", tex: "2k_jupiter.jpg", size: 3.6, orbit: 36, tilt: 0.05 },
      { elKey: "Saturne", tex: "2k_saturn.jpg", ringTex: "2k_saturn_ring_alpha.png", size: 3.1, orbit: 46, tilt: 0.47, ring: true },
      { elKey: "Uranus", tex: "2k_uranus.jpg", size: 2.1, orbit: 55, tilt: 1.71 },
      { elKey: "Neptune", tex: "2k_neptune.jpg", size: 2.0, orbit: 63, tilt: 0.49 }
    ];

    const planetPivots = []; // { elKey, pivot, mesh, size }
    /* Tracés de trajectoire, groupés par type pour le panneau "Calques" (chacun se masque
       indépendamment, comme les cases de NASA Eyes : Orbits, Trails...). */
    const planetOrbitLines = [];
    const moonOrbitLines = [];
    const spacecraftTrailLines = [];
    PLANET_3D.forEach(p => {
      const inclDeg = (EL3D[p.elKey] && EL3D[p.elKey][4]) || 0;
      const inclineGroup = new THREE.Object3D();
      inclineGroup.rotation.x = inclDeg * D;
      scene.add(inclineGroup);

      const pivot = new THREE.Object3D();
      inclineGroup.add(pivot);

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(p.size, 48, 48),
        new THREE.MeshStandardMaterial({ map: loadTex(p.tex, true), roughness: 0.9, metalness: 0.0 })
      );
      mesh.position.x = p.orbit;
      mesh.rotation.z = p.tilt;
      pivot.add(mesh);

      if (p.cloudsTex) {
        const clouds = new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.015, 48, 48),
          new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: loadTex(p.cloudsTex, false), transparent: true, depthWrite: false, roughness: 1 }));
        mesh.add(clouds);
      }
      if (p.atmosTex) {
        const atmos = new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.02, 32, 32),
          new THREE.MeshBasicMaterial({ map: loadTex(p.atmosTex, true), transparent: true, opacity: 0.55, depthWrite: false }));
        mesh.add(atmos);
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
      /* Couleur relevée (gris-bleu sombre → or du site) : à opacité égale avec les lunes et les
         sondes, elle se fondait presque dans le fond étoilé et restait la moins visible des trois. */
      const orbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(orbitPts),
        new THREE.LineBasicMaterial({ color: 0xd7b274, transparent: true, opacity: 0.55 }));
      inclineGroup.add(orbitLine);
      planetOrbitLines.push(orbitLine);

      /* Zone de clic agrandie et invisible : la planète seule (surtout les petites, Mercure,
         Mars...) est trop fine à viser précisément une fois dézoomée — un clic qui la manque
         de quelques pixels ne sélectionnait jamais rien. */
      const hitRadius = Math.max(p.size * 1.8, p.size + 0.8);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(hitRadius, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false }));
      mesh.add(hit);

      planetPivots.push({ elKey: p.elKey, pivot, mesh, hit, size: p.size, hitRadius });
    });
    function planetByKey(k) { return planetPivots.find(p => p.elKey === k); }

    /* ===== Registre unique de tout corps sélectionnable : Soleil, planètes, lunes, sondes ===== */
    const allBodies = {}; // key -> { mesh, kind, size, parentKey, real, moonGroup? }
    allBodies.Soleil = { mesh: sun, kind: "sun", size: 7 };
    planetPivots.forEach(pp => { allBodies[pp.elKey] = { mesh: pp.hit, kind: "planet", size: pp.size }; });

    /* ===== Systèmes de lunes : construits pour chaque planète qui en a, masqués par défaut ===== */
    const moonGroupByPlanet = {};
    Object.keys(MOONS).forEach(planetKey => {
      const pp = planetByKey(planetKey);
      if (!pp) return;
      const group = new THREE.Group();
      group.visible = false;
      pp.mesh.add(group);
      moonGroupByPlanet[planetKey] = group;

      /* La lune la plus proche doit orbiter nettement hors de la sphère de clic invisible de sa
         planète (hitRadius) : sinon, un clic sur cette lune retombe sur la planète, qui occupe
         le même volume — c'est exactement ce qui rendait Juno injouable près de Jupiter. */
      const scaled = logOrbits(MOONS[planetKey], Math.max(pp.size * 1.8, pp.hitRadius * 1.3), pp.size * 13);
      scaled.forEach(m => {
        const isMajor = !!m.radiusKm;
        const visSize = isMajor ? Math.max(Math.min(Math.pow(m.radiusKm, 0.4) * 0.065, pp.size * 0.9), 0.07) : 0.05;
        const moonPivot = new THREE.Object3D();
        moonPivot.rotation.y = Math.random() * Math.PI * 2; // phase initiale inconnue : approximation
        group.add(moonPivot);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(visSize, 0.16), 10, 10),
          new THREE.MeshBasicMaterial({ visible: false }));
        hit.position.x = m.orbit;
        moonPivot.add(hit);
        const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(visSize, isMajor ? 20 : 6, isMajor ? 20 : 6),
          new THREE.MeshStandardMaterial({ color: moonColor(m.name), roughness: 0.95 }));
        hit.add(moonMesh);

        const key = planetKey + ":" + m.name;
        allBodies[key] = { mesh: hit, kind: "moon", size: visSize, parentKey: planetKey,
          real: { label: m.name, distKm: m.aKm / 1e6, periodDays: m.periodDays, radiusKm: m.radiusKm, major: isMajor },
          pivot: moonPivot, periodDays: m.periodDays };

        /* Tracé d'orbite de la lune, coloré comme son disque — absent jusqu'ici : seules les
           sondes avaient une trajectoire visible. Chaque lune a la sienne, autour de sa planète. */
        const orbitPts = [];
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          orbitPts.push(new THREE.Vector3(Math.cos(a) * m.orbit, 0, Math.sin(a) * m.orbit));
        }
        const moonOrbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(orbitPts),
          new THREE.LineBasicMaterial({ color: moonColor(m.name), transparent: true, opacity: isMajor ? 0.4 : 0.22 }));
        group.add(moonOrbitLine);
        moonOrbitLines.push(moonOrbitLine);
      });
    });

    /* ===== Sondes spatiales : trajectoires simplifiées, non télémétrées en direct ===== */
    // Les inclinaisons ci-dessous sont choisies pour une lecture visuelle claire (plans croisés,
    // façon Eyes on the Solar System), pas recopiées d'éphémérides réelles — déjà signalé à l'écran.
    function tiltXZ(x, z, inclDeg) {
      const rad = inclDeg * D;
      return { x, y: z * Math.sin(rad), z: z * Math.cos(rad) };
    }
    const spacecraftGroup = new THREE.Group();
    scene.add(spacecraftGroup);
    SPACECRAFT.forEach(s => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: s.color || 0xd8c08a, roughness: 0.5, metalness: 0.4 }));
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.add(mesh);
      s.placeholderMesh = mesh; // remplacé par le vrai modèle NASA si son chargement réussit
      if (s.type === "moon") {
        const parentPivot = planetByKey(s.parent);
        const pivot = new THREE.Object3D();
        pivot.rotation.y = Math.random() * Math.PI * 2;
        parentPivot.mesh.add(pivot);
        hit.position.x = s.orbit;
        pivot.add(hit);
        allBodies[s.key] = { mesh: hit, kind: "spacecraft", size: 0.6, parentKey: s.parent, pivot, periodDays: s.periodDays, craft: s };
      } else {
        /* Chaque sonde "escaping"/"orbiting"/"trojan" a son propre pivot de position : elles
           partageaient auparavant un seul groupe (spacecraftGroup) dont updatePositions()
           réécrivait la position à chaque frame pour CHAQUE sonde tour à tour — en pratique,
           seule la dernière traitée (Lucy) gagnait, et les six autres, restées à (0,0,0) dans ce
           même groupe, se retrouvaient toutes rigidement calées sur sa position. C'est ce qui
           faisait apparaître, à côté de n'importe quelle sonde sélectionnée, la silhouette d'une
           autre (souvent plate et dorée) — ce n'était jamais un reste de l'octaèdre ni une pièce
           du modèle réel, mais une sonde entièrement différente, superposée au même point. */
        const posPivot = new THREE.Object3D();
        spacecraftGroup.add(posPivot);
        posPivot.add(hit);
        s.posPivot = posPivot;
        allBodies[s.key] = { mesh: hit, kind: "spacecraft", size: 0.6, craft: s };
        // Tracé de trajectoire, incliné comme le déplacement réel de la sonde (voir plus haut).
        if (s.type === "orbiting") {
          const pts = [];
          for (let i = 0; i <= 96; i++) {
            const a = (i / 96) * Math.PI * 2;
            const p = tiltXZ(Math.cos(a) * s.orbit, Math.sin(a) * s.orbit, s.incl);
            pts.push(new THREE.Vector3(p.x, p.y, p.z));
          }
          const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: s.color, transparent: true, opacity: 0.45 }));
          scene.add(line);
          spacecraftTrailLines.push(line);
        } else if (s.type === "trojan") {
          const orbit = planetByKey("Jupiter").mesh.position.x;
          const pts = [];
          for (let i = 0; i <= 96; i++) {
            const a = (i / 96) * Math.PI * 2;
            const p = tiltXZ(Math.cos(a) * orbit, Math.sin(a) * orbit, s.incl);
            pts.push(new THREE.Vector3(p.x, p.y, p.z));
          }
          const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: s.color, transparent: true, opacity: 0.4 }));
          scene.add(line);
          spacecraftTrailLines.push(line);
        } else if (s.type === "escaping") {
          const a = s.angleDeg * D;
          const near = tiltXZ(Math.cos(a) * 5, Math.sin(a) * 5, s.incl);
          const far = tiltXZ(Math.cos(a) * 95, Math.sin(a) * 95, s.incl);
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(near.x, near.y, near.z), new THREE.Vector3(far.x, far.y, far.z)
          ]), new THREE.LineBasicMaterial({ color: s.color, transparent: true, opacity: 0.35 }));
          scene.add(line);
          spacecraftTrailLines.push(line);
          s.trailLine = line; // reconstruite avec l'angle réel une fois la position Horizons reçue
        }
      }
    });

    /* ===== Vraie apparence 3D des sondes, via les modèles CAO officiels NASA (glTF) =====
       Un seul relevé par session : ces fichiers ne changent pas, inutile de les recharger.
       Échec (réseau, fichier déplacé) : la sonde garde silencieusement son octaèdre stylisé,
       jamais d'erreur visible pour l'utilisateur. La taille d'affichage dans la scène reste
       volontairement exagérée et uniforme entre sondes (même esprit que les planètes, dont la
       taille affichée n'est pas non plus à l'échelle de leur distance) ; la vraie dimension
       mesurée sur le modèle sert, elle, au comparateur de tailles et à la fiche de la sonde. */
    const DISPLAY_SIZE = 1.1;
    SPACECRAFT.forEach(s => {
      const url = SPACECRAFT_MODEL[s.key];
      if (!url) return;
      gltfLoader.load(url, (gltf) => {
        const model = gltf.scene;
        /* Voyager.glb, New_Horizons.glb et Juno.glb contiennent chacun une maille "_root" :
           un repère englobant laissé par l'outil d'export de NASA (quelques sommets à peine,
           dimensionné sur tout le modèle), jamais destiné à être visible — c'est lui, pas une
           vraie pièce de la sonde, qui apparaissait comme un losange plat identique d'une sonde
           à l'autre. Confirmé en inspectant chaque modèle un par un : absent de PSP.glb et de
           clipper_spacecraft.glb, qui n'ont donc pas ce problème. */
        const stray = [];
        model.traverse(o => { if (o.isMesh && o.name === "_root") stray.push(o); });
        stray.forEach(o => {
          const parent = o.parent;
          if (!parent) return;
          /* Si "_root" porte lui-même de vrais enfants (hiérarchie d'export où le repère
             englobant sert aussi de nœud racine), on les ressort d'abord vers son propre
             parent, en gardant leur transform monde intacte — sinon les retirer avec lui
             aurait effacé toute la géométrie réelle (cas rencontré en test : le modèle
             disparaissait entièrement). */
          [...o.children].forEach(child => parent.attach(child));
          parent.remove(o);
        });

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const realLengthM = Math.max(size.x, size.y, size.z);
        if (!realLengthM || !isFinite(realLengthM)) return;
        model.position.sub(center);
        const wrapper = new THREE.Group();
        wrapper.add(model);
        const scale = DISPLAY_SIZE / realLengthM;
        wrapper.scale.setScalar(scale);

        const b = allBodies[s.key];
        if (b && b.mesh) {
          if (s.placeholderMesh) s.placeholderMesh.visible = false;
          b.mesh.add(wrapper);
          /* La sphère de clic invisible (rayon fixe 0.9) ne couvrait pas forcément toute
             l'étendue réelle du modèle une fois chargé — certaines sondes (Juno, de forme large
             et plate) dépassaient de cette zone cliquable sur leurs bords, les rendant
             sélectionnables seulement en leur centre, voire pas du tout. Rayon recalculé sur la
             vraie diagonale du modèle affiché, avec une marge. */
          const diag = Math.sqrt(size.x ** 2 + size.y ** 2 + size.z ** 2) * scale;
          const neededRadius = diag / 2 + 0.15;
          if (neededRadius > b.mesh.geometry.parameters.radius) {
            b.mesh.geometry.dispose();
            b.mesh.geometry = new THREE.SphereGeometry(neededRadius, 10, 10);
          }
        }
        s.realLengthM = realLengthM;
        s.hasRealModel = true;
        if (focusKey === s.key) renderInfo(s.key); // affiche la longueur réelle si la fiche est déjà ouverte
        addSpacecraftToComparator(s);
      }, undefined, () => { /* échec silencieux : le placeholder reste en place */ });
    });

    /* ===== Positions réelles JPL Horizons pour les sondes interstellaires, via le proxy serveur
       (functions/api/horizons.js) qui contourne le blocage CORS. Un seul relevé par chargement :
       sur des distances de dizaines d'UA, le déplacement en quelques minutes de session est
       imperceptible, donc une position figée au chargement reste fidèle. En cas d'échec (réseau,
       Horizons indisponible), la sonde garde silencieusement son estimation illustrative
       précédente — jamais d'erreur visible pour l'utilisateur. */
    SPACECRAFT.forEach(s => {
      const naifId = SPACECRAFT_NAIF[s.key];
      if (!naifId) return;
      fetchHeliocentricKm(naifId).then(v => {
        if (!v) return;
        const auDist = Math.hypot(v.x, v.y, v.z) / AU_KM;
        const angleDeg = Math.atan2(v.y, v.x) / D;
        const inclDeg = Math.atan2(v.z, Math.hypot(v.x, v.y)) / D;
        const yearsSinceRef = (nowJD() - JD_REF) / 365.25;
        s.distAU = auDist - s.auPerYear * yearsSinceRef;
        s.angleDeg = angleDeg;
        s.incl = inclDeg;
        s.realPosition = true;
        if (s.trailLine) {
          const a = s.angleDeg * D;
          const near = tiltXZ(Math.cos(a) * 5, Math.sin(a) * 5, s.incl);
          const far = tiltXZ(Math.cos(a) * 95, Math.sin(a) * 95, s.incl);
          s.trailLine.geometry.dispose();
          s.trailLine.geometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(near.x, near.y, near.z), new THREE.Vector3(far.x, far.y, far.z)
          ]);
        }
        if (focusKey === s.key) renderInfo(s.key); // rafraîchit la mention "position réelle" si déjà affichée
      });
    });

    /* ===== Mise à jour des positions, pilotée par l'horloge simulée ===== */
    function updatePositions() {
      planetPivots.forEach(pp => { pp.pivot.rotation.y = angleAt(pp.elKey, simJD); });
      Object.values(allBodies).forEach(b => {
        if ((b.kind === "moon" || b.kind === "spacecraft") && b.pivot && b.periodDays) {
          b.pivot.rotation.y = ((simJD / b.periodDays) % 1) * Math.PI * 2;
        }
      });
      SPACECRAFT.forEach(s => {
        const b = allBodies[s.key];
        if (s.type === "escaping") {
          const years = (simJD - JD_REF) / 365.25;
          const dist = Math.max(s.distAU + s.auPerYear * years, 5);
          const r = auToSceneRadius(dist);
          const a = s.angleDeg * D;
          const p = tiltXZ(Math.cos(a) * r, Math.sin(a) * r, s.incl);
          s.posPivot.position.set(p.x, p.y, p.z);
        } else if (s.type === "orbiting") {
          const a = ((simJD / s.periodDays) % 1) * Math.PI * 2;
          const p = tiltXZ(Math.cos(a) * s.orbit, Math.sin(a) * s.orbit, s.incl);
          s.posPivot.position.set(p.x, p.y, p.z);
        } else if (s.type === "trojan") {
          const a = angleAt("Jupiter", simJD) + 60 * D;
          const orbit = planetByKey("Jupiter").mesh.position.x;
          const p = tiltXZ(Math.cos(a) * orbit, Math.sin(a) * orbit, s.incl);
          s.posPivot.position.set(p.x, p.y, p.z);
        }
      });
    }

    /* ===== Étiquettes + panneau d'info + menu latéral ===== */
    const labelLayer = document.createElement("div");
    labelLayer.className = "planet-labels";
    hero.appendChild(labelLayer);

    function bodyLabelText(key, b) {
      if (key === "Soleil") return { name: "Soleil", sub: "" };
      if (b.kind === "planet") { const r = REAL[key]; return { name: r.label, sub: fmtDist(r.distKm) }; }
      if (b.kind === "moon") return { name: b.real.label, sub: b.real.major ? fmtDist(b.real.distKm) : "" };
      if (b.kind === "spacecraft") return { name: b.craft.name, sub: "" };
      return { name: key, sub: "" };
    }
    const persistentLabelKeys = new Set(["Soleil", ...planetPivots.map(p => p.elKey), ...SPACECRAFT.map(s => s.key)]);
    Object.keys(MOONS).forEach(pk => { MOONS[pk].forEach(m => { if (m.radiusKm) persistentLabelKeys.add(pk + ":" + m.name); }); });

    const labelEls = {};
    Object.keys(allBodies).forEach(key => {
      const b = allBodies[key];
      const t = bodyLabelText(key, b);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "planet-label" + (b.kind === "moon" ? " is-moon" : "") + (b.kind === "spacecraft" ? " is-craft" : "");
      el.innerHTML = '<span class="planet-label-name">' + t.name + "</span>" + (t.sub ? '<span class="planet-label-dist">' + t.sub + "</span>" : "");
      el.addEventListener("click", (e) => { e.stopPropagation(); selectBody(key); });
      el.style.display = "none";
      labelLayer.appendChild(el);
      labelEls[key] = el;
    });

    const infoPanel = document.createElement("div");
    infoPanel.className = "hero-info";
    hero.appendChild(infoPanel);

    /* Panneau "À propos" : décrit la scène elle-même, pas un corps précis */
    const aboutPanel = document.createElement("div");
    aboutPanel.className = "hero-about";
    aboutPanel.innerHTML =
      '<button type="button" class="hero-info-close">✕</button>' +
      '<div class="hero-about-inner">' +
      '<h4>Système solaire 3D</h4>' +
      '<p>Positions réelles du jour (éphémérides képlériennes), textures NASA / Solar System Scope. Cliquez une planète, une lune ou une sonde pour ses détails ; la barre du bas pilote le temps simulé.</p>' +
      '<ul class="hero-about-legend">' +
        '<li><span class="hero-about-swatch" style="color:var(--gold)"></span>Planètes et lunes</li>' +
        '<li><span class="hero-about-swatch" style="color:var(--amber)"></span>Sondes spatiales</li>' +
        '<li><span class="hero-about-swatch line" style="color:var(--line)"></span>Orbites des planètes et des lunes</li>' +
        '<li><span class="hero-about-swatch line" style="color:var(--amber)"></span>Trajectoires des sondes (illustratives)</li>' +
      '</ul>' +
      '<p class="hero-info-note">Trajectoires des sondes simplifiées, à titre illustratif : non télémétrées en direct.</p>' +
      '</div>';
    hero.appendChild(aboutPanel);
    aboutPanel.querySelector(".hero-info-close").addEventListener("click", () => aboutPanel.classList.remove("visible"));

    const CAM_MODES = [["nearby", "◎", "Proche"], ["system", "○", "Système"], ["follow", "⟳", "Suivre"]];
    function renderInfo(key) {
      if (!key) { infoPanel.classList.remove("visible"); return; }
      const b = allBodies[key];
      const collapsed = infoPanel.classList.contains("is-collapsed");
      let html = '<div class="hero-info-head"><button type="button" class="hero-info-collapse" title="Replier / déplier">' + (collapsed ? "»" : "«") + '</button><div class="hero-cam-modes">' +
        CAM_MODES.map(([m, icon, label]) => '<button type="button" class="cam-btn' + (cameraMode === m ? " is-active" : "") + '" data-cam="' + m + '" title="' + label + '"><span class="cam-btn-icon">' + icon + '</span><span class="cam-btn-label">' + label + "</span></button>").join("") +
        '</div><button type="button" class="hero-info-close" title="Fermer">✕</button></div>';
      if (key === "Soleil") {
        const r = REAL.Soleil;
        html += '<h4>Soleil</h4><p class="hero-info-sub">☉ Étoile</p><p>' + r.desc + "</p>" +
          '<ul><li><span>Diamètre</span><strong>' + Math.round(r.diameterKm).toLocaleString("fr-FR") + " km</strong></li></ul>";
      } else if (b.kind === "planet") {
        const r = REAL[key];
        const earthD = REAL.Terre.diameterKm;
        const ratio = (r.diameterKm / earthD);
        html += "<h4>" + r.label + "</h4><p class=\"hero-info-sub\">🪐 Planète</p><p>" + r.desc + "</p><ul>" +
          '<li><span>Diamètre</span><strong>' + Math.round(r.diameterKm).toLocaleString("fr-FR") + " km (" + ratio.toFixed(2).replace(".", ",") + "× la Terre)</strong></li>" +
          '<li><span>Distance au Soleil</span><strong>' + fmtDist(r.distKm) + " (" + r.au.toString().replace(".", ",") + " UA)</strong></li>" +
          '<li><span>Période orbitale</span><strong>' + fmtPeriod(r.periodDays) + "</strong></li>" +
          '<li><span>Lunes connues</span><strong>' + r.moons + "</strong></li></ul>" +
          (MOONS[key] ? '<p class="hero-info-note">' + MOONS[key].length + " lunes nommées affichées ci-contre, à l'échelle logarithmique.</p>" : "");
      } else if (b.kind === "moon") {
        const parentLabel = REAL[b.parentKey].label, mr = b.real;
        const parentD = REAL[b.parentKey].diameterKm;
        const sizeLine = (mr.radiusKm && parentD) ?
          '<li><span>Diamètre</span><strong>' + Math.round(mr.radiusKm * 2) + " km (" + ((mr.radiusKm * 2 / parentD) * 100).toFixed(1).replace(".", ",") + " % de " + parentLabel + ")</strong></li>" :
          (mr.radiusKm ? '<li><span>Rayon moyen</span><strong>' + Math.round(mr.radiusKm) + " km</strong></li>" : "");
        html += "<h4>" + mr.label + "</h4><p class=\"hero-info-sub\">☾ Lune de " + parentLabel + "</p><p>" + moonDescFor(mr.label, parentLabel) + "</p><ul>" +
          '<li><span>Distance à ' + parentLabel + "</span><strong>" + fmtDist(mr.distKm) + "</strong></li>" +
          '<li><span>Période orbitale</span><strong>' + fmtPeriod(mr.periodDays) + (mr.periodDays < 0 ? " (rétrograde)" : "") + "</strong></li>" +
          sizeLine + "</ul>";
      } else if (b.kind === "spacecraft") {
        const c = b.craft;
        const posNote = c.realPosition ?
          '<p class="hero-info-note">Position réelle récupérée de JPL Horizons au chargement de la page (distance et direction réelles ; la trajectoire au-delà reste une projection illustrative).</p>' :
          '<p class="hero-info-note">Position et trajectoire simplifiées, à titre illustratif — trop elliptiques/inclinées pour qu\'un relevé Horizons ponctuel les rende plus fidèles qu\'une approximation.</p>';
        const modelLine = c.hasRealModel ?
          "<ul><li><span>Longueur (boîte englobante réelle)</span><strong>" + fmtSizeM(c.realLengthM) + "</strong></li></ul>" +
          '<p class="hero-info-note">Apparence et dimension réelles : modèle 3D officiel NASA (données CAO), chargé au démarrage.</p>' : "";
        html += "<h4>" + c.name + "</h4><p class=\"hero-info-sub\">🛰 Sonde · Lancement : " + c.launch + "</p><p>" + c.desc + "</p>" + modelLine + posNote;
      }
      infoPanel.innerHTML = html;
      infoPanel.classList.add("visible");
      infoPanel.querySelector(".hero-info-close").addEventListener("click", () => selectBody(null));
      infoPanel.querySelector(".hero-info-collapse").addEventListener("click", (e) => {
        infoPanel.classList.toggle("is-collapsed");
        e.currentTarget.textContent = infoPanel.classList.contains("is-collapsed") ? "»" : "«";
      });
      infoPanel.querySelectorAll(".cam-btn").forEach(btn => btn.addEventListener("click", () => setCameraMode(btn.dataset.cam)));
    }

    let focusKey = null;
    let activeMoonGroupKey = null;
    let cameraMode = "nearby"; // "nearby" | "system" | "follow" — façon Eyes on the Solar System
    function setMoonGroupVisible(planetKey, visible) {
      const g = moonGroupByPlanet[planetKey];
      if (g) g.visible = visible;
    }
    /* Rayon de caméra par défaut selon le mode courant et le corps visé. */
    function nearbyRadiusFor(key) {
      if (key === "Soleil") return 20;
      const b = allBodies[key];
      if (!b) return 95;
      if (b.kind === "planet") return Math.max(b.size * 8, 12);
      if (b.kind === "moon") return Math.max(b.size * 10, 2.5);
      if (b.kind === "spacecraft") return 4;
      return 20;
    }
    function followRadiusFor(key) {
      if (key === "Soleil") return 55;
      const b = allBodies[key];
      if (!b) return 95;
      if (b.kind === "planet") return Math.max(b.size * 20, 30);
      if (b.kind === "moon") return Math.max(b.size * 40, 15);
      if (b.kind === "spacecraft") return 20;
      return 60;
    }
    function applyCameraMode() {
      if (!focusKey) { radius = 95; return; }
      if (cameraMode === "system") radius = 95;
      else if (cameraMode === "follow") radius = followRadiusFor(focusKey);
      else radius = nearbyRadiusFor(focusKey);
    }
    function setCameraMode(mode) {
      cameraMode = mode;
      applyCameraMode();
      if (focusKey) renderInfo(focusKey);
    }
    /* Ralentit l'horloge si nécessaire pour qu'un corps à période très courte (lunes internes,
       Phobos...) ne fasse pas tourner la caméra sur elle-même à pleine vitesse. Ne ralentit
       jamais plus qu'il ne faut, et n'accélère jamais. */
    function stabilizeRateFor(key) {
      const b = allBodies[key];
      /* Pour une lune, la période réelle vit dans b.real.periodDays, pas b.periodDays : une
         sélection directe d'une lune rapide (Métis, Phobos...) ne déclenchait donc jamais ce
         ralentissement, contrairement à la sélection de sa planète — le vrai bug qui restait. */
      let period = b && b.kind === "moon" && b.real && b.real.periodDays ? Math.abs(b.real.periodDays) :
        (b && b.periodDays ? Math.abs(b.periodDays) : null);
      /* Sélectionner une planète révèle ses lunes nommées juste à côté d'elle : si l'une d'elles
         a une période bien plus courte que la planète (Phobos autour de Mars, Métis autour de
         Jupiter...), c'est elle qui tournoiera visiblement très vite si on ne la prend pas en
         compte — la planète elle-même, à la période de des centaines de jours, ne déclencherait
         jamais de ralentissement. */
      if (b && b.kind === "planet" && MOONS[key] && MOONS[key].length) {
        const minMoonPeriod = Math.min(...MOONS[key].map(m => Math.abs(m.periodDays)));
        period = period ? Math.min(period, minMoonPeriod) : minMoonPeriod;
      }
      if (!period) return;
      const sign = RATE_LADDER[rateIdx] < 0 ? -1 : 1;
      const cap = period * 0.4; // au plus une révolution toutes les 2,5 s
      const magnitudes = [0.05, 0.5, 2, 20, 200, 2000, 20000];
      let chosen = magnitudes[0];
      magnitudes.forEach(m => { if (m <= cap) chosen = m; });
      const newIdx = RATE_LADDER.indexOf(chosen * sign);
      if (newIdx !== -1 && Math.abs(RATE_LADDER[newIdx]) < Math.abs(RATE_LADDER[rateIdx])) {
        rateIdx = newIdx;
        refreshTimebar();
      }
    }
    function selectBody(key) {
      if (activeMoonGroupKey && activeMoonGroupKey !== key) {
        const stillRelevant = key && allBodies[key] && (allBodies[key].parentKey === activeMoonGroupKey || key === activeMoonGroupKey);
        if (!stillRelevant) { setMoonGroupVisible(activeMoonGroupKey, false); activeMoonGroupKey = null; }
      }
      const previousKey = focusKey;
      focusKey = key;
      renderInfo(key);
      updateMenuSelection(key);
      if (key === null) { cameraMode = "nearby"; radius = 95; return; }
      const b = allBodies[key];
      if (key !== "Soleil" && b) {
        if (b.kind === "planet" && moonGroupByPlanet[key]) { setMoonGroupVisible(key, true); activeMoonGroupKey = key; }
        else if (b.kind === "moon" && b.parentKey !== activeMoonGroupKey) { setMoonGroupVisible(b.parentKey, true); activeMoonGroupKey = b.parentKey; }
      }
      /* Choisir un nouveau corps doit toujours en offrir une vue rapprochée : si le mode caméra
         restait sur "Système" (ou "Suivre") d'une sélection précédente, le prochain corps —
         une petite lune, par exemple — s'affichait minuscule et impossible à zoomer dessus
         (zoomBounds restait calé sur l'échelle du système entier). Seul un re-clic sur le corps
         déjà sélectionné garde le mode choisi. */
      if (key !== previousKey) cameraMode = "nearby";
      stabilizeRateFor(key);
      applyCameraMode();
    }

    let radius = 95, theta = 0.9, phi = 1.15;
    let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
    const focusTarget = new THREE.Vector3();
    function currentTarget() {
      if (cameraMode === "system" || !focusKey || focusKey === "Soleil") return focusTarget.set(0, 0, 0);
      const b = allBodies[focusKey];
      if (b) b.mesh.getWorldPosition(focusTarget); else focusTarget.set(0, 0, 0);
      return focusTarget;
    }
    function zoomBounds() {
      if (cameraMode === "system" || !focusKey) return { min: 28, max: 220 };
      if (focusKey === "Soleil") return { min: 10, max: 120 };
      const b = allBodies[focusKey];
      if (!b) return { min: 28, max: 220 };
      if (cameraMode === "follow") return { min: Math.max(b.size * 6, 18), max: Math.max(b.size * 80, 100) };
      if (b.kind === "moon") return { min: 2.2, max: Math.max(b.size * 60, 20) };
      if (b.kind === "spacecraft") return { min: 2, max: 30 };
      return { min: Math.max(b.size * 1.8, 2), max: Math.max(b.size * 45, 20) };
    }
    function updateCamera() {
      const t = currentTarget();
      camera.position.set(t.x + radius * Math.sin(phi) * Math.cos(theta), t.y + radius * Math.cos(phi), t.z + radius * Math.sin(phi) * Math.sin(theta));
      camera.lookAt(t);
    }

    document.getElementById("hero-enter")?.addEventListener("click", () => { hero.classList.add("revealed"); });

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    function pickAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const entries = Object.entries(allBodies).filter(([k, b]) => b.kind !== "moon" || moonGroupByPlanet[b.parentKey]?.visible);
      const hits = raycaster.intersectObjects(entries.map(([, b]) => b.mesh), false);
      if (hits.length) {
        const found = entries.find(([, b]) => b.mesh === hits[0].object);
        if (found) selectBody(found[0]);
      }
    }
    canvas.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; lastY = e.clientY; downX = e.clientX; downY = e.clientY; });
    window.addEventListener("pointerup", e => {
      /* Un vrai clic bouge rarement de 0px, surtout au trackpad : un seuil de 6px traitait la
         plupart des clics comme des glissés de rotation, et un clic direct sur une planète ou
         une lune (par opposition à un clic sur son étiquette) ne sélectionnait jamais rien. */
      if (dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < 14 && hero.classList.contains("revealed")) pickAt(e.clientX, e.clientY);
      dragging = false;
    });
    window.addEventListener("pointermove", e => {
      if (!dragging) return;
      theta -= (e.clientX - lastX) * 0.009;
      phi = Math.min(Math.max(phi - (e.clientY - lastY) * 0.005, 0.3), Math.PI - 0.3);
      lastX = e.clientX; lastY = e.clientY;
    });
    /* Molette/trackpad pour zoomer, sans modificateur : la page d'accueil est fixée à 100vh sans
       rien en dessous à faire défiler (depuis la séparation accueil/atelier), donc rien n'entre
       plus en conflit avec ce geste — l'exigence Ctrl/Cmd n'avait plus de raison d'être. */
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const { min, max } = zoomBounds();
      radius = Math.min(Math.max(radius + e.deltaY * 0.08, min), max);
    }, { passive: false });
    window.addEventListener("resize", () => {
      camera.aspect = hero.clientWidth / Math.max(hero.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(hero.clientWidth, hero.clientHeight);
      composer.setSize(hero.clientWidth, hero.clientHeight);
    });

    const labelPos = new THREE.Vector3();
    const labelOffsets = {}; // key -> { dx, dy } : décalage anti-chevauchement, amorti dans le temps
    function labelBoxSize(key) {
      const nameLen = (labelEls[key].querySelector(".planet-label-name")?.textContent || "").length;
      const distEl = labelEls[key].querySelector(".planet-label-dist");
      const distLen = distEl ? distEl.textContent.length + 2 : 0;
      const w = Math.max(36, (nameLen + distLen) * 5.6 + 18);
      return { w, h: 15 };
    }
    function updateLabels() {
      const w = hero.clientWidth, h = hero.clientHeight;
      const visible = [];
      Object.keys(allBodies).forEach(key => {
        const b = allBodies[key], el = labelEls[key];
        const isMoonHidden = b.kind === "moon" && !moonGroupByPlanet[b.parentKey]?.visible;
        const isCraftMoonHidden = b.kind === "spacecraft" && b.parentKey && !moonGroupByPlanet[b.parentKey]?.visible;
        if (isMoonHidden || isCraftMoonHidden) { el.style.display = "none"; return; }
        if (!persistentLabelKeys.has(key) && focusKey !== key) { el.style.display = "none"; return; }
        /* Sur petit écran, les 8 étiquettes de sondes affichées en permanence (souvent de longs
           noms) se chevauchent en permanence faute de place — on ne les garde que si c'est
           justement la sonde qu'on regarde. Les planètes restent toujours visibles. */
        if (w < 480 && b.kind === "spacecraft" && key !== focusKey) { el.style.display = "none"; return; }
        /* Zoomé de près ("Proche") sur une sonde précise, les autres sondes — dispersées à des
           positions simplifiées, non télémétrées — peuvent se retrouver coïncidentellement dans
           le même axe de vue et s'afficher au même point écran, sans être réellement proches :
           ça n'ajoute que de la confusion. On les masque tant que ce n'est pas elles qu'on regarde. */
        if (b.kind === "spacecraft" && key !== focusKey && cameraMode === "nearby" && allBodies[focusKey]?.kind === "spacecraft") {
          el.style.display = "none"; return;
        }
        b.mesh.getWorldPosition(labelPos);
        labelPos.project(camera);
        if (labelPos.z > 1 || labelPos.z < -1) { el.style.display = "none"; return; }
        el.style.display = "";
        const x = (labelPos.x * 0.5 + 0.5) * w, y = (1 - (labelPos.y * 0.5 + 0.5)) * h;
        const size = labelBoxSize(key);
        const off = labelOffsets[key] || (labelOffsets[key] = { dx: 0, dy: 0 });
        visible.push({ key, el, x, y, dx: off.dx, dy: off.dy, w: size.w, h: size.h, off });
      });

      /* Anti-chevauchement : les étiquettes se repoussent légèrement quand leurs boîtes se
         recouvrent à l'écran (fréquent près du Soleil, où Mercure/Vénus/Terre/sondes se superposent). */
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 0; i < visible.length; i++) {
          for (let j = i + 1; j < visible.length; j++) {
            const a = visible[i], c = visible[j];
            const ax = a.x + a.dx, ay = a.y + a.dy - a.h * 0.75;
            const cx = c.x + c.dx, cy = c.y + c.dy - c.h * 0.75;
            const overlapX = (a.w + c.w) / 2 - Math.abs(ax - cx);
            const overlapY = (a.h + c.h) / 2 - Math.abs(ay - cy);
            if (overlapX > 0 && overlapY > 0) {
              /* Poussée proportionnelle au recouvrement réel (pas plafonnée à une valeur minuscule) :
                 des libellés plusieurs fois plus longs que le recouvrement vertical doivent pouvoir
                 s'écarter complètement, pas seulement de quelques pixels. */
              const hPush = Math.min(overlapX * 0.5 + 2, 60);
              const vPush = Math.min(overlapY, 18) * 0.5 + 1;
              if (ax <= cx) { a.dx -= hPush; c.dx += hPush; }
              else { a.dx += hPush; c.dx -= hPush; }
              if (ay <= cy) { a.dy -= vPush; c.dy += vPush; }
              else { a.dy += vPush; c.dy -= vPush; }
            }
          }
        }
      }
      visible.forEach(v => {
        v.dx = Math.max(-90, Math.min(90, v.dx));
        v.dy = Math.max(-110, Math.min(20, v.dy));
        v.off.dx += (v.dx - v.off.dx) * 0.35;
        v.off.dy += (v.dy - v.off.dy) * 0.35;
        /* L'étiquette est centrée horizontalement sur son point (translate -50%) : sans ce
           garde-fou, sur un écran étroit (mobile), son texte dépasse du cadre visible — surtout
           en vue d'ensemble, où plusieurs corps/sondes s'alignent près du bord gauche. */
        const margin = 6;
        const minX = v.w / 2 + margin, maxX = w - v.w / 2 - margin;
        const finalX = Math.max(minX, Math.min(maxX, v.x + v.off.dx));
        const finalY = Math.max(v.h * 1.35 + margin, Math.min(h - margin, v.y + v.off.dy));
        v.el.style.transform = "translate(" + finalX.toFixed(1) + "px, " + finalY.toFixed(1) + "px) translate(-50%, -135%)";
      });
    }

    /* ===== Menu plein écran façon "Menu" de NASA Eyes on the Solar System ===== */
    function foldAccents(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }

    const menuToggle = document.createElement("button");
    menuToggle.type = "button";
    menuToggle.className = "hero-menu-toggle";
    menuToggle.innerHTML = "☰ Explorer";
    hero.appendChild(menuToggle);

    const menuPanel = document.createElement("div");
    menuPanel.className = "hero-menu";

    const systemItems = ['<button type="button" class="hero-menu-item" data-select="Soleil">☉ Soleil</button>'];
    planetPivots.forEach(pp => {
      systemItems.push('<button type="button" class="hero-menu-item" data-select="' + pp.elKey + '">' + REAL[pp.elKey].label + "</button>");
    });

    const moonItems = [];
    planetPivots.forEach(pp => {
      if (!MOONS[pp.elKey]) return;
      MOONS[pp.elKey].forEach(m => {
        moonItems.push('<button type="button" class="hero-menu-item" data-select="' + pp.elKey + ":" + m.name + '">' + m.name +
          '<span class="hero-menu-item-sub">' + REAL[pp.elKey].label + "</span></button>");
      });
    });

    const craftItems = SPACECRAFT.map(s =>
      '<button type="button" class="hero-menu-item" data-select="' + s.key + '">' + s.name + "</button>");

    function col(title, items, countLabel) {
      return '<div class="hero-menu-col">' +
        "<h3>" + title + "</h3>" +
        '<div class="hero-menu-col-list">' + items.join("") + "</div>" +
        '<div class="hero-menu-col-footer">' + countLabel + "</div></div>";
    }
    const compareItems = ['<button type="button" class="hero-menu-item" id="menu-open-compare">⇄ Comparer deux objets</button>'];

    menuPanel.innerHTML =
      '<div class="hero-menu-overlay-head">' +
        '<div class="hero-menu-brand">☉ Almageste — Explorer</div>' +
        '<div class="hero-menu-search"><input type="search" id="menu-search" placeholder="Rechercher une planète, une lune, une sonde…" autocomplete="off"></div>' +
        '<button type="button" class="hero-menu-close" title="Fermer">✕</button>' +
      "</div>" +
      '<div class="hero-menu-columns">' +
        col("Système solaire", systemItems, systemItems.length + " corps") +
        col("Lunes", moonItems, moonItems.length + " lunes nommées") +
        col("Sondes spatiales", craftItems, craftItems.length + " sondes") +
        col("Comparer", compareItems, "tailles réelles") +
      "</div>";
    hero.appendChild(menuPanel);

    /* ===== Comparateur de tailles, façon "Compare Size" de NASA Eyes =====
       Limité au Soleil, aux planètes et aux lunes majeures mesurées : seuls corps dont on a un
       diamètre réel unique et fiable. Les sondes n'y figurent pas — contrairement aux modèles 3D
       complets de NASA Eyes, nous n'avons pas de dimension globale unique et vérifiée pour
       chacune (antennes, panneaux et mâts déployés dans des directions différentes rendent une
       seule longueur peu significative) ; afficher un chiffre inventé serait moins honnête que
       de laisser cette comparaison aux seuls corps célestes. */
    /* sizeM : dimension de référence en mètres, pour comparer corps célestes et sondes sur une
       même échelle cohérente. statLabel distingue "Diamètre" (corps célestes) de "Longueur"
       (sondes, mesurée sur leur vraie boîte englobante 3D une fois leur modèle chargé). */
    const COMPARE_ITEMS = [{ key: "Soleil", label: "Soleil", group: "Soleil", sizeM: REAL.Soleil.diameterKm * 1000, statLabel: "Diamètre" }];
    planetPivots.forEach(pp => {
      const r = REAL[pp.elKey];
      COMPARE_ITEMS.push({ key: pp.elKey, label: r.label, group: "Planètes", sizeM: r.diameterKm * 1000, statLabel: "Diamètre" });
    });
    planetPivots.forEach(pp => {
      if (!MOONS[pp.elKey]) return;
      MOONS[pp.elKey].forEach(m => {
        if (!m.radiusKm) return;
        COMPARE_ITEMS.push({ key: pp.elKey + ":" + m.name, label: m.name, group: "Lunes", sub: REAL[pp.elKey].label, sizeM: m.radiusKm * 2 * 1000, statLabel: "Diamètre" });
      });
    });
    function fmtNum(n, d) { return n.toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
    function fmtSizeM(m) { return m >= 1000 ? fmtNum(m / 1000) + " km" : fmtNum(m, 1) + " m"; }

    const comparePanel = document.createElement("div");
    comparePanel.className = "hero-compare";
    function buildCompareOptions() {
      const groups = {};
      COMPARE_ITEMS.forEach((it, i) => { (groups[it.group] = groups[it.group] || []).push({ ...it, i }); });
      return Object.keys(groups).map(g =>
        "<optgroup label=\"" + g + "\">" +
        groups[g].map(it => '<option value="' + it.i + '">' + it.label + (it.sub ? " (" + it.sub + ")" : "") + "</option>").join("") +
        "</optgroup>").join("");
    }
    comparePanel.innerHTML =
      '<button type="button" class="hero-info-close">✕</button>' +
      '<div class="hero-about-inner">' +
      "<h4>Comparer deux tailles</h4>" +
      '<p>Dimension réelle du Soleil, des planètes, des lunes majeures mesurées, et des sondes dont le vrai modèle 3D NASA a pu être chargé — à l\'échelle l\'une de l\'autre.</p>' +
      '<div class="hero-compare-selects">' +
        '<label>Premier objet<select id="hero-cmp-a">' + buildCompareOptions() + "</select></label>" +
        '<label>Second objet<select id="hero-cmp-b">' + buildCompareOptions() + "</select></label>" +
      "</div>" +
      '<div id="hero-cmp-result"></div>' +
      "</div>";
    hero.appendChild(comparePanel);
    comparePanel.querySelector(".hero-info-close").addEventListener("click", () => comparePanel.classList.remove("visible"));

    function renderHeroCompare() {
      const selA = comparePanel.querySelector("#hero-cmp-a"), selB = comparePanel.querySelector("#hero-cmp-b");
      const a = COMPARE_ITEMS[Number(selA.value)], b = COMPARE_ITEMS[Number(selB.value)];
      if (!a || !b) return;
      const out = comparePanel.querySelector("#hero-cmp-result");
      const maxD = Math.max(a.sizeM, b.sizeM);
      const da = Math.max((a.sizeM / maxD) * 120, 6), db = Math.max((b.sizeM / maxD) * 120, 6);
      const ratio = a.sizeM / b.sizeM, big = ratio >= 1 ? ratio : 1 / ratio;
      const winner = ratio >= 1 ? a.label : b.label;
      const body = (x, size) => '<div class="compare-body">' +
        '<div class="compare-circle" style="width:' + size + 'px;height:' + size + 'px"></div>' +
        '<div class="compare-name">' + x.label + "</div></div>";
      out.innerHTML =
        '<div class="hero-compare-visual">' + body(a, da) + body(b, db) + "</div>" +
        '<div class="compare-headline">' + fmtNum(big, big >= 10 ? 0 : 1) + "×<span class=\"sub\">" + winner + " est plus grand</span></div>" +
        '<ul class="hero-compare-stats">' +
          "<li><span>" + a.label + " — " + a.statLabel + "</span><strong>" + fmtSizeM(a.sizeM) + "</strong></li>" +
          "<li><span>" + b.label + " — " + b.statLabel + "</span><strong>" + fmtSizeM(b.sizeM) + "</strong></li>" +
        "</ul>";
    }
    comparePanel.querySelector("#hero-cmp-a").value = COMPARE_ITEMS.findIndex(it => it.key === "Terre");
    comparePanel.querySelector("#hero-cmp-b").value = COMPARE_ITEMS.findIndex(it => it.key === "Terre:Lune");
    comparePanel.querySelectorAll("select").forEach(s => s.addEventListener("change", renderHeroCompare));
    renderHeroCompare();

    /* Ajoute une sonde au comparateur une fois son vrai modèle 3D chargé et sa longueur
       mesurée — les options des deux sélecteurs sont reconstruites, en conservant le choix
       déjà fait par l'utilisateur. */
    function addSpacecraftToComparator(s) {
      COMPARE_ITEMS.push({ key: s.key, label: s.name, group: "Sondes", sizeM: s.realLengthM, statLabel: "Longueur (boîte englobante)" });
      ["#hero-cmp-a", "#hero-cmp-b"].forEach(id => {
        const sel = comparePanel.querySelector(id);
        const prevKey = COMPARE_ITEMS[Number(sel.value)]?.key;
        sel.innerHTML = buildCompareOptions();
        const restored = COMPARE_ITEMS.findIndex(it => it.key === prevKey);
        if (restored !== -1) sel.value = restored;
      });
      renderHeroCompare();
    }

    function updateMenuSelection(key) {
      menuPanel.querySelectorAll(".is-active").forEach(el => el.classList.remove("is-active"));
      if (key) { const el = menuPanel.querySelector('[data-select="' + key.replace(/"/g, '\\"') + '"]'); if (el) el.classList.add("is-active"); }
    }
    menuPanel.addEventListener("click", (e) => {
      if (e.target.closest(".hero-menu-close")) { menuPanel.classList.remove("open"); return; }
      if (e.target.closest("#menu-open-compare")) { menuPanel.classList.remove("open"); comparePanel.classList.add("visible"); return; }
      const selBtn = e.target.closest("[data-select]");
      if (selBtn) { selectBody(selBtn.dataset.select); menuPanel.classList.remove("open"); }
    });
    menuToggle.addEventListener("click", () => menuPanel.classList.toggle("open"));
    const menuSearch = menuPanel.querySelector("#menu-search");
    menuSearch.addEventListener("input", () => {
      const q = foldAccents(menuSearch.value.trim());
      menuPanel.querySelectorAll(".hero-menu-item").forEach(item => {
        item.style.display = !q || foldAccents(item.textContent).includes(q) ? "" : "none";
      });
    });

    /* ===== Lecteur temporel façon Eyes on the Solar System ===== */
    const timebar = document.createElement("div");
    timebar.className = "hero-timebar";
    timebar.innerHTML =
      '<span class="tb-live" id="tb-live">● LIVE</span>' +
      '<button type="button" class="tb-btn" id="tb-rw" title="Ralentir / reculer">⏪</button>' +
      '<button type="button" class="tb-btn tb-btn-main" id="tb-play" title="Pause">⏸</button>' +
      '<button type="button" class="tb-btn" id="tb-ff" title="Accélérer">⏩</button>' +
      '<span class="tb-sep"></span>' +
      '<span class="tb-date" id="tb-date"></span>' +
      '<span class="tb-rate" id="tb-rate"></span>' +
      '<button type="button" class="tb-btn tb-now" id="tb-now" title="Revenir à maintenant">⦿ Aujourd\'hui</button>';
    hero.appendChild(timebar);
    const tbPlay = timebar.querySelector("#tb-play"), tbDate = timebar.querySelector("#tb-date"), tbRate = timebar.querySelector("#tb-rate"), tbLive = timebar.querySelector("#tb-live");
    function refreshTimebar() {
      const d = new Date((simJD - 2440587.5) * 86400000);
      tbDate.textContent = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) + " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const r = RATE_LADDER[rateIdx];
      const isRealRate = Math.abs(r) === 2;
      tbRate.textContent = !simRunning ? "PAUSE" : isRealRate ? "TEMPS RÉEL" : "× " + Math.abs(r).toLocaleString("fr-FR") + " J/S" + (r < 0 ? " ◂" : "");
      tbPlay.textContent = simRunning ? "⏸" : "▶";
      tbLive.classList.toggle("is-live", simRunning && isRealRate && r > 0);
    }
    timebar.querySelector("#tb-play").addEventListener("click", () => { simRunning = !simRunning; refreshTimebar(); });
    timebar.querySelector("#tb-rw").addEventListener("click", () => { rateIdx = Math.max(rateIdx - 1, 0); simRunning = true; refreshTimebar(); });
    timebar.querySelector("#tb-ff").addEventListener("click", () => { rateIdx = Math.min(rateIdx + 1, RATE_LADDER.length - 1); simRunning = true; refreshTimebar(); });
    timebar.querySelector("#tb-now").addEventListener("click", () => { simJD = nowJD(); rateIdx = RATE_LADDER.indexOf(2); simRunning = true; refreshTimebar(); });
    refreshTimebar();

    /* ===== Barre d'outils latérale façon Eyes on the Solar System ===== */
    const toolbar = document.createElement("div");
    toolbar.className = "hero-toolbar";
    toolbar.innerHTML =
      '<button type="button" class="tool-btn" id="tool-info" title="À propos du système solaire 3D">ⓘ</button>' +
      '<button type="button" class="tool-btn" id="tool-layers" title="Calques (orbites, trajectoires)">⧉</button>' +
      '<button type="button" class="tool-btn" id="tool-zoom-in" title="Zoomer">+</button>' +
      '<button type="button" class="tool-btn" id="tool-zoom-out" title="Dézoomer">−</button>' +
      '<button type="button" class="tool-btn" id="tool-brightness" title="Éclairage : realiste / lumineux">◐</button>' +
      '<button type="button" class="tool-btn" id="tool-fullscreen" title="Plein écran">⛶</button>' +
      '<span class="tool-sep"></span>' +
      '<button type="button" class="tool-btn" id="tool-collapse" title="Replier la barre d\'outils">↕</button>';
    hero.appendChild(toolbar);

    /* Panneau "Calques" : choisir indépendamment quelle courbe de trajectoire afficher,
       comme la case "Layers" de NASA Eyes (Orbits / Trails séparés). */
    const layersPanel = document.createElement("div");
    layersPanel.className = "hero-layers";
    layersPanel.innerHTML =
      '<h4>Calques</h4>' +
      '<label><input type="checkbox" id="layer-planet-orbits" checked> Orbites des planètes</label>' +
      '<label><input type="checkbox" id="layer-moon-orbits" checked> Orbites des lunes</label>' +
      '<label><input type="checkbox" id="layer-spacecraft-trails" checked> Trajectoires des sondes</label>';
    hero.appendChild(layersPanel);
    const layerGroups = {
      "layer-planet-orbits": planetOrbitLines,
      "layer-moon-orbits": moonOrbitLines,
      "layer-spacecraft-trails": spacecraftTrailLines
    };
    Object.keys(layerGroups).forEach(id => {
      layersPanel.querySelector("#" + id).addEventListener("change", (e) => {
        layerGroups[id].forEach(l => { l.visible = e.target.checked; });
      });
    });
    function toggleLayersPanel() {
      layersPanel.classList.toggle("visible");
      toolbar.querySelector("#tool-layers").classList.toggle("is-active", layersPanel.classList.contains("visible"));
    }
    function zoomIn() {
      const { min, max } = zoomBounds();
      radius = Math.min(Math.max(radius - (max - min) * 0.12, min), max);
    }
    function zoomOut() {
      const { min, max } = zoomBounds();
      radius = Math.min(Math.max(radius + (max - min) * 0.12, min), max);
    }
    function toggleFullscreen() {
      if (!document.fullscreenElement) { hero.requestFullscreen?.(); toolbar.querySelector("#tool-fullscreen").classList.add("is-active"); }
      else { document.exitFullscreen?.(); toolbar.querySelector("#tool-fullscreen").classList.remove("is-active"); }
    }
    toolbar.querySelector("#tool-layers").addEventListener("click", toggleLayersPanel);
    toolbar.querySelector("#tool-info").addEventListener("click", (e) => {
      aboutPanel.classList.toggle("visible");
      e.currentTarget.classList.toggle("is-active", aboutPanel.classList.contains("visible"));
    });
    toolbar.querySelector("#tool-zoom-in").addEventListener("click", zoomIn);
    toolbar.querySelector("#tool-zoom-out").addEventListener("click", zoomOut);
    toolbar.querySelector("#tool-fullscreen").addEventListener("click", toggleFullscreen);
    toolbar.querySelector("#tool-brightness").addEventListener("click", (e) => {
      toggleBrightMode();
      e.currentTarget.classList.toggle("is-active", brightMode);
    });
    toolbar.querySelector("#tool-collapse").addEventListener("click", (e) => {
      toolbar.classList.toggle("is-collapsed");
      e.currentTarget.textContent = toolbar.classList.contains("is-collapsed") ? "⋮" : "↕";
      /* Replier la barre cache les boutons qui ouvrent les Calques et l'À propos, mais les
         panneaux eux-mêmes restaient ouverts à l'écran, sans bouton visible pour les refermer. */
      if (toolbar.classList.contains("is-collapsed")) {
        layersPanel.classList.remove("visible");
        toolbar.querySelector("#tool-layers").classList.remove("is-active");
        aboutPanel.classList.remove("visible");
        toolbar.querySelector("#tool-info").classList.remove("is-active");
      }
    });

    updateCamera();
    updatePositions();

    let last = performance.now();
    let lastUiRefresh = 0;
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = (now - last) / 1000;
      last = now;
      if (simRunning && !reduceMotion) simJD += RATE_LADDER[rateIdx] * dt;
      sun.rotation.y += dt * 0.05;
      updatePositions();
      updateCamera();
      updateLabels();
      if (now - lastUiRefresh > 1000) { refreshTimebar(); lastUiRefresh = now; }
      composer.render();
    }
    requestAnimationFrame(animate);
  } catch (err) {
    hero.classList.add("no-3d");
    document.getElementById("hero-enter")?.remove();
  }
})();
