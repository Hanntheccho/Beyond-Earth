// glitch.js - Glitches: brief breaks in the signal all over the page, all run from here.
// None run with the GLITCHES screen effect turned off (body.vfx-off-glitch,
// display-options.js), with reduced motion, or while the page is hidden
// (glitchesAllowed).
//
// Every kind of glitch runs on a clock of its own (glitchAtRandom), at random moments, so
// no two kinds come in step:
// - Tears: an element on screen, anything from a word to a panel or an inline SVG (a
//   chart, a sparkline, a treemap), is run through its own copy of the #vfx-glitch
//   filter (index.html), which throws its rows sideways and lays a faint ghost over it.
// - Screen glitches: the glitch bars (.vfx-glitch-bar) flash across the screen for a few
//   frames, each frame at new rows, with new inks and dash patterns.
// - Aberration jolts: for a few frames, the page swaps its red and cyan split
//   (#vfx-aberration in index.html) for a three-way one (#vfx-aberration-rgb), its
//   red and blue thrown to new places on each frame, sideways and up or down, each its
//   own way; then it swaps back. None run while the aberration is turned off
//   (body.vfx-off-aberration).
// - Text: a stretch of text on screen breaks into random glyphs and settles back into
//   place one character at a time, left to right, like a terminal decoding a signal.
// - The globe: the 'globeglitch' window event (detail { strength, duration (ms) }) tells
//   globe.js to tear it in its shader, and its markers on screen tear along with it, each
//   at its own moment within that time, flaring up meanwhile (is-flaring, globe.css).
// - Single markers: one globe marker on screen tears on its own and keeps its faint look.
// Now and then a surge comes: for a moment, every glitch is SURGE_FACTOR times as strong.
//
// Panels and charts glitch as they come in (scroll-reveal.js, chart.js): their reveal
// animations stutter, the text coming in decodes from glyphs, a panel tears as it
// arrives, and a chart tears as its drawing ends. Tooltips glitch the same way as
// they open (tooltips.js), and a ledger's rows stutter, now and then, as they slide
// into a new order or flash (ledger.js). They are all found by the classes, animation
// names and elements those files use (REVEAL_PANEL and the rest), so their code knows
// nothing of it.
//
// How often and how hard each kind glitches is set at the top (settings); what each one
// picks and how it looks comes after. Nothing inside an element marked data-no-glitch
// (NO_GLITCH) is ever glitched.
import { motionPreference } from './motion.js';

// ------------------------------------------------------------------ settings

// Strength of a glitch: 0 is none and 1 the full size the sizes below describe; above 1
// goes further still. Each glitch takes a random value in STRENGTH.
const STRENGTH = [0.2, 2];

// How often and how long every glitch runs, as factors on the waits and lengths below.
// Each wait is divided by RATE, so a higher one glitches more often; each glitch's number
// of frames (the globe's tear: its time, GLOBE_MS) is multiplied by LENGTH, so a higher
// one lasts longer at the same speed. Glitches set off by what happens on the page
// (reveals, tooltips, the ledger) come as it happens, and surges keep their own timing.
const RATE = 1;
const LENGTH = 1;

// Surges: the wait between two and how long one lasts, both in ms, and how many times as
// strong every glitch is meanwhile. Durations follow the strength only up to the top of
// STRENGTH, so a surge hits harder without lasting longer.
const SURGE_WAIT_MS = [5000, 10000];
const SURGE_MS = [2000, 4000];
const SURGE_FACTOR = 10;

// The wait between two glitches of each kind, in ms (see glitchAtRandom).
const TEAR_WAIT_MS = [1000, 5000];
const SCREEN_WAIT_MS = [1000, 5000];
const ABERRATION_WAIT_MS = [2000, 10000];
const TEXT_WAIT_MS = [100, 500];
const GLOBE_WAIT_MS = [1000, 5000];
const MARKER_WAIT_MS = [100, 500];

