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
/* Image principale (og:image) d'une page source : la recherche web ne renvoie que du texte. */
const publicHost = h => h.includes(".") && !h.includes(":") && !/^[\d.]+$/.test(h) && !/(^localhost$|\.local$|\.internal$|\.lan$)/i.test(h);
async function pageImage(u) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 3500);
  try {
    const url = new URL(u);
    if (url.protocol !== "https:" || !publicHost(url.hostname)) return null;
    const r = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "AlmagesteBot/1.0 (+https://almageste.digitalblueskye.com)", Accept: "text/html" } });
    if (!r.ok || !/text\/html/i.test(r.headers.get("content-type") || "")) return null;
    const reader = r.body.getReader(), dec = new TextDecoder();
    let html = "";
    while (html.length < 150000) {
      const { value, done } = await reader.read();
      if (done) break;
      html += dec.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    reader.cancel().catch(() => {});
    let title = "", src = "";
    const decode = v => v.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
      const m = tag.match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
      const v = m ? decode(m[1] ?? m[2]).trim() : "";
      if (!v) continue;
      if (!src && /(?:property|name)\s*=\s*["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["']/i.test(tag)) {
        try { const img = new URL(v, url); if (img.protocol === "https:" && publicHost(img.hostname)) src = img.href; } catch { /* adresse d'image invalide */ }
      } else if (!title && /(?:property|name)\s*=\s*["'](?:og:title|twitter:title)["']/i.test(tag)) title = v.slice(0, 140);
    }
    if (!title) title = decode((html.match(/<title[^>]*>([^<]{1,200})<\/title>/i) || [])[1] || "").trim().slice(0, 140);
    return src ? { src, page: u, title } : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

const peeks = new Map();
function tooManyPeeks(ip) {
  const now = Date.now(), recent = (peeks.get(ip) || []).filter(t => now - t < 3600000);
  const bad = recent.length >= 240 || recent.filter(t => now - t < 60000).length >= 30;
  if (!bad) recent.push(now);
  if (peeks.size > 5000) peeks.clear();
  peeks.set(ip, recent);
  return bad;
}
const keyOf = env => env.OPENROUTER_API_KEY || (/^sk-or-/.test(env.ANTHROPIC_API_KEY || "") ? env.ANTHROPIC_API_KEY : "");

export async function onRequestGet({ env }) { return json({ ready: !!keyOf(env) }); }

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) return json({ code: "origin" }, 403);
  const key = keyOf(env);
  if (!key) return json({ code: "config" }, 503);
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  let payload;
  try { payload = await request.json(); } catch { return json({ code: "bad" }, 400); }
  if (payload && typeof payload.url === "string") { // aperçu d'un lien : image et titre de la page
    if (tooManyPeeks(ip)) return json({ code: "limit" }, 429);
    return json({ image: await pageImage(payload.url.slice(0, 600)) });
  }
  if (tooMany(ip)) return json({ code: "limit" }, 429);
  const q = String(payload && payload.q || "").trim().slice(0, 240);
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
    const found = (await Promise.all(sources.slice(0, 4).map(async src => {
      const img = await pageImage(src.url);
      return img ? { ...img, title: src.title } : null;
    }))).filter(Boolean);
    const images = found.filter((im, i) => found.findIndex(o => o.src === im.src) === i);
    if (!text) return json({ code: "empty", why: JSON.stringify(data).slice(0, 700) }, 424);
    return json({ text, sources, images });
  } catch (e) { return json({ code: "server", why: String(e && e.message || e).slice(0, 160) }, 424); }
}
