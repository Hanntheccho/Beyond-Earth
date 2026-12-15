// history.js - The government window's History section (government.js): how the bloc
// played has moved over the turns played, from the trail game.js keeps, as small
// multiples under its name: one chart per number, in the groups the fact sheets use
// (government, stats, affinities, interest groups' approval, movements' activism). Every
// share from 0 to 1 is drawn on the same 0 to 100 percent scale, so the charts can be
// compared; political capital and the treasury each get a scale of their own. Each chart
// has a crosshair: pointing at it, or moving along it with the arrow keys once it has the
// focus, reads out the date and the value under it in the chart's corner, which
// otherwise shows the latest value. The charts are drawn only while the section is on
// screen.
import { subscribeGame } from './game.js';
import { formatTurnDate, groupName, movementName } from './game-news.js';
import { observeVisibility } from './viewport-visibility.js';
import { appendSvg as add } from './svg.js';

// The chart's own coordinates (its viewBox); CSS sets the size it is drawn at.
const PLOT_WIDTH = 100;
const PLOT_HEIGHT = 40;
const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const percent = value => `${Math.round(value * 100)}%`;

// The charts of a bloc, by group: { title, charts: [{ key, name, share }] }, share
// telling a 0 to 1 value from an amount with a scale of its own.
function chartGroups(game, blocKey) {
    const { model } = game;
    const share = (key, name) => ({ key, name, share: true });
    return [
        {
            title: 'Government',
            charts: [
                share('legitimacy', 'Legitimacy'),
                share('popularity', 'Popularity'),
                share('debt', 'Debt'),
                { key: 'capital', name: 'Political capital', share: false },
                { key: 'treasury', name: 'Treasury', share: false }
            ]
        },
        { title: 'Stats', charts: model.stats.filter(stat => !model.affinities.includes(stat.id)).map(stat => share(stat.id, stat.name)) },
        { title: 'Affinities', charts: model.affinities.map(id => share(id, model.statById.get(id).name)) },
        { title: 'Interest groups: approval', charts: model.groups.map(group => share(group.id, groupName(game, blocKey, group.id))) },
        { title: 'Movements: activism', charts: model.affinities.map(id => share(`activism:${id}`, movementName(game, blocKey, id))) }
    ];
}

