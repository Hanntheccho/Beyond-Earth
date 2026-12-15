// closing.js - Closes a floating box (front.js: a view window, the POI popup, the options
// menu or a tooltip) the way it opened, backwards: closeBox() gives it is-closing, whose
// animation (float-out, base.css) plays before the box is hidden or taken off the page.
// With reduced motion there is none, so the box goes at once. A box opened again while it
// closes stays (cancelClose). While it closes, a box takes no pointer (base.css).

// The boxes closing now, each with what stops its closing.
const closing = new Map();

// Whether box is closing.
export const isClosing = box => closing.has(box);

// Plays box's closing animation, then calls done, which hides it or takes it off the
// page. A box already closing goes on as it was.
export function closeBox(box, done) {
    if (!box || closing.has(box)) return;
    box.classList.add('is-closing');
    const animation = box.getAnimations?.().find(item => item.animationName === 'float-out');
    // Done once: when the animation ends, or when anything but cancelClose stops it.
    const finish = () => {
        if (closing.get(box) !== stop) return;
        closing.delete(box);
        done();
        box.classList.remove('is-closing');
    };
    // Taking the class away ends the animation, whose end then finds nothing to finish.
    const stop = () => {
        closing.delete(box);
        box.classList.remove('is-closing');
    };
    closing.set(box, stop);
    if (animation) animation.finished.then(finish, finish);
    else finish();
}

// Keeps box open if it is closing. Returns whether it was.
export function cancelClose(box) {
    const stop = closing.get(box);
    if (!stop) return false;
    stop();
    return true;
}

