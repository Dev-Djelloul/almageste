/* Position approximative du visiteur, déduite de sa connexion par Cloudflare (ville, pas l'adresse exacte).
   Sert de repli au calcul des passages de l'ISS quand le navigateur refuse ou ne peut pas donner la localisation précise.
   Rien n'est transmis à un tiers ni conservé : la réponse retourne seulement à la personne qui la demande. */
export function onRequestGet({ request }) {
  const cf = request.cf || {}, lat = parseFloat(cf.latitude), lon = parseFloat(cf.longitude);
  const body = isFinite(lat) && isFinite(lon) ? { lat, lon, city: cf.city || "", country: cf.country || "" } : { code: "unknown" };
  return new Response(JSON.stringify(body), { status: isFinite(lat) ? 200 : 404, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
