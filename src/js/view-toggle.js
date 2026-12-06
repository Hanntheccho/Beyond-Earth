// view-toggle.js - Opens and closes the view windows over the globe (layout.css): the
// briefing (#briefing-view) and the data view (#data-view, with the treemaps and
// ledgers). Each header key opens and closes its own window, whatever the other one is
// doing, and is pressed while that window is open; clicking the ticker opens and closes
// the data view too, and the [×] key in a window's top left corner closes it. A window
// that opens comes in front (view-window.js, which also moves them), and brings the
// content back if it was hidden (main-visibility.js). Both open at the same spot,
// centered, so the page starts with the briefing alone, as index.html has it.
import { isMainVisible, setMainVisible } from './main-visibility.js';
import { raiseWindow } from './view-window.js';

const views = {
    briefing: {
        element: document.getElementById('briefing-view'),
        key: document.getElementById('briefing-view-toggle'),
        name: 'briefing view'
    },
    data: {
        element: document.getElementById('data-view'),
        key: document.getElementById('data-view-toggle'),
        name: 'data view'
    }
};

// id: 'briefing' or 'data'.
function isViewOpen(id) {
    const element = views[id]?.element;
    return Boolean(element) && !element.hidden;
}

export function setViewOpen(id, open) {
    const view = views[id];
    if (!view?.element) return;
    view.element.hidden = !open;
    view.key?.setAttribute('aria-pressed', String(open));
    view.key?.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${view.name}`);
    if (!open) return;
    raiseWindow(view.element);
    if (!isMainVisible()) setMainVisible(true);
}

// A header key or the ticker: while the content is hidden, it brings the content back
// with that window open; otherwise it opens or closes the window.
function toggleView(id) {
    setViewOpen(id, !isMainVisible() || !isViewOpen(id));
}

Object.entries(views).forEach(([id, view]) => {
    view.key?.addEventListener('click', () => toggleView(id));
    // The [×] key closes its window, and the focus, which was on it, goes on to the
    // window's header key.
    view.element?.querySelector('[data-view-close]')?.addEventListener('click', () => {
        setViewOpen(id, false);
        view.key?.focus();
    });
});
document.querySelector('.ticker')?.addEventListener('click', () => toggleView('data'));

// The keys' state follows the windows as index.html opens them.
Object.keys(views).forEach(id => setViewOpen(id, isViewOpen(id)));
