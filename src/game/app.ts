import { AudioEngine } from '../audio/audio';
import type { ThemeId } from '../audio/music';
import { Autopilot } from '../bot/autopilot';
import { shopAtPort } from '../bot/campaign';
import { BOSSES } from '../data/enemies';
import { seaById } from '../data/seas';
import { guideCible, premierGeste } from '../meta/guide';
import type { CauseNaufrage } from '../meta/praise';
import { titreVictoire } from '../meta/praise';
import { Input } from '../input/input';
import type { JeuNatif } from '../native/natif';
import type { ActionRetour, EtatRetour } from '../native/retour';
import { Renderer } from '../render/renderer';
import type { KeyValueStore } from '../save/save';
import { defaultProfile, loadSave, writeSave } from '../save/save';
import type { Settings } from '../save/schema';
import { fire } from '../sim/cannon';
import type { Controls, GameEvent, Ship } from '../sim/types';
import { clear, h } from '../ui/dom';
import { GuideView } from '../ui/guide';
import { Hud, alignedSides, nextAmmo } from '../ui/hud';
import { DuelView, bossDefeat, bossIntro, confirm, controlsHelp, ending, modal, optionsBlock, pause, seaIntro, wreck } from '../ui/modals';
import { PortScreen } from '../ui/port';
import { titleScreen } from '../ui/title';
import { Session } from './session';

/** Vitesse à partir de laquelle la boucle passe en mode « budget de temps ». */
const TURBO_SPEED = 30;
const TURBO_BUDGET_MS = 30;
/** Le pilote rentre au port après six minutes de sortie, comme dans la campagne sans tête. */
const MAX_SORTIE_FRAMES = 60 * 60 * 6;

declare const __APP_VERSION__: string;

type Screen = 'titre' | 'port' | 'mer' | 'fin';

/** Application : écrans, boucle de jeu, entrées, rendu et audio autour d'une Session. */
export class App implements JeuNatif {
  private session: Session;
  private renderer: Renderer;
  private audio = new AudioEngine();
  private input = new Input();
  private ui: HTMLElement;
  private hud: Hud;
  private guide = new GuideView();
  /** Voile visée au départ de la sortie (le premier geste guidé la hisse). */
  private voileDepart = 1;
  /** Dernier coup reçu pendant la sortie : il explique un naufrage. */
  private dernierCoup: CauseNaufrage | null = null;
  private screen: Screen = 'titre';
  private overlay: HTMLElement | null = null;
  private duelView: DuelView | null = null;
  private last = 0;
  private acc = 0;
  private hasSave: boolean;
  private bossShown = false;
  private wreckTimer = 0;
  speed = 1;
  autopilot: Autopilot | null = null;
  private autoSorties = 0;
  private autoSea = 0;