// How long glitches last, set by kind rather than by clock: a tear runs the same frames
// whatever set it off, a clock, a globe glitch, a reveal or a tooltip.
// Tears take a number of frames in TEAR_FRAMES, ms each in TEAR_FRAME_MS; screen
// glitches likewise in SCREEN_FRAMES and SCREEN_FRAME_MS, and aberration jolts in
// ABERRATION_FRAMES and ABERRATION_FRAME_MS.
// The globe's tear lasts a number of ms in GLOBE_MS: globe.js draws it anew on each
// frame of its own. Text glitches take one frame per TEXT_FRAME_MS, and a number of
// frames in TEXT_FRAMES, from the first at no strength to the second at full strength.
const TEAR_FRAMES = [1, 2];
const TEAR_FRAME_MS = [100, 200];
const SCREEN_FRAMES = [2, 5];
const SCREEN_FRAME_MS = [40, 110];
const ABERRATION_FRAMES = [1, 2];
const ABERRATION_FRAME_MS = [200, 400];
const GLOBE_MS = [100, 450];
const TEXT_FRAMES = [5, 16];
const TEXT_FRAME_MS = 35;

// Tears at full strength: the farthest a row moves, as a share of the torn element's
// width, kept within TEAR_PX (in px), and the ghost's offset, as a share of that; how
// tall the noise's rows are, which the filter cuts into the torn rows, as a share of the
// element's height, kept within TEAR_ROW_PX (in px); and the ghost's opacity. The last
// two stay the same at any strength. So a tear keeps to the size of what it tears.
const TEAR_SHARE = 0.5;
const TEAR_PX = [8, 140];
const GHOST_SHARE = 0.4;
const TEAR_ROW_SHARE = 0.25;
const TEAR_ROW_PX = [6, 20];
const GHOST_ALPHA = 0.5;

// Sizes at full strength. Screen glitches: the height range of a bar, in px. Aberration
// jolts: the farthest the red and the blue are thrown from where they rest, along each
// axis, in px. Text: the longest stretch of one text that breaks, in characters, from the
// first at no strength to the second at full strength.
const BAR_HEIGHT_PX = [1, 16];
const ABERRATION_PX = 100;
const TEXT_STRETCH_CHARS = [6, 40];

// Reveals: while a panel or a chart comes in, its animations stutter, all in step. Once
// per REVEAL_TICK_MS they freeze (a chance of REVEAL_FREEZE_CHANCE), jump back or ahead
// by up to REVEAL_JUMP_MS of their time, times the strength (a chance of
// REVEAL_JUMP_CHANCE), or run on. The text coming in decodes from glyphs, at most
// REVEAL_DECODE_CHARS characters of each element, so a long paragraph is not held up.
const REVEAL_TICK_MS = [40, 120];
const REVEAL_FREEZE_CHANCE = 0.25;
const REVEAL_JUMP_CHANCE = 0.35;
const REVEAL_JUMP_MS = 150;
const REVEAL_DECODE_CHARS = 60;

// Ledgers: the chance that their rows stutter as they slide into a new order, or as one
// flashes.
const LEDGER_CHANCE = 0.3;

// ---------------------------------------------------------- targets and looks

const NO_GLITCH = '[data-no-glitch]';

// Tears: each tears one element on screen, picked among those not hidden in random order,
// trying at most TEAR_TRIES of them. An inline SVG is picked like any element, but never
// a part of one: it tears whole. No element larger than TEAR_MAX_AREA, as a share of the
// screen's area, is picked: a filter over a page-long wrapper costs much and shows
// little. TEAR_PAD_PX is the room, in px, a tear's filter leaves around what it tears
// besides, for what is drawn just outside it (shadows).
const TEAR_TRIES = 300;
const TEAR_MAX_AREA = 0.98;
const TEAR_PAD_PX = 16;

// Screen glitches: the bars' inks (one [data-ink] rule each in vfx.css), and their dash,
// gap and slide ranges, in px.
const BAR_INKS = ['body', 'faint', 'void'];
const BAR_DASH_PX = [8, 160];
const BAR_GAP_PX = [4, 220];
const BAR_SHIFT_PX = [-200, 200];

// Aberration jolts: the class on the root element that puts the page on the jolt filter
// (vfx.css).
const JOLT_CLASS = 'is-aberration-jolting';

