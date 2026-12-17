/* Éléments orbitaux (TLE) de la Station spatiale internationale, pour calculer sa position dans le navigateur.
   Source : CelesTrak (suivi NORAD), avec wheretheiss.at en secours ; mis en cache côté serveur quelques heures.
   Aucun TLE n'est inventé : si les deux sources échouent, la page garde le dernier TLE connu ou celui de secours. */

const json = (body, status = 200, cache = "public, max-age=1800") => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache } });

function parse(text) {
  const lines = String(text).split(/\r?\n/).map(l => l.trimEnd()).filter(Boolean);
  const i = lines.findIndex(l => l.startsWith("1 25544"));
  if (i < 0 || !lines[i + 1] || !lines[i + 1].startsWith("2 25544")) return null;
  const [l1, l2] = [lines[i], lines[i + 1]];
  if (l1.length < 68 || l2.length < 68) return null;
  const yy = +l1.slice(18, 20), day = parseFloat(l1.slice(20, 32));
  if (!isFinite(day)) return null;
  const epoch = Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (day - 1) * 86400000;
  return { name: "ISS (ZARYA)", line1: l1, line2: l2, epoch };
}

async function get(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Almageste/1.0 (+https://almageste.digitalblueskye.com)" }, cf: { cacheTtl: 7200, cacheEverything: true } });
  if (!r.ok) throw new Error(String(r.status));
  return r.text();
}

export async function onRequestGet() {
  for (const [source, url] of [
    ["celestrak", "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE"],
    ["wheretheiss.at", "https://api.wheretheiss.at/v1/satellites/25544/tles?format=text"]
  ]) {
    try {
      const tle = parse(await get(url));
      if (tle) return json({ ...tle, source });
    } catch { /* source suivante */ }
  }
  return json({ code: "unavailable" }, 502, "no-store");
}
