import { TAU, clamp, dist } from '../core/math';
import { AMMO } from '../data/ammo';
import { sideAngle, shipRange } from '../sim/cannon';
import { isBoardable } from '../sim/duel';
import type { GameEvent, Ship, World } from '../sim/types';
import { Camera } from './camera';
import { rgba } from './canvas';
import { drawIndicators, drawOverlays } from './overlays';
import { IslandLayer } from './islands';
import { Particles } from './particles';
import { SeaLayer } from './sea';
import { drawShip, drawShipBars } from './ships';

export interface RenderOptions {
  aimHelp: boolean;
  shake: boolean;
}

/** Rendu Canvas 2D de la mer, des îles, des navires et des effets. */
export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  readonly cam = new Camera();
  readonly fx = new Particles();
  private sea: SeaLayer | null = null;
  private islands: IslandLayer | null = null;
  private worldRef: World | null = null;
  private dpr = 1;
  private maxDpr = 2;
  private slowFrames = 0;
  private wakeTimer = 0;
  /** Scène déjà dessinée sous la fenêtre ouverte (voir doitDessiner). */
  private figee: World | null = null;
  /** Images de la scène dessinées depuis le lancement (crochet de test). */
  images = 0;

  constructor(parent: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'game';
    parent.prepend(this.canvas);
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D indisponible');
    this.ctx = ctx;
    this.resize();
  }

  /**
   * Sous une fenêtre (pause, présentation, abordage…), la simulation est arrêtée et la scène ne
   * change plus : on la dessine une fois, puis plus jusqu'à la fermeture de la fenêtre ou un
   * redimensionnement (qui efface le canevas). La redessiner à chaque image, avec le flou de la
   * fenêtre recalculé par-dessus, occupait pour rien le rendu : sur un téléphone lent (émulateur
   * logiciel de la CI, jusqu'à 9 s par image), le fil principal d'Android restait bloqué et
   * l'appli était déclarée « ne répond pas » au premier appui ou en tournant l'écran.
   */
  doitDessiner(world: World, sousFenetre: boolean): boolean {
    if (!sousFenetre) {
      this.figee = null;
      return true;
    }
    if (this.figee === world) return false;
    this.figee = world;
    return true;
  }

  resize(): void {
    this.figee = null;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.cam.resize(w, h);
  }

  /** Qualité adaptative : si le rendu rame, on baisse la définition et les particules. */
  reportFrameTime(ms: number): void {
    if (ms > 24) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 90 && this.maxDpr > 1) {
      this.maxDpr = this.maxDpr > 1.5 ? 1.5 : 1;
      this.fx.setBudget(true);
      this.slowFrames = 0;
      this.resize();
    }
  }

  get quality(): string {
    return `dpr ${this.dpr.toFixed(2)} · ${this.fx.count} particules`;
  }

  private ensureLayers(world: World): void {
    if (this.worldRef === world) return;
    this.worldRef = world;
    this.sea = new SeaLayer(world.sea.palette, world.sea.seed);
    this.islands = new IslandLayer(world.islands, world.sea);
    const p = world.ships[0];
    if (p) this.cam.follow(p.x, p.y, p.heading, 0, 0, true);
  }

  /** Transforme les évènements de simulation en effets visuels. */
  consume(events: GameEvent[], world: World, opts: RenderOptions): void {
    const player = world.ships[0];
    for (const e of events) {
      switch (e.t) {
        case 'tir': {
          const ship = world.ships.find((s) => s.id === e.ship);
          if (!ship) break;
          const n = Math.min(e.count, 10);
          for (let i = 0; i < n; i++) {
            const t = n === 1 ? 0 : i / (n - 1) - 0.5;
            const along = ship.fixed ? 0 : t * ship.stats.length * 0.7;
            const x = ship.x + Math.cos(ship.heading) * along + Math.cos(e.heading) * ship.stats.beam * 0.6;
            const y = ship.y + Math.sin(ship.heading) * along + Math.sin(e.heading) * ship.stats.beam * 0.6;
            this.fx.burst('fumee', x, y, 2, 70, 1.1, 5, e.heading, 0.8);
            this.fx.burst('etincelle', x, y, 3, 160, 0.25, 2, e.heading, 0.5);
          }
          if (opts.shake && player && dist(ship, player) < 500) this.cam.addShake(ship === player ? 0.25 : 0.1);
          break;
        }
        case 'impact':
          this.fx.burst('eclat', e.x, e.y, 6, 120, 0.8, 3);
          this.fx.burst('fumee', e.x, e.y, 2, 20, 1, 5);
          if (opts.shake && player && e.ship === player.id) this.cam.addShake(0.22);
          break;
        case 'plouf':
          this.fx.add('gerbe', e.x, e.y, 0, 0, 0.7, 7);
          break;
        case 'roche':
          this.fx.burst('fumee', e.x, e.y, 2, 30, 0.8, 4);
          break;
        case 'eperon':
          this.fx.burst('eclat', e.x, e.y, 14, 160, 1, 4);
          if (opts.shake) this.cam.addShake(0.4);
          break;
        case 'explosion':
          this.fx.burst('feu', e.x, e.y, 26, 140, 0.9, 10);
          this.fx.burst('fumee', e.x, e.y, 12, 60, 2, 12);
          this.fx.burst('eclat', e.x, e.y, 14, 220, 1.1, 4);
          if (opts.shake) this.cam.addShake(0.5);
          break;
        case 'coule':
          this.fx.burst('fumee', e.x, e.y, 16, 40, 2.6, 12);
          this.fx.burst('eclat', e.x, e.y, 18, 120, 1.6, 4);
          this.fx.burst('gerbe', e.x, e.y, 6, 40, 1.2, 10);
          break;
        case 'butin':
        case 'tresor':
          this.fx.burst('etincelle', e.x, e.y, 22, 120, 0.9, 2);
          break;
        default:
          break;
      }
    }
  }

  private emit(world: World, dt: number): void {
    this.wakeTimer -= dt;
    const spawnWake = this.wakeTimer <= 0;
    if (spawnWake) this.wakeTimer = 0.05;
    for (const s of world.ships) {
      if (s.fixed) continue;
      if (spawnWake && s.speed > 15 && s.sinking < 0) {
        const back = s.stats.length * 0.48;
        const x = s.x - Math.cos(s.heading) * back;
        const y = s.y - Math.sin(s.heading) * back;
        this.fx.add('sillage', x, y, 0, 0, 1.6, s.stats.beam * 0.22 * (0.5 + s.speed / 200));
        const bx = s.x + Math.cos(s.heading) * s.stats.length * 0.45;
        const by = s.y + Math.sin(s.heading) * s.stats.length * 0.45;
        const n = s.heading + Math.PI / 2;
        this.fx.add('sillage', bx + Math.cos(n) * 5, by + Math.sin(n) * 5, Math.cos(n) * s.speed * 0.15, Math.sin(n) * s.speed * 0.15, 0.8, 2.5);
        this.fx.add('sillage', bx - Math.cos(n) * 5, by - Math.sin(n) * 5, -Math.cos(n) * s.speed * 0.15, -Math.sin(n) * s.speed * 0.15, 0.8, 2.5);
      }
      const hurt = s.hull / s.stats.hullMax;
      if ((s.fire > 0 || s.kind === 'brulot') && Math.random() < dt * 30) this.fx.burst('feu', s.x, s.y, 1, 30, 0.6, 6);
      if (hurt < 0.5 && s.sinking < 0 && Math.random() < dt * (1 - hurt) * 8) this.fx.add('fumee', s.x + (Math.random() - 0.5) * s.stats.length * 0.4, s.y, 0, 0, 2, 5);
    }
  }

  render(world: World, dt: number, opts: RenderOptions): void {
    this.images++;
    this.ensureLayers(world);
    const ctx = this.ctx;
    const player = world.ships[0] && world.ships[0].kind === 'joueur' ? world.ships[0] : null;
    if (player) this.cam.follow(player.x, player.y, player.heading, player.speed, dt);
    this.emit(world, dt);
    this.fx.update(dt, Math.cos(world.wind.angle), Math.sin(world.wind.angle));
    this.cam.apply(ctx, this.dpr);
    this.sea?.draw(ctx, this.cam, world.time, world.wind.angle);
    this.sea?.drawBounds(ctx, world.sea.size);
    this.drawHazardsBelow(ctx, world);
    this.islands?.draw(ctx, this.cam);
    this.drawPort(ctx, world);
    this.fx.drawLow(ctx, world.sea.palette.foam);
    this.drawPickups(ctx, world);
    if (player && opts.aimHelp && player.sinking < 0) this.drawArcs(ctx, player);
    for (const b of world.balls) {
      const h = Math.sin((1 - b.life / b.maxLife) * Math.PI) * 10;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(b.x + h * 0.4, b.y + h * 0.6, 2.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = b.ammo === 'mitraille' ? '#3a3a3a' : '#151515';
      ctx.beginPath();
      ctx.arc(b.x, b.y - h * 0.3, b.ammo === 'mitraille' ? 2 : 3, 0, TAU);
      ctx.fill();
    }
    const v = this.cam.view(160);
    for (let i = world.ships.length - 1; i >= 0; i--) {
      const s = world.ships[i] as Ship;
      if (s.x < v.x0 || s.x > v.x1 || s.y < v.y0 || s.y > v.y1) continue;
      drawShip(ctx, s, world.wind, world.time);
    }
    this.fx.drawHigh(ctx);
    for (const s of world.ships) drawShipBars(ctx, s, !!player && isBoardable(s) && dist(s, player) < 420);
    drawOverlays(ctx, this.cam, world, this.dpr, this.fx, dt);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (player) drawIndicators(ctx, this.cam, world, player);
  }

  private drawArcs(ctx: CanvasRenderingContext2D, p: Ship): void {
    const range = shipRange(p);
    for (const side of ['babord', 'tribord'] as const) {
      const a = sideAngle(p, side);
      const ready = p.reload[side] <= 0;
      const prog = ready ? 1 : 1 - p.reload[side] / (p.stats.reload * AMMO[p.ammo].reload);
      ctx.fillStyle = ready ? 'rgba(255, 213, 107, 0.07)' : 'rgba(255, 255, 255, 0.025)';
      ctx.beginPath();
      const half = p.stats.length * 0.35;
      const c = Math.cos(p.heading);
      const s = Math.sin(p.heading);
      ctx.moveTo(p.x + c * half, p.y + s * half);
      ctx.arc(p.x, p.y, range, a - 0.3, a + 0.3);
      ctx.lineTo(p.x - c * half, p.y - s * half);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ready ? 'rgba(255, 213, 107, 0.45)' : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, range, a - 0.3, a - 0.3 + 0.6 * clamp(prog, 0, 1));
      ctx.stroke();
    }
  }

  private drawPort(ctx: CanvasRenderingContext2D, world: World): void {
    const { port } = world.sea;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 233, 166, 0.45)';
    ctx.setLineDash([10, 10]);
    ctx.lineDashOffset = -world.time * 12;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(port.x, port.y, 200, 0, TAU);
    ctx.stroke();
    ctx.restore();
    // Bouées.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const x = port.x + Math.cos(a) * 200;
      const y = port.y + Math.sin(a) * 200;
      ctx.fillStyle = i % 2 ? '#c8312b' : '#f6ead2';
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(world.time * 2 + i) * 1.5, 4, 0, TAU);
      ctx.fill();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D, world: World): void {
    for (const c of world.crates) {
      const bob = Math.sin(world.time * 2.4 + c.id) * 2;
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.rotate(c.id);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-7, -5, 16, 14);
      ctx.fillStyle = '#9a6a3c';
      ctx.fillRect(-8, -7, 16, 14);
      ctx.strokeStyle = '#5e3b20';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-8, -7, 16, 14);
      ctx.fillStyle = '#ffd56b';
      ctx.fillRect(-2, -7, 4, 14);
      ctx.restore();
      ctx.strokeStyle = rgba('#ffd56b', 0.35 + Math.sin(world.time * 5) * 0.2);
      ctx.beginPath();
      ctx.arc(c.x, c.y, 18, 0, TAU);
      ctx.stroke();
    }
    for (const t of world.treasures) {
      if (!t.revealed || t.found) continue;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.strokeStyle = '#c8312b';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const s = 16 + Math.sin(world.time * 3) * 2;
      ctx.beginPath();
      ctx.moveTo(-s, -s);
      ctx.lineTo(s, s);
      ctx.moveTo(s, -s);
      ctx.lineTo(-s, s);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawHazardsBelow(ctx: CanvasRenderingContext2D, world: World): void {
    if (world.sea.hazard !== 'lave') return;
    for (const h of world.hazards) {
      const g = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r * 1.3);
      const pulse = 0.5 + Math.sin(world.time * 2 + h.x) * 0.15;
      g.addColorStop(0, `rgba(255, 170, 60, ${0.75 * pulse + 0.2})`);
      g.addColorStop(0.45, `rgba(220, 70, 40, ${0.45 * pulse})`);
      g.addColorStop(1, 'rgba(120, 20, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r * 1.3, 0, TAU);
      ctx.fill();
      if (Math.random() < 0.3) this.fx.add('fumee', h.x + (Math.random() - 0.5) * h.r, h.y + (Math.random() - 0.5) * h.r, 0, -10, 2.4, 8);
    }
  }
}
