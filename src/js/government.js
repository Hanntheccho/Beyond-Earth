// government.js - The government window (#government-view in index.html, a view window
// like the market: view-toggle.js opens and closes it, view-window.js moves it). It holds
// the bloc the player governs, one section at a time behind its tab keys (view-window.js
// setUpTabs): each tab names a section of its fact sheet (factsheet.js), with the
// player's controls, but for the history tab, its history in charts (history.js). The
// top bar (top-bar.js) opens it on the section that explains what it shows. When the
// government falls, the window opens on its government section, which tells how it fell
// and offers a new game.
import { renderFactsheet } from './factsheet.js';
import { renderHistory } from './history.js';
import { subscribeGame } from './game.js';
import { openView } from './view-toggle.js';
import { setUpTabs } from './view-window.js';

const view = document.getElementById('government-view');
const sheet = view?.querySelector('[data-government-sheet]');
let stopSheet = null;
let shownOver = false;

// Each section is drawn in a box of its own, so nothing one leaves on its box reaches
// the next.
const selectTab = setUpTabs(view, tab => {
    if (!sheet) return;
    stopSheet?.();
    const host = document.createElement('div');
    sheet.replaceChildren(host);
    stopSheet = tab === 'history'
        ? renderHistory(host)
        : renderFactsheet(host, null, { sections: [tab], controls: true });
}, 'be-government-tab');

// Opens the window on a section: 'government', 'budget', 'policies', 'groups',
// 'movements', 'stats' or 'history'.
export function showGovernmentTab(tab) {
    selectTab(tab);
    openView('government');
}

// A fall is news the player must not miss.
subscribeGame(game => {
    const fallen = Boolean(game.world.over);
    if (fallen && !shownOver) showGovernmentTab('government');
    shownOver = fallen;
});