// Text: where it is never corrupted (live regions, so screen readers do not announce
// noise, and form fields). Each glitch corrupts one text node on screen, picked among all
// those not hidden in random order, trying at most TEXT_TRIES of them. TEXT_GLYPHS are
// shown in place of corrupted characters, each picked at random, so one written twice
// comes up twice as often. Each must be a character the monospace font draws at the
// width of any letter, so the text never reflows: no spaces, nothing double width, and
// nothing outside the basic plane (no emoji), which a pick would split in half. A glyph
// beyond basic Latin must also be loaded with the font (text= in index.html's second
// font link), or it is drawn in a fallback font that can be wider or taller and shift
// the text, on phones most of all.
const TEXT_SKIP = `[aria-live], ${NO_GLITCH}, textarea, select`;
const TEXT_TRIES = 200;
const TEXT_GLYPHS = '█ABCDEFGHIJKLMNOPQRSTUVWXYZ█';

// The globe markers.
const MARKERS = '.globe-marker';

// Reveals: the classes and animation names of scroll-reveal.js and chart.js (see
// scroll-reveal.css and chart.css). A panel comes in as it gets REVEAL_SHOWN next to
// REVEAL_PANEL, and its text elements, which have REVEAL_COPY, follow one by one. A chart
// draws itself with the CHART_DRAW animation, and fades in each event tag with CHART_TAG.
const REVEAL_PANEL = 'scroll-reveal';
const REVEAL_SHOWN = 'is-inview';
const REVEAL_COPY = 'scroll-copy';
const CHART_DRAW = 'chart-reveal';
const CHART_TAG = 'chart-fade';

// Tooltips: the animation a tooltip opens with (tooltip.css), the blocks of its text that
// decode one by one, and how long after it opens tooltips.js may still fill its text in,
// in ms (each new filling decodes too).
const TOOLTIP_SHOW = 'tooltip-show-up';
const TOOLTIP_BLOCKS = 'p, h1, h2';
const TOOLTIP_FILL_MS = 1000;

// Ledgers: their hosts, whose rows ledger.js re-sorts in place and slides to their new
// places, and the animations a row flashes with (ledger.css).
const LEDGER_HOSTS = '[data-ledger]';
const LEDGER_FLASHES = ['ledger-flash-positive', 'ledger-flash-negative'];

const template = document.getElementById('vfx-glitch');
const bars = [...document.querySelectorAll('.vfx-glitch-bar')];
// The resting shift of the aberration's red, where its jolts start, and the jolt filter's
// shifts of its red and blue.
const aberrationRest = document.querySelector('#vfx-aberration > feOffset');
const [joltRed, joltBlue] = document.querySelectorAll('#vfx-aberration-rgb > feOffset');
// What sets the ghost's opacity in the filter. GHOST_ALPHA goes on it once, here, so every
// copy of the filter starts with it.
const ghostFade = template?.querySelector('[result="ghost"] > feFuncA');

if (!template) {
    console.warn('The glitch filter (#vfx-glitch) is missing: nothing can be torn.');
} else if (!template.querySelector('feOffset')) {
    console.warn('The glitch filter (#vfx-glitch) has no feOffset: tears will show no ghost.');
} else if (!ghostFade) {
    console.warn('The glitch filter (#vfx-glitch) has no feFuncA in its ghost: GHOST_ALPHA cannot fade it.');
}
ghostFade?.setAttribute('slope', String(GHOST_ALPHA));
if (!joltBlue) {
    console.warn('The jolt filter (#vfx-aberration-rgb) or one of its two feOffsets (red, then blue) is missing: the aberration cannot jolt.');
}

// --------------------------------------------------------------------- rules

const randomIn = ([min, max]) => min + Math.random() * (max - min);
const randomIntIn = ([min, max]) => Math.floor(randomIn([min, max + 1]));
const pick = list => list[Math.floor(Math.random() * list.length)];
const signed = () => Math.random() * 2 - 1;
const within = (value, [min, max]) => Math.min(Math.max(value, min), max);
// A random share of a jump's full size, never near none, either way.
const swing = () => randomIn([0.3, 1]) * (Math.random() < 0.5 ? -1 : 1);

let surging = false;

// A strength for one glitch: in STRENGTH, times SURGE_FACTOR during a surge.
const glitchStrength = () => randomIn(STRENGTH) * (surging ? SURGE_FACTOR : 1);

// The strength that sets how long a glitch lasts, which stops growing at the top of
// STRENGTH (see the surges).
const lastingStrength = strength => Math.min(strength, STRENGTH[1]);

// A number of frames, times LENGTH, and never none.
const lengthened = frames => Math.max(1, Math.round(frames * LENGTH));

