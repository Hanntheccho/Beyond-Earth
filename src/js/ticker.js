// ticker.js - The ticker along the foot of the screen (.ticker, ticker.css), after the
// market's key (view-toggle.js): the bloc's stats, scrolling by, and the game's headlines,
// which hold still beside the turn panel.
import { motionPreference } from './motion.js';
import { observeVisibility } from './viewport-visibility.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { dilemmaWaiting, lastMove, subscribeGame } from './game.js';
import { describeFall, describeNews, formatTurnDate, iconText, keyMark, newsKey, newsSection, plainText } from './game-news.js';
import { percent, points, toneOf } from './numbers.js';
import { showEvent } from './events.js';
import { showGovernmentSection } from './government.js';
import { showGoal } from './pois.js';
import { ease, lerp, TWEEN_MS } from './tween.js';

// ----------------------------------------------------------------- the stats

// The stats of the bloc the player governs, but its affys (data/model/stats.json), in
// a key that opens the government window on the one that is pressed, or from the keyboard, on
// them all: each one's name after its icon, its value, how far it moved last turn, in the color
// of what that means, and a sparkline of its past (sparkline.js). Each turn puts the ones that
// moved the most first and starts the line over, at rest for a moment, so what has just changed
// is read at once; then it scrolls by, round and round, unless it fits whole. The items are
// persistent, and their numbers tween from one turn to the next (tween.js). The marquee is driven in JS at
// a constant px/s, so changes in text width never make it jump. It holds still while it is
// pointed at, so a press lands on the stat it was aimed at; it pauses while the ticker is off
// screen or hidden, and with reduced motion the line stands still. Once the government has fallen
// (end.js), all it says is how it fell, as the turn panel does (describeFall, game-news.js), over and
// over, with no end to it, and the key opens the window on that.
(function () {
    const line = document.querySelector('.ticker-line');
    const key = line?.closest('.ticker-stats');
    if (!key) return;

    const SPEED = 50;       // marquee speed in px per second
    const REST_MS = 4000;   // how long the line stands still as a turn starts it over
    const OVER_TIMES = 24;  // more of how it fell than fits on any screen
    const TONES = ['positive', 'negative', 'neutrale'];

    const items = new Map(); // by stat id
    let shown = '';
    let lineWidth = 0;
    let room = key.clientWidth;
    let x = 0;
    let restsUntil = 0;
    let raf = 0;
    let last = 0;
    let onScreen = false;
    let isPointedAt = false;
    let isOver = false;
    let overWidth = 0;      // from one telling of how it fell to the next

    key.addEventListener('click', event => {
        if (isOver) showGovernmentSection('government');
        else showGovernmentSection('stats', event.target.closest('.ticker-item')?.dataset.id);
    });
    key.addEventListener('pointerenter', () => { isPointedAt = true; });
    key.addEventListener('pointerleave', () => {
        isPointedAt = false;
        startLoop();
    });

    // The line's width, and once the government has fallen, from one telling of it to the next: both
    // grow as the icons in them load.
    function measure() {
        lineWidth = line.offsetWidth;
        if (isOver) overWidth = line.children[1].getBoundingClientRect().left - line.children[0].getBoundingClientRect().left;
    }
    new ResizeObserver(measure).observe(line);
    // As the headlines take more of the ticker, a line still coming in comes in from there.
    new ResizeObserver(() => {
        room = key.clientWidth;
        x = Math.min(x, room);
        startLoop();
    }).observe(key);

    function applyTransform() {
        line.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
    }

    // A stat's item, by its id, under its name with its icon (keyMark, game-news.js).
    function createItem(id, name) {
        const span = (className, text = '') => {
            const node = document.createElement('span');
            node.className = className;
            node.textContent = text;
            return node;
        };
        const node = span('ticker-item');
        node.dataset.id = id;
        const value = span('ticker-value');
        const change = span('ticker-change');
        node.append(...iconText(name), ' ', value, ' ', change);
        return { node, value, change, spark: createSparkline(node, 'ticker-spark'), cur: null, from: null, to: null, t0: 0, done: true };
    }

    // How the government fell, once.
    function createOver(game) {
        const node = document.createElement('span');
        node.className = 'ticker-over';
        node.append(...iconText(describeFall(game)));
        return node;
    }

    // Writes only what changed, so a glitch in a text (glitch.js) runs its course.
    function paint(item) {
        const texts = { value: percent(item.cur.value), change: points(item.cur.change) };
        ['value', 'change'].forEach(part => {
            if (item[part].dataset.text === texts[part]) return;
            item[part].dataset.text = texts[part];
            item[part].textContent = texts[part];
        });
    }

    // Whether the line has to move to be read whole.
    const scrolls = () => !motionPreference.matches && lineWidth > room;

    function frame(now) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;

        let tweening = false;
        items.forEach(item => {
            if (item.done) return;
            const progress = motionPreference.matches ? 1 : Math.min(1, (now - item.t0) / TWEEN_MS);
            item.cur = { value: lerp(item.from.value, item.to.value, ease(progress)), change: lerp(item.from.change, item.to.change, ease(progress)) };
            paint(item);
            if (progress < 1) tweening = true; else item.done = true;
        });

        if (!scrolls()) {
            x = 0;
        } else if (now >= restsUntil && !isPointedAt) {
            x -= SPEED * dt;
            if (isOver) x %= overWidth;
            else if (x < -lineWidth) x = room;
        }
        applyTransform();

        raf = !document.hidden && onScreen && (tweening || (scrolls() && !isPointedAt)) ? requestAnimationFrame(frame) : 0;
    }

    function startLoop() {
        if (raf || !onScreen || !items.size) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
    }

    subscribeGame(game => {
        const { model, world, trail } = game;
        const now = performance.now();
        const stats = model.stats.filter(stat => !model.affys.includes(stat.id));
        const moves = new Map(stats.map(stat => [stat.id, lastMove(stat.id)]));
        stats.forEach(stat => {
            if (!items.has(stat.id)) items.set(stat.id, createItem(stat.id, keyMark(game, world.blocKey, stat.id)));
            const item = items.get(stat.id);
            item.to = { value: world.bloc.values[stat.id], change: moves.get(stat.id) };
            item.from = item.cur ?? item.to;
            item.cur = item.from;
            item.t0 = now;
            item.done = false;
            paint(item);
            const tone = toneOf(item.to.change, stat.trend);
            TONES.forEach(name => item.change.classList.toggle(`is-${name}`, name === tone));
            const past = trail.get(stat.id) ?? [];
            const trend = toneOf(past.at(-1) - past[0] || 0, stat.trend);
            updateSparkline(item.spark, past, trend === 'neutrale' ? null : trend === 'positive');
        });
        // A turn, the last one's fall, or a new game starts the line over; a move within the turn does
        // not.
        isOver = Boolean(world.over) && !game.isChoosing;
        const next = `${world.blocKey} ${world.turn} ${isOver}`;
        if (next !== shown) {
            shown = next;
            if (isOver) {
                line.replaceChildren(...Array.from({ length: OVER_TIMES }, () => createOver(game)));
            } else {
                const biggestFirst = stats.sort((a, b) => Math.abs(moves.get(b.id)) - Math.abs(moves.get(a.id)));
                line.replaceChildren(...biggestFirst.map(stat => items.get(stat.id).node));
            }
            key.setAttribute('aria-label', isOver ? `${plainText(describeFall(game))}. Opens the government window on it` : 'Stats: opens the government window on them');
            measure();
            x = 0;
            restsUntil = isOver ? now : now + REST_MS;
            applyTransform();
        }
        startLoop();
    });

    observeVisibility(key, isVisible => {
        onScreen = isVisible;
        startLoop();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) startLoop();
    });
})();

