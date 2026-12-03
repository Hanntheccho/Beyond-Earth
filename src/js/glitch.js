// glitch.js - Glitches: brief breaks in the signal all over the page, all run from here.
// None run with the GLITCHES screen effect turned off (body.vfx-off-glitch,
// display-options.js), with reduced motion, or while the page is hidden
// (glitchesAllowed).
//
// Every kind of glitch runs on a clock of its own (glitchAtRandom), at random moments, so
// no two kinds come in step:
// - Tears: an element on screen, anything from a word to a panel or an inline SVG (a
//   chart, a sparkline, a treemap), or the faint art behind some elements, is run
//   through its own copy of the #vfx-glitch filter (index.html), which throws its rows
//   sideways and lays a faint ghost over it.
// - Screen glitches: the glitch bars (.vfx-glitch-bar) flash across the screen for a few
//   frames, each frame at new rows, with new inks and dash patterns.
// - Aberration jolts: for a few frames, the page swaps its red and cyan split
//   (#vfx-aberration in index.html) for a three-way one (#vfx-aberration-rgb), its
//   red and blue thrown to new places on each frame, sideways and up or down, each its
//   own way; then it swaps back. None run while the aberration is turned off
//   (body.vfx-off-aberration).
// - Text: a stretch of text on screen breaks into random glyphs and settles back into
//   place one character at a time, left to right, like a terminal decoding a signal.
// - SVG icons: one on screen breaks apart and snaps back into shape.
// - The globe: the 'globeglitch' window event (detail { strength, duration (ms) }) tells
//   globe.js to tear it in its shader, and its markers on screen tear along with it, each
//   at its own moment within that time, flaring up meanwhile (is-flaring, globe.css).
// - Single markers: one globe marker on screen tears on its own and keeps its faint look.
// Whatever can be pressed also glitches as the pointer arrives on it: its SVG glitches (an
// icon breaks up, a treemap tile tears), or, when it has none, its text scrambles. And
// now and then a surge comes: for a moment, every glitch is SURGE_FACTOR times as strong.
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
// one lasts longer at the same speed. Glitches set off by what happens on the page (the
// pointer, reveals, tooltips, the ledger) come as it happens, and surges keep their own
// timing.
const RATE = 1;
const LENGTH = 1;

// Surges: the wait between two and how long one lasts, both in ms, and how many times as
// strong every glitch is meanwhile. Durations follow the strength only up to the top of
// STRENGTH, so a surge hits harder without lasting longer.
const SURGE_WAIT_MS = [2000, 10000];
const SURGE_MS = [2000, 4000];
const SURGE_FACTOR = 10;

// The wait between two glitches of each kind, in ms (see glitchAtRandom).
const TEAR_WAIT_MS = [1000, 5000];
const SCREEN_WAIT_MS = [1000, 5000];
const ABERRATION_WAIT_MS = [2000, 10000];
const TEXT_WAIT_MS = [100, 500];
const ICON_WAIT_MS = [100, 5000];
const GLOBE_WAIT_MS = [1000, 5000];
const MARKER_WAIT_MS = [100, 500];

// How long glitches last, set by kind rather than by clock: a tear runs the same frames
// whatever set it off, a clock, a globe glitch, a reveal, a tooltip or the pointer.
// Tears (inline SVGs and background art included) take a number of frames in
// TEAR_FRAMES, ms each in TEAR_FRAME_MS; screen glitches likewise in SCREEN_FRAMES and
// SCREEN_FRAME_MS, and aberration jolts in ABERRATION_FRAMES and ABERRATION_FRAME_MS.
// The globe's tear lasts a number of ms in GLOBE_MS: globe.js draws it anew on each
// frame of its own. Text glitches and SVG icons breaking up take one frame per
// TEXT_FRAME_MS or ICON_FRAME_MS, and a number of frames in TEXT_FRAMES or ICON_FRAMES,
// from the first at no strength to the second at full strength.
const TEAR_FRAMES = [1, 2];
const TEAR_FRAME_MS = [100, 200];
const SCREEN_FRAMES = [2, 5];
const SCREEN_FRAME_MS = [40, 110];
const ABERRATION_FRAMES = [1, 2];
const ABERRATION_FRAME_MS = [200, 400];
const GLOBE_MS = [100, 450];
const TEXT_FRAMES = [5, 16];
const TEXT_FRAME_MS = 35;
const ICON_FRAMES = [5, 14];
const ICON_FRAME_MS = 35;

