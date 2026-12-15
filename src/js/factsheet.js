// factsheet.js - Fact sheets: every number the page has on a bloc or a corp, in
// sections. The data side of a POI popup (pois.js) shows the sheet of the bloc or corp
// the POI is about, read only. The government window (government.js) shows the
// player's bloc one section at a time, with the controls the player governs with: the
// policy levels and the coalition (game.js makes the moves).
//
// SECTIONS
//   government  regime, coalition, legitimacy, popularity, capital and money, and what
//               happened in the bloc during the last turn
//   groups      the interest groups: their leaning, clout (and its tier), approval (and
//               its mood) and revolt chance, in the coalition or out; with controls, a key
//               to bring each one in or out
//   movements   the affinity movements: support, activism, what they want, and their
//               revolution chance
//   policies    each policy's level, cost per turn and any law on its way, and what it
//               changes; with controls, a slider and an enact key for each
//   stats       the stats and the affinities, with their change and sparkline
//   market      a bloc's output and members, or a corp's value and divisions (the feeds,
//               simulation.js), and what pushes it on the market (data/relations.json)
//   world       every bloc's regime, coalition, legitimacy and popularity, and the
//               upheavals of the last turn
// Values from 0 to 1 show as percentages, and a row's change is how far it has moved
// along its sparkline: the turns played so far, up to the trail game.js keeps.
import { applyGovernment, applyPolicy, restartGame, subscribeGame } from './game.js';
import { describeNews, groupName, movementName } from './game-news.js';
import { simulation } from './simulation.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { getPois } from './poi-data.js';
import { togglePoi } from './pois.js';
import { openView } from './view-toggle.js';
import {
    budgetOf, cloutShares, cloutTier, coalitionLegitimacy, governmentChangeCost, ideologyOf,
    lawPassChance, moodOf, movementsOf, policyChangeCost, revoltChance, turnDate
} from '../engine/world.js';

export const SECTIONS = ['government', 'groups', 'movements', 'policies', 'stats', 'market', 'world'];
// What a POI popup shows.
const POI_SECTIONS = ['government', 'groups', 'movements', 'policies', 'stats', 'market'];

// A change smaller than this, in a value from 0 to 1, counts as none.
const STILL = 0.0005;
// A group leans toward an affinity once its ideology toward it reaches this.
const LEANING = 0.15;
// A policy slider moves in steps of this many percent.
const SLIDER_STEP = 5;

const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signedFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const valueFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
// Link weights, as the ledger row tooltips show them (ledger.js).
const weightFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });
const percent = value => `${Math.round(value * 100)}%`;
// A change in a value from 0 to 1, in percentage points. Rounded first, so a change too
// small to show reads as none rather than as a signed zero.
const points = change => signedFormat.format(Math.round(change * 1000) / 10 || 0);

// What the player sees when a move is refused (setPolicy and setGovernment in world.js).
const ERRORS = {
    over: 'Your government has fallen.',
    loading: 'The game is still loading.',
    pending: 'A law for this policy is already on its way.',
    capital: 'Not enough political capital.',
    marginal: 'Too little clout to govern.',
    groups: 'A government needs at least one group.'
};
const errorText = error => ERRORS[error] ?? `Refused (${error}).`;

// is-positive for good news, is-negative for bad, is-neutrale for a neutral stat or no
// change at all. trend: "positive" when higher is better, "negative" when higher is worse.
function changeClass(change, trend = 'positive') {
    if (trend === 'neutral' || Math.abs(change) < STILL) return 'is-neutrale';
    return (change > 0) === (trend !== 'negative') ? 'is-positive' : 'is-negative';
}

