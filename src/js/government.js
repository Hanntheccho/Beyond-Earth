// government.js - The government window (#government-view in index.html, a view window
// like the market: view-toggle.js opens and closes it, view-window.js moves it). It holds
// the bloc the player governs on one page, with the player's controls: the sections of
// its fact sheet (factsheet.js) in GOVERNMENT_SECTIONS: its government, its stats, how its
// people split between the affys, the situations it is in and the events still felt, its
// iggys, statutes, policies and budget, over the bloc's icon, faint, as its POI's popup has
// it, whose preview of the bloc has some of the same sections, in brief. Each folds away
// under its title, and has a key down the window's thick left border that goes to it, over the one
// that goes back to where the window was. The top bar's numbers (top-bar.js), the turn panel's rows (turn.js), the ticker's
// stats and headlines (ticker.js) and the signs on the globe (globe-signs.js) each open it on the
// section that explains what they show, scrolled to it, and open the very thing they name there, if
// they name one (showGovernmentSection). When the government falls, the window opens on its
// government section, which tells how it fell.
import { backKey, element, sideKey } from './elements.js';
import { renderFactsheet, SECTION_TITLES } from './factsheet.js';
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

// The keys down the window's thick left border (.side-keys, buttons.css): one for each section, by
// the icon of its title, lit while any of the section is in sight, so the lit ones say what part of
// the page is on the screen, and disabled while there is no such section, as when no event is felt;
// and last, the way back, while there is one.
const keys = new Map(GOVERNMENT_SECTIONS.map(section => {
    const { text, icon } = SECTION_TITLES[section];
    return [section, sideKey(text, icon, () => shown?.show(section), { isBare: true })];
}));
const back = backKey(() => shown?.back());
const column = element('div', 'side-keys');
column.setAttribute('role', 'group');
column.setAttribute('aria-label', 'Sections');
column.append(...keys.values(), back);
view?.querySelector('.close-key').after(column);

// How much of the window's foot, in percent, a section has to reach past to be in sight.
const EDGE = 5;
const watcher = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    keys.get(target.dataset.section)?.classList.toggle('is-in-sight', isIntersecting);
}), { root: body, rootMargin: `0px 0px -${EDGE}% 0px` });

// Follows the sections as they were last drawn.
function followSections() {
    watcher.disconnect();
    keys.forEach((key, section) => {
        const node = sheet.querySelector(`[data-section="${section}"]`);
        key.disabled = !node;
        if (node) watcher.observe(node);
        else key.classList.remove('is-in-sight');
    });
}

// The sections folded away stay so between visits, under this key (storage.js).
const FOLDED_STORAGE_KEY = 'be-folded-government';
const shown = sheet ? renderFactsheet(sheet, null, {
    sections: GOVERNMENT_SECTIONS, controls: true, foldedKey: FOLDED_STORAGE_KEY,
    onDraw: followSections, onWay: hasWay => { back.hidden = !hasWay; }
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

// A fall is news the player must not miss.
subscribeGame(game => {
    const fallen = Boolean(game.world.over);
    if (fallen && !shownOver) showGovernmentSection('government');
    shownOver = fallen;
});

