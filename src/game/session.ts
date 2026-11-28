import { dist } from '../core/math';
import { BOSSES, ENEMIES } from '../data/enemies';
import { seaById } from '../data/seas';
import type { SeaDef } from '../data/seas';
import { addLoot, statsOf, wreck } from '../meta/port';
import { addRenown, bossReady, defeatBoss } from '../meta/progress';
import type { Profile } from '../save/schema';
import type { Duel, Move } from '../sim/duel';
import { boardTarget, playRound, startDuel } from '../sim/duel';
import { addBoss, addForts, addPlayer } from '../sim/spawn';
import { playerOf, step } from '../sim/step';
import type { Controls, GameEvent, Ship, World } from '../sim/types';
import { createWorld } from '../sim/world';

export type Phase = 'port' | 'mer' | 'abordage' | 'naufrage' | 'capitaine' | 'fin';

export interface Toast {
  text: string;
  kind: 'info' | 'or' | 'alerte' | 'gloire';
}

export interface DuelResult {
  won: boolean;
  gold: number;
  recruits: number;
  treasure: boolean;
  boss: boolean;
}

/** Distance d'accostage autour du point de port. */
export const DOCK_RANGE = 200;

/**
 * Logique de partie, sans DOM : relie le profil sauvegardé à la simulation d'une sortie en mer.
 * L'interface et les robots de test pilotent la même classe.
 */
export class Session {
  profile: Profile;
  world: World | null = null;
  phase: Phase = 'port';
  duel: Duel | null = null;
  duelTargetId = 0;
  lastDuel: DuelResult | null = null;
  toasts: Toast[] = [];
  /** Résultat du dernier capitaine vaincu (pour l'écran dédié). */
  bossOutcome: 'suite' | 'fin' | null = null;
  private seed: number;
  private sorties = 0;
  onSave: (p: Profile) => void = () => undefined;

  constructor(profile: Profile, seed = 1) {
    this.profile = profile;
    this.seed = seed;
  }

  get sea(): SeaDef {
    return seaById(this.profile.sea);
  }

  get player(): Ship | null {
    return this.world ? playerOf(this.world) : null;
  }

  save(): void {
    this.onSave(this.profile);
  }

  toast(text: string, kind: Toast['kind'] = 'info'): void {
    this.toasts.push({ text, kind });
    if (this.toasts.length > 6) this.toasts.shift();
  }

  /** Choisit la mer (déjà débloquée) où l'on mouille. */
  chooseSea(id: number): boolean {
    if (id < 1 || id > this.profile.unlocked) return false;
    this.profile.sea = id;
    this.save();
    return true;
  }

  /** Quitte le port et crée la mer. */
  setSail(): World {
    const sea = this.sea;
    this.sorties++;
    const world = createWorld(sea, sea.seed + this.seed * 101 + this.sorties * 7);
    const revealed = this.profile.revealed[String(sea.id)] ?? [];
    const found = this.profile.found[String(sea.id)] ?? [];
    for (const t of world.treasures) {
      t.revealed = revealed.includes(t.id);
      t.found = found.includes(t.id);
    }
    const heading = Math.atan2(sea.size / 2 - sea.port.y, sea.size / 2 - sea.port.x);
    addPlayer(world, this.profile.ship, sea.start.x, sea.start.y, heading);
    addForts(world);
    if (this.profile.bosses.includes(sea.boss)) world.bossState = 'vaincu';
    this.world = world;
    this.phase = 'mer';
    this.duel = null;
    if (bossReady(this.profile, sea.id)) this.summonBoss();
    return world;
  }

  private summonBoss(): void {
    if (!this.world || this.world.bossState !== 'cache') return;
    addBoss(this.world, this.sea.boss);
    const b = BOSSES[this.sea.boss];
    this.toast(`${b.captain} est sortie de son repaire !`.replace('Hardouin le Borgne est sortie', 'Hardouin le Borgne est sorti'), 'alerte');
  }

  /** Copie l'état du navire (coque, voiles, équipage) dans le profil. */
  syncShip(): void {
    const p = this.player;
    if (!p) return;
    this.profile.ship.hull = Math.max(1, p.hull);
    this.profile.ship.sails = p.sails;
    this.profile.ship.crew = Math.max(1, Math.round(p.crew));
  }

  canDock(): boolean {
    const p = this.player;
    return !!p && this.phase === 'mer' && p.sinking < 0 && dist(p, this.sea.port) < DOCK_RANGE;
  }

  dock(): boolean {
    if (!this.canDock()) return false;
    this.syncShip();
    this.world = null;
    this.phase = 'port';
    this.save();
    return true;
  }

  boardTarget(): Ship | null {
    const w = this.world;
    const p = this.player;
    if (!w || !p || this.phase !== 'mer') return null;
    return boardTarget(w, p);
  }

  startBoarding(): boolean {
    const target = this.boardTarget();
    const p = this.player;
    if (!target || !p || !this.world) return false;
    this.duel = startDuel(p, target, this.world.rng);
    this.duelTargetId = target.id;
    this.phase = 'abordage';
    return true;
  }

  duelMove(move: Move): Duel | null {
    if (!this.duel || !this.world || this.phase !== 'abordage') return null;
    playRound(this.duel, move, this.world.rng);
    if (this.duel.over) this.resolveDuel();
    return this.duel;
  }

