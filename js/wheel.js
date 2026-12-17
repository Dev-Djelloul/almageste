/* ============ ROUE ZODIACALE (SVG) ============
   Ascendant à gauche, signes dans le sens inverse des aiguilles d'une montre.
   Une roue simple (thème) ou une double roue (transits, synastrie, progressions, retour). */
import { SIGNS, META, fmtDeg, splitLon } from "./astro-core.js?v=1";

const EL_COLOR = { feu: "#e39a76", terre: "#a5c692", air: "#a9cdee", eau: "#8fb0e6" };
const EL_FILL = { feu: "rgba(227,154,118,0.07)", terre: "rgba(165,198,146,0.07)", air: "rgba(169,205,238,0.07)", eau: "rgba(143,176,230,0.07)" };
const f1 = n => n.toFixed(1);

/* Écarte les glyphes qui se chevauchent (angles en degrés, tableau trié sur le cercle). */
function spread(items, minSep) {
  const a = items.map(p => ({ p, lon: p.lon, d: p.lon })).sort((x, y) => x.lon - y.lon);
  const n = a.length;
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const x = a[i], y = a[(i + 1) % n];
      let gap = y.d - x.d; if (i === n - 1) gap += 360;
      if (gap < minSep && n > 1) { const push = (minSep - gap) / 2 + 0.01; x.d -= push; y.d += push; moved = true; }
    }
    if (!moved) break;
  }
  return a;
}

