// view-window.js - Moves the view windows over the globe (.view-window, layout.css): the
// market and the government window. Each opens at its own spot, centered between the top
// bar and the ticker; the page never scrolls (base.css). Dragging a window from anywhere
// on it but its keys, links and scrollbar (drag.js) moves it anywhere within the screen's
// edges, over the top bar, the header's toggle keys and the ticker too (layout.css); in a
// direction where it is bigger than the screen, it stays at the edge. A double-click on
// its bare edges around its content, the thick left border above all, puts it back at
// its own spot. The window touched last comes in front, over the other floating boxes
// too (front.js). Where each window was moved to is remembered between visits
// (storage.js), and kept within the screen whenever the screen or the window changes
// size. view-toggle.js opens and closes the windows. A window with sections has tab keys
// over its content (setUpTabs, below).
import { readStored, writeStored } from './storage.js';
import { makeDraggable, pressesControl, withinScreen } from './drag.js';
import { motionPreference } from './motion.js';

// A window's tab keys: the [data-tab] keys in its .view-window-tabs row. Pressing one shows
// its section through show(id), scrolled to the top, and the key stays pressed; the one
// last pressed is the one the window opens on, between visits too (storage.js, under
// storageKey). Returns a function that picks a tab by its id, the first tab for an
// unknown one.
export function setUpTabs(view, show, storageKey) {
    const keys = view ? [...view.querySelectorAll('.view-window-tabs [data-tab]')] : [];
    const ids = keys.map(key => key.dataset.tab);
    function select(id) {
        const tab = ids.includes(id) ? id : ids[0];
        keys.forEach(key => key.setAttribute('aria-pressed', String(key.dataset.tab === tab)));
        writeStored(storageKey, tab);
        show(tab);
        view.querySelector('.view-window-body')?.scrollTo({ top: 0 });
    }
    keys.forEach(key => key.addEventListener('click', () => select(key.dataset.tab)));
    if (keys.length) select(readStored(storageKey));
    return select;
}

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

// A window's height when last seen on screen, which a change of content eases from.
const heights = new Map();

// Eases a window's height from what it was to what its content now makes it: held at the
// old height, then sent to the new one under the is-fitting transition (layout.css),
// and let go once there, so it follows its content again. With reduced motion, or off
// screen, it just takes the new height.
function fitHeight(view) {
    const height = view.offsetHeight;
    const last = heights.get(view);
    if (view.classList.contains('is-fitting')) return;
    heights.set(view, height);
    if (!last || !height || Math.abs(height - last) < 1 || motionPreference.matches) return;
    view.style.height = `${last}px`;
    view.getBoundingClientRect();
    view.classList.add('is-fitting');
    view.style.height = `${height}px`;
    const done = event => {
        if (event && (event.target !== view || event.propertyName !== 'height')) return;
        view.removeEventListener('transitionend', done);
        clearTimeout(fallback);
        view.classList.remove('is-fitting');
        view.style.removeProperty('height');
        // The content may have changed again on the way: ease to it as well.
        fitHeight(view);
    };
    // In case the transition never runs (no time to it, or the window hidden meanwhile).
    const fallback = setTimeout(done, parseFloat(getComputedStyle(view).transitionDuration) * 1000 + 100);
    view.addEventListener('transitionend', done);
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
    // Placed again whenever its size changes, which includes coming on screen, and eased
    // to the new height when its content made it change.
    new ResizeObserver(() => {
        place(view);
        fitHeight(view);
    }).observe(view);
    setUpMoving(view);
});

// A screen that changes size changes the room the moved windows have.
window.addEventListener('resize', () => windows.forEach(place));

