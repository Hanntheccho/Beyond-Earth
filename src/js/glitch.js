// glitch.js - Glitches: brief breaks in the signal all over the page, all run from here.
// None run with the GLITCHES screen effect turned off (body.vfx-off-glitch,
// display-options.js), with reduced motion, or while the page is hidden
// (glitchesAllowed).
//
// Every kind of glitch runs on a clock of its own (glitchAtRandom), at random moments, so
// no two kinds come in step:
// - Tears: an element on screen, anything from a word to a panel or an inline SVG (a
//   chart, a sparkline, a treemap), is run through its own copy of the #vfx-glitch
//   filter (index.html), which throws its rows sideways.
// - Screen glitches: the glitch bars (.vfx-glitch-bar) flash across the screen for a few
//   frames, each frame at new rows, with new inks and dash patterns.
// - Aberration jolts: for a few frames, the red and blue of the page's chromatic
//   aberration (#vfx-aberration-rgb in index.html) are thrown to new places on each
//   frame, sideways and up or down, each its own way; then they go back to rest. None
//   run while the aberration is turned off (body.vfx-off-aberration).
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
// How often and how hard each kind glitches is set at the top (settings), and the
// options menu's sliders turn every kind up or down at once (factors); what each one
// picks and how it looks comes after. Nothing inside an element marked data-no-glitch
// (NO_GLITCH) is ever glitched.
import { motionPreference } from './motion.js';
import { readStored, writeStored } from './storage.js';

// ------------------------------------------------------------------ settings

// Surges: the wait between two and how long one lasts, both in ms, and how many times as
// strong every glitch is meanwhile.
const SURGE_WAIT_MS = [5000, 10000];
const SURGE_MS = [2000, 4000];
const SURGE_FACTOR = 10;

// The wait between two glitches of each kind, in ms (see glitchAtRandom).
const TEAR_WAIT_MS = [100, 500];
const SCREEN_WAIT_MS = [1000, 5000];
const ABERRATION_WAIT_MS = [1000, 10000];
const TEXT_WAIT_MS = [100, 500];
const GLOBE_WAIT_MS = [1000, 5000];
const MARKER_WAIT_MS = [100, 500];

// How long glitches last, set by kind rather than by clock: a tear runs the same frames
// whatever set it off, a clock, a globe glitch, a reveal or a tooltip.
// Tears take a number of frames in TEAR_FRAMES, ms each in TEAR_FRAME_MS; screen
// glitches likewise in SCREEN_FRAMES and SCREEN_FRAME_MS, and aberration jolts in
// ABERRATION_FRAMES and ABERRATION_FRAME_MS.
// The globe's tear lasts a number of ms in GLOBE_MS: globe.js draws it anew on each
// frame of its own. Text glitches take a number of frames in TEXT_FRAMES, each lasting
// TEXT_FRAME_MS.
const TEAR_FRAMES = [1, 2];
const TEAR_FRAME_MS = [100, 500];
const SCREEN_FRAMES = [2, 5];
const SCREEN_FRAME_MS = [40, 110];
const ABERRATION_FRAMES = [1, 2];
const ABERRATION_FRAME_MS = [100, 500];
const GLOBE_MS = [100, 500];
const TEXT_FRAMES = [5, 16];
const TEXT_FRAME_MS = 35;

// How strong glitches are, set by kind like how long they last: a tear takes its
// strength in TEAR_STRENGTH whatever set it off, screen glitches in SCREEN_STRENGTH, and
// so on, and the stutters of reveals, tooltips and ledgers in STUTTER_STRENGTH. 0 is none
// and 1 the full size the sizes below describe; above 1 goes further still.
const TEAR_STRENGTH = [0.2, 2];
const SCREEN_STRENGTH = [0.2, 2];
const ABERRATION_STRENGTH = [0.2, 2];
const TEXT_STRENGTH = [0.2, 2];
const GLOBE_STRENGTH = [0.2, 2];
const STUTTER_STRENGTH = [0.2, 2];

