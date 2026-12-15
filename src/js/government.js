// government.js - The government window (#government-view in index.html, a view window
// like the data view: view-toggle.js opens and closes it, view-window.js moves it). It
// holds the fact sheet of the bloc the player governs (factsheet.js), with the
// player's controls, one section at a time: the tab keys over it ([data-government-tab],
// each naming a factsheet.js section) pick which, and the one last picked is
// remembered between visits (storage.js). When the player's government falls, the
// window opens on its government section, which tells how it fell and offers a new game.
import { renderFactsheet, SECTIONS } from './factsheet.js';
import { subscribeGame } from './game.js';
import { openView } from './view-toggle.js';
import { readStored, writeStored } from './storage.js';

const TAB_STORAGE_KEY = 'be-government-tab';

const view = document.getElementById('government-view');
const sheet = view?.querySelector('[data-government-sheet]');
const tabs = view ? [...view.querySelectorAll('[data-government-tab]')] : [];
let stopSheet = null;
let shownOver = false;

function show(tab) {
    if (!sheet) return;
    const id = SECTIONS.includes(tab) ? tab : 'government';
    tabs.forEach(key => key.setAttribute('aria-pressed', String(key.dataset.governmentTab === id)));
    stopSheet?.();
    stopSheet = renderFactsheet(sheet, null, { sections: [id], controls: true });
    sheet.closest('.view-window-body')?.scrollTo({ top: 0 });
    writeStored(TAB_STORAGE_KEY, id);
}

tabs.forEach(key => key.addEventListener('click', () => show(key.dataset.governmentTab)));
show(readStored(TAB_STORAGE_KEY));

// A fall is news the player must not miss.
subscribeGame(game => {
    const fallen = Boolean(game.world.over);
    if (fallen && !shownOver) {
        show('government');
        openView('government');
    }
    shownOver = fallen;
});

