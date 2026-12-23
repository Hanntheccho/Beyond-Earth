// unfold.js - How what folds away inside a box opens and closes (factsheet.js): its height
// eases from nothing to all of it, or back, as it fades in or out (unfold), so what lies
// under it is pushed along rather than thrown; and a box some of whose content comes or
// goes eases to its new height, as what came fades in (easeHeight). One turned back midway
// goes back from where it is. While it moves, a box has is-unfolding, which cuts off what
// does not fit in it yet (base.css). With reduced motion, it all takes its place at once.
import { motionPreference } from './motion.js';

// How long a move takes, in ms: the further, the longer, within bounds.
const SHORTEST_MS = 180;
const LONGEST_MS = 380;
const MS_PER_PX = 0.25;

// What a height gets on top, in px: less than the finest fraction that layout keeps.
const HAIR = 0.001;

// How strongly a move slows down on its way: the power that takes the time left to the way
// left.
const SLOWING = 4;

// Each box on the move, with the frame that is to move it on.
const moves = new WeakMap();

// Moves a box from one height, and one opacity, to another, then calls done. The heights it
// goes through are all a whole number of the screen's px away from the last one: at a
// fraction of a px, each line of text under the box would round its own place, so they would
// shiver against each other all along, and shift once there. And each has a HAIR on top, as
// layout cuts down what it can not keep: short of the px it stands for by as little as a
// rounding error, a height would have lines halfway between two px round the other way.
function move(node, from, to, done) {
    const way = from.height - to.height;
    const ms = Math.min(LONGEST_MS, SHORTEST_MS + Math.abs(way) * MS_PER_PX);
    const place = left => {
        const short = Math.round(way * left * devicePixelRatio) / devicePixelRatio;
        node.style.height = `${Math.max(0, to.height + short + HAIR)}px`;
        node.style.opacity = to.opacity + (from.opacity - to.opacity) * left;
    };
    let start;
    const go = now => {
        start ??= now;
        const left = Math.max(0, 1 - (now - start) / ms) ** SLOWING;
        if (!left) return done();
        place(left);
        moves.set(node, requestAnimationFrame(go));
    };
    node.classList.add('is-unfolding');
    place(1);
    moves.set(node, requestAnimationFrame(go));
    return ms;
}

function stop(node) {
    cancelAnimationFrame(moves.get(node));
    moves.delete(node);
    node.style.height = node.style.opacity = '';
    node.classList.remove('is-unfolding');
}

// Has a box open or shut at once, even midway through a move.
export function settle(node, isOpen) {
    stop(node);
    node.hidden = !isOpen;
}

// A box's height, with its fraction of a px, which what lies under it would jump by at the
// end otherwise.
const heightOf = node => node.getBoundingClientRect().height;

// Opens a box, or closes it, which leaves it hidden.
export function unfold(node, isOpen) {
    const isShut = node.hidden;
    const from = {
        height: isShut ? 0 : heightOf(node),
        opacity: isShut ? 0 : Number(getComputedStyle(node).opacity)
    };
    settle(node, true);
    const to = isOpen ? { height: heightOf(node), opacity: 1 } : { height: 0, opacity: 0 };
    if (motionPreference.matches || Math.abs(to.height - from.height) < 1) settle(node, isOpen);
    else move(node, from, to, () => settle(node, isOpen));
}

// Makes a change to what a box holds, hiding some of its children or showing them, and
// eases it to the height that leaves it.
export function easeHeight(node, change) {
    const from = { height: heightOf(node), opacity: 1 };
    const hidden = [...node.children].filter(child => child.hidden);
    stop(node);
    change();
    if (motionPreference.matches || !heightOf(node)) return;
    const ms = move(node, from, { height: heightOf(node), opacity: 1 }, () => stop(node));
    hidden.filter(child => !child.hidden).forEach(child => child.animate([{ opacity: 0 }, { opacity: 1 }], ms));
}

