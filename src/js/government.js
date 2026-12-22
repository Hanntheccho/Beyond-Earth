// government.js - The government window (#government-view in index.html, a view window
// like the market: view-toggle.js opens and closes it, view-window.js moves it). It holds
// the bloc the player governs on one page, with the player's controls: the sections of
// its fact sheet (factsheet.js) in GOVERNMENT_SECTIONS, the same as a POI popup's data
// side, so a bloc reads alike in both: its government, situations and the events still
// felt, its budget, groups, policies and stats, then its market sections (its output, its
// members under their treemap, and its market links). The top bar's numbers (top-bar.js),
// the turn panel's rows (turn.js) and the ticker's headlines (ticker.js) each open it on
// the section that explains what they show, scrolled to it. When the government falls, the
// window opens on its government section, which tells how it fell and offers a new game.
import { renderFactsheet } from './factsheet.js';
import { subscribeGame } from './game.js';
import { openView } from './view-toggle.js';

// The fact sheet's sections the window shows; the sheet keeps them in its own order
// (factsheet.js SECTIONS).
export const GOVERNMENT_SECTIONS = ['government', 'situations', 'events', 'budget', 'groups', 'policies', 'stats', 'market'];

const view = document.getElementById('government-view');
const sheet = view?.querySelector('[data-government-sheet]');
const body = view?.querySelector('.view-window-body');
let shownOver = false;

if (sheet) renderFactsheet(sheet, null, { sections: GOVERNMENT_SECTIONS, controls: true });

// Opens the window on a section, one of GOVERNMENT_SECTIONS, scrolled so that it starts at
// the top of the window's content. The scroll waits for a render already on its way (the
// sheet draws in a microtask, factsheet.js), so it lands on the section as drawn.
export function showGovernmentSection(section) {
    openView('government');
    queueMicrotask(() => {
        const node = sheet?.querySelector(`[data-section="${CSS.escape(section)}"]`);
        if (!body || !node) return;
        body.scrollTop += node.getBoundingClientRect().top - body.getBoundingClientRect().top;
    });
}

// A fall is news the player must not miss.
subscribeGame(game => {
    const fallen = Boolean(game.world.over);
    if (fallen && !shownOver) showGovernmentSection('government');
    shownOver = fallen;
});

