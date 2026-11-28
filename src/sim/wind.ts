import { angleDiff, clamp, lerp } from '../core/math';
import type { Wind, World } from './types';

/**
 * Polaire de vitesse : efficacité selon l'angle entre le cap et la direction où souffle le vent.
 * 0° = vent arrière, 90° = vent de travers (le plus rapide), 180° = face au vent (vent debout).
 */
const POLAR: ReadonlyArray<readonly [number, number]> = [
  [0, 0.74],
  [30, 0.86],
  [60, 0.98],
  [90, 1],
  [115, 0.86],
  [135, 0.56],
  [150, 0.26],
  [165, 0.1],
  [180, 0.07],
];

/** Efficacité (0..1) d'un cap donné face au vent. */
export function sailEfficiency(heading: number, wind: Wind): number {
  const deg = (Math.abs(angleDiff(wind.angle, heading)) * 180) / Math.PI;
  for (let i = 1; i < POLAR.length; i++) {
    const [d1, e1] = POLAR[i] as readonly [number, number];
    const [d0, e0] = POLAR[i - 1] as readonly [number, number];
    if (deg <= d1) return lerp(e0, e1, (deg - d0) / (d1 - d0));
  }
  return POLAR[POLAR.length - 1]?.[1] ?? 0;
}

/** Nom de l'allure (affiché dans le HUD). */
export function pointOfSail(heading: number, wind: Wind): string {
  const deg = (Math.abs(angleDiff(wind.angle, heading)) * 180) / Math.PI;
  if (deg < 25) return 'Vent arrière';
  if (deg < 70) return 'Grand largue';
  if (deg < 110) return 'Vent de travers';
  if (deg < 145) return 'Près';
  return 'Vent debout';
}

/** Fait tourner doucement le vent autour de la direction de base de la mer. */
export function updateWind(world: World, dt: number): void {
  const { sea } = world;
  const t = world.time;
  const drift = Math.sin(t * 0.021) * 0.7 + Math.sin(t * 0.053 + 1.3) * 0.3;
  world.wind.angle = sea.windBase + drift * sea.windDrift;
  const gust = sea.hazard === 'tempete' ? 0.18 : 0.08;
  const target = 1 + Math.sin(t * 0.17) * gust + Math.sin(t * 0.41 + 2) * gust * 0.5;
  world.wind.strength = clamp(lerp(world.wind.strength, target, dt), 0.75, 1.3);
}
