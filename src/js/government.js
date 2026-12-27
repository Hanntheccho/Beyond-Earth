// government.js - The government window (#government-view in index.html, a view window
// like the market: view-toggle.js opens and closes it, view-window.js moves it). It holds
// the bloc the player governs on one page, with the player's controls: the sections of
// its fact sheet (factsheet.js) in GOVERNMENT_SECTIONS: its government, its stats, how its
// people split between the affys, the situations it is in and the events still felt, its
// iggys, statutes, policies and budget, over the bloc's icon, faint, as its POI's popup has
// it, whose preview of the bloc has some of the same sections, in brief. Each folds away
// under its title, and has a key down the window's thick left border that goes to it, over the one
// that goes back to where the window was (section-keys.js). The top bar's numbers (top-bar.js), the
// turn panel's rows (turn.js), the ticker's stats and headlines (ticker.js) and the signs on the
// globe (globe-signs.js) each open it on the section that explains what they show, scrolled to it,
// and open the very thing they name there, if they name one (showGovernmentSection).
import { renderFactsheet, SECTION_TITLES } from './factsheet.js';
import { subscribeGame } from './game.js';
import { getPois, showPoiArt } from './poi-data.js';
import { mountSectionKeys } from './section-keys.js';
import { openView } from './view-toggle.js';

// The fact sheet's sections the window shows; the sheet keeps them in its own order
// (factsheet.js SECTIONS).
export const GOVERNMENT_SECTIONS = ['government', 'stats', 'affys', 'situations', 'events', 'iggys', 'statutes', 'policies', 'budget'];

const view = document.getElementById('government-view');
const sheet = view?.querySelector('[data-government-sheet]');

// The keys down the window's thick left border (section-keys.js). A section that is not there, as
// when no event is felt, has its key disabled.
const keys = view ? mountSectionKeys(view, GOVERNMENT_SECTIONS.map(id => ({ id, ...SECTION_TITLES[id] })), {
    show: section => shown?.show(section),
    back: () => shown?.back()
}) : null;

// The sections folded away stay so between visits, under this key (storage.js).
const FOLDED_STORAGE_KEY = 'be-folded-government';
const shown = sheet ? renderFactsheet(sheet, null, {
    sections: GOVERNMENT_SECTIONS, controls: true, foldedKey: FOLDED_STORAGE_KEY,
    onDraw: keys.follow, onWay: keys.setWay
}) : null;

// Opens the window on a section, one of GOVERNMENT_SECTIONS, unfolded and scrolled so that
// it starts at the top of the window's content. The scroll waits for a render already on its
// way (the sheet draws in a microtask, factsheet.js), so it lands on the section as drawn. id: what
// is to open there too, such as a situation, if anything; for one that is no longer there, such as
// a situation that has ended, it stays at the section. In a window that was shut, there is nothing to
// go back to.
export function showGovernmentSection(section, id = null) {
    const wasShut = view?.hidden;
    openView('government');
    queueMicrotask(() => {
        shown?.show(section, id, { fromAfar: true });
        if (wasShut) shown?.forget();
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

