import { Rng, TAU } from '../core/math';
import type { SeaDef } from '../data/seas';
import { islandRadiusAt } from '../sim/geo';
import type { Island } from '../sim/types';
import type { Camera } from './camera';
import { makeCanvas, mix, rgba } from './canvas';

const HALO = 70;
const SCALE = 0.75;

interface Painted {
  isl: Island;
  c: HTMLCanvasElement;
  half: number;
}

function shapePath(g: CanvasRenderingContext2D, isl: Island, cx: number, cy: number, grow: number, mult = 1): void {
  g.beginPath();
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const r = islandRadiusAt(isl, a) * mult + grow;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function palm(g: CanvasRenderingContext2D, x: number, y: number, s: number, leaf: string, rng: Rng): void {
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.beginPath();
  g.ellipse(x + s * 0.5, y + s * 0.5, s * 1.1, s * 0.8, 0.6, 0, TAU);
  g.fill();
  const leaves = 6 + rng.int(0, 2);
  const rot = rng.range(0, TAU);
  for (let i = 0; i < leaves; i++) {
    const a = rot + (i / leaves) * TAU;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = i % 2 === 0 ? leaf : mix(leaf, '#000000', 0.18);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(s * 0.6, -s * 0.38, s * 1.25, 0);
    g.quadraticCurveTo(s * 0.6, s * 0.3, 0, 0);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#7a5532';
  g.beginPath();
  g.arc(x, y, s * 0.16, 0, TAU);
  g.fill();
}

function rock(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, rng: Rng): void {
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(x + s * 0.25, y + s * 0.3, s, s * 0.8, 0, 0, TAU);
  g.fill();
  g.fillStyle = col;
  g.beginPath();
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const r = s * rng.range(0.7, 1.05);
    if (i === 0) g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.ellipse(x - s * 0.25, y - s * 0.3, s * 0.45, s * 0.3, -0.5, 0, TAU);
  g.fill();
}

function house(g: CanvasRenderingContext2D, x: number, y: number, w: number, hgt: number, a: number, roof: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(-w / 2 + 4, -hgt / 2 + 4, w, hgt);
  g.fillStyle = roof;
  g.fillRect(-w / 2, -hgt / 2, w, hgt);
  g.fillStyle = mix(roof, '#000000', 0.25);
  g.fillRect(-w / 2, 0, w, hgt / 2);
  g.strokeStyle = 'rgba(40,20,10,0.5)';
  g.lineWidth = 1.5;
  g.strokeRect(-w / 2, -hgt / 2, w, hgt);
  g.restore();
}

/** Peint une île une fois pour toutes dans un canevas hors écran. */
function paint(isl: Island, sea: SeaDef): Painted {
  const pal = sea.palette;
  const half = isl.r * 1.3 + HALO;
  const size = half * 2 * SCALE;
  const { c, g } = makeCanvas(size, size);
  g.scale(SCALE, SCALE);
  const cx = half;
  const cy = half;
  const rng = new Rng(isl.seed);
  // Haut-fond : dégradé du lagon vers la mer.
  const grad = g.createRadialGradient(cx, cy, isl.r * 0.8, cx, cy, isl.r * 1.25 + HALO);
  grad.addColorStop(0, rgba(pal.shallow, 0.95));
  grad.addColorStop(0.6, rgba(pal.shallow, 0.55));
  grad.addColorStop(1, rgba(pal.shallow, 0));
  g.fillStyle = grad;
  shapePath(g, isl, cx, cy, HALO);
  g.fill();
  // Écume de rivage.
  g.strokeStyle = rgba(pal.foam, 0.75);
  g.lineWidth = 5;
  shapePath(g, isl, cx, cy, 7);
  g.stroke();
  g.strokeStyle = rgba(pal.foam, 0.35);
  g.lineWidth = 2;
  g.setLineDash([10, 14]);
  shapePath(g, isl, cx, cy, 18);
  g.stroke();
  g.setLineDash([]);
  if (isl.kind === 'recif') {
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, TAU);
      const d = rng.range(0, isl.r * 0.8);
      rock(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(9, 22), pal.rock, rng);
    }
    return { isl, c, half };
  }
  // Ombre portée de la terre, puis plage.
  g.fillStyle = 'rgba(0,0,0,0.2)';
  shapePath(g, isl, cx + 6, cy + 8, 0);
  g.fill();
  g.fillStyle = pal.sand;
  shapePath(g, isl, cx, cy, 0);
  g.fill();
  g.fillStyle = mix(pal.sand, '#ffffff', 0.25);
  shapePath(g, isl, cx - 2, cy - 2, -4);
  g.fill();
  g.fillStyle = pal.sand;
  shapePath(g, isl, cx, cy, -8);
  g.fill();
  // Végétation.
  const inner = isl.kind === 'citadelle' ? 0.86 : 0.74;
  g.fillStyle = isl.kind === 'citadelle' ? pal.rock : pal.grass;
  shapePath(g, isl, cx, cy, -10, inner);
  g.fill();
  g.fillStyle = isl.kind === 'citadelle' ? mix(pal.rock, '#000000', 0.3) : pal.grassDark;
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, TAU);
    const d = rng.range(0, isl.r * 0.55);
    g.globalAlpha = 0.5;
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(8, 26), rng.range(6, 18), rng.range(0, TAU), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  if (isl.kind === 'citadelle') paintCitadel(g, cx, cy, isl.r);
  else if (isl.kind === 'port') paintPort(g, isl, sea, cx, cy, rng);
  const palms = isl.kind === 'port' ? 6 : Math.round(isl.r / 9);
  const leaf = sea.id === 4 ? '#5b4a52' : sea.id === 3 ? '#3f7a62' : '#4f9a46';
  for (let i = 0; i < palms && isl.kind !== 'citadelle'; i++) {
    const a = rng.range(0, TAU);
    const d = rng.range(isl.r * 0.15, isl.r * 0.7);
    palm(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(11, 17), leaf, rng);
  }
  for (let i = 0; i < 4; i++) {
    const a = rng.range(0, TAU);
    const d = isl.r * rng.range(0.85, 1);
    rock(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(6, 12), pal.rock, rng);
  }
  return { isl, c, half };
}

