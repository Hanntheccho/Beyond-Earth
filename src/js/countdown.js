// countdown.js - Countdowns (.countdown, base.css): how many turns off something is, as a small
// triangle for each, pointing on, as the one on the turn key does (assets/btn/next.svg), as each
// is a press of it. They stand in groups, so they are told at a glance and need no number beside
// them; the tooltip of what they count down to has it. The same in the fact sheets (factsheet.js)
// and the turn panel (turn.js), which only say where they go and give them the color of what is
// coming.
import { appendSvg } from './svg.js';

// The most triangles there are: with more turns to go than that, a small plus goes before them,
// for however many more there are. And how many stand in a group.
const MOST = 12;
const GROUP = 3;

// A triangle's size in px, half as wide as it is tall, as the turn key's; the room after each,
// and what more there is after a group, and after the plus; and the plus's own size, and the
// width of its lines.
const WIDTH = 5;
const HEIGHT = 10;
const GAP = 1;
const GROUP_GAP = 3;
const PLUS = 8;
const PLUS_LINE = 2;

// The plus's outline, in the middle of the height.
const ARM = (PLUS - PLUS_LINE) / 2;
const PLUS_PATH = `M0 ${HEIGHT / 2 - PLUS_LINE / 2}h${ARM}v${-ARM}h${PLUS_LINE}v${ARM}h${ARM}v${PLUS_LINE}h${-ARM}v${ARM}h${-PLUS_LINE}v${-ARM}h${-ARM}z`;

// A countdown of that many turns, the furthest off first, with the whole groups nearest to the
// end, so the next to go is always the first. className: the class of its color, if it has one
// of its own.
export function countdown(turns, className = '') {
    const node = document.createElement('span');
    node.className = `countdown ${className}`.trim();
    node.setAttribute('aria-hidden', 'true');
    const isMore = turns > MOST;
    let path = isMore ? PLUS_PATH : '';
    let x = isMore ? PLUS + GAP + GROUP_GAP : 0;
    for (let left = Math.min(turns, MOST); left > 0; left--) {
        path += `M${x} 0l${WIDTH} ${HEIGHT / 2}l${-WIDTH} ${HEIGHT / 2}z`;
        x += WIDTH;
        if (left > 1) x += GAP + ((left - 1) % GROUP ? 0 : GROUP_GAP);
    }
    const svg = appendSvg(node, 'svg', { width: x, height: HEIGHT, viewBox: `0 0 ${x} ${HEIGHT}` });
    appendSvg(svg, 'path', { d: path });
    return node;
}

