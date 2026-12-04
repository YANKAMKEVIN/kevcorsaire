import '@fontsource/pirata-one/400.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './ui/styles.css';
import './ui/velin.css';
import './ui/titre.css';
import './ui/port.css';
import './ui/hud.css';
import { App } from './game/app';
import type { KeyValueStore } from './save/save';
import { memoryStore } from './save/save';
import { initNatif, isNative } from './native/natif';

function storage(): KeyValueStore {
  try {
    const k = '__kevcorsaire_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return memoryStore();
  }
}

const root = document.getElementById('app') as HTMLElement;
const graine = Number(new URLSearchParams(location.search).get('graine'));
const app = new App(root, storage(), Number.isFinite(graine) && graine > 0 ? graine : undefined);
(window as unknown as { __kev: unknown }).__kev = app.debug();
initNatif(app);

// Dans l'appli Android, les fichiers sont déjà embarqués : pas de service worker.
if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative()) {
  window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined));
}
