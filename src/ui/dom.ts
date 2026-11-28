type Child = Node | string | null | undefined | false;

/** Crée un élément DOM : h('button.btn', { onclick }, 'Jouer'). */
export function h<K extends keyof HTMLElementTagNameMap>(
  spec: K | `${K}.${string}` | `${K}#${string}`,
  attrs: Partial<Record<string, unknown>> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const [tagAndId, ...classes] = spec.split('.');
  const [tag, id] = (tagAndId as string).split('#');
  const el = document.createElement(tag as K);
  if (id) el.id = id;
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style' && typeof v === 'string') el.setAttribute('style', v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Icônes SVG en ligne (aucune police d'icônes). */
export const ICON = {
  ancre: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a3 3 0 0 0-1 5.83V10H8v2h3v7.9A7 7 0 0 1 5.1 14H7l-3-4-3 4h2.06A9 9 0 0 0 12 22a9 9 0 0 0 8.94-8H23l-3-4-3 4h1.9A7 7 0 0 1 13 19.9V12h3v-2h-3V7.83A3 3 0 0 0 12 2Zm0 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>',
  crane: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a8 8 0 0 0-5 14.2V19h3v-2h1v2h2v-2h1v2h3v-2.8A8 8 0 0 0 12 2Zm-3 8a1.8 1.8 0 1 1 0 3.6A1.8 1.8 0 0 1 9 10Zm6 0a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6Z"/><path fill="currentColor" d="m3 20 2-1 14 3 2 1-1 1-17-3Zm18 0-2-1L5 22l-2 1 1 1 17-3Z" opacity=".55"/></svg>',
  piece: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#e6b04a"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#a8761e" stroke-width="1.6"/><path fill="#a8761e" d="M11 7h2v10h-2z"/></svg>',
  voile: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 2h2v18h-2z"/><path fill="currentColor" opacity=".8" d="M13 4c5 2 7 6 7 12h-7zM11 6c-3 2-5 5-5 10h5z"/><path fill="currentColor" d="M3 20h18l-2 2H5z"/></svg>',
  canon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9.5 17 7l1 6-14 2.5z"/><circle cx="8" cy="17" r="3" fill="currentColor"/><circle cx="20" cy="10" r="1.6" fill="currentColor"/></svg>',
  equipage: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3" fill="currentColor"/><circle cx="16.5" cy="8" r="2.5" fill="currentColor" opacity=".75"/><path fill="currentColor" d="M3 20c0-4 2.7-7 6-7s6 3 6 7z"/><path fill="currentColor" opacity=".75" d="M14 13.5c3 0 5.5 2.4 5.5 6.5H16c0-2.6-.7-4.8-2-6.5Z"/></svg>',
  coque: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 13h20l-3 7H6z"/><path fill="currentColor" opacity=".6" d="M5 9h14v3H5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm9 4.6v-2.2l-2.5-.5a7 7 0 0 0-.8-1.9l1.4-2.1-1.6-1.6-2.1 1.4a7 7 0 0 0-1.9-.8L13.1 3h-2.2l-.5 2.4a7 7 0 0 0-1.9.8L6.4 4.8 4.8 6.4l1.4 2.1a7 7 0 0 0-.8 1.9L3 10.9v2.2l2.4.5c.2.7.4 1.3.8 1.9l-1.4 2.1 1.6 1.6 2.1-1.4c.6.4 1.2.6 1.9.8l.5 2.4h2.2l.5-2.4c.7-.2 1.3-.4 1.9-.8l2.1 1.4 1.6-1.6-1.4-2.1c.4-.6.6-1.2.8-1.9l2.5-.5Z"/></svg>',
  retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>',
  haut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m4 15.5 8-8 8 8-1.8 1.8-6.2-6.2-6.2 6.2z"/></svg>',
  bas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m4 8.5 8 8 8-8-1.8-1.8-6.2 6.2-6.2-6.2z"/></svg>',
  carte: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 5v14l6 2V7z" opacity=".9"/></svg>',
  son: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3zM15 8.5a5 5 0 0 1 0 7l1.4 1.4a7 7 0 0 0 0-9.8z"/></svg>',
  epee: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 2h3v3L10 17l-3-3z"/><path fill="currentColor" d="m5 13 6 6-1.5 1.5-1.8-1.8L5 21.4 2.6 19 5.3 16.3 3.5 14.5z"/></svg>',
  bouclier: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/></svg>',
  feinte: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 12c3-6 7-6 8 0s5 6 8 0" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><path fill="currentColor" d="m18 6 4 6-6 1z"/></svg>',
};

export type IconName = keyof typeof ICON;

export function icon(name: IconName, cls = 'ico'): HTMLSpanElement {
  return h('span', { class: cls, html: ICON[name] });
}

/** Bouton standard. */
export function button(label: string | Node, onclick: () => void, cls = 'btn', attrs: Record<string, unknown> = {}): HTMLButtonElement {
  return h('button', { class: cls, onclick, type: 'button', ...attrs }, label);
}

export const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');
