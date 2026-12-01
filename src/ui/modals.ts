import { formatFrames } from '../core/math';
import type { BossDef } from '../data/enemies';
import type { SeaDef } from '../data/seas';
import type { Profile, Settings } from '../save/schema';
import type { Duel, Move } from '../sim/duel';
import { MAX_ROUNDS, MOVE_NAMES } from '../sim/duel';
import { rank } from '../meta/progress';
import type { CauseNaufrage, Exploit } from '../meta/praise';
import { phraseExploit, prochaineRecompense, raisonNaufrage } from '../meta/praise';
import { setArt } from './art';
import { button, fmt, h, icon } from './dom';

export function modal(...children: Array<Node | string>): HTMLElement {
  return h('div.modal', {}, h('div.panel.parch', {}, ...children));
}

export function seaIntro(sea: SeaDef, go: () => void): HTMLElement {
  const m = modal(
    h('div.muted', { style: 'font-weight:800;letter-spacing:0.15em;text-transform:uppercase;font-size:0.75rem' }, `Mer ${sea.id} sur 4`),
    h('h2', {}, sea.name),
    h('p.quote', {}, sea.intro),
    h('div.row', {}, button('Lever l’ancre', go, 'btn primary big', { 'data-testid': 'intro-ok' })),
  );
  const art = h('div', { style: 'height:150px;border-radius:10px;border:2px solid #8a5a1a;background:var(--art, linear-gradient(160deg,#2a8c8c,#0b1a24)) center / cover' });
  setArt(art, `mer${sea.id}`);
  m.firstElementChild?.prepend(art);
  return m;
}

function captainBlock(boss: BossDef, line: string): HTMLElement {
  return h('div.captain', {}, setArt(h('div.art', {}, '☠'), `capitaine-${boss.id}`), h('div', {}, h('h2', {}, boss.captain), h('div.muted', {}, boss.ship), h('p.quote', {}, `« ${line} »`)));
}

export function bossIntro(boss: BossDef, go: () => void): HTMLElement {
  return modal(captainBlock(boss, boss.taunt), h('div.row', {}, button(h('span', {}, icon('epee'), ' Au combat !'), go, 'btn primary big', { 'data-testid': 'boss-ok' })));
}

/** Numérote les enfants pour qu'ils arrivent en file, toutes les 300 ms (--i). */
function enFile(...els: HTMLElement[]): HTMLElement[] {
  els.forEach((el, i) => {
    el.classList.add('en-file');
    el.style.setProperty('--i', String(i));
  });
  return els;
}

export interface Triomphe {
  titre: string;
  exploit: Exploit;
  derniere: boolean;
  merSuivante: string | null;
}

/** Capitaine vaincu : titre qui varie, la performance nommée, puis la prochaine récompense en dernier. */
export function bossDefeat(boss: BossDef, t: Triomphe, go: () => void): HTMLElement {
  return modal(...enFile(
    h('div.wanted', { style: 'text-align:center', 'data-testid': 'titre-victoire' }, t.titre),
    captainBlock(boss, boss.defeat),
    h('p.exploit', { 'data-testid': 'exploit' }, phraseExploit(t.exploit)),
    h('p.recompense', { 'data-testid': 'recompense' }, '★ ', prochaineRecompense(t.derniere, t.merSuivante)),
    h('div.row', {}, button(t.derniere ? 'Voir la fin' : 'Rentrer au port', go, 'btn primary big', { 'data-testid': 'victoire-ok' })),
  ));
}

export interface NaufrageHooks {
  /** Repartir en mer tout de suite, navire renfloué. */
  revanche: () => void;
  /** Rentrer au port (réparer, commercer). */
  port: () => void;
}

