/* Modèles 3D des engins.
   - NASA_CRAFT : modèles publiés dans nasa/NASA-3D-Resources, chargés à la demande.
   - BUILDERS : engins sans modèle officiel librement disponible, reconstruits à partir de
     leurs dimensions publiées. Ce sont des représentations simplifiées, signalées comme telles. */

const repo = path => "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/" +
  path.split("/").map(encodeURIComponent).join("/") + ".glb";
const same = name => repo(name + "/" + name);
const psd = file => "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/" + file;

export const NASA_CRAFT = {
  cassini: same("Cassini-Huygens (A)"), huygens: repo("Cassini-Huygens (A)/Cassini-Huygens (A) (without Cassini)"),
  galileo: same("Galileo"), dawn: same("Dawn"), rosetta: same("Rosetta"), stardust: same("Stardust"),
  stardust_src: repo("Stardust/Stardust capsule"), deep_impact: repo("Deep Impact (EPOXI)/Deep Impact"), deep_space_1: same("Deep Space 1"),
  near_shoemaker: same("NEAR Shoemaker"), magellan: same("Magellan"), pioneer_10: same("Pioneer 10"), pioneer_11: same("Pioneer 10"),
  messenger: same("MErcury Surface, Space ENvironment, GEochemistry, and Ranging (MESSENGER)"),
  osiris_rex: repo("Origins, Spectral Interpretation, Resource Identification, and Security - Regolith Explorer (OSIRIS-REx)/OSIRIS-REx"),
  ulysses: same("Ulysses"), clementine: same("Clementine"), stereo_ahead: same("Solar TErrestrial RElations Observatory (STEREO)"),
  stereo_behind: same("Solar TErrestrial RElations Observatory (STEREO)"), soho: same("Solar and Heliospheric Observatory"),
  ace: same("Advanced Composition Explorer"), wind: same("Wind"), dscovr: same("Deep Space Climate Observatory (DSCOVR) (Triana)"),
  hubble_space_telescope: same("Hubble Space Telescope (A)"), jwst: same("James Webb Space Telescope (A)"),
  roman_space_telescope: same("Nancy Grace Roman Space Telescope (A)"), kepler_space_telescope: same("Kepler (A)"),
  tess: same("Transiting Exoplanet Survey Satellite (TESS) (B)"), spitzer: same("Spitzer Space Telescope"),
  chandra: same("Chandra X-ray Observatory"), fgrst: same("Fermi Gamma-ray Large Area Space Telescope"),
  wmap: same("Wilkinson Microwave Anisotropy Probe (WMAP)"), swift: same("Swift"), ibex: same("Interstellar Boundary Explorer (IBEX)"),
  sdo: same("Solar Dynamics Observatory"), iss: same("International Space Station (ISS) (B)"),
  aqua: same("Aqua (B)"), aura: same("Aura (B)"), terra: same("Terra"), suomi_npp: same("Suomi National Polar-orbiting Partnership (Suomi NPP)"),
  landsat_7: same("Landsat 7"), landsat_8: same("Landsat 8"), gpm: same("Global Precipitation Measurement"),
  icesat_2: same("Ice, Clouds, and Land Elevation Satellite-2 (ICESat-2) (B)"), sentinel_6: same("Jason Continuity of Service (Sentinel-6)"),
  grace_fo1: same("Gravity Recovery and Climate Experiment (GRACE) (B)"), grace_fo2: same("Gravity Recovery and Climate Experiment (GRACE) (B)"),
  lunar_reconnaissance_orbiter: same("Lunar Reconnaissance Orbiter (A)"), ladee: same("Lunar Atmosphere and Dust Environment Explorer (LADEE)"),
  mars_reconnaissance_orbiter: same("Mars Reconnaissance Orbiter (MRO) (A)"), maven: same("Mars Atmosphere and Volatile EvolutioN (MAVEN) (A)"),
  mars_odyssey: same("Mars Odyssey"), mars_global_surveyor: same("Mars Global Surveyor"),
  mars_science_laboratory: psd("c/Curiosity_static.glb"), mars_2020: same("Mars 2020 Perseverance Rover"), insight: psd("i/InSight_deployed.glb")
};

/* Retire les maillages « _root » : des repères d'export de la NASA, pas des pièces de l'engin. */
export function stripFrames(model) {
  const stray = [];
  model.traverse(o => { if (o.isMesh && o.name === "_root") stray.push(o); });
  stray.forEach(o => {
    const parent = o.parent;
    if (!parent) return;
    [...o.children].forEach(child => parent.attach(child));
    parent.remove(o);
  });
}