// Tears: the farthest a row moves at full strength, as a share of the torn element's
// width, kept within TEAR_PX (in px); and how tall the noise's rows are, which the filter
// cuts into the torn rows, as a share of the element's height, kept within TEAR_ROW_PX
// (in px), the same at any strength. So a tear keeps to the size of what it tears.
const TEAR_SHARE = 0.5;
const TEAR_PX = [8, 400];
const TEAR_ROW_SHARE = 0.25;
const TEAR_ROW_PX = [6, 300];

// Sizes at full strength. Screen glitches: the height range of a bar, in px. Aberration
// jolts: the farthest the red and the blue are thrown, along each axis, in px. Text: the
// longest stretch of one text that breaks, in characters, from the first at no strength
// to the second at full strength.
const BAR_HEIGHT_PX = [1, 16];
const ABERRATION_PX = 100;
const TEXT_STRETCH_CHARS = [6, 40];

// Reveals: while a panel or a chart comes in, its animations stutter, all in step. Once
// per REVEAL_TICK_MS they freeze (a chance of REVEAL_FREEZE_CHANCE), jump back or ahead
// (a chance of REVEAL_JUMP_CHANCE) by up to REVEAL_JUMP_MS of their time, times the
// stutter's strength (STUTTER_STRENGTH), or run on. The text coming in decodes from
// glyphs, at most REVEAL_DECODE_CHARS characters of each element, so a long paragraph is
// not held up.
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
// The aberration filter's shifts of its red and blue.
const [redShift, blueShift] = document.querySelectorAll('#vfx-aberration-rgb > feOffset');

if (!template) {
    console.warn('The glitch filter (#vfx-glitch) is missing: nothing can be torn.');
}
if (!blueShift) {
    console.warn('The aberration filter (#vfx-aberration-rgb) or one of its two feOffsets (red, then blue) is missing: the aberration cannot jolt.');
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

// How hard, how often and how long every glitch runs, as factors the options menu's
// sliders set (see the sliders), each on the ranges every kind of glitch sets for itself:
// strength, on their strengths (TEAR_STRENGTH and the rest); rate, on their clocks' waits
// (TEAR_WAIT_MS and the rest), which are divided by it; and duration, on their frames
// (TEAR_FRAMES and the rest; the globe's tear: its time, GLOBE_MS), so a higher one lasts
// longer at the same speed. Glitches set off by what happens on the page (reveals,
// tooltips, the ledger) come as it happens, and surges keep their own timing. A factor
// whose slider is missing stays as written here.
const factors = { strength: 1, rate: 1, duration: 1 };

// A strength for one glitch: a random one in its kind's range (TEAR_STRENGTH and the
// rest), times the strength factor, and SURGE_FACTOR during a surge.
const glitchStrength = range => randomIn(range) * factors.strength * (surging ? SURGE_FACTOR : 1);

// A number of frames, times the duration factor, and never none.
const lengthened = frames => Math.max(1, Math.round(frames * factors.duration));

// Plays one tear, screen glitch or aberration jolt: a number of frames in frames, times
// the duration factor, each lasting a number of ms in frameMs. draw runs as each frame
// starts, and end once the last is over.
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

// Each running clock's waits and next turn, by its glitch.
const clocks = new Map();

// Runs glitch now and then, on a clock of its own: each wait is a random number of ms in
// waitMs ([shortest, longest]), divided by the rate factor. A turn that comes while
// glitches are not allowed is skipped. Called for a clock already running, it starts its
// wait over.
function glitchAtRandom(glitch, waitMs) {
    clearTimeout(clocks.get(glitch)?.turn);
    const turn = setTimeout(() => {
        if (glitchesAllowed()) glitch();
        glitchAtRandom(glitch, waitMs);
    }, randomIn(waitMs) / factors.rate);
    clocks.set(glitch, { waitMs, turn });
}

// Starts every clock's wait over, at the rate factor as it is now.
function restartClocks() {
    clocks.forEach(({ waitMs }, glitch) => glitchAtRandom(glitch, waitMs));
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
// parent's (the globe markers while the globe loads or is grabbed). Takes an element, or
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
        rowShift: filter.querySelector('feDisplacementMap')
    };
}

// How far the farthest row of a tear moves, in px: a share of the torn element's width
// (from box), within TEAR_PX, times the strength, so a strong tear still throws past it.
function tearReach(box, strength) {
    return strength * within(box.width * TEAR_SHARE, TEAR_PX);
}