function element(tag, className = '', text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function key(label, focusKey, onClick) {
    const button = element('button', 'factsheet-key', label);
    button.type = 'button';
    button.dataset.focusKey = focusKey;
    button.addEventListener('click', onClick);
    return button;
}

// A row of cells. A cell is a string, { text, className, title }, or an element such as
// a key or a sparkline's holder.
function row(cells, className = '') {
    const node = element('div', `factsheet-row ${className}`.trim());
    cells.forEach(cell => {
        if (cell instanceof Element) {
            node.append(cell);
            return;
        }
        const { text = '', className: cellClass = '', title = '' } = typeof cell === 'object' && cell !== null ? cell : { text: cell };
        const span = element('span', `factsheet-cell ${cellClass}`.trim(), text);
        if (title) span.title = title;
        node.append(span);
    });
    return node;
}

// A cell holding an element.
function holder(child, className = '') {
    const span = element('span', `factsheet-cell ${className}`.trim());
    span.append(child);
    return span;
}

// A section: a status bar with its title (layout.css), then its rows, laid out by kind
// (factsheet.css). headers names the columns, when the rows are a table.
function section(title, kind, headers, rows) {
    const node = element('section', 'factsheet-section');
    const bar = element('div', 'div-win-top');
    const heading = element('span', '', title);
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', '3');
    bar.append(heading);
    const list = element('div', `factsheet-rows is-${kind}`);
    if (headers) list.append(row(headers, 'is-header'));
    list.append(...rows);
    node.append(bar, list);
    return node;
}

// A sparkline of a history, colored like its change.
function spark(history, colorClass) {
    const span = element('span', 'factsheet-cell');
    const sparkline = createSparkline(span, 'factsheet-spark');
    updateSparkline(sparkline, history, colorClass === 'is-positive');
    if (colorClass === 'is-neutrale') sparkline.svg.classList.remove('is-positive', 'is-negative');
    return span;
}

function formatDate({ year, month }) {
    return `${year}-${String(month).padStart(2, '0')}`;
}

// Everything the bloc sections share: the bloc, its names, and its trails.
function blocContext(blocKey, game, controls) {
    const { model, world, trails } = game;
    const bloc = world.blocs[blocKey];
    const trail = trails.get(blocKey) || new Map();
    const history = id => trail.get(id) || [bloc.values[id]];
    return {
        game,
        model,
        world,
        bloc,
        blocKey,
        isPlayer: blocKey === world.playerBloc,
        controls: controls && blocKey === world.playerBloc && !world.over,
        name: id => groupName(game, blocKey, id),
        history,
        change: id => {
            const past = history(id);
            return past[past.length - 1] - past[0];
        },
        // Where a refused move says why: the section's note line.
        note: null
    };
}

// A note line under a section, for what a control has to say.
function noteLine(ctx) {
    ctx.note = element('p', 'factsheet-note');
    ctx.note.setAttribute('role', 'status');
    return ctx.note;
}

function governmentSection(ctx) {
    const { model, world, bloc, blocKey } = ctx;
    const { values } = bloc;
    const regime = model.regimeById.get(bloc.regime);
    const budget = budgetOf(values, model);
    const rows = [];
    if (world.over?.blocKey === blocKey) {
        const { kind, reason, turn } = world.over;
        const cause = kind === 'election' ? 'Lost the election'
            : kind === 'revolution' ? `Revolution of the ${movementName(ctx.game, blocKey, reason)}`
                : `${model.groupById.get(reason)?.revolt ?? 'Revolt'} by the ${ctx.name(reason)}`;
        rows.push(row(['Fallen', { text: `${cause}, ${formatDate(turnDate(model, turn))}`, className: 'is-negative' }], 'is-alert'));
        if (ctx.isPlayer) rows.push(row(['Start again in a new world', key('New game', 'restart', () => restartGame())]));
    } else if (ctx.isPlayer && !ctx.controls) {
        rows.push(row(['You govern this bloc', key('Govern', 'govern', () => openView('government'))]));
    }
    const legitimacy = ctx.change('legitimacy');
    const popularity = ctx.change('popularity');
    rows.push(
        row(['Date', `${formatDate(turnDate(model, world.turn))}, turn ${world.turn}`]),
        row(['Regime', regime?.name ?? bloc.regime]),
        row(['Coalition', bloc.government.map(ctx.name).join(', ')]),
        row(['Legitimacy', { text: `${percent(values.legitimacy)} (${points(legitimacy)})`, className: changeClass(legitimacy), title: 'How firmly the coalition holds power: its share of all clout and its own approval' }]),
        row(['Popularity', { text: `${percent(values.popularity)} (${points(popularity)})`, className: changeClass(popularity), title: 'Every group\'s approval, weighted by clout; the vote, where there are elections' }])
    );
    if (regime?.elections) {
        const left = regime.elections - (world.turn % regime.elections);
        rows.push(row(['Next election', `in ${left} turn${left === 1 ? '' : 's'}, needs ${percent(model.rules.government.majority)}`]));
    }
    rows.push(
        row(['Political capital', `${amountFormat.format(bloc.capital)} of ${model.rules.capital.max}`]),
        row(['Treasury', amountFormat.format(bloc.treasury)]),
        row(['Balance per turn', { text: signedFormat.format(budget.balance), className: changeClass(budget.balance) }]),
        row(['Debt', percent(values.debt)])
    );
    const news = world.news.filter(item => item.blocKey === blocKey).map(item => row(describeNews(ctx.game, item)));
    const sections = [section('Government', 'pairs', null, rows)];
    if (news.length) sections.push(section('Last turn', 'pairs', null, news));
    return sections;
}

function groupsSection(ctx) {
    const { model, bloc } = ctx;
    const { values } = bloc;
    const shares = cloutShares(bloc, model);
    const groups = model.groups.slice().sort((a, b) => shares.get(b.id) - shares.get(a.id));
    const headers = ['group', 'leans', 'clout', 'approval', 'revolt', 'trend', 'coalition'];
    const rows = groups.map(group => {
        const share = shares.get(group.id);
        const tier = cloutTier(share, model);
        const mood = moodOf(values[group.id], model);
        const inside = bloc.government.includes(group.id);
        const risk = revoltChance(bloc, model, group.id);
        const leaning = model.affinities
            .map(affinity => [affinity, ideologyOf(bloc, model, group.id, affinity)])
            .sort((a, b) => b[1] - a[1])[0];
        // The first mood (angry) reads as bad news, the last two (happy, loyal) as good.
        const { moods } = model.rules;
        const moodIndex = moods.findIndex(entry => entry.name === mood);
        const moodClass = moodIndex === 0 ? 'is-negative' : moodIndex >= moods.length - 2 ? 'is-positive' : '';
        let coalition;
        if (ctx.controls) {
            const ids = inside ? bloc.government.filter(id => id !== group.id) : [...bloc.government, group.id];
            const cost = governmentChangeCost(bloc, model, ids);
            const button = key(inside ? 'Leave' : 'Join', `group:${group.id}`, () => {
                const error = applyGovernment(ids);
                if (error && ctx.note) ctx.note.textContent = errorText(error);
            });
            button.title = `${inside ? 'Out of' : 'Into'} the coalition, for ${cost} capital: legitimacy would be ${percent(coalitionLegitimacy(bloc, model, ids))}`;
            button.disabled = cost > bloc.capital || (!inside && tier === 'marginal') || (inside && bloc.government.length === 1);
            coalition = holder(button);
        } else {
            coalition = { text: inside ? 'In' : '-' };
        }
        return row([
            { text: ctx.name(group.id), title: group.desc },
            leaning && leaning[1] >= LEANING ? model.statById.get(leaning[0]).name : '-',
            { text: percent(share), className: tier === 'marginal' ? 'is-dimmed' : '', title: tier[0].toUpperCase() + tier.slice(1) },
            { text: percent(values[group.id]), className: moodClass, title: mood },
            { text: risk > 0 ? `${amountFormat.format(risk * 100)}%` : '-', className: risk > 0 ? 'is-negative' : '' },
            spark(ctx.history(group.id), changeClass(ctx.change(group.id))),
            coalition
        ], inside ? 'is-government' : '');
    });
    const node = section('Interest groups', 'groups', headers, rows);
    // What the coalition holds, under the table.
    const held = bloc.government.reduce((sum, id) => sum + shares.get(id), 0);
    const summary = element('p', 'factsheet-summary',
        `The coalition holds ${percent(held)} of all clout; legitimacy ${percent(values.legitimacy)}.`);
    node.append(summary);
    if (ctx.controls) node.append(noteLine(ctx));
    return [node];
}

function movementsSection(ctx) {
    const { model, bloc } = ctx;
    const policyNames = affinity => (model.affinityPolicies.get(affinity) || []).map(policy => policy.name).join(', ');
    const rows = movementsOf(bloc, model).sort((a, b) => b.support - a.support).map(movement => {
        const against = model.opposites.get(movement.affinity);
        const opposed = against && (model.affinityPolicies.get(against) || []).some(policy => bloc.values[policy.id] > 0);
        const wants = `${policyNames(movement.affinity)} at ${percent(movement.demand)}${opposed ? `, no ${policyNames(against)}` : ''}`;
        const activism = ctx.history(`activism:${movement.affinity}`);
        return row([
            { text: movementName(ctx.game, ctx.blocKey, movement.affinity), title: model.statById.get(movement.affinity)?.desc },
            percent(movement.support),
            { text: percent(movement.activism), className: movement.grievance > movement.activism + STILL ? 'is-negative' : '' },
            { text: wants, className: 'factsheet-wants' },
            { text: movement.chance > 0 ? `${amountFormat.format(movement.chance * 100)}%` : '-', className: movement.chance > 0 ? 'is-negative' : '' },
            spark(activism, changeClass(activism[activism.length - 1] - activism[0], 'negative'))
        ]);
    });
    return [section('Movements', 'movements', ['movement', 'support', 'activism', 'wants', 'revolution', 'trend'], rows)];
}

// What a policy changes, in words: each stat it pushes and each group it pleases or
// angers, through its effects and the groups' ideologies, up for more and down for less.
function policyDetails(ctx, policy) {
    const { model, bloc } = ctx;
    const node = element('p', 'factsheet-details');
    const parts = [];
    (model.outgoing.get(policy.id) || []).forEach(effect => {
        const delta = effect.formula(1) - effect.formula(0);
        if (!Number.isFinite(delta) || !delta) return;
        const stat = model.statById.get(effect.toKey);
        const name = stat ? stat.name : ctx.name(effect.toKey);
        parts.push({ text: `${name} ${delta > 0 ? '↑' : '↓'}`, className: changeClass(delta, stat?.trend ?? 'positive') });
    });
    if (policy.affinity) {
        model.groups.forEach(group => {
            const leaning = ideologyOf(bloc, model, group.id, policy.affinity);
            if (Math.abs(leaning) < LEANING) return;
            parts.push({ text: `${ctx.name(group.id)} ${leaning > 0 ? '↑' : '↓'}`, className: changeClass(leaning) });
        });
    }
    node.append(element('span', 'factsheet-details-label', policy.desc ?? ''));
    parts.forEach(part => node.append(' ', element('span', part.className, part.text)));
    return node;
}

function policiesSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const headers = ctx.controls
        ? ['policy', 'level', 'per turn', 'set to', '', '', 'cost or law']
        : ['policy', 'level', 'per turn', 'law'];
    const rows = [];
    model.policies.forEach(policy => {
        const level = bloc.values[policy.id];
        const cost = level ? policy.cost(level) : 0;
        const law = bloc.laws.find(entry => entry.policyId === policy.id);
        const lawText = law
            ? `to ${percent(law.level)} in ${law.turnsLeft}, ${percent(lawPassChance(bloc, model, policy.id, law.level))} to pass`
            : '';
        const nameKey = element('button', 'factsheet-name btn-plain', policy.name);
        nameKey.type = 'button';
        nameKey.dataset.focusKey = `details:${policy.id}`;
        nameKey.setAttribute('aria-expanded', String(openDetails.has(policy.id)));
        nameKey.title = 'What it changes';
        const cells = [
            holder(nameKey),
            percent(level),
            Number.isFinite(cost) && cost ? signedFormat.format(-cost) : '-'
        ];
        if (ctx.controls) {
            const slider = element('input', 'factsheet-slider');
            slider.type = 'range';
            slider.min = '0';
            slider.max = '100';
            slider.step = String(SLIDER_STEP);
            slider.value = String(Math.round((law ? law.level : level) * 100));
            slider.disabled = Boolean(law);
            slider.dataset.focusKey = `slider:${policy.id}`;
            slider.setAttribute('aria-label', `${policy.name} level`);
            const target = element('span', 'factsheet-cell', percent(law ? law.level : level));
            const note = element('span', 'factsheet-cell factsheet-preview', lawText);
            const enact = key(law ? 'Pending' : 'Enact', `enact:${policy.id}`, () => {
                const error = applyPolicy(policy.id, Number(slider.value) / 100);
                if (error) note.textContent = errorText(error);
            });
            enact.disabled = true;
            slider.addEventListener('input', () => {
                const value = Number(slider.value) / 100;
                target.textContent = percent(value);
                note.classList.remove('is-negative');
                if (Math.abs(value - level) < STILL) {
                    enact.disabled = true;
                    note.textContent = '';
                    return;
                }
                const change = policyChangeCost(bloc, model, policy.id, value);
                const affordable = change.capital <= bloc.capital;
                enact.disabled = !affordable;
                note.textContent = change.law
                    ? `law in ${policy.turns}, ${percent(lawPassChance(bloc, model, policy.id, value))} to pass, ${amountFormat.format(change.capital)} capital`
                    : `now, ${amountFormat.format(change.capital)} capital`;
                note.classList.toggle('is-negative', !affordable);
            });
            cells.push(holder(slider), target, holder(enact), note);
        } else {
            cells.push(lawText);
        }
        const policyRow = row(cells, level || law ? '' : 'is-dimmed');
        rows.push(policyRow);
        const details = policyDetails(ctx, policy);
        details.hidden = !openDetails.has(policy.id);
        rows.push(details);
        nameKey.addEventListener('click', () => {
            const open = details.hidden;
            details.hidden = !open;
            nameKey.setAttribute('aria-expanded', String(open));
            if (open) openDetails.add(policy.id);
            else openDetails.delete(policy.id);
        });
    });
    return [section('Policies', ctx.controls ? 'controls' : 'policies', headers, rows)];
}

