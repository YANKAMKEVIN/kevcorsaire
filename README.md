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
- **Sauvegarde** versionnée (v3) avec somme de contrôle, copie de secours et migration.
- **Carte marine et journal de bord** (1.4.0) : l'interface est faite de vélin de carte, d'encre brune et de cire rouge. L'accueil est une carte marine posée sur la peinture du galion, titre en cartouche (Pirata One) et rose des vents dont l'aiguille oscille ; le menu est le journal de bord, des entrées datées à la plume, l'action principale scellée de cire (« Hisser les voiles », puis « Reprendre le cap »). On choisit sa mer en **traçant un cap** sur la carte des mers. En mer, le HUD est fait de feuillets du journal, d'une mini-carte au filet gradué, d'une rose des vents, d'une règle de navigation pour la barre et de deux sceaux de cire pour les bordées. Mouvement réduit : l'aiguille s'arrête, le cap se trace d'un coup.
- **Premier voyage guidé** : à l'accueil, une seule entrée scellée (« Hisser les voiles ») sous le pouce ; deux touchers suffisent pour être en mer, où une main fantôme montre la voile à hisser, puis s'efface pour de bon.
- **Victoire et naufrage** : titres qui varient d'un capitaine à l'autre, une phrase qui nomme l'exploit de la sortie, la nouvelle route en dernier ; le naufrage dit ce qui a coulé le navire et se relance d'un toucher (« Revanche »).
- **Lisible par tous** : textes à 4,5:1 au moins, cibles d'au moins 48 px, menus parcourables au clavier (Tab, Entrée) avec un focus bien visible, couleurs des coups d'abordage et de la mini-carte distinctes pour les trois daltonismes et toujours doublées d'une forme ou d'un symbole.
- **Hors ligne** : service worker + manifeste, installable sur l'écran d'accueil.
- **Polices embarquées** (paquets `@fontsource`, aucun lien externe) : Pirata One (titres), Fraunces, Nunito, toutes sous licence SIL Open Font License 1.1 (texte de la licence dans `node_modules/@fontsource/<police>/LICENSE`).

## Appli Android

APK installable (Capacitor), plein écran, en portrait comme en paysage, icône et écran de démarrage tirés de l’illustration du titre (le galion qui tire sa bordée dans la houle). L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevcorsaire/releases/latest/download/kevcorsaire.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour : il referme la fenêtre ouverte (pause, réglages, présentation d’une mer), sauf celles qui attendent une réponse (abordage, capitaine, victoire, naufrage) ; en mer il met en pause, au port il revient au menu ; au menu, il quitte l’appli.
- Quand l’appli passe derrière, le son se coupe et le navire attend en pause au retour.
- Tout est embarqué, polices comprises ; pas de service worker dans l’appli : elle marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`tests/e2e/android.mjs` : réglages, port, voile, barre et bordée au doigt, pause, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `tests/e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevcorsaire` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Commandes
Mobile : barre à gauche, voiles et canons à droite, bouton d'action pour accoster / aborder.
Clavier : ←/→ (ou Q/D) barre, ↑/↓ (Z/S) voiles, J / L tirer bâbord / tribord (Espace = côté aligné),
R munition, E / Entrée action, Échap pause, M muet.

## Développement
```bash
npm install
npm run dev        # serveur local
npm run verify     # typecheck + lint + tests + build
npm run e2e        # Playwright (mobile + ordinateur), dont la grille mobile et une campagne complète jouée en accéléré
PORT=5xxx npm run e2e   # sur une machine partagée : un autre port que 4317
npm run campagne   # campagne complète simulée sans navigateur
```

Architecture : `src/core` (maths, RNG déterministe), `src/data` (navires, ennemis, mers), `src/sim` (simulation à pas fixe,
sans DOM), `src/meta` (économie, progression, premier geste guidé `guide.ts`, mots de victoire et de naufrage `praise.ts`), `src/save`, `src/game` (Session + App), `src/bot` (pilote automatique utilisé
par les tests de campagne), `src/render` (Canvas 2D), `src/audio` (synthé WebAudio + shanties), `src/ui`.

La CI (GitHub Actions) bloque sur typecheck, lint, tests unitaires, build et e2e ; le déploiement GitHub Pages part de `main`.

Illustrations : prompts dans `art/prompts`, génération via `art/tout.sh`, puis `npm run assets` pour les convertir en WebP.
