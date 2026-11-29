// loading-screen.js - Keeps the loading screen up until the page is ready, then fades it
// out. Ready means every task handed to holdLoadingScreen() has settled, loaded or
// failed: the page's own files and fonts (below), the text and POI panels (loc.js), the
// dataset files (feed-loader.js) and the globe's terrain (globe.js). MAX_WAIT_MS caps the
// wait, so one stuck request cannot keep the page covered.
//
// The bar under the title fills by the share of the work that is done; screen readers
// also hear what it is still waiting for. The console gets one line with the time each
// task finished, counted from when the page started loading.
//
// The title builds up as the screen appears: it starts as random glyphs, which settle
// into its letters one by one, left to right, like a terminal decoding a signal. With
// reduced motion it shows as it is.
import { motionPreference } from './motion.js';

const MAX_WAIT_MS = 10000;

// Title build-up: the glyphs shown in place of letters still to come, each picked at
// random (characters the monospace font draws at the width of any letter, so the title
// never reflows; kept the same as TEXT_GLYPHS in glitch.js, which says which ones must
// also be loaded with the font), the number of frames it takes, and ms per frame.
const TITLE_GLYPHS = '█ABCDEFGHIJKLMNOPQRSTUVWXYZ█';
const TITLE_FRAMES = 14;
const TITLE_FRAME_MS = 35;

// Rough share of the loading work per task, by relative download size, so the bar moves
// by how much is left rather than by how many tasks are left. Tasks not listed here get
// the default weight in holdLoadingScreen().
//   pages       scripts and styles, plus the icons
//   fonts       the web fonts
//   text        the localization and POI files (loc.js)
//   data        the dataset files (feed-loader.js)
//   terrain     the heightmap, then decoding and the upload to the graphics card
const TASK_WEIGHTS = { pages: 3, fonts: 1, text: 2, data: 1, terrain: 3 };

const loadingScreen = document.getElementById('loading-screen');
const bar = loadingScreen?.querySelector('.loading-bar');
const tasks = [];
let shown = false;
let shownProgress = 0;
let resolveShown;

// Resolves as the loading screen starts to fade out (scroll-reveal.js waits for it).
export const pageShown = new Promise(resolve => { resolveShown = resolve; });

function renderProgress() {
    if (!bar || shown) return;
    const total = tasks.reduce((sum, task) => sum + task.weight, 0);
    const done = tasks.reduce((sum, task) => sum + (task.ms === null ? 0 : task.weight), 0);
    // Never move back, even if a task is added after others have finished.
    shownProgress = Math.max(shownProgress, total ? done / total : 0);
    const pending = tasks.filter(task => task.ms === null).map(task => task.label);
    bar.style.setProperty('--progress', shownProgress.toFixed(3));
    bar.setAttribute('aria-valuenow', String(Math.round(shownProgress * 100)));
    bar.setAttribute('aria-valuetext', pending.length ? `Waiting for ${pending.join(', ')}` : 'Ready');
}

// Keeps the loading screen up until promise settles. label names the task for screen
// readers and in the console.
export function holdLoadingScreen(label, promise) {
    if (shown) return;
    const task = { label, weight: TASK_WEIGHTS[label] ?? 1, ms: null };
    task.settled = Promise.resolve(promise)
        .catch(() => { /* the module reports its own errors; the page shows anyway */ })
        .then(() => {
            task.ms = performance.now();
            renderProgress();
        });
    tasks.push(task);
    renderProgress();
}

// Modules keep adding tasks while they start up, so wait until a pass adds none.
async function allTasksSettled() {
    let count;
    do {
        count = tasks.length;
        await Promise.all(tasks.map(task => task.settled));
    } while (tasks.length !== count);
}

const seconds = ms => `${(ms / 1000).toFixed(2)} s`;

function show(timedOut) {
    if (shown) return;
    shown = true;

    const pending = tasks.filter(task => task.ms === null).map(task => task.label);
    if (timedOut && pending.length) {
        console.warn(`[Loading] Showing the page after ${seconds(MAX_WAIT_MS)} without waiting any longer for: ${pending.join(', ')}.`);
    } else {
        const finished = tasks.slice().sort((a, b) => b.ms - a.ms)
            .map(task => `${task.label} ${seconds(task.ms)}`);
        console.info(`[Loading] Ready after ${seconds(performance.now())}. Finished (slowest first): ${finished.join(', ')}.`);
    }

    if (loadingScreen) {
        loadingScreen.classList.add('hidden');
        // Remove it once it has faded, which also stops the spinner's endless animation.
        const remove = () => loadingScreen.remove();
        loadingScreen.addEventListener('transitionend', remove, { once: true });
        setTimeout(remove, 1000); // in case no transition runs
    }
    resolveShown();
}

function buildUpTitle() {
    const text = loadingScreen?.querySelector('.loading-title')?.firstChild;
    if (text?.nodeType !== Node.TEXT_NODE || motionPreference.matches) return;
    const letters = Array.from(text.data);
    let frame = 0;
    function draw() {
        const settled = Math.floor(letters.length * frame / TITLE_FRAMES);
        text.data = letters.map((letter, index) => (index < settled || /\s/.test(letter)
            ? letter
            : TITLE_GLYPHS[Math.floor(Math.random() * TITLE_GLYPHS.length)])).join('');
    }
    draw();
    const timer = setInterval(() => {
        frame++;
        draw();
        if (frame >= TITLE_FRAMES) clearInterval(timer);
    }, TITLE_FRAME_MS);
}

buildUpTitle();

const pageLoaded = new Promise(resolve => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
});
// Stylesheets, scripts, images and background art all hold up the load event.
holdLoadingScreen('pages', pageLoaded);
// A font only starts loading once text that uses it is laid out, so ask after the load event.
holdLoadingScreen('fonts', pageLoaded.then(() => document.fonts?.ready));

Promise.race([
    allTasksSettled().then(() => false),
    new Promise(resolve => setTimeout(resolve, MAX_WAIT_MS, true))
]).then(show);