// ----------------------------------------------------------------- the headlines

// What has just happened in the bloc the player governs (game.js log, game-news.js), the
// newest nearest the turn panel, whose key brings it: the last turn's lit up, then the
// ones before, each with its date, as many as fit whole. A dilemma's own gives way to the
// one that says how it was decided. Each is a key that opens what it is about: the event
// window for a dilemma that still waits (events.js), the bloc's popup for a goal won (pois.js), and
// for any other the government window, on what it names (newsKey), in the section that explains it
// (newsSection).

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
    // Each name goes with its icon, and political capital by its icon (the marks, iconText), and
    // a detail that says it all, such as a vote that fell short, has its color. The tooltip tells
    // it whole, for one cut short.
    const [what, detail = '', tone = ''] = describeNews(game, item);
    const lead = `${what}${detail ? ': ' : ''}`;
    const told = document.createElement('span');
    if (tone) told.className = `is-${tone}`;
    told.append(...iconText(detail));
    key.title = plainText(`${lead}${detail}`);
    key.append(date, ' ', lead, told);
    key.addEventListener('click', () => {
        if (item.type === 'event' && dilemmaWaiting() && item.key === game.world.bloc.dilemma) showEvent();
        else if (item.type === 'goal-won') showGoal(game.world.blocKey, item.key);
        else showGovernmentSection(newsSection(game.model, item), newsKey(game.model, item));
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