// Fits the filter to what it tears (box: its width and height in px): room on the sides
// of its region for the farthest row (reach, see tearReach), so nothing thrown sideways
// is cut off; and the height of the noise's rows (see TEAR_ROW_SHARE).
function fitFilter({ filter, noise }, box, reach) {
    const marginX = (reach + TEAR_PAD_PX) / Math.max(1, box.width);
    const marginY = TEAR_PAD_PX / Math.max(1, box.height);
    filter.setAttribute('x', String(-marginX));
    filter.setAttribute('y', String(-marginY));
    filter.setAttribute('width', String(1 + 2 * marginX));
    filter.setAttribute('height', String(1 + 2 * marginY));
    const rowPx = within(box.height * TEAR_ROW_SHARE, TEAR_ROW_PX);
    noise?.setAttribute('baseFrequency', `0 ${(1 / rowPx).toFixed(4)}`);
}

// One frame of a tear: new rows, the farthest thrown up to reach.
function drawTear(copy, reach) {
    copy.noise?.setAttribute('seed', String(randomIntIn([1, 10000])));
    // The displacement map moves a row by scale * (value - 0.5), so the outermost rows
    // move at most the reach.
    copy.rowShift?.setAttribute('scale', (2 * reach * randomIn([0.4, 1])).toFixed(1));
}

