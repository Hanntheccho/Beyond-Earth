// government.js - The government window (#government-view in index.html, a view window
// like the market: view-toggle.js opens and closes it, view-window.js moves it). It holds
// the bloc the player governs on one page, with the player's controls: the sections of
// its fact sheet (factsheet.js) in GOVERNMENT_SECTIONS: its government, its stats, how its
// people split between the affys, the situations it is in and the events still felt, its
// iggys, statutes, policies and budget, over the bloc's icon, faint, as its POI's popup has
// it, whose preview of the bloc has some of the same sections, in brief. Each folds away
// under its title. The top bar's numbers (top-bar.js), the turn panel's rows (turn.js), the ticker's
// stats and headlines (ticker.js) and the signs on the globe (globe-signs.js) each open it on the
// section that explains what they show, scrolled to it, and open the very thing they name there, if
// they name one (showGovernmentSection). When the government falls, the window opens on its
// government section, which tells how it fell.
import { renderFactsheet } from './factsheet.js';
import { subscribeGame } from './game.js';
import { getPois, showPoiArt } from './poi-data.js';
import { openView } from './view-toggle.js';

// The fact sheet's sections the window shows; the sheet keeps them in its own order
// (factsheet.js SECTIONS).
export const GOVERNMENT_SECTIONS = ['government', 'stats', 'affys', 'situations', 'events', 'iggys', 'statutes', 'policies', 'budget'];

const view = document.getElementById('government-view');
const sheet = view?.querySelector('[data-government-sheet]');
const body = view?.querySelector('.view-window-body');
let shownOver = false;

// The sections folded away stay so between visits, under this key (storage.js).
const FOLDED_STORAGE_KEY = 'be-folded-government';
const shown = sheet ? renderFactsheet(sheet, null, { sections: GOVERNMENT_SECTIONS, controls: true, foldedKey: FOLDED_STORAGE_KEY }) : null;

// Opens the window on a section, one of GOVERNMENT_SECTIONS, unfolded and scrolled so that
// it starts at the top of the window's content. The scroll waits for a render already on its
// way (the sheet draws in a microtask, factsheet.js), so it lands on the section as drawn. id: what
// is to open there too, such as a situation, if anything; for one that is no longer there, such as
// a situation that has ended, it stays at the section.
export function showGovernmentSection(section, id = null) {
    openView('government');
    shown?.open(section);
    queueMicrotask(() => {
        const node = sheet?.querySelector(`[data-section="${CSS.escape(section)}"]`);
        if (!body || !node) return;
        body.scrollTop += node.getBoundingClientRect().top - body.getBoundingClientRect().top;
        if (id) shown?.show(section, id);
    });
}

// The icon behind it is the bloc played's, its POI's (data/pois.json).
let artFor = null;
subscribeGame(({ world }) => {
    if (!view || artFor === world.blocKey) return;
    artFor = world.blocKey;
    getPois().then(pois => {
        if (artFor === world.blocKey) showPoiArt(view, pois.find(poi => poi.dataKey === world.blocKey));
    }).catch(error => console.error('[Government] The POIs could not be read, so the window has no icon behind it.', error));
});

// A fall is news the player must not miss.
subscribeGame(game => {
    const fallen = Boolean(game.world.over);
    if (fallen && !shownOver) showGovernmentSection('government');
    shownOver = fallen;
});