// Sizes at full strength. Tears: the row shift and the ghost's offset, in px, and the
// ghost's opacity, which stays the same at any strength. Screen glitches: the height
// range of a bar, in px. Aberration jolts: the farthest the red and the blue are thrown
// from where they rest, along each axis, in px. Text: the longest stretch of one text
// that breaks, in characters, from the first at no strength to the second at full
// strength. SVG icons: the sideways jump of a shape and the jitter of its points, in
// screen px, and the share of a shape's points that jitter on each frame.
const TEAR_PX = 280;
const GHOST_PX = 60;
const GHOST_ALPHA = 0.5;
const BAR_HEIGHT_PX = [1, 16];
const ABERRATION_PX = 100;
const TEXT_STRETCH_CHARS = [6, 40];
const ICON_SHIFT_PX = 10;
const ICON_JITTER_PX = 5;
const ICON_JITTER_SHARE = 0.35;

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

// Tears: each tears one element on screen, or the faint art behind one, picked among
// those not hidden in random order, trying at most TEAR_TRIES of them. An inline SVG is
// picked like any element, but never a part of one: only the pointer tears those (a
// treemap tile). No element larger than TEAR_MAX_AREA, as a share of the screen's area,
// is picked: a filter over a page-long wrapper costs much and shows little. The art is
// that of ART_HOSTS, the hosts of the faint artwork rule in base.css, which this list
// follows. TEAR_PAD_PX is the room, in px, a tear's filter leaves around what it tears
// besides, for what is drawn just outside it (shadows).
const TEAR_TRIES = 300;
const TEAR_MAX_AREA = 0.98;
const TEAR_PAD_PX = 16;
const ART_HOSTS = '.div-win.has-icon, .chart-plot, .treemap, .loading-spinner';
// Elements torn through one part of them rather than whole, as [element selector, part
// selector]: a globe marker through its icon, or the inline copy the icon is swapped for
// while it breaks up, so the label it shows on hover (globe.css) is not cut by the tear.
const TORN_PARTS = [['.globe-marker', ':scope > img, :scope > svg']];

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

// SVG icons: the <img> SVGs that break up (ICON_TARGETS). While one breaks up, it is
// swapped for an inline copy of its file, which has the icon's classes and SVG_COPY. A
// glitch moves up to SHAPES_PER_ICON of an icon's SHAPES and scrambles up to
// TEXTS_PER_ICON of its texts.
const SVG_COPY = 'svg-glitch-copy';
const ICON_TARGETS = `img[src$=".svg"]:not(${NO_GLITCH}, ${NO_GLITCH} *)`;
const SHAPES = 'path, polyline, polygon, line, rect, circle, ellipse';
const SHAPES_PER_ICON = 16;
const TEXTS_PER_ICON = 3;

// The globe markers.
const MARKERS = '.globe-marker';

// What glitches as the pointer arrives on it, and where its SVG is: an SVG icon or inline
// SVG inside it (not an icon's copy, while that icon breaks up), or the element itself
// when it is part of an SVG (a treemap tile).
const HOVER_TARGETS = 'button, [role="button"], .treemap-tile';
const HOVER_SVG = `img[src$=".svg"], svg:not(.${SVG_COPY})`;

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

const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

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

let surging = false;

// A strength for one glitch: in STRENGTH, times SURGE_FACTOR during a surge.
const glitchStrength = () => randomIn(STRENGTH) * (surging ? SURGE_FACTOR : 1);

// The strength that sets how long a glitch lasts, which stops growing at the top of
// STRENGTH (see the surges).
const lastingStrength = strength => Math.min(strength, STRENGTH[1]);

// A number of frames, times LENGTH, and never none.
const lengthened = frames => Math.max(1, Math.round(frames * LENGTH));

// ms per frame of one tear, screen glitch or aberration jolt: a number of frames in
// frames, times LENGTH, each a number of ms in frameMs.
const glitchFrames = (frames, frameMs) =>
    Array.from({ length: lengthened(randomIntIn(frames)) }, () => randomIntIn(frameMs));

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

