import { BOSSES } from '../data/enemies';
import { GOODS, GOOD_ORDER, cargoCount } from '../data/goods';
import { SEAS, seaById } from '../data/seas';
import { BUYABLE, SHIP_CLASSES } from '../data/ships';
import { MAX_UPGRADE, UPGRADES, UPGRADE_ORDER } from '../data/upgrades';
import type { Session } from '../game/session';
import { buyShip, buyUpgrade, cargoValue, goodPrice, recruit, recruitCost, repair, repairCost, sellAll, shipCost, statsOf, tradeIn, upgradeCost } from '../meta/port';
import { bossDefeated, rank, renownIn } from '../meta/progress';
import type { UiSound } from '../audio/audio';
import { setArt } from './art';
import { button, clear, fmt, h, icon } from './dom';

export type PortTab = 'quai' | 'chantier' | 'taverne' | 'marche' | 'carte';

export interface PortHooks {
  sail: () => void;
  menu: () => void;
  sound: (s: UiSound) => void;
}

const TABS: ReadonlyArray<readonly [PortTab, string]> = [
  ['quai', 'Quai'],
  ['chantier', 'Chantier'],
  ['taverne', 'Taverne'],
  ['marche', 'Marché'],
  ['carte', 'Carte des mers'],
];

const RUMORS: Record<number, readonly string[]> = {
  1: ['Les marchands du Sel filent vent arrière quand on les chasse : coupe-leur la route par le travers.', 'Prends un marchand à l’abordage plutôt que de le couler : sa cargaison entière est à toi, et parfois une carte au trésor.', 'Grisemine adore les boulets ramés. Sans voiles, on n’est plus qu’une cible.'],
  2: ['Les grains de la mer des Brisants arrachent la toile : réduis la voile quand tu traverses un orage.', 'Le Borgne éperonne dès que ses canons rechargent. Garde-le par le travers, jamais par l’avant.', 'Les fortins du Sel tirent dans toutes les directions. Passe au large, ou rase-les de près.'],
  3: ['Dans la brume, on ne voit l’ennemi qu’au dernier moment. Les lanternes rouges trahissent les brûlots.', 'Dame Corail lance des brûlots : coule-les de loin avant qu’ils ne te touchent.', 'Les épices et la soie se vendent cher à l’Anse-aux-Fanaux.'],
  4: ['Le Souverain est cuirassé : les boulets ordinaires y perdent de leur mordant. Vise d’abord ses voiles.', 'Les cheminées de lave brûlent les coques. Contourne les lueurs rouges.', 'L’Amirale appelle des renforts quand elle faiblit. Garde des forces pour la fin.'],
};

function levels(n: number, max: number): HTMLElement {
  const el = h('span.levels');
  for (let i = 0; i < max; i++) el.append(h(i < n ? 'i.on' : 'i'));
  return el;
}

function bar(v: number, max: number): HTMLElement {
  return h('div.statbar', {}, h('b', { style: `width:${Math.max(0, Math.min(100, (v / max) * 100))}%` }));
}

/** Écran du port : commerce, chantier, taverne et choix de la mer. */
export class PortScreen {
  readonly el: HTMLElement;
  tab: PortTab = 'quai';

  constructor(private session: Session, private hooks: PortHooks) {
    this.el = h('div.screen.port');
    this.render();
  }

  private act(ok: boolean, sound: UiSound = 'pieces'): void {
    this.hooks.sound(ok ? sound : 'refus');
    if (ok) this.session.save();
    this.render();
  }

  render(): void {
    const p = this.session.profile;
    const sea = seaById(p.sea);
    setArt(this.el, `mer${sea.id}`);
    clear(this.el);
    const head = h('div.port-head', {},
      button(icon('retour'), () => this.hooks.menu(), 'btn icon', { 'aria-label': 'Menu' }),
      h('div', {}, h('h1', {}, sea.port.name), h('div.sub', {}, `${sea.name} · ${rank(p)}`)),
      h('div.purse', {}, icon('piece'), h('span.gold', { 'data-testid': 'or' }, fmt(p.gold)), h('span', {}, `· cale ${cargoCount(p.cargo)}/${statsOf(p).cargo}`)),
    );
    const tabs = h('div.tabs');
    for (const [id, label] of TABS) {
      tabs.append(h(`button.tab${this.tab === id ? '.active' : ''}`, { type: 'button', 'data-tab': id, onclick: () => { this.tab = id; this.hooks.sound('clic'); this.render(); } }, label));
    }
    const body = h('div.port-body');
    if (this.tab === 'quai') this.quai(body);
    else if (this.tab === 'chantier') this.chantier(body);
    else if (this.tab === 'taverne') this.taverne(body);
    else if (this.tab === 'marche') this.marche(body);
    else this.carte(body);
    this.el.append(head, tabs, body);
  }

