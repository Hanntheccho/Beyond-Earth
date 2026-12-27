// feed-panels.js - The market window (#market-view in index.html; view-toggle.js opens and closes
// it, view-window.js moves it) and its panels, one per feed: the ledger of each (data-ledger), under
// its treemap, if it has one (treemap.js). A press on a row opens the market links of its bloc, corp
// or good under it (feed-links.js), and so does one on its tile, if that has nothing in it to open
// (treemap.js linkPointing), one at a time in all the window, until the next turn, which shuts it.
// Once a tile with more in it is opened, its own are on top of its members in their ledger. The
// members have none: what pushes one is what pushes the whole it is in.
// Each panel has a key down the window's thick left border that goes to it (section-keys.js), over
// the one that goes back to where the window was (way.js), before a key or a tile led elsewhere in
// it. The names of the feeds in the government window's budget open it on theirs (showFeed).
import { shutOpen } from './elements.js';
import { hasLinks, linksFlow } from './feed-links.js';
import { subscribeGame } from './game.js';
import { mountLedger } from './ledger.js';
import { mountSectionKeys } from './section-keys.js';
import { simulation } from './simulation.js';
import { openView } from './view-toggle.js';
import { createWay } from './way.js';

const view = document.getElementById('market-view');
const body = view.querySelector('.view-window-body');

// The panels, each named by its feed (data-section), and by the icon of its title.
const panels = [...body.querySelectorAll('[data-section]')];
export const feedSections = panels.map(panel => {
    const id = panel.dataset.section;
    return { id, text: id[0].toUpperCase() + id.slice(1), icon: panel.querySelector('.title-bar-name > img').getAttribute('src') };
});

// The rows open, and the level that each feed's treemap is at: the item opened there, or null for
// all of the feed.
const openRows = new Set();
const levels = new Map(feedSections.map(({ id }) => [id, null]));

const way = createWay(body, openRows, {
    onWay: hasWay => keys.setWay(hasWay),
    levels: () => [...levels.values()],
    prepare: place => feedSections.forEach(({ id }, index) => {
        const node = place.levels[index];
        if (node !== levels.get(id)) body.querySelector(`[data-treemap="${id}"]`).dispatchEvent(new CustomEvent('treemap:show', { detail: { node } }));
    })
});
function goTo(section, isAtOnce = false) {
    way.leave();
    if (!way.goTo(section, isAtOnce)) way.tidy();
}
const keys = mountSectionKeys(view, feedSections, { show: section => goTo(section), back: way.back });
keys.follow();
// A tile that is pressed leads to a level of its own, or to its row, further down.
body.addEventListener('treemap:open', way.leave);
// The back key in a title bar goes up a level, which may be where the last press led from: then
// there is nothing left to go back to.
body.addEventListener('click', ({ target }) => {
    if (target.closest('[data-treemap-back]')) queueMicrotask(way.tidy);
});

// Opens the window on a feed's panel, at once, for a press outside it; in a window that was shut,
// there is nothing to go back to.
export function showFeed(id) {
    const wasShut = view.hidden;
    openView('market');
    goTo(id, true);
    if (wasShut) way.forget();
}

// A turn shuts the row that is open, as all that it was read with moves on, and a new game has
// nothing to go back to.
let last = null;
subscribeGame(({ isChoosing, world }) => {
    const own = isChoosing ? null : world.blocKey;
    if (world.turn !== last?.turn) shutOpen(openRows);
    if (own !== last?.own) way.forget();
    last = { own, turn: world.turn };
});

// Each panel's ledger shows its feed's top items, or once its treemap is drilled into, those
// of the item opened (treemap.js tells the level on its board with a treemap:level event), in
// the order data-sort names. What they come to, all of the feed or the item opened, is at the
// end of their title bar, where it has a place for that (data-ledger-total).
panels.forEach(panel => {
    const feedId = panel.dataset.section;
    const host = panel.querySelector('[data-ledger]');
    const total = panel.querySelector('[data-ledger-total]');
    const feed = simulation.getFeed(feedId);
    const level = () => [levels.get(feedId) ?? feed.root].filter(Boolean);
    const redraws = [mountLedger(host, {
        feed,
        items: () => level().flatMap(({ children }) => children),
        sort: host.dataset.sort || 'value',
        opens: item => (hasLinks(item) ? () => [linksFlow(item)] : null),
        openRows,
        above: () => level().filter(hasLinks).map(linksFlow)
    })];
    if (total) redraws.push(mountLedger(total, { feed, items: level }));
    // Other rows, on another level, are drawn at once, even out of sight, as the way back counts on
    // where they are.
    document.addEventListener('treemap:level', ({ detail }) => {
        if (detail?.feedId !== feedId) return;
        const node = detail.node === feed.root ? null : detail.node;
        const isOther = node !== levels.get(feedId);
        levels.set(feedId, node);
        redraws.forEach(redraw => redraw(isOther));
    });
});

