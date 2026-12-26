// strip.js - Strips (.factsheet-strip, factsheet.css): a whole split into its parts, in one
// line, in the fact sheets (factsheet.js): the bloc's people among the affys, all the
// clout among the iggys, and a law's vote among them. Each part is as wide as its
// share of the whole, by its icon, unless it is too small for one, over the color of what it
// means. A strip that stays on show as its parts change eases them from where they are to
// their new places (easeStrip); with reduced motion, they are there at once.
import { element, iconImage } from './elements.js';
import { motionPreference } from './motion.js';

// A part with less than this share of its strip goes without its icon, as it is too small
// for one.
const SMALL_PART = 0.05;

// How long the parts take to their new places, in ms: the further one has to go, the longer,
// within bounds.
const SHORTEST_MS = 300;
const LONGEST_MS = 600;
const MS_PER_PX = 1;
// How long they wait before they set off, in ms: the first frame after a change takes a while
// to draw, and they would skip that part of their way.
const WAIT_MS = 50;

const TONES = ['positive', 'negative', 'neutrale'];

// Sets what a part shows:
//   share    how much of the whole it is, from 0 to 1, which makes its width
//   tone     what it means, "positive", "negative" or "neutrale", which colors it; the text
//            color without one
//   depth    how much of that there is, from 0 to 1: the more, the deeper the color
//   title    its tooltip
//   figure   what it says in place of its icon, as text, if anything
//   order    its place in the strip, if that is not where it is on the page
//   isAimed  whether what is pointed at elsewhere is about it, which outlines it as if it
//            were pointed at itself
//   reach    how near what it stands for is to being there to choose, from 0 to 1: the
//            nearer, the brighter its icon; null once it is
export function setPart(part, { share, depth, tone = '', title, figure = '', order = 0, isAimed = false, reach = null }) {
    part.style.setProperty('--share', share.toFixed(3));
    part.style.setProperty('--depth', depth.toFixed(3));
    part.style.order = String(order);
    part.title = title;
    TONES.forEach(name => part.classList.toggle(`is-${name}`, name === tone));
    part.classList.toggle('is-small', share < SMALL_PART);
    part.classList.toggle('is-aimed', isAimed);
    part.classList.toggle('is-waiting', reach !== null);
    part.style.setProperty('--reach', (reach ?? 1).toFixed(3));
    // The last figure stays as it fades out.
    if (figure) part.querySelector('.factsheet-strip-figure').textContent = figure;
    part.classList.toggle('has-figure', Boolean(figure));
}

// A part of a strip, made of node, a key or not: its color, and on it, its icon, and the
// figure that can take the icon's place; look: what it shows (setPart).
export function stripPart(node, icon, look) {
    node.classList.add('factsheet-strip-part');
    node.append(element('span', 'factsheet-strip-color'), iconImage(icon), element('span', 'factsheet-strip-figure'));
    setPart(node, look);
    return node;
}

// What moves in each strip that does.
const moves = new WeakMap();

const middleOf = ({ left, width }) => left + width / 2;

// Makes a change to a strip's parts (setPart), and eases each from where it is drawn now, even
// midway through a move, to its new place: its color slides and stretches, and what shows on
// it slides along, unstretched. Nothing but transforms move, so no frame of it lays out or
// paints anything.
export function easeStrip(strip, change) {
    const parts = [...strip.children];
    const drawn = () => parts.map(part => part.firstElementChild.getBoundingClientRect());
    const from = drawn();
    moves.get(strip)?.forEach(motion => motion.cancel());
    moves.delete(strip);
    change();
    if (motionPreference.matches) return;
    const to = drawn();
    const furthest = Math.max(...to.map(({ left, right }, index) => Math.max(Math.abs(left - from[index].left), Math.abs(right - from[index].right))));
    if (furthest < 1) return;
    const timing = { duration: Math.min(LONGEST_MS, SHORTEST_MS + furthest * MS_PER_PX), easing: 'ease', delay: WAIT_MS, fill: 'backwards' };
    // What shows on each part, read before anything moves, as each move would have the page
    // work out its styles again for the next read.
    const showing = parts.map(part => [...part.children].slice(1).filter(node => getComputedStyle(node).opacity > 0));
    moves.set(strip, parts.flatMap((part, index) => {
        const [was, is] = [from[index], to[index]];
        if (!is.width) return [];
        const slide = `translateX(${middleOf(was) - middleOf(is)}px)`;
        return [
            part.firstElementChild.animate({ transform: [`translateX(${was.left - is.left}px) scaleX(${was.width / is.width})`, 'none'] }, timing),
            ...showing[index].map(node => node.animate({ transform: [slide, 'none'] }, timing))
        ];
    }));
}

