import type { Profile } from '../save/schema';
import { progressLine } from '../meta/progress';
import { setArt } from './art';
import { button, h, icon } from './dom';

export interface TitleHooks {
  play: () => void;
  fresh: () => void;
  options: () => void;
}

/**
 * Accueil : un seul gros bouton d'action sous le pouce (« Jouer », ou « Lever l'ancre » quand une
 * partie existe), le reste en boutons discrets.
 */
export function titleScreen(p: Profile, hasSave: boolean, version: string, hooks: TitleHooks): HTMLElement {
  const panel = h('div.title-panel', {},
    h('h1.logo', {}, 'Kevcorsaire', h('small', {}, 'Les Mers Libres')),
    h('p.tagline', {}, 'Hisse la voile, prends le vent de travers, et fais tomber l’Empire du Sel, une bordée après l’autre.'),
    hasSave ? h('p.totals', {}, progressLine(p)) : '',
  );
  const actions = h('div.title-actions', {},
    button(hasSave ? 'Lever l’ancre' : 'Jouer', hooks.play, 'btn primary big play', { 'data-testid': 'jouer' }),
    h('div.title-more', {},
      hasSave ? button('Nouvelle partie', hooks.fresh, 'btn ghost', { 'data-testid': 'nouvelle' }) : '',
      button(h('span', {}, icon('reglages'), ' Réglages et commandes'), hooks.options, 'btn ghost', { 'data-testid': 'reglages' }),
    ),
  );
  const el = h('div.screen.title', {}, panel, actions, h('p.credit', {}, `Kevcorsaire v${version} · jeu original`));
  setArt(el, 'titre');
  return el;
}
