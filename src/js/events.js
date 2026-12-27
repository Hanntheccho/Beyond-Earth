// events.js - The event window (#event-view in index.html): what has just happened to the
// bloc played, as Democracy 4 shows it, in the fact sheet's event section (factsheet.js):
// an event, or a dilemma, whose options wait for the player's choice (game.js
// applyChoice). It opens by itself on the turn that brings one, comes up again from the
// turn panel (turn.js) or the dilemma's headline (ticker.js) while it waits, as no turn is
// played until the government decides, and closes once the player has chosen, has taken
// note of an event (its key with data-event-done), or plays on, and when a new game starts.
// A game taken up again (save.js) opens it for a dilemma that still waits alone.
import { renderFactsheet } from './factsheet.js';
import { subscribeGame } from './game.js';
import { closeView, openView } from './view-toggle.js';

export const EVENT_SECTIONS = ['event'];

const view = document.getElementById('event-view');
const sheet = view?.querySelector('[data-event-sheet]');
if (sheet) renderFactsheet(sheet, null, { sections: EVENT_SECTIONS, controls: true });

// Opens the event window, in front, or if it is there already, has a dilemma's answers light up for
// a moment (is-calling, factsheet.css), as they are what is waited for. Returns whether it opened.
export function showEvent() {
    if (openView('event')) return true;
    const answers = sheet?.querySelector('.factsheet-choices');
    if (answers) {
        answers.classList.remove('is-calling');
        void answers.offsetWidth; // restart the animation
        answers.classList.add('is-calling');
        answers.scrollIntoView({ block: 'nearest' });
    }
    return false;
}

view?.addEventListener('click', event => {
    if (event.target.closest('[data-event-done]')) closeView('event');
});

// The game and the turn the window last opened by itself for, so it opens once for each
// event, however often the game publishes; and whether a dilemma waited when last seen.
let shownGame = null;
let shownTurn = -1;
let waited = false;
subscribeGame(game => {
    const { world } = game;
    const waiting = Boolean(world.bloc.dilemma) && !world.over;
    if (game.resumed && shownGame === null && !waiting) {
        shownGame = game;
        shownTurn = world.turn;
    }
    const fresh = world.news.some(item => item.type === 'event') && (shownGame !== game || shownTurn !== world.turn);
    if (fresh) {
        shownGame = game;
        shownTurn = world.turn;
        showEvent();
    } else if ((waited && !waiting) || (!waiting && !world.news.some(item => item.type === 'event'))) {
        // Just answered, or nothing to show: a turn with no event, or a new game.
        closeView('event');
    }
    waited = waiting;
});

