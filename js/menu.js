/* Menu « Explorer », disposé comme le menu principal de NASA Eyes : une colonne par famille,
   puis une liste alphabétique par famille. */
const BUCKETS = [["0–9", /[0-9]/], ["A–F", /[a-f]/], ["G–K", /[g-k]/], ["L–P", /[l-p]/], ["Q–U", /[q-u]/], ["V–Z", /[v-z]/]];
const fold = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const initial = name => (fold(name).replace(/^[^a-z0-9]+/, "")[0] || "0");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const CATS = [
  { id: "planet", title: "Planètes & lunes", all: "planètes & lunes", featured: ["Soleil", "Mercure", "Venus", "Terre", "Mars", "Jupiter", "Saturne", "Uranus", "Neptune"] },
  { id: "small", title: "Planètes naines & astéroïdes", all: "planètes naines & astéroïdes",
    featured: ["sb~134340_pluto", "sb~1_ceres", "sb~101955_bennu", "mn~65803_didymos~Dimorphos", "sb~16_psyche", "sb~4_vesta", "sb~99942_apophis"] },
  { id: "comet", title: "Comètes", all: "comètes",
    featured: ["sb~c_2025_n1", "sb~1p_halley", "sb~9p_tempel_1", "sb~67p_churyumov_gerasimenko", "sb~103p_hartley_2"] },
  { id: "craft", title: "Sondes & satellites", all: "sondes & satellites",
    featured: ["EuropaClipper", "Voyager1", "Parker", "Lucy", "BepiColombo", "sc~iss", "sc~jwst", "sc~hubble_space_telescope", "sc~psyche"] }
];

export function createMenu({ hero, items, stories, brandIcon, onSelect, onStory, onCompare, onHome }) {
  const byKey = new Map(items.map(it => [it.key, it]));
  const inCat = id => items.filter(it => it.cat === id || (id === "small" && it.key === "mn~65803_didymos~Dimorphos"));
  let view = "home", active = null;

  const panel = document.createElement("div");
  panel.className = "hero-menu";
  panel.innerHTML =
    '<div class="hero-menu-head">' +
      '<div class="hero-menu-lead">' +
        '<button type="button" class="hero-menu-brand" title="Revenir à l\'accueil">' + brandIcon + "<span>Almageste</span></button>" +
        '<button type="button" class="hero-menu-back">‹ Retour</button>' +
      "</div>" +
      '<h2 class="hero-menu-title"></h2>' +
      '<div class="hero-menu-tools">' +
        '<input type="search" class="hero-menu-search" placeholder="Rechercher…" autocomplete="off" aria-label="Rechercher un objet">' +
        '<button type="button" class="hero-menu-compare">⇄ Comparer</button>' +
        '<button type="button" class="hero-menu-close" title="Fermer" aria-label="Fermer">✕</button>' +
      "</div>" +
    "</div>" +
    '<div class="hero-menu-body"></div>';
  hero.appendChild(panel);
  const body = panel.querySelector(".hero-menu-body"), title = panel.querySelector(".hero-menu-title"), search = panel.querySelector(".hero-menu-search");

  const link = it => '<button type="button" class="hero-menu-item' + (it.key === active ? " is-active" : "") + '" data-select="' + esc(it.key) + '">' +
    "<span>" + esc(it.name) + "</span>" + (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</button>";

  function home() {
    title.textContent = "Explorer le Système solaire";
    body.className = "hero-menu-body is-home";
    body.innerHTML =
      '<section class="hero-menu-col is-stories"><h3>Récits</h3>' +
        stories.map((s, i) => '<button type="button" class="hero-menu-story" data-story="' + i + '"><small>' + s.label + "</small><span>" + s.title + "</span></button>").join("") +
      "</section>" +
      CATS.map(c => '<section class="hero-menu-col"><h3>' + c.title + "</h3>" +
        c.featured.map(k => byKey.get(k)).filter(Boolean).map(it => link({ ...it, sub: "" })).join("") +
        '<button type="button" class="hero-menu-more" data-view="' + c.id + '">Voir les ' + inCat(c.id).length + " " + c.all + " →</button></section>").join("");
  }
  function alphabetical(list) {
    const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
    const cols = BUCKETS.map(([label, re]) => [label, sorted.filter(it => re.test(initial(it.name)))]).filter(([, l]) => l.length);
    body.className = "hero-menu-body is-list";
    body.innerHTML = cols.map(([label, l]) => '<section class="hero-menu-col"><h3>' + label + "</h3>" + l.map(link).join("") + "</section>").join("") ||
      '<p class="hero-menu-empty">Aucun résultat.</p>';
  }
  function render() {
    const q = fold(search.value.trim());
    panel.classList.toggle("is-sub", view !== "home" || !!q);
    if (q) {
      title.textContent = "Résultats";
      alphabetical(items.filter(it => fold(it.name + " " + (it.sub || "")).includes(q)));
    } else if (view === "home") home();
    else {
      const c = CATS.find(x => x.id === view);
      title.textContent = c.title;
      alphabetical(inCat(view));
    }
    body.scrollTop = 0;
  }
  const close = () => panel.classList.remove("open");
  function back() { view = "home"; search.value = ""; render(); }

  panel.addEventListener("click", e => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.classList.contains("hero-menu-close")) close();
    else if (t.classList.contains("hero-menu-back")) back();
    else if (t.classList.contains("hero-menu-brand")) onHome();
    else if (t.classList.contains("hero-menu-compare")) { close(); onCompare(); }
    else if (t.dataset.view) { view = t.dataset.view; render(); }
    else if (t.dataset.story) { close(); onStory(stories[+t.dataset.story]); }
    else if (t.dataset.select) { close(); onSelect(t.dataset.select); }
  });
  search.addEventListener("input", render);
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !panel.classList.contains("open")) return;
    if (view !== "home" || search.value) back(); else close();
  });
  render();

  return {
    close,
    toggle() { if (panel.classList.toggle("open")) render(); },
    setActive(key) { active = key; }
  };
}