/** Naufrage : court, dit pourquoi, et se relance d'un toucher. */
export function wreck(cause: CauseNaufrage | null, hooks: NaufrageHooks): HTMLElement {
  const r = raisonNaufrage(cause);
  return modal(...enFile(
    h('h2', {}, 'Naufrage !'),
    h('p.quote', { 'data-testid': 'pourquoi' }, r.pourquoi),
    h('p.conseil', {}, r.conseil, ' Ton navire est renfloué, mais la cargaison est perdue, et une partie de l’or avec.'),
    h('div.row', {},
      button('Revanche', hooks.revanche, 'btn primary big', { 'data-testid': 'revanche' }),
      button('Rentrer au port', hooks.port, 'btn', { 'data-testid': 'naufrage-ok' }),
    ),
  ));
}

export function confirm(text: string, yes: string, onYes: () => void, onNo: () => void): HTMLElement {
  return modal(h('p.quote', {}, text), h('div.row', {}, button('Annuler', onNo, 'btn'), button(yes, onYes, 'btn red', { 'data-testid': 'confirmer' })));
}

export interface OptionsHooks {
  change: (s: Settings) => void;
}

export function optionsBlock(settings: Settings, hooks: OptionsHooks): HTMLElement {
  const s = { ...settings };
  const range = (label: string, key: 'music' | 'sfx'): HTMLElement => {
    const input = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]) });
    input.addEventListener('input', () => {
      s[key] = Number(input.value);
      hooks.change({ ...s });
    });
    return h('label.setting', {}, label, input);
  };
  const toggle = (label: string, key: 'shake' | 'haptics' | 'aimHelp' | 'autoFire'): HTMLElement => {
    const b = button(s[key] ? 'Oui' : 'Non', () => {
      s[key] = !s[key];
      b.textContent = s[key] ? 'Oui' : 'Non';
      b.classList.toggle('on', s[key]);
      hooks.change({ ...s });
    }, `btn small${s[key] ? ' on' : ''}`, { 'data-setting': key });
    return h('div.setting', {}, label, b);
  };
  return h('div', { style: 'display:flex;flex-direction:column;gap:8px' },
    range('Musique', 'music'), range('Effets', 'sfx'),
    toggle('Secousses de l’écran', 'shake'), toggle('Vibrations', 'haptics'),
    toggle('Arcs de tir visibles', 'aimHelp'), toggle('Tir assisté (mobile)', 'autoFire'),
  );
}

export function controlsHelp(): HTMLElement {
  return h('div.keys', {},
    h('div', {}, h('kbd', {}, '←'), ' ', h('kbd', {}, '→'), ' ou ', h('kbd', {}, 'Q'), ' ', h('kbd', {}, 'D'), ' : barre'),
    h('div', {}, h('kbd', {}, '↑'), ' ', h('kbd', {}, '↓'), ' ou ', h('kbd', {}, 'Z'), ' ', h('kbd', {}, 'S'), ' : hisser / réduire la voile'),
    h('div', {}, h('kbd', {}, 'J'), ' bâbord · ', h('kbd', {}, 'L'), ' tribord · ', h('kbd', {}, 'Espace'), ' les deux bordées'),
    h('div', {}, h('kbd', {}, 'R'), ' munition · ', h('kbd', {}, 'F'), ' accoster / aborder · ', h('kbd', {}, 'Échap'), ' pause · ', h('kbd', {}, 'M'), ' son'),
    h('div', { style: 'margin-top:4px' }, 'Le vent pousse le plus fort de travers. Face au vent, on n’avance presque plus : louvoie !'),
  );
}

export interface PauseHooks extends OptionsHooks {
  resume: () => void;
  quit: () => void;
}

export function pause(settings: Settings, hooks: PauseHooks): HTMLElement {
  return modal(
    h('h2', {}, 'Pause'),
    h('div.row', {}, button('Reprendre', hooks.resume, 'btn primary big', { 'data-testid': 'reprendre' }), button('Quitter vers le menu', hooks.quit, 'btn')),
    optionsBlock(settings, hooks),
    controlsHelp(),
  );
}

const MOVE_ICON: Record<Move, 'epee' | 'feinte' | 'bouclier'> = { charge: 'epee', feinte: 'feinte', riposte: 'bouclier' };
const MOVE_RULE: Record<Move, string> = { charge: 'bat la Feinte', feinte: 'bat la Riposte', riposte: 'bat la Charge' };
const HINTS: Record<Move, string> = {
  charge: 'L’ennemi serre son sabre et prend son élan…',
  feinte: 'L’ennemi danse d’un pied sur l’autre, l’œil malicieux…',
  riposte: 'L’ennemi se met en garde et attend…',
};