// Plays one tear, screen glitch or aberration jolt: a number of frames in frames, times
// LENGTH, each lasting a number of ms in frameMs. draw runs as each frame starts, and end
// once the last is over.
function playFrames(frames, frameMs, draw, end) {
    let left = lengthened(randomIntIn(frames));
    (function nextFrame() {
        if (left === 0) {
            end();
            return;
        }
        left--;
        draw();
        setTimeout(nextFrame, randomIntIn(frameMs));
    })();
}

function glitchesAllowed() {
    return !document.body.classList.contains('vfx-off-glitch')
        && !motionPreference.matches
        && !document.hidden;
}

// Runs glitch(strength) now and then, on a clock of its own: each wait is a random number
// of ms in waitMs ([shortest, longest]), divided by RATE. A turn that comes while
// glitches are not allowed is skipped.
function glitchAtRandom(glitch, waitMs) {
    (function schedule() {
        setTimeout(() => {
            if (glitchesAllowed()) glitch(glitchStrength());
            schedule();
        }, randomIn(waitMs) / RATE);
    })();
}

// Surges come on a clock of their own too.
function surgeAtRandom() {
    setTimeout(() => {
        surging = true;
        setTimeout(() => {
            surging = false;
            surgeAtRandom();
        }, randomIn(SURGE_MS));
    }, randomIn(SURGE_WAIT_MS));
}

// ------------------------------------------------------------------- targets

const textBox = document.createRange();

// In the viewport, with a size, and not hidden by opacity or visibility, its own or a
// parent's (the globe markers while the content covers the globe). Takes an element, or
// a text node, which goes by its parent's visibility. Browsers without checkVisibility
// count such an element as visible.
function isOnScreen(node) {
    const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    if (!element) return false;
    let box;
    if (element === node) {
        box = element.getBoundingClientRect();
    } else {
        textBox.selectNodeContents(node);
        box = textBox.getBoundingClientRect();
    }
    const inViewport = box.width > 0 && box.height > 0
        && box.bottom > 0 && box.top < window.innerHeight
        && box.right > 0 && box.left < window.innerWidth;
    return inViewport && (element.checkVisibility?.({
        opacityProperty: true,
        visibilityProperty: true,
        checkOpacity: true,       // the older names of the two options above
        checkVisibilityCSS: true
    }) ?? true);
}

// Up to count items of list that pass test, tried in random order, at most maxTries of
// them (all of them by default).
function pickWhere(list, count, test = () => true, maxTries = Infinity) {
    const pool = Array.from(list);
    const picked = [];
    for (let tries = 0; picked.length < count && pool.length && tries < maxTries; tries++) {
        const index = Math.floor(Math.random() * pool.length);
        const item = pool[index];
        pool[index] = pool[pool.length - 1];
        pool.pop();
        if (test(item)) picked.push(item);
    }
    return picked;
}

// Up to count elements matching selector that are on screen now, picked at random.
function pickOnScreen(selector, count) {
    return pickWhere(document.querySelectorAll(selector), count, isOnScreen);
}

// ---------------------------------------------------------------------- tears

// Copies of the filter not in use, and how many were made.
const spareFilters = [];
let filterCount = 0;
// The tear running on each torn element: a promise that settles as it ends.
const tears = new Map();

function takeFilter() {
    if (spareFilters.length) return spareFilters.pop();
    const filter = template.cloneNode(true);
    filter.id = `vfx-glitch-${++filterCount}`;
    template.after(filter);
    return {
        filter,
        noise: filter.querySelector('feTurbulence'),
        rowShift: filter.querySelector('feDisplacementMap'),
        ghost: filter.querySelector('feOffset')
    };
}

// How far the farthest row of a tear moves, in px: a share of the torn element's width
// (from box), within TEAR_PX, times the strength, so a strong tear still throws past it.
function tearReach(box, strength) {
    return strength * within(box.width * TEAR_SHARE, TEAR_PX);
}