// One chart: its name and latest value on top, the line over the trail, and the first
// and last dates under it.
function chart(game, spec, past) {
    const { model, world } = game;
    const first = world.turn - (past.length - 1);
    const format = value => (spec.share ? percent(value) : amountFormat.format(value));
    let low = 0;
    let high = 1;
    if (!spec.share) {
        low = Math.min(...past);
        high = Math.max(...past);
        const pad = (high - low) * 0.1 || 1;
        low -= pad;
        high += pad;
    }
    const x = index => (past.length > 1 ? index / (past.length - 1) * PLOT_WIDTH : PLOT_WIDTH);
    const y = value => PLOT_HEIGHT - (value - low) / (high - low) * PLOT_HEIGHT;

    const figure = document.createElement('figure');
    figure.className = 'history-chart';
    figure.tabIndex = 0;
    const caption = document.createElement('figcaption');
    caption.className = 'history-chart-head';
    const name = document.createElement('span');
    name.className = 'history-chart-name';
    name.textContent = spec.name;
    const readout = document.createElement('span');
    readout.className = 'history-chart-value';
    caption.append(name, readout);

    const svg = add(figure, 'svg', {
        class: 'history-chart-plot',
        viewBox: `0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`,
        preserveAspectRatio: 'none',
        'aria-hidden': 'true'
    });
    // The middle of the shares' scale, faint, so a line's level reads at a glance.
    if (spec.share) add(svg, 'line', { class: 'history-chart-mid', x1: 0, x2: PLOT_WIDTH, y1: PLOT_HEIGHT / 2, y2: PLOT_HEIGHT / 2 });
    const points = past.map((value, index) => `${x(index).toFixed(2)},${y(value).toFixed(2)}`).join(' ');
    add(svg, 'polygon', { class: 'history-chart-area', points: `${points} ${x(past.length - 1).toFixed(2)},${PLOT_HEIGHT} 0,${PLOT_HEIGHT}` });
    add(svg, 'polyline', { class: 'history-chart-line', points });
    const cross = add(svg, 'line', { class: 'history-chart-cross', y1: 0, y2: PLOT_HEIGHT, visibility: 'hidden' });
    // A dot on the value read out: a line of no length with round caps, which stays round
    // however the chart is stretched (history.css), and shows even with one turn played.
    const dot = add(svg, 'line', { class: 'history-chart-dot' });

    const foot = document.createElement('div');
    foot.className = 'history-chart-foot';
    const [from, to] = [document.createElement('span'), document.createElement('span')];
    from.textContent = formatTurnDate(model, first);
    to.textContent = formatTurnDate(model, world.turn);
    foot.append(from, to);
    figure.prepend(caption);
    figure.append(foot);

    // The crosshair: index is the turn it stands on, or null for none (the latest value).
    let index = null;
    function show(next) {
        index = next === null ? null : Math.max(0, Math.min(past.length - 1, next));
        const at = index ?? past.length - 1;
        readout.textContent = index === null
            ? format(past[at])
            : `${formatTurnDate(model, first + at)} ${format(past[at])}`;
        cross.setAttribute('visibility', index === null ? 'hidden' : 'visible');
        [cross, dot].forEach(line => {
            line.setAttribute('x1', x(at).toFixed(2));
            line.setAttribute('x2', x(at).toFixed(2));
        });
        dot.setAttribute('y1', y(past[at]).toFixed(2));
        dot.setAttribute('y2', y(past[at]).toFixed(2));
        figure.setAttribute('aria-label', `${spec.name}: ${format(past[at])} in ${formatTurnDate(model, first + at)}`);
    }
    svg.addEventListener('pointermove', event => {
        const box = svg.getBoundingClientRect();
        show(Math.round((event.clientX - box.left) / (box.width || 1) * (past.length - 1)));
    });
    svg.addEventListener('pointerleave', () => show(null));
    figure.addEventListener('blur', () => show(null));
    figure.addEventListener('keydown', event => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (step) show((index ?? past.length - 1) + step);
        else if (event.key === 'Home') show(0);
        else if (event.key === 'End') show(past.length - 1);
        else return;
        event.preventDefault();
    });
    show(null);
    return figure;
}

// Fills host with the history of the bloc played and keeps it up to date. Returns a
// function that stops the updates.
export function renderHistory(host) {
    let game = null;
    let onScreen = false;
    let dirty = true;

    const title = document.createElement('p');
    title.className = 'history-title';
    const charts = document.createElement('div');
    host.classList.add('history');
    host.dataset.noGlitch = '';
    host.replaceChildren(title, charts);

    function render() {
        if (!game || !onScreen || !dirty) return;
        dirty = false;
        const { world, trail, blocNames } = game;
        const { blocKey } = world;
        // The trail reaches back to the first turn it still holds.
        const first = world.turn - (trail.get('legitimacy')?.length ?? 1) + 1;
        title.textContent = `${blocNames.get(blocKey) ?? blocKey}, ${formatTurnDate(game.model, first)} to ${formatTurnDate(game.model, world.turn)}`;
        const focused = charts.contains(document.activeElement) ? [...charts.querySelectorAll('.history-chart')].indexOf(document.activeElement) : -1;
        charts.replaceChildren(...chartGroups(game, blocKey).map(group => {
            const section = document.createElement('section');
            section.className = 'history-group';
            const heading = document.createElement('div');
            heading.className = 'div-win-top';
            const label = document.createElement('span');
            label.setAttribute('role', 'heading');
            label.setAttribute('aria-level', '3');
            label.textContent = group.title;
            heading.append(label);
            const grid = document.createElement('div');
            grid.className = 'history-grid';
            grid.append(...group.charts
                .filter(spec => trail.has(spec.key))
                .map(spec => chart(game, spec, trail.get(spec.key))));
            section.append(heading, grid);
            return section;
        }));
        if (focused >= 0) charts.querySelectorAll('.history-chart')[focused]?.focus({ preventScroll: true });
    }

    const stops = [
        subscribeGame(current => {
            game = current;
            dirty = true;
            render();
        }),
        observeVisibility(host, isVisible => {
            onScreen = isVisible;
            render();
        })
    ];
    return () => stops.forEach(stop => stop());
}

