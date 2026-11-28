import type { Rng } from '../core/math';
import type { DuelStyle } from '../data/enemies';
import type { Ship, World } from './types';
import { dist } from '../core/math';

/** Les trois coups du duel d'abordage. Charge > Feinte > Riposte > Charge. */
export type Move = 'charge' | 'feinte' | 'riposte';
export const MOVES: readonly Move[] = ['charge', 'feinte', 'riposte'];

export const MOVE_NAMES: Record<Move, string> = { charge: 'Charge', feinte: 'Feinte', riposte: 'Riposte' };

const BEATS: Record<Move, Move> = { charge: 'feinte', feinte: 'riposte', riposte: 'charge' };

export function outcome(a: Move, b: Move): 1 | 0 | -1 {
  if (a === b) return 0;
  return BEATS[a] === b ? 1 : -1;
}

export const MAX_ROUNDS = 5;

export interface Duel {
  playerCrew: number;
  enemyCrew: number;
  playerStart: number;
  enemyStart: number;
  playerMult: number;
  enemyMult: number;
  round: number;
  style: DuelStyle;
  /** Coup déjà choisi par l'adversaire pour la manche en cours. */
  pending: Move;
  /** Indice montré au joueur (peut mentir). */
  hint: Move;
  log: Array<{ player: Move; enemy: Move; result: 1 | 0 | -1; playerLoss: number; enemyLoss: number }>;
  over: boolean;
  won: boolean;
}

/** Tire un coup selon les tendances du capitaine, en évitant de trop se répéter. */
export function pickMove(style: DuelStyle, rng: Rng, last?: Move): Move {
  const w: Record<Move, number> = { charge: style.charge, feinte: style.feinte, riposte: style.riposte };
  if (last) w[last] *= 0.6;
  const total = w.charge + w.feinte + w.riposte;
  let r = rng.range(0, total);
  for (const m of MOVES) {
    r -= w[m];
    if (r <= 0) return m;
  }
  return 'riposte';
}

/** L'indice dit vrai deux fois sur trois. */
function makeHint(real: Move, rng: Rng): Move {
  return rng.chance(0.67) ? real : rng.pick(MOVES.filter((m) => m !== real));
}

export function startDuel(player: Ship, enemy: Ship, rng: Rng): Duel {
  const pending = pickMove(enemy.style, rng);
  return {
    playerCrew: Math.round(player.crew),
    enemyCrew: Math.max(1, Math.round(enemy.crew)),
    playerStart: Math.round(player.crew),
    enemyStart: Math.max(1, Math.round(enemy.crew)),
    playerMult: player.stats.board,
    enemyMult: enemy.stats.board,
    round: 1,
    style: enemy.style,
    pending,
    hint: makeHint(pending, rng),
    log: [],
    over: false,
    won: false,
  };
}

/** Pertes infligées par le vainqueur d'une manche. */
export const lossFor = (winnerCrew: number, mult: number): number => Math.ceil(5 + winnerCrew * 0.3 * mult);

/** Joue une manche. */
export function playRound(duel: Duel, move: Move, rng: Rng): Duel {
  if (duel.over) return duel;
  const enemy = duel.pending;
  const result = outcome(move, enemy);
  let playerLoss = 0;
  let enemyLoss = 0;
  if (result === 1) enemyLoss = lossFor(duel.playerCrew, duel.playerMult);
  else if (result === -1) playerLoss = lossFor(duel.enemyCrew, duel.enemyMult);
  else {
    enemyLoss = Math.ceil(2 + duel.playerCrew * 0.08 * duel.playerMult);
    playerLoss = Math.ceil(2 + duel.enemyCrew * 0.08 * duel.enemyMult);
  }
  duel.playerCrew = Math.max(0, duel.playerCrew - playerLoss);
  duel.enemyCrew = Math.max(0, duel.enemyCrew - enemyLoss);
  duel.log.push({ player: move, enemy, result, playerLoss, enemyLoss });
  if (duel.enemyCrew <= 0 || duel.playerCrew <= 0 || duel.round >= MAX_ROUNDS) {
    duel.over = true;
    duel.won = duel.enemyCrew <= 0 ? true : duel.playerCrew <= 0 ? false : duel.playerCrew / duel.playerStart >= duel.enemyCrew / duel.enemyStart;
    return duel;
  }
  duel.round++;
  duel.pending = pickMove(duel.style, rng, enemy);
  duel.hint = makeHint(duel.pending, rng);
  return duel;
}

/** Distance maximale d'abordage (bord à bord). */
export const BOARD_RANGE = 70;

/** Un navire ennemi est-il prêt à être abordé ? */
export function isBoardable(enemy: Ship): boolean {
  if (enemy.team !== 'ennemi' || enemy.sinking >= 0 || enemy.kind === 'fort' || enemy.kind === 'brulot') return false;
  const s = enemy.stats;
  return enemy.hull <= s.hullMax * 0.35 || enemy.crew <= s.crewMax * 0.35 || enemy.sails <= s.sailsMax * 0.25;
}

/** Cible d'abordage à portée du joueur, s'il y en a une. */
export function boardTarget(world: World, player: Ship): Ship | null {
  if (world.boardCooldown > 0 || player.sinking >= 0 || player.crew < 4) return null;
  let best: Ship | null = null;
  let bd = Infinity;
  for (const s of world.ships) {
    if (!isBoardable(s)) continue;
    const d = dist(s, player) - (s.stats.length + player.stats.length) * 0.25;
    if (d < BOARD_RANGE && d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
