// bloc-rings.js - The rings of the bloc played round the globe (.bloc-rings in index.html,
// bloc-rings.css), so how it stands shows with every window closed. On the outer one are its stats,
// each a meter bent along it, under its name and its value, with the signs of its crisis and its boom;
// and on the inner one, all the clout, split among its iggys. Both are as the government window has
// them, the clout in the very parts of its strip (factsheet.js ringLooks, strip.js), and a press on any
// of it opens that window there (government.js).
//
// They are drawn round the globe at its smallest (globe-room.js), once for each game and each size of
// the screen (createRings). After a turn or a move, only what is other than it was is written on them,
// as the page draws anew all that is; and nothing on them moves but their figures (tween.js). They fade
// out while the globe is zoomed in, and wherever other rings or a window take their place
// (bloc-rings.css).
import { element } from './elements.js';
import { ringLooks } from './factsheet.js';
import { subscribeGame } from './game.js';
import { globeRoom, RINGS_REACH } from './globe-room.js';
import { showGovernmentSection } from './government.js';
import { percent } from './numbers.js';
import { setPart, stripPart } from './strip.js';
import { appendSvg, CHAR_WIDTH } from './svg.js';
import { tweenFigures } from './tween.js';

const host = document.querySelector('.bloc-rings');

// How far out from the globe's edge each thing is, in px: the inner and the outer edge of the clout;
// the inner edge of the stats' keys, whose outer one is RINGS_REACH; the middle of their meters; and
// the foot of their names, and the top of them.
const CLOUT = [18, 38];
const KEYS = 41;
const METERS = 45;
const NAMES = [52, 60];
// Between two parts of the clout, two quarters of a meter, or two keys, in px.
const GAP = 2;
// How much of its place on the ring a stat's meter takes.
const METER_SHARE = 0.92;
// A sign's size, and its distance from the name or the sign before it, to the letters' size.
const SIGN_SIZE = 1.4;
const SIGN_GAP = 0.5;

const TURN = 2 * Math.PI;

// The shapes on rings round a middle, given where along them, as a share of the whole way round,
// clockwise from the top, and how far out, in px.
function shapesRound(middle) {
    const at = (share, radius) => [middle + radius * Math.sin(share * TURN), middle - radius * Math.cos(share * TURN)];
    const to = (share, radius) => at(share, radius).map(number => number.toFixed(1)).join(' ');
    const bend = (from, end, radius) => `A${radius} ${radius} 0 ${Math.abs(end - from) > 0.5 ? 1 : 0} ${end > from ? 1 : 0} ${to(end, radius)}`;
    return {
        at,
        line: (from, end, radius) => `M${to(from, radius)}${bend(from, end, radius)}`,
        area: (from, end, inner, outer) => `path("M${to(from, outer)}${bend(from, end, outer)}L${to(end, inner)}${bend(end, from, inner)}Z")`
    };
}

