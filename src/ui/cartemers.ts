import { BOSSES } from '../data/enemies';
import type { SeaDef } from '../data/seas';
import { SEAS } from '../data/seas';
import type { Profile } from '../save/schema';
import { bossDefeated } from '../meta/progress';
import { setArt } from './art';
import type { Point } from './carte';
import { aire, cap, cotes, lignesDeRhumb, tracerCap } from './carte';
import { h } from './dom';
import { roseSvg } from './rose';

/** Position de chaque mer sur la carte (viewBox 100 × 70). */
export const POSITIONS: Readonly<Record<number, Point>> = {
  1: { x: 16, y: 52 },
  2: { x: 40, y: 22 },
  3: { x: 64, y: 50 },
  4: { x: 86, y: 20 },
};

const ROMAIN = ['', 'I', 'II', 'III', 'IV'] as const;

/** Durée du trait de plume avant de changer de mer (0 en mouvement réduit). */
export function dureeTrace(): number {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900;
}

export interface CarteMersHooks {
  /** Une mer ouverte a été choisie (après le tracé du cap). */
  choisir: (sea: number) => void;
  refus: () => void;
}

/**
 * La carte des mers : on choisit sa mission en traçant un cap. Toucher une mer ouverte trace à la
 * plume la route depuis la mer actuelle (cap noté en aires de vent), puis le jeu y conduit.
 */
export function carteDesMers(p: Profile, hooks: CarteMersHooks): HTMLElement {
  const ici = POSITIONS[p.sea] ?? { x: 50, y: 35 };
  const svgNs = 'http://www.w3.org/2000/svg';
  const fond = h('div.mers-fond', {
    'aria-hidden': 'true',
    html: `<svg viewBox="0 0 100 70">${lignesDeRhumb({ x: 50, y: 35 }, 100, 70)}${cotes([[55, 12, 5, 1], [27, 60, 4, 4], [74, 30, 3, 2.5], [12, 18, 3.5, 6]])}`
      + SEAS.slice(1).map((s, i) => {
        const a = POSITIONS[i + 1];
        const b = POSITIONS[s.id];
        return a && b ? `<path d="${tracerCap(a, b)}" class="route${s.id <= p.unlocked ? ' connue' : ''}"/>` : '';
      }).join('')
      + '</svg>',
  });
  const trace = document.createElementNS(svgNs, 'path');
  trace.setAttribute('class', 'cap-trace');
  trace.setAttribute('pathLength', '100');
  const calque = document.createElementNS(svgNs, 'svg');
  calque.setAttribute('viewBox', '0 0 100 70');
  calque.setAttribute('class', 'mers-cap');
  calque.setAttribute('aria-hidden', 'true');
  calque.append(trace);
  const noteCap = h('p.mers-note', { role: 'status' }, 'Touche une mer pour y tracer ton cap.');
  const feuille = h('div.mers-feuille', {}, fond, calque, h('div.mers-rose', { html: roseSvg({ taille: 56, lettres: true }) }));
  let enCours = false;
  for (const sea of SEAS) {
    const pos = POSITIONS[sea.id] ?? { x: 50, y: 35 };
    const locked = sea.id > p.unlocked;
    const nom = locked ? `Mer ${ROMAIN[sea.id]}, route inconnue` : `Mer ${ROMAIN[sea.id]} : ${sea.name}${sea.id === p.sea ? ' (tu y es)' : ''}`;
    const repere = h(`button.sea-card${locked ? '.locked' : ''}${sea.id === p.sea ? '.current' : ''}`, {
      type: 'button', 'data-sea': String(sea.id), 'aria-label': nom, 'aria-disabled': locked ? 'true' : undefined,
      style: `left:${pos.x}%;top:${(pos.y / 70) * 100}%`,
      onclick: () => {
        if (locked) return hooks.refus();
        if (enCours) return;
        if (sea.id === p.sea) return hooks.choisir(sea.id);
        enCours = true;
        const deg = cap(ici, pos);
        trace.setAttribute('d', tracerCap(ici, pos));
        trace.classList.remove('trace');
        void trace.getBoundingClientRect();
        trace.classList.add('trace');
        noteCap.textContent = `Cap au ${aire(deg)} (${Math.round(deg)}°) vers ${sea.name}.`;
        setTimeout(() => hooks.choisir(sea.id), dureeTrace());
      },
    },
    h('span.num', {}, ROMAIN[sea.id] ?? String(sea.id)),
    h('span.name', {}, locked ? 'Inconnue' : sea.port.name));
    feuille.append(repere);
  }
  return h('div.carte-mers', {}, feuille, noteCap, legende(p));
}

/** Légende de la carte : chaque mer, sa peinture en vignette, son capitaine. */
function legende(p: Profile): HTMLElement {
  const ol = h('ol.mers-legende');
  const ligne = (sea: SeaDef): HTMLElement => {
    const locked = sea.id > p.unlocked;
    const boss = BOSSES[sea.boss];
    const vignette = h('span.vignette', { 'aria-hidden': 'true' });
    if (!locked) setArt(vignette, `mer${sea.id}`);
    return h(`li${locked ? '.locked' : ''}${sea.id === p.sea ? '.current' : ''}`, {},
      vignette,
      h('div', {},
        h('b', {}, `${ROMAIN[sea.id]}. ${sea.name}`),
        h('span.meta', {}, locked ? 'Vaincs le capitaine précédent pour ouvrir cette route.' : sea.intro),
        locked ? '' : h('span.meta.capitaine', {}, bossDefeated(p, sea.id) ? `✓ ${boss.captain} vaincu(e)` : `☠ ${boss.captain}`),
      ));
  };
  for (const sea of SEAS) ol.append(ligne(sea));
  return ol;
}