// Tears the element for a few frames, at a strength in TEAR_STRENGTH, and returns a
// promise that settles once it is whole again. One already torn keeps that tear, whose
// promise is returned. The tear goes through a copy of the filter, fitted to the element
// and laid after its own filters, so those still apply; the copy is kept for later once
// the tear ends.
function tearElement(element) {
    if (tears.has(element)) return tears.get(element);
    const strength = glitchStrength(TEAR_STRENGTH);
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
function tearSomething() {
    const [picked] = pickWhere(tearCandidates(), 1, canTear, TEAR_TRIES);
    if (picked) tearElement(picked);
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

function glitchScreen() {
    if (screenGlitching) return;
    screenGlitching = true;
    const strength = glitchStrength(SCREEN_STRENGTH);
    playFrames(SCREEN_FRAMES, SCREEN_FRAME_MS, () => bars.forEach(bar => placeBar(bar, strength)), () => {
        bars.forEach(bar => { bar.hidden = true; });
        screenGlitching = false;
    });
}

// ----------------------------------------------------------- aberration jolts

let aberrationJolting = false;

// Throws the aberration's red and blue to new places on each of a few frames, sideways
// and up or down, each its own way, then puts them back to rest where index.html has
// them. Skipped while the aberration is turned off, as nothing would show.
function joltAberration() {
    if (!blueShift || aberrationJolting
        || document.body.classList.contains('vfx-off-aberration')) return;
    aberrationJolting = true;
    const strength = glitchStrength(ABERRATION_STRENGTH);
    const offsets = [redShift.dx, redShift.dy, blueShift.dx, blueShift.dy];
    const rest = offsets.map(offset => offset.baseVal);
    playFrames(ABERRATION_FRAMES, ABERRATION_FRAME_MS, () => {
        offsets.forEach((offset) => { offset.baseVal = strength * ABERRATION_PX * swing(); });
    }, () => {
        offsets.forEach((offset, i) => { offset.baseVal = rest[i]; });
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
    const frames = lengthened(randomIntIn(TEXT_FRAMES));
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

function scrambleSomething() {
    const strength = glitchStrength(TEXT_STRENGTH);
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
    scrambleRuns(runs, Math.max(1, glitchStrength(TEXT_STRENGTH)));
}

// ---------------------------------------------------------------------- globe

function flareAndTear(marker) {
    marker.classList.add('is-flaring');
    tearElement(marker).then(() => marker.classList.remove('is-flaring'));
}

function glitchGlobe() {
    const strength = glitchStrength(GLOBE_STRENGTH);
    const duration = randomIn(GLOBE_MS) * factors.duration;
    window.dispatchEvent(new CustomEvent('globeglitch', { detail: { strength, duration } }));
    pickOnScreen(MARKERS, Infinity).forEach((marker) => {
        setTimeout(() => flareAndTear(marker), Math.random() * duration);
    });
}

function tearMarker() {
    pickOnScreen(MARKERS, 1).forEach(marker => tearElement(marker));
}

// -------------------------------------------------------------------- reveals

// Animations being stuttered right now.
const stuttering = new WeakSet();

// Stutters the animations running in root (CSS transitions and animations alike), all in
// step, at a strength in STUTTER_STRENGTH, for as long as they had left to run when it
// began; then they run on to their end.
function stutter(root) {
    const animations = root.getAnimations({ subtree: true }).filter(animation => !stuttering.has(animation)
        && animation.playState !== 'finished'
        && Number.isFinite(animation.effect?.getComputedTiming().endTime));
    if (!animations.length) return;
    const strength = glitchStrength(STUTTER_STRENGTH);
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
function tearPanel(panel) {
    const torn = canTear(panel, false) ? panel : [...panel.children].find(child => canTear(child, false));
    if (torn) tearElement(torn);
}

// A panel coming in: its animations stutter (its own and its text's, which start along
// with it), and it tears as it arrives.
function revealPanel(panel) {
    stutter(panel);
    tearPanel(panel);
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
    if (name === CHART_DRAW) stutter(event.target.ownerSVGElement || event.target);
    else if (name === CHART_TAG) decodeText(event.target);
    else if (name === TOOLTIP_SHOW) revealTooltip(event.target);
    else if (LEDGER_FLASHES.includes(name) && Math.random() < LEDGER_CHANCE) stutter(event.target);
});

// A tooltip opening, or the POI popup (pois.js), which is one too: its entrance stutters,
// it tears, and its text decodes, block by block, again whenever tooltips.js or pois.js
// fills more of it in. Not its text when it opens for the keyboard, though, with the
// focus on its trigger or in it: a screen reader reads it out as it opens, and would
// read noise.
function revealTooltip(popup) {
    stutter(popup);
    if (canTear(popup, false)) tearElement(popup);
    if (popup.contains(document.activeElement)) return;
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
        if (Math.random() < LEDGER_CHANCE && isOnScreen(host)) stutter(host);
    });
});
document.querySelectorAll(LEDGER_HOSTS).forEach(host => resorts.observe(host, { childList: true }));

document.addEventListener('animationend', (event) => {
    if (event.pseudoElement || event.animationName !== CHART_DRAW || !glitchesAllowed()) return;
    const chart = event.target.ownerSVGElement || event.target;
    if (!chart.closest(NO_GLITCH)) tearElement(chart);
});

// -------------------------------------------------------------------- sliders

// The options menu's glitch sliders (index.html): #glitch-<name> sets factors[name], in
// percent, and #glitch-<name>-readout shows it. Like the volume sliders (audio.js), each
// is kept between visits; its own min, max and step bound its factor, and its value is
// the default.
Object.keys(factors).forEach((name) => {
    const slider = document.getElementById(`glitch-${name}`);
    if (!slider) {
        console.warn(`The glitch ${name} slider (#glitch-${name}) is missing: that factor stays at its default.`);
        return;
    }
    const readout = document.getElementById(`glitch-${name}-readout`);
    const key = `be-glitch-${name}`;
    const apply = () => {
        factors[name] = Number(slider.value) / 100;
        if (readout) readout.textContent = `${slider.value}%`;
    };
    // The slider keeps a saved value within its range and on its steps.
    const saved = parseFloat(readStored(key));
    if (Number.isFinite(saved)) slider.value = String(saved);
    apply();
    slider.addEventListener('input', () => {
        apply();
        writeStored(key, slider.value);
    });
});

// A new rate starts every clock's wait over, once its slider is let go.
document.getElementById('glitch-rate')?.addEventListener('change', restartClocks);

// --------------------------------------------------------------------- clocks

glitchAtRandom(tearSomething, TEAR_WAIT_MS);
glitchAtRandom(glitchScreen, SCREEN_WAIT_MS);
glitchAtRandom(joltAberration, ABERRATION_WAIT_MS);
glitchAtRandom(scrambleSomething, TEXT_WAIT_MS);
glitchAtRandom(glitchGlobe, GLOBE_WAIT_MS);
glitchAtRandom(tearMarker, MARKER_WAIT_MS);
surgeAtRandom();