// Sets an attribute that is other than it was.
function write(node, name, value) {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

// Puts what is drawn on the rings, rather than being as big as they are, in its place there.
function placeAt(node, [x, y]) {
    node.style.setProperty('--x', `${x.toFixed(1)}px`);
    node.style.setProperty('--y', `${y.toFixed(1)}px`);
}

// A key as big as the rings, which its area of them (clip-path) cuts down.
function ringKey(className, press) {
    const key = element('button', `btn-plain ${className}`.trim());
    key.type = 'button';
    key.addEventListener('click', press);
    return key;
}

// The place of a stat on the outer ring, one of so many (count): { key, fill }, the key that covers it,
// and what fills it with how the stat stands. It is drawn on svg, with the keys of its signs after that.
// All of it reads from left to right, the meter too, so in the ring's lower half it goes the other way
// round. letters: { size, width }, the names' size, and what each letter takes, in px.
function statPlace(svg, { id, name }, index, count, radius, letters, { at, line, area }) {
    const place = 1 / count;
    const middle = (index + 0.5) * place;
    const way = Math.cos(middle * TURN) < -0.01 ? -1 : 1;

    // Its meter, cut in quarters as every meter is (base.css).
    const half = (way * place * METER_SHARE) / 2;
    const quarter = (Math.abs(half) * TURN * (radius + METERS)) / 2;
    const quarters = [quarter - GAP / 2, GAP, quarter - GAP, GAP, quarter - GAP, GAP, quarter].map(length => length.toFixed(2)).join(' ');
    const filledTo = level => line(middle - half, middle - half + 2 * half * level, radius + METERS);
    appendSvg(svg, 'path', { class: 'bloc-rings-meter', 'stroke-dasharray': quarters, d: filledTo(1) });
    const meter = appendSvg(svg, 'path', { 'stroke-dasharray': quarters });

    // Its name, its value and its signs, together in the middle of its place, on a line that goes on
    // past it on either side.
    const foot = radius + NAMES[way > 0 ? 0 : 1];
    const length = 2 * place * TURN * foot;
    const signWidth = letters.size * (SIGN_SIZE + SIGN_GAP);
    appendSvg(svg, 'path', { id: `bloc-rings-${index}`, d: line(middle - way * place, middle + way * place, foot) });
    const words = appendSvg(appendSvg(svg, 'text'), 'textPath', { href: `#bloc-rings-${index}` });
    appendSvg(words, 'tspan', {}, `${name} `);
    const figure = appendSvg(words, 'tspan');
    let signs = [];
    // What the figure ends on, as it may still be on its way there.
    let shown = '';

    const gap = GAP / 2 / (TURN * (radius + KEYS));
    const key = ringKey('bloc-rings-key', () => showGovernmentSection('stats', id));
    key.style.clipPath = area(index * place + gap, (index + 1) * place - gap, radius + KEYS, radius + RINGS_REACH);

    function fill({ value, state, title, signs: own }) {
        const text = percent(value);
        const tone = state ? ` is-${state}` : '';
        write(meter, 'class', `bloc-rings-level${tone}`);
        write(meter, 'd', value > 0 ? filledTo(value) : '');
        write(figure, 'class', `bloc-rings-value${tone}`);
        if (text !== shown) figure.textContent = shown = text;
        write(key, 'title', title);
        write(key, 'aria-label', `${name}: ${text}. Opens what moves it`);

        const wide = `${name} ${text}`.length * letters.width;
        const start = (length - wide - own.length * signWidth) / 2;
        write(words, 'startOffset', start.toFixed(1));
        const look = list => list.map(({ outerHTML }) => outerHTML).join();
        own.forEach((sign, order) => {
            const along = (start + wide + (order + 1) * signWidth - (letters.size * SIGN_SIZE) / 2) / length;
            placeAt(sign, at(middle + way * place * (2 * along - 1), radius + (NAMES[0] + NAMES[1]) / 2));
        });
        if (look(own) === look(signs)) return;
        signs.forEach(sign => sign.remove());
        signs = own;
        svg.after(...signs);
    }
    return { key, fill };
}

// The inner ring: { parts, fill }, a part of the clout for each iggy, by its icon, as on the strip
// (strip.js), and what fills them with how it is split.
function cloutRing(iggys, radius, { at, area }) {
    const [inner, outer] = CLOUT.map(edge => radius + edge);
    const around = TURN * inner;
    const parts = new Map(iggys.map(({ id, icon, look }) => [id, stripPart(ringKey('', () => showGovernmentSection('iggys', id)), icon, look)]));
    const ends = new Map();
    function fill(split) {
        let from = 0;
        split.forEach(({ id, look, label }) => {
            const part = parts.get(id);
            setPart(part, look);
            write(part, 'aria-label', label);
            // It ends on whole px, so one that has hardly moved stays where it is.
            const [first, last] = [from, from + look.share].map(share => Math.round(share * around) / around);
            from += look.share;
            if (ends.get(id) === `${first} ${last}`) return;
            ends.set(id, `${first} ${last}`);
            const gap = Math.min(GAP / around, last - first) / 2;
            part.style.clipPath = area(first + gap, last - gap, inner, outer);
            placeAt(part, at((first + last) / 2, (inner + outer) / 2));
        });
    }
    return { parts: [...parts.values()], fill };
}

// The rings round a globe of that radius: { face, fill }, the box that holds them, and what fills them
// with how the bloc stands, as ringLooks has it, which says at first what goes on them.
function createRings({ stats, iggys }, radius) {
    const { fontSize, letterSpacing } = getComputedStyle(host);
    const size = parseFloat(fontSize);
    const letters = { size, width: size * CHAR_WIDTH + (parseFloat(letterSpacing) || 0) };
    const side = 2 * (radius + RINGS_REACH);
    const shapes = shapesRound(side / 2);
    const face = element('div', 'bloc-rings-face');
    face.style.width = face.style.height = `${side}px`;
    const svg = appendSvg(face, 'svg', { viewBox: `0 0 ${side} ${side}`, 'aria-hidden': 'true' });
    const places = stats.map((stat, index) => statPlace(svg, stat, index, stats.length, radius, letters, shapes));
    const clout = cloutRing(iggys, radius, shapes);
    svg.before(...places.map(({ key }) => key));
    face.append(...clout.parts);
    return {
        face,
        fill: looks => {
            places.forEach(({ fill }, index) => fill(looks.stats[index]));
            clout.fill(looks.iggys);
        }
    };
}

if (host) {
    let game = null;
    let room = null;    // globeRoom, once the page is laid out
    let rings = null;   // those on show, and the game they are of
    let ringsOf = null;

    function draw() {
        if (!room.hasRings || game.isChoosing) {
            rings = null;
            host.replaceChildren();
            return;
        }
        const looks = ringLooks(game, showGovernmentSection);
        if (!rings || ringsOf !== game) {
            rings = createRings(looks, room.radius);
            ringsOf = game;
            host.replaceChildren(rings.face);
        }
        rings.fill(looks);
    }

    new ResizeObserver(() => {
        const next = globeRoom();
        if (next.radius === room?.radius && next.hasRings === room.hasRings) return;
        room = next;
        rings = null;
        if (game) draw();
    }).observe(host);
    subscribeGame(current => {
        game = current;
        if (room) tweenFigures(host, game, draw);
    });
}

