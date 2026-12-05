// drag.js - Lets the pointer drag an element by a handle: the view windows by their title
// bars (view-window.js), the options menu by its top bar (options-menu.js) and the
// tooltips by themselves (tooltips.js). The element only follows once the pointer has
// moved DRAG_THRESHOLD_PX from where it went down, so a click or a double-click on the
// handle never moves it; from then on the pointer is captured and the element has
// is-dragging. Each caller places the element itself: onMove(left, top) gets where its
// top left corner should go, in px from the top left of the screen, and onEnd() runs once
// a drag that moved it is over.

// How far the pointer must move before the element follows it, in px.
const DRAG_THRESHOLD_PX = 4;

// left and top (px from the top left of the screen, or of the page as it lies unscrolled)
// kept so the element stays within the screen's edges, or at the top left edge in a
// direction where it is bigger than the screen.
export function withinScreen(element, left, top) {
    const { clientWidth, clientHeight } = document.documentElement;
    return {
        x: Math.max(0, Math.min(left, clientWidth - element.offsetWidth)),
        y: Math.max(0, Math.min(top, clientHeight - element.offsetHeight))
    };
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
