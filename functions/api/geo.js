/* Recherche de lieu de naissance pour la Tétrabible : nom de ville → coordonnées et fuseau horaire (IANA).
   Relais vers le géocodage libre d'Open-Meteo (sans clé). Seul le nom tapé est transmis, jamais l'adresse IP ni d'autres données
   du visiteur : c'est ce relais qui interroge le service. Réponse courte, mise en cache une journée. */
export async function onRequestGet({ request }) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 80);
  const json = (body, status = 200, cache = "public, max-age=86400") => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache } });
  if (q.length < 2) return json({ results: [] });
  try {
    const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=8&language=fr&format=json&name=" + encodeURIComponent(q), { cf: { cacheTtl: 86400, cacheEverything: true } });
    if (!r.ok) return json({ code: "upstream" }, 502, "no-store");
    const d = await r.json();
    const results = (d.results || []).map(c => ({ name: c.name, admin: c.admin1 || "", country: c.country || "", lat: c.latitude, lon: c.longitude, tz: c.timezone || "", pop: c.population || 0 }));
    return json({ results });
  } catch {
    return json({ code: "unreachable" }, 502, "no-store");
  }
}
