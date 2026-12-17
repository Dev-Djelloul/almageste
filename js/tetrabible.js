/* ============ TÉTRABIBLE : application ============
   Profils locaux, sept lectures (natal, transits, progressions, révolution solaire, synastrie, composite, ciel du moment),
   réglages, export PDF par impression. Aucune donnée ne quitte l'appareil, sauf le nom de ville tapé (relais /api/geo). */
import * as A from "./astro-core.js?v=1";
import { renderWheel } from "./wheel.js?v=1";
import { readPoint, readAngle, readAspect, synthesis } from "./readings.js?v=1";

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { profiles: "tetrabible-profils", settings: "tetrabible-reglages", active: "tetrabible-actif", mode: "tetrabible-mode" };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage refusé : la session reste utilisable */ } };

const MODES = [
  { id: "natal", n: "Thème natal", needs: 1 },
  { id: "transits", n: "Transits", needs: 1 },
  { id: "progress", n: "Progressions", needs: 1 },
  { id: "retour", n: "Révolution solaire", needs: 1 },
  { id: "syn", n: "Synastrie", needs: 2 },
  { id: "compo", n: "Composite", needs: 2 },
  { id: "ciel", n: "Ciel du moment", needs: 0 }
];
const SOURCES = { AA: "acte de naissance (fiable)", A: "document familial", B: "souvenir", C: "incertaine (±1 h)" };

/* Villes de repli si le relais de recherche est indisponible. */
const CITIES = [
  ["Paris", "France", 48.8566, 2.3522, "Europe/Paris"], ["Marseille", "France", 43.2965, 5.3698, "Europe/Paris"], ["Lyon", "France", 45.764, 4.8357, "Europe/Paris"],
  ["Bruxelles", "Belgique", 50.8503, 4.3517, "Europe/Brussels"], ["Genève", "Suisse", 46.2044, 6.1432, "Europe/Zurich"], ["Montréal", "Canada", 45.5017, -73.5673, "America/Toronto"],
  ["Alger", "Algérie", 36.7538, 3.0588, "Africa/Algiers"], ["Oran", "Algérie", 35.6971, -0.6308, "Africa/Algiers"], ["Constantine", "Algérie", 36.365, 6.6147, "Africa/Algiers"],
  ["Tunis", "Tunisie", 36.8065, 10.1815, "Africa/Tunis"], ["Casablanca", "Maroc", 33.5731, -7.5898, "Africa/Casablanca"], ["Rabat", "Maroc", 34.0209, -6.8416, "Africa/Casablanca"],
  ["Le Caire", "Égypte", 30.0444, 31.2357, "Africa/Cairo"], ["Dakar", "Sénégal", 14.7167, -17.4677, "Africa/Dakar"], ["Abidjan", "Côte d'Ivoire", 5.36, -4.0083, "Africa/Abidjan"],
  ["Londres", "Royaume-Uni", 51.5072, -0.1276, "Europe/London"], ["Madrid", "Espagne", 40.4168, -3.7038, "Europe/Madrid"], ["Rome", "Italie", 41.9028, 12.4964, "Europe/Rome"],
  ["Berlin", "Allemagne", 52.52, 13.405, "Europe/Berlin"], ["Istanbul", "Turquie", 41.0082, 28.9784, "Europe/Istanbul"], ["Moscou", "Russie", 55.7558, 37.6173, "Europe/Moscow"],
  ["New York", "États-Unis", 40.7128, -74.006, "America/New_York"], ["Los Angeles", "États-Unis", 34.0522, -118.2437, "America/Los_Angeles"], ["Mexico", "Mexique", 19.4326, -99.1332, "America/Mexico_City"],
  ["São Paulo", "Brésil", -23.5505, -46.6333, "America/Sao_Paulo"], ["Beyrouth", "Liban", 33.8938, 35.5018, "Asia/Beirut"], ["Dubaï", "Émirats arabes unis", 25.2048, 55.2708, "Asia/Dubai"],
  ["Mumbai", "Inde", 19.076, 72.8777, "Asia/Kolkata"], ["Pékin", "Chine", 39.9042, 116.4074, "Asia/Shanghai"], ["Tokyo", "Japon", 35.6762, 139.6503, "Asia/Tokyo"], ["Sydney", "Australie", -33.8688, 151.2093, "Australia/Sydney"]
];

