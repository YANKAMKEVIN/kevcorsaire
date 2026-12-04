/**
 * Carte marine : géométrie pure (caps, aires de vent, tracé d'une route) et décor de vélin commun
 * (lignes de rhumb rayonnant d'une rose, comme sur les portulans).
 */

export interface Point {
  x: number;
  y: number;
}

const AIRES = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'] as const;

/** Cap (en degrés, 0 = nord, sens horaire) pour aller de a à b sur une carte (y vers le bas). */
export function cap(a: Point, b: Point): number {
  const deg = (Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** L'aire de vent (sur 16) la plus proche d'un cap : « NE », « OSO »… */
export function aire(deg: number): string {
  const i = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return AIRES[i] ?? 'N';
}

/** Route tracée à la plume entre deux points : une courbe douce qui s'écarte d'un côté du droit chemin. */
export function tracerCap(a: Point, b: Point, bombe = 0.18): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const cx = mx - dy * bombe;
  const cy = my + dx * bombe;
  const f = (n: number): string => (Math.round(n * 10) / 10).toString();
  return `M${f(a.x)} ${f(a.y)}Q${f(cx)} ${f(cy)} ${f(b.x)} ${f(b.y)}`;
}

/** Lignes de rhumb (16 rayons) partant d'un point, dans un viewBox w × h. */
export function lignesDeRhumb(o: Point, w: number, h: number): string {
  const r = Math.hypot(w, h);
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    d += `M${o.x} ${o.y}L${(o.x + Math.cos(a) * r).toFixed(1)} ${(o.y + Math.sin(a) * r).toFixed(1)}`;
  }
  return `<path d="${d}" class="rhumb"/>`;
}

/**
 * Une île esquissée à la plume : contour irrégulier (bruit déterministe tiré de `graine`), lissé en
 * courbes, en coordonnées de carte.
 */
export function ile(cx: number, cy: number, r: number, graine: number, n = 14): string {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.22 * Math.sin(a * 3 + graine) + 0.12 * Math.sin(a * 5 + graine * 2.3) + 0.08 * Math.cos(a * 7 + graine * 0.7);
    pts.push({ x: cx + Math.cos(a) * r * k * 1.25, y: cy + Math.sin(a) * r * k * 0.85 });
  }
  const f = (v: number): string => (Math.round(v * 10) / 10).toString();
  const mid = (p: Point, q: Point): Point => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const last = pts[n - 1] as Point;
  const first = pts[0] as Point;
  const m0 = mid(last, first);
  let d = `M${f(m0.x)} ${f(m0.y)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i] as Point;
    const m = mid(p, pts[(i + 1) % n] as Point);
    d += `Q${f(p.x)} ${f(p.y)} ${f(m.x)} ${f(m.y)}`;
  }
  return `${d}Z`;
}

/** Côtes de la carte : chaque île avec son trait de rivage doublé (pointillés au large). */
export function cotes(iles: ReadonlyArray<readonly [number, number, number, number]>): string {
  return iles.map(([x, y, r, g]) => `<path d="${ile(x, y, r * 1.45, g)}" class="rivage"/><path d="${ile(x, y, r, g)}" class="cote"/>`).join('');
}
