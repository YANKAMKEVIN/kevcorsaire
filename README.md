# Kevcorsaire — Les Quatre Mers

Aventure navale de pirates, jouable au navigateur (mobile et ordinateur).
Tu commandes un cotre, tu tires des bordées au vent, tu abordes les marchands, tu revends ta cargaison au port
et tu affrontes les quatre capitaines qui tiennent l'archipel : Mirelle Grisemine, Hardouin le Borgne,
Dame Corail et l'Amirale Ysolde Ferrand.

**Jouer :** https://yankamkevin.github.io/kevcorsaire/

## Ce qu'il y a dedans
- **Navigation au vent** : vent polaire (le travers est l'allure la plus rapide, face au vent on rame), barre et voilure.
- **Combat** : bordées bâbord / tribord avec arcs de tir, trois munitions (boulet, chaîne, mitraille), éperonnage.
- **Abordage** : duel au sabre en 5 manches (Charge > Feinte > Riposte > Charge), on lit les intentions de l'adversaire.
- **Quatre mers** : Émeraude, Brisants (tempête), Lanternes (brume), Fosse Pourpre (lave), chacune avec son port, ses forts, ses brûlots et son capitaine à plusieurs phases.
- **Port** : chantier (réparation, améliorations, 5 navires), taverne (équipage, rumeurs), marché (sel, rhum, épices, soie), carte.
- **Sauvegarde** versionnée (v2) avec somme de contrôle, copie de secours et migration.
- **Hors ligne** : service worker + manifeste, installable sur l'écran d'accueil.

## Commandes
Mobile : barre à gauche, voiles et canons à droite, bouton d'action pour accoster / aborder.
Clavier : ←/→ (ou Q/D) barre, ↑/↓ (Z/S) voiles, J / L tirer bâbord / tribord (Espace = côté aligné),
R munition, E / Entrée action, Échap pause, M muet.

## Développement
```bash
npm install
npm run dev        # serveur local
npm run verify     # typecheck + lint + tests + build
npm run e2e        # Playwright (mobile + ordinateur), dont une campagne complète jouée en accéléré
npm run campagne   # campagne complète simulée sans navigateur
```

Architecture : `src/core` (maths, RNG déterministe), `src/data` (navires, ennemis, mers), `src/sim` (simulation à pas fixe,
sans DOM), `src/meta` (économie, progression), `src/save`, `src/game` (Session + App), `src/bot` (pilote automatique utilisé
par les tests de campagne), `src/render` (Canvas 2D), `src/audio` (synthé WebAudio + shanties), `src/ui`.

La CI (GitHub Actions) bloque sur typecheck, lint, tests unitaires, build et e2e ; le déploiement GitHub Pages part de `main`.

Illustrations : prompts dans `art/prompts`, génération via `art/tout.sh`, puis `npm run assets` pour les convertir en WebP.