let profiles = load(LS.profiles, []);
let settings = Object.assign({ houses: "placidus", preset: "classique", minor: false }, load(LS.settings, {}));
let activeId = load(LS.active, null);
let mode = load(LS.mode, "natal");
let partnerId = null;
let tab = "positions";
let selected = null;
let when = new Date();                      // date des transits et des progressions
let retYear = new Date().getFullYear();
let ready = false;
let view = null;                            // dernier calcul affiché

const byId = id => profiles.find(p => p.id === id);
const active = () => byId(activeId) || profiles[0] || null;

/* ---------- calcul d'un thème de profil ---------- */
function natalOf(p, system = settings.houses) {
  const [y, mo, d] = p.date.split("-").map(Number);
  const [h, mi] = p.unknown ? [12, 0] : p.time.split(":").map(Number);
  const zone = p.manualOff != null ? { offset: p.manualOff } : { tz: p.tz };
  const ut = A.utFromLocal(y, mo, d, h, mi, zone);
  const c = A.buildChart({ jdUT: ut.jd, lat: p.lat, lon: p.lon, system, timeKnown: !p.unknown, preset: settings.preset, minor: settings.minor });
  c.name = p.name; c.offsetMin = ut.offsetMin; c.profile = p;
  return c;
}
const jdOf = date => date.getTime() / 86400000 + 2440587.5;
const fmtDate = (jd, withTime = true) => new Date((jd - 2440587.5) * 86400000).toLocaleString("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }) + (withTime ? " UT" : "");
const fmtLocal = p => { const [y, m, d] = p.date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) + (p.unknown ? "" : " à " + p.time.replace(":", " h ")); };

/* ---------- construction de la vue selon le mode ---------- */
function compute() {
  const p = active(), m = MODES.find(x => x.id === mode);
  if (mode === "ciel") {
    const place = p ? { lat: p.lat, lon: p.lon } : { lat: 48.8566, lon: 2.3522 };
    const jd = jdOf(when);
    const chart = A.buildChart({ jdUT: jd, lat: place.lat, lon: place.lon, system: settings.houses, timeKnown: true, preset: settings.preset, minor: settings.minor });
    const sun = chart.points[0], moon = chart.points[1];
    return { kind: "ciel", chart, jd, phase: A.lunarPhase(sun.lon, moon.lon), natal: p ? natalOf(p) : null };
  }
  if (!p) return null;
  const natal = natalOf(p);
  if (mode === "natal") return { kind: "natal", chart: natal, natal };
  if (mode === "transits") {
    const sky = A.skyAt(jdOf(when), natal);
    return { kind: "transits", chart: natal, outer: sky, natal, aspects: A.transitAspects(sky, natal), jd: jdOf(when) };
  }
  if (mode === "progress") {
    const pr = A.progressedChart(natal, jdOf(when));
    const asp = A.findAspects([...pr.points.filter(x => x.key !== "NoeudSud"), ...pr.angles.filter(a => a.key === "Asc" || a.key === "MC")], [...natal.points.filter(x => x.key !== "NoeudSud"), ...natal.angles.filter(a => a.key === "Asc" || a.key === "MC")], { orbs: { conj: 1, opp: 1, car: 1, tri: 1, sex: 0.6 } });
    return { kind: "progress", chart: natal, outer: pr, natal, aspects: asp, jd: jdOf(when) };
  }
  if (mode === "retour") {
    const rc = A.returnChart(natal, retYear, { lat: p.lat, lon: p.lon });
    return { kind: "retour", chart: natal, outer: rc, natal, aspects: A.synastryAspects(natal, rc).filter(a => a.def.id !== "sex" || a.orb < 2), jd: rc.jdUT };
  }
  const q = byId(partnerId);
  if (!q) return { kind: "needpartner", natal };
  const other = natalOf(q);
  if (mode === "syn") return { kind: "syn", chart: natal, outer: other, natal, other, aspects: A.synastryAspects(natal, other) };
  if (mode === "compo") { const c = A.compositeChart(natal, other); return { kind: "compo", chart: c, natal, other }; }
  return null;
}

