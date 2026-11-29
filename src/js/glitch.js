// glitch.js - Glitches: brief breaks in the signal all over the page, all run from here.
// None run with the GLITCHES screen effect turned off (body.vfx-off-glitch,
// display-options.js), with reduced motion, or while the page is hidden
// (glitchesAllowed). What they add is all in shades of gray.
//
// Every kind of glitch runs on a clock of its own (glitchAtRandom), at random moments, so
// no two kinds come in step:
// - Tears: an element on screen, anything from a word to a panel, is run through its own
//   copy of the #vfx-glitch filter (index.html), which throws its rows sideways and lays
//   a faint gray ghost over it.
// - Screen glitches: the glitch bars (.vfx-glitch-bar) flash across the screen for a few
//   frames, each frame at new rows, with new inks and dash patterns.
// - Text: a stretch of text on screen breaks into random glyphs and settles back into
//   place one character at a time, left to right, like a terminal decoding a signal.
// - SVGs: an inline SVG, an SVG icon or the SVG art behind an element breaks apart and
//   snaps back into shape.
// - The globe: the 'globeglitch' window event (detail { strength, duration (ms) }) tells
//   globe.js to tear it in its shader, and its markers on screen tear along with it, each
//   at its own moment within that time, flaring up meanwhile (is-flaring, globe.css).
// - Single markers: one globe marker on screen tears on its own and keeps its faint look.
// Whatever can be pressed also glitches as the pointer arrives on it: its SVG breaks up,
// or, when it has none, its text scrambles. And now and then a surge comes: for a moment,
// every glitch is SURGE_FACTOR times as strong.
//
// Panels and charts glitch as they come in (scroll-reveal.js, chart.js): their reveal
// animations stutter, the text coming in decodes from glyphs, a panel tears as it
// arrives, and a chart's lines break up as its drawing ends. Tooltips glitch the same
// way as they open (tooltips.js), and a ledger's rows stutter, now and then, as they
// slide into a new order or flash (ledger.js). They are all found by the classes,
// animation names and elements those files use (REVEAL_PANEL and the rest), so their
// code knows nothing of it.
//
// How often and how hard each kind glitches is set at the top (settings); what each one
// picks and how it looks comes after. Nothing inside an element marked data-no-glitch
// (NO_GLITCH) is ever glitched.
import { motionPreference } from './motion.js';

// ------------------------------------------------------------------ settings

// Strength of a glitch: 0 is none and 1 the full size the sizes below describe; above 1
// goes further still. Each glitch takes a random value in STRENGTH.
const STRENGTH = [0.2, 2];

// How often and how long every glitch runs, as factors on the waits and frame counts
// below. Each wait is divided by RATE, so a higher one glitches more often; each glitch's
// number of frames is multiplied by LENGTH, so a higher one lasts longer at the same
// speed. Glitches set off by what happens on the page (the pointer, reveals, tooltips,
// the ledger) come as it happens, and surges keep their own timing.
const RATE = 1;
const LENGTH = 1;

// Surges: the wait between two and how long one lasts, both in ms, and how many times as
// strong every glitch is meanwhile. Durations follow the strength only up to the top of
// STRENGTH, so a surge hits harder without lasting longer.
const SURGE_WAIT_MS = [10000, 20000];
const SURGE_MS = [1500, 4000];
const SURGE_FACTOR = 10;

// The wait between two glitches of each kind, in ms (see glitchAtRandom).
const TEAR_WAIT_MS = [1000, 5000];
const SCREEN_WAIT_MS = [1000, 5000];
const TEXT_WAIT_MS = [100, 500];
const SVG_WAIT_MS = [100, 500];
const GLOBE_WAIT_MS = [1000, 5000];
const MARKER_WAIT_MS = [100, 500];

// How long glitches last. Tears, screen and globe glitches take a number of frames in
// FRAMES, ms each in FRAME_MS. Text and SVG glitches take one frame per TEXT_FRAME_MS or
// SVG_FRAME_MS, and a number of frames in TEXT_FRAMES or SVG_FRAMES, from the first at no
// strength to the second at full strength.
const FRAMES = [2, 5];
const FRAME_MS = [40, 110];
const TEXT_FRAMES = [5, 16];
const TEXT_FRAME_MS = 35;
const SVG_FRAMES = [5, 14];
const SVG_FRAME_MS = 35;