function paintPort(g: CanvasRenderingContext2D, isl: Island, sea: SeaDef, cx: number, cy: number, rng: Rng): void {
  const toPort = Math.atan2(sea.port.y - isl.y, sea.port.x - isl.x);
  const edge = islandRadiusAt(isl, toPort);
  // Pontons de bois vers le point d'accostage.
  for (const off of [-0.32, 0, 0.32]) {
    const a = toPort + off;
    const x0 = cx + Math.cos(a) * (edge - 20);
    const y0 = cy + Math.sin(a) * (edge - 20);
    g.save();
    g.translate(x0, y0);
    g.rotate(toPort);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(4, -6, 92, 16);
    g.fillStyle = '#8a5a34';
    g.fillRect(0, -8, 92, 16);
    g.strokeStyle = '#5e3b20';
    g.lineWidth = 1;
    for (let k = 6; k < 92; k += 7) {
      g.beginPath();
      g.moveTo(k, -8);
      g.lineTo(k, 8);
      g.stroke();
    }
    g.restore();
  }
  const roofs = ['#b5523a', '#c9733e', '#8e3d33', '#d4a24c', '#6f8fa3'];
  for (let i = 0; i < 14; i++) {
    const a = toPort + rng.range(-1.3, 1.3);
    const d = edge * rng.range(0.25, 0.72);
    house(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(18, 28), rng.range(14, 20), a + rng.range(-0.3, 0.3), rng.pick(roofs));
  }
  // Phare.
  const la = toPort + 1.1;
  const lx = cx + Math.cos(la) * edge * 0.82;
  const ly = cy + Math.sin(la) * edge * 0.82;
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.arc(lx + 5, ly + 6, 13, 0, TAU);
  g.fill();
  g.fillStyle = '#f2ead8';
  g.beginPath();
  g.arc(lx, ly, 12, 0, TAU);
  g.fill();
  g.fillStyle = '#c2402e';
  g.beginPath();
  g.arc(lx, ly, 7, 0, TAU);
  g.fill();
  g.fillStyle = '#ffe9a6';
  g.beginPath();
  g.arc(lx, ly, 3.5, 0, TAU);
  g.fill();
}

function paintCitadel(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(cx - r * 0.55 + 8, cy - r * 0.55 + 10, r * 1.1, r * 1.1);
  g.fillStyle = '#231b26';
  g.fillRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1);
  g.strokeStyle = '#4a3a52';
  g.lineWidth = 6;
  g.strokeRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const x = cx + dx * r * 0.55;
    const y = cy + dy * r * 0.55;
    g.fillStyle = '#1a141c';
    g.beginPath();
    g.arc(x, y, r * 0.16, 0, TAU);
    g.fill();
    g.fillStyle = '#ff8a3d';
    g.beginPath();
    g.arc(x, y, r * 0.05, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#e6b04a';
  g.beginPath();
  g.arc(cx, cy, r * 0.12, 0, TAU);
  g.fill();
}

/** Couche des îles : peintes à la demande, dessinées si visibles. */
export class IslandLayer {
  private painted: Painted[];

  constructor(islands: Island[], sea: SeaDef) {
    this.painted = islands.map((i) => paint(i, sea));
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const v = cam.view(60);
    for (const p of this.painted) {
      const { isl, half } = p;
      if (isl.x + half < v.x0 || isl.x - half > v.x1 || isl.y + half < v.y0 || isl.y - half > v.y1) continue;
      ctx.drawImage(p.c, isl.x - half, isl.y - half, half * 2, half * 2);
    }
  }
}
