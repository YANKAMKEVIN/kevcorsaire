// Joue la campagne complète sans rendu et affiche le rapport : npm run campagne [graine]
import { playCampaign } from '../src/bot/campaign';

const seed = Number(process.argv[2] ?? 1);
const t0 = Date.now();
const r = playCampaign(seed, undefined, undefined, process.argv.includes('-v'));
console.log(JSON.stringify({ ...r, minutes: Math.round(r.frames / 3600), ms: Date.now() - t0 }, null, 2));