// Sizes at full strength. Tears: the row shift and the ghost's offset, in px. Screen
// glitches: the height range of a bar, in px. Text: the longest stretch of one text that
// breaks, in characters, from the first at no strength to the second at full strength.
// SVGs: the sideways jump of a shape and the jitter of its points, in screen px, and the
// share of a shape's points that jitter on each frame.
const TEAR_PX = 28;
const GHOST_PX = 6;
const BAR_HEIGHT_PX = [1, 16];
const TEXT_STRETCH_CHARS = [6, 40];
const SVG_SHIFT_PX = 10;
const SVG_JITTER_PX = 5;
const SVG_JITTER_SHARE = 0.35;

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
const SVG_NS = 'http://www.w3.org/2000/svg';

// Tears: each tears one element on screen, picked among them in random order, trying at
// most TEAR_TRIES of them. Never one inside an SVG (the SVG glitches handle those), and
// none larger than TEAR_MAX_AREA, as a share of the screen's area: a filter over a
// page-long wrapper costs much and shows little. TEAR_PAD_PX is the room, in px, a tear's
// filter leaves around the element besides, for what is drawn just outside it (shadows).
const TEAR_TRIES = 300;
const TEAR_MAX_AREA = 0.5;
const TEAR_PAD_PX = 16;
// Elements torn through one part of them rather than whole, as [element selector, part
// selector]: a globe marker through its icon, or the inline copy an SVG glitch swaps in
// for it, so the label it shows on hover (globe.css) is not cut by the tear.
const TORN_PARTS = [['.globe-marker', ':scope > img, :scope > svg']];

// Screen glitches: the bars' inks (one [data-ink] rule each in vfx.css), and their dash,
// gap and slide ranges, in px.
const BAR_INKS = ['body', 'faint', 'void'];
const BAR_DASH_PX = [8, 160];
const BAR_GAP_PX = [4, 220];
const BAR_SHIFT_PX = [-200, 200];

// Text: where it is never corrupted (live regions, so screen readers do not announce
// noise, and form fields). Each glitch corrupts one text node on screen, picked among all
// those in the page in random order, trying at most TEXT_TRIES of them. TEXT_GLYPHS are
// shown in place of corrupted characters, each picked at random, so one written twice
// comes up twice as often. Each must be a character the monospace font draws at the
// width of any letter, so the text never reflows: no spaces, nothing double width, and
// nothing outside the basic plane (no emoji), which a pick would split in half. A glyph
// beyond basic Latin must also be loaded with the font (text= in index.html's second
// font link), or it is drawn in a fallback font that can be wider or taller and shift
// the text, on phones most of all. The loading title's build-up has its own set
// (TITLE_GLYPHS, loading-screen.js).
const TEXT_SKIP = `[aria-live], ${NO_GLITCH}, textarea, select`;
const TEXT_TRIES = 200;
const TEXT_GLYPHS = '█ABCDEFGHIJKLMNOPQRSTUVWXYZ█';

// SVGs: the inline SVGs (but not the copies made here), the SVG icons, and the elements
// with SVG background art: the hosts of the faint artwork rule in base.css, which this
// list follows. Each glitch picks one of these kinds at random, then one of that kind on
// screen. In one SVG, it moves up to SHAPES_PER_SVG of its SHAPES and scrambles up to
// TEXTS_PER_SVG of its texts.
const SVG_INLINE_TARGETS = `svg:not(.svg-glitch-copy, ${NO_GLITCH} *)`;
const SVG_ICON_TARGETS = `img[src$=".svg"]:not(${NO_GLITCH} *)`;
const SVG_ART_HOSTS = '.div-win.has-icon, .chart-plot, .treemap, .loading-spinner';
const SVG_KINDS = [SVG_INLINE_TARGETS, SVG_ICON_TARGETS, SVG_ART_HOSTS];
const SHAPES = 'path, polyline, polygon, line, rect, circle, ellipse';
const SHAPES_PER_SVG = 16;
const TEXTS_PER_SVG = 3;

