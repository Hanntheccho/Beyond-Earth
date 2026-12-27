// tween.js - How the page's numbers get from what they were to what they are, when a turn or a move
// changes them: everywhere the same way. The ledgers (ledger.js), the treemaps (treemap.js) and the
// ticker (ticker.js) keep their numbers and tween those. Elsewhere, what shows them is filled anew
// each time, with texts: in the top bar (top-bar.js), the turn panel (turn.js) and the government
// window (factsheet.js), tweenFigures() finds the ones that have changed. A turn played mid-tween
// goes on from what is on the screen, and with reduced motion, every number is there at once.
import { motionPreference } from './motion.js';
import { scrollerOf } from './unfold.js';

export const TWEEN_MS = 700;
export const ease = t => 1 - Math.pow(1 - t, 3);
export const lerp = (a, b, t) => a + (b - a) * t;

// A figure: a text that is a number, with its sign and its unit, if any, and no more. A date is none,
// nor is a number in the middle of a sentence.
const FIGURE = /^\s*([+-]?\d[\d,]*(?:\.\d+)?)(\s?[^\s\d]{0,4}\s*)$/;
// What a word has, and a unit has not.
const WORD = /\p{L}{3}/u;

// The figures that show in a host, by what each is of, as [key, node], the node being its text: by the
// first words in the smallest part of the host that has any beside it, such as a gauge's or a line's
// name, and its place among all of the same.
function figuresIn(host) {
    const words = new Map();
    const figures = [];
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node =>
        (node.nodeType === Node.TEXT_NODE ? NodeFilter.FILTER_ACCEPT : node.hidden ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP));
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (FIGURE.test(node.data)) figures.push(node);
        else if (WORD.test(node.data)) {
            for (let part = node.parentElement; part && part !== host && !words.has(part); part = part.parentElement) words.set(part, node.data);
        }
    }
    const counts = new Map();
    return figures.map(node => {
        let part = node.parentElement;
        while (part !== host && !words.has(part)) part = part.parentElement;
        const name = words.get(part) ?? '';
        const place = counts.get(name) ?? 0;
        counts.set(name, place + 1);
        return [`${name}#${place}`, node];
    });
}

// A number written as a figure has it: with as many decimals, and a sign before a gain where the
// figure has one.
const formats = new Map();
function write(value, digits, isSigned) {
    const key = `${digits}:${isSigned}`;
    if (!formats.has(key)) {
        formats.set(key, new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: isSigned ? 'exceptZero' : 'auto' }));
    }
    return formats.get(key).format(value);
}

// The texts on their way, by their nodes: { from, to, digits, isSigned, unit, text, written, start },
// text being what each ends on, as it was given, and written what it has now: only what changes is
// written, so a glitch in a text (glitch.js) runs its course.
const running = new Map();
let raf = 0;

function step(now) {
    raf = 0;
    running.forEach((tween, node) => {
        // One that has been replaced since, or was out of sight as it was to start, is left as it is.
        if (!node.isConnected || (tween.start === null && !isInSight(node.parentElement))) {
            running.delete(node);
            return;
        }
        tween.start ??= now;
        const progress = Math.min(1, (now - tween.start) / TWEEN_MS);
        const { from, to, digits, isSigned, unit, text } = tween;
        const next = progress < 1 ? write(lerp(from, to, ease(progress)), digits, isSigned) + unit : text;
        if (next !== tween.written) node.data = tween.written = next;
        if (progress === 1) running.delete(node);
    });
    if (running.size) raf = requestAnimationFrame(step);
}

// Whether a node is in sight in the box it scrolls in, if any.
function isInSight(node) {
    const box = scrollerOf(node)?.getBoundingClientRect();
    if (!box) return true;
    const { top, bottom } = node.getBoundingClientRect();
    return bottom > box.top && top < box.bottom;
}

function start(node, was) {
    const [[, before, unitBefore], [, after, unit]] = [was, node.data].map(text => FIGURE.exec(text));
    if (unitBefore !== unit) return;
    const [from, to] = [before, after].map(number => Number(number.replaceAll(',', '')));
    running.set(node, {
        from, to, unit, text: node.data, written: null, start: null,
        digits: (after.split('.')[1] ?? '').length, isSigned: /^[+-]/.test(before) || /^[+-]/.test(after)
    });
}

// Fills a host anew, by fill(), and tweens the figures in it that come out other than they were. of is
// what they are of, such as the game: from the figures of another, nothing tweens.
const lastOf = new WeakMap();
export function tweenFigures(host, of, fill) {
    const isSame = lastOf.get(host) === of;
    lastOf.set(host, of);
    if (!isSame || motionPreference.matches || document.hidden || host.closest('[hidden]')) {
        fill();
        return;
    }
    const before = new Map(figuresIn(host).map(([key, node]) => [key, node.data]));
    fill();
    figuresIn(host).forEach(([key, node]) => {
        const was = before.get(key);
        if (was !== undefined && was !== node.data) start(node, was);
    });
    if (running.size && !raf) raf = requestAnimationFrame(step);
}

