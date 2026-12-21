// ledger.js - Ledgers: live lists of items, all of one kind (ledger.css). Each row has
// the item's name on the left, after its icon if it has one, and on the right its
// figures, its value with its unit right after it and then its change, and after a gap
// a sparkline of its history. What a row shows is its line's to say: a market link's,
// in a fact sheet, shows the pushing item's change weighted by the link, and a stat's
// adds a meter between its name and its figures, filled to its value in the color of
// having more of it.
// The market window has one ledger per <div data-ledger="feed id"> in index.html (the
// blocs, corps and goods), mounted here; a bloc's or a corp's fact sheet mounts its own
// with mountLedger (factsheet.js): its stats and affinities, and its market sections.
// Rows are persistent (keyed by tag/name): the numbers are tweened between redraws, and
// rows slide to their new place when the order changes (FLIP technique via the Web
// Animations API). A ledger redraws on its feed's ticks, if it follows a feed, and
// whenever its owner asks (refresh). The sort picks the order (SORTS); data-sort sets
// it in index.html. The numbers are amounts and their change in percent, unless the
// ledger writes its own (a fact sheet's shares). The colors follow each row's tone: the
// way its change goes, or what its line() makes of it (a stat whose rise is bad news).
// A ledger can show its total at the end of the title bar above it (.title-bar-info,
// layout.css), tweened with the rows (TOTALS). The market window's add the values up,
// when the rows share one unit: goods each have their own, so their ledger shows no
// total.
// A row's browser tooltip can tell more: goodsTooltip lists the goods that push an item
// or an entry above it (data/relations.json), each with its effect, how far the good's
// move from its start shifts where the item rests, in percent. Tooltips are filled when
// the pointer enters the row, since the browser closes a tooltip whose text changes.
import { motionPreference } from './motion.js';
import { simulation } from './simulation.js';
import { observeVisibility } from './viewport-visibility.js';
import { createSparkline, updateSparkline } from './sparkline.js';

const valueFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });
const percentText = value => `${percentFormat.format(value)}%`;

// Number tween and row slide; a turn played mid-tween goes on from the numbers on screen.
const DURATION = 700;
const REORDER_DURATION = 500;
const ease = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const keyOf = item => item.tag || item.name;

// A shift of where an item rests, in log terms (weight x log distance, as
// restingShifts() in simulation.js sums it), as a percent.
export const shiftPercent = shift => (Math.exp(shift) - 1) * 100;

// What a row shows of an item of a feed's tree: its name after its feed's icon
// (data-icon in index.html), value, unit, trend change and history. A ledger's line() can
// show something else, or more (see mountLedger).
export function feedLine(item) {
    return {
        key: keyOf(item),
        name: item.name,
        icon: simulation.iconOf(item),
        value: item.value,
        unit: item.unit || '',
        change: Number(item.trendPercent ?? item.changePercent) || 0,
        history: item.history ?? [item.value]
    };
}

// Row orders: the biggest first, by value, by change, or by the change's size either way;
// or as items() gives them (given).
const SORTS = {
    value: (a, b) => b.value - a.value,
    change: (a, b) => b.change - a.change,
    magnitude: (a, b) => Math.abs(b.change) - Math.abs(a.change),
    given: () => 0
};

// How a ledger writes its numbers by default: amounts, and their change in percent.
const AMOUNTS = { value: value => valueFormat.format(value), change: percentText };

// The tones a row can take, each a color (ledger.css).
const TONES = ['positive', 'negative', 'neutrale'];

// What a ledger can show at the end of its title bar, from the rows' figures on screen:
// { figure, unit, tone }, its number, the unit after it, and the way it goes, the tone a
// row would take (TONES); or null for none. The values added up, with their unit, when
// the rows share one (sum); or the changes compounded, as shifts in log terms add up,
// colored by the way they go, none counting as up, as a row's change is (compound): a
// fact sheet's market links, together.
const TOTALS = {
    sum: figures => (figures.every(figure => figure.unit === figures[0].unit)
        ? { figure: valueFormat.format(figures.reduce((sum, figure) => sum + figure.value, 0)), unit: figures[0].unit, tone: '' }
        : null),
    compound: figures => {
        const change = (figures.reduce((product, figure) => product * (1 + figure.change / 100), 1) - 1) * 100;
        return { figure: percentText(change), unit: '', tone: change < 0 ? 'negative' : 'positive' };
    }
};

