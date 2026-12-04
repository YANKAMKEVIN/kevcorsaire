import { TAU, clamp } from '../core/math';
import { AMMO, AMMO_ORDER } from '../data/ammo';
import type { Session } from '../game/session';
import type { Input } from '../input/input';
import { renownIn } from '../meta/progress';
import { inArc } from '../sim/cannon';
import type { Ship, Side, World } from '../sim/types';
import { pointOfSail } from '../sim/wind';
import { button, fmt, h, icon } from './dom';
import { CARTE, formeCarte } from './palette';
import { roseSvg } from './rose';

export interface HudHooks {
  pause: () => void;
  action: () => void;
  ammo: () => void;
  press: () => void;
}

/** Interface en mer : jauges, mini-carte, vent, notifications et commandes tactiles. */
export class Hud {
  readonly el: HTMLElement;
  private hull: HTMLElement;
  private sails: HTMLElement;
  private crew: HTMLElement;
  private vals: HTMLElement[];
  private gold: HTMLElement;
  private goal: HTMLElement;
  private mini: HTMLCanvasElement;
  private miniBg: HTMLCanvasElement | null = null;
  private miniWorld: World | null = null;
  private compass: HTMLElement;
  private aiguille: Element | null;
  private allure: HTMLElement;
  private noeuds: HTMLElement;
  private toasts: HTMLElement;
  private knob: HTMLElement;
  private dots: HTMLElement;
  private fireBtns: Record<Side, { el: HTMLElement; fill: HTMLElement }>;
  private ammoBtn: HTMLButtonElement;
  private actionBtn: HTMLButtonElement;
  private frame = 0;

  constructor(private input: Input, hooks: HudHooks) {
    const gauge = (cls: string): HTMLElement => h(`div.gauge.${cls}`, {}, h('b', { style: 'width:100%' }));
    this.hull = gauge('hull');
    this.sails = gauge('sails');
    this.crew = gauge('crew');
    this.vals = [h('span.val'), h('span.val'), h('span.val')];
    const [v0, v1, v2] = this.vals as [HTMLElement, HTMLElement, HTMLElement];
    this.gold = h('span.gold', { 'data-testid': 'hud-or' }, '0');
    this.goal = h('div.goal');
    this.mini = h('canvas.minimap', { width: 224, height: 224 });
    this.compass = h('div.compass', { html: roseSvg({ taille: 52 }) }, h('div'), h('div'));
    this.aiguille = this.compass.querySelector('.aiguille-axe');
    this.allure = this.compass.children[1] as HTMLElement;
    this.noeuds = this.compass.children[2] as HTMLElement;
    this.toasts = h('div.toasts');
    const top = h('div.hud-top', {},
      h('div.gauges.feuillet', { 'aria-label': 'Coque, voiles, équipage' }, icon('coque'), this.hull, v0, icon('voile'), this.sails, v1, icon('equipage'), this.crew, v2),
      h('div.hud-mid', {}, h('div.chip.feuillet', { 'aria-label': 'Coffre' }, icon('piece'), this.gold), this.goal),
      h('div.hud-right', {}, button(icon('pause'), hooks.pause, 'btn icon pausebtn', { 'aria-label': 'Pause', 'data-testid': 'pause' }), this.mini),
    );
    // Barre tactile.
    this.knob = h('div.knob', { html: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2.4"/><path stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5 19 19M19 5l-3.5 3.5M8.5 15.5 5 19"/></svg>' });
    const helm = h('div.helm', { 'data-testid': 'barre' }, this.knob);
    this.bindHelm(helm);
    this.dots = h('div.sail-dots', {}, h('i'), h('i'), h('i'));
    const sailbox = h('div.sailbox', {},
      button(icon('bas'), () => { input.sailDown(); hooks.press(); }, 'btn icon', { 'aria-label': 'Réduire la voile', 'data-testid': 'voile-moins' }),
      h('div.sail-mid.feuillet', {}, icon('voile'), this.dots),
      button(icon('haut'), () => { input.sailUp(); hooks.press(); }, 'btn icon', { 'aria-label': 'Hisser la voile', 'data-testid': 'voile-plus' }),
    );
    const mkFire = (side: Side, label: string): { el: HTMLElement; fill: HTMLElement } => {
      const fill = h('span.fill');
      const el = h('button.fire', { type: 'button', 'data-testid': `feu-${side}`, 'aria-label': `Feu ${label}` }, fill, icon('canon'), label);
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        input.fire(side);
        hooks.press();
      });
      return { el, fill };
    };
    this.fireBtns = { babord: mkFire('babord', 'BÂBORD'), tribord: mkFire('tribord', 'TRIBORD') };
    this.ammoBtn = button('Boulet', hooks.ammo, 'btn small ammo', { 'data-testid': 'munition' });
    this.actionBtn = button('Accoster', hooks.action, 'btn primary big action hidden', { 'data-testid': 'action' });
    const controls = h('div.controls', {}, helm, sailbox, h('div.firepad', {}, this.fireBtns.babord.el, this.fireBtns.tribord.el), this.ammoBtn, this.actionBtn);
    this.el = h('div.ui.hud', {}, top, this.compass, this.toasts, controls);
  }

