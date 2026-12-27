// ledger.js - Ledgers: live lists of items, all of one kind (ledger.css). Each row has
// the item's name on the left, after its icon if it has one, and on the right its
// figures, its value with its unit right after it and then its change, and after a gap
// a sparkline of its history (feedLine). A row can open something under it, across the
// ledger, as an entry of a fact sheet opens its details (opens, detailsOf in elements.js),
// and there can be the same kind of box on top of them all (above).
// The market window has one ledger per <div data-ledger="feed id"> in index.html (the
// blocs, corps and goods), which feed-panels.js mounts.
// Rows are persistent (keyed by tag/name): the numbers are tweened between redraws (tween.js), and
// rows slide to their new place when the order changes (FLIP technique via the Web
// Animations API). A ledger redraws on its feed's ticks, and whenever its owner asks, while it
// is in sight; out of sight, it rests, but for its first rows, drawn as its feed loads, so its
// window opens as long as it is going to be. The sort picks the order (SORTS); data-sort sets it
// in index.html. The numbers are amounts and their change in percent, and the colors follow the
// way each row's change goes, none counting as up.
// What a ledger's items come to is at the end of the title bar above them (.title-bar-info,
// layout.css). Where they are the parts of one thing, such as a bloc's members, or all the
// blocs, that is the thing itself, in a ledger of its own there, of one row (is-total,
// ledger.css), so it shows how it moves as well; the goods, each with a unit of its own, do
// not add up, so they have none.
// A row's browser tooltip is its item's (itemTooltip, numbers.js), filled when the pointer
// enters the row, since the browser closes a tooltip whose text changes.
import { detailsOf, element, placeNodes } from './elements.js';
import { motionPreference } from './motion.js';
import { amountFormat, itemTooltip, percentText, trendOf } from './numbers.js';
import { lightOwn } from './own-bloc.js';
import { simulation } from './simulation.js';
import { observeVisibility } from './viewport-visibility.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { ease, lerp, tweenFigures, TWEEN_MS } from './tween.js';

// How long a row takes to slide to its new place.
const REORDER_DURATION = 500;
const keyOf = item => item.tag || item.name;

// What a row shows of an item of a feed's tree: its name after its feed's icon
// (data-icon in index.html), value, unit, trend change and history, and its tooltip.
export function feedLine(item) {
    return {
        key: keyOf(item),
        name: item.name,
        icon: simulation.iconOf(item),
        value: item.value,
        unit: item.unit || '',
        change: trendOf(item),
        history: item.history ?? [item.value],
        tooltip: itemTooltip(item)
    };
}

// Row orders: the biggest first, by value, or by change.
const SORTS = {
    value: (a, b) => b.value - a.value,
    change: (a, b) => b.change - a.change
};

