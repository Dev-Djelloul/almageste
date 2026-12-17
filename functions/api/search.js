/* Recherche web de Véga (clé OpenRouter) : une requête courte, un résumé sourcé en retour.
   Passe par la recherche web d'OpenRouter ; la clé reste ici, côté serveur.
   Avec une clé Anthropic directe, c'est l'outil de recherche d'Anthropic qui sert, et ce relais n'est pas utilisé. */

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const hits = new Map(); // limite « au mieux », propre à chaque instance du serveur
function tooMany(ip) {
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 3600000);
  const bad = recent.length >= 40 || recent.filter(t => now - t < 60000).length >= 6;
  if (!bad) recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return bad;
}
const keyOf = env => env.OPENROUTER_API_KEY || (/^sk-or-/.test(env.ANTHROPIC_API_KEY || "") ? env.ANTHROPIC_API_KEY : "");

export async function onRequestGet({ env }) { return json({ ready: !!keyOf(env) }); }

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) return json({ code: "origin" }, 403);
  const key = keyOf(env);
  if (!key) return json({ code: "config" }, 503);
  if (tooMany(request.headers.get("CF-Connecting-IP") || "local")) return json({ code: "limit" }, 429);
  let q;
  try { q = String((await request.json()).q || "").trim().slice(0, 240); } catch { return json({ code: "bad" }, 400); }
  if (q.length < 3) return json({ code: "bad" }, 400);

  try {
    const res = await fetch((env.OPENROUTER_BASE_URL || "https://openrouter.ai/api") + "/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key, "HTTP-Referer": new URL(request.url).origin, "X-Title": "Almageste" },
      body: JSON.stringify({
        model: env.SEARCH_MODEL || "anthropic/claude-haiku-5.5",
        max_tokens: 2500,
        reasoning: { effort: "low" },
        plugins: [{ id: "web", max_results: 5 }],
        messages: [
          { role: "system", content: "Tu réponds à une recherche web sur l'astronomie, l'exploration spatiale ou l'histoire du ciel. Résume en français, en six phrases au plus, les faits trouvés avec leurs dates et le nom de la source (agence, site). N'invente rien : si les résultats ne tranchent pas, dis-le." },
          { role: "user", content: q }
        ]
      })
    });
    if (!res.ok) {
      const why = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 240); // message d'OpenRouter : ne contient jamais la clé
      return json({ code: res.status === 401 || res.status === 402 ? "config" : "server", upstream: res.status, why }, 424);
    }
    const data = await res.json();
    const msg = data.choices?.[0]?.message || {};
    const text = String(msg.content || "").trim().slice(0, 1800);
    const seen = new Set(), sources = [];
    (msg.annotations || []).forEach(a => {
      const u = a?.url_citation;
      if (a?.type === "url_citation" && u && /^https?:\/\//.test(u.url || "") && !seen.has(u.url) && sources.length < 5) { seen.add(u.url); sources.push({ url: u.url, title: String(u.title || "").slice(0, 120) }); }
    });
    if (!text) return json({ code: "empty", why: JSON.stringify(data).slice(0, 700) }, 424);
    return json({ text, sources });
  } catch (e) { return json({ code: "server", why: String(e && e.message || e).slice(0, 160) }, 424); }
}