// Each node of a feed's tree with the node above it (null at the top), by the tree's
// root: built once the tree is in, as trees never change shape.
const parentMaps = new WeakMap();
function parentOf(feed, node) {
    if (!feed.root) return null;
    let parents = parentMaps.get(feed.root);
    if (!parents) {
        parents = new Map();
        const visit = (child, parent) => {
            parents.set(child, parent);
            child.children.forEach(grandchild => visit(grandchild, child));
        };
        feed.root.children.forEach(child => visit(child, null));
        parentMaps.set(feed.root, parents);
    }
    return parents.get(node) ?? null;
}

// A row's tooltip, for an item of a feed's tree: the combined effect of the goods that
// push the item or an entry above it, then each good with its effect, the biggest first.
export function goodsTooltip(feed, item) {
    const goods = simulation.getFeed('goods').root;
    if (!goods) return item.name;
    const own = new Set(goods.children);
    const weights = new Map();
    for (let node = item; node; node = parentOf(feed, node)) {
        simulation.getRelationsTo(node).forEach(({ from, weight }) => {
            if (own.has(from)) weights.set(from, (weights.get(from) || 0) + weight);
        });
    }
    if (!weights.size) return item.name;
    const links = [...weights]
        .map(([good, weight]) => ({ good, shift: weight * simulation.distanceFromStart(good) }))
        .sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift));
    const total = links.reduce((sum, link) => sum + link.shift, 0);
    return [
        `${item.name} [${percentText(shiftPercent(total))}]`,
        ...links.map(link => `${link.good.name} ${percentText(shiftPercent(link.shift))}`)
    ].join('\n');
}

