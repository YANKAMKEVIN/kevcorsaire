import type { GuideCible } from '../meta/guide';
import { BOUT_DU_DOIGT, CONSIGNE, MAIN_PATH } from '../meta/guide';
import { h } from './dom';

/**
 * Main fantôme du premier geste : un voile assombrit l'écran sauf la commande désignée, la main
 * tapote dessus et une bulle dit quoi faire. Rien ne prend les touchers (pointer-events: none) :
 * on touche la commande « à travers » la main. N'écrit dans le DOM que quand la cible change.
 */
export class GuideView {
  readonly el: HTMLElement;
  private bulle: HTMLElement;
  private cible: GuideCible | null = null;
  private ancre: HTMLElement | null = null;

  constructor() {
    const main = h('div.guide-main', { 'data-testid': 'guide-main', html: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${MAIN_PATH}"/></svg>` });
    this.bulle = h('div.guide-bulle', { role: 'status' });
    this.el = h('div.guide.hidden', { 'aria-live': 'polite' }, h('div.guide-voile'), main, this.bulle);
    window.addEventListener('resize', () => this.placer());
  }

  /** Montre la main sur `ancre` (ou la cache si null). */
  montrer(cible: GuideCible | null, ancre: HTMLElement | null): void {
    if (cible === this.cible) return;
    this.cible = cible;
    this.ancre?.classList.remove('guide-cible');
    this.ancre = cible ? ancre : null;
    if (!cible || !this.ancre) {
      this.el.classList.add('hidden');
      return;
    }
    this.ancre.classList.add('guide-cible');
    this.bulle.textContent = CONSIGNE[cible];
    this.el.classList.remove('hidden');
    this.placer();
  }

  get visible(): boolean {
    return this.cible !== null;
  }

  private placer(): void {
    if (!this.ancre) return;
    const r = this.ancre.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const s = this.el.style;
    s.setProperty('--gx', `${x}px`);
    s.setProperty('--gy', `${y}px`);
    s.setProperty('--gr', `${Math.max(r.width, r.height) / 2 + 10}px`);
    // Le bout du doigt (64 × 64, dessiné à 56 px) touche le bas de la commande.
    s.setProperty('--mx', `${x - BOUT_DU_DOIGT.x * (56 / 64)}px`);
    s.setProperty('--my', `${y + r.height * 0.15 - BOUT_DU_DOIGT.y * (56 / 64)}px`);
    s.setProperty('--by', `${r.top - 14}px`);
  }
}
