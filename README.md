# Carte du ciel

Un atelier web en français pour calculer un thème natal, le lire pas à pas, suivre les transits du jour, et remonter à l'histoire de l'astrologie.

## Sections

- **Thème natal** — calcule les positions planétaires, l'Ascendant, le Milieu du ciel, les maisons et les aspects à partir d'une date, d'une heure et d'un lieu.
- **Ciel du moment** — positions planétaires en temps réel.
- **Transits** — compare le ciel du jour au thème natal calculé.
- **Atlas** — signes, éléments, modalités, planètes, maisons et aspects.
- **Histoire** — frise chronologique, de la Mésopotamie à aujourd'hui.
- **Quiz** — cinq questions pour vérifier ce qui est retenu.

## Calculs

Les positions planétaires utilisent les éléments orbitaux képlériens approchés du JPL (valables entre 1800 et 2050). La Lune utilise une série simplifiée de Meeus. Les maisons sont des maisons égales à partir de l'Ascendant (pas de système Placidus).

Ceci est un outil pédagogique et culturel : l'astrologie est un système symbolique, sans valeur scientifique prédictive.

## Technique

Une seule page HTML, sans dépendance de build. Police Google Fonts (Cormorant Garamond) chargée par lien direct.

## Déploiement

```bash
wrangler pages deploy . --project-name=carte-du-ciel
```