// Sizes the filter's region to what it tears (box: its width and height in px), with room
// on the sides for the farthest row shift and ghost at this strength, so nothing thrown
// sideways is cut off.
function fitFilter({ filter }, box, strength) {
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

// Runs one tear: fits a copy of the filter to box, hands apply its url to put in a filter,
// draws a few frames, then calls restore and keeps the copy for later. Returns a promise
// that settles at the end.
function runTear(box, strength, apply, restore) {
    const copy = takeFilter();
    fitFilter(copy, box, strength);
    apply(`url(#${copy.filter.id})`);
    let settle;
    const tear = new Promise(resolve => { settle = resolve; });

    const frameTimes = glitchFrames(TEAR_FRAMES, TEAR_FRAME_MS);
    let frame = 0;
    (function nextFrame() {
        if (frame === frameTimes.length) {
            restore();
            spareFilters.push(copy);
            settle();
            return;
        }
        drawTear(copy, strength);
        setTimeout(nextFrame, frameTimes[frame++]);
    })();
    return tear;
}

// Tears the target (or its part, see TORN_PARTS) for a few frames and returns a promise
// that settles once it is whole again. One already torn keeps that tear, whose promise
// is returned. The filter copy comes after the element's own filters, so those still
// apply.
function tearElement(target, strength) {
    const element = tornPartOf(target);
    if (tears.has(element)) return tears.get(element);
    if (!template || !(strength > 0) || !glitchesAllowed()) return Promise.resolve();

    const ownFilter = element.style.filter;
    const filters = getComputedStyle(element).filter;
    const tear = runTear(element.getBoundingClientRect(), strength, (url) => {
        element.style.filter = `${filters === 'none' ? '' : `${filters} `}${url}`;
    }, () => {
        element.style.filter = ownFilter;
        tears.delete(element);
    });
    tears.set(element, tear);
    return tear;
}

// Hosts whose background art is being torn right now.
const artTears = new WeakSet();

// Tears the faint art an element draws behind its content (the background of its ::before,
// see ART_HOSTS), like any element, and leaves the content alone: the tear goes in
// --art-filter, which the art's rule in base.css adds to its filter.
function tearArt(host, strength) {
    if (artTears.has(host) || !template || !(strength > 0) || !glitchesAllowed()) return;
    const art = getComputedStyle(host, '::before');
    const box = { width: parseFloat(art.width), height: parseFloat(art.height) };
    if (art.content === 'none' || !(box.width > 0 && box.height > 0)) return;
    const filters = art.filter;

    artTears.add(host);
    runTear(box, strength, (url) => {
        host.style.setProperty('--art-filter', `${filters === 'none' ? '' : `${filters} `}${url}`);
    }, () => {
        host.style.removeProperty('--art-filter');
        artTears.delete(host);
    });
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
    if (isTorn(element) || element.ownerSVGElement || element.closest(NO_GLITCH)) return false;
    const box = element.getBoundingClientRect();
    if (box.width * box.height > TEAR_MAX_AREA * window.innerWidth * window.innerHeight) return false;
    return (!onScreen || isOnScreen(element)) && !holdsLooseElement(element);
}

// Whether a tear may go on the faint art behind host: not art torn already, nor art
// inside anything marked data-no-glitch, and only while its host is on screen.
function canTearArt(host) {
    return !artTears.has(host) && !host.closest(NO_GLITCH) && isOnScreen(host);
}

// What a tear may pick from: the elements in the page but its hidden parts (the hidden
// attribute) and what is inside an SVG, which canTear would always turn down, and the
// faint art of each of ART_HOSTS among them, as { artOf: host }.
function tearCandidates() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
        acceptNode: element => (element.hidden || element.ownerSVGElement
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT)
    });
    const candidates = [];
    while (walker.nextNode()) {
        const element = walker.currentNode;
        candidates.push(element);
        if (element.matches(ART_HOSTS)) candidates.push({ artOf: element });
    }
    return candidates;
}

