// turn.js - The turn key (#turn-key in index.html, placed in header.css): each press
// plays one turn. The world only moves on a turn: the simulation steps once
// (simulation.js) and its feeds publish the new numbers to the treemaps, the ledgers
// and the ticker, and the game plays a turn of the bloc played (game.js), which reads
// how far the market moved its output, and which the POI fact sheets follow. Whatever
// else is to change from one turn to the next goes in playTurn() too. A turn played
// while the views are still tweening the last one makes them go on from where they are.
// A month passing is heavier than a click: each turn played has its own sound (audio.js
// playTurnSound), breaks the signal everywhere at once (glitch.js glitchTurn), and sweeps
// a dark band down the screen (.vfx-turn, vfx.css) while the key's arrow turns once
// (is-turning, header.css); with reduced motion, the sound alone. While a dilemma waits
// for the player's choice (game.js), as in Democracy 4, the key plays no turn: it clicks,
// opens the event window that asks it (events.js), and says so.
import { simulation } from './simulation.js';
import { dilemmaWaiting, playedOutput, playGameTurn, subscribeGame } from './game.js';
import { showEvent } from './events.js';
import { playClickSound, playTurnSound } from './audio.js';
import { glitchTurn } from './glitch.js';
import { motionPreference } from './motion.js';

const turnKey = document.getElementById('turn-key');
const label = turnKey?.getAttribute('aria-label') ?? '';
const sweep = document.querySelector('.vfx-turn');

// Plays an animation that a class gives an element once more, from its start; the class
// comes off once it ends (below). None with reduced motion.
function playOnce(element, className) {
    if (!element || motionPreference.matches) return;
    element.hidden = false;
    element.classList.remove(className);
    void element.offsetWidth; // restart the animation
    element.classList.add(className);
}
sweep?.addEventListener('animationend', () => {
    sweep.classList.remove('is-sweeping');
    sweep.hidden = true;
});
turnKey?.addEventListener('animationend', () => turnKey.classList.remove('is-turning'));

// How a turn feels as it is played: its sound, its glitches, its sweep and the key's turn.
function feelTurn() {
    playTurnSound();
    glitchTurn();
    playOnce(sweep, 'is-sweeping');
    playOnce(turnKey, 'is-turning');
}

function playTurn() {
    if (dilemmaWaiting()) {
        playClickSound();
        showEvent();
        return;
    }
    feelTurn();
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

