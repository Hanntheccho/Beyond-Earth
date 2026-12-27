// unfold.js - How what folds away inside a box opens and closes (factsheet.js): its height
// eases from nothing to all of it, or back, as it fades in or out (unfold), so what lies
// under it is pushed along rather than thrown; and a box some of whose content comes or
// goes eases to its new height, as what came fades in (easeHeight). One turned back midway
// goes back from where it is. While it moves, a box has is-unfolding, which cuts off what
// does not fit in it yet (base.css). What opens under a line shuts what was open before it, in one
// move, and comes into sight with its line (openUnder). With reduced motion, it all takes its
// place at once.
import { motionPreference } from './motion.js';

// How long a move takes, in ms: the further, the longer, within bounds.
const SHORTEST_MS = 180;
const LONGEST_MS = 380;
const MS_PER_PX = 0.25;
const msFor = way => Math.min(LONGEST_MS, SHORTEST_MS + Math.abs(way) * MS_PER_PX);

// What a height gets on top, in px: less than the finest fraction that layout keeps.
const HAIR = 0.001;

// How strongly a move slows down on its way: the power that takes the time left to the way
// left.
const SLOWING = 4;

// Each box on the move, with the frame that is to move it on.
const moves = new WeakMap();

// The box that a sheet scrolls in: a window's content, or a popup's text.
export const scrollerOf = node => node.closest('.view-window-body, .tooltip-text');

// Keeps a line where it is on the screen (from), whatever opens and shuts round it, or takes it
// only as far up as it takes to have all of what is under it (node) in sight too, or where that
// does not fit, to right under its section's title, which sticks at the top; or to where it is to
// be, if that is known, so far down the box they scroll in (at). Called with all of it as it will be
// in the end; returns what leads the line there, by scrolling their box, given how much of the way
// is done, from 0 to 1.
function bringAlong(line, node, from, at = null) {
    const scroller = scrollerOf(line);
    if (!scroller) return () => {};
    const title = line.closest('.factsheet-section')?.querySelector(':scope > .title-bar');
    const { top, bottom } = scroller.getBoundingClientRect();
    const height = node.getBoundingClientRect().bottom - line.getBoundingClientRect().top;
    const way = (at === null ? Math.max(top + (title?.offsetHeight ?? 0), Math.min(from, bottom - height)) : top + at) - from;
    return share => {
        // The box may move too, as its window opens, or is dragged.
        const moved = scroller.getBoundingClientRect().top - top;
        const off = line.getBoundingClientRect().top - moved - from - Math.round(way * share * devicePixelRatio) / devicePixelRatio;
        if (Math.abs(off) * devicePixelRatio >= 0.5) scroller.scrollTop += off;
    };
}

// Moves a box from one height, and one opacity, to another, in ms, then calls done; along, if
// given, hears on each frame how much of the way is done, from 0 to 1. The heights it
// goes through are all a whole number of the screen's px away from the last one: at a
// fraction of a px, each line of text under the box would round its own place, so they would
// shiver against each other all along, and shift once there. And each has a HAIR on top, as
// layout cuts down what it can not keep: short of the px it stands for by as little as a
// rounding error, a height would have lines halfway between two px round the other way.
function move(node, from, to, { ms = msFor(from.height - to.height), done, along = () => {} }) {
    const way = from.height - to.height;
    const place = left => {
        const short = Math.round(way * left * devicePixelRatio) / devicePixelRatio;
        node.style.height = `${Math.max(0, to.height + short + HAIR)}px`;
        node.style.opacity = to.opacity + (from.opacity - to.opacity) * left;
        along(1 - left);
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
// How a box stands: shut; open in full; or as it is drawn now, even midway through a move.
const SHUT = { height: 0, opacity: 0 };
const whole = node => ({ height: heightOf(node), opacity: 1 });
const drawn = node => (node.hidden ? SHUT : { height: heightOf(node), opacity: Number(getComputedStyle(node).opacity) });

// Opens a box, or closes it, which leaves it hidden.
export function unfold(node, isOpen) {
    const from = drawn(node);
    settle(node, true);
    const to = isOpen ? whole(node) : SHUT;
    if (motionPreference.matches || Math.abs(to.height - from.height) < 1) settle(node, isOpen);
    else move(node, from, to, { done: () => settle(node, isOpen) });
}

// Opens a box under a line, and shuts the others, what was open before it, all in one move, which
// leaves the line where it was pressed, or brings it up with the box, or to where it is to be (at,
// bringAlong).
export function openUnder(line, node, others = [], at = null) {
    const top = line.getBoundingClientRect().top;
    // The one that opens goes last, so on each frame it leads the line once the rest have moved.
    const boxes = [...others.filter(box => box.isConnected), node];
    const from = boxes.map(drawn);
    boxes.forEach(box => settle(box, box === node));
    const to = boxes.map(box => (box === node ? whole(box) : SHUT));
    const along = bringAlong(line, node, top, at);
    if (motionPreference.matches) {
        along(1);
        return;
    }
    const ms = msFor(Math.max(...boxes.map((box, index) => Math.abs(to[index].height - from[index].height))));
    boxes.forEach((box, index) => {
        const isLast = box === node;
        box.hidden = false;
        move(box, from[index], to[index], {
            ms,
            along: isLast ? along : undefined,
            done: () => {
                settle(box, isLast);
                if (isLast) along(1);
            }
        });
    });
}

// Makes a change to what a box holds, hiding some of its children or showing them, and
// eases it to the height that leaves it. line: the line it is open under, if any, which stays in
// sight with all of it, as when it opened (bringAlong).
export function easeHeight(node, change, line = null) {
    const top = line?.getBoundingClientRect().top;
    const from = whole(node);
    const hidden = [...node.children].filter(child => child.hidden);
    stop(node);
    change();
    const to = whole(node);
    if (!to.height) return;
    const along = line ? bringAlong(line, node, top) : undefined;
    if (motionPreference.matches) {
        along?.(1);
        return;
    }
    const ms = msFor(to.height - from.height);
    move(node, from, to, {
        ms,
        along,
        done: () => {
            stop(node);
            along?.(1);
        }
    });
    hidden.filter(child => !child.hidden).forEach(child => child.animate([{ opacity: 0 }, { opacity: 1 }], ms));
}

