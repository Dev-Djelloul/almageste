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
    const { DRACOLoader } = await import("three/addons/loaders/DRACOLoader.js");
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    const { mergeVertices } = await import("three/addons/utils/BufferGeometryUtils.js");
    const { EPHEM } = await import("./ephem.js?v=1");
    const { createCompare } = await import("./compare.js?v=3");
    const { createExtras } = await import("./extras.js?v=10");
    const { setupTimeDock } = await import("./timedock.js?v=1");
    const { missionHtml } = await import("./missions.js?v=2");
    const { BUILDERS, stripFrames, NASA_CRAFT } = await import("./craftmodels.js?v=1");
    const { createMenu } = await import("./menu.js?v=1");
    const { setupCompanion } = await import("./companion.js?v=17");

    /* ===== Copie locale du moteur d'éphémérides (mêmes données/formule que le thème natal, isolées ici) ===== */
    const D = Math.PI / 180;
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
      return [x, y, sw * sI * xp + cw * sI * yp];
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
    const REAL_RATE = 1 / 86400; // une seconde simulée par seconde réelle
    const RATE_LADDER = [-20000, -2000, -200, -20, -2, -0.5, -0.05, -REAL_RATE, REAL_RATE, 0.05, 0.5, 2, 20, 200, 2000, 20000]; // jours simulés / seconde réelle
    let rateIdx = RATE_LADDER.indexOf(REAL_RATE); // temps réel par défaut
    let simRunning = true;
    let followsNow = true; // « LIVE » : l'horloge suit l'heure de l'appareil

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
       Positions : éphémérides JPL Horizons (voir ephem.js). Fiches vérifiées le 16 déc. 2026. */
    const SPACECRAFT = [
      { key: "Voyager1", name: "Voyager 1", launch: "5 sept. 1977", color: 0x8fb3ff,
        desc: "L'objet le plus lointain jamais envoyé par l'humanité. Sortie de l'héliosphère en 2012, elle vole aujourd'hui dans l'espace interstellaire." },
      { key: "Voyager2", name: "Voyager 2", launch: "20 août 1977", color: 0x7ad6c7,
        desc: "Seule sonde à avoir survolé les quatre géantes gazeuses. Dans l'espace interstellaire depuis 2018." },
      { key: "NewHorizons", name: "New Horizons", launch: "19 janv. 2006", color: 0xe6a05a,
        desc: "A survolé Pluton en 2015 puis l'objet de la ceinture de Kuiper Arrokoth en 2019. Poursuit sa route dans la ceinture de Kuiper." },
      { key: "Parker", name: "Parker Solar Probe", launch: "12 août 2018", periodDays: 88.42, color: 0xd87a7a,
        desc: "L'objet qui s'est approché le plus près du Soleil (environ 6,1 millions de km de sa surface). Son orbite très allongée l'y ramène tous les 88 jours et l'éloigne jusque vers l'orbite de Vénus." },
      { key: "BepiColombo", name: "BepiColombo", launch: "20 oct. 2018", color: 0xc9a6e8,
        desc: "Mission conjointe ESA/JAXA, en orbite autour de Mercure depuis le 21 novembre 2026. Ses deux orbiteurs se sont séparés les 9 et 10 décembre ; la campagne scientifique doit débuter en avril 2027." },
      { key: "EuropaClipper", name: "Europa Clipper", launch: "14 oct. 2024", color: 0x7ac9e8,
        desc: "En route vers Jupiter pour étudier l'océan sous la glace d'Europe. Survols de Mars (mars 2025) et de la Terre (déc. 2026) effectués ; arrivée prévue en 2030." },
      { key: "Lucy", name: "Lucy", launch: "16 oct. 2021", color: 0xe8d27a,
        desc: "En route vers les astéroïdes troyens de Jupiter, des corps piégés sur son orbite, 60° en avance ou en retard. Premier survol d'un troyen (Eurybate) prévu en août 2027." },
      { key: "Juno", name: "Juno", parent: "Jupiter", periodDays: 32.76, launch: "5 août 2011", color: 0xd8c08a,
        desc: "En orbite polaire autour de Jupiter depuis 2016, elle sonde son atmosphère et son champ magnétique. Une orbite dure aujourd'hui environ 33 jours." }
    ];

    /* Sondes liées à chaque corps, façon NASA Eyes : uniquement des liens réels (destination,
       survol ou assistance gravitationnelle), limités aux 8 sondes de SPACECRAFT. */
    const RELATED_SPACECRAFT = {
      Soleil: ["Parker"],
      Mercure: ["BepiColombo"],
      Venus: ["Parker", "BepiColombo"],
      Terre: ["BepiColombo", "EuropaClipper", "Juno", "Lucy"],
      Mars: ["EuropaClipper"],
      Jupiter: ["Juno", "Voyager1", "Voyager2", "NewHorizons", "EuropaClipper", "Lucy"],
      Saturne: ["Voyager1", "Voyager2"],
      Uranus: ["Voyager2"],
      Neptune: ["Voyager2"]
    };
    function relatedChipsHtml(key) {
      const keys = RELATED_SPACECRAFT[key] || [];
      const chips = keys.map(ck => SPACECRAFT.find(s => s.key === ck))
        .filter(Boolean)
        .map(s => '<button type="button" class="hero-info-chip" data-goto="' + s.key + '">' + s.name + "</button>")
        .join("");
      return chips ? '<p class="hero-info-related-label">Sondes liées</p><div class="hero-info-related">' + chips + "</div>" : "";
    }
    /* Lunes réelles de la planète, en puces cliquables — limité aux lunes "majeures" (celles dont
       le rayon est connu, déjà individuellement nommées/étiquetées dans la scène) plutôt qu'aux
       164 lunes nommées au total : lister aussi les dizaines de lunes mineures et irrégulières
       rendrait la fiche illisible. Affiché pour toute planète qui en a, pas seulement celles ayant
       une sonde liée. */
    function moonChipsHtml(planetKey) {
      const moons = (MOONS[planetKey] || []).filter(m => m.radiusKm);
      if (!moons.length) return "";
      const chips = moons.map(m =>
        '<button type="button" class="hero-info-chip" data-goto="' + planetKey + ":" + m.name + '">' + m.name + "</button>"
      ).join("");
      return '<p class="hero-info-related-label">Lunes</p><div class="hero-info-related">' + chips + "</div>";
    }

    /* Vrais modèles 3D NASA (CAO, format glTF), vérifiés un par un : existence, et surtout
       accessibilité CORS réelle depuis notre propre domaine (testé par requête, pas supposé).
       Lucy (la NASA ne publie que ses instruments) et BepiColombo (mission ESA/JAXA) n'ont pas
       de modèle officiel libre : elles sont reconstruites dans craftmodels.js, et signalées. */
    const SPACECRAFT_MODEL = {
      Voyager1: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Voyager.glb",
      Voyager2: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Voyager.glb",
      NewHorizons: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/n/New_Horizons.glb",
      Parker: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/p/s/PSP.glb",
      EuropaClipper: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/c/clipper_spacecraft.glb",
      Juno: "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/j/Juno.glb"
    };
    const gltfLoader = new GLTFLoader();
    /* La plupart des modèles du dépôt NASA sont compressés (Draco) : le décodeur vient avec Three.js. */
    gltfLoader.setDRACOLoader(new DRACOLoader().setDecoderPath("https://unpkg.com/three@0.159.0/examples/jsm/libs/draco/gltf/"));

    /* Distance héliocentrique réelle (UA) → rayon de scène : interpolation logarithmique entre la
       surface du Soleil et les orbites des planètes telles que dessinées (PLANET_3D). */
    const AU_ANCHORS = [[0.00465, 7], [0.387, 12], [0.723, 16], [1, 21], [1.524, 26], [5.203, 36], [9.537, 46], [19.19, 55], [30.07, 63], [190, 92]];
    function auToSceneRadius(au) {
      const r = Math.min(Math.max(au, AU_ANCHORS[0][0]), 190);
      let i = 1;
      while (i < AU_ANCHORS.length - 1 && r > AU_ANCHORS[i][0]) i++;
      const [a0, s0] = AU_ANCHORS[i - 1], [a1, s1] = AU_ANCHORS[i];
      return s0 + Math.log(r / a0) / Math.log(a1 / a0) * (s1 - s0);
    }
    /* Écliptique (x, y, z) → scène (x, z, -y) : le même repère que les planètes et les constellations. */
    function eclToScene([x, y, z]) {
      const r = Math.hypot(x, y, z) || 1, k = auToSceneRadius(r) / r;
      return new THREE.Vector3(x * k, z * k, -y * k);
    }
    function sample(key, jd) {
      const t = EPHEM[key], n = t.v.length / 3;
      const f = Math.min(Math.max((jd - t.jd0) / t.step, 0), n - 1);
      const i = Math.min(Math.floor(f), n - 2), u = f - i, j = i * 3;
      return [0, 1, 2].map(c => t.v[j + c] + (t.v[j + 3 + c] - t.v[j + c]) * u);
    }
    /* Parker : son orbite finale est stable, on la calcule depuis ses éléments képlériens JPL. */
    function parkerFromAnomaly(E) {
      const k = EPHEM.Parker, e = k.EC;
      const xp = k.A * (Math.cos(E) - e), yp = k.A * Math.sqrt(1 - e * e) * Math.sin(E);
      const cw = Math.cos(k.W * D), sw = Math.sin(k.W * D), cO = Math.cos(k.OM * D), sO = Math.sin(k.OM * D), cI = Math.cos(k.IN * D), sI = Math.sin(k.IN * D);
      return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
              (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
              sw * sI * xp + cw * sI * yp];
    }
    function parkerAt(jd) {
      const k = EPHEM.Parker;
      let M = (((jd - k.Tp) / k.PR) % 1) * 2 * Math.PI;
      if (M > Math.PI) M -= 2 * Math.PI;
      if (M < -Math.PI) M += 2 * Math.PI;
      let E = Math.sign(M) * Math.PI;
      for (let i = 0; i < 20; i++) E -= (E - k.EC * Math.sin(E) - M) / (1 - k.EC * Math.cos(E));
      return parkerFromAnomaly(E);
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

    /* Lumière d'appoint réservée aux sondes : sans environnement à refléter, leurs métaux et
       leurs faces à l'ombre sortaient presque noirs sur le fond du ciel. */
    const pmrem = new THREE.PMREMGenerator(renderer);
    const craftEnvironment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    function lightUpCraft(object) {
      const lit = new Map(); // copies : le comparateur, autre moteur de rendu, garde les originaux
      const brighten = source => {
        if (!source.isMeshStandardMaterial) return source;
        if (!lit.has(source)) {
          const m = source.clone();
          m.envMap = craftEnvironment;
          m.envMapIntensity = 0.85;
          m.metalness = Math.min(m.metalness, 0.55);
          m.roughness = Math.max(m.roughness, 0.5);
          m.color.multiplyScalar(0.8); // les blancs restent sous le seuil du halo lumineux
          if (!m.emissiveMap && m.emissive.getHex() === 0) { // légère lueur propre, dans ses vraies couleurs
            m.emissive.copy(m.color);
            m.emissiveMap = m.map;
            m.emissiveIntensity = 0.1;
          }
          lit.set(source, m);
        }
        return lit.get(source);
      };
      object.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(brighten) : brighten(o.material); });
    }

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

    /* ===== Constellations : vraies lignes et noms, données ouvertes (d3-celestial, licence MIT,
       Olaf Frohn — https://github.com/ofrohn/d3-celestial), pas dessinées à la main =====
       Segments à plat [ra1,dec1,ra2,dec2, ...] en degrés (ascension droite / déclinaison,
       système équatorial) ; CONST_LABELS = [code, nom français, ra centre, dec centre]. */
    const CONST_SEGMENTS = [30.97,42.33,17.43,35.62,17.43,35.62,9.83,30.86,9.83,30.86,2.1,29.09,14.3,23.42,11.83,24.27,11.83,24.27,9.64,29.31,9.64,29.31,9.83,30.86,9.83,30.86,9.22,33.72,9.22,33.72,-5.47,43.27,-5.47,43.27,-14.52,42.33,-5.47,43.27,-4.9,44.33,-4.9,44.33,-5.61,46.46,17.43,35.62,14.19,38.5,14.19,38.5,12.45,41.08,12.45,41.08,17.38,47.24,17.38,47.24,24.5,48.63,-4.9,44.33,-3.49,46.42,142.31,-35.95,156.79,-31.07,156.79,-31.07,164.18,-37.14,-138.03,-79.04,-114.91,-78.7,-114.91,-78.7,-109.23,-77.52,-109.23,-77.52,-111.64,-78.9,-48.08,-9.5,-46.84,-8.98,-46.84,-8.98,-37.11,-5.57,-37.11,-5.57,-28.55,-0.32,-28.55,-0.32,-24.59,-1.39,-24.59,-1.39,-22.79,-0.02,-22.79,-0.02,-21.16,-0.12,-21.16,-0.12,-16.85,-7.58,-16.85,-7.58,-10.52,-9.18,-10.52,-9.18,-12.64,-21.17,-37.11,-5.57,-28.39,-13.87,-28.55,-0.32,-25.79,-7.78,-22.79,-0.02,-23.68,1.38,-9.26,-20.1,-10.52,-9.18,-10.52,-9.18,-4.56,-17.82,-63.44,10.61,-62.3,8.87,-62.3,8.87,-61.17,6.41,-61.17,6.41,-57.17,-0.82,-57.17,-0.82,-61.88,1.01,-61.88,1.01,-68.63,3.11,-68.63,3.11,-73.65,13.86,-73.65,13.86,-62.3,8.87,-62.3,8.87,-68.63,3.11,-68.63,3.11,-73.44,-4.88,-98.65,-56.38,-97.23,-60.68,-97.23,-60.68,-107.55,-59.04,-107.55,-59.04,-105.34,-55.99,-105.34,-55.99,-105.1,-53.16,-105.1,-53.16,-97.04,-49.88,-97.04,-49.88,-98.67,-55.53,42.5,27.26,31.79,23.46,31.79,23.46,28.66,20.81,28.66,20.81,28.38,19.29,89.88,44.95,79.17,46.0,79.17,46.0,76.63,41.23,76.63,41.23,74.25,33.17,74.25,33.17,81.57,28.61,81.57,28.61,89.93,37.21,89.93,37.21,89.88,44.95,89.88,44.95,89.88,54.28,89.88,54.28,79.17,46.0,79.17,46.0,75.49,43.82,75.49,43.82,75.62,41.08,-153.18,17.46,-151.33,18.4,-151.33,18.4,-146.08,19.18,-146.08,19.18,-142.04,30.37,-142.04,30.37,-141.98,38.31,-141.98,38.31,-134.51,40.39,-134.51,40.39,-131.12,33.31,-131.12,33.31,-138.75,27.07,-138.75,27.07,-146.08,19.18,-146.08,19.18,-139.71,13.73,-141.98,38.31,-145.9,46.09,-145.9,46.09,-146.63,51.79,-146.63,51.79,-143.7,51.85,-143.7,51.85,-145.9,46.09,67.71,-44.95,70.14,-41.86,70.14,-41.86,70.51,-37.14,70.51,-37.14,76.1,-35.48,74.32,53.75,75.85,60.44,75.85,60.44,73.51,66.34,73.51,66.34,57.59,71.33,57.59,71.33,57.38,65.53,57.38,65.53,52.27,59.94,73.51,66.34,94.71,69.32,94.71,69.32,105.02,76.98,134.62,11.86,131.17,18.15,131.17,18.15,130.82,21.47,130.82,21.47,131.67,28.77,131.17,18.15,124.13,9.19,-166.0,38.31,-171.56,41.36,95.67,-17.96,101.29,-16.72,101.29,-16.72,105.76,-23.83,105.76,-23.83,107.1,-26.39,107.1,-26.39,105.43,-27.93,105.43,-27.93,104.66,-28.97,104.66,-28.97,95.08,-30.06,111.02,-29.3,107.1,-26.39,101.29,-16.72,104.03,-17.05,104.03,-17.05,105.94,-15.63,105.94,-15.63,103.55,-12.04,103.55,-12.04,104.03,-17.05,114.83,5.22,111.79,8.29,-55.59,-12.51,-54.75,-14.78,-54.75,-14.78,-52.78,-17.81,-52.78,-17.81,-48.48,-25.27,-48.48,-25.27,-47.04,-26.92,-47.04,-26.92,-38.33,-22.41,-38.33,-22.41,-33.24,-16.13,-33.24,-16.13,-34.98,-16.66,-34.98,-16.66,-39.44,-16.83,-39.44,-16.83,-43.51,-17.23,-43.51,-17.23,-55.59,-12.51,99.44,-43.2,95.99,-52.7,95.99,-52.7,138.3,-69.72,138.3,-69.72,153.43,-70.04,153.43,-70.04,160.74,-64.39,160.74,-64.39,158.01,-61.69,158.01,-61.69,154.27,-61.33,154.27,-61.33,139.27,-59.28,139.27,-59.28,125.63,-59.51,125.63,-59.51,119.19,-52.98,119.19,-52.98,122.38,-47.34,122.38,-47.34,131.18,-54.71,131.18,-54.71,139.27,-59.28,160.74,-64.39,166.64,-62.42,166.64,-62.42,167.14,-61.95,167.14,-61.95,168.15,-60.32,168.15,-60.32,167.15,-58.98,167.15,-58.98,163.37,-58.85,163.37,-58.85,158.01,-61.69,28.6,63.67,21.45,60.24,21.45,60.24,14.18,60.72,14.18,60.72,10.13,56.54,10.13,56.54,2.29,59.15,170.25,-54.49,-177.91,-50.72,-177.91,-50.72,-172.99,-50.23,-172.99,-50.23,-169.62,-48.96,-169.62,-48.96,-155.03,-53.47,-155.03,-53.47,-151.12,-47.29,-151.12,-47.29,-152.6,-42.47,-152.6,-42.47,-152.62,-41.69,-152.62,-41.69,-148.33,-36.37,-148.33,-36.37,-141.12,-42.16,-141.12,-42.16,-135.21,-42.1,-152.62,-41.69,-159.85,-36.71,-140.1,-60.84,-155.03,-53.47,-155.03,-53.47,-149.04,-60.37,-172.99,-50.23,-177.09,-52.37,-177.09,-52.37,172.94,-59.44,-52.6,62.99,-48.68,61.84,-48.68,61.84,-40.36,62.59,-40.36,62.59,-34.12,58.78,-34.12,58.78,-26.24,57.04,-26.24,57.04,-27.29,58.2,-27.29,58.2,-22.71,58.42,-22.71,58.42,-17.58,66.2,-17.58,66.2,-5.16,77.63,-5.16,77.63,-37.84,70.56,-37.84,70.56,-40.36,62.59,-37.84,70.56,-17.58,66.2,40.83,3.24,38.97,5.59,38.97,5.59,37.04,8.46,37.04,8.46,41.24,10.11,41.24,10.11,44.93,8.91,44.93,8.91,45.57,4.09,45.57,4.09,40.83,3.24,40.83,3.24,39.87,0.33,39.87,0.33,34.84,-2.98,34.84,-2.98,27.87,-10.34,27.87,-10.34,26.02,-15.94,26.02,-15.94,10.9,-17.99,10.9,-17.99,4.86,-8.82,4.86,-8.82,17.15,-10.18,17.15,-10.18,21.01,-8.18,21.01,-8.18,27.87,-10.34,124.63,-76.92,158.87,-78.61,158.87,-78.61,161.32,-80.47,161.32,-80.47,-175.41,-79.31,-175.41,-79.31,179.91,-78.22,179.91,-78.22,158.87,-78.61,-130.62,-58.8,-139.37,-64.98,-139.37,-64.98,-129.16,-59.32,95.53,-33.44,87.74,-35.77,87.74,-35.77,84.91,-34.07,84.91,-34.07,82.8,-35.47,87.74,-35.77,89.79,-42.82,-162.5,17.53,-162.03,27.88,-162.03,27.88,-173.27,28.27,-75.32,-37.11,-73.4,-37.06,-73.4,-37.06,-72.63,-37.9,-72.63,-37.9,-72.49,-39.34,-72.49,-39.34,-72.91,-40.5,-72.91,-40.5,-74.22,-42.1,-74.22,-42.1,-77.6,-43.43,-77.6,-43.43,-81.62,-42.31,-126.77,31.36,-128.04,29.11,-128.04,29.11,-126.33,26.71,-126.33,26.71,-124.31,26.3,-124.31,26.3,-122.6,26.07,-122.6,26.07,-120.6,26.88,-120.6,26.88,-119.64,29.85,-177.9,-24.73,-177.47,-22.62,-177.47,-22.62,-176.05,-17.54,-176.05,-17.54,-172.53,-16.52,-172.53,-16.52,-171.4,-23.4,-171.4,-23.4,-177.47,-22.62,174.17,-9.8,171.15,-10.86,171.15,-10.86,169.84,-14.78,169.84,-14.78,164.94,-18.3,164.94,-18.3,167.91,-22.83,167.91,-22.83,170.84,-18.78,170.84,-18.78,171.22,-17.68,171.22,-17.68,176.19,-18.35,176.19,-18.35,179.0,-17.15,169.84,-14.78,171.22,-17.68,-168.07,-59.69,-176.21,-58.75,-173.35,-63.1,-172.21,-57.11,-41.77,30.23,-48.45,33.97,-48.45,33.97,-54.44,40.26,-54.44,40.26,-63.76,45.13,-63.76,45.13,-67.57,51.73,-67.57,51.73,-70.72,53.37,-49.64,45.28,-54.44,40.26,-54.44,40.26,-60.92,35.08,-60.92,35.08,-67.32,27.96,-51.7,11.3,-50.61,14.6,-50.61,14.6,-50.09,15.91,-50.09,15.91,-48.34,16.12,-48.34,16.12,-49.14,15.07,-49.14,15.07,-50.61,14.6,64.01,-51.49,68.5,-55.05,68.5,-55.05,83.41,-62.49,83.41,-62.49,86.19,-65.74,86.19,-65.74,88.53,-63.09,88.53,-63.09,83.41,-62.49,83.41,-62.49,76.38,-57.47,76.38,-57.47,68.5,-55.05,-91.62,56.87,-90.85,51.49,-90.85,51.49,-97.39,52.3,-97.39,52.3,-96.93,55.17,-96.93,55.17,-91.62,56.87,-91.62,56.87,-71.86,67.66,-71.86,67.66,-84.81,71.34,-84.81,71.34,-102.8,65.71,-102.8,65.71,-114.0,61.51,-114.0,61.51,-119.53,58.57,-119.53,58.57,-128.77,58.97,-128.77,58.97,-148.9,64.38,-148.9,64.38,-171.63,69.79,-171.63,69.79,172.85,69.33,-84.81,71.34,-84.74,72.73,-71.86,67.66,-62.96,70.27,-41.04,5.25,-41.38,10.01,-41.38,10.01,-42.41,10.13,76.96,-5.09,71.38,-3.25,71.38,-3.25,69.08,-3.35,69.08,-3.35,62.97,-6.84,62.97,-6.84,59.51,-13.51,59.51,-13.51,56.54,-12.1,56.54,-12.1,55.81,-9.76,55.81,-9.76,53.23,-9.46,53.23,-9.46,44.11,-8.9,44.11,-8.9,41.03,-13.86,41.03,-13.86,41.28,-18.57,41.28,-18.57,45.6,-23.62,45.6,-23.62,49.88,-21.76,49.88,-21.76,53.45,-21.63,53.45,-21.63,56.71,-23.25,56.71,-23.25,68.89,-30.56,68.89,-30.56,66.01,-34.02,66.01,-34.02,64.47,-33.8,64.47,-33.8,57.36,-36.2,57.36,-36.2,54.27,-40.27,54.27,-40.27,49.98,-43.07,49.98,-43.07,44.57,-40.3,44.57,-40.3,40.17,-39.86,40.17,-39.86,36.75,-47.7,36.75,-47.7,34.13,-51.51,34.13,-51.51,28.99,-51.61,28.99,-51.61,24.43,-57.24,48.02,-28.99,42.27,-32.41,42.27,-32.41,31.12,-29.3,93.72,22.51,95.74,22.51,95.74,22.51,100.98,25.13,100.98,25.13,107.78,30.25,107.78,30.25,113.65,31.89,113.65,31.89,116.33,28.03,116.33,28.03,113.98,26.9,113.98,26.9,110.03,21.98,110.03,21.98,106.03,20.57,106.03,20.57,99.43,16.4,99.43,16.4,101.32,12.9,110.03,21.98,109.52,16.54,-14.78,-52.75,-17.86,-51.32,-17.86,-51.32,-19.33,-46.88,-19.33,-46.88,-22.56,-43.75,-22.56,-43.75,-27.94,-46.96,-27.94,-46.96,-19.33,-46.88,-22.68,-43.5,-26.1,-41.35,-26.1,-41.35,-28.47,-39.54,-28.47,-39.54,-31.52,-37.36,-114.52,19.15,-112.44,21.49,-112.44,21.49,-109.68,31.6,-109.68,31.6,-109.28,38.92,-109.28,38.92,-111.47,42.44,-111.47,42.44,-115.06,46.31,-115.06,46.31,-117.81,44.93,-117.81,44.93,-121.83,42.45,-109.68,31.6,-104.93,30.93,-109.28,38.92,-101.24,36.81,-90.94,37.25,-99.08,37.15,-99.08,37.15,-101.24,36.81,-101.24,36.81,-104.93,30.93,-104.93,30.93,-101.24,24.84,-101.24,24.84,-93.39,27.72,-93.39,27.72,-90.56,29.25,-90.56,29.25,-88.11,28.76,-101.34,14.39,-112.44,21.49,63.5,-42.29,40.64,-50.8,40.64,-50.8,39.35,-52.54,39.35,-52.54,40.17,-54.55,40.17,-54.55,45.9,-59.74,45.9,-59.74,44.7,-64.07,131.69,6.42,132.11,5.84,132.11,5.84,130.81,3.4,130.81,3.4,129.69,3.34,129.69,3.34,129.41,5.7,129.41,5.7,131.69,6.42,131.69,6.42,133.85,5.95,133.85,5.95,138.59,2.31,138.59,2.31,144.96,-1.14,144.96,-1.14,141.9,-8.66,141.9,-8.66,147.87,-14.85,147.87,-14.85,152.65,-12.35,152.65,-12.35,156.52,-16.84,156.52,-16.84,162.41,-16.19,162.41,-16.19,173.25,-31.86,173.25,-31.86,178.23,-33.91,178.23,-33.91,-160.27,-23.17,-160.27,-23.17,-148.41,-26.68,-148.41,-26.68,-137.43,-27.96,6.44,-77.25,56.81,-74.24,56.81,-74.24,39.9,-68.27,39.9,-68.27,35.44,-68.66,35.44,-68.66,28.73,-67.65,28.73,-67.65,29.69,-61.57,-50.61,-47.29,-48.99,-51.92,-48.99,-51.92,-46.3,-58.45,-46.3,-58.45,-30.52,-54.99,-30.52,-54.99,-40.03,-53.45,-40.03,-53.45,-50.61,-47.29,-24.11,52.23,-22.18,50.28,-22.18,50.28,-22.62,47.71,-22.62,47.71,-24.74,46.54,-24.74,46.54,-22.38,43.12,-22.38,43.12,-19.87,44.28,-19.87,44.28,-22.62,47.71,-22.62,47.71,-23.87,49.48,-23.87,49.48,-24.11,52.23,-22.38,43.12,-26.53,39.71,-26.53,39.71,-26.01,37.75,152.09,11.97,151.83,16.76,151.83,16.76,154.99,19.84,154.99,19.84,168.53,20.52,168.53,20.52,177.26,14.57,177.26,14.57,168.56,15.43,168.56,15.43,152.09,11.97,154.99,19.84,154.17,23.42,154.17,23.42,148.19,26.01,148.19,26.01,146.46,23.77,151.86,35.24,156.48,33.8,156.48,33.8,163.33,34.21,163.33,34.21,156.97,36.71,156.97,36.71,151.86,35.24,151.86,35.24,143.56,36.4,91.54,-14.94,89.1,-14.17,89.1,-14.17,86.74,-14.82,86.74,-14.82,83.18,-17.82,83.18,-17.82,78.23,-16.21,78.23,-16.21,76.37,-22.37,76.37,-22.37,82.06,-20.76,82.06,-20.76,86.12,-22.45,86.12,-22.45,87.83,-20.88,78.31,-12.94,78.23,-16.21,78.23,-16.21,79.89,-13.18,-133.98,-25.28,-137.28,-16.04,-137.28,-16.04,-130.75,-9.38,-130.75,-9.38,-126.12,-14.79,-126.12,-14.79,-125.74,-28.14,-125.74,-28.14,-125.34,-29.78,-137.28,-16.04,-126.12,-14.79,-122.26,-33.63,-125.06,-34.41,-125.06,-34.41,-129.55,-36.26,-129.55,-36.26,-129.66,-40.65,-129.66,-40.65,-135.37,-43.13,-135.37,-43.13,-139.52,-47.39,-139.52,-47.39,-131.93,-52.1,-131.93,-52.1,-130.37,-47.88,-130.37,-47.88,-129.33,-44.69,-129.33,-44.69,-126.21,-41.17,-126.21,-41.17,-119.97,-38.4,-119.97,-38.4,-118.35,-36.8,-129.66,-40.65,-126.21,-41.17,94.91,59.01,104.32,58.42,104.32,58.42,111.68,49.21,111.68,49.21,125.71,43.19,125.71,43.19,135.16,41.78,135.16,41.78,139.71,36.8,139.71,36.8,140.26,34.39,-78.81,37.61,-78.91,39.61,-78.91,39.61,-80.77,38.78,-80.77,38.78,-78.81,37.61,-78.81,37.61,-76.37,36.9,-76.37,36.9,-75.26,32.69,-75.26,32.69,-77.48,33.36,-77.48,33.36,-78.81,37.61,92.56,-74.75,82.97,-76.34,82.97,-76.34,73.8,-74.94,73.8,-74.94,75.68,-71.31,-47.51,-33.78,-47.88,-43.99,-47.88,-43.99,-39.81,-40.81,-39.81,-40.81,-40.52,-32.17,-40.52,-32.17,-44.68,-32.26,-44.68,-32.26,-47.51,-33.78,115.31,-9.55,122.15,-2.98,122.15,-2.98,107.97,-0.49,107.97,-0.49,97.2,-7.03,97.2,-7.03,93.71,-6.27,107.97,-0.49,101.97,2.41,101.97,2.41,95.94,4.59,95.94,4.59,98.23,7.33,98.23,7.33,100.24,9.9,176.4,-66.73,-175.61,-67.96,-175.61,-67.96,-170.7,-69.14,-170.7,-69.14,-168.43,-68.11,-168.43,-68.11,-164.43,-71.55,-164.43,-71.55,-171.88,-72.13,-171.88,-72.13,-170.7,-69.14,-118.38,-45.17,-113.2,-47.55,-113.2,-47.55,-115.04,-50.16,-115.04,-50.16,-119.2,-49.23,-119.2,-49.23,-118.38,-45.17,-143.27,-83.67,-18.49,-81.38,-18.49,-81.38,-34.63,-77.39,-34.63,-77.39,-143.27,-83.67,-90.24,-9.77,-93.03,2.71,-93.03,2.71,-94.13,4.57,-94.13,4.57,-96.27,12.56,-96.27,12.56,-105.58,9.38,-105.58,9.38,-112.27,1.98,-112.27,1.98,-116.41,-3.69,-116.41,-3.69,-115.42,-4.69,-115.42,-4.69,-110.71,-10.57,-110.71,-10.57,-102.41,-15.72,-105.58,9.38,-110.71,-10.57,-110.71,-10.57,-112.22,-16.61,-112.22,-16.61,-113.24,-18.46,-113.24,-18.46,-113.97,-20.04,-113.97,-20.04,-113.6,-23.45,-94.13,4.57,-102.41,-15.72,-102.41,-15.72,-99.5,-25.0,-99.5,-25.0,-98.16,-29.87,91.89,14.77,88.6,20.28,88.6,20.28,90.98,20.14,90.98,20.14,92.98,14.21,92.98,14.21,90.6,9.65,90.6,9.65,88.79,7.41,88.79,7.41,81.28,6.35,81.28,6.35,73.72,10.15,74.64,1.71,73.56,2.44,73.56,2.44,72.8,5.61,72.8,5.61,72.46,6.96,72.46,6.96,72.65,8.9,72.65,8.9,73.72,10.15,73.72,10.15,74.09,13.51,74.09,13.51,76.14,15.4,76.14,15.4,77.42,15.6,78.63,-8.2,81.12,-2.4,81.12,-2.4,83.0,-0.3,83.0,-0.3,81.28,6.35,81.28,6.35,83.78,9.93,83.78,9.93,88.79,7.41,88.79,7.41,85.19,-1.94,85.19,-1.94,86.94,-9.67,85.19,-1.94,84.05,-1.2,84.05,-1.2,83.0,-0.3,-53.59,-56.74,-48.76,-66.2,-48.76,-66.2,-57.82,-66.18,-57.82,-66.18,-76.95,-62.19,-76.95,-62.19,-84.19,-61.49,-84.19,-61.49,-87.85,-63.67,-87.85,-63.67,-93.57,-64.72,-93.57,-64.72,-79.24,-71.43,-79.24,-71.43,-59.85,-72.91,-59.85,-72.91,-48.76,-66.2,-48.76,-66.2,-38.39,-65.37,-27.5,33.18,-19.25,30.22,-19.25,30.22,-14.06,28.08,-14.06,28.08,2.1,29.09,2.1,29.09,3.31,15.18,3.31,15.18,-13.81,15.21,-13.81,15.21,-18.33,12.17,-18.33,12.17,-19.63,10.83,-19.63,10.83,-27.45,6.2,-27.45,6.2,-33.95,9.88,-13.81,15.21,-14.06,28.08,-14.06,28.08,-17.5,24.6,-17.5,24.6,-18.37,23.57,-18.37,23.57,-28.25,25.35,-28.25,25.35,-33.84,25.64,56.08,32.29,58.53,31.88,58.53,31.88,59.74,35.79,59.74,35.79,59.46,40.01,59.46,40.01,56.3,42.58,56.3,42.58,55.73,47.79,55.73,47.79,54.12,48.19,54.12,48.19,51.08,49.86,51.08,49.86,46.2,53.51,46.2,53.51,42.67,55.9,42.67,55.9,43.56,52.76,43.56,52.76,47.27,49.61,47.27,49.61,47.37,44.86,47.37,44.86,47.04,40.96,47.04,40.96,47.82,39.61,47.82,39.61,46.29,38.84,46.29,38.84,44.69,39.66,44.69,39.66,44.92,41.03,44.92,41.03,47.04,40.96,61.65,50.35,63.72,48.41,63.72,48.41,62.17,47.71,62.17,47.71,55.73,47.79,47.27,49.61,41.05,49.23,41.05,49.23,25.92,50.69,6.57,-42.31,16.52,-46.72,16.52,-46.72,22.09,-43.32,22.09,-43.32,22.81,-49.07,22.81,-49.07,17.1,-55.25,17.1,-55.25,16.52,-46.72,16.52,-46.72,2.35,-45.75,2.35,-45.75,6.57,-42.31,102.05,-61.94,87.46,-56.17,87.46,-56.17,86.82,-51.07,18.44,24.58,17.92,30.09,17.92,30.09,19.87,27.26,19.87,27.26,18.44,24.58,18.44,24.58,17.86,21.03,17.86,21.03,22.87,15.35,22.87,15.35,26.35,9.16,26.35,9.16,30.51,2.76,30.51,2.76,28.39,3.19,28.39,3.19,25.36,5.49,25.36,5.49,22.55,6.14,22.55,6.14,18.43,7.58,18.43,7.58,15.74,7.89,15.74,7.89,12.17,7.59,12.17,7.59,-0.17,6.86,-0.17,6.86,-5.01,5.63,-5.01,5.63,-8.01,6.38,-8.01,6.38,-9.91,5.38,-9.91,5.38,-10.71,3.28,-10.71,3.28,-8.27,1.26,-8.27,1.26,-4.49,1.78,-4.49,1.78,-3.4,3.49,-3.4,3.49,-5.01,5.63,-10.71,3.28,-14.03,3.82,-19.84,-27.04,-15.59,-29.62,-15.59,-29.62,-16.01,-32.54,-16.01,-32.54,-16.87,-32.88,-16.87,-32.88,-22.12,-32.35,-22.12,-32.35,-27.9,-32.99,-27.9,-32.99,-33.76,-33.03,-33.76,-33.03,-33.07,-30.9,-33.07,-30.9,-27.9,-32.99,-27.9,-32.99,-19.84,-27.04,99.44,-43.2,109.29,-37.1,109.29,-37.1,113.85,-28.37,113.85,-28.37,114.71,-26.8,114.71,-26.8,117.32,-24.86,117.32,-24.86,119.21,-22.88,119.21,-22.88,121.89,-24.3,121.89,-24.3,120.9,-40.0,120.9,-40.0,122.38,-47.34,117.32,-24.86,117.02,-25.94,117.02,-25.94,115.95,-28.95,115.95,-28.95,113.85,-28.37,120.9,-40.0,130.03,-35.31,130.03,-35.31,130.9,-33.19,130.9,-33.19,132.63,-27.71,63.61,-62.47,64.12,-59.3,64.12,-59.3,59.69,-61.4,59.69,-61.4,56.05,-64.81,56.05,-64.81,63.61,-62.47,-64.98,18.01,-63.15,18.53,-63.15,18.53,-60.31,19.49,-64.74,17.48,-63.15,18.53,-85.59,-36.76,-83.96,-34.38,-83.96,-34.38,-84.75,-29.83,-84.75,-29.83,-83.01,-25.42,-83.01,-25.42,-86.56,-21.06,-69.34,-44.46,-69.03,-40.62,-69.03,-40.62,-74.35,-29.88,-74.35,-29.88,-78.59,-26.99,-78.59,-26.99,-83.01,-25.42,-61.18,-41.87,-60.07,-35.28,-60.07,-35.28,-61.04,-26.3,-61.04,-26.3,-65.82,-24.88,-65.82,-24.88,-68.68,-24.51,-68.68,-24.51,-71.11,-25.26,-71.11,-25.26,-76.18,-26.3,-76.18,-26.3,-78.59,-26.99,-78.59,-26.99,-84.75,-29.83,-84.75,-29.83,-88.55,-30.42,-88.55,-30.42,-83.96,-34.38,-83.96,-34.38,-74.35,-29.88,-74.35,-29.88,-73.27,-27.67,-73.27,-27.67,-76.18,-26.3,-76.18,-26.3,-73.83,-21.74,-73.83,-21.74,-72.56,-21.02,-72.56,-21.02,-70.59,-18.95,-70.59,-18.95,-69.58,-17.85,-69.58,-17.85,-69.57,-15.96,-73.83,-21.74,-75.57,-21.11,-75.57,-21.11,-76.46,-22.74,-76.46,-22.74,-76.18,-26.3,-120.29,-26.11,-119.92,-22.62,-119.92,-22.62,-118.64,-19.81,-119.92,-22.62,-114.7,-25.59,-114.7,-25.59,-112.65,-26.43,-112.65,-26.43,-111.03,-28.22,-111.03,-28.22,-107.46,-34.29,-107.46,-34.29,-107.03,-38.05,-107.03,-38.05,-106.35,-42.36,-106.35,-42.36,-101.96,-43.24,-101.96,-43.24,-95.67,-43.0,-95.67,-43.0,-93.1,-40.13,-93.1,-40.13,-94.38,-39.03,-94.38,-39.03,-96.6,-37.1,14.65,-29.36,-2.77,-28.13,-2.77,-28.13,-10.29,-32.53,-10.29,-32.53,-6.76,-37.82,-81.2,-8.24,-78.21,-4.75,-78.21,-4.75,-79.43,-9.05,-79.43,-9.05,-82.7,-14.57,-82.7,-14.57,-81.2,-8.24,-123.45,15.42,-124.61,19.67,-124.61,19.67,-122.82,18.14,-122.82,18.14,-120.89,15.66,-120.89,15.66,-123.45,15.42,-123.45,15.42,-126.3,10.54,-126.3,10.54,-123.93,6.43,-123.93,6.43,-122.3,4.48,-122.3,4.48,-116.41,-3.69,-102.41,-15.72,-95.6,-15.4,-95.6,-15.4,-90.24,-9.77,-90.24,-9.77,-89.23,-8.18,-89.23,-8.18,-84.67,-2.9,-84.67,-2.9,-75.95,4.2,151.98,-0.37,148.13,-8.11,148.13,-8.11,157.37,-2.74,157.37,-2.74,157.57,-0.64,84.41,21.14,68.98,16.51,68.98,16.51,67.17,15.87,67.17,15.87,64.95,15.63,64.95,15.63,65.73,17.54,65.73,17.54,67.15,19.18,67.15,19.18,81.57,28.61,64.95,15.63,60.17,12.49,60.17,12.49,51.79,9.73,51.79,9.73,60.79,5.99,51.79,9.73,51.2,9.03,51.2,9.03,54.22,0.4,-87.19,-45.95,-83.26,-45.97,-83.26,-45.97,-82.79,-49.07,28.27,29.58,32.39,34.99,32.39,34.99,34.33,33.85,34.33,33.85,28.27,29.58,-107.83,-69.03,-121.21,-63.43,-121.21,-63.43,-130.27,-68.68,-130.27,-68.68,-107.83,-69.03,-25.37,-60.26,-10.64,-58.24,-10.64,-58.24,7.89,-62.96,7.89,-62.96,5.02,-64.87,5.02,-64.87,-0.02,-65.58,-0.02,-65.58,-23.17,-64.97,-23.17,-64.97,-25.37,-60.26,-176.14,57.03,165.93,61.75,165.93,61.75,165.46,56.38,165.46,56.38,178.46,53.69,178.46,53.69,-176.14,57.03,-176.14,57.03,-166.49,55.96,-166.49,55.96,-159.02,54.93,-159.02,54.93,-153.11,49.31,178.46,53.69,176.51,47.78,176.51,47.78,169.62,33.09,169.62,33.09,169.55,31.53,176.51,47.78,167.42,44.5,167.42,44.5,155.58,41.5,167.42,44.5,154.27,42.91,165.93,61.75,142.88,63.06,142.88,63.06,127.57,60.72,127.57,60.72,147.75,59.04,147.75,59.04,165.46,56.38,165.46,56.38,148.03,54.06,148.03,54.06,143.21,51.68,143.21,51.68,134.8,48.04,135.91,47.16,143.21,51.68,-123.99,77.79,-115.62,75.76,-115.62,75.76,-129.82,71.83,-129.82,71.83,-137.32,74.16,-137.32,74.16,-123.99,77.79,-123.99,77.79,-108.51,82.04,-108.51,82.04,-96.95,86.59,-96.95,86.59,37.95,89.26,131.18,-54.71,140.53,-55.01,140.53,-55.01,149.22,-54.57,149.22,-54.57,161.69,-49.42,161.69,-49.42,153.68,-42.12,153.68,-42.12,142.68,-40.47,142.68,-40.47,137.0,-43.43,137.0,-43.43,122.38,-47.34,176.46,6.53,177.67,1.76,177.67,1.76,-175.02,-0.67,-175.02,-0.67,-169.58,-1.45,-169.58,-1.45,-162.51,-5.54,-162.51,-5.54,-158.7,-11.16,-158.7,-11.16,-146.0,-6.0,-146.0,-6.0,-139.23,-5.66,-164.46,10.96,-166.1,3.4,-166.1,3.4,-169.58,-1.45,-162.51,-5.54,-156.33,-0.6,-156.33,-0.6,-149.59,1.54,-149.59,1.54,-138.44,1.89,135.61,-66.4,126.43,-66.14,126.43,-66.14,121.98,-68.62,121.98,-68.62,109.21,-67.96,109.21,-67.96,107.19,-70.5,107.19,-70.5,121.98,-68.62,121.98,-68.62,135.61,-66.4,-70.95,21.39,-67.82,24.66,-67.82,24.66,-61.63,24.08,-61.63,24.08,-59.72,27.75,-59.72,27.75,-56.06,27.81];
    const CONST_LABELS = [["And","Andromède",7.47,38.14],["Ant","Machine Pneumatique",154.43,-34.72],["Aps","Oiseau de Paradis",-118.45,-78.54],["Aqr","Verseau",-24.2,-7.22],["Aql","Aigle",-65.26,5.02],["Ara","Autel",-101.37,-55.81],["Ari","Bélier",32.83,22.71],["Aur","Cocher",81.95,41.94],["Boo","Bouvier",-143.26,32.77],["Cae","Burin",71.12,-39.86],["Cam","Girafe",73.8,65.55],["Cnc","Cancer",130.6,17.93],["CVn","Chiens de Chasse",-168.78,39.84],["CMa","Grand Chien",103.71,-21.86],["CMi","Petit Chien",113.31,6.76],["Cap","Capricorne",-45.79,-18.1],["Car","Carène",144.41,-59.24],["Cas","Cassiopée",15.33,60.06],["Cen","Centaure",-122.11,-48.69],["Cep","Céphée",-31.41,64.12],["Cet","Baleine",31.23,-2.55],["Cha","Caméléon",101.36,-78.69],["Cir","Compas",-133.05,-61.03],["Col","Colombe",88.09,-36.22],["Com","Chevelure de Bérénice",-165.93,24.56],["CrA","Couronne Australe",-75.03,-39.97],["CrB","Couronne Boréale",-124.04,28.04],["Crv","Corbeau",-175.47,-21.24],["Crt","Coupe",171.48,-16.45],["Cru","Croix du Sud",-172.46,-59.66],["Cyg","Cygne",-57.9,40.33],["Del","Dauphin",-50.08,14.6],["Dor","Dorade",77.36,-59.11],["Dra","Dragon",-85.68,63.44],["Equ","Petit Cheval",-41.61,8.46],["Eri","Eridan",52.13,-25.97],["For","Fourneau",40.47,-30.23],["Gem","Gémeaux",106.04,22.89],["Gru","Grue",-23.06,-45.03],["Her","Hercule",-105.48,32.46],["Hor","Horloge",45.71,-54.0],["Hya","Hydre Femelle",98.4,-9.17],["Hyi","Hydre Mâle",32.83,-69.61],["Ind","Indien",-44.51,-52.23],["Lac","Lézard",-23.45,46.18],["Leo","Lion",157.2,18.55],["LMi","Petit Lion",154.01,35.27],["Lep","Lièvre",83.13,-17.23],["Lib","Balance",-130.33,-19.28],["Lup","Loup",-128.1,-41.31],["Lyn","Lynx",121.68,46.12],["Lyr","Lyre",-78.15,36.77],["Men","Table",81.25,-74.34],["Mic","Microscope",-44.65,-36.13],["Mon","Licorne",104.07,-0.26],["Mus","Mouche",-120.77,-69.25],["Nor","Règle",-116.84,-47.46],["Oct","Octant",-84.91,-81.53],["Oph","Ophiuchus",-105.0,-7.95],["Ori","Orion",81.69,6.46],["Pav","Paon",-66.27,-65.19],["Peg","Pégase",-18.4,20.78],["Per","Persée",50.52,45.0],["Phe","Phénix",13.82,-46.43],["Pic","Peintre",92.11,-56.39],["Psc","Poissons",8.61,9.58],["PsA","Poisson Austral",-23.29,-31.14],["Pup","Poupe",115.63,-31.0],["Pyx","Boussole",128.61,-34.05],["Ret","Réticule",61.41,-62.09],["Sge","Flèche",-63.27,18.41],["Sgr","Sagittaire",-75.15,-27.64],["Sco","Scorpion",-107.98,-32.57],["Scl","Sculpteur",-1.29,-31.96],["Sct","Écu de Sobieski",-80.55,-8.97],["Ser","Serpent",-122.68,11.34],["Ser","Serpent",-89.68,-7.96],["Sex","Sextant",153.76,-2.96],["Tau","Taureau",63.92,14.11],["Tel","Télescope",-84.41,-47.0],["Tri","Triangle",30.81,32.0],["TrA","Triangle Austral",-116.79,-67.54],["Tuc","Toucan",-10.24,-62.45],["UMa","Grande Ourse",100.52,51.55],["UMi","Petite Ourse",-99.78,79.4],["Vel","Voiles",142.29,-48.38],["Vir","Vierge",-113.59,-0.8],["Vol","Poisson Volant",122.57,-67.8],["Vul","Petit Renard",-63.24,25.14]];
    const OBLIQUITY = 23.4393 * D; // inclinaison réelle de l'équateur terrestre sur l'écliptique
    function raDecToSceneVec(raDeg, decDeg, radius) {
      const ra = raDeg * D, dec = decDeg * D;
      const xEq = Math.cos(dec) * Math.cos(ra), yEq = Math.cos(dec) * Math.sin(ra), zEq = Math.sin(dec);
      // Équatorial → écliptique : rotation de l'obliquité autour de l'axe de l'équinoxe vernal.
      const yEc = yEq * Math.cos(OBLIQUITY) + zEq * Math.sin(OBLIQUITY);
      const zEc = -yEq * Math.sin(OBLIQUITY) + zEq * Math.cos(OBLIQUITY);
      return new THREE.Vector3(xEq * radius, zEc * radius, -yEc * radius); // même repère que les planètes (z = -y écliptique)
    }
    const CONST_RADIUS = 340;
    const constPos = new Float32Array((CONST_SEGMENTS.length / 2) * 3);
    for (let i = 0; i < CONST_SEGMENTS.length; i += 2) {
      const v = raDecToSceneVec(CONST_SEGMENTS[i], CONST_SEGMENTS[i + 1], CONST_RADIUS);
      const j = (i / 2) * 3;
      constPos[j] = v.x; constPos[j + 1] = v.y; constPos[j + 2] = v.z;
    }
    const constGeo = new THREE.BufferGeometry();
    constGeo.setAttribute("position", new THREE.BufferAttribute(constPos, 3));
    const constellationLines = new THREE.LineSegments(constGeo, new THREE.LineBasicMaterial({ color: 0x5b7bb0, transparent: true, opacity: 0.45 }));
    scene.add(constellationLines);
    const constellationLabelPositions = CONST_LABELS.map(([code, name, ra, dec]) => ({
      name, vec: raDecToSceneVec(ra, dec, CONST_RADIUS)
    }));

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

    /* ===== Sondes spatiales : positions réelles (JPL Horizons), distances compressées comme la scène ===== */
    const BEPI_MOI_JD = 2461366.27; // insertion en orbite autour de Mercure, 21 nov. 2026
    const spacecraftGroup = new THREE.Group();
    scene.add(spacecraftGroup);
    /* Juno (autour de Jupiter) et BepiColombo (autour de Mercure) : leurs tracés suivent la planète. */
    const junoTrail = new THREE.Group(), bepiTrail = new THREE.Group();
    scene.add(junoTrail, bepiTrail);
    function junoOffset(jd) {
      const [x, y, z] = sample("Juno", jd), d = Math.hypot(x, y, z) || 1;
      const r = 6.8 + Math.min(d / 0.039, 1) * 3.5; // périjove hors de la sphère de clic de Jupiter
      return new THREE.Vector3(x / d * r, z / d * r, -y / d * r);
    }
    function bepiOffset(jd) { // orbite polaire schématique autour de Mercure (période 75 h)
      const a = (jd / 3.125) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0);
    }
    function addTrail(parent, points, color) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 }));
      parent.add(line);
      spacecraftTrailLines.push(line);
    }
    SPACECRAFT.forEach(s => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.5, metalness: 0.4 }));
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.add(mesh);
      s.placeholderMesh = mesh; // remplacé par le vrai modèle NASA si son chargement réussit
      // Un pivot de position par sonde : un groupe partagé les superposait toutes au même point.
      s.posPivot = new THREE.Object3D();
      spacecraftGroup.add(s.posPivot);
      s.posPivot.add(hit);
      allBodies[s.key] = { mesh: hit, kind: "spacecraft", size: 0.6, parentKey: s.parent, periodDays: s.periodDays, craft: s };

      if (s.key === "Parker") {
        addTrail(scene, Array.from({ length: 241 }, (_, i) => eclToScene(parkerFromAnomaly(i / 240 * Math.PI * 2))), s.color);
      } else if (s.key === "Juno") {
        const from = nowJD() - s.periodDays;
        addTrail(junoTrail, Array.from({ length: 67 }, (_, i) => junoOffset(from + i * 0.5)), s.color);
      } else {
        const t = EPHEM[s.key], points = [];
        for (let i = 0; i < t.v.length / 3; i++) {
          if (s.key === "BepiColombo" && t.jd0 + i * t.step >= BEPI_MOI_JD) break;
          points.push(eclToScene(t.v.slice(i * 3, i * 3 + 3)));
        }
        addTrail(scene, points, s.color);
        if (s.key === "BepiColombo") addTrail(bepiTrail, Array.from({ length: 65 }, (_, i) => bepiOffset(i / 64 * 3.125)), s.color);
      }
    });

    /* ===== Vraie apparence 3D des sondes, via les modèles CAO officiels NASA (glTF) =====
       Un seul relevé par session : ces fichiers ne changent pas, inutile de les recharger.
       Échec (réseau, fichier déplacé) : la sonde garde silencieusement son octaèdre stylisé,
       jamais d'erreur visible pour l'utilisateur. La taille d'affichage dans la scène reste
       volontairement exagérée par rapport à la distance réelle entre sondes (même esprit que les
       planètes) ; la vraie dimension mesurée sur le modèle sert, elle, au comparateur de tailles
       et à la fiche de la sonde. */
    /* Taille affichée désormais proportionnelle à la vraie longueur mesurée sur chaque modèle,
       au lieu d'une seule constante appliquée à toutes les sondes : Europa Clipper (30,5 m, avec
       ses grands panneaux solaires) et New Horizons (3,0 m, sonde compacte) s'affichaient
       auparavant à la taille identique, contrairement à NASA Eyes où leur différence de taille
       réelle saute aux yeux. Bornes calées sur les longueurs réelles mesurées cette session :
       New Horizons (3,0 m, la plus petite) à Europa Clipper (30,5 m, la plus grande). */
    const SIZE_REF_MIN_M = 3, SIZE_REF_MAX_M = 31;
    const SIZE_MIN = 0.65, SIZE_MAX = 2.15;
    function displaySizeFor(realLengthM) {
      const t = Math.min(Math.max((realLengthM - SIZE_REF_MIN_M) / (SIZE_REF_MAX_M - SIZE_REF_MIN_M), 0), 1);
      return SIZE_MIN + t * (SIZE_MAX - SIZE_MIN);
    }
    function attachCraft(s, model, official, lengthM) {
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const realLengthM = lengthM || Math.max(size.x, size.y, size.z);
      if (!realLengthM || !isFinite(realLengthM)) return;
      model.position.sub(center);
      const wrapper = new THREE.Group();
      wrapper.add(model);
      const scale = displaySizeFor(realLengthM) / Math.max(size.x, size.y, size.z);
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
      s.realLengthM = official || lengthM ? realLengthM : null;
      s.hasRealModel = official;
      s.rebuilt = !official;
      if (focusKey === s.key) renderInfo(s.key); // affiche la longueur réelle si la fiche est déjà ouverte
      if (s.realLengthM) addSpacecraftToComparator(s, wrapper);
      lightUpCraft(wrapper); // après la copie destinée au comparateur
    }
    SPACECRAFT.forEach(s => {
      const url = SPACECRAFT_MODEL[s.key], built = BUILDERS[s.key];
      /* Différé : le comparateur et la fiche n'existent pas encore à ce stade. */
      if (built) setTimeout(() => attachCraft(s, built.build(THREE), false, built.lengthM), 0);
      if (!url) return;
      gltfLoader.load(url, gltf => {
        stripFrames(gltf.scene);
        attachCraft(s, gltf.scene, true);
      }, undefined, () => { /* échec silencieux : le placeholder reste en place */ });
    });

    /* ===== Mise à jour des positions, pilotée par l'horloge simulée ===== */
    function updatePositions() {
      planetPivots.forEach(pp => { pp.pivot.rotation.y = angleAt(pp.elKey, simJD); });
      Object.values(allBodies).forEach(b => {
        if ((b.kind === "moon" || b.kind === "spacecraft") && b.pivot && b.periodDays) {
          b.pivot.rotation.y = ((simJD / b.periodDays) % 1) * Math.PI * 2;
        }
      });
      const jupiter = planetByKey("Jupiter").mesh.getWorldPosition(junoTrail.position);
      const mercury = planetByKey("Mercure").mesh.getWorldPosition(bepiTrail.position);
      const inMercuryOrbit = simJD >= BEPI_MOI_JD;
      bepiTrail.visible = inMercuryOrbit;
      allBodies.BepiColombo.periodDays = inMercuryOrbit ? 3.125 : undefined;
      SPACECRAFT.forEach(s => {
        let p;
        if (s.key === "Parker") p = eclToScene(parkerAt(simJD));
        else if (s.key === "Juno") p = junoOffset(simJD).add(jupiter);
        else if (s.key === "BepiColombo" && inMercuryOrbit) p = bepiOffset(simJD).add(mercury);
        else p = keepOutsidePlanets(eclToScene(sample(s.key, simJD)));
        s.posPivot.position.copy(p);
      });
      extras?.update(simJD);
    }
    /* Une sonde en plein survol est écartée du globe de la planète, très agrandi dans la scène. */
    const planetPos = new THREE.Vector3();
    function keepOutsidePlanets(p) {
      planetPivots.forEach(pp => {
        pp.mesh.getWorldPosition(planetPos);
        const min = pp.hitRadius + 0.6;
        if (p.distanceTo(planetPos) >= min) return;
        const dir = p.clone().sub(planetPos);
        if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
        p.copy(planetPos).addScaledVector(dir.normalize(), min);
      });
      return p;
    }

    /* ===== Étiquettes + panneau d'info + menu latéral ===== */
    const labelLayer = document.createElement("div");
    labelLayer.className = "planet-labels";
    hero.appendChild(labelLayer);

    /* Noms des constellations : simples étiquettes projetées, sans anti-chevauchement (fond
       d'atlas céleste — un léger chevauchement occasionnel est normal, comme sur une vraie
       carte du ciel) ni interaction ; visibles seulement si le calque est actif. */
    const constellationLabelLayer = document.createElement("div");
    constellationLabelLayer.className = "constellation-labels";
    hero.appendChild(constellationLabelLayer);
    let constellationsVisible = true;
    const constellationLabelEls = constellationLabelPositions.map(c => {
      const el = document.createElement("span");
      el.className = "constellation-label";
      el.textContent = c.name;
      constellationLabelLayer.appendChild(el);
      return { el, vec: c.vec };
    });
    const constVecProj = new THREE.Vector3();
    function updateConstellationLabels() {
      if (!constellationsVisible) return;
      const w = hero.clientWidth, h = hero.clientHeight;
      constellationLabelEls.forEach(({ el, vec }) => {
        constVecProj.copy(vec).project(camera);
        if (constVecProj.z > 1 || constVecProj.z < -1) { el.style.display = "none"; return; }
        el.style.display = "";
        el.style.left = ((constVecProj.x * 0.5 + 0.5) * w) + "px";
        el.style.top = ((1 - (constVecProj.y * 0.5 + 0.5)) * h) + "px";
      });
    }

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
    function addLabel(key, name, sub, cls) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "planet-label" + (cls || "");
      el.innerHTML = '<span class="planet-label-name">' + name + "</span>" + (sub ? '<span class="planet-label-dist">' + sub + "</span>" : "");
      el.addEventListener("click", (e) => { e.stopPropagation(); selectBody(key); });
      el.style.display = "none";
      labelLayer.appendChild(el);
      labelEls[key] = el;
    }
    Object.keys(allBodies).forEach(key => {
      const b = allBodies[key];
      const t = bodyLabelText(key, b);
      addLabel(key, t.name, t.sub, (b.kind === "moon" ? " is-moon" : "") + (b.kind === "spacecraft" ? " is-craft" : ""));
    });

    const extras = createExtras({ THREE, scene, allBodies, planets: planetPivots, moons: MOONS, eclToScene, auToSceneRadius, moonColor,
      real: REAL, spacecraft: SPACECRAFT, keepOutsidePlanets, mergeVertices, envMap: craftEnvironment, lightCraft: lightUpCraft, gltfLoader, addLabel: (key, name) => addLabel(key, name, "", (key === "sc~iss" ? " is-iss-hidden" : "") + (key.startsWith("sc~") ? " is-craft" : key.startsWith("mn~") ? " is-moon" : "")), getJD: () => simJD });

    const infoPanel = document.createElement("div");
    infoPanel.className = "hero-info";
    hero.appendChild(infoPanel);

    /* Panneau "À propos" : décrit la scène elle-même, pas un corps précis */
    const aboutPanel = document.createElement("div");
    aboutPanel.className = "hero-about";
    aboutPanel.innerHTML =
      '<button type="button" class="hero-info-close">✕</button>' +
      `<div class="hero-about-inner">
        <h2>Votre système solaire</h2>
        <h3>En temps réel, avec des données réelles</h3>
        <p>Bienvenue dans <strong>Almageste</strong>. Cette vue simulée du système solaire vous fait voyager parmi les planètes, leurs lunes, les astéroïdes, les comètes et les engins qui les explorent. Vous pouvez avancer ou remonter le temps, suivre une sonde en route vers sa cible, comparer la taille de deux mondes ou retrouver les constellations en arrière-plan.</p>
        <p>Les planètes sont placées là où elles se trouvent aujourd'hui, et le menu rassemble plusieurs centaines d'objets à visiter, chacun avec sa fiche en français.</p>

        <h4>Pour bien naviguer</h4>
        <ul class="hero-about-tips">
          <li><strong>Tourner.</strong> Cliquez et glissez, à la souris comme au trackpad ; sur téléphone, glissez un doigt. La vue tourne à 360°, y compris par-dessus et par-dessous le système.</li>
          <li><strong>Zoomer.</strong> Sur ordinateur, molette, balayage à deux doigts ou pincement sur le trackpad. Sur téléphone, écartez ou rapprochez deux doigts. Les boutons <b>+</b> et <b>−</b> font la même chose.</li>
          <li><strong>Voyager dans le temps.</strong> La barre du bas met en pause, accélère (⏩) ou inverse (⏪) l'écoulement du temps, du temps réel jusqu'à 20 000 jours par seconde. « Aujourd'hui » ramène à l'instant présent, signalé par « LIVE ».</li>
          <li><strong>Visiter un astre.</strong> Cliquez sur un nom ou un objet pour vous y rendre et ouvrir sa fiche. « Proche », « Système » et « Suivre » changent le point de vue ; « « » replie la fiche, « ✕ » la ferme.</li>
          <li><strong>Menu et recherche.</strong> « ☰ Explorer », en haut à droite, classe les planètes et lunes, les planètes naines et astéroïdes, les comètes, les sondes et satellites. Cherchez par nom ou parcourez les listes de A à Z.</li>
          <li><strong>Récits.</strong> Dans le menu, chaque récit vous emmène à la date d'un événement de 2026 : Artemis II, le télescope Roman, Voyager 1 à un jour-lumière, BepiColombo à Mercure, Europa Clipper au-dessus de la Terre.</li>
          <li><strong>Comparer les tailles.</strong> Le bouton « ⇄ Comparer » d'une fiche ou du menu place deux objets côte à côte à la même échelle.</li>
          <li><strong>Barre du temps.</strong> Faites-la glisser par la poignée ⠿ ; « – » la réduit en un bouton « Live », que l'on peut aussi déplacer.</li>
          <li><strong>Calques.</strong> Le bouton <b>⧉</b> affiche ou masque les noms, les orbites, les trajectoires des sondes, les astéroïdes et comètes, les constellations.</li>
          <li><strong>Affichage.</strong> <b>◐</b> passe d'un éclairage réaliste à un éclairage uniforme, <b>⛶</b> ouvre le plein écran, <b>↕</b> replie la barre d'outils. Le logo, en haut à gauche, ramène à l'accueil.</li>
        </ul>

        <h4>Légende</h4>
        <ul class="hero-about-legend">
          <li><span class="hero-about-swatch" style="color:var(--gold)"></span>Planètes et lunes</li>
          <li><span class="hero-about-swatch" style="color:var(--amber)"></span>Sondes spatiales</li>
          <li><span class="hero-about-swatch line" style="color:var(--line)"></span>Orbites des planètes, des lunes, des astéroïdes et des comètes</li>
          <li><span class="hero-about-swatch line" style="color:var(--amber)"></span>Trajectoires des sondes (JPL Horizons)</li>
          <li><span class="hero-about-swatch line" style="color:#5b7bb0"></span>Constellations (88 figures de l'Union astronomique internationale)</li>
        </ul>

        <h4>Ce qui est fidèle, ce qui est simplifié</h4>
        <ul class="hero-about-tips">
          <li><strong>Positions.</strong> Les planètes suivent des éphémérides képlériennes ; les trajectoires des grandes sondes viennent de JPL Horizons. Il ne s'agit pas de télémétrie en direct.</li>
          <li><strong>Échelles.</strong> Les distances et les tailles sont compressées pour que tout reste visible. Seul l'outil de comparaison respecte les proportions.</li>
          <li><strong>Petits corps.</strong> Neuf astéroïdes ont la forme publiée par la NASA. Les autres, comètes comprises, ont une apparence générée : leur relief et leur teinte sont illustratifs.</li>
          <li><strong>Engins.</strong> Plusieurs sondes utilisent les modèles 3D officiels de la NASA. Les satellites du catalogue sont placés de façon schématique, et le modèle d'une mission terminée est montré à titre d'illustration. Lucy, BepiColombo, Psyche et JUICE sont des reconstructions simplifiées.</li>
          <li><strong>Statuts.</strong> L'état des missions a été relevé le 16 décembre 2026 ; il peut avoir changé depuis.</li>
        </ul>

        <p class="hero-info-note">Sources : JPL Horizons et Small-Body Database, NASA (modèles 3D), agences spatiales et registre CelesTrak (statuts). Textures NASA / Solar System Scope, licence CC BY 4.0.</p>
      </div>`;
    hero.appendChild(aboutPanel);
    const closeAbout = () => {
      aboutPanel.classList.remove("visible");
      hero.querySelector("#tool-info")?.classList.remove("is-active");
    };
    aboutPanel.querySelector(".hero-info-close").addEventListener("click", closeAbout);
    window.addEventListener("keydown", e => { if (e.key === "Escape" && aboutPanel.classList.contains("visible")) closeAbout(); });

    const CAM_MODES = [["nearby", "◎", "Proche"], ["system", "○", "Système"], ["follow", "⟳", "Suivre"]];
    function renderInfo(key) {
      if (!key) { infoPanel.classList.remove("visible"); return; }
      const b = allBodies[key];
      const collapsed = infoPanel.classList.contains("is-collapsed");
      let html = '<div class="hero-info-head"><button type="button" class="hero-info-collapse" title="Replier / déplier">' + (collapsed ? "»" : "«") + '</button><div class="hero-cam-modes">' +
        CAM_MODES.map(([m, icon, label]) => '<button type="button" class="cam-btn' + (cameraMode === m ? " is-active" : "") + '" data-cam="' + m + '" title="' + label + '"><span class="cam-btn-icon">' + icon + '</span><span class="cam-btn-label">' + label + "</span></button>").join("") +
        '</div><button type="button" class="hero-info-close" title="Fermer">✕</button></div>';
      if (b.kind === "extra") {
        html += extras.info(key);
      } else if (key === "Soleil") {
        const r = REAL.Soleil;
        html += '<h4>Soleil</h4><p class="hero-info-sub">☉ Étoile</p><p>' + r.desc + "</p>" +
          '<ul><li><span>Diamètre</span><strong>' + Math.round(r.diameterKm).toLocaleString("fr-FR") + " km</strong></li></ul>" +
          relatedChipsHtml("Soleil");
      } else if (b.kind === "planet") {
        const r = REAL[key];
        const earthD = REAL.Terre.diameterKm;
        const ratio = (r.diameterKm / earthD);
        html += "<h4>" + r.label + "</h4><p class=\"hero-info-sub\">🪐 Planète</p><p>" + r.desc + "</p><ul>" +
          '<li><span>Diamètre</span><strong>' + Math.round(r.diameterKm).toLocaleString("fr-FR") + " km (" + ratio.toFixed(2).replace(".", ",") + "× la Terre)</strong></li>" +
          '<li><span>Distance au Soleil</span><strong>' + fmtDist(r.distKm) + " (" + r.au.toString().replace(".", ",") + " UA)</strong></li>" +
          '<li><span>Période orbitale</span><strong>' + fmtPeriod(r.periodDays) + "</strong></li>" +
          '<li><span>Lunes connues</span><strong>' + r.moons + "</strong></li></ul>" +
          (MOONS[key] ? '<p class="hero-info-note">' + MOONS[key].length + " lunes nommées affichées ci-contre, à l'échelle logarithmique.</p>" : "") +
          moonChipsHtml(key) +
          relatedChipsHtml(key);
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
        const coverage = {
          Parker: " Orbite elliptique calculée depuis les éléments JPL, valable depuis novembre 2024. Le Soleil étant très agrandi dans la scène, la sonde paraît plus proche de lui qu'en réalité au plus près.",
          BepiColombo: " L'orbite dessinée autour de Mercure est schématique ; données jusqu'en avril 2027.",
          Juno: " Position relative à Jupiter ; données jusqu'en septembre 2028.",
          Voyager1: " Données jusqu'à fin 2029.", Voyager2: " Données jusqu'à fin 2029.", NewHorizons: " Données jusqu'à fin 2029."
        }[c.key] || " Données de novembre 2024 à fin 2029.";
        const posNote = '<p class="hero-info-note">Position d\'après JPL Horizons (relevé du 16 déc. 2026) : directions fidèles, distances compressées comme le reste de la scène.' + coverage + "</p>";
        const modelLine = c.hasRealModel ?
          "<ul><li><span>Longueur (boîte englobante réelle)</span><strong>" + fmtSizeM(c.realLengthM) + "</strong></li></ul>" +
          '<p class="hero-info-note">Apparence et dimension réelles : modèle 3D officiel NASA (données CAO), chargé au démarrage.</p>' :
          c.rebuilt ? (c.realLengthM ? "<ul><li><span>Envergure publiée</span><strong>" + fmtSizeM(c.realLengthM) + "</strong></li></ul>" : "") +
          '<p class="hero-info-note">Modèle reconstruit d\'après les caractéristiques publiées : représentation simplifiée, pas un modèle officiel.</p>' : "";
        const eph = EPHEM[c.key], range = c.key === "Parker" ? [2460615, 2462502] : eph && eph.v ? [eph.jd0, eph.jd0 + eph.step * (eph.v.length / 3 - 1)] : null;
        html += "<h4>" + c.name + "</h4><p class=\"hero-info-sub\">🛰 Sonde · Lancement : " + c.launch + "</p><p>" + c.desc + "</p>" + modelLine + posNote + missionHtml(c.key, range, nowJD());
      }
      if (key === "sc~iss") html += '<button type="button" class="hero-info-chip hero-info-issmap">🌍 Voir la carte du monde ISS (en direct)</button>';
      if (COMPARE_ITEMS.some(it => it.key === key)) html += '<button type="button" class="hero-info-chip hero-info-compare">⇄ Comparer sa taille</button>';
      html += '<button type="button" class="hero-info-chip hero-info-vega">✦ Demander à Véga</button>';
      infoPanel.innerHTML = html;
      // Le nom prend place dans l'en-tête, les modes de caméra sur leur propre ligne dessous.
      const head = infoPanel.querySelector(".hero-info-head");
      const title = infoPanel.querySelector(":scope > h4");
      if (title) head.insertBefore(title, head.querySelector(".hero-info-close"));
      head.after(head.querySelector(".hero-cam-modes"));
      infoPanel.scrollTop = 0;
      infoPanel.classList.add("visible");
      infoPanel.querySelector(".hero-info-close").addEventListener("click", () => selectBody(null));
      infoPanel.querySelector(".hero-info-collapse").addEventListener("click", (e) => {
        infoPanel.classList.toggle("is-collapsed");
        e.currentTarget.textContent = infoPanel.classList.contains("is-collapsed") ? "»" : "«";
      });
      infoPanel.querySelectorAll(".cam-btn").forEach(btn => btn.addEventListener("click", () => setCameraMode(btn.dataset.cam)));
      infoPanel.querySelector(".hero-info-issmap")?.addEventListener("click", () => { showISS("orbite").catch(() => {}); });
      infoPanel.querySelector(".hero-info-compare")?.addEventListener("click", () => compare.open(key));
      infoPanel.querySelector(".hero-info-vega").addEventListener("click", () => companion.open());
      infoPanel.querySelectorAll(".ev-go").forEach(btn => btn.addEventListener("click", () => goToDate(+btn.dataset.jd)));
      infoPanel.querySelectorAll(".hero-info-chip[data-goto]").forEach(btn => btn.addEventListener("click", () => selectBody(btn.dataset.goto)));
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
      if (b.kind === "extra") return b.viewRadius;
      return 20;
    }
    function followRadiusFor(key) {
      if (key === "Soleil") return 55;
      const b = allBodies[key];
      if (!b) return 95;
      if (b.kind === "planet") return Math.max(b.size * 20, 30);
      if (b.kind === "moon") return Math.max(b.size * 40, 15);
      if (b.kind === "spacecraft") return 20;
      if (b.kind === "extra") return Math.max(b.viewRadius * 3, 15);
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
      if (key && !allBodies[key] && !extras.ensure(key)) return;
      extras.focus(key);
      if (activeMoonGroupKey && activeMoonGroupKey !== key) {
        const stillRelevant = key && allBodies[key] && (allBodies[key].parentKey === activeMoonGroupKey || key === activeMoonGroupKey);
        if (!stillRelevant) { setMoonGroupVisible(activeMoonGroupKey, false); activeMoonGroupKey = null; }
      }
      const previousKey = focusKey;
      focusKey = key;
      if (key) infoPanel.classList.remove("is-collapsed"); // toute sélection (même répétée) rouvre la fiche
      renderInfo(key);
      updateMenuSelection(key);
      companion?.refresh();
      if (key === null) { cameraMode = "nearby"; radius = 95; return; }
      const b = allBodies[key];
      if (key !== "Soleil" && b) {
        if (b.kind === "planet" && moonGroupByPlanet[key]) { setMoonGroupVisible(key, true); activeMoonGroupKey = key; }
        else if ((b.kind === "moon" || b.kind === "extra") && b.parentKey && b.parentKey !== activeMoonGroupKey) { setMoonGroupVisible(b.parentKey, true); activeMoonGroupKey = b.parentKey; }
      }
      /* Choisir un nouveau corps doit toujours en offrir une vue rapprochée : si le mode caméra
         restait sur "Système" (ou "Suivre") d'une sélection précédente, le prochain corps —
         une petite lune, par exemple — s'affichait minuscule et impossible à zoomer dessus
         (zoomBounds restait calé sur l'échelle du système entier). Seul un re-clic sur le corps
         déjà sélectionné garde le mode choisi. */
      if (key !== previousKey) cameraMode = "nearby";
      stabilizeRateFor(key);
      applyCameraMode();
      /* Objet placé près d'un astre : la caméra se met de son côté pour voir l'astre derrière lui. */
      if (b && b.offset) { theta = Math.atan2(b.offset.z, b.offset.x) + 0.45; phi = 1.25; }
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
      if (b.kind === "extra") return { min: Math.max(b.viewRadius * 0.4, 1.5), max: Math.max(b.viewRadius * 8, 30) };
      return { min: Math.max(b.size * 1.8, 2), max: Math.max(b.size * 45, 20) };
    }
    function updateCamera() {
      const t = currentTarget();
      camera.position.set(t.x + radius * Math.sin(phi) * Math.cos(theta), t.y + radius * Math.cos(phi), t.z + radius * Math.sin(phi) * Math.sin(theta));
      // La verticale de l'écran suit la caméra : on peut passer par-dessus les pôles sans bascule.
      camera.up.set(-Math.cos(phi) * Math.cos(theta), Math.sin(phi), -Math.cos(phi) * Math.sin(theta));
      camera.lookAt(t);
    }

    function orbit(dx, dy) {
      const side = Math.sin(phi) < 0 ? -1 : 1; // tête en bas, le sens horizontal reste naturel
      theta -= dx * 0.009 * side;
      phi = (phi - dy * 0.005) % (Math.PI * 2);
    }
    function zoomTo(value) {
      const { min, max } = zoomBounds();
      radius = Math.min(Math.max(value, min), max);
    }

    document.getElementById("hero-enter")?.addEventListener("click", () => {
      hero.querySelector(".hero-legend")?.removeAttribute("open"); // l'accueil se retrouve légende fermée
      hero.classList.add("revealed");
    });

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    function pickAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const entries = Object.entries(allBodies).filter(([k, b]) => b.kind === "extra" ? b.shown : b.kind !== "moon" || moonGroupByPlanet[b.parentKey]?.visible);
      const hits = raycaster.intersectObjects(entries.map(([, b]) => b.mesh), false);
      if (hits.length) {
        const found = entries.find(([, b]) => b.mesh === hits[0].object);
        if (found) selectBody(found[0]);
      }
    }
    /* Sur écran tactile : un doigt fait tourner, deux doigts qu'on écarte ou rapproche zooment. */
    const fingers = new Map();
    let pinch = null;
    const spread = () => { const [p, q] = [...fingers.values()]; return Math.max(Math.hypot(p.x - q.x, p.y - q.y), 1); };
    const lift = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; };
    canvas.addEventListener("pointerdown", e => {
      if (e.pointerType === "touch") {
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.size > 1) { dragging = false; if (fingers.size === 2) pinch = { distance: spread(), radius }; return; }
      }
      dragging = true; lastX = e.clientX; lastY = e.clientY; downX = e.clientX; downY = e.clientY;
    });
    window.addEventListener("pointercancel", e => { lift(e); dragging = false; });
    window.addEventListener("pointerup", e => {
      lift(e);
      /* Un vrai clic bouge rarement de 0px, surtout au trackpad : un seuil de 6px traitait la
         plupart des clics comme des glissés de rotation, et un clic direct sur une planète ou
         une lune (par opposition à un clic sur son étiquette) ne sélectionnait jamais rien. */
      if (dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < 14 && hero.classList.contains("revealed")) pickAt(e.clientX, e.clientY);
      dragging = false;
    });
    window.addEventListener("pointermove", e => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) { zoomTo(pinch.radius * pinch.distance / spread()); return; }
      if (!dragging) return;
      orbit(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX; lastY = e.clientY;
    });
    /* Molette et balayage à deux doigts zooment ; le pincement du trackpad aussi. */
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 40 : 1;
      if (e.ctrlKey) zoomTo(radius * Math.exp(Math.max(-25, Math.min(25, e.deltaY)) * 0.01)); // pincement
      else zoomTo(radius + e.deltaY * unit * 0.08);
    }, { passive: false });
    // Safari signale le pincement par ses propres événements.
    let pinchRadius = 0;
    canvas.addEventListener("gesturestart", e => { e.preventDefault(); pinchRadius = radius; });
    canvas.addEventListener("gesturechange", e => { e.preventDefault(); if (!fingers.size) zoomTo(pinchRadius / e.scale); });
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
    let updateIssPin = () => {};
    function updateLabels() {
      const w = hero.clientWidth, h = hero.clientHeight;
      const visible = [];
      Object.keys(allBodies).forEach(key => {
        const b = allBodies[key], el = labelEls[key];
        const isMoonHidden = b.kind === "moon" && !moonGroupByPlanet[b.parentKey]?.visible;
        const isCraftMoonHidden = b.kind === "spacecraft" && b.parentKey && !moonGroupByPlanet[b.parentKey]?.visible;
        if (isMoonHidden || isCraftMoonHidden) { el.style.display = "none"; return; }
        if (b.kind === "extra" ? !b.shown : !persistentLabelKeys.has(key) && focusKey !== key) { el.style.display = "none"; return; }
        /* Sur petit écran, les 8 étiquettes de sondes affichées en permanence (souvent de longs
           noms) se chevauchent en permanence faute de place — on ne les garde que si c'est
           justement la sonde qu'on regarde. Les planètes restent toujours visibles. */
        if (w < 480 && b.kind === "spacecraft" && key !== focusKey) { el.style.display = "none"; return; }
        b.mesh.getWorldPosition(labelPos);
        labelPos.project(camera);
        if (labelPos.z > 1 || labelPos.z < -1) { el.style.display = "none"; return; }
        /* Hors champ : pas d'étiquette rabattue sur le bord de l'écran. */
        if (key !== focusKey && (Math.abs(labelPos.x) > 1 || Math.abs(labelPos.y) > 1)) { el.style.display = "none"; return; }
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
    menuToggle.innerHTML = '☰<span class="menu-word"> Explorer</span>';
    menuToggle.setAttribute("aria-label", "Explorer");
    hero.appendChild(menuToggle);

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

    COMPARE_ITEMS.forEach(it => {
      it.type = it.key === "Soleil" ? "Étoile" : it.group === "Lunes" ? "Lune de " + it.sub
        : ["Jupiter", "Saturne"].includes(it.key) ? "Géante gazeuse" : ["Uranus", "Neptune"].includes(it.key) ? "Géante de glace" : "Tellurique";
    });

    /* Position héliocentrique écliptique (UA) à la date affichée ; une lune est prise au centre de sa planète. */
    const AU_KM = 1.495978707e8;
    COMPARE_ITEMS.push(...extras.compareItems);
    function positionAU(key) {
      if (key === "sc~iss") key = "Terre"; // la station orbite autour de la Terre : on la place à la Terre
      if (extras.has(key)) return extras.positionAU(key, positionAU) || [0, 0, 0];
      const base = key.split(":")[0];
      if (base === "Soleil") return [0, 0, 0];
      if (EL3D[base]) return helio3D(base, (simJD - 2451545) / 36525);
      if (base === "Parker") return parkerAt(simJD);
      if (base === "Juno") return sample("Juno", simJD).map((v, i) => v + positionAU("Jupiter")[i]);
      return sample(base, simJD);
    }
    function distanceBetween(ka, kb) {
      if ([ka, kb].sort().join("+") === "Terre+sc~iss") return { text: () => "≈ 420 km (altitude de l'orbite)", note: "La station tourne autour de la Terre, à 400–420 km d'altitude" };
      const [pa, ia] = ka.split(":"), [pb, ib] = kb.split(":");
      if (extras.has(ka) || extras.has(kb)) {
        const a = positionAU(ka), c = positionAU(kb);
        const km = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) * AU_KM;
        const date = new Date((simJD - 2440587.5) * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
        return { km, text: f => "≈ " + f(Number(km.toPrecision(3))), note: "Calculée pour le " + date + " (orbite képlérienne)" };
      }
      const day = "Calculée pour le " + new Date((simJD - 2440587.5) * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
      if (pa === pb && (ia || ib)) { // lune ↔ sa planète, ou deux lunes d'une même planète
        const orbit = name => MOONS[pa].find(m => m.name === name).aKm;
        if (!ia || !ib) { const km = orbit(ia || ib); return { km, text: f => f(km), note: "Distance moyenne de l'orbite" }; }
        const lo = Math.abs(orbit(ia) - orbit(ib)), hi = orbit(ia) + orbit(ib);
        return { text: f => "de " + f(lo) + " à " + f(hi), note: "Varie selon la place des deux lunes sur leurs orbites" };
      }
      const pair = [ka, kb].sort().join("+");
      if (pair === "BepiColombo+Mercure" && simJD >= BEPI_MOI_JD) return { text: () => "en orbite autour de Mercure", note: "Orbite de transfert, quelques milliers à quelques dizaines de milliers de km" };
      const a = positionAU(ka), b = positionAU(kb);
      const km = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * AU_KM;
      return { km, text: f => "≈ " + f(Number(km.toPrecision(3))), note: day + (ia || ib ? " (lune prise au centre de sa planète)" : "") };
    }
    const compare = createCompare({ THREE, hero, items: COMPARE_ITEMS, loadTex, moonColor, distance: distanceBetween });

    /* Ajoute une sonde au comparateur une fois son vrai modèle 3D chargé et sa longueur mesurée. */
    function addSpacecraftToComparator(s, wrapper) {
      const model = wrapper.children[0].clone(true); // modèle centré, en mètres, sans l'échelle d'affichage de la scène
      const holder = new THREE.Group();
      holder.add(model);
      COMPARE_ITEMS.push({ key: s.key, label: s.name, group: "Sondes", sizeM: s.realLengthM, type: "Sonde spatiale", model: holder });
      compare.refresh();
    }

    /* La Station spatiale internationale (modèle officiel de la NASA) rejoint le comparateur : 109 m d'envergure. */
    gltfLoader.load(NASA_CRAFT.iss, gltf => {
      const model = gltf.scene;
      stripFrames(model);
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
      model.position.sub(box.getCenter(new THREE.Vector3()));
      const scaled = new THREE.Group(); scaled.add(model);
      scaled.scale.setScalar(109 / Math.max(size.x, size.y, size.z)); // le modèle est ramené à l'envergure réelle : 109 m
      const holder = new THREE.Group(); holder.add(scaled);
      COMPARE_ITEMS.push({ key: "sc~iss", label: "Station spatiale internationale", group: "Satellites et stations", sizeM: 109, statLabel: "Envergure", type: "Station spatiale habitée", model: holder });
      compare.refresh();
    }, undefined, () => { /* échec silencieux : la station reste absente du comparateur */ });

    /* Place la scène à une date, en pause (événements de mission, actualités). */
    function goToDate(jd) {
      simJD = jd;
      rateIdx = RATE_LADDER.indexOf(REAL_RATE); simRunning = false; followsNow = false;
      refreshTimebar(); updatePositions();
    }

    const menu = createMenu({
      hero, items: extras.items, stories: extras.stories, brandIcon: hero.querySelector(".hero-logo-mark").outerHTML,
      onSelect: key => selectBody(key),
      onCompare: () => compare.open(focusKey),
      onHome: () => goHome(),
      onStory: story => {
        goToDate(Date.parse(story.date + "T12:00:00Z") / 86400000 + 2440587.5);
        selectBody(story.target);
        const note = document.createElement("p");
        note.className = "hero-info-story";
        note.innerHTML = "<strong>" + story.label + " · " + story.title + "</strong><br>" + story.text;
        infoPanel.querySelector(".hero-cam-modes").after(note);
      }
    });
    function updateMenuSelection(key) { menu.setActive(key); }

    /* ===== Véga, la compagne IA : ce qu'elle voit de la scène et ce qu'elle peut y faire ===== */
    const frDate = jd => new Date((jd - 2440587.5) * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    function findObject(query) {
      const q = foldAccents(query).trim().replace(/^(la |le |les |l['’])/, "");
      if (!q) return null;
      const list = extras.items.map(it => [foldAccents(it.name), it]);
      const word = text => new RegExp("(^|[^a-z0-9])" + text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)");
      const find = test => list.find(([name]) => test(name))?.[1];
      let hit = find(n => n === q) || find(n => word(q).test(n)) || find(n => n.startsWith(q));
      /* « la comète de Halley » : on retient le mot qui désigne l'objet. */
      q.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !/^(comete|asteroide|sonde|planete|telescope|satellite|station|spatiale?|lune|naine|mission|rover)$/.test(w))
        .forEach(w => { hit = hit || find(n => word(w).test(n)); });
      return hit || null;
    }
    function sheetText() {
      return [...infoPanel.querySelectorAll("p, li, .ev-row")]
        .map(el => [...el.childNodes].map(n => n.textContent.trim()).filter(Boolean).join(" "))
        .join("\n").slice(0, 2500);
    }
    function sceneContext() {
      const b = focusKey && allBodies[focusKey];
      const c = { today: frDate(nowJD()), sceneDate: frDate(simJD), live: followsNow, name: "", sheet: "", distance: "" };
      if (!b) return c;
      c.name = infoPanel.querySelector("h4")?.textContent || "";
      c.sheet = sheetText();
      if (focusKey !== "Terre" && !focusKey.startsWith("sc~")) {
        const at = focusKey === "BepiColombo" && simJD >= BEPI_MOI_JD ? "Mercure" : focusKey;
        const p = positionAU(at), e = positionAU("Terre");
        const km = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) * AU_KM;
        if (km > 1e6) c.distance = "environ " + fmtNum(km / 1e6) + " millions de km";
      }
      return c;
    }
    const companion = setupCompanion(hero, {
      context: sceneContext,
      /* Capture de la vue 3D (sans les étiquettes HTML), réduite pour l'envoi à Véga. */
      snapshot(maxSide = 1400, quality = 0.85) {
        composer.render(); // le tampon n'est valide que dans la tâche qui vient de dessiner
        const s = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(canvas.width * s)); cv.height = Math.max(1, Math.round(canvas.height * s));
        cv.getContext("2d").drawImage(canvas, 0, 0, cv.width, cv.height);
        return cv.toDataURL("image/jpeg", quality);
      },
      has: query => !!findObject(query),
      async openISS(view) {
        try {
          hero.classList.add("revealed");
          const text = await showISS(view);
          return { ok: true, note: "🛰 Vue de la station spatiale", data: text };
        } catch { return { ok: false, data: "La vue de la station n'a pas pu se charger (globe CesiumJS ou réseau indisponible)." }; }
      },
      goTo(query) {
        const item = findObject(query);
        if (!item) return { ok: false, data: "Objet introuvable dans la scène : " + query };
        hero.classList.add("revealed");
        menu.close(); compare.close(); aboutPanel.classList.remove("visible");
        selectBody(item.key);
        if (focusKey !== item.key) return { ok: false, data: "Impossible d'afficher " + item.name + "." };
        return { ok: true, note: "↗ Vue centrée sur " + item.name, data: "Vue centrée sur " + item.name + ".\n" + sheetText() };
      },
      setDate(value) {
        if (/maintenant|aujourd/i.test(value)) {
          timebar.querySelector("#tb-now").click();
          return { ok: true, note: "⦿ Retour au temps réel", data: "La scène est revenue au temps réel." };
        }
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
        const t = m ? Date.UTC(+m[1], m[2] - 1, +m[3], 12) : NaN;
        if (!m || new Date(t).getUTCDate() !== +m[3] || +m[1] < 1800 || +m[1] > 2050) return { ok: false, data: "Date invalide : attendu AAAA-MM-JJ entre 1800 et 2050." };
        const jd = t / 86400000 + 2440587.5;
        hero.classList.add("revealed");
        goToDate(jd);
        if (focusKey) renderInfo(focusKey);
        return { ok: true, note: "◷ Scène placée au " + frDate(jd), data: "La scène montre le " + frDate(jd) + ", en pause. La position des sondes n'est connue que sur leur période de données." };
      },
      setLayer(id, visible) {
        const box = layersPanel.querySelector("#" + id);
        if (box.checked !== visible) box.click();
        const label = box.parentElement.textContent.trim();
        return { ok: true, note: (visible ? "◉ Calque affiché : " : "○ Calque masqué : ") + label, data: label + (visible ? " : affiché." : " : masqué.") };
      }
    });
    menuToggle.addEventListener("click", () => menu.toggle());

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
    const timeDock = setupTimeDock(hero, timebar);
    const tbPlay = timebar.querySelector("#tb-play"), tbDate = timebar.querySelector("#tb-date"), tbRate = timebar.querySelector("#tb-rate"), tbLive = timebar.querySelector("#tb-live");
    function refreshTimebar() {
      const d = new Date((simJD - 2440587.5) * 86400000);
      tbDate.textContent = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) + " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const r = RATE_LADDER[rateIdx];
      const isRealRate = Math.abs(r) === REAL_RATE;
      if (isRealRate) tbDate.textContent += ":" + String(d.getSeconds()).padStart(2, "0");
      tbRate.textContent = !simRunning ? "PAUSE" : isRealRate ? "TEMPS RÉEL" + (r < 0 ? " ◂" : "") : "× " + Math.abs(r).toLocaleString("fr-FR") + " J/S" + (r < 0 ? " ◂" : "");
      tbPlay.textContent = simRunning ? "⏸" : "▶";
      tbLive.classList.toggle("is-live", followsNow);
      timeDock.setLive(followsNow);
    }
    timebar.querySelector("#tb-play").addEventListener("click", () => { simRunning = !simRunning; followsNow = false; refreshTimebar(); });
    timebar.querySelector("#tb-rw").addEventListener("click", () => { rateIdx = Math.max(rateIdx - 1, 0); simRunning = true; followsNow = false; refreshTimebar(); });
    timebar.querySelector("#tb-ff").addEventListener("click", () => { rateIdx = Math.min(rateIdx + 1, RATE_LADDER.length - 1); simRunning = true; followsNow = false; refreshTimebar(); });
    timebar.querySelector("#tb-now").addEventListener("click", () => { simJD = nowJD(); rateIdx = RATE_LADDER.indexOf(REAL_RATE); simRunning = true; followsNow = true; refreshTimebar(); });
    refreshTimebar();

    /* La date et l'heure se choisissent directement : un clic sur l'horloge ouvre un sélecteur (heure locale). */
    tbDate.classList.add("is-editable");
    tbDate.title = "Cliquer pour choisir une date et une heure";
    const pad2 = n => String(n).padStart(2, "0");
    const localValue = d => d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T" + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
    tbDate.addEventListener("click", () => {
      if (timebar.querySelector(".tb-date-input")) return;
      const input = document.createElement("input");
      input.type = "datetime-local";
      input.className = "tb-date-input";
      input.step = 1;
      input.min = "1800-01-01T00:00:00"; input.max = "2050-12-31T23:59:59";
      input.value = localValue(new Date((simJD - 2440587.5) * 86400000));
      input.setAttribute("aria-label", "Date et heure de la scène");
      tbDate.hidden = true;
      tbDate.after(input);
      let finished = false;
      const finish = apply => {
        if (finished) return;
        finished = true;
        const ms = new Date(input.value).getTime();
        input.remove(); tbDate.hidden = false;
        if (apply && isFinite(ms)) {
          const y = new Date(ms).getFullYear();
          if (y >= 1800 && y <= 2050) { goToDate(ms / 86400000 + 2440587.5); if (focusKey) renderInfo(focusKey); }
        }
      };
      input.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") finish(true); else if (e.key === "Escape") finish(false); });
      input.addEventListener("change", () => { if (input.value) finish(true); });
      input.addEventListener("blur", () => setTimeout(() => finish(false), 150));
      input.focus();
      try { input.showPicker?.(); } catch { /* sélecteur indisponible : la saisie au clavier reste possible */ }
    });

    /* ===== Barre d'outils latérale façon Eyes on the Solar System ===== */
    const toolbar = document.createElement("div");
    toolbar.className = "hero-toolbar";
    toolbar.innerHTML =
      '<button type="button" class="tool-btn" id="tool-info" title="À propos du système solaire 3D">ⓘ</button>' +
      '<button type="button" class="tool-btn" id="tool-layers" title="Calques (orbites, trajectoires)">⧉</button>' +
      '<button type="button" class="tool-btn" id="tool-zoom-in" title="Zoomer">+</button>' +
      '<button type="button" class="tool-btn" id="tool-zoom-out" title="Dézoomer">−</button>' +
      '<button type="button" class="tool-btn" id="tool-brightness" title="Éclairage : realiste / lumineux">◐</button>' +
      '<button type="button" class="tool-btn" id="tool-iss" title="Station spatiale internationale en direct"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 7v10M3 9h6v6H3zM15 9h6v6h-6zM9 12h6"/></svg></button>' +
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
      '<label><input type="checkbox" id="layer-labels" checked> Noms</label>' +
      '<label><input type="checkbox" id="layer-planet-orbits" checked> Orbites des planètes</label>' +
      '<label><input type="checkbox" id="layer-moon-orbits" checked> Orbites des lunes</label>' +
      '<label><input type="checkbox" id="layer-spacecraft-trails" checked> Trajectoires des sondes</label>' +
      '<label><input type="checkbox" id="layer-small" checked> Astéroïdes et comètes</label>' +
      '<label><input type="checkbox" id="layer-small-orbits" checked> Orbites des astéroïdes et comètes</label>' +
      '<label><input type="checkbox" id="layer-constellations" checked> Constellations</label>';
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
    layersPanel.querySelector("#layer-small").addEventListener("change", (e) => {
      extras.cloud.visible = e.target.checked; extras.refreshCloud();
    });
    layersPanel.querySelector("#layer-small-orbits").addEventListener("change", (e) => {
      extras.setSmallOrbits(e.target.checked);
    });
    ["layer-planet-orbits", "layer-spacecraft-trails"].forEach(id => layersPanel.querySelector("#" + id).addEventListener("change", () => {
      extras.setOrbits(layersPanel.querySelector("#layer-planet-orbits").checked);
    }));
    layersPanel.querySelector("#layer-labels").addEventListener("change", (e) => {
      labelLayer.style.display = e.target.checked ? "" : "none";
    });
    layersPanel.querySelector("#layer-constellations").addEventListener("change", (e) => {
      constellationsVisible = e.target.checked;
      constellationLines.visible = constellationsVisible;
      constellationLabelLayer.style.display = constellationsVisible ? "" : "none";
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
      aboutPanel.scrollTop = 0;
      e.currentTarget.classList.toggle("is-active", aboutPanel.classList.contains("visible"));
    });
    toolbar.querySelector("#tool-zoom-in").addEventListener("click", zoomIn);
    toolbar.querySelector("#tool-zoom-out").addEventListener("click", zoomOut);
    toolbar.querySelector("#tool-fullscreen").addEventListener("click", toggleFullscreen);
    const showISS = async (view) => {
      /* On quitte l'univers 3D : ses panneaux ouverts (calques, à propos, menu) se referment. */
      layersPanel.classList.remove("visible"); aboutPanel.classList.remove("visible");
      toolbar.querySelectorAll("#tool-info, #tool-layers").forEach(b => b.classList.remove("is-active"));
      menu.close(); compare.close();
      const btn = toolbar.querySelector("#tool-iss");
      btn.classList.add("is-active");
      try { const m = await import("./iss.js?v=12"); return await m.openISS(hero, view); }
      finally { btn.classList.remove("is-active"); }
    };
    toolbar.querySelector("#tool-iss").addEventListener("click", () => { showISS("orbite").catch(() => {}); });
    let issWarm = false;
    const warmISS = () => { if (issWarm) return; issWarm = true; import("./iss.js?v=12").then(m => m.preloadISS()).catch(() => { issWarm = false; }); };
    ["pointerenter", "focus", "touchstart"].forEach(ev => toolbar.querySelector("#tool-iss").addEventListener(ev, warmISS, { passive: true }));
    /* ISS en 3D autour de la Terre : maquette (échelle volontairement agrandie, ~2500×) sur son orbite réelle
       (inclinaison 51,6°, période 92,9 min, rythmée par l'horloge de la scène). Position schématique :
       la position exacte se lit dans la vue en direct, qu'ouvre un clic sur « ISS ». */
    const issOrbit = new THREE.Group();
    const ISS_R = 1.5 * 1.24, ISS_K = 0.5 / 109, ISS_PERIOD_D = 92.9 / 1440;
    issOrbit.rotation.x = 51.6 * Math.PI / 180;
    const issRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos(i / 128 * Math.PI * 2) * ISS_R, 0, Math.sin(i / 128 * Math.PI * 2) * ISS_R))),
      new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.28, depthWrite: false }));
    issOrbit.add(issRing);
    const issModel = new THREE.Group(), issBody = new THREE.Group();
    issBody.scale.setScalar(ISS_K); issModel.add(issBody);
    const m = (color, extra) => new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.5, ...extra });
    const grey = m(0xb9bcc4, { emissive: 0x3a3e48 }), white = m(0xe8e8ee, { emissive: 0x4a4d57 }), panel = m(0x2a58c0, { emissive: 0x143a8a, metalness: 0.5, roughness: 0.4 });
    const part = (geo, mat, x, y, z, rz) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (rz) o.rotation.z = rz; issBody.add(o); return o; };
    part(new THREE.BoxGeometry(3, 109, 3), grey, 0, 0, 0);
    [-45.5, -28.5, 28.5, 45.5].forEach(y => [-18.5, 18.5].forEach(x => part(new THREE.BoxGeometry(35, 12, 0.5), panel, x, y, -2)));
    [-12, 12].forEach(y => part(new THREE.BoxGeometry(10, 3, 7), white, 0, y, 3));
    const cyl = (len, r, x, z, mat) => part(new THREE.CylinderGeometry(r, r, len, 14), mat, x, 0, z, Math.PI / 2);
    cyl(44, 2.2, 0, 5, white); cyl(14, 2.2, -27, 5, grey); cyl(10, 1.8, 27, 5, grey);
    part(new THREE.CylinderGeometry(2, 2, 12, 14), white, 0, 0, 11).rotation.x = Math.PI / 2;
    issOrbit.add(issModel);
    const issWorldPos = new THREE.Vector3();
    extras.follow.iss = () => { issModel.updateWorldMatrix(true, false); return issModel.getWorldPosition(issWorldPos); };
    planetByKey("Terre").mesh.add(issOrbit);
    const issTag = document.createElement("button");
    issTag.type = "button"; issTag.className = "iss-pin"; issTag.hidden = true;
    issTag.title = "Station spatiale internationale (échelle et position schématiques) : cliquer pour sa fiche";
    issTag.innerHTML = "<i></i><span>ISS</span>";
    issTag.addEventListener("click", () => selectBody("sc~iss")); // la fiche s'ouvre ; elle propose le lien vers la carte en direct
    hero.appendChild(issTag);
    const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3(), tR = new THREE.Vector3(), tX = new THREE.Vector3(), tY = new THREE.Vector3(), tZ = new THREE.Vector3(), tM = new THREE.Matrix4();
    updateIssPin = () => {
      const earth = allBodies.Terre;
      const hide = !earth || !hero.classList.contains("revealed") || document.body.classList.contains("iss-open") || compare.isOpen();
      issOrbit.visible = !hide;
      if (hide) { issTag.hidden = true; return; }
      const th = (simJD / ISS_PERIOD_D) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      issModel.position.set(c * ISS_R, 0, -s * ISS_R);
      tX.set(s, 0, c);                       // sens de marche
      tZ.set(-c, 0, s);                      // vers la Terre
      tY.crossVectors(tZ, tX);
      issModel.quaternion.setFromRotationMatrix(tM.makeBasis(tX, tY, tZ));
      issModel.getWorldPosition(tA);
      earth.mesh.getWorldPosition(tC);
      tR.setFromMatrixColumn(camera.matrixWorld, 0);
      tB.copy(tC).addScaledVector(tR, 1.5);
      const cam = camera.position;
      /* Cachée derrière la Terre ? (le segment caméra → station traverse la sphère) */
      const d = tA.clone().sub(cam), len = d.length(); d.divideScalar(len);
      const oc = tC.clone().sub(cam), t = oc.dot(d), dist2 = oc.lengthSq() - t * t;
      const behind = t > 0 && t < len && dist2 < 1.5 * 1.5;
      tA.project(camera); tC.project(camera); tB.project(camera);
      const w = hero.clientWidth, hh = hero.clientHeight;
      const rpx = Math.hypot((tB.x - tC.x) * w / 2, (tB.y - tC.y) * hh / 2);
      const x = (tA.x * 0.5 + 0.5) * w, y = (1 - (tA.y * 0.5 + 0.5)) * hh;
      if (behind || tA.z > 1 || rpx < 40 || x < 20 || x > w - 40 || y < 30 || y > hh - 20) { issTag.hidden = true; return; }
      issTag.hidden = false; warmISS();
      issTag.style.transform = "translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px) translate(-50%, 14px)";
    };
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

    /* Logo : retour à la page d'accueil sans recharger la scène (modèles 3D conservés). */
    function goHome() {
      menu.close();
      compare.close();
      [aboutPanel, layersPanel].forEach(p => p.classList.remove("visible"));
      toolbar.querySelectorAll("#tool-info, #tool-layers").forEach(b => b.classList.remove("is-active"));
      if (document.fullscreenElement) document.exitFullscreen?.();
      selectBody(null);
      theta = 0.9; phi = 1.15;
      timebar.querySelector("#tb-now").click();
      hero.classList.remove("revealed");
    }
    hero.querySelector(".hero-logo").addEventListener("click", e => { e.preventDefault(); goHome(); });
    hero.querySelector(".hero-back")?.addEventListener("click", goHome);

    updateCamera();
    updatePositions();

    let last = performance.now();
    let lastUiRefresh = 0;
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = (now - last) / 1000;
      last = now;
      if (followsNow) simJD = nowJD(); // pas de dérive après une mise en veille
      else if (simRunning && !reduceMotion) simJD += RATE_LADDER[rateIdx] * dt;
      sun.rotation.y += dt * 0.05;
      updatePositions();
      updateCamera();
      updateLabels();
      updateIssPin();
      updateConstellationLabels();
      if (now - lastUiRefresh > 1000) { refreshTimebar(); lastUiRefresh = now; }
      if (!compare.isOpen() && !document.body.classList.contains("iss-open")) composer.render(); // la scène, cachée, n'est pas redessinée
    }
    requestAnimationFrame(animate);
    /* Lien depuis la Tétrabible : ?date=AAAA-MM-JJThh:mm montre le ciel de cet instant (1800–2050), en pause. */
    const wanted = Date.parse(new URLSearchParams(location.search).get("date") || "");
    if (isFinite(wanted) && wanted > Date.UTC(1800, 0, 1) && wanted < Date.UTC(2050, 11, 31)) {
      hero.classList.add("revealed");
      goToDate(wanted / 86400000 + 2440587.5);
    }
  } catch (err) {
    hero.classList.add("no-3d");
    document.getElementById("hero-enter")?.remove();
  }
})();