// The globe markers.
const MARKERS = '.globe-marker';

// What glitches as the pointer arrives on it, and where its SVG is: an SVG icon or inline
// SVG inside it, or the element itself when it is part of an SVG (a treemap tile).
const HOVER_TARGETS = 'button, [role="button"], .treemap-tile';
const HOVER_SVG = 'img[src$=".svg"], svg';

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
const TOOLTIP_BLOCKS = 'p, h1, h2, h3, li';
const TOOLTIP_FILL_MS = 1000;

// Ledgers: their hosts, whose rows ledger.js re-sorts in place and slides to their new
// places, and the animations a row flashes with (ledger.css).
const LEDGER_HOSTS = '[data-ledger]';
const LEDGER_FLASHES = ['ledger-flash-positive', 'ledger-flash-negative'];

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const SVG_URL = /url\(\s*["']?([^"')]+?\.svg(?:[?#][^"')]*)?)["']?\s*\)/i;

const template = document.getElementById('vfx-glitch');
const bars = [...document.querySelectorAll('.vfx-glitch-bar')];

if (!template) {
    console.warn('The glitch filter (#vfx-glitch) is missing: nothing can be torn.');
} else if (!template.querySelector('feOffset')) {
    console.warn('The glitch filter (#vfx-glitch) has no feOffset: tears will show no ghost.');
}

// --------------------------------------------------------------------- rules

const randomIn = ([min, max]) => min + Math.random() * (max - min);
const randomIntIn = ([min, max]) => Math.floor(randomIn([min, max + 1]));
const pick = list => list[Math.floor(Math.random() * list.length)];
const signed = () => Math.random() * 2 - 1;

let surging = false;

// A strength for one glitch: in STRENGTH, times SURGE_FACTOR during a surge.
const glitchStrength = () => randomIn(STRENGTH) * (surging ? SURGE_FACTOR : 1);

// The strength that sets how long a glitch lasts, which stops growing at the top of
// STRENGTH (see the surges).
const lastingStrength = strength => Math.min(strength, STRENGTH[1]);

// A number of frames, times LENGTH, and never none.
const lengthened = frames => Math.max(1, Math.round(frames * LENGTH));

// ms per frame of one tear, screen or globe glitch, as many frames as FRAMES allows.
const glitchFrames = () => Array.from({ length: lengthened(randomIntIn(FRAMES)) }, () => randomIntIn(FRAME_MS));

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

// The part of an element that a tear goes through: the element itself, unless TORN_PARTS
// names a part of it.
function tornPartOf(element) {
    const part = TORN_PARTS.find(([selector]) => element.matches(selector))?.[1];
    return (part && element.querySelector(part)) || element;
}

function isTorn(element) {
    return tears.has(tornPartOf(element));
}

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

// Sizes the filter's region to the element, with room on the sides for the farthest row
// shift and ghost at this strength, so nothing thrown sideways is cut off.
function fitFilter({ filter }, element, strength) {
    const box = element.getBoundingClientRect();
    const marginX = ((TEAR_PX + GHOST_PX) * strength + TEAR_PAD_PX) / Math.max(1, box.width);
    const marginY = TEAR_PAD_PX / Math.max(1, box.height);
    filter.setAttribute('x', String(-marginX));
    filter.setAttribute('y', String(-marginY));
    filter.setAttribute('width', String(1 + 2 * marginX));
    filter.setAttribute('height', String(1 + 2 * marginY));
}

function drawTear(copy, strength) {
    const ghost = strength * GHOST_PX * randomIn([0.3, 1]) * (Math.random() < 0.5 ? -1 : 1);
    copy.noise?.setAttribute('seed', String(randomIntIn([1, 10000])));
    copy.rowShift?.setAttribute('scale', (strength * TEAR_PX * randomIn([0.4, 1])).toFixed(1));
    copy.ghost?.setAttribute('dx', ghost.toFixed(1));
}

// Tears the target (or its part, see TORN_PARTS) for a few frames and returns a promise
// that settles once it is whole again. One already torn keeps that tear, whose promise
// is returned. The filter copy comes after the element's own filters, so those still
// apply.
function tearElement(target, strength) {
    const element = tornPartOf(target);
    if (tears.has(element)) return tears.get(element);
    if (!template || !(strength > 0) || !glitchesAllowed()) return Promise.resolve();

    const copy = takeFilter();
    fitFilter(copy, element, strength);
    const ownFilter = element.style.filter;
    const filters = getComputedStyle(element).filter;
    element.style.filter = `${filters === 'none' ? '' : `${filters} `}url(#${copy.filter.id})`;
    let settle;
    const tear = new Promise(resolve => { settle = resolve; });
    tears.set(element, tear);

    const frameTimes = glitchFrames();
    let frame = 0;
    (function nextFrame() {
        if (frame === frameTimes.length) {
            element.style.filter = ownFilter;
            tears.delete(element);
            spareFilters.push(copy);
            settle();
            return;
        }
        drawTear(copy, strength);
        setTimeout(nextFrame, frameTimes[frame++]);
    })();
    return tear;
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
        if (position === 'fixed' || (position === 'absolute' && !element.contains(inner.offsetParent))) return true;
    }
    return false;
}

