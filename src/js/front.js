// front.js - The floating boxes over the page share one stack, over the header and the
// ticker (--z-floating, tokens.css): the view windows (view-window.js), the POI popup
// (pois.js), the options menu (options-menu.js) and the tooltips (tooltips.js). The box
// opened, pressed or given the focus last lies on top: bringToFront() puts it there, and
// each box takes its z-index from its place in the stack (--stack, set here). A box comes
// up with the boxes opened from it, such as the tooltips of a window's numbers, so
// pressing a window never hides its own tooltips. A press anywhere in a box, before
// anything inside handles it, or the focus coming into it brings it up. Escape closes the one
// on top, whichever it is, and pressed again, the next one.
import { isClosing } from './closing.js';

const FLOATING = '.view-window, .tooltip-popup, .options-menu';

// The boxes, bottom first, and the box each was opened from, if any.
const stack = [];
const owners = new Map();

// The floating box an element lies in, or null.
export function floatingBoxOf(element) {
    return element?.closest?.(FLOATING) ?? null;
}

// seen: the boxes already raised, so no chain of owners can go round forever.
function raise(box, seen = new Set()) {
    if (seen.has(box)) return;
    seen.add(box);
    const at = stack.indexOf(box);
    if (at >= 0) stack.splice(at, 1);
    stack.push(box);
    // The boxes opened from it come up after it, in their own order.
    stack.filter(other => owners.get(other) === box).forEach(other => raise(other, seen));
}

// Puts box on top of the stack, with the boxes opened from it over it. owner: the box it
// was opened from, which it comes up with from then on.
export function bringToFront(box, owner = null) {
    if (!box) return;
    if (owner && owner !== box) owners.set(box, owner);
    // Boxes no longer on the page (closed tooltips and popups) leave the stack.
    for (let index = stack.length - 1; index >= 0; index--) {
        if (stack[index].isConnected) continue;
        owners.delete(stack[index]);
        stack.splice(index, 1);
    }
    raise(box);
    stack.forEach((entry, index) => entry.style.setProperty('--stack', String(index + 1)));
}

// The place of a box in the stack, from 0 at the bottom; -1 for one never brought up.
export function stackPlace(box) {
    return stack.indexOf(box);
}

document.addEventListener('pointerdown', event => bringToFront(floatingBoxOf(event.target)), true);
document.addEventListener('focusin', event => bringToFront(floatingBoxOf(event.target)));

// Every box has its close key at the top of its thick left border (.close-key, buttons.css), which
// knows how to close it. Held down, Escape closes no more than one.
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat) return;
    const top = stack.findLast(box => box.isConnected && !box.hidden && !isClosing(box));
    top?.querySelector(':scope > .close-key')?.click();
});