// Fits the filter to what it tears (box: its width and height in px): room on the sides
// of its region for the farthest row and its ghost (reach, see tearReach), so nothing
// thrown sideways is cut off; and the height of the noise's rows (see TEAR_ROW_SHARE).
function fitFilter({ filter, noise }, box, reach) {
    const marginX = (reach * (1 + GHOST_SHARE) + TEAR_PAD_PX) / Math.max(1, box.width);
    const marginY = TEAR_PAD_PX / Math.max(1, box.height);
    filter.setAttribute('x', String(-marginX));
    filter.setAttribute('y', String(-marginY));
    filter.setAttribute('width', String(1 + 2 * marginX));
    filter.setAttribute('height', String(1 + 2 * marginY));
    const rowPx = within(box.height * TEAR_ROW_SHARE, TEAR_ROW_PX);
    noise?.setAttribute('baseFrequency', `0 ${(1 / rowPx).toFixed(4)}`);
}

// One frame of a tear: new rows, the farthest thrown up to reach, and the ghost pulled to
// one side by a share of it.
function drawTear(copy, reach) {
    copy.noise?.setAttribute('seed', String(randomIntIn([1, 10000])));
    // The displacement map moves a row by scale * (value - 0.5), so the outermost rows
    // move at most the reach.
    copy.rowShift?.setAttribute('scale', (2 * reach * randomIn([0.4, 1])).toFixed(1));
    copy.ghost?.setAttribute('dx', (reach * GHOST_SHARE * swing()).toFixed(1));
}

// Tears the element for a few frames and returns a promise that settles once it is whole
// again. One already torn keeps that tear, whose promise is returned. The tear goes
// through a copy of the filter, fitted to the element and laid after its own filters, so
// those still apply; the copy is kept for later once the tear ends.
function tearElement(element, strength) {
    if (tears.has(element)) return tears.get(element);
    if (!template || !(strength > 0) || !glitchesAllowed()) return Promise.resolve();

    const ownFilter = element.style.filter;
    const filters = getComputedStyle(element).filter;
    const box = element.getBoundingClientRect();
    const reach = tearReach(box, strength);
    const copy = takeFilter();
    fitFilter(copy, box, reach);
    element.style.filter = `${filters === 'none' ? '' : `${filters} `}url(#${copy.filter.id})`;
    let settle;
    const tear = new Promise(resolve => { settle = resolve; });
    tears.set(element, tear);

    playFrames(TEAR_FRAMES, TEAR_FRAME_MS, () => drawTear(copy, reach), () => {
        element.style.filter = ownFilter;
        tears.delete(element);
        spareFilters.push(copy);
        settle();
    });
    return tear;
}

// The element an absolute one is placed against: its offsetParent, or, for an SVG
// element, which has none, its nearest positioned ancestor (a chart's SVG: its plot).
function placedAgainst(inner) {
    if ('offsetParent' in inner) return inner.offsetParent;
    let up = inner.parentElement;
    while (up && getComputedStyle(up).position === 'static') up = up.parentElement;
    return up;
}

// Whether the element holds an absolute or fixed element placed against something
// outside it: a filter makes its element the containing block of every such element
// inside, so that one would jump while it is torn. Hidden parts are skipped.
function holdsLooseElement(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT, {
        acceptNode: inner => (inner.hidden ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    while (walker.nextNode()) {
        const inner = walker.currentNode;
        const { position } = getComputedStyle(inner);
        if (position === 'fixed' || (position === 'absolute' && !element.contains(placedAgainst(inner)))) return true;
    }
    return false;
}

// Whether a tear may go on the element: not one already torn, inside an SVG or inside
// anything marked data-no-glitch, none larger than TEAR_MAX_AREA, and none holding a loose
// element. With onScreen, it must be on screen too.
function canTear(element, onScreen = true) {
    if (tears.has(element) || element.ownerSVGElement || element.closest(NO_GLITCH)) return false;
    const box = element.getBoundingClientRect();
    if (box.width * box.height > TEAR_MAX_AREA * window.innerWidth * window.innerHeight) return false;
    return (!onScreen || isOnScreen(element)) && !holdsLooseElement(element);
}

// What a tear may pick from: the elements in the page but its hidden parts (the hidden
// attribute) and what is inside an SVG, which canTear would always turn down.
function tearCandidates() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
        acceptNode: element => (element.hidden || element.ownerSVGElement
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT)
    });
    const candidates = [];
    while (walker.nextNode()) candidates.push(walker.currentNode);
    return candidates;
}