  private resolveDuel(): void {
    const w = this.world;
    const duel = this.duel;
    const p = this.player;
    const target = w?.ships.find((s) => s.id === this.duelTargetId);
    if (!w || !duel || !p || !target) {
      this.phase = 'mer';
      return;
    }
    const prof = this.profile;
    p.crew = Math.max(2, duel.playerCrew);
    if (duel.won) {
      const gold = Math.round(target.gold * 1.3);
      const lost = addLoot(prof, gold, target.cargo);
      const room = statsOf(prof).crewMax - Math.round(p.crew);
      const recruits = Math.max(0, Math.min(room, Math.floor(duel.enemyStart * 0.2)));
      p.crew += recruits;
      prof.stats.captured++;
      prof.stats.duelsWon++;
      w.captured++;
      w.ships = w.ships.filter((s) => s.id !== target.id);
      let treasure = false;
      if (target.kind === 'marchand' || target.kind === 'corsaire') treasure = this.revealTreasure();
      const boss = target.kind === 'boss';
      if (target.kind === 'marchand' || target.kind === 'garde' || target.kind === 'corsaire') addRenown(prof, this.sea.id, ENEMIES[target.kind].renown + 1);
      this.lastDuel = { won: true, gold, recruits, treasure, boss };
      this.toast(`Navire capturé : +${gold} couronnes`, 'or');
      if (lost > 0) this.toast(`Cale pleine : ${lost} caisses laissées à la mer`, 'alerte');
      if (boss) this.winBoss(target);
      else this.phase = 'mer';
    } else {
      target.crew = Math.max(1, duel.enemyCrew);
      prof.stats.duelsLost++;
      w.boardCooldown = 8;
      this.lastDuel = { won: false, gold: 0, recruits: 0, treasure: false, boss: target.kind === 'boss' };
      this.toast('Abordage repoussé ! On décroche…', 'alerte');
      this.phase = 'mer';
    }
    this.duel = null;
    this.syncShip();
  }

  private revealTreasure(): boolean {
    const w = this.world;
    if (!w) return false;
    const t = w.treasures.find((x) => !x.revealed && !x.found);
    if (!t) return false;
    t.revealed = true;
    const k = String(this.sea.id);
    this.profile.revealed[k] = [...(this.profile.revealed[k] ?? []), t.id];
    this.toast('Carte au trésor trouvée ! Un X est apparu sur la carte.', 'gloire');
    return true;
  }

  private winBoss(ship: Ship): void {
    if (!ship.boss || !this.world) return;
    this.world.bossState = 'vaincu';
    addRenown(this.profile, this.sea.id, 5);
    this.bossOutcome = defeatBoss(this.profile, ship.boss);
    this.phase = 'capitaine';
    this.syncShip();
    this.save();
  }

  /** Reprend la navigation après l'écran du capitaine vaincu. */
  continueAfterBoss(): void {
    if (this.phase !== 'capitaine') return;
    if (this.bossOutcome === 'fin') {
      this.phase = 'fin';
      this.profile.endingSeen = true;
      this.save();
      return;
    }
    this.phase = 'mer';
  }

  /** Retour direct au port (après la victoire sur un capitaine, ou en quittant la partie). */
  returnToPort(): void {
    if (this.phase === 'fin') return;
    this.syncShip();
    this.world = null;
    this.duel = null;
    this.phase = 'port';
    this.save();
  }

  /** Après un naufrage : retour au port avec les pénalités. */
  recoverFromWreck(): { goldLost: number } {
    const r = wreck(this.profile);
    this.world = null;
    this.phase = 'port';
    this.save();
    return r;
  }

  /** Avance la partie d'une image ; retourne les évènements produits. */
  tick(controls: Controls | null): GameEvent[] {
    const w = this.world;
    if (!w || this.phase !== 'mer') return [];
    const before = w.renownGained;
    step(w, controls);
    this.profile.stats.frames++;
    const events = w.events;
    w.events = [];
    if (w.renownGained > before) addRenown(this.profile, this.sea.id, w.renownGained - before);
    for (const e of events) this.handle(e, w);
    if (w.loot.gold > 0 || Object.values(w.loot.cargo).some((n) => n > 0)) {
      const lost = addLoot(this.profile, w.loot.gold, w.loot.cargo);
      if (lost > 0) this.toast(`Cale pleine : ${lost} caisses perdues`, 'alerte');
      w.loot = { gold: 0, cargo: { sel: 0, rhum: 0, epices: 0, soie: 0 } };
    }
    if (w.bossState === 'cache' && bossReady(this.profile, this.sea.id)) this.summonBoss();
    const p = this.player;
    if (p && p.sinking === 0 && this.phase === 'mer') this.phase = 'naufrage';
    return events;
  }

  private handle(e: GameEvent, w: World): void {
    const prof = this.profile;
    const p = this.player;
    switch (e.t) {
      case 'tir':
        if (p && e.ship === p.id) prof.stats.shots++;
        break;
      case 'coule':
        if (e.team === 'ennemi' && e.kind !== 'brulot') prof.stats.sunk++;
        if (e.kind === 'boss') {
          const boss = w.ships.find((s) => s.id === e.ship);
          if (boss) this.winBoss(boss);
        }
        break;
      case 'butin':
        this.toast(`Butin : +${e.gold} couronnes${e.goods > 0 ? `, ${e.goods} caisses` : ''}`, 'or');
        break;
      case 'tresor':
        prof.stats.treasures++;
        this.profile.found[String(this.sea.id)] = [...(this.profile.found[String(this.sea.id)] ?? []), ...w.treasures.filter((t) => t.found).map((t) => t.id)].filter((v, i, a) => a.indexOf(v) === i);
        this.toast(`Trésor déterré : +${e.gold} couronnes !`, 'gloire');
        break;
      case 'renfort':
        break;
      default:
        break;
    }
  }
}
