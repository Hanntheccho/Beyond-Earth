// view-toggle.js - Opens and closes the view windows over the globe (layout.css): the
// market (#market-view), the government window (#government-view, government.js) and the
// event window (#event-view, events.js). The first two have a key, pressed while the
// window is open: the market the MondayMarket key in the ticker, the government window the
// bloc's name in the top bar (top-bar.js). A press on it opens the window, brings it in
// front if it is open behind another, and closes it if it is the one in front. The top
// bar's numbers, the turn panel's rows (turn.js), the ticker's stats and headlines
// (ticker.js) and what is on and round the globe (globe-signs.js, bloc-rings.js) open the government window on one of its sections (openView, through
// government.js), the names of the feeds in its budget the market on theirs (through
// feed-panels.js), events.js opens and closes the event window (openView, closeView), and the
// close key at the top of a window's thick left border closes it. A window that opens comes in front of every floating
// box (front.js; view-window.js moves the windows); it rises into place as it opens and sinks
// away as it closes (base.css, closing.js), and counts as closed from the moment it starts
// to. Whether a window with a key is open is remembered between visits
// (storage.js), like where it was moved to (view-window.js); a first visit opens them as
// index.html has them. The event window starts closed, as no event outlasts the visit.
import { bringToFront, stackPlace } from './front.js';
import { cancelClose, closeBox, isClosing } from './closing.js';
import { readFlag, writeFlag } from './storage.js';

const views = {
    market: {
        element: document.getElementById('market-view'),
        key: document.querySelector('.ticker-market')
    },
    government: {
        element: document.getElementById('government-view'),
        key: document.querySelector('.top-bar-name')
    },
    event: {
        element: document.getElementById('event-view'),
        key: null
    }
};

// Where whether a window is open is kept between visits (storage.js); id: a key of views.
const storageKey = id => `be-view-open-${id}`;

function isViewOpen(id) {
    const element = views[id]?.element;
    return Boolean(element) && !element.hidden && !isClosing(element);
}

function setViewOpen(id, open) {
    const view = views[id];
    if (!view?.element) return;
    if (view.key) writeFlag(storageKey(id), open);
    view.key?.setAttribute('aria-pressed', String(open));
    if (open) {
        cancelClose(view.element);
        view.element.hidden = false;
        bringToFront(view.element);
    } else if (!view.element.hidden) {
        closeBox(view.element, () => { view.element.hidden = true; });
    }
}

// Whether a window is open over every other open window.
function isInFront(id) {
    const place = stackPlace(views[id].element);
    return isViewOpen(id) && Object.entries(views).every(([other, view]) => other === id || !isViewOpen(other) || stackPlace(view.element) < place);
}

// A window's key: closes the window if it is open in front, and otherwise opens it, or
// brings it in front of the others.
function toggleView(id) {
    setViewOpen(id, !isInFront(id));
}

// Closes every window, for the first screen (start.js).
export function closeViews() {
    Object.keys(views).forEach(id => setViewOpen(id, false));
}

// Opens a window and brings it in front. Returns whether it was not there already.
export function openView(id) {
    const wasThere = isInFront(id);
    setViewOpen(id, true);
    return !wasThere;
}

// Closes a window.
export function closeView(id) {
    setViewOpen(id, false);
}

Object.entries(views).forEach(([id, view]) => {
    view.key?.addEventListener('click', () => toggleView(id));
    // The close key closes its window, as Escape does (front.js), and the focus, if it was in it,
    // goes on to the window's key.
    view.element?.querySelector('[data-view-close]')?.addEventListener('click', () => {
        const hadFocus = view.element.contains(document.activeElement);
        setViewOpen(id, false);
        if (hadFocus) view.key?.focus();
    });
});

// The state the page starts in: each window with a key as it was left on the last visit,
// or else as index.html opens it, and the keys' state follows; any other closed.
Object.entries(views).forEach(([id, view]) => setViewOpen(id, view.key ? readFlag(storageKey(id), isViewOpen(id)) : false));