// Whether a tear may go on the element: not one already torn, inside an SVG or inside
// anything marked data-no-glitch, none larger than TEAR_MAX_AREA, and none holding a loose
// element. With onScreen, it must be on screen too.
function canTear(element, onScreen = true) {
    if (isTorn(element) || element.ownerSVGElement || element.closest(NO_GLITCH)) return false;
    const box = element.getBoundingClientRect();
    if (box.width * box.height > TEAR_MAX_AREA * window.innerWidth * window.innerHeight) return false;
    return (!onScreen || isOnScreen(element)) && !holdsLooseElement(element);
}

function tearSomething(strength) {
    const [element] = pickWhere(document.body.querySelectorAll('*'), 1, canTear, TEAR_TRIES);
    if (element) tearElement(element, strength);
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
    const frameTimes = glitchFrames();

    let frame = 0;
    (function nextFrame() {
        if (frame === frameTimes.length) {
            bars.forEach(bar => { bar.hidden = true; });
            screenGlitching = false;
            return;
        }
        bars.forEach(bar => placeBar(bar, strength));
        setTimeout(nextFrame, frameTimes[frame++]);
    })();
}

// ----------------------------------------------------------------------- text

// Only text nodes change, so the markup stays as it is, and each one gets its own text
// back at the end. A text node that another script rewrites meanwhile is left to that
// script, and one that is already being scrambled is skipped.

// Text nodes being scrambled right now.
const scrambling = new WeakSet();

// The text nodes in root that hold more than whitespace.
function textNodesIn(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
        if (/\S/.test(walker.currentNode.data)) nodes.push(walker.currentNode);
    }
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

