# Almageste

Un site en français : un univers 3D du système solaire, la **Tétrabible** (astrologie calculée avec des éphémérides de précision) et une bibliothèque (atlas, astronomie, histoire, quiz).

## Sections

- **Hero 3D** — système solaire explorable (Three.js), textures réelles, en préambule du site : les planètes démarrent à leur longitude héliocentrique du jour, calculée par le même moteur d'éphémérides que le reste du site, et leurs orbites reprennent l'inclinaison réelle de chacune.
- **Thème natal** — calcule les positions planétaires, l'Ascendant, le Milieu du ciel, les maisons et les aspects à partir d'une date, d'une heure et d'un lieu.
- **Ciel du moment** — positions planétaires en temps réel.
- **Transits** — compare le ciel du jour au thème natal calculé.
- **Synastrie** — compare les thèmes de deux personnes et leurs aspects croisés.
- **Atlas** — signes, éléments, modalités, planètes, maisons et aspects.
- **Astronomie** — faits réels sur chaque corps (distance, taille, lunes), en contrepoint de l'Atlas ; quatre comparateurs deux-par-deux, visuels et chiffrés : planètes/corps du système (diamètre, distance au Soleil, période orbitale), étoiles connues (rayon solaire, distance, température de surface), galaxies connues (diamètre, distance) et trous noirs connus (masse, rayon de l'horizon des événements, distance).
- **Histoire** — frise chronologique, de la Mésopotamie à aujourd'hui.
- **Quiz** — cinq questions pour vérifier ce qui est retenu.

## Tétrabible (`tetrabible.html`)

Thème natal, transits (avec dates exactes sur 90 jours), progressions secondaires, révolution solaire, synastrie, thème composite et ciel du moment. Profils enregistrés dans le navigateur (aucun compte), heure de naissance avec sa source (état civil, souvenir…) ou inconnue (thème sans maisons), export PDF par impression, lien « Voir ce ciel dans le système solaire » (`index.html?date=AAAA-MM-JJThh:mm`).

Moteur (`js/ephemeris.js`, `js/astro-core.js`) : VSOP87D tronqué à 2·10⁻⁷ pour le Soleil et les planètes, séries de Meeus pour la Lune, le nœud et Lilith (Pluton : série de Meeus), Chiron interpolé d'une table JPL Horizons 1900–2100 (`server/build-chiron.mjs`), nutation, aberration, ΔT. Vérifié contre JPL Horizons (longitudes apparentes, 7 dates de 1925 à 2040) : écart maximal 6″ (Lune), Chiron 0,2″, planètes ≤ 2″, Pluton 4,5″. Maisons : Placidus, Regiomontanus, Porphyre, égales, signes entiers (vérifiées pour leur cohérence interne, pas contre une référence externe ; Koch et Campanus ne sont pas proposés). Fuseaux : base IANA du navigateur, avec saisie manuelle du décalage pour les dates anciennes. Recherche de ville : `functions/api/geo.js` (relais Open-Meteo), liste locale de secours. Sans licence Swiss Ephemeris.

## Calculs de la bibliothèque

Les positions planétaires utilisent les éléments orbitaux képlériens approchés du JPL (valables entre 1800 et 2050). La Lune utilise une série simplifiée de Meeus. Les maisons sont des maisons égales à partir de l'Ascendant (pas de système Placidus).

Ceci est un outil pédagogique et culturel : l'astrologie est un système symbolique, sans valeur scientifique prédictive.

## Technique

Une seule page HTML, sans dépendance de build. Police Google Fonts (Cormorant Garamond) et Three.js (0.159.0) en module ES via import map (unpkg), avec post-traitement bloom (EffectComposer + UnrealBloomPass) sur la scène 3D.

## Crédits des textures

Les textures planétaires (`textures/`) proviennent de [Solar System Scope](https://www.solarsystemscope.com/textures/), basées sur des images NASA, distribuées sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Redimensionnées à 1024 px pour alléger le chargement.

## Déploiement

```bash
wrangler pages deploy . --project-name=almageste
```

## Véga, la guide IA

Un bouton dans l'univers 3D ouvre une conversation (Claude Opus 5.5) qui connaît l'objet et la date affichés, pilote la scène et cherche sur le web. Le relais est `functions/api/vega.js`, assemblé depuis `server/vega.js` avec le SDK Anthropic (`sh server/build.sh`) pour que Cloudflare n'ait aucun paquet à installer ; la clé n'est jamais dans le dépôt.

Activation (une fois), au choix :

- **OpenRouter** : créer une clé (avec une limite de crédit), puis l'ajouter dans Cloudflare (Workers & Pages → `almageste` → Settings → Variables and Secrets) comme secret `OPENROUTER_API_KEY`, environnement Production. Sans recherche web dans ce mode.
- **Anthropic directement** : clé de la [Console Claude](https://platform.claude.com/) avec une limite de dépense mensuelle, ajoutée de la même façon sous le nom `ANTHROPIC_API_KEY` (recherche web comprise). Elle l'emporte si les deux sont présentes.

Puis redéployer (Deployments → dernier déploiement → Retry deployment). Le bouton apparaît alors tout seul. `?vega=1` montre l'interface avant activation.

Le modèle se choisit avec la variable `VEGA_MODEL` (texte, pas un secret). Par défaut : Claude Opus 5.5. Chez OpenRouter, l'identifiant est de la forme `anthropic/claude-haiku-5.5` (liste sur openrouter.ai/models).