function statsSections(ctx) {
    const { model, bloc } = ctx;
    const meter = stat => {
        const change = ctx.change(stat.id);
        const colorClass = changeClass(change, stat.trend);
        return row([
            { text: stat.name, title: stat.desc },
            percent(bloc.values[stat.id]),
            { text: points(change), className: colorClass },
            spark(ctx.history(stat.id), colorClass)
        ]);
    };
    const stats = model.stats.filter(stat => !model.affinities.includes(stat.id));
    const affinities = model.stats.filter(stat => model.affinities.includes(stat.id)).sort((a, b) => bloc.values[b.id] - bloc.values[a.id]);
    return [
        section('Stats', 'meters', ['stat', 'value', 'change', 'trend'], stats.map(meter)),
        section('Affinities', 'meters', ['affinity', 'support', 'change', 'trend'], affinities.map(meter))
    ];
}

// The node a key names in a feed's tree: its tag first, then its name, at any depth.
function findNode(root, dataKey) {
    const queue = root ? [...root.children] : [];
    while (queue.length) {
        const node = queue.shift();
        if (node.tag === dataKey || node.name === dataKey) return node;
        queue.push(...node.children);
    }
    return null;
}

function trendCell(item) {
    const trend = Number(item.trendPercent) || 0;
    return { text: `${signedFormat.format(trend)}%`, className: changeClass(trend / 100) };
}

