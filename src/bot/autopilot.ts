import { angleDiff, dist } from '../core/math';
import type { Session } from '../game/session';
import { cargoCount } from '../data/goods';
import { BUYABLE } from '../data/ships';
import { UPGRADE_ORDER } from '../data/upgrades';
import { LAIR_RADIUS } from '../sim/ai';
import { statsOf } from '../meta/port';
import type { Move } from '../sim/duel';
import { MOVES, outcome } from '../sim/duel';
import { canFire, inArc } from '../sim/cannon';
import { bestSide, broadsideHeading, chooseHeading, rudderTo } from '../sim/pilot';
import type { Controls, Ship, Side, World } from '../sim/types';

/**
 * Pilote automatique du joueur : utilisé par les tests (campagne complète)
 * et par le mode démonstration. Il ne triche pas : il envoie des commandes comme un joueur.
 */
export class Autopilot {
  private side: Side = 'tribord';
  private want = 0;
  private timer = 0;
  private wanderX = 0;
  private wanderY = 0;
  mode: 'chasse' | 'port' | 'errance' = 'errance';
  /** Forcer l'attaque du capitaine même si le navire semble trop faible. */
  brave = false;

  /** Le navire est-il assez solide pour provoquer le capitaine de cette mer ? */
  readyForBoss(session: Session): boolean {
    if (this.brave) return true;
    const p = session.profile;
    const idx = BUYABLE.indexOf(p.ship.cls);
    const ups = UPGRADE_ORDER.reduce((s, u) => s + p.ship.upgrades[u], 0);
    const need: ReadonlyArray<readonly [number, number]> = [[0, 2], [1, 6], [2, 7], [3, 10]];
    const [cls, up] = need[p.sea - 1] ?? [3, 12];
    return idx >= cls && ups >= up;
  }

  /** Choisit le coup qui bat l'indice affiché (l'indice dit vrai deux fois sur trois). */
  static duelMove(hint: Move): Move {
    return MOVES.find((m) => outcome(m, hint) === 1) ?? 'charge';
  }

  private pickTarget(world: World, me: Ship, boss: boolean): Ship | null {
    let best: Ship | null = null;
    let bd = Infinity;
    for (const s of world.ships) {
      if (s.team !== 'ennemi' || s.sinking >= 0 || s.kind === 'fort') continue;
      if (s.kind === 'boss' && !boss && s.ai?.mode !== 'chasse') continue;
      if (!boss && s.kind !== 'boss' && dist(s, world.sea.lair) < LAIR_RADIUS + 100) continue;
      const d = dist(s, me) - (s.kind === 'boss' ? 2000 : 0) - (s.kind === 'brulot' ? 400 : 0);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best && dist(best, me) < 1600 ? best : best?.kind === 'boss' ? best : null;
  }

  /** L'abordage est-il raisonnable (équipage suffisant) ? */
  static shouldBoard(session: Session): boolean {
    const me = session.player;
    const t = session.boardTarget();
    return !!me && !!t && me.crew >= Math.min(12, t.crew * 0.5);
  }

  /** Doit-on rentrer au port ? */
  wantsPort(session: Session): boolean {
    const me = session.player;
    if (!me) return false;
    const s = statsOf(session.profile);
    const hurt = me.hull < s.hullMax * 0.45 || me.crew < s.crewMax * 0.3;
    const world = session.world;
    // Trop de chasseurs à la fois : on décroche.
    const hunters = world ? world.ships.filter((x) => x.team === 'ennemi' && x.sinking < 0 && x.ai?.mode === 'chasse' && dist(x, me) < 650).length : 0;
    if (hunters >= 3 || (hunters >= 2 && me.hull < s.hullMax * 0.7)) return true;
    const full = cargoCount(session.profile.cargo) >= s.cargo && session.world?.bossState !== 'actif';
    return hurt || full;
  }

  controls(session: Session): Controls {
    const world = session.world;
    const me = session.player;
    if (!world || !me) return { rudder: 0, sail: 0, fire: null };
    this.timer -= 1 / 60;
    let fire: Controls['fire'] = null;
    let sail = 2;
    const ready = this.readyForBoss(session);
    const target = this.pickTarget(world, me, ready);
    // Évite les fortins.
    const fort = world.ships.find((s) => s.kind === 'fort' && s.sinking < 0 && dist(s, me) < 480);
    if (this.timer <= 0) {
      this.timer = 0.2;
      if (this.wantsPort(session)) {
        this.mode = 'port';
        const port = session.sea.port;
        this.want = chooseHeading(me, world, Math.atan2(port.y - me.y, port.x - me.x));
      } else if (target) {
        this.mode = 'chasse';
        const d = dist(me, target);
        if (Math.abs(angleDiff(me.heading, this.want)) < 0.5 || d > 500) this.side = bestSide(me, target);
        const strongEnough = me.crew >= Math.min(12, target.crew * 0.5);
        const boardable = strongEnough && target.kind !== 'brulot' && (session.boardTarget() !== null || target.hull < target.stats.hullMax * 0.35);
        const fleeing = target.ai?.mode === 'fuite';
        const desired = boardable ? Math.atan2(target.y - me.y, target.x - me.x) : broadsideHeading(me, target, fleeing ? 130 : 220, this.side);
        this.want = chooseHeading(me, world, desired, 0.6);
      } else {
        this.mode = 'errance';
        if (dist(me, { x: this.wanderX, y: this.wanderY }) < 200 || this.wanderX === 0) {
          const s = world.sea.size;
          this.wanderX = world.rng.range(s * 0.2, s * 0.8);
          this.wanderY = world.rng.range(s * 0.2, s * 0.8);
        }
        this.want = chooseHeading(me, world, Math.atan2(this.wanderY - me.y, this.wanderX - me.x));
        if (!ready && dist({ x: this.wanderX, y: this.wanderY }, world.sea.lair) < LAIR_RADIUS + 200) this.wanderX = 0;
      }
      if (fort && this.mode !== 'port') this.want = chooseHeading(me, world, Math.atan2(me.y - fort.y, me.x - fort.x));
    }
    if (target && this.mode === 'chasse') {
      if (dist(me, target) < 260 && target.ai?.mode !== 'fuite') sail = 1;
      for (const side of ['babord', 'tribord'] as const) if (canFire(me, side) && inArc(me, target, side, 0.18)) fire = fire ? 'deux' : side;
    }
    if (fort) for (const side of ['babord', 'tribord'] as const) if (canFire(me, side) && inArc(me, fort, side, 0.15)) fire = fire ? 'deux' : side;
    return { rudder: rudderTo(me, this.want), sail, fire };
  }
}
