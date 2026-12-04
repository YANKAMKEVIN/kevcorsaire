import { clamp } from '../core/math';
import type { Controls, Side } from '../sim/types';

export type Action = 'munition' | 'action' | 'pause' | 'son' | 'carte';

/** Touches de navigation qu'un menu garde pour lui. */
const MENU_KEYS = new Set(['Tab', 'Enter', 'NumpadEnter', 'Space']);

/** Clavier + commandes tactiles, unifiés en commandes de simulation. */
export class Input {
  private keys = new Set<string>();
  /** Barre tactile (-1..1), revient au centre quand on lâche. */
  touchRudder = 0;
  sail = 1;
  private fireQueue: Side | 'deux' | null = null;
  private actions = new Set<Action>();
  private dispose: () => void;

  constructor() {
    const down = (e: KeyboardEvent): void => {
      if (e.repeat) {
        if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyQ', 'KeyD'].includes(e.code)) e.preventDefault();
        return;
      }
      // Tant qu'un menu ou une fenêtre est ouvert (journal, port, pause), Tab, Entrée et Espace gardent
      // leur rôle de clavier : passer d'une entrée à l'autre et l'activer (focus visible). En mer, sans
      // fenêtre, ce sont des commandes du navire.
      if (MENU_KEYS.has(e.code) && document.querySelector('.screen, .modal')) return;
      this.keys.add(e.code);
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
        case 'KeyZ':
          this.sailUp();
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.sailDown();
          break;
        case 'KeyJ':
        case 'Comma':
          this.fire('babord');
          break;
        case 'KeyL':
        case 'Period':
          this.fire('tribord');
          break;
        case 'Space':
          this.fire('deux');
          break;
        case 'KeyR':
        case 'Tab':
          this.act('munition');
          break;
        case 'KeyF':
        case 'KeyE':
        case 'Enter':
          this.act('action');
          break;
        case 'Escape':
        case 'KeyP':
          this.act('pause');
          break;
        case 'KeyM':
          this.act('son');
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    const up = (e: KeyboardEvent): void => void this.keys.delete(e.code);
    const blur = (): void => this.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    this.dispose = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }

  sailUp(): void {
    this.sail = clamp(this.sail + 1, 0, 2);
  }

  sailDown(): void {
    this.sail = clamp(this.sail - 1, 0, 2);
  }

  fire(side: Side | 'deux'): void {
    this.fireQueue = this.fireQueue && this.fireQueue !== side ? 'deux' : side;
  }

  act(a: Action): void {
    this.actions.add(a);
  }

  /** Action déclenchée depuis la dernière lecture ? */
  take(a: Action): boolean {
    const had = this.actions.has(a);
    this.actions.delete(a);
    return had;
  }

  keyRudder(): number {
    let r = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ')) r -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) r += 1;
    return r;
  }

  /** Lit les commandes de l'image (le tir est consommé). */
  controls(): Controls {
    const key = this.keyRudder();
    const rudder = key !== 0 ? key : this.touchRudder;
    const fire = this.fireQueue;
    this.fireQueue = null;
    return { rudder, sail: this.sail, fire };
  }

  reset(sail = 1): void {
    this.sail = sail;
    this.touchRudder = 0;
    this.fireQueue = null;
    this.actions.clear();
  }

  destroy(): void {
    this.dispose();
  }
}