function marketSections(dataKey) {
    const blocNode = findNode(simulation.getFeed('blocs').root, dataKey);
    const node = blocNode || findNode(simulation.getFeed('corps').root, dataKey);
    if (!node) return [];
    const label = blocNode ? 'Output' : 'Value';
    const sections = [section(label, 'pairs', null, [
        row([label, `${valueFormat.format(node.value)} ${node.unit || ''}`.trim()]),
        row(['Trend', trendCell(node)])
    ])];
    if (node.children.length) {
        const [title, column] = blocNode ? ['Members', 'member'] : ['Divisions', 'division'];
        const children = node.children.slice().sort((a, b) => b.value - a.value).map(child => row([
            child.name,
            `${valueFormat.format(child.value)} ${child.unit || ''}`.trim(),
            trendCell(child)
        ]));
        sections.push(section(title, 'market', [column, 'value', 'trend'], children));
    }
    const links = simulation.getRelationsTo(node)
        .slice()
        .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
        .map(({ from, weight }) => row([from.name, weightFormat.format(weight), trendCell(from)]));
    if (links.length) sections.push(section('Market links', 'links', ['pushed by', 'weight', 'trend'], links));
    return sections;
}

// The POI to open for a bloc, by its dataKey (data/pois.json).
async function openBlocPoi(blocKey, opener) {
    const poi = (await getPois()).find(entry => entry.dataKey === blocKey);
    if (poi) togglePoi(poi.id, opener);
}

