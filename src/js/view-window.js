// view-window.js - Moves the view windows over the globe (.view-window, layout.css): the
// market and the government window. Each opens at its own spot, between the top bar and
// the ticker (layout.css); the page never scrolls (base.css). Dragging a window from anywhere
// on it but its keys, links and scrollbar (drag.js) moves it anywhere within the screen's
// edges, over the top bar, the header's toggle keys, the turn panel and the ticker too
// (layout.css); in a direction where it is bigger than the screen, it stays at the edge. A
// double-click on its bare edges around its content, the thick left border above all, puts
// it back at its own spot. The window touched last comes in front, over the other floating
// boxes too (front.js). Where each window was moved to is remembered between visits
// (storage.js), and kept within the screen whenever the screen or the window changes
// size. view-toggle.js opens and closes the windows.
import { readStored, writeStored } from './storage.js';
import { makeDraggable, pressesControl, withinScreen } from './drag.js';

const windows = [...document.querySelectorAll('.view-window')];

// The windows moved off their own spots: element -> { x, y }, its top left corner in px
// from the top left of <main>, which holds them, under the top bar. A window not in it
// sits at its own spot (layout.css).
const moved = new Map();

const storageKey = view => `view-window-${view.id}`;

// Puts a moved window where it was moved to, kept within the screen, and any other back
// at its own spot. A window off screen (closed, or the content hidden) has no size to fit
// yet: the ResizeObserver places it again once it comes back.
function place(view) {
    const spot = moved.get(view);
    if (!spot) {
        view.style.removeProperty('inset');
        return;
    }
    if (!view.offsetWidth) return;
    // withinScreen counts from the screen's top left corner, the spot from <main>'s.
    const origin = view.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const fitted = withinScreen(view, spot.x + origin.left, spot.y + origin.top);
    spot.x = fitted.x - origin.left;
    spot.y = fitted.y - origin.top;
    // Placed by its left and top alone, which also lets go of the centering margins.
    view.style.inset = `${Math.round(spot.y)}px auto auto ${Math.round(spot.x)}px`;
}

function moveTo(view, x, y) {
    moved.set(view, { x, y });
    place(view);
}

function save(view) {
    const spot = moved.get(view);
    writeStored(storageKey(view), spot ? `${Math.round(spot.x)},${Math.round(spot.y)}` : '');
}

function putBack(view) {
    moved.delete(view);
    place(view);
    save(view);
}

// The spot a window was moved to on an earlier visit, if any. It is fitted to this
// screen once the window is on screen.
function restore(view) {
    const [x, y] = (readStored(storageKey(view)) || '').split(',').map(Number);
    if (Number.isFinite(x) && Number.isFinite(y)) moved.set(view, { x, y });
}

// A press on the window itself, not on anything in it: its content fills it inside its
// border, so that is a press on one of its bare edges. Only a double-click there puts it
// back, so double-clicking a word, a treemap tile or a chart key never does.
const onEdge = (event, view) => event.target === view;

function setUpMoving(view) {
    makeDraggable(view, view, {
        skip: event => pressesControl(event, view),
        // From the screen to the page: where <main> lies on the screen, as scrolled.
        onMove: (left, top) => {
            const origin = view.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
            moveTo(view, left - origin.left, top - origin.top);
        },
        onEnd: () => save(view)
    });

    view.addEventListener('dblclick', (event) => {
        if (onEdge(event, view)) putBack(view);
    });
}

windows.forEach((view) => {
    restore(view);
    // Placed again whenever its size changes, which includes coming on screen.
    new ResizeObserver(() => place(view)).observe(view);
    setUpMoving(view);
});

// A screen that changes size changes the room the moved windows have.
window.addEventListener('resize', () => windows.forEach(place));