  constructor(root: HTMLElement, private store: KeyValueStore, private seed = Math.floor(Math.random() * 1e6)) {
    const loaded = loadSave(store);
    this.hasSave = loaded.source !== 'neuve';
    this.session = this.makeSession(loaded.data);
    this.renderer = new Renderer(root);
    this.ui = h('div.ui');
    root.append(this.ui);
    this.hud = new Hud(this.input, {
      pause: () => this.openPause(),
      action: () => this.contextAction(),
      ammo: () => this.cycleAmmo(),
      press: () => this.audio.unlock(),
    });
    this.hud.el.append(this.guide.el);
    this.applySettings(this.session.profile.settings);
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => this.veille(document.hidden));
    const unlock = (): void => this.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    this.showTitle();
    requestAnimationFrame((t) => this.frame(t));
  }

  private makeSession(profile: ReturnType<typeof defaultProfile>): Session {
    const s = new Session(profile, this.seed);
    s.onSave = (p) => {
      writeSave(this.store, p);
      this.hasSave = true;
    };
    return s;
  }

  private applySettings(s: Settings): void {
    this.session.profile.settings = s;
    this.audio.setVolumes(s.sfx, s.music);
  }

  private setScreen(screen: Screen, el: HTMLElement | null, theme: ThemeId): void {
    this.screen = screen;
    this.closeOverlay();
    clear(this.ui);
    if (el) this.ui.append(el);
    this.renderer.canvas.style.visibility = screen === 'mer' ? 'visible' : 'hidden';
    this.audio.setTheme(theme);
    this.audio.setSea(screen === 'mer' || screen === 'port');
  }

  private openOverlay(el: HTMLElement): void {
    this.closeOverlay();
    this.overlay = el;
    this.ui.append(el);
  }

  private closeOverlay(): void {
    this.overlay?.remove();
    this.overlay = null;
    this.duelView = null;
  }

  showTitle(): void {
    const p = this.session.profile;
    this.setScreen('titre', titleScreen(p, this.hasSave, __APP_VERSION__, {
      play: () => {
        this.audio.ui('ouvrir');
        this.enterPort(true);
      },
      fresh: () => this.openOverlay(confirm('Effacer la partie en cours et repartir de zéro ?', 'Effacer', () => {
        const settings = this.session.profile.settings;
        this.session = this.makeSession({ ...defaultProfile(), settings });
        this.session.save();
        this.enterPort(true);
      }, () => this.closeOverlay())),
      options: () => this.openOverlay(modal(h('h2', {}, 'Réglages'), optionsBlock(this.session.profile.settings, { change: (s) => { this.applySettings(s); this.session.save(); } }), controlsHelp(), h('div.row', {}, h('button.btn.primary', { type: 'button', onclick: () => this.closeOverlay() }, 'Fermer')))),
    }), 'menu');
  }

  private enterPort(intro = false): void {
    const port = new PortScreen(this.session, {
      sail: () => this.startSea(),
      menu: () => this.showTitle(),
      sound: (s) => this.audio.ui(s),
    });
    this.setScreen('port', port.el, 'port');
    const p = this.session.profile;
    // Premier voyage : « Hisser les voiles » sur la présentation part en mer tout de suite
    // (deux touchers entre l'accueil et le premier geste de jeu).
    if (intro && !p.introsSeen.includes(p.sea)) this.showSeaIntro(!p.guideDone);
  }

  /** Présentation d'une mer ; `puisLarguer` : son bouton « Hisser les voiles » part en mer. */
  private showSeaIntro(puisLarguer: boolean): void {
    const p = this.session.profile;
    this.openOverlay(seaIntro(seaById(p.sea), () => {
      if (!p.introsSeen.includes(p.sea)) p.introsSeen.push(p.sea);
      this.session.save();
      this.closeOverlay();
      if (puisLarguer) this.startSea();
    }));
  }

  private startSea(): void {
    const p = this.session.profile;
    // Le joueur a demandé à prendre la mer : la présentation lue, on largue sans second toucher.
    if (!p.introsSeen.includes(p.sea)) return this.showSeaIntro(true);
    this.session.setSail();
    this.input.reset(1);
    this.bossShown = this.session.world?.bossState === 'vaincu';
    this.wreckTimer = 0;
    this.dernierCoup = null;
    this.voileDepart = this.session.player?.sailTarget ?? 1;
    this.guide.montrer(null, null);
    this.hud.resetToasts();
    this.setScreen('mer', this.hud.el, `mer${p.sea}` as ThemeId);
    this.audio.ui('cloche');
  }

  private openPause(): void {
    if (this.overlay) return;
    this.openOverlay(pause(this.session.profile.settings, {
      resume: () => this.closeOverlay(),
      quit: () => {
        this.session.returnToPort();
        this.showTitle();
      },
      change: (s) => {
        this.applySettings(s);
        this.session.save();
      },
    }));
  }

  private cycleAmmo(): void {
    const p = this.session.player;
    if (!p) return;
    p.ammo = nextAmmo(p.ammo);
    this.audio.ui('clic');
  }

  private contextAction(): void {
    if (this.session.canDock()) {
      this.session.dock();
      this.audio.ui('cloche');
      this.enterPort();
    } else if (this.session.startBoarding()) this.openDuel();
  }

  private openDuel(): void {
    const duel = this.session.duel;
    const target = this.session.world?.ships.find((s) => s.id === this.session.duelTargetId);
    if (!duel || !target) return;
    const tell = target.boss ? BOSSES[target.boss].tell : null;
    this.audio.ui('lame');
    const view = new DuelView(target.boss ? BOSSES[target.boss].captain : 'l’équipage adverse', tell, (m) => {
      const d = this.session.duelMove(m);
      this.audio.ui('lame');
      if (d) view.update(d);
      if (!d || d.over) setTimeout(() => this.afterDuel(), this.autopilot ? 0 : 700);
    });
    view.update(duel);
    this.openOverlay(view.el);
    this.duelView = view;
  }

  private afterDuel(): void {
    this.closeOverlay();
    const r = this.session.lastDuel;
    if (r?.won) this.audio.ui('gloire');
    else this.audio.ui('defaite');
  }

  private onBossDefeated(): void {
    const sea = this.session.sea;
    const boss = BOSSES[sea.boss];
    const last = this.session.bossOutcome === 'fin';
    const next = !last && sea.id < 4 ? seaById(sea.id + 1).name : null;
    const w = this.session.world;
    const p = this.session.player;
    const exploit = { capitaine: boss.captain, coules: w?.sunk ?? 0, pris: w?.captured ?? 0, images: w?.frame ?? 0, coque: p ? p.hull / p.stats.hullMax : 1 };
    const titre = titreVictoire(this.seed, this.session.profile.bosses.length);
    this.audio.setTheme('fin');
    this.audio.ui('gloire');
    this.openOverlay(bossDefeat(boss, { titre, exploit, derniere: last, merSuivante: next }, () => {
      this.session.continueAfterBoss();
      if (this.session.phase === 'fin') this.showEnding();
      else {
        this.session.returnToPort();
        this.enterPort();
      }
    }));
  }

  private showEnding(): void {
    this.setScreen('fin', ending(this.session.profile, () => {
      this.session.phase = 'port';
      this.enterPort();
    }), 'fin');
  }

  private handleEvents(events: GameEvent[]): void {
    const w = this.session.world;
    if (!w) return;
    const s = this.session.profile.settings;
    this.renderer.consume(events, w, { aimHelp: s.aimHelp, shake: s.shake });
    this.audio.events(events, w);
    const p = this.session.player;
    for (const e of events) {
      if (e.t === 'boss' && !this.bossShown) {
        this.bossShown = true;
        this.audio.setTheme('capitaine');
        if (!this.autopilot) this.openOverlay(bossIntro(BOSSES[e.boss], () => this.closeOverlay()));
      }
      if (p) this.noterCoup(e, p);
      if (s.haptics && p && 'vibrate' in navigator) {
        if (e.t === 'impact' && e.ship === p.id) navigator.vibrate?.(30);
        if (e.t === 'tir' && e.ship === p.id) navigator.vibrate?.(15);
      }
    }
  }

  /** Retient ce qui a frappé le navire en dernier (pour expliquer un naufrage). */
  private noterCoup(e: GameEvent, p: Ship): void {
    if ((e.t === 'impact' || e.t === 'brulure' || e.t === 'echoue') && e.ship !== p.id) return;
    if ((e.t === 'eperon' || e.t === 'explosion') && Math.hypot(e.x - p.x, e.y - p.y) > 120) return;
    if (e.t === 'impact') this.dernierCoup = 'boulets';
    else if (e.t === 'echoue') this.dernierCoup = 'recifs';
    else if (e.t === 'eperon') this.dernierCoup = 'eperon';
    else if (e.t === 'brulure' || e.t === 'explosion') this.dernierCoup = 'feu';
  }

  /** Main fantôme du premier voyage : montrée jusqu'à ce que la voile monte, puis plus jamais. */
  private guider(p: Ship): void {
    const prof = this.session.profile;
    if (!prof.guideDone && this.guide.visible && premierGeste(this.voileDepart, p.sailTarget)) {
      prof.guideDone = true;
      this.session.save();
    }
    const cible = guideCible({ fait: prof.guideDone, ecran: this.screen, fenetre: !!this.overlay, pilote: !!this.autopilot });
    this.guide.montrer(cible, cible ? this.hud.commande(cible) : null);
  }

  private controls(): Controls {
    if (this.autopilot) return this.autopilot.controls(this.session);
    const c = this.input.controls();
    if (this.input.take('munition')) this.cycleAmmo();
    if (this.input.take('action')) this.contextAction();
    const w = this.session.world;
    const p = this.session.player;
    if (w && p && this.session.profile.settings.autoFire && !c.fire) {
      const al = alignedSides(w, p);
      if (al.babord && p.reload.babord <= 0) c.fire = 'babord';
      if (al.tribord && p.reload.tribord <= 0) c.fire = c.fire ? 'deux' : 'tribord';
    }
    return c;
  }

  /** Décisions du pilote automatique hors de la navigation (port, abordage, fenêtres). */
  private autoDecide(): void {
    const ap = this.autopilot;
    if (!ap) return;
    const s = this.session;
    if (this.screen === 'port' && !this.overlay) {
      shopAtPort(s.profile);
      if (s.profile.unlocked > s.profile.sea) s.chooseSea(s.profile.unlocked);
      this.autoSorties = s.profile.sea === this.autoSea ? this.autoSorties + 1 : 0;
      this.autoSea = s.profile.sea;
      ap.brave = this.autoSorties > 14;
      if (!s.profile.introsSeen.includes(s.profile.sea)) s.profile.introsSeen.push(s.profile.sea);
      this.startSea();
      return;
    }
    if (this.duelView && s.duel) {
      const d = s.duelMove(Autopilot.duelMove(s.duel.hint));
      if (d) this.duelView.update(d);
      if (!d || d.over) this.afterDuel();
      return;
    }
    if (this.overlay) {
      const ok = this.overlay.querySelector<HTMLButtonElement>('[data-testid="victoire-ok"], [data-testid="naufrage-ok"], [data-testid="boss-ok"], [data-testid="intro-ok"], [data-testid="reprendre"]');
      ok?.click();
      return;
    }
    if (this.screen === 'mer' && s.phase === 'mer') this.autoSeaDecide();
  }

  /**
   * Décisions du pilote en mer (accoster, aborder), évaluées à chaque pas de simulation comme
   * dans la campagne sans tête : en accéléré, une fenêtre d'abordage peut durer moins d'une image.
   * Renvoie vrai si la phase a changé.
   */
  private autoSeaDecide(): boolean {
    const ap = this.autopilot;
    const s = this.session;
    if (!ap || s.phase !== 'mer') return false;
    const frame = s.world?.frame ?? 0;
    if (s.canDock() && (ap.wantsPort(s) || frame > MAX_SORTIE_FRAMES) && frame > 120) {
      this.contextAction();
      return true;
    }
    if (Autopilot.shouldBoard(s)) {
      s.startBoarding();
      this.openDuel();
      return true;
    }
    return false;
  }

  private frame(t: number): void {
    const dtReal = Math.min(0.1, (t - (this.last || t)) / 1000);
    this.last = t;
    const t0 = performance.now();
    this.autoDecide();
    if (this.screen === 'mer') this.updateSea(dtReal);
    if (this.screen === 'mer' && this.session.world && this.renderer.doitDessiner(this.session.world, !!this.overlay)) {
      const s = this.session.profile.settings;
      this.renderer.render(this.session.world, this.overlay ? 0 : dtReal, { aimHelp: s.aimHelp, shake: s.shake });
      this.renderer.reportFrameTime(performance.now() - t0);
    }
    requestAnimationFrame((n) => this.frame(n));
  }

  private updateSea(dt: number): void {
    const s = this.session;
    if (this.overlay) return;
    if (this.input.take('pause')) return this.openPause();
    if (this.input.take('son')) this.audio.toggleMute();
    if (s.phase === 'mer') {
      // En accéléré (pilote automatique), on remplit un budget de temps réel par image
      // plutôt qu'un nombre de pas : le navigateur sans tête rend lentement.
      const turbo = this.speed >= TURBO_SPEED;
      const until = performance.now() + TURBO_BUDGET_MS;
      this.acc = turbo ? Infinity : this.acc + dt * this.speed;
      let steps = 0;
      while (turbo ? performance.now() < until : this.acc >= 1 / 60 && steps < 8 * Math.max(1, this.speed)) {
        this.acc -= 1 / 60;
        steps++;
        this.handleEvents(s.tick(this.controls()));
        if (s.phase !== 'mer' || this.overlay || this.autoSeaDecide()) break;
      }
      if (turbo) this.acc = 0;
    }
    if (s.phase === 'capitaine') return this.onBossDefeated();
    if (s.phase === 'naufrage') {
      this.wreckTimer += dt;
      if (this.wreckTimer > 1.6) {
        this.audio.ui('defaite');
        this.openOverlay(wreck(this.dernierCoup, {
          revanche: () => {
            s.recoverFromWreck();
            this.startSea();
          },
          port: () => {
            s.recoverFromWreck();
            this.enterPort();
          },
        }));
      }
    }
    const p = s.player;
    const w = s.world;
    if (!p || !w) return;
    this.hud.update(s, p, alignedSides(w, p));
    this.guider(p);
    this.hud.setAction(s.canDock() ? 'Accoster' : s.boardTarget() ? 'À l’abordage !' : null);
  }

  /** Arrière-plan (onglet caché, appli Android derrière) : son coupé et pause en mer. */
  veille(cachee: boolean): void {
    if (!cachee) return this.audio.resume();
    this.audio.suspend();
    if (this.screen === 'mer' && !this.overlay && !this.autopilot) this.openPause();
  }

  /** Bouton retour d'Android (src/native/retour.ts). */
  etatRetour(): EtatRetour {
    return { ecran: this.screen, fenetre: this.duelView ? 'duel' : this.fenetre() };
  }

  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'fermer') this.closeOverlay();
    else if (a === 'pause') this.openPause();
    else if (a === 'titre') this.showTitle();
  }

  private fenetre(): string | null {
    return this.overlay?.querySelector('[data-testid]')?.getAttribute('data-testid') ?? (this.overlay ? 'fenetre' : null);
  }

  /** Accès de test (Playwright) et de démonstration. */
  debug(): Record<string, unknown> {
    return {
      session: () => this.session,
      screen: () => this.screen,
      overlay: () => this.fenetre(),
      autoplay: (on: boolean, speed = 1) => {
        this.autopilot = on ? new Autopilot() : null;
        this.speed = speed;
      },
      quality: () => this.renderer.quality,
      images: () => this.renderer.images,
      fire: (side: 'babord' | 'tribord') => {
        const w = this.session.world;
        const p = this.session.player;
        return w && p ? fire(w, p, side) : 0;
      },
    };
  }
}