// Tears one element on screen.
function tearSomething(strength) {
    const [picked] = pickWhere(tearCandidates(), 1, canTear, TEAR_TRIES);
    if (picked) tearElement(picked, strength);
}

// ---------------------------------------------------------- screen glitches

let screenGlitching = false;

function placeBar(bar, strength) {
    bar.hidden = Math.random() > 0.25 + strength * 0.5;
    if (bar.hidden) return;
    const height = Math.max(BAR_HEIGHT_PX[0], Math.round(randomIn(BAR_HEIGHT_PX) * strength));
    bar.dataset.ink = pick(BAR_INKS);
    bar.style.setProperty('--bar-top', `${randomIn([0, 100]).toFixed(2)}%`);
    bar.style.setProperty('--bar-height', `${height}px`);
    bar.style.setProperty('--bar-dash', `${randomIntIn(BAR_DASH_PX)}px`);
    bar.style.setProperty('--bar-gap', `${randomIntIn(BAR_GAP_PX)}px`);
    bar.style.setProperty('--bar-shift', `${randomIntIn(BAR_SHIFT_PX)}px`);
}

function glitchScreen(strength) {
    if (screenGlitching) return;
    screenGlitching = true;
    playFrames(SCREEN_FRAMES, SCREEN_FRAME_MS, () => bars.forEach(bar => placeBar(bar, strength)), () => {
        bars.forEach(bar => { bar.hidden = true; });
        screenGlitching = false;
    });
}

// ----------------------------------------------------------- aberration jolts

let aberrationJolting = false;

// Puts the page on the jolt filter for a few frames, its red and blue thrown to new
// places on each, sideways and up or down, each its own way, then back on the resting
// split. Skipped while the aberration is turned off, as nothing would show.
function joltAberration(strength) {
    if (!joltBlue || aberrationJolting
        || document.body.classList.contains('vfx-off-aberration')) return;
    aberrationJolting = true;
    // Where each shift's jumps start, per axis: the red from its resting shift and the
    // blue from none, so that at rest the jolt filter matches the resting split.
    const redRest = ['dx', 'dy'].map(axis => Number(aberrationRest?.getAttribute(axis)) || 0);
    const shifts = [[joltRed, redRest], [joltBlue, [0, 0]]];
    document.documentElement.classList.add(JOLT_CLASS);

    playFrames(ABERRATION_FRAMES, ABERRATION_FRAME_MS, () => {
        shifts.forEach(([shift, rest]) => ['dx', 'dy'].forEach((axis, index) => {
            shift.setAttribute(axis, (rest[index] + strength * ABERRATION_PX * swing()).toFixed(1));
        }));
    }, () => {
        document.documentElement.classList.remove(JOLT_CLASS);
        aberrationJolting = false;
    });
}

// ----------------------------------------------------------------------- text

// Only text nodes change, so the markup stays as it is, and each one gets its own text
// back at the end. A text node that another script rewrites meanwhile is left to that
// script, and one that is already being scrambled is skipped.

// Text nodes being scrambled right now.
const scrambling = new WeakSet();