/* ---------- rendu ---------- */
function setView() {
  view = ready ? compute() : null;
  renderModes(); renderContext(); renderStage();
}
function renderModes() {
  $("modes").innerHTML = MODES.map(m => `<button type="button" role="tab" class="tb-mode${m.id === mode ? " is-on" : ""}" aria-selected="${m.id === mode}" data-m="${m.id}">${m.n}</button>`).join("");
}
function inputDate(d) { return d.toISOString().slice(0, 10); }
function renderContext() {
  const p = active(), el = $("context");
  if (!p && mode !== "ciel") { el.innerHTML = ""; return; }
  let h = p ? `<span class="tb-ctx-name">${esc(p.name)}</span><span class="tb-ctx-sub">${esc(fmtLocal(p))} · ${esc(p.city || "lieu saisi")}</span>` : "";
  if (mode === "transits" || mode === "progress" || mode === "ciel")
    h += `<label class="tb-ctx-f">Date<input type="date" id="c-date" value="${inputDate(when)}" min="1900-01-01" max="2099-12-31"></label><label class="tb-ctx-f">Heure (UT)<input type="time" id="c-time" value="${when.toISOString().slice(11, 16)}"></label><button type="button" class="tb-btn" id="c-now">Maintenant</button>`;
  if (mode === "retour") h += `<label class="tb-ctx-f">Année<input type="number" id="c-year" value="${retYear}" min="1900" max="2099"></label>`;
  if (mode === "syn" || mode === "compo") {
    const others = profiles.filter(x => x.id !== (p && p.id));
    h += `<label class="tb-ctx-f">Avec<select id="c-partner"><option value="">Choisir un profil…</option>${others.map(x => `<option value="${x.id}"${x.id === partnerId ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`;
  }
  if (p && view && view.natal && !view.natal.timeKnown) h += `<span class="tb-ctx-warn">Heure inconnue : thème à midi, sans maisons ni angles. La Lune peut s'écarter de ±6° ; les autres planètes restent justes.</span>`;
  else if (p && p.source && p.source !== "AA") h += `<span class="tb-ctx-warn">Heure de naissance : ${esc(SOURCES[p.source])}. Les maisons et l'Ascendant sont aussi fiables que cette heure.</span>`;
  el.innerHTML = h;
}

function emptyState() {
  $("wheel").innerHTML = `<div class="tb-empty"><h2>Votre ciel, calculé avec soin</h2><p>Créez un profil avec une date, une heure et un lieu de naissance pour voir votre thème, vos transits, votre révolution solaire ou la rencontre de deux thèmes.</p><p><button type="button" class="tb-btn tb-btn-gold" id="e-new">Créer mon premier profil</button> <button type="button" class="tb-btn" id="e-sky">Voir le ciel du moment</button></p></div>`;
  $("panel").innerHTML = "";
}
function renderStage() {
  if (!ready) { $("wheel").innerHTML = `<div class="tb-empty"><p>Chargement des éphémérides…</p></div>`; $("panel").innerHTML = ""; return; }
  if (!view && mode !== "ciel") { emptyState(); return; }
  if (view && view.kind === "needpartner") {
    $("wheel").innerHTML = `<div class="tb-empty"><h2>Un deuxième profil est nécessaire</h2><p>Choisissez, dans le menu « Avec », un autre profil, ou créez-le d'abord.</p><p><button type="button" class="tb-btn tb-btn-gold" id="e-new">+ Nouveau profil</button></p></div>`; $("panel").innerHTML = ""; return;
  }
  const v = view;
  const double = !!v.outer;
  const asp = v.aspects || v.chart.aspects;
  const title = {
    natal: `Thème natal de ${esc(v.chart.name || "")}`, transits: `Transits du ${fmtDate(v.jd)}`, progress: `Progressions secondaires au ${fmtDate(v.jd, false)}`,
    retour: `Révolution solaire ${retYear} · ${fmtDate(v.jd)}`, syn: `Synastrie : ${esc(v.natal.name)} et ${esc(v.other?.name || "")}`,
    compo: `Thème composite : ${esc(v.natal.name)} et ${esc(v.other?.name || "")}`, ciel: `Ciel du ${fmtDate(v.jd)}`
  }[v.kind];
  const legend = double ? `<figcaption class="tb-legend"><span><i class="in"></i> ${v.kind === "syn" ? esc(v.natal.name) : "Thème natal"} (intérieur)</span><span><i class="out"></i> ${{ transits: "Ciel du moment", progress: "Progressé", retour: "Révolution solaire", syn: esc(v.other?.name || "") }[v.kind]} (extérieur)</span></figcaption>` : "";
  $("wheel").innerHTML = `<h2 class="tb-wheel-title">${title}</h2>${renderWheel({ chart: v.chart, outer: v.outer || null, aspects: asp, selected })}${legend}${v.kind === "ciel" ? `<p class="tb-phase">${esc(v.phase.name)} · ${Math.round(v.phase.illum * 100)} % éclairée</p>` : ""}`;
  renderPanel();
}

const dignLabel = { domicile: "domicile", exaltation: "exaltation", exil: "exil", chute: "chute" };
function posTable(chart, label) {
  const rows = [...chart.angles.filter(a => a.key === "Asc" || a.key === "MC"), ...chart.points].map(p => `<tr class="tb-row${selected === p.key ? " is-sel" : ""}" data-k="${p.key}"><td class="g">${p.glyph}</td><td>${esc(p.name)}</td><td>${A.fmtPos(p.lon)}${p.retro && p.key !== "Noeud" && p.key !== "NoeudSud" ? ' <span class="r" title="Rétrograde">℞</span>' : ""}</td><td class="h">${p.house ? "M" + p.house : ""}</td><td class="d">${p.dignity ? dignLabel[p.dignity] : ""}</td></tr>`).join("");
  return `${label ? `<h3>${label}</h3>` : ""}<table class="tb-tab"><tbody>${rows}</tbody></table>`;
}
function aspectList(list, namesIn, namesOut) {
  if (!list.length) return `<p class="tb-none">Aucun aspect dans les orbes actuels.</p>`;
  return `<ul class="tb-aspects">${list.map(a => `<li><span class="ag">${a.a.glyph}</span><span class="as" style="color:${a.def.c}" title="${a.def.n}">${aspSymbol(a.def.id)}</span><span class="ag">${a.b.glyph}</span><span class="an">${esc(namesIn ? namesIn + " " : "")}${a.a.name} ${a.def.n.toLowerCase()} ${esc(namesOut ? namesOut + " " : "")}${a.b.name}</span><span class="ao">${a.orb.toFixed(1)}°${a.applying == null ? "" : a.applying ? " ↗" : " ↘"}</span></li>`).join("")}</ul>`;
}
const aspSymbol = id => ({ conj: "☌", opp: "☍", tri: "△", car: "□", sex: "⚹", qui: "⚻", dsx: "⚺", dca: "∠", sca: "⚼" }[id] || "•");

function renderPanel() {
  const v = view, tabs = [["positions", "Positions"], ["aspects", "Aspects"]];
  if (v.chart.cusps) tabs.push(["maisons", "Maisons"]);
  tabs.push(["equilibre", "Équilibre"], ["lecture", "Lecture"]);
  if (v.kind === "transits") tabs.push(["dates", "Dates exactes"]);
  if (!tabs.some(t => t[0] === tab)) tab = "positions";
  let body = "";
  if (tab === "positions") {
    body = posTable(v.chart, v.outer ? (v.kind === "syn" ? esc(v.natal.name) : "Thème natal") : "");
    if (v.outer) body += posTable({ angles: v.outer.angles || [], points: v.outer.points }, { transits: "Ciel du moment", progress: "Progressé", retour: "Révolution solaire", syn: esc(v.other?.name || "") }[v.kind]);
  } else if (tab === "aspects") {
    const list = v.aspects || v.chart.aspects;
    body = `<p class="tb-note">${v.outer ? "Aspects entre l'extérieur et l'intérieur de la roue." : "Aspects du thème."} ↗ s'applique (se resserre) · ↘ se sépare.</p>` + aspectList(list);
  } else if (tab === "maisons") {
    const c = v.chart;
    body = `<p class="tb-note">Système : ${esc(A.HOUSE_SYSTEMS.find(h => h.id === c.system)?.name || c.system)}.${c.houseNote ? " " + esc(c.houseNote) : ""}</p><table class="tb-tab"><tbody>${c.cusps.map((l, i) => `<tr><td class="h">M${i + 1}</td><td>${A.fmtPos(l)}</td></tr>`).join("")}</tbody></table>`;
  } else if (tab === "equilibre") {
    const { el, mo } = v.chart.balance, tot = Object.values(el).reduce((a, b) => a + b, 0) || 1;
    const bar = (k, n, col) => `<div class="tb-bar"><span>${k}</span><i style="--w:${(n / tot * 100).toFixed(0)}%;--c:${col}"></i><b>${n}</b></div>`;
    body = `<h3>Éléments</h3>${bar("Feu", el.feu, "#e39a76")}${bar("Terre", el.terre, "#a5c692")}${bar("Air", el.air, "#a9cdee")}${bar("Eau", el.eau, "#8fb0e6")}<h3>Modalités</h3>${bar("Cardinal", mo.cardinal, "#d7b274")}${bar("Fixe", mo.fixe, "#c49a9a")}${bar("Mutable", mo.mutable, "#9fb4d6")}`;
    const h = v.chart.hemispheres;
    if (v.chart.cusps) body += `<h3>Repères</h3><ul class="tb-facts"><li>Partie de Fortune : ${A.fmtPos(v.chart.fortune)}</li><li>Thème ${v.chart.diurnal ? "diurne" : "nocturne"}</li>${v.chart.ruler ? `<li>Maître de l'Ascendant : ${esc(v.chart.ruler.name)} en ${A.SIGNS[v.chart.ruler.sign].n}, maison ${v.chart.ruler.house}</li>` : ""}<li>Hémisphères : ${h.haut} au-dessus de l'horizon, ${h.bas} en dessous ; ${h.est} à l'est, ${h.ouest} à l'ouest</li></ul>`;
  } else if (tab === "lecture") {
    const chart = v.chart;
    body = `<div class="tb-read">`;
    if (selected) {
      const all = [...chart.angles, ...chart.points, ...(v.outer ? v.outer.points : [])];
      const p = all.find(x => x.key === selected);
      if (p) body += `<div class="tb-card"><h3>${p.glyph} ${esc(p.name)} · ${A.fmtPos(p.lon)}</h3><p>${esc(p.kind === "angle" ? readAngle(p) : readPoint(p))}</p></div>`;
    }
    if (v.kind === "natal" || v.kind === "compo") synthesis(chart).forEach(s => { body += `<div class="tb-card"><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></div>`; });
    if (v.kind === "compo") body += `<p class="tb-note">Le composite est le thème « de la relation » : chaque point est le milieu des deux thèmes.</p>`;
    const list = (v.aspects || chart.aspects).filter(a => a.def.major).slice(0, 6);
    if (list.length) body += `<div class="tb-card"><h3>${v.kind === "natal" || v.kind === "compo" ? "Aspects à retenir" : "Aspects dominants"}</h3>${list.map(a => `<p>${esc(readAspect(a))}</p>`).join("")}</div>`;
    if (v.kind === "ciel") body += `<div class="tb-card"><h3>${esc(v.phase.name)}</h3><p>La Lune est à ${Math.round(v.phase.angle)}° du Soleil. Une phase croissante accompagne ce qui démarre ; une phase décroissante, ce qui se termine ou se partage.</p></div>`;
    if (v.kind === "retour") body += `<div class="tb-card"><h3>Révolution solaire ${retYear}</h3><p>Le Soleil retrouve sa position natale le ${esc(fmtDate(v.jd))}. Le thème est dressé pour le lieu de naissance ; si vous étiez ailleurs à cet instant, certains astrologues le calculent pour le lieu où l'on se trouve.</p></div>`;
    body += `</div>`;
    if (!body.includes("tb-card")) body = `<p class="tb-none">Touchez une planète sur la roue ou dans le tableau pour lire son sens.</p>`;
  } else if (tab === "dates") {
    const ex = A.exactTransits(v.natal, v.jd, 90).filter(x => ["Mars", "Jupiter", "Saturne", "Uranus", "Neptune", "Pluton", "Soleil", "Venus", "Mercure"].includes(x.mover));
    body = `<p class="tb-note">Aspects exacts des 90 prochains jours (heure universelle).</p>` + (ex.length ? `<ul class="tb-aspects">${ex.map(x => `<li><span class="ag">${A.META[x.mover].g}</span><span class="as" style="color:${x.def.c}">${aspSymbol(x.def.id)}</span><span class="ag">${x.target.glyph}</span><span class="an">${A.META[x.mover].n} ${x.def.n.toLowerCase()} ${x.target.name}</span><span class="ao">${new Date((x.jd - 2440587.5) * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" })}</span></li>`).join("")}</ul>` : `<p class="tb-none">Rien d'exact sur cette période.</p>`);
  }
  const p = view.natal && view.natal.profile;
  let extra = "";
  if (p && mode !== "ciel") {
    const iso = A.jdToISO(view.natal.jdUT).slice(0, 16);
    extra = `<a class="tb-link3d" href="index.html?date=${iso}" title="Ouvre l'univers 3D à la date et l'heure de naissance">Voir ce ciel dans le système solaire ↗</a>`;
  } else if (mode === "ciel") extra = `<a class="tb-link3d" href="index.html?date=${A.jdToISO(view.jd).slice(0, 16)}">Voir ce ciel dans le système solaire ↗</a>`;
  $("panel").innerHTML = `<div class="tb-tabs" role="tablist">${tabs.map(t => `<button type="button" role="tab" data-t="${t[0]}" class="${t[0] === tab ? "is-on" : ""}" aria-selected="${t[0] === tab}">${t[1]}</button>`).join("")}</div><div class="tb-panel-body">${body}</div>${extra}`;
}

/* ---------- profils ---------- */
function renderProfiles() {
  const ul = $("profiles");
  ul.innerHTML = profiles.length ? profiles.map(p => `<li class="${p.id === (active() && active().id) ? "is-on" : ""}"><button type="button" class="pick" data-id="${p.id}"><b>${esc(p.name)}</b><small>${esc(fmtLocal(p))}</small><small>${esc(p.city || "")}</small></button><button type="button" class="edit" data-id="${p.id}" aria-label="Modifier ${esc(p.name)}" title="Modifier">✎</button></li>`).join("") : `<li class="none">Aucun profil pour l'instant.</li>`;
}
const dlg = $("dlg-profile"), f = {};
["name", "date", "time", "unknown", "source", "city", "lat", "lon", "off", "manual-tz"].forEach(k => f[k] = $("p-" + k));
let editing = null, place = null;

function openProfile(id) {
  editing = id ? byId(id) : null; place = null;
  $("dlg-profile-title").textContent = editing ? "Modifier le profil" : "Nouveau profil";
  const p = editing || {};
  f.name.value = p.name || ""; f.date.value = p.date || ""; f.time.value = p.time || "12:00"; f.unknown.checked = !!p.unknown;
  f.source.value = p.source || "AA"; f.city.value = p.city || ""; f.lat.value = p.lat ?? ""; f.lon.value = p.lon ?? "";
  f["manual-tz"].checked = p.manualOff != null; f.off.value = p.manualOff ?? 0;
  place = p.lat != null ? { lat: p.lat, lon: p.lon, tz: p.tz, city: p.city } : null;
  $("p-delete").hidden = !editing; $("p-err").textContent = "";
  syncUnknown(); zoneHint(); dlg.showModal();
}
function syncUnknown() { f.time.disabled = f.unknown.checked; $("p-source-wrap").hidden = f.unknown.checked; }
function zoneHint() {
  const el = $("p-zone");
  if (f["manual-tz"].checked) { el.textContent = `Décalage saisi : UT${+f.off.value >= 0 ? "+" : ""}${f.off.value} h.`; return; }
  if (!place || !place.tz) { el.textContent = place ? "Fuseau inconnu : réglez le décalage à la main (section ci-dessous)." : ""; return; }
  if (f.date.value) {
    const [y, m, d] = f.date.value.split("-").map(Number), [h, mi] = f.unknown.checked ? [12, 0] : (f.time.value || "12:00").split(":").map(Number);
    try {
      const o = A.utFromLocal(y, m, d, h, mi, { tz: place.tz }).offsetMin / 60;
      el.textContent = `Fuseau ${place.tz} : UT${o >= 0 ? "+" : ""}${o} h à cette date.` + (y < 1970 ? " Avant 1970, les règles horaires d'origine peuvent différer de la base utilisée : vérifiez avec votre acte, ou réglez le décalage à la main." : "");
    } catch { el.textContent = ""; }
  } else el.textContent = `Fuseau ${place.tz}.`;
}
let cityTimer = 0, citySeq = 0;
function showCities(list) {
  const ul = $("p-city-list");
  ul.innerHTML = list.slice(0, 8).map((c, i) => `<li role="option" data-i="${i}">${esc(c.name)}<small>${esc([c.admin, c.country].filter(Boolean).join(" · "))}</small></li>`).join("");
  ul.hidden = !list.length; f.city.setAttribute("aria-expanded", String(!!list.length)); ul._list = list;
}
f.city.addEventListener("input", () => {
  place = null; clearTimeout(cityTimer);
  const q = f.city.value.trim(); if (q.length < 2) { showCities([]); return; }
  cityTimer = setTimeout(async () => {
    const my = ++citySeq;
    const local = CITIES.filter(c => c[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").startsWith(q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))).map(c => ({ name: c[0], country: c[1], lat: c[2], lon: c[3], tz: c[4] }));
    try {
      const r = await fetch("/api/geo?q=" + encodeURIComponent(q)); if (!r.ok) throw 0;
      const d = await r.json(); if (my !== citySeq) return;
      showCities(d.results && d.results.length ? d.results : local);
    } catch { if (my === citySeq) showCities(local); }
  }, 280);
});
$("p-city-list").addEventListener("click", e => {
  const li = e.target.closest("li[data-i]"); if (!li) return;
  const c = $("p-city-list")._list[+li.dataset.i];
  f.city.value = [c.name, c.country].filter(Boolean).join(", "); f.lat.value = (+c.lat).toFixed(4); f.lon.value = (+c.lon).toFixed(4);
  place = { lat: +c.lat, lon: +c.lon, tz: c.tz, city: f.city.value }; showCities([]); zoneHint();
});
[f.date, f.time, f.unknown, f["manual-tz"], f.off].forEach(x => x.addEventListener("input", () => { syncUnknown(); zoneHint(); }));
[f.lat, f.lon].forEach(x => x.addEventListener("input", () => { const la = parseFloat(f.lat.value), lo = parseFloat(f.lon.value); if (isFinite(la) && isFinite(lo)) place = { lat: la, lon: lo, tz: place && place.tz, city: f.city.value }; }));
$("p-cancel").addEventListener("click", () => dlg.close());
$("p-delete").addEventListener("click", () => {
  if (!editing || !confirm(`Supprimer le profil « ${editing.name} » de cet appareil ?`)) return;
  profiles = profiles.filter(p => p.id !== editing.id); if (activeId === editing.id) activeId = profiles[0]?.id || null;
  persist(); dlg.close(); refresh();
});
$("form-profile").addEventListener("submit", e => {
  e.preventDefault();
  const err = m => { $("p-err").textContent = m; };
  const la = parseFloat(f.lat.value), lo = parseFloat(f.lon.value);
  if (!f.name.value.trim()) return err("Donnez un nom au profil.");
  if (!f.date.value) return err("La date de naissance est nécessaire.");
  if (!isFinite(la) || !isFinite(lo)) return err("Choisissez une ville dans la liste, ou saisissez les coordonnées à la main.");
  const manual = f["manual-tz"].checked;
  if (!manual && !(place && place.tz)) return err("Fuseau horaire inconnu pour ce lieu : cochez « Régler le décalage horaire moi-même ».");
  const p = { id: editing ? editing.id : "p" + Date.now().toString(36), name: f.name.value.trim().slice(0, 40), date: f.date.value, time: f.time.value || "12:00", unknown: f.unknown.checked, source: f.source.value, city: f.city.value.trim(), lat: la, lon: lo, tz: place && place.tz || "", manualOff: manual ? +f.off.value : null };
  if (editing) profiles = profiles.map(x => x.id === p.id ? p : x); else profiles.push(p);
  activeId = p.id; persist(); dlg.close(); refresh();
});

function persist() { save(LS.profiles, profiles); save(LS.settings, settings); save(LS.active, activeId); save(LS.mode, mode); }
function refresh() { renderProfiles(); setView(); }

/* ---------- événements ---------- */
$("modes").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (!b) return; mode = b.dataset.m; selected = null; persist(); setView(); });
$("profiles").addEventListener("click", e => {
  const pick = e.target.closest(".pick"), ed = e.target.closest(".edit");
  if (ed) return openProfile(ed.dataset.id);
  if (pick) { activeId = pick.dataset.id; selected = null; persist(); renderProfiles(); setView(); document.body.classList.remove("side-open"); $("btn-side").setAttribute("aria-expanded", "false"); }
});
$("btn-new").addEventListener("click", () => openProfile(null));
$("btn-side").addEventListener("click", () => { const o = document.body.classList.toggle("side-open"); $("btn-side").setAttribute("aria-expanded", String(o)); });
$("btn-print").addEventListener("click", () => window.print());
$("stage").addEventListener("click", e => {
  if (e.target.closest("#e-new")) return openProfile(null);
  if (e.target.closest("#e-sky")) { mode = "ciel"; setView(); return; }
  const body = e.target.closest(".w-body"), row = e.target.closest(".tb-row"), ang = e.target.closest(".w-angle");
  const key = body ? body.dataset.k : row ? row.dataset.k : ang ? ang.dataset.k : null;
  if (key) { selected = key; if (body || ang) tab = "lecture"; renderStage(); return; }
  const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; renderPanel(); }
});
$("stage").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.closest(".w-body")) { e.preventDefault(); selected = e.target.closest(".w-body").dataset.k; tab = "lecture"; renderStage(); } });
$("main").addEventListener("input", e => {
  const id = e.target.id;
  if (id === "c-date" || id === "c-time") { const d = $("c-date").value, t = $("c-time").value || "12:00"; const nd = new Date(`${d}T${t}:00Z`); if (isFinite(nd)) { when = nd; renderStage(); } }
  else if (id === "c-year") { const y = +e.target.value; if (y >= 1900 && y <= 2099) { retYear = y; view = compute(); renderStage(); } }
});
$("main").addEventListener("change", e => { if (e.target.id === "c-partner") { partnerId = e.target.value || null; setView(); } });
$("main").addEventListener("click", e => { if (e.target.id === "c-now") { when = new Date(); setView(); } });

/* réglages */
const dsel = $("s-houses");
dsel.innerHTML = A.HOUSE_SYSTEMS.map(h => `<option value="${h.id}">${h.name}</option>`).join("");
$("btn-settings").addEventListener("click", () => {
  dsel.value = settings.houses; $("s-minor").checked = settings.minor;
  document.querySelectorAll("input[name=s-orb]").forEach(r => r.checked = r.value === settings.preset);
  $("dlg-settings").showModal();
});
$("form-settings").addEventListener("submit", () => {
  settings.houses = dsel.value; settings.minor = $("s-minor").checked;
  settings.preset = (document.querySelector("input[name=s-orb]:checked") || {}).value || "classique";
  persist(); setView();
});

/* ---------- démarrage ---------- */
renderProfiles(); setView();
A.loadEphemeris().then(() => { ready = true; refresh(); }).catch(() => { $("wheel").innerHTML = `<div class="tb-empty"><p>Les éphémérides n'ont pas pu être chargées. Vérifiez votre connexion et rechargez la page.</p></div>`; });
