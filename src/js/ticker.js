// ticker.js - The ticker along the foot of the screen (.ticker, ticker.css), in two parts:
// the market's line, scrolling by, and the game's headlines, which hold still beside the
// turn panel.
import { motionPreference } from './motion.js';
import { simulation } from './simulation.js';
import { observeVisibility } from './viewport-visibility.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { dilemmaWaiting, subscribeGame } from './game.js';
import { describeNews, formatTurnDate, iconText, NEWS_SECTIONS, plainText } from './game-news.js';
import { showEvent } from './events.js';
import { showGovernmentSection } from './government.js';

// ----------------------------------------------------------------- the market

// The market's line, in the market's key (.ticker-market, view-toggle.js). Items are
// persistent (keyed by tag/name): percent values are tweened between ticks. The marquee is
// driven in JS at a constant px/s, so changes in text width never make it jump. It pauses
// while the ticker is off screen or hidden (for example while the globe is explored on its
// own). Each item ends with a sparkline of its recent history (sparkline.js), redrawn once
// per feed tick; the frame loop only moves the line.
(function () {
    const ticker = document.querySelector('.ticker-txt');
    if (!ticker) return;
    const line = ticker.closest('.ticker-line') || ticker;
    // What the line scrolls by in.
    const frameBox = ticker.closest('.ticker-window') || line.parentElement;
    const feed = simulation.getFeed('goods');

    const SPEED = 50;      // marquee speed in px per second
    const DURATION = 700;  // number tween; a turn mid-tween goes on from what is on screen
    const DIRECTIONS = ['is-positive', 'is-negative', 'is-neutrale'];
    const ease = t => 1 - Math.pow(1 - t, 3);
    const lerp = (a, b, t) => a + (b - a) * t;
    const keyOf = item => item.tag || item.name;
    const format = pct => `${pct > 0 ? '+' : ''}${pct.toFixed(1)}`;
    // The ticker shows and colors by the trend change (trendPercent in simulation.js).
    const trendOf = item => Number(item.trendPercent ?? item.changePercent) || 0;

    const items = new Map();
    let signature = '';
    let lineWidth = 0;
    let room = frameBox.clientWidth;
    let x = room;
    let raf = 0;
    let last = 0;
    let onScreen = false;

    new ResizeObserver(() => { lineWidth = line.offsetWidth; }).observe(line);
    // As the headlines take more of the ticker, a line still coming in comes in from there.
    new ResizeObserver(() => {
        room = frameBox.clientWidth;
        x = Math.min(x, room);
    }).observe(frameBox);

    function applyTransform() {
        line.style.transform = motionPreference.matches ? '' : `translate3d(${x}px, 0, 0)`;
    }

    function paint(entry) {
        const text = format(entry.cur);
        if (text === entry.text) return;
        entry.text = text;
        entry.val.textContent = text;
    }

    function setDirection(entry, item) {
        const change = trendOf(item);
        const direction = change > 0 ? 'is-positive' : (change < 0 ? 'is-negative' : 'is-neutrale');
        if (entry.dir === direction) return;
        entry.dir = direction;
        entry.val.classList.remove(...DIRECTIONS);
        entry.val.classList.add(direction);
    }

    function build(current) {
        ticker.replaceChildren();
        items.clear();
        ticker.append('MondayMarket ||| ');
        current.forEach((item, index) => {
            if (index) ticker.append(' | ');
            const wrapper = document.createElement('span');
            wrapper.className = 'ticker-item';
            const val = document.createElement('span');
            val.className = 'ticker-val';
            // Same order as the ledger rows: name, change, sparkline.
            wrapper.append(`${item.name} `, val);
            const spark = createSparkline(wrapper, 'ticker-spark');
            ticker.append(wrapper);

            const pct = trendOf(item);
            const entry = { val, spark, cur: pct, from: pct, to: pct, t0: 0, done: true, dir: null, text: '' };
            paint(entry);
            setDirection(entry, item);
            updateSparkline(spark, item.history, pct >= 0);
            items.set(keyOf(item), entry);
        });
        lineWidth = line.offsetWidth;
        applyTransform();
    }

    function frame(now) {
        const reduced = motionPreference.matches;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;

        let tweening = false;
        items.forEach(entry => {
            if (entry.done) return;
            const progress = reduced ? 1 : Math.min(1, (now - entry.t0) / DURATION);
            entry.cur = lerp(entry.from, entry.to, ease(progress));
            paint(entry);
            if (progress < 1) tweening = true; else entry.done = true;
        });

        if (reduced) {
            x = 0;
        } else {
            x -= SPEED * dt;
            if (x < -lineWidth) x = room;
        }
        applyTransform();

        const keepGoing = !document.hidden && onScreen && (!reduced || tweening);
        raf = keepGoing ? requestAnimationFrame(frame) : 0;
    }

    function startLoop() {
        if (raf || !onScreen || !items.size) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
    }

    function render(current) {
        if (!current || !current.length) return;
        const nextSignature = current.map(keyOf).join('\u0001');
        if (nextSignature !== signature) {
            signature = nextSignature;
            build(current);
            startLoop();
            return;
        }
        const now = performance.now();
        current.forEach(item => {
            const entry = items.get(keyOf(item));
            if (!entry) return;
            entry.from = entry.cur;
            entry.to = trendOf(item);
            entry.t0 = now;
            entry.done = false;
            setDirection(entry, item);
            updateSparkline(entry.spark, item.history, entry.to >= 0);
        });
        startLoop();
    }

    observeVisibility(frameBox, isVisible => {
        onScreen = isVisible;
        startLoop();
    });

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) startLoop();
    });

    feed.subscribe(render, { immediate: true });
})();