// Scrambles all the text in one element.
function scrambleText(element, strength = glitchStrength()) {
    if (!glitchesAllowed() || element.closest(TEXT_SKIP)) return;
    scrambleRuns(textNodesIn(element).filter(canScramble).map(node => runOf(node)), strength);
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

// ----------------------------------------------------------------------- SVGs

// Three kinds of SVG are corrupted:
// - Inline SVGs, or one part of one (a treemap tile), in place. A shape that another
//   script redraws meanwhile is left as that script drew it.
// - SVG icons (<img>: the header keys, the globe markers). While an icon is corrupted it
//   is swapped for an inline copy of its file, so its own paths can move, and it is put
//   back afterwards. An icon being torn is left alone, as its copy would take the tear's
//   filter along.
// - SVG art drawn behind an element as the background of its ::before. An inline copy of
//   the file is laid over the spot where the art is drawn, while the ::before is hidden,
//   and taken away afterwards.
// The copies' ids are renamed, so they never clash with ids elsewhere on the page.

// Shapes, icons and art hosts being corrupted right now, so two corruptions never stack
// on one.
const corrupting = new WeakSet();

// SVG user units per screen px, from the viewBox of the SVG the element is in.
function unitsPerPx(element) {
    const svg = element.ownerSVGElement || element;
    const box = svg.viewBox?.baseVal;
    const width = svg.getBoundingClientRect().width;
    return box && box.width && width ? box.width / width : 1;
}

// The attributes a shape's corruption writes: always its transform, plus its points
// where they can be jittered safely. Path data with arcs keeps its points, as moving an
// arc's flags would break the whole path.
function corruptibleAttributes(shape) {
    const names = ['transform'];
    if (shape.localName === 'polyline' || shape.localName === 'polygon') names.push('points');
    if (shape.localName === 'path' && !/[aA]/.test(shape.getAttribute('d') || '')) names.push('d');
    return names;
}

function jitterNumbers(text, amount) {
    return text.replace(NUMBER, number => (Math.random() < SVG_JITTER_SHARE
        ? String(+(Number(number) + signed() * amount).toFixed(2))
        : number));
}

function corruptedValue(name, original, fade, units) {
    if (name === 'transform') {
        // Mostly sideways, like the rest of the glitch.
        const dx = signed() * SVG_SHIFT_PX * fade * units;
        const dy = signed() * SVG_SHIFT_PX * fade * units * 0.3;
        return `translate(${dx.toFixed(2)} ${dy.toFixed(2)})${original ? ` ${original}` : ''}`;
    }
    return jitterNumbers(original || '', SVG_JITTER_PX * fade * units);
}

// Corrupts some shapes and texts of one SVG, or of one part of an SVG, and fades the
// corruption out, then calls done (if given). Each attribute is tracked on its own: one
// that another script rewrites meanwhile is left to it, and the shape's other attributes
// are still put back.
function corruptSvg(svg, strength, done) {
    const units = unitsPerPx(svg);
    const shapes = [...svg.querySelectorAll(SHAPES)].filter(shape => !corrupting.has(shape));
    const records = pickWhere(shapes, SHAPES_PER_SVG).map(shape => {
        corrupting.add(shape);
        const original = Object.fromEntries(corruptibleAttributes(shape).map(name => [name, shape.getAttribute(name)]));
        return { shape, original, written: { ...original }, lost: new Set() };
    });
    pickWhere(svg.querySelectorAll('text'), TEXTS_PER_SVG).forEach(text => scrambleText(text, strength));

    const frames = lengthened(SVG_FRAMES[0] + (SVG_FRAMES[1] - SVG_FRAMES[0]) * lastingStrength(strength));
    let frame = 0;
    const timer = setInterval(() => {
        frame++;
        const finished = frame >= frames;
        const fade = strength * (1 - frame / frames);
        records.forEach(({ shape, original, written, lost }) => {
            Object.keys(original).forEach(name => {
                if (lost.has(name)) return;
                if (shape.getAttribute(name) !== written[name]) {
                    lost.add(name); // rewritten by another script
                    return;
                }
                const value = finished ? original[name] : corruptedValue(name, original[name], fade, units);
                if (value === null) shape.removeAttribute(name);
                else shape.setAttribute(name, value);
                written[name] = value;
            });
        });
        if (!finished) return;
        clearInterval(timer);
        records.forEach(record => corrupting.delete(record.shape));
        done?.();
    }, SVG_FRAME_MS);
}

// Parsed SVG files by URL, each fetched once. null when the file could not be used.
const svgFiles = new Map();
let svgCopyCount = 0;

function loadSvgFile(src) {
    if (!svgFiles.has(src)) {
        svgFiles.set(src, fetch(src)
            .then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.text();
            })
            .then(text => {
                const file = new DOMParser().parseFromString(text, 'image/svg+xml');
                const svg = file.documentElement;
                if (svg.localName !== 'svg' || file.querySelector('parsererror')) throw new Error('not an SVG file');
                // The file is only artwork: nothing in a copy of it may run.
                svg.querySelectorAll('script, foreignObject').forEach(node => node.remove());
                [svg, ...svg.querySelectorAll('*')].forEach(node => {
                    [...node.attributes].forEach(attribute => {
                        if (/^on/i.test(attribute.name)) node.removeAttribute(attribute.name);
                    });
                });
                return svg;
            })
            .catch(error => {
                console.warn(`The SVG ${src} cannot be glitched, so it is left as it is.`, error);
                return null;
            }));
    }
    return svgFiles.get(src);
}