/* ---------- Reconstructions ---------- */
function kit(THREE) {
  const mat = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness, roughness, side: THREE.DoubleSide }, extra));
  const M = {
    foil: mat(0xd8d9dc, 0.55, 0.42), dark: mat(0x3a3f4a, 0.4, 0.55), gold: mat(0xd2a84c, 0.55, 0.42),
    white: mat(0xe9e7e0, 0.15, 0.6), cells: mat(0x26324f, 0.3, 0.45), frame: mat(0xc98d52, 0.45, 0.45)
  };
  const add = (group, geo, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const box = (g, m, w, h, d, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const rod = (g, m, from, to, r = 0.03) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), v = b.clone().sub(a);
    const mesh = add(g, new THREE.CylinderGeometry(r, r, v.length(), 8), m);
    mesh.position.copy(a).addScaledVector(v, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    return mesh;
  };
  /* parabole tournée vers +z */
  const dish = (g, radius, x, y, z) => {
    const profile = Array.from({ length: 10 }, (_, i) => new THREE.Vector2(radius * i / 9, radius * 0.22 * (i / 9) ** 2));
    const bowl = add(g, new THREE.LatheGeometry(profile, 36), M.white, x, y, z);
    bowl.rotation.x = Math.PI / 2;
    rod(g, M.dark, [x, y, z], [x, y, z + radius * 0.55], radius * 0.025);
    add(g, new THREE.CylinderGeometry(radius * 0.1, radius * 0.14, radius * 0.08, 16), M.dark, x, y, z + radius * 0.55).rotation.x = Math.PI / 2;
  };
  /* panneau solaire quadrillé dans le plan xy */
  const panel = (g, width, height, x, y, z) => {
    box(g, M.cells, width, height, 0.04, x, y, z);
    const cols = Math.max(2, Math.round(width / 0.55)), rows = Math.max(2, Math.round(height / 0.55));
    for (let i = 0; i <= cols; i++) box(g, i % cols ? M.foil : M.frame, i % cols ? 0.012 : 0.05, height, 0.06, x - width / 2 + i * width / cols, y, z);
    for (let j = 0; j <= rows; j++) box(g, j % rows ? M.foil : M.frame, width, j % rows ? 0.012 : 0.05, 0.06, x, y - height / 2 + j * height / rows, z);
  };
  return { M, add, box, rod, dish, panel };
}

/* Lucy : deux grands panneaux décagonaux d'environ 7,3 m, antenne de 2 m. */
function lucy(THREE) {
  const { M, add, box, rod, dish } = kit(THREE), g = new THREE.Group();
  box(g, M.foil, 1.9, 1.6, 1.7, 0, 0, 0);
  dish(g, 1.0, -0.2, 0.05, 1.0);
  box(g, M.dark, 0.55, 1.1, 0.7, -1.45, -0.35, 0.3); // plate-forme d'instruments
  rod(g, M.foil, [-0.9, -0.3, 0.2], [-1.45, -0.35, 0.3], 0.08);
  add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.5, 16), M.foil, -1.8, -0.5, 0.45).rotation.z = Math.PI / 2;
  add(g, new THREE.CylinderGeometry(0.35, 0.45, 0.4, 24), M.dark, 0, 0, -1.05).rotation.x = Math.PI / 2;
  const R = 3.45, SIDES = 10;
  [1, -1].forEach(side => {
    const wing = new THREE.Group();
    wing.position.set(0.25, side * (R + 0.95), -0.2);
    add(wing, new THREE.CircleGeometry(R, SIDES), M.cells);
    add(wing, new THREE.RingGeometry(R * 0.965, R, SIDES), M.frame, 0, 0, 0.02);
    add(wing, new THREE.CircleGeometry(R * 0.09, 20), M.dark, 0, 0, 0.04);
    for (let i = 0; i < SIDES; i++) {
      const a = i / SIDES * Math.PI * 2;
      rod(wing, M.frame, [0, 0, 0.03], [Math.cos(a) * R, Math.sin(a) * R, 0.03], 0.035);
      for (let ring = 1; ring < 9; ring++) { // rangées de cellules
        const r = R * (0.12 + ring * 0.095), b = a + Math.PI * 2 / SIDES;
        rod(wing, M.foil, [Math.cos(a) * r, Math.sin(a) * r, 0.015], [Math.cos(b) * r, Math.sin(b) * r, 0.015], 0.006);
      }
    }
    g.add(wing);
    rod(g, M.foil, [0.25, side * 0.8, -0.2], [0.25, side * (R + 0.95), -0.2], 0.07);
  });
  return g;
}