/** Fenêtre de duel d'abordage (mise à jour à chaque manche). */
export class DuelView {
  readonly el: HTMLElement;
  private crews: HTMLElement;
  private hint: HTMLElement;
  private log: HTMLElement;
  private title: HTMLElement;

  constructor(private enemyName: string, tell: string | null, private onMove: (m: Move) => void) {
    this.crews = h('div.duel-crews');
    this.hint = h('div.duel-hint');
    this.log = h('div.duel-log');
    this.title = h('h2', { style: 'text-align:center' }, 'À l’abordage !');
    const moves = h('div.duel-moves');
    for (const m of ['charge', 'feinte', 'riposte'] as const) {
      moves.append(h(`button.duel-move.${m}`, { type: 'button', 'data-move': m, onclick: () => this.onMove(m) }, icon(MOVE_ICON[m]), MOVE_NAMES[m], h('small', {}, MOVE_RULE[m])));
    }
    this.el = h('div.modal', {}, h('div.duel.parch', {}, this.title, this.crews, tell ? h('div.duel-rule', {}, tell) : '', this.hint, moves, this.log, h('div.duel-rule', {}, 'Charge bat Feinte · Feinte bat Riposte · Riposte bat Charge. L’indice dit vrai deux fois sur trois.')));
  }

  update(d: Duel): void {
    this.title.textContent = `À l’abordage ! · Manche ${Math.min(d.round, MAX_ROUNDS)}/${MAX_ROUNDS}`;
    this.crews.replaceChildren(
      h('div.side', {}, h('b', {}, String(d.playerCrew)), 'ton équipage'),
      h('div.vs', {}, 'contre'),
      h('div.side', {}, h('b', {}, String(d.enemyCrew)), this.enemyName),
    );
    this.hint.textContent = HINTS[d.hint];
    const last = d.log[d.log.length - 1];
    if (last) {
      const res = last.result === 1 ? `Touché ! L’ennemi perd ${last.enemyLoss} hommes.` : last.result === -1 ? `Paré ! Tu perds ${last.playerLoss} hommes.` : `Mêlée confuse : −${last.playerLoss} / −${last.enemyLoss}.`;
      this.log.textContent = `${MOVE_NAMES[last.player]} contre ${MOVE_NAMES[last.enemy]}. ${res}`;
    }
  }
}

export function ending(p: Profile, title: () => void): HTMLElement {
  const el = h('div.screen.ending', {},
    h('div.panel.parch', { style: 'width:min(720px,100%);padding:22px;display:flex;flex-direction:column;gap:12px' },
      h('h2', { style: 'font:400 clamp(2rem,6vw,3rem) var(--logo);margin:0;text-align:center;color:#8a1f18' }, 'Les Mers Libres'),
      h('p.quote', {}, 'Le pavillon du Sel tombe sur la Citadelle d’Obsidienne. Dans chaque port, on chante désormais la ballade de L’Effrontée et de son équipage. Les routes appartiennent à ceux qui osent les naviguer.'),
      h('div.stats', {},
        h('div', {}, h('b', {}, rank(p)), 'rang'),
        h('div', {}, h('b', {}, String(p.stats.sunk)), 'navires coulés'),
        h('div', {}, h('b', {}, String(p.stats.captured)), 'navires pris'),
        h('div', {}, h('b', {}, fmt(p.stats.goldEarned)), 'couronnes'),
        h('div', {}, h('b', {}, String(p.stats.treasures)), 'trésors'),
        h('div', {}, h('b', {}, formatFrames(p.stats.frames)), 'temps en mer'),
      ),
      h('div.row', { style: 'display:flex;justify-content:center;gap:8px' }, button('Continuer à naviguer', title, 'btn primary big', { 'data-testid': 'fin-ok' })),
    ),
  );
  setArt(el, 'fin');
  return el;
}