// Width over height of an SVG file's drawing, from its viewBox (or its size).
function ratioOf(svg) {
    const box = svg.viewBox?.baseVal;
    if (box && box.width && box.height) return box.width / box.height;
    const width = parseFloat(svg.getAttribute('width'));
    const height = parseFloat(svg.getAttribute('height'));
    return width && height ? width / height : 1;
}

// Gives every id in a copy a unique prefix, and points its references (url(#id) and
// href="#id") at the new ids.
function renameIds(svg) {
    const prefix = `svg-glitch-${++svgCopyCount}-`;
    const elements = [svg, ...svg.querySelectorAll('*')];
    const ids = new Set(elements.filter(element => element.id).map(element => element.id));
    if (!ids.size) return;
    elements.forEach(element => {
        if (element.id) element.id = prefix + element.id;
        [...element.attributes].forEach(attribute => {
            let value = attribute.value.replace(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g,
                (match, id) => (ids.has(id) ? `url(#${prefix}${id})` : match));
            if (attribute.localName === 'href' && value.startsWith('#') && ids.has(value.slice(1))) {
                value = `#${prefix}${value.slice(1)}`;
            }
            if (value !== attribute.value) attribute.value = value;
        });
    });
}

// An inline copy of an SVG file, to stand in for the artwork drawn from it.
function makeCopy(file) {
    const copy = document.importNode(file, true);
    renameIds(copy);
    copy.setAttribute('class', 'svg-glitch-copy');
    copy.setAttribute('aria-hidden', 'true');
    copy.setAttribute('focusable', 'false');
    copy.style.overflow = 'visible';
    copy.style.pointerEvents = 'none';
    return copy;
}

// Swaps the icon for a corrupted copy of its file, drawn in the icon's box with its
// opacity and filter, and puts the icon back once the corruption has faded. An icon that
// is torn, now or by the time its file is loaded, is left alone.
async function corruptIcon(img, strength) {
    if (isTorn(img)) return;
    corrupting.add(img);
    const file = await loadSvgFile(img.currentSrc || img.src);
    if (!file || !img.isConnected || !glitchesAllowed() || isTorn(img)) {
        corrupting.delete(img);
        return;
    }
    const copy = makeCopy(file);
    const style = getComputedStyle(img);
    Object.assign(copy.style, {
        display: style.display === 'inline' ? 'inline-block' : style.display,
        width: `${img.offsetWidth}px`,
        height: `${img.offsetHeight}px`,
        verticalAlign: style.verticalAlign,
        opacity: style.opacity,
        filter: style.filter
    });
    img.replaceWith(copy);
    corruptSvg(copy, strength, () => {
        if (copy.isConnected) copy.replaceWith(img);
        corrupting.delete(img);
    });
}

// Where a ::before draws its background art, in px from its host's padding box: its box
// (from its insets) and, inside it, the image's size and position. Covers what the art
// uses: one layer, no repeat, a size in percent, px, auto, contain or cover, and a
// position in percent or px. null when the ::before has no box.
function artBox(art, ratio) {
    const box = ['left', 'top', 'width', 'height'].map(name => parseFloat(art[name]));
    if (!box.every(Number.isFinite)) return null;
    const [left, top, width, height] = box;
    const length = (value, of) => (value.endsWith('%') ? parseFloat(value) / 100 * of : parseFloat(value));

    let w;
    let h;
    const size = art.backgroundSize.split(',')[0].trim();
    if (size === 'contain' || size === 'cover') {
        w = (size === 'contain' ? Math.min : Math.max)(width, height * ratio);
        h = w / ratio;
    } else {
        const [x = 'auto', y = 'auto'] = size.split(/\s+/);
        w = x === 'auto' ? null : length(x, width);
        h = y === 'auto' ? null : length(y, height);
        if (w === null && h === null) {
            w = Math.min(width, height * ratio); // no size given: fit, like contain
            h = w / ratio;
        } else if (w === null) {
            w = h * ratio;
        } else if (h === null) {
            h = w / ratio;
        }
    }
    const [x = '50%', y = '50%'] = art.backgroundPosition.split(',')[0].trim().split(/\s+/);
    return { left: left + length(x, width - w), top: top + length(y, height - h), width: w, height: h };
}

