// turn.js - The turn key (#turn-key in index.html, placed in header.css): each press
// plays one turn. The world only moves on a turn: the simulation steps once
// (simulation.js) and its feeds publish the new numbers to the treemaps, the ledgers
// and the ticker, and the game plays a turn of the bloc played (game.js), which reads
// how far the market moved its output, and which the POI fact sheets follow. Whatever
// else is to change from one turn to the next goes in playTurn() too. A turn played
// while the views are still tweening the last one makes them go on from where they are.
// While a dilemma waits for the player's choice (game.js), as in Democracy 4, the key
// plays no turn: it opens the event window that asks it (events.js), and says so.
import { simulation } from './simulation.js';
import { dilemmaWaiting, playedOutput, playGameTurn, subscribeGame } from './game.js';
import { showEvent } from './events.js';

const turnKey = document.getElementById('turn-key');
const label = turnKey?.getAttribute('aria-label') ?? '';

function playTurn() {
    if (dilemmaWaiting()) {
        showEvent();
        return;
    }
    const outputBefore = playedOutput();
    simulation.tick();
    playGameTurn(outputBefore);
}

turnKey?.addEventListener('click', playTurn);

// While a dilemma waits, the key says it opens it (is-waiting, header.css).
subscribeGame(() => {
    if (!turnKey) return;
    const waiting = dilemmaWaiting();
    turnKey.classList.toggle('is-waiting', waiting);
    turnKey.setAttribute('aria-label', waiting ? 'A dilemma waits: decide it first' : label);
    turnKey.title = waiting ? 'A dilemma waits for your choice before the next turn' : '';
});

