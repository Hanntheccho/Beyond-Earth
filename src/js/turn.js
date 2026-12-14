// turn.js - The turn key (#turn-key in index.html, placed in header.css): each press
// plays one turn. The world only moves on a turn: the simulation steps once
// (simulation.js) and its feeds publish the new numbers to the treemaps, the ledgers
// and the ticker. Whatever else is to change from one turn to the next goes in
// playTurn() too. A turn played while the views are still tweening the last one makes
// them go on from where they are.
import { simulation } from './simulation.js';

function playTurn() {
    simulation.tick();
}

document.getElementById('turn-key')?.addEventListener('click', playTurn);
