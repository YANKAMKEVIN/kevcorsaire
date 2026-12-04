/**
 * Parcours complet de l'appli Android de Kevcorsaire sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, réglages,
 * présentation de la mer (premier voyage : directement en mer), main fantôme, mer (voile, barre et bordée au doigt), bouton retour (réglages,
 * présentation, port, mer, pause, menu), arrière-plan (pause au retour), paysage, cadence, sortie.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rendu, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const T = (id) => `[data-testid="${id}"]`;
const navire = (page) => page.evaluate(() => { const s = window.__kev.session(); return { cap: s.player?.heading ?? 0, voile: s.player?.sailTarget ?? 0, tirs: s.profile.stats.shots }; });

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
/** Écran `nom` (titre, port, mer, fin), sans fenêtre par-dessus. */
const auCalme = (nom) => window.__kev.screen() === nom && window.__kev.overlay() === null;
/** Fenêtre ouverte (son bouton principal, ou « fenetre »). */
const fenetre = (id) => window.__kev.overlay() === id;

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (sel.startsWith('text=') || (await page.evaluate((s) => !!document.querySelector(s), sel))) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  console.log(`      rendu avant le retour : ${await rendu()}`);
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync('e2e/out', { recursive: true });
const journal = createWriteStream('e2e/out/logcat-continu.txt');
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync('e2e/out/logcat-continu.txt', 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc|GL/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kev?.screen() === 'titre' && !!document.querySelector('[data-testid="jouer"]'), 120000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['400 20px "Pirata One"', '700 20px Fraunces', '800 20px Nunito'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Pirata One', 'Fraunces', 'Nunito'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVCORSAIRE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(async () => !(await navigator.serviceWorker?.getRegistrations?.())?.length), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Réglages au doigt ; le retour les referme (on reste au menu).
  await toucherVers(page, 'text=Réglages et commandes', 'réglages au toucher', fenetre, 'fenetre');
  await retourVers(page, 'retour sur les réglages : ils se ferment (on reste au menu)', auCalme, 'titre');

  // Port : la présentation de la mer se referme au retour ; le retour suivant ramène au menu.
  await toucherVers(page, T('jouer'), 'port : présentation de la première mer', fenetre, 'intro-ok');
  await shot('2-port');
  await retourVers(page, 'retour sur la présentation : elle se ferme (on reste au port)', auCalme, 'port');
  await retourVers(page, 'retour au port : menu', auCalme, 'titre');
  await toucherVers(page, T('jouer'), 'de nouveau au port', fenetre, 'intro-ok');
  // Premier voyage : « Hisser les voiles » sur la présentation part directement en mer (deux touchers
  // depuis l'accueil) ; une main fantôme montre la voile, à travers laquelle on touche.
  await toucherVers(page, T('intro-ok'), 'présentation lue au doigt : en mer directement', auCalme, 'mer');
  await sleep(1500);
  check(await page.evaluate(() => !!document.querySelector('[data-testid="guide-main"]')?.getClientRects().length), 'main fantôme sur la voile au premier voyage');
  const n0 = await navire(page);
  await toucherVers(page, T('voile-plus'), 'voile hissée au doigt, à travers la main', (v) => window.__kev.session().player?.sailTarget > v, n0.voile);
  if (await until(page, 'la main fantôme s’efface après le premier geste', () => !document.querySelector('[data-testid="guide-main"]')?.getClientRects().length, 8000)) check(true, 'la main fantôme s’efface après le premier geste');
  const barre = await page.evaluate(() => { const b = document.querySelector('[data-testid="barre"]').getBoundingClientRect(); return { x: b.x, y: b.y + b.height / 2, w: b.width }; });
  const a = await screenPoint(page, barre.x + barre.w / 2, barre.y);
  const b = await screenPoint(page, barre.x + barre.w - 4, barre.y);
  await sh(`input swipe ${a.x} ${a.y} ${b.x} ${b.y} 2500`);
  await sleep(500);
  const n1 = await navire(page);
  if (!check(Math.abs(n1.cap - n0.cap) > 0.2, `barre tournée au doigt : cap ${n0.cap.toFixed(2)} → ${n1.cap.toFixed(2)}`)) await diag('barre');
  await toucherVers(page, T('feu-tribord'), 'bordée tirée au doigt', (n) => window.__kev.session().profile.stats.shots > n, n1.tirs);
  await shot('3-mer');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en mer : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur)`);

  // Bouton retour en mer : pause ; une deuxième fois : on reprend la navigation.
  await retourVers(page, "retour en mer : pause (l'appli ne se ferme pas)", fenetre, 'reprendre');
  await shot('4-pause');
  await retourVers(page, 'retour sur la pause : la navigation reprend', auCalme, 'mer');

  // Arrière-plan (bouton accueil) : le navire attend en pause au retour.
  await homeAndBack();
  await sleep(1500);
  const pause = await page.evaluate(() => window.__kev.overlay());
  if (!check(pause === 'reprendre', `après un passage en arrière-plan : en pause (${pause})`)) await diag('après accueil');
  if (pause !== 'reprendre') await back();

  // Paysage (téléphone tenu à l'horizontale), en pause : fenêtre entière.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (el) => { const r = el?.getBoundingClientRect(); return !!r && r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; };
    const btns = [document.querySelector('[data-testid="reprendre"]'), [...document.querySelectorAll('button')].find((x) => x.textContent === 'Quitter vers le menu')];
    // La fenêtre défile si elle est plus haute que l'écran : ses boutons y sont amenés.
    btns.forEach((x) => x?.scrollIntoView({ block: 'nearest' }));
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, boutons: btns.every(inside) };
  });
  check(land.landscape && !land.overflow && land.boutons, `paysage : boutons de la pause à l'écran (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // « Quitter vers le menu » au doigt : le menu ; retour : l'appli se ferme.
  await toucherVers(page, 'text=Quitter vers le menu', '« Quitter vers le menu » au doigt', auCalme, 'titre');
  check(await page.evaluate(() => document.querySelector('[data-testid="jouer"]')?.textContent === 'Reprendre le cap'), 'partie gardée : « Reprendre le cap » proposé au menu');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le menu : l'appli se ferme")) await diag('retour au menu');
  logcat.kill();
} catch (err) {
  error = err;
  finJournal();
}
await finish(error);
