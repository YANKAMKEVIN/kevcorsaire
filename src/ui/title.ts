import type { Profile } from '../save/schema';
import { progressLine } from '../meta/progress';
import { setArt } from './art';
import { cotes, lignesDeRhumb, tracerCap } from './carte';
import { h } from './dom';
import { VERBE, dateDeBord, entree } from './journal';
import { roseSvg } from './rose';

export interface TitleHooks {
  play: () => void;
  fresh: () => void;
  options: () => void;
}

/** Le fond de la carte : lignes de rhumb rayonnant de la rose. */
function fondDeCarte(): HTMLElement {
  return h('div.carte-fond', {
    'aria-hidden': 'true',
    html: `<svg viewBox="0 0 100 100" preserveAspectRatio="xMaxYMin slice">${lignesDeRhumb({ x: 84, y: 14 }, 100, 100)}</svg>`,
  });
}

/** La route tracée à la plume, du mouillage (ancre) jusqu'à l'île marquée d'une croix. */
function routeDuJour(): HTMLElement {
  const route = tracerCap({ x: 8, y: 30 }, { x: 82, y: 15 }, 0.25);
  return h('div.route-du-jour', {
    'aria-hidden': 'true',
    html: '<svg viewBox="0 0 100 40" preserveAspectRatio="none">'
      + cotes([[86, 14, 4.5, 3]])
      + `<path d="${route}" class="cap-trace" pathLength="100" vector-effect="non-scaling-stroke"/>`
      + '<path d="M80 12.5l4 5M84 12.5l-4 5" class="cap-but" vector-effect="non-scaling-stroke"/>'
      + '<circle cx="8" cy="30" r="1.6" class="mouillage"/></svg>',
  });
}

/**
 * Accueil : une carte marine de vélin posée sur la peinture du galion. Le titre est le cartouche de
 * la carte, une rose des vents dont l'aiguille oscille, et le menu est le journal de bord : une
 * entrée scellée de cire (« Hisser les voiles », ou « Reprendre le cap » quand une partie existe),
 * sous le pouce, puis des entrées datées plus discrètes.
 */
export function titleScreen(p: Profile, hasSave: boolean, version: string, hooks: TitleHooks): HTMLElement {
  const date = dateDeBord(new Date());
  const panel = h('div.title-panel', {},
    h('div.cartouche', {},
      h('h1.logo', {}, 'Kevcorsaire', h('small', {}, 'Les Mers Libres')),
      h('div.rose', { 'data-testid': 'rose', html: roseSvg({ taille: 96, aiguille: 32, lettres: true }) }),
    ),
    h('p.tagline', {}, 'Hisse la voile, prends le vent de travers, et fais tomber l’Empire du Sel, une bordée après l’autre.'),
    hasSave ? h('p.totals', {}, progressLine(p)) : '',
    routeDuJour(),
  );
  const actions = h('nav.title-actions', { 'aria-label': 'Journal de bord' },
    entree(hasSave ? VERBE.reprendre : VERBE.partir, hooks.play, { scellee: true, testid: 'jouer' }),
    h('div.title-more', {},
      hasSave ? entree(VERBE.nouvelle, hooks.fresh, { date, note: 'efface la partie', testid: 'nouvelle' }) : '',
      entree(VERBE.reglages, hooks.options, { date, note: 'son, gestes', testid: 'reglages' }),
    ),
  );
  const carte = h('div.carte-titre', {},
    fondDeCarte(),
    h('div.carte-entete', { 'aria-hidden': 'true' }, h('span', {}, 'Carte des Mers Libres'), h('span', {}, `Journal · ${date}`)),
    panel,
    actions,
    h('div.echelle', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 96 8"><rect x=".5" y=".5" width="95" height="7" fill="none" stroke="#2B2118"/><path d="M0 0h16v8H0zM32 0h16v8H32zM64 0h16v8H64z" fill="#2B2118"/></svg><span>Lieues marines</span>' }),
    h('p.credit', {}, `Kevcorsaire v${version} · jeu original`),
  );
  const el = h('div.screen.title', {}, carte);
  setArt(el, 'titre');
  return el;
}
