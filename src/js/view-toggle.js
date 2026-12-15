// view-toggle.js - Opens and closes the view windows over the globe (layout.css): the
// data view (#data-view, with the charts and the ledgers) and the government window
// (#government-view, government.js). A window's header key opens and closes it, and is
// pressed while it is open; clicking the ticker opens and closes the data view too,
// clicking the game bar (game-bar.js) the government window, and the close key at the
// top of a window's thick left border closes it. A window that opens comes in front (view-window.js, which also
// moves the windows), and brings the content back if it was hidden (main-visibility.js).
// Whether each window is open is remembered between visits (storage.js), like where it
// was moved to (view-window.js); a first visit opens them as index.html has them. The
// briefing key opens the last point of interest instead (pois.js).
import { isMainVisible, setMainVisible } from './main-visibility.js';
import { raiseWindow } from './view-window.js';
import { readFlag, writeFlag } from './storage.js';

const views = {
    data: {
        element: document.getElementById('data-view'),
        key: document.getElementById('data-view-toggle'),
        name: 'data view'
    },
    government: {
        element: document.getElementById('government-view'),
        key: document.getElementById('government-view-toggle'),
        name: 'government'
    }
};

// Where whether a window is open is kept between visits (storage.js); id: a key of views.
const storageKey = id => `be-view-open-${id}`;

function isViewOpen(id) {
    const element = views[id]?.element;
    return Boolean(element) && !element.hidden;
}

function setViewOpen(id, open) {
    const view = views[id];
    if (!view?.element) return;
    view.element.hidden = !open;
    writeFlag(storageKey(id), open);
    view.key?.setAttribute('aria-pressed', String(open));
    view.key?.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${view.name}`);
    if (!open) return;
    raiseWindow(view.element);
    if (!isMainVisible()) setMainVisible(true);
}

// A header key, the ticker or the game bar: while the content is hidden, it brings the
// content back with its window open; otherwise it opens or closes the window.
export function toggleView(id) {
    setViewOpen(id, !isMainVisible() || !isViewOpen(id));
}

// Opens a window (and the content, if hidden), and brings it in front.
export function openView(id) {
    setViewOpen(id, true);
}

Object.entries(views).forEach(([id, view]) => {
    view.key?.addEventListener('click', () => toggleView(id));
    // The close key closes its window, and the focus, which was on it, goes on to the
    // window's header key.
    view.element?.querySelector('[data-view-close]')?.addEventListener('click', () => {
        setViewOpen(id, false);
        view.key?.focus();
    });
});
document.querySelector('.ticker')?.addEventListener('click', () => toggleView('data'));

// The state the page starts in: each window as it was left on the last visit, or else as
// index.html opens it; the keys' state follows.
Object.keys(views).forEach(id => setViewOpen(id, readFlag(storageKey(id), isViewOpen(id))));