function worldSections(game) {
    const { model, world, trails, blocNames } = game;
    const rows = Object.entries(world.blocs).map(([blocKey, bloc]) => {
        const popularity = trails.get(blocKey)?.get('popularity') || [bloc.values.popularity];
        const open = element('button', 'factsheet-name btn-plain', blocNames.get(blocKey) ?? blocKey);
        open.type = 'button';
        open.dataset.focusKey = `bloc:${blocKey}`;
        open.title = 'Open its briefing';
        open.addEventListener('click', () => openBlocPoi(blocKey, open));
        const fallen = world.over?.blocKey === blocKey;
        return row([
            holder(open),
            model.regimeById.get(bloc.regime)?.name ?? bloc.regime,
            bloc.government.map(id => groupName(game, blocKey, id)).join(', '),
            percent(bloc.values.legitimacy),
            percent(bloc.values.popularity),
            spark(popularity, changeClass(popularity[popularity.length - 1] - popularity[0]))
        ], `${blocKey === world.playerBloc ? 'is-government' : ''} ${fallen ? 'is-alert' : ''}`.trim());
    });
    const sections = [section('Blocs', 'world', ['bloc', 'regime', 'coalition', 'legitimacy', 'popularity', 'trend'], rows)];
    const upheavals = world.news
        .filter(item => ['revolt', 'revolution', 'government', 'election-won', 'election-lost'].includes(item.type))
        .map(item => {
            const [what, detail] = describeNews(game, item);
            return row([`${blocNames.get(item.blocKey) ?? item.blocKey}: ${what}`, detail]);
        });
    sections.push(section('Last turn in the world', 'pairs', null, upheavals.length ? upheavals : [row(['Nothing changed hands', ''])]));
    return sections;
}

