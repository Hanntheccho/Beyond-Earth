// drag.js - Lets the pointer drag an element by a handle: the view windows (view-window.js),
// the options menu (options-menu.js), the tooltips (tooltips.js) and the POI popup
// (pois.js), each by itself, but for its own controls and scrollbar (pressesControl).
// The element only follows once the pointer has moved DRAG_THRESHOLD_PX from where it
// went down, so a click or a double-click on the handle never moves it; from then on the
// pointer is captured and the element has is-dragging. Each caller places the element
// itself: onMove(left, top) gets where its top left corner should go, in px from the top
// left of the screen, and onEnd() runs once a drag that moved it is over.

// How far the pointer must move before a press turns into a drag, in px: for the elements
// here, and for the globe (globe.js).
export const DRAG_THRESHOLD_PX = 4;

// The element's size in px as laid out, its fractions of a px included and transforms (a
// pop-up animation's scale) left out: offsetWidth and offsetHeight round to whole px, and
// getBoundingClientRect() follows transforms.
function layoutSize(element) {
    const style = getComputedStyle(element);
    const px = (...values) => values.reduce((sum, value) => sum + (parseFloat(value) || 0), 0);
    let width = px(style.width);
    let height = px(style.height);
    if (style.boxSizing !== 'border-box') {
        width += px(style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth);
        height += px(style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth);
    }
    return { width, height };
}

// left and top (px from the top left of the screen, or of the page as it lies unscrolled)
// kept so the element stays within the screen's edges, or at the top left edge in a
// direction where it is bigger than the screen. Whole px, rounded down at the far edges:
// an element a fraction of a px past one would stick out of the screen.
export function withinScreen(element, left, top) {
    const { clientWidth, clientHeight } = document.documentElement;
    const { width, height } = layoutSize(element);
    return {
        x: Math.max(0, Math.min(Math.round(left), Math.floor(clientWidth - width))),
        y: Math.max(0, Math.min(Math.round(top), Math.floor(clientHeight - height)))
    };
}

// A press on one of an element's own controls (links, keys, form fields and their labels)
// or on a scrollbar, its own or that of a box in it that scrolls (the POI popup's text):
// past the width or height that box's content shows in. For an element that is its own
// handle, such a press must not drag it.
export function pressesControl(event, element) {
    const target = event.target;
    if (target.closest('a, button, input, select, textarea, label')) return true;
    const scrolls = target.scrollHeight > target.clientHeight || target.scrollWidth > target.clientWidth;
    return element.contains(target) && scrolls
        && (event.offsetX > target.clientWidth || event.offsetY > target.clientHeight);
}

// skip(event): true for a press on the handle that must not drag (a key on it...).
export function makeDraggable(element, handle, { skip = () => false, onMove, onEnd = () => {} }) {
    handle.addEventListener('pointerdown', (down) => {
        if (down.button !== 0 || skip(down)) return;
        const box = element.getBoundingClientRect();
        // Where on the element it was grabbed, so that point stays under the pointer.
        const grabX = down.clientX - box.left;
        const grabY = down.clientY - box.top;
        let dragging = false;

        const follow = (move) => {
            if (move.pointerId !== down.pointerId) return;
            if (!dragging) {
                if (Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY) < DRAG_THRESHOLD_PX) return;
                dragging = true;
                try { handle.setPointerCapture(down.pointerId); } catch { /* the pointer is already up */ }
                element.classList.add('is-dragging');
                window.getSelection()?.removeAllRanges();
            }
            onMove(move.clientX - grabX, move.clientY - grabY);
        };
        const stop = (end) => {
            if (end.pointerId !== down.pointerId) return;
            document.removeEventListener('pointermove', follow);
            document.removeEventListener('pointerup', stop);
            document.removeEventListener('pointercancel', stop);
            if (!dragging) return;
            element.classList.remove('is-dragging');
            onEnd();
        };
        document.addEventListener('pointermove', follow);
        document.addEventListener('pointerup', stop);
        document.addEventListener('pointercancel', stop);
    });
}
