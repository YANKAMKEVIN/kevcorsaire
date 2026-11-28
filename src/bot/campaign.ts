import { Session } from '../game/session';
import { BUYABLE } from '../data/ships';
import { UPGRADE_ORDER } from '../data/upgrades';
import { buyShip, buyUpgrade, recruit, repair, sellAll, shipCost, upgradeCost } from '../meta/port';
import { defaultProfile } from '../save/save';
import type { Profile } from '../save/schema';
import { Autopilot } from './autopilot';

export interface CampaignReport {
  finished: boolean;
  frames: number;
  sorties: number;
  wrecks: number;
  bosses: string[];
  gold: number;
  ship: string;
  log: string[];
}

/** Dépenses au port : vendre, réparer, recruter, puis améliorer ou changer de navire. */
export function shopAtPort(p: Profile): void {
  sellAll(p);
  const idx = BUYABLE.indexOf(p.ship.cls);
  const next = BUYABLE[idx + 1];
  if (next && p.gold >= shipCost(p, next)) buyShip(p, next);
  repair(p);
  recruit(p);
  for (let guard = 0; guard < 12; guard++) {
    const options = UPGRADE_ORDER.map((u) => ({ u, c: upgradeCost(p, u) })).filter((o): o is { u: typeof o.u; c: number } => o.c !== null);
    options.sort((a, b) => a.c - b.c);
    const cheapest = options[0];
    const nextShipCost = next ? shipCost(p, next) : Infinity;
    if (!cheapest || p.gold < cheapest.c + 150 || (p.gold < nextShipCost && nextShipCost - p.gold < 1200)) break;
    buyUpgrade(p, cheapest.u);
  }
  repair(p);
}

/** Joue la campagne entière avec le pilote automatique, sans rendu. */
export function playCampaign(seed = 1, maxFrames = 60 * 60 * 360, profile: Profile = defaultProfile(), verbose = false): CampaignReport {
  const session = new Session(profile, seed);
  const pilot = new Autopilot();
  const log: string[] = [];
  let sorties = 0;
  let frames = 0;
  let sortieFrames = 0;
  let seaSorties = 0;
  let lastSea = 0;
  while (frames < maxFrames) {
    if (session.phase === 'port') {
      shopAtPort(session.profile);
      if (session.profile.unlocked > session.profile.sea) {
        session.chooseSea(session.profile.unlocked);
        log.push(`→ mer ${session.profile.sea}`);
      }
      session.setSail();
      sorties++;
      seaSorties = session.profile.sea === lastSea ? seaSorties + 1 : 0;
      lastSea = session.profile.sea;
      pilot.brave = seaSorties > 14;
      sortieFrames = 0;
      continue;
    }
    if (session.phase === 'abordage' && session.duel) {
      session.duelMove(Autopilot.duelMove(session.duel.hint));
      continue;
    }
    if (session.phase === 'capitaine') {
      log.push(`capitaine vaincu (${session.profile.bosses.join(', ')}) à ${Math.round(frames / 3600)} min`);
      session.continueAfterBoss();
      session.returnToPort();
      continue;
    }
    if (session.phase === 'fin') break;
    if (session.phase === 'naufrage') {
      log.push(`naufrage en mer ${session.profile.sea} à ${Math.round(frames / 3600)} min (${session.profile.ship.cls}, or ${session.profile.gold}) près de ${session.world?.ships.filter((x) => x.team === 'ennemi' && session.player && Math.hypot(x.x - session.player.x, x.y - session.player.y) < 700).map((x) => x.kind).join('+')}`);
      session.recoverFromWreck();
      continue;
    }
    if (session.canDock() && (pilot.wantsPort(session) || sortieFrames > 60 * 60 * 6) && sortieFrames > 120) {
      if (verbose) log.push(`port: ${Math.round(sortieFrames / 60)}s, or ${session.profile.gold}, coque ${Math.round(session.player?.hull ?? 0)}, renommée ${JSON.stringify(session.profile.renown)}, équipage ${Math.round(session.player?.crew ?? 0)}, cale ${JSON.stringify(session.profile.cargo)}, coulés ${session.profile.stats.sunk}, pris ${session.profile.stats.captured}, ${session.profile.ship.cls}`);
      session.dock();
      continue;
    }
    if (Autopilot.shouldBoard(session)) {
      session.startBoarding();
      continue;
    }
    session.tick(pilot.controls(session));
    frames++;
    sortieFrames++;
  }
  return {
    finished: session.phase === 'fin',
    frames,
    sorties,
    wrecks: session.profile.stats.wrecks,
    bosses: [...session.profile.bosses],
    gold: session.profile.gold,
    ship: session.profile.ship.cls,
    log,
  };
}
