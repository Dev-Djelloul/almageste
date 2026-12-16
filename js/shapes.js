/* Apparence des astéroïdes, comètes et planètes naines.
   - Quand la NASA publie un modèle de forme (nasa/NASA-3D-Resources, assets.science.nasa.gov),
     il est chargé à la demande.
   - Sinon, une forme rocheuse est générée (toujours la même pour un objet donné). Ses
     proportions suivent les dimensions de la base JPL quand elles existent ; le relief, les
     cratères et la teinte sont illustratifs. */

const STL = name => "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Printing/" +
  encodeURIComponent(name) + "/" + encodeURIComponent(name) + ".stl";

export const NASA_SHAPES = {
  "101955_bennu": STL("Asteroid 101955 Bennu"),
  "1620_geographos": STL("Asteroid 1620 Geographos"),
  "216_kleopatra": STL("Asteroid 216 Kleopatra"),
  "25143_itokawa": STL("Asteroid 25143 Itokawa"),
  "4179_toutatis": STL("Asteroid 4179 Toutatis"),
  "433_eros": STL("Asteroid 433 Eros"),
  "4486_mithra": STL("Asteroid 4486 Mithra"),
  "6489_golevka": STL("Asteroid 6489 Golevka"),
  "4_vesta": "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Vesta_1_100.glb"
};

/* ---------- Bruit et hasard déterministes ---------- */
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lattice = (x, y, z, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ s;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y, z, s) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const mix = (a, b, t) => a + (b - a) * t;
  const plane = d => mix(mix(lattice(i, j, k + d, s), lattice(i + 1, j, k + d, s), u),
    mix(lattice(i, j + 1, k + d, s), lattice(i + 1, j + 1, k + d, s), u), v);
  return mix(plane(0), plane(1), w);
}
function fbm(p, scale, s, octaves) {
  let sum = 0, amp = 0.5, f = scale;
  for (let n = 0; n < octaves; n++) { sum += amp * noise(p.x * f, p.y * f, p.z * f, s + n); f *= 2.1; amp *= 0.5; }
  return sum; // moyenne proche de 0,47
}

/* Teinte d'après le type spectral JPL (illustrative, éclaircie pour rester lisible). */
function tintFor(id, data, type) {
  const own = {
    "134340_pluto": 0xcdb59a, "136199_eris": 0xd8d6d2, "136108_haumea": 0xd9d9dc, "136472_makemake": 0xc48f70,
    "90377_sedna": 0xb9705a, "225088_gonggong": 0xb0735f, "1_ceres": 0x9d9a96, "486958_arrokoth": 0xb27a63, "16_psyche": 0xaeaba6
  }[id];
  if (own) return own;
  if (type === "comet") return 0x8a847d;
  const sp = (data && data.spec ? data.spec[0] : "").toUpperCase();
  if ("CBDPGF".includes(sp) && sp) return 0x928e89;
  if ("SQAKLR".includes(sp) && sp) return 0xb8a590;
  if ("MXE".includes(sp) && sp) return 0xaca9a4;
  if (sp === "V") return 0xb6ad9f;
  return data && data.cls === "TNO" ? 0xb0907c : 0xa8a199;
}

/* Certains fichiers NASA sont prévus pour l'impression 3D : deux moitiés posées à plat,
   côte à côte. On les recolle en superposant le contour de leurs faces de coupe. Renvoie la
   géométrie telle quelle si elle est d'un seul tenant. */
