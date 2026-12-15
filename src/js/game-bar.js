// game-bar.js - The game bar (#game-bar in index.html, placed by game-bar.css): the bloc
// the player governs at a glance, beside the turn key. Its top line is the date and the
// bloc; its bottom line the bloc's political capital, legitimacy and popularity, or,
// once the government has fallen, how. A click opens and closes the government window
// (view-toggle.js).
import { subscribeGame } from './game.js';
import { groupName, movementName } from './game-news.js';
import { toggleView } from './view-toggle.js';
import { turnDate } from '../engine/world.js';

const bar = document.getElementById('game-bar');
const dateLine = bar?.querySelector('.game-bar-date');
const statsLine = bar?.querySelector('.game-bar-stats');
const percent = value => `${Math.round(value * 100)}%`;

// How the player's government fell (world.over, src/engine/world.js), in a few words.
function fallText(game) {
    const { kind, reason, blocKey } = game.world.over;
    if (kind === 'election') return 'Lost the election';
    if (kind === 'revolution') return `Revolution: ${movementName(game, blocKey, reason)}`;
    return `${game.model.groupById.get(reason)?.revolt ?? 'Revolt'}: ${groupName(game, blocKey, reason)}`;
}

bar?.addEventListener('click', () => toggleView('government'));

subscribeGame(game => {
    if (!bar) return;
    const { model, world } = game;
    const bloc = world.blocs[world.playerBloc];
    const { year, month } = turnDate(model, world.turn);
    const date = `${year}-${String(month).padStart(2, '0')}`;
    dateLine.textContent = `${date} · ${world.playerBloc}`;
    const fallen = Boolean(world.over);
    statsLine.textContent = fallen
        ? fallText(game)
        : `CAP ${bloc.capital.toFixed(1)} · LEG ${percent(bloc.values.legitimacy)} · POP ${percent(bloc.values.popularity)}`;
    bar.classList.toggle('is-fallen', fallen);
    bar.setAttribute('aria-label', fallen
        ? `${date}: your government has fallen (${fallText(game)}). Open the government window`
        : `${date}: political capital ${bloc.capital.toFixed(1)}, legitimacy ${percent(bloc.values.legitimacy)}, popularity ${percent(bloc.values.popularity)}. Open the government window`);
});