// Tears one element on screen, or the faint art behind one.
function tearSomething(strength) {
    const [picked] = pickWhere(tearCandidates(), 1,
        candidate => (candidate.artOf ? canTearArt(candidate.artOf) : canTear(candidate)), TEAR_TRIES);
    if (picked?.artOf) tearArt(picked.artOf, strength);
    else if (picked) tearElement(picked, strength);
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
    const frameTimes = glitchFrames(SCREEN_FRAMES, SCREEN_FRAME_MS);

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
    const frameTimes = glitchFrames(ABERRATION_FRAMES, ABERRATION_FRAME_MS);
    document.documentElement.classList.add(JOLT_CLASS);

    let frame = 0;
    (function nextFrame() {
        if (frame === frameTimes.length) {
            document.documentElement.classList.remove(JOLT_CLASS);
            aberrationJolting = false;
            return;
        }
        shifts.forEach(([shift, rest]) => ['dx', 'dy'].forEach((axis, index) => {
            const jump = strength * ABERRATION_PX * randomIn([0.3, 1]) * (Math.random() < 0.5 ? -1 : 1);
            shift.setAttribute(axis, (rest[index] + jump).toFixed(1));
        }));
        setTimeout(nextFrame, frameTimes[frame++]);
    })();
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

// Only SVG icons (<img>: the header keys, the globe markers) are corrupted. While an icon
// is corrupted it is swapped for an inline copy of its file, so its own paths can move,
// and it is put back afterwards. The copy's ids are renamed, so they never clash with ids
// elsewhere on the page. An icon being torn is left alone, as its copy would take the
// tear's filter along.
// Inline SVGs, or a part of one (a treemap tile), tear instead when the pointer or a
// chart's drawing glitches them (glitchSvg): moving their shapes apart looks wrong on
// them.

// Icons being corrupted right now, so two corruptions never stack on one.
const corrupting = new WeakSet();

// SVG user units per screen px, from the SVG's viewBox.
function unitsPerPx(svg) {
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
    return text.replace(NUMBER, number => (Math.random() < ICON_JITTER_SHARE
        ? String(+(Number(number) + signed() * amount).toFixed(2))
        : number));
}

function corruptedValue(name, original, fade, units) {
    if (name === 'transform') {
        // Mostly sideways, like the rest of the glitch.
        const dx = signed() * ICON_SHIFT_PX * fade * units;
        const dy = signed() * ICON_SHIFT_PX * fade * units * 0.3;
        return `translate(${dx.toFixed(2)} ${dy.toFixed(2)})${original ? ` ${original}` : ''}`;
    }
    return jitterNumbers(original || '', ICON_JITTER_PX * fade * units);
}

// Corrupts some shapes and texts of an icon's copy, less on each frame, then calls done,
// which puts the icon back in its place. The copy is thrown away then, so its shapes are
// not put back.
function corruptCopy(copy, strength, done) {
    const units = unitsPerPx(copy);
    const shapes = pickWhere(copy.querySelectorAll(SHAPES), SHAPES_PER_ICON).map(shape => ({
        shape,
        original: Object.fromEntries(corruptibleAttributes(shape).map(name => [name, shape.getAttribute(name)]))
    }));
    pickWhere(copy.querySelectorAll('text'), TEXTS_PER_ICON).forEach(text => scrambleText(text, strength));

    const frames = lengthened(ICON_FRAMES[0] + (ICON_FRAMES[1] - ICON_FRAMES[0]) * lastingStrength(strength));
    let frame = 0;
    const timer = setInterval(() => {
        frame++;
        if (frame >= frames) {
            clearInterval(timer);
            done();
            return;
        }
        const fade = strength * (1 - frame / frames);
        shapes.forEach(({ shape, original }) => {
            Object.entries(original).forEach(([name, value]) => {
                shape.setAttribute(name, corruptedValue(name, value, fade, units));
            });
        });
    }, ICON_FRAME_MS);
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
    copy.setAttribute('class', SVG_COPY);
    copy.setAttribute('aria-hidden', 'true');
    copy.setAttribute('focusable', 'false');
    copy.style.overflow = 'visible';
    copy.style.pointerEvents = 'none';
    return copy;
}

// Swaps the icon for a corrupted copy of its file, drawn in the icon's box with its
// opacity and filter, and puts the icon back once the corruption has faded. The copy
// takes the icon's classes too, so the rules that place the icon (fixed, say) place the
// copy the same way, rather than dropping it into the flow. An icon that is corrupted
// already, or torn, now or by the time its file is loaded, is left alone.
async function corruptIcon(img, strength) {
    if (corrupting.has(img) || isTorn(img)) return;
    corrupting.add(img);
    const file = await loadSvgFile(img.currentSrc || img.src);
    if (!file || !img.isConnected || !glitchesAllowed() || isTorn(img)) {
        corrupting.delete(img);
        return;
    }
    const copy = makeCopy(file);
    copy.classList.add(...img.classList);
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
    corruptCopy(copy, strength, () => {
        if (copy.isConnected) copy.replaceWith(img);
        corrupting.delete(img);
    });
}

// Glitches one SVG: an SVG icon breaks up, and an inline SVG, or a part of one (a treemap
// tile), tears. Told apart by tag and namespace, which, unlike instanceof, also holds for
// elements from another document or script context.
function glitchSvg(element, strength = glitchStrength()) {
    if (!glitchesAllowed() || element.closest(NO_GLITCH)) return;
    if (element.localName === 'img') corruptIcon(element, strength);
    else if (element.namespaceURI === SVG_NS) tearElement(element, strength);
}

// Breaks up one SVG icon on screen.
function breakSomeIcon(strength) {
    const [icon] = pickOnScreen(ICON_TARGETS, 1);
    if (icon) corruptIcon(icon, strength);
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
glitchAtRandom(joltAberration, ABERRATION_WAIT_MS);
glitchAtRandom(scrambleSomething, TEXT_WAIT_MS);
glitchAtRandom(breakSomeIcon, ICON_WAIT_MS);
glitchAtRandom(glitchGlobe, GLOBE_WAIT_MS);
glitchAtRandom(tearMarker, MARKER_WAIT_MS);
surgeAtRandom();