  private quai(body: HTMLElement): void {
    const p = this.session.profile;
    const s = statsOf(p);
    const sea = seaById(p.sea);
    const boss = BOSSES[sea.boss];
    const renown = renownIn(p, sea.id);
    const done = bossDefeated(p, sea.id);
    const fix = repairCost(p);
    body.append(
      h('div.card.parch', {},
        h('h3', {}, `${SHIP_CLASSES[p.ship.cls].name} « L’Effrontée »`),
        h('div.row', {}, h('span', {}, 'Coque'), h('span', {}, `${fmt(p.ship.hull)} / ${s.hullMax}`)), bar(p.ship.hull, s.hullMax),
        h('div.row', {}, h('span', {}, 'Voiles'), h('span', {}, `${fmt(p.ship.sails)} / ${s.sailsMax}`)), bar(p.ship.sails, s.sailsMax),
        h('div.row', {}, h('span', {}, 'Équipage'), h('span', {}, `${fmt(p.ship.crew)} / ${s.crewMax}`)), bar(p.ship.crew, s.crewMax),
        h('div.row', {},
          button(`Réparer (${fmt(fix)})`, () => this.act(repair(p) > 0 || fix === 0, 'clic'), 'btn small', { disabled: fix === 0 ? true : undefined }),
          button(`Recruter (${recruitCost(p)}/marin)`, () => this.act(recruit(p) > 0, 'clic'), 'btn small', { disabled: Math.round(p.ship.crew) >= s.crewMax ? true : undefined }),
        ),
        button(h('span', {}, icon('voile'), ' Prendre la mer'), () => this.hooks.sail(), 'btn primary big', { 'data-testid': 'prendre-la-mer' }),
      ),
      h('div.card.parch', {},
        h('div.poster', {},
          setArt(h('div.face', {}, '☠'), `capitaine-${boss.id}`),
          h('div', {},
            h('div.wanted', {}, done ? 'Vaincu' : 'Avis de recherche'),
            h('b', {}, boss.captain), h('div.muted', {}, `${boss.ship} · prime ${fmt(boss.gold)} couronnes`),
          ),
        ),
        done
          ? h('p.muted', {}, p.unlocked > p.sea ? 'Une nouvelle mer t’attend : ouvre la Carte des mers.' : 'Cette mer est libre. Continue de piller, ou affronte la suite.')
          : h('div', {},
            h('div.row', {}, h('span', {}, 'Renommée dans cette mer'), h('b', {}, `${renown} / ${sea.renownGoal}`)), bar(renown, sea.renownGoal),
            h('p.muted', {}, renown >= sea.renownGoal ? `${boss.captain} t’attend près de son repaire (☠ sur la carte).` : 'Coule ou capture des navires du Sel pour faire sortir le capitaine de son repaire.'),
          ),
      ),
    );
  }

  private chantier(body: HTMLElement): void {
    const p = this.session.profile;
    const ups = h('div.card.parch', {}, h('h3', {}, 'Améliorations'));
    for (const id of UPGRADE_ORDER) {
      const u = UPGRADES[id];
      const cost = upgradeCost(p, id);
      ups.append(h('div.row', {},
        h('div', {}, h('b', {}, u.name), ' ', levels(p.ship.upgrades[id], MAX_UPGRADE), h('div.muted', { style: 'font-size:0.8rem' }, u.desc)),
        cost === null ? h('span.muted', {}, 'Max') : button(`${fmt(cost)}`, () => this.act(buyUpgrade(p, id)), 'btn small', { 'data-upgrade': id, disabled: p.gold < cost ? true : undefined }),
      ));
    }
    const ships = h('div.ship-pick');
    for (const cls of BUYABLE) {
      const c = SHIP_CLASSES[cls];
      const current = cls === p.ship.cls;
      const lower = BUYABLE.indexOf(cls) < BUYABLE.indexOf(p.ship.cls);
      const cost = shipCost(p, cls);
      ships.append(h(`div.ship-opt${current ? '.current' : ''}`, {},
        h('b', {}, c.name),
        h('span', {}, `Coque ${c.hull} · ${c.guns} canons/flanc`),
        h('span', {}, `Vitesse ${Math.round(c.speed)} · cale ${c.cargo}`),
        h('span.muted', {}, c.desc),
        current ? h('span', {}, 'Ton navire') : lower ? h('span.muted', {}, '—') : button(`Acheter ${fmt(cost)}`, () => this.act(buyShip(p, cls), 'gloire'), 'btn small', { 'data-ship': cls, disabled: p.gold < cost ? true : undefined }),
      ));
    }
    body.append(ups, h('div.card.parch', {}, h('h3', {}, 'Navires'), h('p.muted', { style: 'margin:0;font-size:0.82rem' }, `Reprise de ton navire actuel : ${fmt(tradeIn(p))} couronnes. Les améliorations te suivent.`), ships));
  }