// Mounts a ledger in host, which takes the base class, and keeps it up to date while it
// is on screen. options:
//   feed           the feed whose ticks redraw it (simulation.js), if any
//   items()        the items to show, read on every redraw
//   line(item)     what an item's row shows (feedLine by default): { key, name, value,
//                  unit, change, history }, and if it likes, its icon (an image's url),
//                  its tone ("positive", "negative" or "neutrale"; by default the way the
//                  change goes, none counting as up), and its meter: a bar filled to its
//                  value, a share from 0 to 1, in the color of the tone it names (the
//                  tone of having more of it). A line without a value shows its change
//                  alone.
//   sort           one of SORTS, value by default
//   format         { value(number), change(number) }, the texts of its numbers
//                  (AMOUNTS by default)
//   tooltip(item)  a row's browser tooltip, if any
//   total          one of TOTALS, which the title bar above the ledger shows at its
//                  end; none by default
// Returns { refresh, destroy }: refresh() redraws it with the items as they are now (a
// ledger without a feed draws only then), and destroy() stops it.
export function mountLedger(host, { feed = null, items, line: lineOf = feedLine, sort = 'value', format = AMOUNTS, tooltip = null, total = null }) {
    host.classList.add('ledger');
    const bar = host.parentElement?.querySelector(':scope > .title-bar') || null;
    const label = host.dataset.ledger || bar?.querySelector(':scope > .title-bar-name')?.textContent || 'ledger';
    if (!SORTS[sort]) console.warn(`Ledger "${label}": unknown sort "${sort}", so it sorts by value`);
    if (total && !TOTALS[total]) console.warn(`Ledger "${label}": unknown total "${total}", so its title bar shows none`);
    if (total && !bar) console.warn(`Ledger "${label}": no title bar (.title-bar) above it, so its total shows nowhere`);
    const compare = SORTS[sort] || SORTS.value;
    const totalOf = bar ? TOTALS[total] || null : null;
    // The total's place: the info at the end of the title bar (layout.css), made there if
    // the bar has none, with its figure and its unit, which paintTotal() keeps up to date.
    let figureEl = null;
    let unitEl = null;
    if (totalOf) {
        let info = bar.querySelector(':scope > .title-bar-info');
        if (!info) {
            info = document.createElement('span');
            info.className = 'title-bar-info';
            bar.append(info);
        }
        figureEl = document.createElement('span');
        unitEl = document.createElement('span');
        info.replaceChildren(figureEl, unitEl);
    }
    const rows = new Map();
    let lastTotal = null;
    let raf = 0;
    let inViewport = false;
    let renderQueued = false;
    let stopped = false;

    function createRow(line) {
        const row = document.createElement('div');
        row.className = 'ledger-row';
        row.dataset.itemKey = line.key;
        const span = (className, text = '') => {
            const node = document.createElement('span');
            node.className = className;
            node.textContent = text;
            return node;
        };
        // The figures make one run of text on the right, whose numbers paint() keeps up to
        // date: the value with its unit right after it, for a line with a value, then the
        // change. Each is a part the run only breaks between (ledger.css).
        const figures = span('ledger-figures');
        const valueEl = Number.isFinite(line.value) ? span('ledger-value') : null;
        if (valueEl) {
            const amount = span('ledger-amount');
            amount.append(valueEl);
            if (line.unit) amount.append(' ', span('ledger-unit', line.unit));
            figures.append(amount, ' ');
        }
        const changeEl = span('ledger-change');
        figures.append(changeEl);
        // The name, after its icon if it has one (.icon-name, base.css).
        const name = span('ledger-name', line.name);
        if (line.icon) {
            const icon = document.createElement('img');
            icon.src = line.icon;
            icon.alt = '';
            name.classList.add('icon-name');
            name.prepend(icon);
        }
        // The meter, between the name and the figures, which paint() keeps filled to the
        // value (ledger.css).
        if (TONES.includes(line.meter)) {
            const meter = span('ledger-meter');
            meter.setAttribute('aria-hidden', 'true');
            row.classList.add('has-meter', `is-meter-${line.meter}`);
            row.append(name, meter, figures);
        } else {
            row.append(name, figures);
        }
        // The sparkline is the last column (sparkline.js).
        const spark = createSparkline(row);
        const entry = {
            row,
            item: null,
            line,
            spark,
            valueEl,
            changeEl,
            cur: null,
            from: null,
            to: null,
            t0: 0,
            lastValueText: null,
            lastChangeText: null,
            lastLevel: null
        };
        // The tooltip is a snapshot taken on entering the row (entry.item is the latest
        // item, set on every render).
        if (tooltip) {
            row.addEventListener('pointerenter', () => {
                row.title = tooltip(entry.item);
            });
        }
        return entry;
    }

    // The numbers a row tweens between: its value (none without one) and its change.
    const figuresOf = line => ({ value: Number.isFinite(line.value) ? line.value : 0, change: line.change });

    function paint(entry) {
        if (entry.valueEl) {
            const valueText = format.value(entry.cur.value);
            if (valueText !== entry.lastValueText) {
                entry.lastValueText = valueText;
                entry.valueEl.textContent = valueText;
            }
        }
        if (entry.line.meter) {
            // Kept to a thousandth, so a tween rewrites it only as far as it shows.
            const level = Math.round(Math.min(1, Math.max(0, entry.cur.value)) * 1000) / 1000;
            if (level !== entry.lastLevel) {
                entry.lastLevel = level;
                entry.row.style.setProperty('--ledger-level', String(level));
            }
        }
        const changeText = format.change(entry.cur.change);
        if (changeText !== entry.lastChangeText) {
            entry.lastChangeText = changeText;
            entry.changeEl.textContent = changeText;
        }
    }

    function paintTotal() {
        if (!totalOf || !rows.size) return;
        const figures = [...rows.values()].map(entry => ({ ...entry.cur, unit: entry.line.unit }));
        const total = totalOf(figures) ?? { figure: '', unit: '', tone: '' };
        const text = `${total.tone}|${total.figure}|${total.unit}`;
        if (text === lastTotal) return;
        lastTotal = text;
        figureEl.className = `title-bar-figure${total.tone ? ` is-${total.tone}` : ''}`;
        figureEl.textContent = total.figure;
        unitEl.textContent = total.unit ? ` ${total.unit}` : '';
    }

    function step(now) {
        const reduced = motionPreference.matches;
        let active = false;
        rows.forEach(entry => {
            const progress = reduced ? 1 : Math.min(1, (now - entry.t0) / DURATION);
            const eased = ease(progress);
            entry.cur.value = lerp(entry.from.value, entry.to.value, eased);
            entry.cur.change = lerp(entry.from.change, entry.to.change, eased);
            paint(entry);
            if (progress < 1) active = true;
        });
        paintTotal();
        raf = active && !document.hidden && inViewport && !stopped ? requestAnimationFrame(step) : 0;
    }

    function startLoop() {
        if (!raf && inViewport) raf = requestAnimationFrame(step);
    }

    function render() {
        const shown = items().map(item => ({ item, line: lineOf(item) }));
        if (!shown.length) return;
        shown.sort((a, b) => compare(a.line, b.line));
        const keys = new Set(shown.map(({ line }) => line.key));
        const now = performance.now();
        const reduced = motionPreference.matches;
        const orderChanged = host.children.length !== shown.length
            || shown.some(({ line }, index) => host.children[index].dataset.itemKey !== line.key);

        // FLIP "first": remember where each existing row is before reordering.
        const firstRects = new Map();
        if (!reduced && orderChanged) {
            rows.forEach((entry, key) => firstRects.set(key, entry.row.getBoundingClientRect()));
        }

        // Drop rows whose items disappeared; create rows for new items.
        rows.forEach((entry, key) => {
            if (!keys.has(key)) { entry.row.remove(); rows.delete(key); }
        });
        shown.forEach(({ line }) => {
            if (rows.has(line.key)) return;
            const entry = createRow(line);
            entry.cur = figuresOf(line);
            paint(entry);
            rows.set(line.key, entry);
            host.appendChild(entry.row);
        });

        // Apply the new order, then set tween targets and each row's tone.
        const flashes = [];
        shown.forEach(({ item, line }, index) => {
            const entry = rows.get(line.key);
            if (host.children[index] !== entry.row) {
                host.insertBefore(entry.row, host.children[index] || null);
            }

            entry.from = { ...entry.cur };
            entry.to = figuresOf(line);
            entry.t0 = now;
            entry.item = item;
            entry.line = line;
            // The tone colors the change, the sparkline and the row's flash, which marks
            // a turn from good to bad news or back.
            const tone = TONES.includes(line.tone) ? line.tone : (line.change >= 0 ? 'positive' : 'negative');
            updateSparkline(entry.spark, line.history, tone === 'neutrale' ? null : tone === 'positive');
            TONES.forEach(name => {
                entry.changeEl.classList.toggle(`is-${name}`, name === tone);
                entry.row.classList.toggle(`is-${name}`, name === tone);
            });
            const prevTone = entry.row.dataset.tone;
            entry.row.dataset.tone = tone;
            if (prevTone && prevTone !== tone && tone !== 'neutrale' && prevTone !== 'neutrale') {
                entry.row.classList.remove('is-flashing');
                flashes.push(entry.row);
            }
        });
        if (flashes.length) {
            void flashes[0].offsetWidth; // restart the flash animation
            flashes.forEach(row => row.classList.add('is-flashing'));
        }

        // FLIP "last/invert/play": slide rows from their old position to the new one.
        if (!reduced && orderChanged) {
            rows.forEach((entry, key) => {
                const first = firstRects.get(key);
                if (!first) return;
                const last = entry.row.getBoundingClientRect();
                const dx = first.left - last.left;
                const dy = first.top - last.top;
                if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
                entry.row.animate(
                    [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
                    { duration: REORDER_DURATION, easing: 'cubic-bezier(.2, .7, .2, 1)' }
                );
            });
        }

        startLoop();
    }

    // A feed tick can reach the ledger more than once in a task (its own subscription,
    // and its owner's refresh, say once a treemap draws): those merge into one render
    // with the latest items.
    function requestRender() {
        if (renderQueued || stopped) return;
        renderQueued = true;
        queueMicrotask(() => {
            renderQueued = false;
            if (stopped || document.hidden || !inViewport) return;
            render();
        });
    }

    const stops = [
        observeVisibility(host, isVisible => {
            const changed = inViewport !== isVisible;
            inViewport = isVisible;
            if (!inViewport) {
                cancelAnimationFrame(raf);
                raf = 0;
            } else if (changed) {
                requestRender();
            }
        })
    ];
    if (feed) stops.push(feed.subscribe(requestRender));
    document.addEventListener('visibilitychange', requestRender);

    return {
        refresh: requestRender,
        destroy() {
            stopped = true;
            stops.forEach(stop => stop());
            document.removeEventListener('visibilitychange', requestRender);
            cancelAnimationFrame(raf);
            raf = 0;
        }
    };
}

// The market window's ledgers: each shows its feed's top items, or once its treemap is
// drilled into, the items the treemap shows (treemap.js reports them with a
// treemap:items event), in the order data-sort names, with the total at the end of its
// title bar.
document.querySelectorAll('[data-ledger]').forEach(host => {
    const feedId = host.dataset.ledger;
    if (!feedId) return;
    const feed = simulation.getFeed(feedId);
    let shown = null;
    const ledger = mountLedger(host, {
        feed,
        items: () => shown || feed.root?.children || [],
        sort: host.dataset.sort || 'value',
        tooltip: item => goodsTooltip(feed, item),
        total: 'sum'
    });
    document.addEventListener('treemap:items', event => {
        const detail = event.detail;
        if (!detail || detail.feedId !== feedId) return;
        shown = detail.items;
        ledger.refresh();
    });
});