export function renderWheel(opts) {
  const { chart, outer = null, aspects = [], ghost = null, selected = null, houses = true } = opts;
  const double = !!outer;
  const S = double ? 880 : 760, C = S / 2;
  const Rz1 = double ? 318 : 352, Rz0 = Rz1 - 44;   // anneau des signes
  const Rin = double ? 118 : 132;                      // cercle des aspects
  const Rpl = double ? Rz0 - 34 : Rz0 - 40;            // glyphes du thème intérieur
  const Rout = Rz1 + 44;                               // glyphes du thème extérieur (double roue)
  const asc = chart.timeKnown && chart.angles.length ? chart.angles[0].lon : 0;
  const ang = lon => (180 + (lon - asc)) * Math.PI / 180;
  const P = (lon, r) => [C + r * Math.cos(ang(lon)), C - r * Math.sin(ang(lon))];
  let s = `<svg class="wheel" viewBox="0 0 ${S} ${S}" role="img" aria-label="Roue zodiacale" xmlns="http://www.w3.org/2000/svg">`;
  s += `<defs><radialGradient id="wg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#16203c"/><stop offset="1" stop-color="#0d1530"/></radialGradient></defs>`;
  s += `<circle cx="${C}" cy="${C}" r="${Rz1 + (double ? 84 : 6)}" fill="url(#wg)" opacity="0.0"/>`;
  s += `<circle cx="${C}" cy="${C}" r="${Rz1}" fill="url(#wg)" stroke="#d7b274" stroke-opacity="0.55" stroke-width="1.4"/>`;
  /* signes */
  for (let i = 0; i < 12; i++) {
    const a0 = i * 30, a1 = a0 + 30, sg = SIGNS[i];
    const p = [P(a0, Rz0), P(a0, Rz1), P(a1, Rz1), P(a1, Rz0)];
    s += `<path d="M${p[0].map(f1)} L${p[1].map(f1)} A${Rz1} ${Rz1} 0 0 0 ${p[2].map(f1)} L${p[3].map(f1)} A${Rz0} ${Rz0} 0 0 1 ${p[0].map(f1)} Z" fill="${EL_FILL[sg.el]}" stroke="#d7b274" stroke-opacity="0.35" stroke-width="0.8"><title>${sg.n}</title></path>`;
    const [gx, gy] = P(a0 + 15, (Rz0 + Rz1) / 2);
    s += `<text x="${f1(gx)}" y="${f1(gy)}" class="w-sign" fill="${EL_COLOR[sg.el]}" text-anchor="middle" dominant-baseline="central">${sg.g}</text>`;
  }
  s += `<circle cx="${C}" cy="${C}" r="${Rz0}" fill="none" stroke="#d7b274" stroke-opacity="0.45" stroke-width="1"/>`;
  /* graduations : tous les 5°, 10° plus longues */
  for (let d = 0; d < 360; d += 1) {
    const len = d % 10 === 0 ? 9 : d % 5 === 0 ? 6 : 3;
    const [x1, y1] = P(d, Rz0), [x2, y2] = P(d, Rz0 - len);
    s += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="#d7b274" stroke-opacity="${d % 10 === 0 ? 0.55 : 0.28}" stroke-width="0.7"/>`;
  }
  s += `<circle cx="${C}" cy="${C}" r="${Rin}" fill="#0b1226" fill-opacity="0.65" stroke="#d7b274" stroke-opacity="0.4" stroke-width="1"/>`;
  /* maisons */
  if (houses && chart.cusps) {
    chart.cusps.forEach((c, i) => {
      const angle = i === 0 || i === 3 || i === 6 || i === 9;
      const [x1, y1] = P(c, Rin), [x2, y2] = P(c, Rz0);
      s += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${angle ? "#d7b274" : "#8a93b3"}" stroke-opacity="${angle ? 0.9 : 0.4}" stroke-width="${angle ? 1.6 : 0.8}"/>`;
      const next = chart.cusps[(i + 1) % 12];
      let span = ((next - c) % 360 + 360) % 360; if (!span) span = 30;
      const [nx, ny] = P(c + span / 2, Rin + 13);
      s += `<text x="${f1(nx)}" y="${f1(ny)}" class="w-house" text-anchor="middle" dominant-baseline="central">${i + 1}</text>`;
    });
    chart.angles.forEach(a => {
      const [x, y] = P(a.lon, Rz1 + 16);
      s += `<text x="${f1(x)}" y="${f1(y)}" class="w-angle" text-anchor="middle" dominant-baseline="central" data-k="${a.key}">${a.glyph}</text>`;
    });
  }
  /* aspects */
  s += `<g class="w-aspects">`;
  aspects.forEach((a, i) => {
    const [x1, y1] = P(a.a.lon, Rin), [x2, y2] = P(a.b.lon, Rin);
    const t = 1 - a.orb / a.max;
    s += `<line class="w-asp" data-a="${a.a.key}" data-b="${a.b.key}" x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${a.def.c}" stroke-opacity="${(0.3 + 0.6 * t).toFixed(2)}" stroke-width="${(0.9 + 1.2 * t).toFixed(2)}"${a.def.major ? "" : ' stroke-dasharray="5 4"'}><title>${a.a.name} ${a.def.n.toLowerCase()} ${a.b.name} (${a.orb.toFixed(1)}°)</title></line>`;
  });
  s += `</g>`;
  /* planètes */
  const drawBodies = (list, rGlyph, rTick, cls, minSep) => {
    const items = spread(list, minSep);
    let g = `<g class="${cls}">`;
    items.forEach(({ p, d }) => {
      const [tx1, ty1] = P(p.lon, rTick[0]), [tx2, ty2] = P(p.lon, rTick[1]);
      const [gx, gy] = P(d, rGlyph);
      const sel = selected === p.key + (cls === "w-outer" ? "'" : "") ? " is-sel" : "";
      g += `<g class="w-body${sel}" data-k="${p.key}" data-w="${cls}" tabindex="0">`;
      g += `<line x1="${f1(tx1)}" y1="${f1(ty1)}" x2="${f1(tx2)}" y2="${f1(ty2)}" stroke="#e8e3d6" stroke-opacity="0.7" stroke-width="1"/>`;
      g += `<circle cx="${f1(gx)}" cy="${f1(gy)}" r="15" fill="#0f1730" fill-opacity="0.001"/>`;
      g += `<text x="${f1(gx)}" y="${f1(gy)}" class="w-glyph" text-anchor="middle" dominant-baseline="central">${p.glyph}</text>`;
      const [dx, dy] = P(d, rGlyph - (cls === "w-outer" ? -20 : 21));
      g += `<text x="${f1(dx)}" y="${f1(dy)}" class="w-deg" text-anchor="middle" dominant-baseline="central">${fmtDeg(p.lon).replace(/′$/, "").replace("°", "°")}${p.retro ? "ᴿ" : ""}</text>`;
      g += `<title>${p.name} · ${splitLon(p.lon).deg}° ${SIGNS[p.sign].n}${p.retro ? " (rétrograde)" : ""}</title></g>`;
    });
    return g + "</g>";
  };
  const inner = chart.points.filter(p => p.key !== "NoeudSud");
  s += drawBodies(inner, Rpl, [Rz0 - 1, Rz0 - 10], "w-inner", double ? 9 : 8);
  if (double) s += drawBodies(outer.points.filter(p => p.key !== "NoeudSud"), Rout, [Rz1 + 1, Rz1 + 10], "w-outer", 8);
  s += `</svg>`;
  return s;
}