// The text nodes in root that hold more than whitespace, but none in its hidden parts (the
// hidden attribute: the inactive view, closed panels and menus), which never show.
function textNodesIn(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => {
            if (node.nodeType !== Node.TEXT_NODE) return node.hidden ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
            return /\S/.test(node.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
}

function canScramble(node) {
    return !scrambling.has(node) && !node.parentElement?.closest(TEXT_SKIP);
}

// One text node to scramble, and the stretch of its characters that breaks: at most
// stretch long, starting at from, or at a random place in it.
function runOf(node, stretch = Infinity, from = null) {
    const chars = Array.from(node.data);
    const length = Math.min(chars.length, stretch);
    const start = from ?? Math.floor(Math.random() * (chars.length - length + 1));
    return { node, chars, from: start, to: start + length, written: node.data };
}

// The run's characters with those of its stretch past the settled share corrupted: each
// one that is not whitespace becomes a random glyph, with a chance of density.
function corrupt({ chars, from, to }, settledShare, density) {
    const settled = from + Math.floor((to - from) * settledShare);
    return chars.map((char, index) => {
        if (index < settled || index >= to || /\s/.test(char) || Math.random() > density) return char;
        return TEXT_GLYPHS[Math.floor(Math.random() * TEXT_GLYPHS.length)];
    }).join('');
}

function scrambleRuns(runs, strength) {
    if (!runs.length) return;
    runs.forEach(run => scrambling.add(run.node));
    const frames = lengthened(TEXT_FRAMES[0] + (TEXT_FRAMES[1] - TEXT_FRAMES[0]) * lastingStrength(strength));
    const density = 0.3 + 0.7 * strength;
    let frame = 0;
    const timer = setInterval(() => {
        frame++;
        const done = frame >= frames;
        runs.forEach(run => {
            if (run.node.data !== run.written) return; // rewritten by another script
            run.written = done ? run.chars.join('') : corrupt(run, frame / frames, density);
            run.node.data = run.written;
        });
        if (!done) return;
        clearInterval(timer);
        runs.forEach(run => scrambling.delete(run.node));
    }, TEXT_FRAME_MS);
}

function scrambleSomething(strength) {
    const longest = Math.round(TEXT_STRETCH_CHARS[0] + (TEXT_STRETCH_CHARS[1] - TEXT_STRETCH_CHARS[0]) * strength);
    const nodes = pickWhere(textNodesIn(document.body), 1, node => canScramble(node) && isOnScreen(node), TEXT_TRIES);
    scrambleRuns(nodes.map(node => runOf(node, randomIntIn([TEXT_STRETCH_CHARS[0], longest]))), strength);
}

// Decodes the text of an element coming in, from its start, at most REVEAL_DECODE_CHARS
// characters in all. At full strength or more, so it starts fully garbled.
function decodeText(element) {
    if (element.closest(TEXT_SKIP)) return;
    let left = REVEAL_DECODE_CHARS;
    const runs = [];
    for (const node of textNodesIn(element).filter(canScramble)) {
        if (left <= 0) break;
        const run = runOf(node, left, 0);
        left -= run.to - run.from;
        runs.push(run);
    }
    scrambleRuns(runs, Math.max(1, glitchStrength()));
}

// ---------------------------------------------------------------------- globe

function flareAndTear(marker, strength) {
    marker.classList.add('is-flaring');
    tearElement(marker, strength).then(() => marker.classList.remove('is-flaring'));
}

function glitchGlobe(strength) {
    const duration = randomIn(GLOBE_MS) * LENGTH;
    window.dispatchEvent(new CustomEvent('globeglitch', { detail: { strength, duration } }));
    pickOnScreen(MARKERS, Infinity).forEach((marker) => {
        setTimeout(() => flareAndTear(marker, strength), Math.random() * duration);
    });
}

function tearMarker(strength) {
    pickOnScreen(MARKERS, 1).forEach(marker => tearElement(marker, strength));
}

// -------------------------------------------------------------------- reveals

// Animations being stuttered right now.
const stuttering = new WeakSet();

// Stutters the animations running in root (CSS transitions and animations alike), all in
// step, for as long as they had left to run when it began; then they run on to their end.
function stutter(root, strength) {
    const animations = root.getAnimations({ subtree: true }).filter(animation => !stuttering.has(animation)
        && animation.playState !== 'finished'
        && Number.isFinite(animation.effect?.getComputedTiming().endTime));
    if (!animations.length) return;
    animations.forEach(animation => stuttering.add(animation));
    const left = Math.max(...animations.map(animation =>
        animation.effect.getComputedTiming().endTime - (animation.currentTime ?? 0)));
    const stopAt = performance.now() + left;

    (function tick() {
        const live = animations.filter(animation => animation.playState === 'running' || animation.playState === 'paused');
        if (!live.length || performance.now() >= stopAt || !glitchesAllowed()) {
            live.forEach(animation => animation.play());
            animations.forEach(animation => stuttering.delete(animation));
            return;
        }
        const roll = Math.random();
        if (roll < REVEAL_FREEZE_CHANCE) {
            live.forEach(animation => animation.pause());
        } else {
            live.forEach(animation => animation.play());
            if (roll < REVEAL_FREEZE_CHANCE + REVEAL_JUMP_CHANCE) {
                const jump = signed() * REVEAL_JUMP_MS * strength;
                live.forEach(animation => {
                    animation.currentTime = Math.max(0, (animation.currentTime ?? 0) + jump);
                });
            }
        }
        setTimeout(tick, randomIn(REVEAL_TICK_MS));
    })();
}

// Tears a panel, or, when a tear may not go on the whole panel (a tall one), its first
// part that may take one (its status bar or heading).
function tearPanel(panel, strength) {
    const torn = canTear(panel, false) ? panel : [...panel.children].find(child => canTear(child, false));
    if (torn) tearElement(torn, strength);
}

// A panel coming in: its animations stutter (its own and its text's, which start along
// with it), and it tears as it arrives.
function revealPanel(panel) {
    const strength = glitchStrength();
    stutter(panel, strength);
    tearPanel(panel, strength);
}

// The reveals are found by their events, which bubble up to the document: a panel's
// opacity transition running towards shown, a text element's starting after its delay,
// and a chart's draw and tag animations starting and ending.
document.addEventListener('transitionrun', (event) => {
    const element = event.target;
    if (event.pseudoElement || event.propertyName !== 'opacity' || !glitchesAllowed()) return;
    if (element.classList?.contains(REVEAL_PANEL) && element.classList.contains(REVEAL_SHOWN)) revealPanel(element);
});

document.addEventListener('transitionstart', (event) => {
    const element = event.target;
    if (event.pseudoElement || event.propertyName !== 'opacity' || !glitchesAllowed()) return;
    if (element.classList?.contains(REVEAL_COPY)
        && element.closest(`.${REVEAL_PANEL}`)?.classList.contains(REVEAL_SHOWN)) decodeText(element);
});

document.addEventListener('animationstart', (event) => {
    if (event.pseudoElement || !glitchesAllowed()) return;
    const name = event.animationName;
    if (name === CHART_DRAW) stutter(event.target.ownerSVGElement || event.target, glitchStrength());
    else if (name === CHART_TAG) decodeText(event.target);
    else if (name === TOOLTIP_SHOW) revealTooltip(event.target);
    else if (LEDGER_FLASHES.includes(name) && Math.random() < LEDGER_CHANCE) stutter(event.target, glitchStrength());
});

// A tooltip opening: its entrance stutters, it tears, and its text decodes, block by
// block, again whenever tooltips.js fills more of it in. Not its text when it opens for
// the keyboard, though: a screen reader reads it out as it opens, and would read noise.
function revealTooltip(popup) {
    const strength = glitchStrength();
    stutter(popup, strength);
    if (canTear(popup, false)) tearElement(popup, strength);
    if (document.querySelector(`[aria-describedby~="${CSS.escape(popup.id)}"]`)?.contains(document.activeElement)) return;

    const decode = () => {
        const blocks = popup.querySelectorAll(TOOLTIP_BLOCKS);
        (blocks.length ? [...blocks] : [popup]).forEach(decodeText);
    };
    decode();
    const filling = new MutationObserver(decode);
    filling.observe(popup, { childList: true, subtree: true });
    setTimeout(() => filling.disconnect(), TOOLTIP_FILL_MS);
}

// A ledger re-sorting: by chance, its rows' slides stutter, along with any flash or fade
// under way in it. ledger.js starts the slides as it moves the rows, before this hears of
// the move.
const resorts = new MutationObserver((mutations) => {
    if (!glitchesAllowed()) return;
    new Set(mutations.map(mutation => mutation.target)).forEach((host) => {
        if (Math.random() < LEDGER_CHANCE && isOnScreen(host)) stutter(host, glitchStrength());
    });
});
document.querySelectorAll(LEDGER_HOSTS).forEach(host => resorts.observe(host, { childList: true }));

document.addEventListener('animationend', (event) => {
    if (event.pseudoElement || event.animationName !== CHART_DRAW || !glitchesAllowed()) return;
    const chart = event.target.ownerSVGElement || event.target;
    if (!chart.closest(NO_GLITCH)) tearElement(chart, glitchStrength());
});

// --------------------------------------------------------------------- clocks

glitchAtRandom(tearSomething, TEAR_WAIT_MS);
glitchAtRandom(glitchScreen, SCREEN_WAIT_MS);
glitchAtRandom(joltAberration, ABERRATION_WAIT_MS);
glitchAtRandom(scrambleSomething, TEXT_WAIT_MS);
glitchAtRandom(glitchGlobe, GLOBE_WAIT_MS);
glitchAtRandom(tearMarker, MARKER_WAIT_MS);
surgeAtRandom();