// ----------------------------------------------------------------- the headlines

// What has just happened in the bloc the player governs (game.js log, game-news.js), the
// newest nearest the turn panel, whose key brings it: the last turn's lit up, then the
// ones before, each with its date, as many as fit whole. A dilemma's own gives way to the
// one that says how it was decided. Each is a key that opens what it is about: the event
// window for a dilemma that still waits (events.js), and for any other the government
// window, on the section that explains it (NEWS_SECTIONS).

// The most headlines made, which is more than fit on a screen.
const HEADLINES = 8;

const news = document.querySelector('.ticker-news');
let game = null;
let shown = null;

// Whether a news item is a dilemma the player has decided since (choose in world.js adds
// the choice to the news of the same turn).
const isDecided = ({ turn, item }, log) => item.type === 'event'
    && log.some(other => other.turn === turn && other.item.type === 'choice' && other.item.event === item.key);

function headline({ turn, item }) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'ticker-headline btn-plain';
    key.classList.toggle('is-new', turn === game.world.turn);
    const date = document.createElement('span');
    date.className = 'ticker-headline-date';
    date.textContent = formatTurnDate(game.model, turn);
    // Each name goes with its icon, and political capital by its icon (the marks, iconText).
    // The tooltip tells it whole, for one cut short.
    const [what, detail] = describeNews(game, item);
    const text = `${what}${detail ? `: ${detail}` : ''}`;
    key.title = plainText(text);
    key.append(date, ' ', ...iconText(text));
    key.addEventListener('click', () => {
        if (item.type === 'event' && dilemmaWaiting() && item.key === game.world.bloc.dilemma) showEvent();
        else showGovernmentSection(NEWS_SECTIONS[item.type] ?? 'government');
    });
    return key;
}

// Shows as many headlines as fit whole in the room the ticker gives them (its max-width,
// ticker.css), the newest first, and hides the rest. The newest always shows, cut short if
// it must be. All of them show while they are measured, so the news takes all of its room.
function fitHeadlines() {
    const headlines = [...news.children];
    headlines.forEach(key => { key.hidden = false; });
    // A px to spare, as clientWidth is rounded and the widths are not.
    const room = news.clientWidth + 1;
    const widths = headlines.map(key => key.getBoundingClientRect().width);
    let used = 0;
    headlines.forEach((key, index) => {
        used += widths[index];
        key.hidden = index > 0 && used > room;
    });
}

if (news) {
    subscribeGame(current => {
        game = current;
        const { blocKey, turn: now } = game.world;
        const entries = game.log.filter((entry, index, log) => !isDecided(entry, log)).slice(0, HEADLINES);
        // Made anew only when they change: a move that brings no news leaves them be.
        const next = [`${blocKey} ${now}`, ...entries.map(({ turn, item }) => `${turn} ${item.type} ${item.key ?? ''}`)].join('\u0001');
        if (next === shown) return;
        shown = next;
        news.replaceChildren(...entries.map(headline));
        fitHeadlines();
    });
    // Their room follows the ticker's width, and so the screen's.
    new ResizeObserver(() => fitHeadlines()).observe(news.parentElement);
}