function joinHalves(THREE, geo) {
  const pos = geo.attributes.position, idx = geo.index.array, n = pos.count;
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) { parent[find(idx[t + 1])] = find(idx[t]); parent[find(idx[t + 2])] = find(idx[t]); }
  const groups = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  if (groups.size !== 2) return geo;

  const onFace = new Uint8Array(n);
  const halves = [...groups.values()].map(list => {
    let low = Infinity, high = -Infinity;
    list.forEach(i => { low = Math.min(low, pos.getZ(i)); high = Math.max(high, pos.getZ(i)); });
    list.forEach(i => { if (pos.getZ(i) - low < (high - low) * 0.012) onFace[i] = 1; });
    return { list, low, height: high - low };
  });
  const flat = t => onFace[idx[t]] && onFace[idx[t + 1]] && onFace[idx[t + 2]];
  /* contour : sommets de la face de coupe qui touchent aussi la surface extérieure */
  const rim = new Uint8Array(n);
  for (let t = 0; t < idx.length; t += 3) if (!flat(t)) for (let k = 0; k < 3; k++) if (onFace[idx[t + k]]) rim[idx[t + k]] = 1;
  const outline = h => {
    const all = h.list.filter(i => rim[i]), step = Math.max(1, Math.floor(all.length / 500));
    return all.filter((_, k) => k % step === 0).map(i => [pos.getX(i), pos.getY(i)]);
  };
  const [a, b] = halves, target = outline(a), source = outline(b).map(([x, y]) => [x, -y]); // demi-tour autour de X
  if (target.length < 3 || source.length < 3) return geo;

  const centre = pts => pts.reduce((c, p) => [c[0] + p[0] / pts.length, c[1] + p[1] / pts.length], [0, 0]);
  const nearest = q => {
    let best = null, d = Infinity;
    for (const r of target) { const e = (q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2; if (e < d) { d = e; best = r; } }
    return [best, d];
  };
  const ca = centre(target), cb = centre(source);
  /* Alignement itératif (points les plus proches), depuis douze orientations de départ. */
  let fit = null;
  for (let start = 0; start < 12; start++) {
    let angle = start / 12 * Math.PI * 2, tx = 0, ty = 0;
    const apply = ([x, y]) => [(x - cb[0]) * Math.cos(angle) - (y - cb[1]) * Math.sin(angle) + ca[0] + tx,
      (x - cb[0]) * Math.sin(angle) + (y - cb[1]) * Math.cos(angle) + ca[1] + ty];
    let error = Infinity;
    for (let step = 0; step < 25; step++) {
      const moved = source.map(apply), pairs = moved.map(q => nearest(q));
      error = pairs.reduce((sum, p) => sum + p[1], 0) / pairs.length;
      const m = centre(moved), r = centre(pairs.map(p => p[0]));
      let cos = 0, sin = 0;
      moved.forEach((q, k) => {
        const x = q[0] - m[0], y = q[1] - m[1], u = pairs[k][0][0] - r[0], v = pairs[k][0][1] - r[1];
        cos += x * u + y * v; sin += x * v - y * u;
      });
      const turn = Math.atan2(sin, cos), c = Math.cos(turn), s = Math.sin(turn);
      const ox = ca[0] + tx - m[0], oy = ca[1] + ty - m[1];
      angle += turn;
      tx = r[0] + ox * c - oy * s - ca[0];
      ty = r[1] + ox * s + oy * c - ca[1];
    }
    if (!fit || error < fit.error) fit = { error, apply };
  }
  b.list.forEach(i => {
    const [x, y] = fit.apply([pos.getX(i), -pos.getY(i)]);
    pos.setXYZ(i, x, y, a.low + a.height * 0.01 - (pos.getZ(i) - b.low)); // léger recouvrement
  });

  /* Les faces de coupe reçoivent leurs propres sommets : elles bouchent tout écart sans
     assombrir les normales de la surface au niveau de la jointure. */
  const points = Array.from(pos.array), copy = new Map(), index = [];
  for (let t = 0; t < idx.length; t += 3) {
    const cut = flat(t);
    for (let k = 0; k < 3; k++) {
      let v = idx[t + k];
      if (cut) {
        if (!copy.has(v)) { copy.set(v, points.length / 3); points.push(pos.getX(v), pos.getY(v), pos.getZ(v)); }
        v = copy.get(v);
      }
      index.push(v);
    }
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  joined.setIndex(index);
  joined.userData.seamError = Math.sqrt(fit.error);
  return joined;
}

export { joinHalves };
export function createShapes(THREE, mergeVertices, envMap) {
  const material = extra => new THREE.MeshStandardMaterial(Object.assign(
    { vertexColors: true, roughness: 0.92, metalness: 0.04, envMap, envMapIntensity: 0.3 }, extra));

  /* Relief et albédo appliqués sommet par sommet à une géométrie centrée. */
  function sculpt(geo, { seed, irregular = 0.3, craters = 26, craterSize = 1, depth = 0.2, axes = [1, 1, 1], tint, bright = 0, displace = true }) {
    const rand = seeded(seed), s = (rand() * 1e9) | 0;
    const holes = Array.from({ length: craters }, () => {
      const z = rand() * 2 - 1, a = rand() * Math.PI * 2, q = Math.sqrt(1 - z * z);
      return { c: new THREE.Vector3(q * Math.cos(a), z, q * Math.sin(a)), r: craterSize * (0.07 + 0.42 * Math.pow(rand(), 2.6)) };
    });
    const spots = Array.from({ length: bright }, () => {
      const z = rand() * 1.4 - 0.7, a = rand() * Math.PI * 2, q = Math.sqrt(1 - z * z);
      return { c: new THREE.Vector3(q * Math.cos(a), z, q * Math.sin(a)), r: 0.06 + 0.1 * rand() };
    });
    const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
    const base = new THREE.Color(tint), v = new THREE.Vector3(), dir = new THREE.Vector3();
    const reach = geo.boundingSphere ? geo.boundingSphere.radius : (geo.computeBoundingSphere(), geo.boundingSphere.radius);
    for (let n = 0; n < pos.count; n++) {
      v.fromBufferAttribute(pos, n);
      dir.copy(v).normalize();
      let radius = 1 + irregular * (fbm(dir, 1.5, s, 3) - 0.47) * 2 + 0.07 * irregular * (fbm(dir, 6, s + 9, 3) - 0.47) * 4;
      let shade = 0.72 + 0.6 * fbm(dir, 3.2, s + 21, 4);
      for (const h of holes) {
        const d = dir.distanceTo(h.c) / h.r;
        if (d > 1.35) continue;
        const rim = Math.exp(-Math.pow((d - 1) / 0.14, 2));
        if (d < 1) { radius -= h.r * depth * (1 - d * d); shade *= 0.84 + 0.16 * d * d; }
        radius += h.r * depth * 0.32 * rim;
        shade *= 1 + 0.14 * rim;
      }
      for (const b of spots) {
        const d = dir.distanceTo(b.c) / b.r;
        if (d < 1) shade *= 1 + 0.8 * (1 - d * d);
      }
      if (displace) v.copy(dir).multiplyScalar(radius).multiply({ x: axes[0], y: axes[1], z: axes[2] });
      pos.setXYZ(n, v.x, v.y, v.z);
      colors.set([base.r * shade, base.g * shade, base.b * shade], n * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return reach;
  }

  function ball(radius, detail, options) {
    let geo = new THREE.IcosahedronGeometry(1, detail);
    geo.deleteAttribute("uv");
    geo.deleteAttribute("normal");
    geo = mergeVertices(geo);
    sculpt(geo, options);
    geo.scale(radius, radius, radius);
    return new THREE.Mesh(geo, material(options.material));
  }

  /* Proportions a × b × c de la base JPL, ramenées à la plus grande ; sinon tirées au sort. */
  function axesFor(id, data) {
    const found = data && data.ext ? String(data.ext).match(/[\d.]+/g) : null;
    if (found && found.length > 1) {
      const [a, b, c = found[1]] = found.map(Number), top = Math.max(a, b, c);
      return [a / top, c / top, b / top].map(x => Math.max(x, 0.32));
    }
    const rand = seeded(id + "axes");
    return [1, 0.68 + rand() * 0.2, 0.74 + rand() * 0.22];
  }

  function generated(id, type, data, radius) {
    const tint = tintFor(id, data, type), group = new THREE.Group();
    if (id === "486958_arrokoth" || id === "67p_churyumov_gerasimenko" || id === "98943_torifune") { // deux lobes soudés
      const flat = id === "486958_arrokoth";
      const lobe = (size, x, y, scaleY, suffix) => {
        const m = ball(radius * size, 24, { seed: id + suffix, irregular: 0.14, craters: 14, depth: 0.12, tint, axes: [1, scaleY, 0.92] });
        m.position.set(radius * x, radius * y, 0);
        group.add(m);
      };
      lobe(0.72, -0.36, 0, flat ? 0.5 : 0.78, "a");
      lobe(flat ? 0.52 : 0.55, 0.62, flat ? 0 : 0.18, flat ? 0.68 : 0.9, "b");
    } else if (type === "dwarf") {
      group.add(ball(radius, 40, {
        seed: id, irregular: 0.008, craters: id === "1_ceres" ? 170 : 40, craterSize: 0.5, depth: id === "1_ceres" ? 0.085 : 0.035,
        bright: id === "1_ceres" ? 3 : id === "134340_pluto" ? 2 : 0,
        axes: id === "136108_haumea" ? [1.25, 0.62, 0.95] : [1, 1, 1], tint
      }));
    } else {
      group.add(ball(radius, 30, {
        seed: id, tint,
        irregular: type === "comet" ? 0.3 : 0.34, craters: type === "comet" ? 18 : 32, depth: type === "comet" ? 0.16 : 0.22,
        axes: id === "1i_oumuamua" ? [1.6, 0.28, 0.3] : axesFor(id, data),
        material: id === "16_psyche" ? { metalness: 0.45, roughness: 0.55 } : undefined
      }));
    }
    return group;
  }

  /* Remplace la forme générée par le modèle publié par la NASA, s'il se charge. */
  async function loadNasa(id, data, radius, group) {
    const url = NASA_SHAPES[id];
    let model;
    if (url.endsWith(".glb")) {
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      model = (await new GLTFLoader().loadAsync(url)).scene;
      model.traverse(o => { if (o.isMesh) { o.material.envMap = envMap; o.material.envMapIntensity = 0.35; } });
    } else {
      const { STLLoader } = await import("three/addons/loaders/STLLoader.js");
      let geo = await new STLLoader().loadAsync(url);
      geo.deleteAttribute("normal");
      geo = joinHalves(THREE, mergeVertices(geo, 1e-4));
      geo.center();
      geo.rotateX(-Math.PI / 2);
      geo.computeBoundingSphere();
      geo.scale(1 / geo.boundingSphere.radius, 1 / geo.boundingSphere.radius, 1 / geo.boundingSphere.radius);
      // la forme vient de la NASA : on n'ajoute que des nuances de surface
      sculpt(geo, { seed: id, tint: tintFor(id, data, "asteroid"), craters: 0, displace: false });
      model = new THREE.Mesh(geo, material());
    }
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    const fit = 2.3 * radius / Math.max(size.x, size.y, size.z);
    model.position.sub(box.getCenter(new THREE.Vector3())).multiplyScalar(fit);
    model.scale.multiplyScalar(fit);
    group.clear();
    group.add(model);
  }

  /* Halo doux et queue de poussières, affichés près du Soleil seulement. */
  function glow() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d"), grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(190,235,240,0.55)");
    grad.addColorStop(0.35, "rgba(140,210,225,0.18)");
    grad.addColorStop(1, "rgba(120,200,220,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  let glowMap = null;
  function cometDress(id, radius) {
    glowMap = glowMap || glow();
    const dress = new THREE.Group(), rand = seeded(id + "tail");
    const coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
    coma.scale.setScalar(radius * 4.5);
    const points = new Float32Array(900 * 3);
    for (let n = 0; n < 900; n++) {
      const t = Math.pow(rand(), 1.4), spread = radius * (0.5 + 3 * t);
      points.set([radius + t * radius * 16, (rand() - 0.5) * spread * rand(), (rand() - 0.5) * spread * rand()], n * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(points, 3));
    const tail = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9fd8e4, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false }));
    dress.add(coma, tail);
    return dress;
  }

  const X = new THREE.Vector3(1, 0, 0);
  return {
    /* Corps complet : noyau (généré puis éventuellement remplacé) et, pour une comète, chevelure. */
    body(id, type, data, radius) {
      const root = new THREE.Group(), core = generated(id, type, data, radius);
      root.add(core);
      if (NASA_SHAPES[id]) loadNasa(id, data, radius, core).catch(() => { /* la forme générée reste */ });
      const dress = type === "comet" && !/^1i_/.test(id) ? cometDress(id, radius) : null;
      if (dress) root.add(dress);
      const period = data && data.rot ? data.rot : 9; // heures
      return {
        object: root,
        /* jd : date simulée ; position : dans la scène (Soleil à l'origine) ; au : distance réelle au Soleil. */
        animate(jd, position, au) {
          core.rotation.y = ((jd * 24 / period) % 1) * Math.PI * 2;
          if (!dress) return;
          dress.visible = au < 4;
          if (dress.visible) dress.quaternion.setFromUnitVectors(X, position.clone().normalize());
        }
      };
    },
    /* Petite lune d'un astéroïde. */
    moonlet(name, radius) {
      return ball(radius, 14, { seed: name, irregular: 0.22, craters: 12, depth: 0.18, tint: 0xa8a199, axes: [1, 0.8, 0.85] });
    }
  };
}