// Mounts a ledger in host, which takes the base class, and keeps it up to date while it is
// on screen. options:
//   feed           the feed whose ticks redraw it (simulation.js)
//   items()        the items to show, read on every redraw
//   sort           one of SORTS, value by default
//   opens(item)    what makes the nodes that a press on a row opens under it, or null for a
//                  row that opens nothing; they are made anew on every redraw while they show
//   openRows       the ids of the rows open, by their feed and their key, which come back so
//                  when their rows do, as a treemap's levels come and go: one Set for all the
//                  ledgers of a window, where one is open at a time (elements.js detailsOf)
//   above()        the nodes that go on top of the rows, if any, made anew on every redraw
// Returns what redraws it with the items as they are now: once it is in sight, or at once, for rows
// that are others than before, which the page may be longer or shorter with (isAtOnce).
export function mountLedger(host, { feed, items, sort = 'value', opens = () => null, openRows = new Set(), above = () => [] }) {
    host.classList.add('ledger');
    if (!SORTS[sort]) console.warn(`Ledger "${host.dataset.ledger ?? ''}": unknown sort "${sort}", so it sorts by value`);
    const compare = SORTS[sort] || SORTS.value;
    const rows = new Map();
    // The keys of the rows shown, in order.
    let order = [];
    // The box for what goes on top of them.
    const lead = element('div', 'factsheet-details');
    const leadBody = element('div', 'factsheet-details-body');
    lead.append(leadBody);
    let raf = 0;
    let inViewport = false;
    let renderQueued = false;
    let isDue = false;

    function createRow(line) {
        const row = document.createElement('div');
        row.className = 'ledger-row';
        row.dataset.itemKey = line.key;
        lightOwn(row);
        const span = (className, text = '') => {
            const node = document.createElement('span');
            node.className = className;
            node.textContent = text;
            return node;
        };
        // The figures make one run of text on the right, whose numbers paint() keeps up to
        // date: the value with its unit right after it, then the change. Each is a part the
        // run only breaks between (ledger.css).
        const figures = span('ledger-figures');
        const amount = span('ledger-amount');
        const valueEl = span('ledger-value');
        amount.append(valueEl);
        if (line.unit) amount.append(' ', span('ledger-unit', line.unit));
        const changeEl = span('ledger-change');
        figures.append(amount, ' ', changeEl);
        // The name, after its icon if it has one (.icon-name, base.css).
        const name = span('ledger-name', line.name);
        if (line.icon) {
            const icon = document.createElement('img');
            icon.src = line.icon;
            icon.alt = '';
            name.classList.add('icon-name');
            name.prepend(icon);
        }
        row.append(name, figures);
        // The sparkline is the last column (sparkline.js).
        const spark = createSparkline(row);
        const entry = {
            row,
            name,
            item: null,
            line,
            up: null,
            spark,
            valueEl,
            changeEl,
            cur: null,
            from: null,
            to: null,
            t0: 0,
            lastValueText: null,
            lastChangeText: null
        };
        // The tooltip is a snapshot taken on entering the row (entry.line is the latest, set on
        // every render). All of a feed together, which has no name of its own, has none.
        row.addEventListener('pointerenter', () => {
            row.title = entry.item === feed.root ? '' : entry.line.tooltip;
        });
        return entry;
    }

    // Has what moves in a box rest while that is out of sight (is-away, factsheet.css). Returns
    // what stops watching it.
    const restAway = box => observeVisibility(box, isVisible => box.classList.toggle('is-away', !isVisible));
    restAway(lead);

    // Has a row open what its item does: its name becomes a key, and so does all of the row.
    function letOpen(entry) {
        const { row, name, line } = entry;
        const nameKey = document.createElement('button');
        nameKey.type = 'button';
        nameKey.className = 'ledger-key btn-plain';
        nameKey.textContent = line.name;
        name.lastChild.replaceWith(nameKey);
        row.classList.add('is-key');
        const details = detailsOf(`${host.dataset.ledger}:${line.key}`, openRows, row, () => opens(entry.item)(), isOpen => {
            row.classList.toggle('is-open', isOpen);
            nameKey.setAttribute('aria-expanded', String(isOpen));
        });
        row.addEventListener('click', details.toggle);
        entry.details = details;
        entry.stopWatching = restAway(details.box);
    }
    // A row, then what it opens.
    const nodesOf = ({ row, details }) => (details ? [row, details.box] : [row]);

    // The numbers a row tweens between: its value and its change.
    const figuresOf = line => ({ value: line.value, change: line.change });

    function paint(entry) {
        const valueText = amountFormat.format(entry.cur.value);
        if (valueText !== entry.lastValueText) {
            entry.lastValueText = valueText;
            entry.valueEl.textContent = valueText;
        }
        const changeText = percentText(entry.cur.change);
        if (changeText !== entry.lastChangeText) {
            entry.lastChangeText = changeText;
            entry.changeEl.textContent = changeText;
        }
    }

    function step(now) {
        const reduced = motionPreference.matches;
        let active = false;
        rows.forEach(entry => {
            const progress = reduced ? 1 : Math.min(1, (now - entry.t0) / TWEEN_MS);
            const eased = ease(progress);
            entry.cur.value = lerp(entry.from.value, entry.to.value, eased);
            entry.cur.change = lerp(entry.from.change, entry.to.change, eased);
            paint(entry);
            if (progress < 1) active = true;
        });
        raf = active && !document.hidden && inViewport ? requestAnimationFrame(step) : 0;
    }

    function startLoop() {
        if (!raf && inViewport) raf = requestAnimationFrame(step);
    }

    function render() {
        const shown = items().map(item => ({ item, line: feedLine(item) }));
        shown.sort((a, b) => compare(a.line, b.line));
        const before = order;
        order = shown.map(({ line }) => line.key);
        const now = performance.now();
        const reduced = motionPreference.matches;
        const orderChanged = before.length !== order.length || before.some((key, index) => key !== order[index]);

        // FLIP "first": remember where each row that stays is before reordering, with what it
        // has open.
        const firstRects = new Map();
        if (!reduced && orderChanged) {
            rows.forEach((entry, key) => {
                if (!order.includes(key)) return;
                nodesOf(entry).forEach(node => firstRects.set(node, node.getBoundingClientRect()));
            });
        }

        // Drop rows whose items disappeared; create rows for new items.
        rows.forEach((entry, key) => {
            if (order.includes(key)) return;
            entry.stopWatching?.();
            rows.delete(key);
        });
        shown.forEach(({ item, line }) => {
            if (!rows.has(line.key)) {
                const entry = createRow(line);
                entry.cur = figuresOf(line);
                paint(entry);
                rows.set(line.key, entry);
            }
            const entry = rows.get(line.key);
            entry.item = item;
            entry.line = line;
            if (entry.details) entry.details.refresh();
            else if (opens(item)) letOpen(entry);
        });

        // Apply the new order, then set tween targets and the way each row goes.
        const top = above();
        tweenFigures(leadBody, feed, () => leadBody.replaceChildren(...top));
        placeNodes(host, [...(top.length ? [lead] : []), ...order.flatMap(key => nodesOf(rows.get(key)))]);
        const flashes = [];
        shown.forEach(({ line }) => {
            const entry = rows.get(line.key);
            entry.from = { ...entry.cur };
            entry.to = figuresOf(line);
            entry.t0 = now;
            // The way it goes colors the change, the sparkline and the row's flash, which
            // marks a turn from up to down or back.
            const up = line.change >= 0;
            updateSparkline(entry.spark, line.history, up);
            [entry.row, entry.changeEl].forEach(node => {
                node.classList.toggle('is-positive', up);
                node.classList.toggle('is-negative', !up);
            });
            if (entry.up !== null && entry.up !== up) {
                entry.row.classList.remove('is-flashing');
                flashes.push(entry.row);
            }
            entry.up = up;
        });
        if (flashes.length) {
            void flashes[0].offsetWidth; // restart the flash animation
            flashes.forEach(row => row.classList.add('is-flashing'));
        }

        // FLIP "last/invert/play": slide rows from their old position to the new one.
        firstRects.forEach((first, node) => {
            const last = node.getBoundingClientRect();
            const dx = first.left - last.left;
            const dy = first.top - last.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            node.animate(
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
                { duration: REORDER_DURATION, easing: 'cubic-bezier(.2, .7, .2, 1)' }
            );
        });

        startLoop();
    }

    // A feed tick can reach the ledger more than once in a task (its own subscription,
    // and its owner's refresh, say once a treemap draws): those merge into one render
    // with the latest items.
    function requestRender(isAtOnce = false) {
        isDue ||= isAtOnce;
        if (renderQueued) return;
        renderQueued = true;
        queueMicrotask(() => {
            renderQueued = false;
            if (document.hidden || !(inViewport || isDue || !order.length)) return;
            isDue = false;
            render();
        });
    }

    observeVisibility(host, isVisible => {
        const changed = inViewport !== isVisible;
        inViewport = isVisible;
        if (!inViewport) {
            cancelAnimationFrame(raf);
            raf = 0;
        } else if (changed) {
            requestRender();
        }
    });
    feed.subscribe(() => requestRender());
    document.addEventListener('visibilitychange', () => requestRender());
    return requestRender;
}