// Lays a corrupted copy of the host's background art over the spot where its ::before
// draws it, with the same stacking, opacity and filter, and hides the ::before meanwhile
// (is-art-glitching, vfx.css). The copy goes first in the host, as the ::before does, so
// it stays under the content that shares its stacking level.
async function corruptArt(host, strength) {
    const src = SVG_URL.exec(getComputedStyle(host, '::before').backgroundImage)?.[1];
    if (!src) return;
    corrupting.add(host);
    const file = await loadSvgFile(src);
    const art = getComputedStyle(host, '::before');
    const box = file && artBox(art, ratioOf(file));
    if (!box || !host.isConnected || !glitchesAllowed()) {
        corrupting.delete(host);
        return;
    }
    const copy = makeCopy(file);
    Object.assign(copy.style, {
        position: 'absolute',
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
        zIndex: art.zIndex,
        opacity: art.opacity,
        filter: art.filter
    });
    host.prepend(copy);
    host.classList.add('is-art-glitching');
    corruptSvg(copy, strength, () => {
        copy.remove();
        host.classList.remove('is-art-glitching');
        corrupting.delete(host);
    });
}

// Corrupts one SVG element, icon or element with background art. Told apart by tag and
// namespace rather than by class, which also holds for elements from another document or
// script context. Any other element is taken as a host of background art, and is left
// alone if its ::before draws no SVG.
function glitchSvg(element, strength = glitchStrength()) {
    if (!glitchesAllowed() || corrupting.has(element)) return;
    if (element.localName === 'img') corruptIcon(element, strength);
    else if (element.namespaceURI === SVG_NS) corruptSvg(element, strength);
    else corruptArt(element, strength);
}

// The kinds in random order, so a kind with nothing on screen passes its turn to another.
function corruptSomething(strength) {
    for (const kind of pickWhere(SVG_KINDS, SVG_KINDS.length)) {
        const [target] = pickOnScreen(kind, 1);
        if (target) {
            glitchSvg(target, strength);
            return;
        }
    }
}

// ---------------------------------------------------------------------- globe

function flareAndTear(marker, strength) {
    marker.classList.add('is-flaring');
    tearElement(marker, strength).then(() => marker.classList.remove('is-flaring'));
}

function glitchGlobe(strength) {
    const duration = glitchFrames().reduce((sum, ms) => sum + ms, 0);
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
    glitchSvg(event.target.ownerSVGElement || event.target);
});

// -------------------------------------------------------------------- pointer

// As the pointer arrives on a target from outside it. A touch leaves no pointer resting
// on anything, so it starts none.
document.addEventListener('pointerover', (event) => {
    const target = event.target.closest?.(HOVER_TARGETS);
    if (!target || event.pointerType === 'touch' || target.contains(event.relatedTarget)
        || target.closest(NO_GLITCH)) return;
    const svg = target.namespaceURI === SVG_NS ? target : target.querySelector(HOVER_SVG);
    if (svg) glitchSvg(svg);
    else scrambleText(target);
});

// --------------------------------------------------------------------- clocks

glitchAtRandom(tearSomething, TEAR_WAIT_MS);
glitchAtRandom(glitchScreen, SCREEN_WAIT_MS);
glitchAtRandom(scrambleSomething, TEXT_WAIT_MS);
glitchAtRandom(corruptSomething, SVG_WAIT_MS);
glitchAtRandom(glitchGlobe, GLOBE_WAIT_MS);
glitchAtRandom(tearMarker, MARKER_WAIT_MS);
surgeAtRandom();
