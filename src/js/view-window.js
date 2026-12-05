// view-window.js - Moves the view windows over the globe (.view-window, layout.css): the
// briefing and the data view. Each opens at its own spot, centered on the first screen of
// the page; they lie on the page, so one bigger than the screen makes the page scroll to
// it. Dragging a window's title bar (drag.js) moves it anywhere within the screen's
// edges, as the page lies unscrolled, under the header's toggle keys and the ticker too,
// and so do the arrow keys while its title has the focus; in a direction where it is
// bigger than the screen, it stays at the edge. A double-click on the bar, or Enter,
// Space or Home on the title, puts it back at its own spot. The window touched last comes
// in front (is-front). Where each window was moved to is remembered between visits
// (storage.js), and kept within the screen whenever the screen or the window changes size.
// view-toggle.js opens and closes the windows, and calls raiseWindow() on each it opens.
import { readStored, writeStored } from './storage.js';
import { makeDraggable, withinScreen } from './drag.js';

// How far one arrow key press moves a window, in px.
const KEY_STEP_PX = 20;

const windows = [...document.querySelectorAll('.view-window')];

// The windows moved off their own spots: element -> { x, y }, its top left corner in px
// from the top left of the page, where <main>, which holds them, starts. A window not in
// it sits at its own spot (layout.css).
const moved = new Map();

const storageKey = view => `view-window-${view.id}`;

// Puts a moved window where it was moved to, kept within the screen, and any other back
// at its own spot. A window off screen (closed, or the content hidden) has no size to fit
// yet: the ResizeObserver places it again once it comes back.
function place(view) {
    const spot = moved.get(view);
    if (!spot) {
        view.style.removeProperty('left');
        view.style.removeProperty('top');
        return;
    }
    if (!view.offsetWidth) return;
    const { x, y } = withinScreen(view, spot.x, spot.y);
    spot.x = x;
    spot.y = y;
    view.style.left = `${Math.round(x)}px`;
    view.style.top = `${Math.round(y)}px`;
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

// Brings a window in front of the other.
export function raiseWindow(view) {
    windows.forEach(other => other.classList.toggle('is-front', other === view));
}

const KEY_STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function setUpMoving(view, bar, title) {
    makeDraggable(view, bar, {
        // The close key on the bar is a key, not part of the handle.
        skip: event => Boolean(event.target.closest('button')),
        // From the screen to the page: where <main> lies on the screen, as scrolled.
        onMove: (left, top) => {
            const origin = view.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
            moveTo(view, left - origin.left, top - origin.top);
        },
        onEnd: () => save(view)
    });

    bar.addEventListener('dblclick', (event) => {
        if (!event.target.closest('button')) putBack(view);
    });

    title.addEventListener('keydown', (event) => {
        const step = KEY_STEPS[event.key];
        if (step) {
            moveTo(view, view.offsetLeft + step[0] * KEY_STEP_PX, view.offsetTop + step[1] * KEY_STEP_PX);
            save(view);
        } else if (event.key === 'Enter' || event.key === ' ' || event.key === 'Home') {
            putBack(view);
        } else {
            return;
        }
        event.preventDefault();
    });
}

windows.forEach((view) => {
    restore(view);
    // In front once touched: pressed anywhere (before anything inside handles it), or
    // given the focus.
    view.addEventListener('pointerdown', () => raiseWindow(view), true);
    view.addEventListener('focusin', () => raiseWindow(view));
    // Placed again whenever its size changes, which includes coming on screen.
    new ResizeObserver(() => place(view)).observe(view);

    const bar = view.querySelector('.view-window-bar');
    const title = bar?.querySelector('.view-window-title');
    if (!bar || !title) {
        console.warn(`View window #${view.id} has no title bar with a title (.view-window-bar, .view-window-title), so it cannot be moved.`);
        return;
    }
    setUpMoving(view, bar, title);
});

// A screen that changes size changes the room the moved windows have.
window.addEventListener('resize', () => windows.forEach(place));