  private taverne(body: HTMLElement): void {
    const p = this.session.profile;
    const s = statsOf(p);
    const rumors = RUMORS[p.sea] ?? [];
    const rumor = rumors[(p.writes + p.stats.sunk) % Math.max(1, rumors.length)] ?? '';
    body.append(
      h('div.card.parch', {},
        h('h3', {}, 'Le Hamac Percé'),
        h('p.rumor', {}, `« ${rumor} »`),
        h('div.row', {}, h('span', {}, 'Équipage'), h('b', {}, `${fmt(p.ship.crew)} / ${s.crewMax}`)), bar(p.ship.crew, s.crewMax),
        button(`Engager des marins (${recruitCost(p)} pièce)`, () => this.act(recruit(p) > 0, 'clic'), 'btn', { disabled: Math.round(p.ship.crew) >= s.crewMax ? true : undefined }),
        h('p.muted', { style: 'font-size:0.82rem;margin:0' }, 'Un équipage nombreux recharge plus vite, manœuvre mieux et gagne les abordages.'),
      ),
      h('div.card.parch', {},
        h('h3', {}, 'Livre de bord'),
        h('div.stats', {},
          h('div', {}, h('b', {}, String(p.stats.sunk)), 'navires coulés'),
          h('div', {}, h('b', {}, String(p.stats.captured)), 'navires pris'),
          h('div', {}, h('b', {}, `${p.stats.duelsWon}/${p.stats.duelsWon + p.stats.duelsLost}`), 'abordages gagnés'),
          h('div', {}, h('b', {}, String(p.stats.treasures)), 'trésors'),
          h('div', {}, h('b', {}, fmt(p.stats.goldEarned)), 'couronnes gagnées'),
          h('div', {}, h('b', {}, String(p.stats.wrecks)), 'naufrages'),
        ),
      ),
    );
  }

  private marche(body: HTMLElement): void {
    const p = this.session.profile;
    const card = h('div.card.parch', {}, h('h3', {}, 'Comptoir'));
    for (const g of GOOD_ORDER) {
      card.append(h('div.row', {}, h('span', {}, `${GOODS[g].name}`), h('span.muted', {}, `${p.cargo[g]} caisses × ${goodPrice(g, p.sea)}`)));
    }
    const value = cargoValue(p.cargo, p.sea);
    card.append(button(`Tout vendre (+${fmt(value)})`, () => this.act(sellAll(p) > 0), 'btn primary', { 'data-testid': 'vendre', disabled: value === 0 ? true : undefined }));
    body.append(card, h('div.card.parch', {}, h('h3', {}, 'Cours du jour'), h('p.muted', { style: 'margin:0' }, 'Chaque port paie différemment. Garde la soie et les épices pour les mers lointaines.'), ...SEAS.filter((s) => s.id <= p.unlocked).map((s) => h('div.row', {}, h('span', {}, s.port.name), h('span.muted', {}, GOOD_ORDER.map((g) => `${GOODS[g].name} ${goodPrice(g, s.id)}`).join(' · '))))));
  }

  private carte(body: HTMLElement): void {
    const p = this.session.profile;
    const grid = h('div.sea-grid');
    for (const sea of SEAS) {
      const locked = sea.id > p.unlocked;
      const card = h(`button.sea-card${locked ? '.locked' : ''}${sea.id === p.sea ? '.current' : ''}`, {
        type: 'button', 'data-sea': String(sea.id), style: `--sea-col:${sea.palette.mid}`,
        onclick: () => {
          if (locked) return this.hooks.sound('refus');
          this.session.chooseSea(sea.id);
          this.hooks.sound('ouvrir');
          this.tab = 'quai';
          this.render();
        },
      },
      h('span.num', {}, String(sea.id)),
      h('span.name', {}, sea.name),
      h('span.meta', {}, locked ? 'Vaincs le capitaine précédent pour ouvrir cette route.' : sea.intro),
      h('span.meta', {}, bossDefeated(p, sea.id) ? `✓ ${BOSSES[sea.boss].captain} vaincu(e)` : locked ? '' : `☠ ${BOSSES[sea.boss].captain}`));
      setArt(card, `mer${sea.id}`);
      grid.append(card);
    }
    body.append(h('div', { style: 'grid-column: 1 / -1' }, grid));
  }
}