  private bindHelm(helm: HTMLElement): void {
    let id: number | null = null;
    const set = (clientX: number): void => {
      const r = helm.getBoundingClientRect();
      const v = clamp(((clientX - r.left) / r.width) * 2 - 1, -1, 1);
      this.input.touchRudder = Math.abs(v) < 0.08 ? 0 : v;
    };
    helm.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      helm.setPointerCapture(e.pointerId);
      set(e.clientX);
    });
    helm.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) set(e.clientX);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      id = null;
      this.input.touchRudder = 0;
    };
    helm.addEventListener('pointerup', end);
    helm.addEventListener('pointercancel', end);
  }

  /** Une commande de l'interface en mer, par son data-testid (pour la main du premier geste). */
  commande(id: string): HTMLElement | null {
    return this.el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  }

  setAction(label: string | null): void {
    if (label === null) this.actionBtn.classList.add('hidden');
    else {
      this.actionBtn.classList.remove('hidden');
      if (this.actionBtn.textContent !== label) this.actionBtn.textContent = label;
    }
  }

  resetToasts(): void {
    this.toasts.replaceChildren();
  }

  update(session: Session, player: Ship, aligned: Record<Side, boolean>): void {
    this.frame++;
    const w = session.world;
    if (!w) return;
    const s = player.stats;
    const pct = (v: number, m: number): string => `${clamp((v / m) * 100, 0, 100).toFixed(1)}%`;
    (this.hull.firstChild as HTMLElement).style.width = pct(player.hull, s.hullMax);
    (this.sails.firstChild as HTMLElement).style.width = pct(player.sails, s.sailsMax);
    (this.crew.firstChild as HTMLElement).style.width = pct(player.crew, s.crewMax);
    if (this.frame % 6 === 0) {
      const [v0, v1, v2] = this.vals as [HTMLElement, HTMLElement, HTMLElement];
      v0.textContent = String(Math.ceil(player.hull));
      v1.textContent = String(Math.ceil(player.sails));
      v2.textContent = String(Math.round(player.crew));
      this.gold.textContent = fmt(session.profile.gold);
      const sea = w.sea;
      const r = renownIn(session.profile, sea.id);
      this.goal.textContent = w.bossState === 'vaincu' ? 'Mer libérée' : w.bossState === 'actif' ? '☠ Le capitaine est sorti' : `Renommée ${r}/${sea.renownGoal}`;
      const kn = Math.round(player.speed / 10);
      // Le nord de la rose est l'avant du navire ; l'aiguille de cire montre d'où vient le vent.
      this.aiguille?.setAttribute('transform', `rotate(${(((w.wind.angle - player.heading) * 180) / Math.PI + 90).toFixed(1)} 50 50)`);
      this.allure.textContent = pointOfSail(player.heading, w.wind);
      this.noeuds.textContent = `${kn} nœuds`;
      this.ammoBtn.textContent = AMMO[player.ammo].short;
      this.dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < Math.round(player.sailTarget)));
      this.drawMini(w, player);
    }
    for (const side of ['babord', 'tribord'] as const) {
      const b = this.fireBtns[side];
      const total = s.reload * AMMO[player.ammo].reload;
      b.fill.style.height = `${clamp(player.reload[side] / total, 0, 1) * 100}%`;
      b.el.classList.toggle('aligned', aligned[side] && player.reload[side] <= 0);
    }
    this.knob.style.left = `calc(50% - 26px + ${(this.input.keyRudder() || this.input.touchRudder) * 38}%)`;
    if (session.toasts.length) this.consumeToasts(session);
  }

  /** Les toasts sont lus puis vidés par l'application pour éviter les doublons. */
  consumeToasts(session: Session): void {
    for (const t of session.toasts) {
      const el = h(`div.toast.${t.kind}`, {}, t.text);
      this.toasts.append(el);
      setTimeout(() => el.remove(), 3300);
    }
    session.toasts.length = 0;
    while (this.toasts.childElementCount > 3) this.toasts.firstElementChild?.remove();
  }

  private drawMini(w: World, p: Ship): void {
    const g = this.mini.getContext('2d');
    if (!g) return;
    const S = this.mini.width;
    const k = S / w.sea.size;
    if (this.miniWorld !== w || !this.miniBg) {
      this.miniWorld = w;
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const bg = c.getContext('2d');
      if (bg) {
        bg.fillStyle = w.sea.palette.deep;
        bg.fillRect(0, 0, S, S);
        for (const isl of w.islands) {
          bg.fillStyle = isl.kind === 'recif' ? w.sea.palette.rock : w.sea.palette.sand;
          bg.beginPath();
          bg.arc(isl.x * k, isl.y * k, Math.max(2, isl.r * k), 0, TAU);
          bg.fill();
        }
      }
      this.miniBg = c;
    }
    g.save();
    g.drawImage(this.miniBg, 0, 0);
    g.fillStyle = 'rgba(255, 233, 166, 0.9)';
    g.font = `${Math.round(S * 0.09)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('⚓', w.sea.port.x * k, w.sea.port.y * k);
    if (w.bossState !== 'vaincu') {
      g.fillStyle = 'rgba(255, 122, 92, 0.85)';
      g.fillText('☠', w.sea.lair.x * k, w.sea.lair.y * k);
    }
    for (const t of w.treasures) {
      if (!t.revealed || t.found) continue;
      g.fillStyle = '#ff6b5a';
      g.fillText('✕', t.x * k, t.y * k);
    }
    for (const s of w.ships) {
      if (s.team !== 'ennemi' || s.sinking >= 0) continue;
      // Couleur ET forme : carré pour un marchand, losange pour un fort, rond pour un navire de guerre.
      const { couleur, forme } = formeCarte(s.kind);
      const x = s.x * k;
      const y = s.y * k;
      g.fillStyle = couleur;
      g.beginPath();
      if (forme === 'carre') g.rect(x - 3.5, y - 3.5, 7, 7);
      else if (forme === 'losange') {
        g.moveTo(x, y - 4.5);
        g.lineTo(x + 4.5, y);
        g.lineTo(x, y + 4.5);
        g.lineTo(x - 4.5, y);
        g.closePath();
      } else g.arc(x, y, forme === 'grand-rond' ? 6 : 3.5, 0, TAU);
      g.fill();
      if (forme === 'grand-rond') {
        g.strokeStyle = '#fff4ea';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    g.translate(p.x * k, p.y * k);
    g.rotate(p.heading);
    g.fillStyle = CARTE.joueur;
    g.beginPath();
    g.moveTo(8, 0);
    g.lineTo(-5, -4.5);
    g.lineTo(-5, 4.5);
    g.closePath();
    g.fill();
    g.restore();
  }
}

/** Les flancs dont l'arc couvre un ennemi (pour l'aide au tir). */
export function alignedSides(world: World, p: Ship): Record<Side, boolean> {
  const out = { babord: false, tribord: false };
  for (const s of world.ships) {
    if (s.team !== 'ennemi' || s.sinking >= 0) continue;
    if (!out.babord && inArc(p, s, 'babord', 0.22)) out.babord = true;
    if (!out.tribord && inArc(p, s, 'tribord', 0.22)) out.tribord = true;
  }
  return out;
}

export const nextAmmo = (cur: keyof typeof AMMO): keyof typeof AMMO => AMMO_ORDER[(AMMO_ORDER.indexOf(cur) + 1) % AMMO_ORDER.length] ?? 'boulet';
