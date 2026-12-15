/* Proxy Cloudflare Pages Function : JPL Horizons ne répond pas aux requêtes directes d'un
   navigateur (pas d'en-tête CORS) — mais un serveur à serveur n'y est pas soumis. Cette fonction
   tourne sur l'infrastructure Cloudflare, pas dans le navigateur de l'utilisateur : elle relaie la
   requête vers Horizons, puis renvoie la réponse sur notre propre domaine, où aucune restriction
   CORS ne s'applique (même origine que la page qui l'appelle).
   Appel : /api/horizons?COMMAND='499'&EPHEM_TYPE='VECTORS'&... (mêmes paramètres que l'API Horizons). */
export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const target = "https://ssd.jpl.nasa.gov/api/horizons.api?format=json" + (url.search ? "&" + url.search.slice(1) : "");

  let upstream;
  try {
    upstream = await fetch(target, { headers: { "Accept": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Horizons injoignable", detail: String(err) }), {
      status: 502,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
    });
  }

  const body = await upstream.text();
  return new Response(body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300" // positions réelles : inutile de re-sonder à chaque chargement
    }
  });
}