function buildSheet(dataKey, game, options, openDetails) {
    const { sections, controls } = options;
    const wanted = id => sections.includes(id);
    const nodes = [];
    const blocKey = dataKey ?? game?.world.playerBloc;
    if (game && blocKey && game.world.blocs[blocKey]) {
        const ctx = blocContext(blocKey, game, controls);
        if (wanted('government')) nodes.push(...governmentSection(ctx));
        if (wanted('groups')) nodes.push(...groupsSection(ctx));
        if (wanted('movements')) nodes.push(...movementsSection(ctx));
        if (wanted('policies')) nodes.push(...policiesSection(ctx, openDetails));
        if (wanted('stats')) nodes.push(...statsSections(ctx));
    }
    if (game && wanted('world')) nodes.push(...worldSections(game));
    if (blocKey && wanted('market')) nodes.push(...marketSections(blocKey));
    if (!nodes.length) nodes.push(element('p', 'factsheet-empty', game ? 'No data yet.' : 'Loading the game...'));
    return nodes;
}

// Fills host with the fact sheet of dataKey (a bloc's or corp's tag; null for the
// player's bloc) and keeps it up to date. options: { sections, the SECTIONS to show, all
// of a POI's by default; controls, true for the player's controls }. Returns a function
// that stops the updates.
export function renderFactsheet(host, dataKey, { sections = POI_SECTIONS, controls = false } = {}) {
    let game = null;
    let queued = false;
    // The policies whose details are open, kept across renders.
    const openDetails = new Set();
    host.classList.add('factsheet');

    // The game and the feeds publish in the same turn, so their updates merge into one
    // render. The scroll position and the focused control are kept across it.
    function render() {
        queued = false;
        const box = host.closest('.tooltip-text, .view-window-body');
        const top = box?.scrollTop ?? 0;
        const focused = host.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
        host.replaceChildren(...buildSheet(dataKey, game, { sections, controls }, openDetails));
        if (box) box.scrollTop = top;
        if (focused) host.querySelector(`[data-focus-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
    }
    function requestRender() {
        if (queued) return;
        queued = true;
        queueMicrotask(render);
    }

    const stops = [
        subscribeGame(current => {
            game = current;
            requestRender();
        }),
        simulation.getFeed('blocs').subscribe(requestRender, { immediate: false }),
        simulation.getFeed('corps').subscribe(requestRender, { immediate: false })
    ];
    requestRender();
    return () => stops.forEach(stop => stop());
}