/* Psyche : ailes en croix, 24,8 m d'envergure. */
function psyche(THREE) {
  const { M, add, box, rod, dish, panel } = kit(THREE), g = new THREE.Group();
  box(g, M.foil, 2.4, 2.2, 3.1, 0, 0, 0);
  dish(g, 1.0, 0, 0.1, 1.65);
  [1, -1].forEach(side => {
    rod(g, M.foil, [side * 1.2, 0, 0], [side * 2.2, 0, 0], 0.1);
    panel(g, 3.2, 3.4, side * 3.8, 0, 0);
    panel(g, 3.6, 7.3, side * 7.25, 0, 0);
    panel(g, 3.2, 3.4, side * 10.7, 0, 0);
  });
  [-0.7, 0.7].forEach(x => add(g, new THREE.CylinderGeometry(0.22, 0.34, 0.5, 20), M.dark, x, -0.9, -1.75).rotation.x = Math.PI / 2);
  rod(g, M.foil, [0.6, 1.1, -0.5], [0.6, 3.1, -0.5], 0.05);
  return g;
}

/* JUICE : 27 m d'envergure, deux ailes en croix, mât du magnétomètre et antenne radar. */
function juice(THREE) {
  const { M, box, rod, dish, panel } = kit(THREE), g = new THREE.Group();
  box(g, M.gold, 2.8, 3.0, 2.6, 0, 0, 0);
  dish(g, 1.25, 0, 0.1, 1.4);
  [1, -1].forEach(side => {
    rod(g, M.foil, [side * 1.4, 0, 0], [side * 3, 0, 0], 0.1);
    panel(g, 3.4, 2.5, side * 4.8, 0, 0);
    panel(g, 3.4, 2.5, side * 8.3, 0, 0);
    panel(g, 3.4, 2.5, side * 11.8, 0, 0);
    panel(g, 3.4, 2.4, side * 8.3, 2.6, 0);
    panel(g, 3.4, 2.4, side * 8.3, -2.6, 0);
  });
  rod(g, M.dark, [0, -1.5, -0.4], [0, -11.5, -1.2], 0.07);
  rod(g, M.foil, [0, 1.3, -1.3], [0, 9, -1.3], 0.03);
  rod(g, M.foil, [0, -1.3, -1.3], [0, -7, -1.3], 0.03);
  return g;
}

/* BepiColombo en orbite : l'orbiteur européen (radiateur et aile unique) surmonté de Mio. */
function bepi(THREE) {
  const { M, add, box, rod, dish, panel } = kit(THREE), g = new THREE.Group();
  box(g, M.white, 2.2, 2.0, 1.7, 0, 0, 0);
  box(g, M.dark, 0.1, 2.1, 1.8, 1.16, 0, 0); // radiateur
  for (let i = -3; i <= 3; i++) box(g, M.foil, 0.12, 0.05, 1.8, 1.19, i * 0.28, 0);
  dish(g, 0.55, -0.45, 1.25, 0.95);
  rod(g, M.foil, [-0.45, 0.9, 0.7], [-0.45, 1.25, 0.95], 0.06);
  rod(g, M.foil, [-1.1, 0, 0], [-1.8, 0, 0], 0.07);
  [0, 1, 2].forEach(i => panel(g, 1.9, 1.9, -2.8 - i * 2.0, 0, 0));
  add(g, new THREE.CylinderGeometry(0.9, 0.9, 1.05, 8), M.gold, 0.1, -0.05, -1.45).rotation.x = Math.PI / 2;
  rod(g, M.foil, [0.9, -0.2, -1.5], [3.6, -0.4, -1.6], 0.025);
  rod(g, M.foil, [-0.7, -0.2, -1.5], [-2.2, -1.6, -1.8], 0.025);
  return g;
}

/* lengthM : envergure publiée, reprise dans la fiche et le comparateur. */
export const BUILDERS = {
  Lucy: { build: lucy, lengthM: 15.8 },
  BepiColombo: { build: bepi },
  psyche: { build: psyche, lengthM: 24.8 },
  juice: { build: juice, lengthM: 27 }
};
