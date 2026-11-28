import type { Profile } from '../save/schema';
import { progressLine } from '../meta/progress';
import { setArt } from './art';
import { button, h } from './dom';

export interface TitleHooks {
  play: () => void;
  fresh: () => void;
  options: () => void;
}

export function titleScreen(p: Profile, hasSave: boolean, version: string, hooks: TitleHooks): HTMLElement {
  const panel = h('div.title-panel', {},
    h('h1.logo', {}, 'Kevcorsaire', h('small', {}, 'Les Mers Libres')),
    h('p.tagline', {}, 'Hisse la voile, prends le vent de travers, et fais tomber l’Empire du Sel, une bordée après l’autre.'),
    h('div.menu', {},
      button(hasSave ? 'Lever l’ancre' : 'Nouvelle partie', hooks.play, 'btn primary big', { 'data-testid': 'jouer' }),
      hasSave ? button('Nouvelle partie', hooks.fresh, 'btn', { 'data-testid': 'nouvelle' }) : '',
      button('Réglages et commandes', hooks.options, 'btn'),
    ),
    hasSave ? h('p.totals', {}, progressLine(p)) : '',
  );
  const el = h('div.screen.title', {}, panel, h('p.credit', {}, `Kevcorsaire v${version} · jeu original`));
  setArt(el, 'titre');
  return el;
}
