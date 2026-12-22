// factsheet.js - Fact sheets: every number the page has on a bloc or a corp, in
// sections. The data side of a POI popup (pois.js) shows the sheet of the bloc or corp
// the POI is about, read only. The government window (government.js) shows the bloc the
// player governs on one page, in the same sections, so a bloc reads alike in both, with
// the controls the player governs with: the policy
// levels, the coalition and the stances (game.js makes the moves); the event window
// (events.js) shows the event the bloc faces, with the keys that answer a dilemma. Each
// section's first node carries its name (data-section), so a window can open scrolled to
// it. The bloc played shows live; any other bloc shows as a game with it would start, with
// a key to play it: a bloc's POI popup is where the player chooses it. In the sheets'
// words, every name goes with its icon before it (keyMark and markKeys, game-news.js), as
// in the rows, and as the data files' texts name the keys ({key}); a native tooltip says
// the names alone (plainText).
//
// SECTIONS
//   event       the event of the last turn, or the dilemma waiting for a choice: what
//               happened, what it does, and a dilemma's options, each with what it does
//               and, with controls, a key that chooses it
//   government  regime, coalition, legitimacy, popularity, capital and money, and what
//               happened during the last turn
//   situations  the situations the bloc is in, and the ones near their lines, each a row
//               that opens what it is, where it begins and ends, what it moves, and how
//               likely it is to overthrow the government, or its group to revolt
//   events      the events still felt and the options chosen in dilemmas, until what
//               they do has faded: how much of it is left, and the turns it has to go,
//               each a row that opens what it is and what it moves
//   budget      the reserves, or the debt, the output that brings the money in, and the
//               share of it collected, then each line of income and spending
//   groups      the interest groups: their leaning, by the icon alone of the affinity
//               it is toward, clout (and its tier), approval (and its mood) and revolt
//               chance, in the coalition or out, bolstered, suppressed or neither; with
//               controls, a key to bring each one in or out, and one to change the
//               stance toward it
//   policies    each policy as a ledger row: a bar of its level, the level, and the money
//               it earns or spends a turn; a press on the row, or a move of its slider,
//               opens what it is, what a change costs and brings (any law on its way
//               too), and what more of it moves: stats and groups, each with its icon.
//               With controls, the bar is a slider and an enact key enacts it
//   stats       the stats and the affinities, in ledgers like the market window's
//               (ledger.js), each with its change and sparkline (statsPart)
//   market      a bloc's output and members, or a corp's value and divisions (the feeds,
//               simulation.js), and what pushes it on the market (data/relations.json),
//               in ledgers like the market window's: the bloc or corp itself; its
//               members, or divisions, under their treemap (treemap.js); and its market
//               links, each what pushes it, with its value and its change weighted by
//               the link: how far that change moves where the bloc or corp settles
//               (marketPart)
// The sections of ledgers are live (LIVE_PARTS): made once and kept across the sheet's
// renders, so their numbers move from turn to turn as the market window's do; the rest
// are made anew on every render. Values from 0 to 1 show as percentages, and a row's
// change is how far it has moved along its sparkline: the turns played so far, up to
// the trail game.js keeps.
import { applyChoice, applyGovernment, applyPolicy, applyStance, newGame, subscribeGame } from './game.js';
import {
    affinityIcon, CAPITAL, describeFall, describeNews, formatMoney, formatTurnDate, formatVote, groupIcon, groupName,
    iconText, keyMark, kindIcon, markKeys, numberIcon, plainText
} from './game-news.js';
import { feedLine, goodsTooltip, mountLedger, shiftPercent } from './ledger.js';
import { simulation } from './simulation.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { mountTreemap } from './treemap.js';
import {
    budgetOf, capitalChangeOf, capitalTargetOf, capitalUpkeepOf, cloutShares, cloutTier, coalitionLegitimacy, collectionOf,
    costFactorOf, debtLimitOf, governmentChangeCost, growthOf, ideologyOf, lawPassChance, moodOf,
    outputTargetOf, policyChangeCost, revoltChance, situationsOf, turnsToDefault
} from '../engine/world.js';

export const SECTIONS = ['event', 'government', 'situations', 'events', 'budget', 'groups', 'policies', 'stats', 'market'];
// What a POI popup shows: the same sections as the government window (government.js
// GOVERNMENT_SECTIONS), every one but the event window's, so a bloc reads alike in both.
const POI_SECTIONS = ['government', 'situations', 'events', 'budget', 'groups', 'policies', 'stats', 'market'];

// A change smaller than this, in a value from 0 to 1, counts as none.
const STILL = 0.0005;
// A group leans toward an affinity once its ideology toward it reaches this.
const LEANING = 0.15;
// A policy slider moves in steps of this many percent.
const SLIDER_STEP = 5;
// In a policy's details: a push on a group smaller than this is left out, and one at
// least as big as STRONG_PUSH gets a double arrow.
const NOTICEABLE_PUSH = 0.03;
const STRONG_PUSH = 0.15;
// The enact key's icon: the key that enacts a policy move.
const ENACT_ICON = 'assets/btn/enact.svg';
// The turns a sparkline, and a row's change, look back over.
const SPARK_TURNS = 60;

const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// A growth a turn, in percent, which is small.
const growthFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const signedFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const percent = value => `${Math.round(value * 100)}%`;
// A change in a value from 0 to 1, in percentage points. Rounded first, so a change too
// small to show reads as none rather than as a signed zero.
const points = change => signedFormat.format(Math.round(change * 1000) / 10 || 0);
// An amount of political capital: its number, then its icon (CAPITAL) on the same line.
const capitalAmount = amount => `${amountFormat.format(amount)}\u00a0${CAPITAL}`;
// A key's label with an amount of political capital after it, unless it comes to nothing.
const priced = (label, amount) => (Math.round(amount * 10) > 0 ? `${label} ${capitalAmount(amount)}` : label);

// What the player sees when a move is refused (setPolicy and setGovernment in world.js).
const ERRORS = {
    over: 'Your government has fallen.',
    loading: 'The game is still loading.',
    pending: 'A law for this policy is already on its way.',
    capital: `Not enough ${CAPITAL}.`,
    marginal: 'Too little clout to govern.',
    groups: 'A government needs at least one group.',
    coalition: 'A government does not suppress its own partners.',
    stance: 'No such stance.',
    none: 'No dilemma is waiting for a choice.',
    unknown: 'Not one of the choices.'
};
const errorText = error => ERRORS[error] ?? `Refused (${error}).`;

// What a change is: "positive" for good news, "negative" for bad, "neutrale" for a
// neutral stat or no change at all. trend: "positive" when higher is better, "negative"
// when higher is worse.
function toneOf(change, trend = 'positive') {
    if (trend === 'neutral' || Math.abs(change) < STILL) return 'neutrale';
    return (change > 0) === (trend !== 'negative') ? 'positive' : 'negative';
}
// Its class: is-positive, is-negative or is-neutrale.
const changeClass = (change, trend) => `is-${toneOf(change, trend)}`;

// An element, with its class and its text, in which political capital goes by its icon
// (CAPITAL, iconText in game-news.js).
function element(tag, className = '', text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.append(...iconText(text));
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
        if (title) span.title = plainText(title);
        node.append(span);
    });
    return node;
}

// A name cell with its icon before it (.icon-name, base.css: an interest group's, a budget
// line's); the name is cut short with an ellipsis, and title tells more, its marks in
// words.
function iconName(icon, text, title = '') {
    const cell = element('span', 'factsheet-cell icon-name');
    const image = element('img');
    image.src = icon;
    image.alt = '';
    cell.append(image, element('span', 'factsheet-named-text', text));
    if (title) cell.title = plainText(title);
    return cell;
}

// A cell holding an element.
function holder(child, className = '') {
    const span = element('span', `factsheet-cell ${className}`.trim());
    span.append(child);
    return span;
}

// A title bar (layout.css), the one every panel has: its name in the middle, a heading,
// and at its end what more it has to say at a glance (info), if anything: a text, in
// which political capital and the names' marks go by their icons, or nodes, such as
// figures in their own colors (figure). start: a key at its start, such as a treemap's
// back key. title: the name's native tooltip.
function titleBar(name, { info = null, start = null, title = '' } = {}) {
    const bar = element('div', 'title-bar');
    const heading = element('span', 'title-bar-name', name);
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', '3');
    if (title) heading.title = plainText(title);
    if (start) bar.append(start);
    bar.append(heading);
    if (info !== null) {
        const end = element('span', 'title-bar-info');
        end.append(...(typeof info === 'string' ? iconText(info) : [info].flat()));
        bar.append(end);
    }
    return bar;
}

// A figure in a title bar's info, in the brighter text color, or in the color of the way
// it goes (is-positive, is-negative or is-neutrale).
const figure = (text, className = '') => element('span', `title-bar-figure ${className}`.trim(), text);

// A section: its title bar, then what it holds. title: its name, or { text, info, title }
// for a bar that says more (titleBar).
function titled(title, ...content) {
    const { text, ...bar } = typeof title === 'string' ? { text: title } : title;
    const node = element('section', 'factsheet-section');
    node.append(titleBar(text, bar), ...content);
    return node;
}

// A section of rows, laid out by kind (factsheet.css), under its title (titled). headers
// names the columns, when the rows are a table.
function section(title, kind, headers, rows) {
    const list = element('div', `factsheet-rows is-${kind}`);
    if (headers) list.append(row(headers, 'is-header'));
    list.append(...rows);
    return titled(title, list);
}

// A sparkline of a history, colored like its change, at the right end of its cell.
function spark(history, colorClass) {
    const span = element('span', 'factsheet-cell');
    const sparkline = createSparkline(span, 'factsheet-spark');
    updateSparkline(sparkline, history, colorClass === 'is-neutrale' ? null : colorClass === 'is-positive');
    return span;
}

// Everything the bloc sections share: the bloc, its names, its trail, and which sections
// the sheet shows. The bloc played is live; any other is as a game with it starts
// (game.starts), with no past.
function blocContext(blocKey, game, controls, sections) {
    const { model, world, trail, starts } = game;
    const isPlayer = blocKey === world.blocKey;
    const bloc = isPlayer ? world.bloc : starts.get(blocKey);
    // A key's value now: one of the bloc's values, or its political capital or reserves
    // (game.js keeps them all in the trail).
    const current = id => (id in bloc.values ? bloc.values[id] : bloc[id]);
    const history = id => ((isPlayer && trail.get(id)) || [current(id)]).slice(-SPARK_TURNS);
    const change = id => {
        const past = history(id);
        return past[past.length - 1] - past[0];
    };
    return {
        game,
        model,
        world,
        bloc,
        blocKey,
        isPlayer,
        controls: controls && isPlayer && !world.over,
        name: id => groupName(game, blocKey, id),
        // A key's icon, then its name in the bloc, and a text from the data files with
        // every key it names so (game-news.js).
        mark: key => keyMark(game, blocKey, key),
        marks: text => markKeys(game, blocKey, text),
        // An amount of the bloc's money, in its currency (game-news.js).
        money: (amount, signed = false) => formatMoney(game, blocKey, amount, signed),
        history,
        change,
        // A key's sparkline, colored by its change, the higher the better.
        trend: id => spark(history(id), changeClass(change(id))),
        // Whether the sheet shows a section (SECTIONS), so another can leave out a row
        // that one has.
        shows: id => sections.includes(id),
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
    const { model, world, bloc } = ctx;
    const { values } = bloc;
    const regime = model.regimeById.get(bloc.regime);
    // A bloc not played is as a game with it starts, at turn 0.
    const turn = ctx.isPlayer ? world.turn : 0;
    const rows = [];
    // Once the government has fallen, how it fell, and a key to start again. A game also
    // starts from the play key of a bloc's POI popup (pois.js).
    if (ctx.isPlayer && world.over) {
        rows.push(row(['Fallen', { text: describeFall(ctx.game), className: 'is-negative' }], 'is-alert'));
        rows.push(row(['Start again', key('New game', 'restart', () => newGame())]));
    }
    // A share with its change over the sparkline, for the bloc played.
    const moving = (id, title) => {
        const change = ctx.change(id);
        return ctx.isPlayer
            ? { text: `${percent(values[id])} (${points(change)})`, className: changeClass(change), title }
            : { text: percent(values[id]), title };
    };
    rows.push(
        row(['Regime', regime?.name ?? bloc.regime]),
        row(['Coalition', bloc.government.map(ctx.mark).join(', ')]),
        row([iconName(numberIcon('legitimacy'), 'Legitimacy'), moving('legitimacy', 'How firmly the coalition holds power: its share of all clout and its own approval'), ctx.trend('legitimacy')]),
        row([iconName(numberIcon('popularity'), 'Popularity'), moving('popularity', 'Every group\'s approval, weighted by clout; the vote, where there are elections'), ctx.trend('popularity')])
    );
    if (regime?.elections && !(ctx.isPlayer && world.over)) {
        const left = regime.elections - (turn % regime.elections);
        const short = values.popularity < model.rules.government.majority;
        rows.push(row(['Next election', { text: `in ${left} turn${left === 1 ? '' : 's'}: ${formatVote(values.popularity)} of the vote, ${percent(model.rules.government.majority)} needed`, className: short ? 'is-negative' : '' }]));
    }
    // The reserves lead the budget, where the sheet has one.
    rows.push(capitalRow(ctx));
    if (!ctx.shows('budget')) rows.push(reservesRow(ctx));
    const sections = [section('Government', 'trends', null, rows)];
    const news = ctx.isPlayer ? world.news.map(item => row(describeNews(ctx.game, item))) : [];
    if (news.length) sections.push(section('Last turn', 'pairs', null, news));
    return sections;
}

// A budget line's name cell, after its icon: the bloc's own revenue and the interest on
// the debt, the treasury's own lines, go by the reserves' icon, and a policy by the
// policies' (budgetOf in world.js).
function budgetLineName(ctx, line) {
    if (line.key === 'revenue') return iconName(numberIcon('reserves'), 'Revenue', 'What the bloc\'s own enterprises and duties bring in; it follows the bloc\'s output on the market');
    if (line.key === 'interest') return iconName(numberIcon('reserves'), 'Interest on the debt', 'A share of the debt each turn, which grows with the debt');
    const policy = ctx.model.policyById.get(line.key);
    return iconName(kindIcon('policy'), policy?.name ?? line.key, ctx.marks(policy?.desc));
}

// A value cell with, after it, what a turn adds to the value or takes from it, each part
// in its own color: value and rate are { text, className }, value with a title too.
function withRate(value, rate) {
    const cell = element('span', 'factsheet-cell');
    cell.append(
        element('span', `factsheet-part ${value.className ?? ''}`.trim(), value.text),
        element('span', `factsheet-part ${rate.className ?? ''}`.trim(), ` (${rate.text} a turn)`)
    );
    if (value.title) cell.title = value.title;
    return cell;
}

// The bloc's political capital, with where it settles at this income (capitalTargetOf in
// world.js) and what a turn adds to it, the stances' upkeep and the waning taken off; its
// tooltip tells what authority does to every cost, and what wanes.
function capitalRow(ctx) {
    const { model, bloc } = ctx;
    const change = capitalChangeOf(bloc, model);
    const target = capitalTargetOf(bloc, model);
    const upkeep = capitalUpkeepOf(bloc, model);
    const factor = costFactorOf(bloc, model);
    const { wane } = model.rules.capital;
    const title = `Spent on changes, which cost ${percent(factor)} of their price at this authority${upkeep ? `; the stances take ${amountFormat.format(upkeep)} a turn` : ''}`
        + (wane > 0 ? `. Left unspent, ${percent(wane)} of it wanes each turn, so it settles where a turn's income meets the waning: the more legitimacy, the higher` : '');
    return row([
        iconName(numberIcon('capital'), 'Political capital', title),
        withRate(
            { text: target === null ? amountFormat.format(bloc.capital) : `${amountFormat.format(bloc.capital)}, toward ${amountFormat.format(target)}` },
            { text: signedFormat.format(change), className: changeClass(change) }
        ),
        ctx.trend('capital')
    ]);
}

// The bloc's reserves, or once they run below zero its debt, in red, with how much of
// the debt limit it comes to: there the government defaults, and falls (world.js). After
// it, the budget's balance, what a turn adds to the reserves or takes from them. Its
// sparkline runs through both.
function reservesRow(ctx) {
    const { model, bloc } = ctx;
    const icon = numberIcon('reserves');
    const { balance } = budgetOf(bloc, model);
    const rate = { text: ctx.money(balance, true), className: changeClass(balance) };
    if (bloc.reserves >= 0) {
        return row([iconName(icon, 'Reserves', 'Money in hand'), withRate({ text: ctx.money(bloc.reserves) }, rate), ctx.trend('reserves')]);
    }
    return row([
        iconName(icon, 'Debt', 'The reserves run below zero'),
        withRate({ text: `${ctx.money(-bloc.reserves)} of ${ctx.money(debtLimitOf(bloc, model))}, ${percent(bloc.values.debt)}`, className: 'is-negative', title: `The government defaults, and falls, once the debt reaches its limit: ${percent(model.rules.budget.debtLimit)} of a year's output, so it grows and shrinks with the output` }, rate),
        ctx.trend('reserves')
    ]);
}

// The bloc's output on the market, against where it stood when the game started, with
// where its economy takes it and how far its trend moves a turn on the way: what brings
// the revenue and the taxes in.
function outputRow(ctx) {
    const { model, bloc } = ctx;
    const growth = growthOf(bloc, model);
    return row([
        { text: 'Output', title: 'The bloc\'s output (its GDP) on the market, against where it stood when the game started. The revenue, the taxes and the debt limit follow it. The Economy sets the level it heads for, a little of the way each turn, and the market links push it around that' },
        withRate({ text: `${percent(bloc.values.output)} of the start, toward ${percent(outputTargetOf(bloc, model))}` }, { text: `${growthFormat.format(Math.round(growth * 10000) / 100 || 0)}%`, className: changeClass(growth) }),
        ctx.trend('output')
    ]);
}

// The budget, as Democracy 4 shows it: the reserves, or the debt, and the output that
// brings the money in, then each line of income and each of spending this turn, biggest
// first, with what it brings or takes and its share of the total, which the end of its
// title bar shows, two lines to a row in reading order, as a ledger's (factsheet.css
// is-budget).
function budgetSection(ctx) {
    const { model, bloc } = ctx;
    const { values } = bloc;
    const debtLimit = debtLimitOf(bloc, model);
    const budget = budgetOf(bloc, model);
    const rows = [
        reservesRow(ctx),
        outputRow(ctx),
        row([
            { text: 'Collection', title: 'The share of what the revenue and the taxes come to that the government collects: the more authority it has, the more it collects' },
            { text: percent(collectionOf(bloc, model)), title: `At ${percent(values.authority)} authority` }
        ])
    ];
    if (bloc.reserves >= 0) rows.push(row(['Debt limit', { text: `${ctx.money(debtLimit)}, ${percent(model.rules.budget.debtLimit)} of a year's output`, title: 'The government defaults, and falls, once the debt reaches it; it grows and shrinks with the output' }]));
    // At this balance, the turns left before the debt reaches its limit, the default.
    const turns = turnsToDefault(bloc, model);
    if (turns !== null) {
        rows.push(row(['Default', { text: `in ${turns} turn${turns === 1 ? '' : 's'} at this balance`, className: 'is-negative', title: 'The government falls once the debt reaches its limit' }]));
    }
    const lineRow = (line, total, of) => row([
        budgetLineName(ctx, line),
        { text: ctx.money(line.amount, true), className: line.amount < 0 ? 'is-negative' : 'is-positive', title: 'A turn' },
        { text: total > 0 ? percent(Math.abs(line.amount) / total) : '-', title: `Its share of all ${of}` }
    ]);
    const income = budget.lines.filter(line => line.amount > 0).sort((a, b) => b.amount - a.amount);
    const spending = budget.lines.filter(line => line.amount < 0).sort((a, b) => a.amount - b.amount);
    const nothing = [row([{ text: 'Nothing', className: 'is-dimmed' }, '', ''])];
    return [
        section('Budget', 'trends', null, rows),
        section({ text: 'Income', info: [figure(ctx.money(budget.income), 'is-positive'), ' a turn'] }, 'budget', null,
            income.length ? income.map(line => lineRow(line, budget.income, 'income')) : nothing),
        section({ text: 'Spending', info: [figure(ctx.money(budget.spending), 'is-negative'), ' a turn'] }, 'budget', null,
            spending.length ? spending.map(line => lineRow(line, budget.spending, 'spending')) : nothing)
    ];
}

// What the government does to a group (world.js setStance): a key's label for it, and
// the word for it in a sheet without controls.
const STANCE_KEYS = { bolster: 'Bolster', suppress: 'Suppress' };
const STANCE_NAMES = { bolster: 'Bolstered', suppress: 'Suppressed' };

// A group's stance cell: what the government does to it. With controls, a key that shows
// it, with the political capital it takes a turn, pressed while it does something; a
// press moves on to the next stance the group can take: none, bolster, then suppress
// (never for a coalition partner), and back to none. Its tooltip says what the stance
// takes, and what the next one does.
function stanceCell(ctx, groupId, inside) {
    const { model, bloc } = ctx;
    const current = bloc.stances?.[groupId] ?? null;
    if (!ctx.controls) return { text: STANCE_NAMES[current] ?? '-' };
    const order = [null, ...Object.keys(model.rules.stances)].filter(stance => !(stance === 'suppress' && inside));
    const next = order[(order.indexOf(current) + 1) % order.length];
    const upkeep = current ? model.rules.stances[current].upkeep : 0;
    const button = key(current ? priced(STANCE_KEYS[current], upkeep) : 'None', `stance:${groupId}`, () => {
        const error = applyStance(groupId, next);
        if (error && ctx.note) ctx.note.replaceChildren(...iconText(errorText(error)));
    });
    button.setAttribute('aria-pressed', String(Boolean(current)));
    const rule = next ? model.rules.stances[next] : null;
    const now = current ? `${STANCE_NAMES[current]}, for ${amountFormat.format(upkeep)} capital a turn. ` : '';
    button.title = now + (rule
        ? `Press to ${next}: clout ×${rule.clout}, approval ${rule.approval >= 0 ? 'up' : 'down'}, ${amountFormat.format(rule.upkeep)} capital a turn`
        : 'Press to leave it be');
    button.disabled = order.length < 2;
    return holder(button);
}

// A group's leaning cell: the icon of the affinity it leans toward, alone, its name in
// the cell's tooltip and in the icon's alternative text.
function leaningCell(ctx, affinity) {
    const name = plainText(ctx.mark(affinity));
    const image = element('img', 'factsheet-icon');
    image.src = affinityIcon(affinity);
    image.alt = name;
    const cell = holder(image);
    cell.title = `Leans toward ${name}`;
    return cell;
}

function groupsSection(ctx) {
    const { model, bloc } = ctx;
    const { values } = bloc;
    const shares = cloutShares(bloc, model);
    const groups = model.groups.slice().sort((a, b) => shares.get(b.id) - shares.get(a.id));
    const headers = ['group', 'leans', 'clout', 'approval', 'revolt', 'trend', 'coalition', 'stance'];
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
            const button = key(priced(inside ? 'Leave' : 'Join', cost), `group:${group.id}`, () => {
                const error = applyGovernment(ids);
                if (error && ctx.note) ctx.note.replaceChildren(...iconText(errorText(error)));
            });
            button.title = `${inside ? 'Out of' : 'Into'} the coalition, for ${amountFormat.format(cost)} capital: legitimacy would be ${percent(coalitionLegitimacy(bloc, model, ids))}`;
            button.disabled = cost > bloc.capital || (!inside && tier === 'marginal') || (inside && bloc.government.length === 1);
            coalition = holder(button);
        } else {
            coalition = { text: inside ? 'In' : '-' };
        }
        return row([
            iconName(groupIcon(group.id), ctx.name(group.id), ctx.marks(group.desc)),
            leaning && leaning[1] >= LEANING ? leaningCell(ctx, leaning[0]) : '-',
            { text: percent(share), className: tier === 'marginal' ? 'is-dimmed' : '', title: tier[0].toUpperCase() + tier.slice(1) },
            { text: percent(values[group.id]), className: moodClass, title: mood },
            { text: risk > 0 ? `${amountFormat.format(risk * 100)}%` : '-', className: risk > 0 ? 'is-negative' : '' },
            spark(ctx.history(group.id), changeClass(ctx.change(group.id))),
            coalition,
            stanceCell(ctx, group.id, inside)
        ], inside ? 'is-government' : '');
    });
    const node = section('Interest groups', 'groups', headers, rows);
    if (ctx.controls) node.append(noteLine(ctx));
    return [node];
}

// A push in a policy's or a situation's details: the icon and name of what it moves, and
// an arrow for the way more of it moves it, doubled when it moves it far (STRONG_PUSH),
// colored by what that means: good news, bad news, or neither.
function effectChip(icon, name, delta, colorClass) {
    const chip = element('span', `factsheet-chip icon-name ${colorClass}`.trim());
    const image = element('img');
    image.src = icon;
    image.alt = '';
    const arrow = (delta > 0 ? '↑' : '↓').repeat(Math.abs(delta) >= STRONG_PUSH ? 2 : 1);
    chip.append(image, element('span', '', `${name} ${arrow}`));
    return chip;
}

// What more of a key pushes, through the effects that read it (model.js outgoing): a chip
// for each stat, with its icon, and each group's push, summed, for the caller to add to
// and show (groupChips).
function pushesFrom(ctx, key) {
    const { model } = ctx;
    const statChips = [];
    const groupPush = new Map();
    (model.outgoing.get(key) || []).forEach(effect => {
        const delta = effect.formula(1) - effect.formula(0);
        if (!Number.isFinite(delta) || !delta) return;
        const stat = model.statById.get(effect.toKey);
        if (!stat) {
            groupPush.set(effect.toKey, (groupPush.get(effect.toKey) || 0) + delta);
            return;
        }
        const icon = model.affinities.includes(stat.id) ? affinityIcon(stat.id) : kindIcon('stat');
        statChips.push(effectChip(icon, stat.name, delta, changeClass(delta, stat.trend ?? 'positive')));
    });
    return { statChips, groupPush };
}

// A chip for each group pushed at least as far as least, with its icon, in the model's
// order.
function groupChips(ctx, groupPush, least = STILL) {
    return ctx.model.groups
        .filter(group => Math.abs(groupPush.get(group.id) || 0) >= least)
        .map(group => {
            const push = groupPush.get(group.id);
            return effectChip(groupIcon(group.id), ctx.name(group.id), push, changeClass(push));
        });
}

// The lines of what something moves, under its details: a line of chips each, with no
// name, as the icons tell a stat and a group apart; an empty one is left out.
function effectLines(lines) {
    const node = element('div', 'factsheet-effects');
    lines.forEach(chips => {
        if (!chips.length) return;
        const line = element('p', 'factsheet-effects-line');
        line.append(...chips);
        node.append(line);
    });
    return node;
}

// What more of a policy moves: the stats its effects push, an affinity's support among
// them; and the groups it pleases or angers, through its effects and, for an affinity's
// policy, their ideology, summed.
function policyEffects(ctx, policy) {
    const { model, bloc } = ctx;
    const { statChips, groupPush } = pushesFrom(ctx, policy.id);
    if (policy.affinity) {
        model.groups.forEach(group => {
            const push = model.rules.ideology.weight * ideologyOf(bloc, model, group.id, policy.affinity);
            groupPush.set(group.id, (groupPush.get(group.id) || 0) + push);
        });
    }
    return effectLines([statChips, groupChips(ctx, groupPush, NOTICEABLE_PUSH)]);
}

// What changing a policy costs and brings, as parts of a line ({ text, className }): with
// a law on its way, that law; with the slider moved (target, from 0 to 1), the move to it:
// its capital, whether it passes now or is a law (its turns and its chance), and what it
// does to the balance a turn; otherwise what bringing it in or ending it takes.
function changeParts(ctx, policy, target) {
    const { model, bloc } = ctx;
    const level = bloc.values[policy.id];
    const law = bloc.laws.find(entry => entry.policyId === policy.id);
    if (law) {
        return [{ text: `A law to bring it to ${percent(law.level)} is on its way: ${law.turnsLeft} turn${law.turnsLeft === 1 ? '' : 's'} left, ${percent(lawPassChance(bloc, model, policy.id, law.level))} to pass.` }];
    }
    if (target === null || Math.abs(target - level) < STILL) {
        const whole = policyChangeCost(bloc, model, policy.id, level ? 0 : 1);
        const how = policy.turns ? `a law over ${policy.turns} turn${policy.turns === 1 ? '' : 's'}` : 'done at once';
        return [{ text: `${level ? 'Ending it' : 'Bringing it in'} is ${how}, for ${capitalAmount(whole.capital)}; moving it while it stays in force costs a share of that.` }];
    }
    const change = policyChangeCost(bloc, model, policy.id, target);
    const affordable = change.capital <= bloc.capital;
    const { balance } = budgetOf(bloc, model);
    const money = budgetOf({ ...bloc, values: { ...bloc.values, [policy.id]: target } }, model).balance - balance;
    const parts = [{ text: `To ${percent(target)}: ` }];
    parts.push({
        text: change.law
            ? `a law over ${policy.turns} turn${policy.turns === 1 ? '' : 's'}, ${percent(lawPassChance(bloc, model, policy.id, target))} to pass, `
            : 'at once, '
    });
    parts.push({ text: capitalAmount(change.capital), className: affordable ? '' : 'is-negative' });
    if (Math.abs(money) >= 0.05) parts.push({ text: ', ' }, { text: `${ctx.money(money, true)} a turn`, className: money > 0 ? 'is-positive' : 'is-negative' });
    parts.push({ text: affordable ? '.' : `; not enough ${CAPITAL}.`, className: affordable ? '' : 'is-negative' });
    return parts;
}

// A policy's per-turn money cell: what it earns a turn in green, or spends in red.
// paintMoney paints it anew with another amount, as its slider moves.
function moneyCell(ctx, amount) {
    const cell = element('span');
    paintMoney(ctx, cell, amount);
    return cell;
}
function paintMoney(ctx, cell, amount) {
    cell.className = `factsheet-cell ${!amount ? 'is-dimmed' : amount > 0 ? 'is-positive' : 'is-negative'}`;
    cell.textContent = amount ? ctx.money(amount, true) : '-';
}

// A row's name that opens the details under it, a policy's or a situation's: a plain key
// after its icon, for the keyboard, and the details' box, kept open across renders while
// openDetails holds its id. wire(row, skip) lets a press anywhere on the row open or close
// them, but on what skip selects (its own controls); open() opens them.
function opener(id, name, icon, title, openDetails) {
    const nameKey = element('button', 'factsheet-name btn-plain', name);
    nameKey.type = 'button';
    nameKey.dataset.focusKey = `details:${id}`;
    nameKey.title = plainText(title);
    const nameCell = holder(nameKey, 'icon-name');
    const image = element('img');
    image.src = icon;
    image.alt = '';
    nameCell.prepend(image);
    const details = element('div', 'factsheet-details');
    const show = shown => {
        details.hidden = !shown;
        nameKey.setAttribute('aria-expanded', String(shown));
        if (shown) openDetails.add(id);
        else openDetails.delete(id);
    };
    show(openDetails.has(id));
    return {
        nameCell,
        details,
        open: () => show(true),
        // The name key's own press lands on the row too.
        wire: (rowNode, skip = null) => rowNode.addEventListener('click', event => {
            if (skip && event.target.closest(skip)) return;
            show(details.hidden);
        })
    };
}

// The policies, as ledger rows: each one's icon and name, a bar of its level with the
// level after it, and the money it earns or spends a turn. With controls, the bar is a
// slider and an enact key enacts what it is set to. A press anywhere on a row but its
// controls, or a move of its slider, opens its details under it: what it is, what a
// change costs and brings, and what more of it moves (policyEffects).
function policiesSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const { lines } = budgetOf(bloc, model);
    const amounts = new Map(lines.map(line => [line.key, line.amount]));
    const rows = [];
    model.policies.forEach(policy => {
        const level = bloc.values[policy.id];
        const law = bloc.laws.find(entry => entry.policyId === policy.id);
        const shown = law ? law.level : level;

        const { nameCell, details, open, wire } = opener(policy.id, policy.name, kindIcon('policy'), 'What it is, what a change costs, and what it moves', openDetails);
        const levelCell = element('span', 'factsheet-cell', percent(shown));
        const changeLine = element('p', 'factsheet-details-change');
        const showChange = target => changeLine.replaceChildren(...changeParts(ctx, policy, target)
            .flatMap(part => (part.className ? [element('span', part.className, part.text)] : iconText(part.text))));
        showChange(null);
        details.append(element('p', 'factsheet-details-label', ctx.marks(policy.desc)), changeLine, policyEffects(ctx, policy));

        const cells = [nameCell];
        if (ctx.controls) {
            const slider = element('input', 'factsheet-slider');
            slider.type = 'range';
            slider.min = '0';
            slider.max = '100';
            slider.step = String(SLIDER_STEP);
            slider.value = String(Math.round(shown * 100));
            slider.style.setProperty('--level', String(shown));
            slider.disabled = Boolean(law);
            slider.dataset.focusKey = `slider:${policy.id}`;
            slider.setAttribute('aria-label', `${policy.name} level`);
            const enact = element('button', 'factsheet-enact');
            enact.type = 'button';
            enact.dataset.focusKey = `enact:${policy.id}`;
            enact.setAttribute('aria-label', `Enact ${policy.name}`);
            enact.title = law ? 'A law for it is already on its way' : 'Move the slider, then enact the change';
            const glyph = element('img');
            glyph.src = ENACT_ICON;
            glyph.alt = '';
            enact.append(glyph);
            enact.disabled = true;
            enact.addEventListener('click', () => {
                const error = applyPolicy(policy.id, Number(slider.value) / 100);
                if (!error) return;
                open();
                changeLine.replaceChildren(element('span', 'is-negative', errorText(error)));
            });
            const money = moneyCell(ctx, amounts.get(policy.id) ?? 0);
            // While it moves, the row reads as the policy would at the slider's level: its
            // level, and the money it would earn or spend a turn.
            slider.addEventListener('input', () => {
                const value = Number(slider.value) / 100;
                slider.style.setProperty('--level', String(value));
                levelCell.textContent = percent(value);
                const projected = budgetOf({ ...bloc, values: { ...bloc.values, [policy.id]: value } }, model).lines;
                paintMoney(ctx, money, projected.find(line => line.key === policy.id)?.amount ?? 0);
                open();
                showChange(value);
                const moved = Math.abs(value - level) >= STILL;
                enact.disabled = !moved || policyChangeCost(bloc, model, policy.id, value).capital > bloc.capital;
                enact.title = moved ? 'Enact this change, as its details show it' : 'Move the slider, then enact the change';
            });
            cells.push(holder(slider), levelCell, money, holder(enact));
        } else {
            const meter = element('span', 'factsheet-meter');
            meter.style.setProperty('--level', String(shown));
            meter.setAttribute('aria-hidden', 'true');
            cells.push(holder(meter), levelCell, moneyCell(ctx, amounts.get(policy.id) ?? 0));
        }
        const policyRow = row(cells, `factsheet-opens${level || law ? '' : ' is-dimmed'}`);
        // A press anywhere on the row but its slider and its enact key opens or closes the
        // details.
        wire(policyRow, 'input, .factsheet-enact');
        rows.push(policyRow, details);
    });
    return [section('Policies', ctx.controls ? 'controls' : 'policies', null, rows)];
}

// What a situation watches, in a sheet's words: its key's name with its icon, a group's
// approval for a group.
function watchedName(ctx, key) {
    return ctx.model.groupById.has(key) ? `${ctx.mark(key)} approval` : ctx.mark(key);
}

// How likely a situation is to bring the government down, in its details: its revolution,
// at its chance while it lasts (world.js situationsOf), as an affinity's zealots can rise;
// and for one that watches a group's approval, that group's revolt (revoltChance), as the
// interest groups' section shows it. Null for neither.
function dangerLine(ctx, entry) {
    const { model, bloc } = ctx;
    const { situation, active, chance } = entry;
    const parts = [];
    if (situation.revolution) {
        parts.push(active
            ? { text: `Revolution: ${amountFormat.format(chance * 100)}% a turn while it lasts.`, className: chance > 0 ? 'is-negative' : '' }
            : { text: 'Once it begins, it can overthrow the government.' });
    }
    const group = model.groupById.get(situation.key);
    if (group) {
        const risk = revoltChance(bloc, model, group.id);
        parts.push(risk > 0
            ? { text: `Revolt (${group.revolt}): ${amountFormat.format(risk * 100)}% a turn.`, className: 'is-negative' }
            : { text: `Their revolt (${group.revolt}) can break out once their approval falls below ${percent(model.rules.revolt.below)}.` });
    }
    if (!parts.length) return null;
    const line = element('p', 'factsheet-details-change');
    parts.forEach((part, index) => {
        if (index) line.append(' ');
        line.append(element('span', part.className ?? '', part.text));
    });
    return line;
}

// The situations the bloc is in, and those near their lines (world.js situationsOf), in
// rows like the policies': each one's icon and name, the key that sets it off and where
// that stands, and how it stands: active, easing (back inside its lines, close to
// ending), or looming, or in reach for a good one (close to beginning); a bad one in
// force, active or easing, has a red warning before it (has-warning). A press on a row
// opens what it is, where it begins and ends, how likely it is to bring the government
// down (dangerLine), and what it moves. The bad ones the bloc is in come first, then the
// good ones, then the ones near.
function situationsSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const rank = entry => (entry.active ? (entry.situation.good ? 1 : 0) : 2);
    const rows = situationsOf(bloc, model).filter(entry => entry.active || entry.near).sort((a, b) => rank(a) - rank(b)).flatMap(entry => {
        const { situation, active, level, near } = entry;
        const { nameCell, details, wire } = opener(situation.id, situation.name, kindIcon('situation'), 'What it is, where it begins and ends, and what it moves', openDetails);
        const what = watchedName(ctx, situation.key);
        const status = active ? (near ? 'Easing' : 'Active') : (situation.good ? 'In reach' : 'Looming');
        const tone = active && !near ? (situation.good ? 'is-positive' : 'is-negative') : 'is-neutrale';
        const [rises, falls] = situation.rises ? ['above', 'below'] : ['below', 'above'];
        const lines = active
            ? `Began once ${what} went ${rises} ${percent(situation.line)}; it ends once it is back ${falls} ${percent(situation.ends)}.`
            : `Begins once ${what} goes ${rises} ${percent(situation.line)}; it stands at ${percent(level)}.`;
        const { statChips, groupPush } = pushesFrom(ctx, situation.id);
        const danger = dangerLine(ctx, entry);
        details.append(
            element('p', 'factsheet-details-label', ctx.marks(situation.desc)),
            element('p', 'factsheet-details-change', lines),
            ...(danger ? [danger] : []),
            effectLines([statChips, groupChips(ctx, groupPush)])
        );
        const warning = active && !situation.good ? ' has-warning' : '';
        const node = row([nameCell, `${what} ${percent(level)}`, { text: status, className: `${tone}${warning}` }], 'factsheet-opens');
        wire(node);
        return [node, details];
    });
    if (!rows.length) rows.push(row([{ text: 'None for now', className: 'is-dimmed' }, '', '']));
    return [section('Situations', 'situations', null, rows)];
}

// An amount in an event's or an option's outcome, after its icon, colored by what it
// means for the bloc: money, or political capital.
function amountChip(icon, text, colorClass) {
    const chip = element('span', `factsheet-chip icon-name ${colorClass}`);
    const image = element('img');
    image.src = icon;
    image.alt = '';
    chip.append(image, element('span', '', text));
    return chip;
}

// What an event does once it happens, or a dilemma's option once chosen (world.js): the
// money and the political capital it brings or takes at once, then a chip for each stat
// and group its effects push (pushesFrom), and how many turns those take to fade; nothing
// for one that does none of it, as a dilemma whose options do it all. A cost in capital
// shows on its option's key instead (priced), as the coalition's do, unless costs is set.
function outcomeOf(ctx, entry, costs = true) {
    const { statChips, groupPush } = pushesFrom(ctx, entry.id);
    const amounts = [];
    if (entry.money) amounts.push(amountChip(numberIcon('reserves'), ctx.money(entry.money, true), changeClass(entry.money)));
    if (entry.capital > 0 || (entry.capital && costs)) amounts.push(amountChip(numberIcon('capital'), signedFormat.format(entry.capital), changeClass(entry.capital)));
    const chips = groupChips(ctx, groupPush);
    if (!amounts.length && !statChips.length && !chips.length) return [];
    const nodes = [effectLines([amounts, statChips, chips])];
    if (statChips.length || chips.length) nodes.push(element('p', 'factsheet-details-change', `It fades over ${entry.lasts} turn${entry.lasts === 1 ? '' : 's'}.`));
    return nodes;
}

// One of a dilemma's options: its name, what it is, and what it does. With controls, while
// the dilemma waits, its name is the key that chooses it, with its cost in political
// capital, dimmed while the capital falls short of it; a refusal says why on the section's
// note line. Once the government has chosen, the choice stands out and the rest dim.
function choiceBlock(ctx, option, waiting, chosen) {
    const block = element('div', `factsheet-choice${option.id === chosen ? ' is-chosen' : chosen ? ' is-dimmed' : ''}`);
    const cost = Math.max(0, -option.capital);
    let name;
    if (ctx.controls && waiting) {
        name = key(priced(option.name, cost), `choice:${option.id}`, () => {
            const error = applyChoice(option.id);
            if (error && ctx.note) ctx.note.replaceChildren(...iconText(errorText(error)));
        });
        name.classList.add('factsheet-choice-key');
        name.disabled = cost > ctx.bloc.capital;
        name.title = cost > ctx.bloc.capital ? `Takes ${amountFormat.format(cost)} capital, more than there is` : 'Choose this, and the next turn goes on from it';
    } else {
        name = element('p', 'factsheet-choice-name', option.id === chosen ? `${option.name}: chosen` : priced(option.name, cost));
    }
    block.append(name);
    if (option.desc) block.append(element('p', 'factsheet-details-label', ctx.marks(option.desc)));
    block.append(...outcomeOf(ctx, option, false));
    return block;
}

// The event the bloc played faces (world.js), as Democracy 4 shows one: the dilemma
// waiting for the government's choice, or else what the last turn brought. Its name with
// its icon, what happened and what that does; then a dilemma's options (choiceBlock), or
// for an event with none, a key that takes note of it, which closes its window
// (events.js, data-event-done). Its title bar says which it is, and at its end the date
// it came, and whether a dilemma still waits for the government's choice. Only the bloc
// played has one.
function eventSection(ctx) {
    const { model, world, bloc } = ctx;
    if (!ctx.isPlayer) return [];
    const fired = world.news.find(item => item.type === 'event');
    const event = model.eventById.get(bloc.dilemma ?? fired?.key);
    if (!event) return [];
    const waiting = bloc.dilemma === event.id;
    const chosen = world.news.find(item => item.type === 'choice' && item.event === event.id)?.key ?? null;
    const body = element('div', `factsheet-event${event.good ? ' is-good' : ''}`);
    const head = element('p', 'factsheet-event-name icon-name');
    const image = element('img');
    image.src = kindIcon('event');
    image.alt = '';
    head.append(image, element('span', '', event.name));
    body.append(head, element('p', 'factsheet-event-desc', ctx.marks(event.desc)), ...outcomeOf(ctx, event));
    event.options.forEach(option => body.append(choiceBlock(ctx, option, waiting, chosen)));
    if (!event.options.length && ctx.controls) {
        const noted = key('Noted', 'event-noted', () => {});
        noted.classList.add('factsheet-choice-key');
        noted.dataset.eventDone = '';
        body.append(noted);
    }
    if (ctx.controls && waiting) body.append(noteLine(ctx));
    const date = formatTurnDate(model, bloc.events?.[event.id] ?? world.turn);
    const state = !event.options.length ? '' : waiting ? 'to decide before the next turn · ' : 'decided · ';
    return [titled({ text: event.options.length ? 'Dilemma' : 'Event', info: `${state}${date}` }, body)];
}

// The events the bloc still feels (world.js), until what they do has faded: each event, and
// each option chosen in a dilemma, the one with the most left first. A row has its name
// after its icon, what it is (an event, a dilemma, or the option chosen in one), and how
// much of it is left, with the turns it has to go; a press on it opens what it is and what
// it moves, as a situation's does. One that pushes nothing has nothing to show, and the
// section is left out while nothing is felt.
function eventsSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const felt = [...model.fades.keys()]
        .filter(key => bloc.values[key] > 0 && model.outgoing.has(key))
        .map(key => ({ entry: model.eventById.get(key) ?? model.choiceById.get(key), left: bloc.values[key] }))
        .sort((a, b) => b.left - a.left);
    if (!felt.length) return [];
    const rows = felt.flatMap(({ entry, left }) => {
        const turns = Math.max(1, Math.round(left * entry.lasts));
        const plural = count => `${count} turn${count === 1 ? '' : 's'}`;
        const { nameCell, details, wire } = opener(entry.id, entry.name, kindIcon('event'), 'What it is, and what it moves while it fades', openDetails);
        const { statChips, groupPush } = pushesFrom(ctx, entry.id);
        details.append(
            element('p', 'factsheet-details-label', ctx.marks(entry.desc)),
            effectLines([statChips, groupChips(ctx, groupPush)]),
            element('p', 'factsheet-details-change', `At ${percent(left)} of its strength, it fades over ${plural(entry.lasts)}: ${plural(turns)} to go.`)
        );
        // A choice knows its dilemma (model.js); an event has its options, if it is one.
        const what = entry.event ? `Chosen in ${ctx.mark(entry.event)}` : entry.options.length ? 'Dilemma' : 'Event';
        const node = row([nameCell, what, { text: `${percent(left)}, ${plural(turns)} left`, className: entry.good ? 'is-positive' : '' }], 'factsheet-opens');
        wire(node);
        return [node, details];
    });
    return [section('Events', 'events', null, rows)];
}

// What having more of a stat is (stats.json trend): good news ("positive"), bad
// ("negative"), or neither ("neutrale"), the tone of its meter (ledger.css).
const natureOf = stat => (stat.trend === 'negative' ? 'negative' : stat.trend === 'neutral' ? 'neutrale' : 'positive');
const NATURE_NOTES = {
    positive: 'The higher, the better.',
    negative: 'The higher, the worse.',
    neutrale: 'Neither good nor bad in itself.'
};

// What a stat does on its own (stats.json creep, world.js), for its tooltip.
function creepNote(stat) {
    if (!stat.creep) return '';
    return `Left alone, it ${stat.creep > 0 ? 'rises' : 'falls'} a little every turn.`;
}

// How the stats ledgers write their numbers (ledger.js): shares as percentages, and
// their change in percentage points.
const SHARES = { value: percent, change: points };

// A bloc's stats, in the model's order, and its affinities, the most supported first,
// each with its icon: a ledger of each (ledger.js), live, fed the context of every
// render (update). Each row has a meter filled to its value, green for a stat where more
// is better, red where more is worse, grey for the affinities, which are neither. A
// row's change is in percentage points, its color what the stat's trend makes of it, and
// its tooltip what the stat is, which way is better, and what it does on its own.
function statsPart(blocKey) {
    let ctx = null;
    const nodes = [];
    const ledgers = [];
    const isAffinity = stat => ctx.model.affinities.includes(stat.id);
    const line = stat => {
        const change = ctx.change(stat.id);
        return {
            key: stat.id,
            name: stat.name,
            icon: isAffinity(stat) ? affinityIcon(stat.id) : kindIcon('stat'),
            value: ctx.bloc.values[stat.id],
            change,
            tone: toneOf(change, stat.trend),
            meter: natureOf(stat),
            history: ctx.history(stat.id)
        };
    };
    [['Stats', stat => !isAffinity(stat), 'given'], ['Affinities', isAffinity, 'value']].forEach(([title, shows, sort]) => {
        const host = element('div', 'ledger');
        nodes.push(titled(title, host));
        ledgers.push(mountLedger(host, {
            items: () => (ctx ? ctx.model.stats.filter(shows) : []),
            line,
            sort,
            format: SHARES,
            tooltip: stat => [plainText(ctx.marks(stat.desc)), NATURE_NOTES[natureOf(stat)], creepNote(stat)].filter(Boolean).join(' ')
        }));
    });
    return {
        key: blocKey,
        nodes,
        update(next) {
            ctx = next;
            ledgers.forEach(ledger => ledger.refresh());
        },
        destroy: () => ledgers.forEach(ledger => ledger.destroy())
    };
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

// A market link's row in its ledger (ledger.js): what pushes, with its value and unit,
// and for its change, its change weighted by the link: how far that change moves where
// the bloc or corp settles, in percent. A link shifts where its target rests by its
// weight times the log of its own move (restingShifts in simulation.js), so over the
// change's turns, that is the change's growth factor to the power of the weight. The
// sparkline weighs its history the same way, so it runs the way the weighted change
// goes: down for a rise that pushes the bloc or corp down.
function linkLine({ from, weight }) {
    const line = feedLine(from);
    line.change = shiftPercent(weight * Math.log1p(line.change / 100));
    line.history = line.history.map(value => weight * simulation.distanceFromStart({ value, baseValue: from.baseValue }));
    return line;
}

// The market sections of a bloc or a corp: ledgers like the market window's, and a
// treemap. They are live: made once and kept across the sheet's renders
// (renderFactsheet), while the ledgers and the treemap follow the feed's ticks on their
// own. null while the feeds load. Returns { key, nodes, destroy }.
function marketPart(blocKey) {
    const blocs = simulation.getFeed('blocs');
    const blocNode = findNode(blocs.root, blocKey);
    const feed = blocNode ? blocs : simulation.getFeed('corps');
    const node = blocNode || findNode(feed.root, blocKey);
    if (!node) return null;
    const label = blocNode ? 'Output' : 'Value';
    const nodes = [];
    const parts = [];
    const tooltip = item => goodsTooltip(feed, item);
    // A section of a ledger of the feed under its title (titled), the className its
    // variation (ledger.css).
    const ledgerSection = (title, options, className = '') => {
        const host = element('div', `ledger ${className}`.trim());
        const sectionNode = titled(title, host);
        nodes.push(sectionNode);
        const ledger = mountLedger(host, { feed, ...options });
        parts.push(ledger);
        return { sectionNode, ledger };
    };

    // The bloc or corp itself, one row.
    ledgerSection(label, { items: () => [node], tooltip }, 'is-single');

    // Its members, or divisions, by value, under their treemap, as in the market window:
    // a tile with more in it opens it, in the treemap and the ledger alike, and the back
    // key at the start of the treemap's title bar goes up again. The ledger's title bar
    // adds up the values on show, at its end.
    if (node.children.length) {
        const title = blocNode ? 'Members' : 'Divisions';
        const back = element('button', 'btn-nav', '[‹‹‹]');
        back.type = 'button';
        back.hidden = true;
        const nav = titleBar('', { start: back });
        const level = nav.querySelector('.title-bar-name');
        level.setAttribute('aria-live', 'polite');
        const board = element('div', 'treemap');
        board.setAttribute('role', 'group');
        board.setAttribute('aria-label', `${title} treemap`);
        const treemapSection = element('section', 'factsheet-section');
        treemapSection.append(nav, board);
        nodes.push(treemapSection);
        let shown = null;
        const { ledger } = ledgerSection(title, { items: () => shown || node.children, tooltip, total: 'sum' });
        parts.push(mountTreemap(board, node, {
            feedId: feed.key,
            backButton: back,
            nameElement: level,
            onItems: items => {
                shown = items;
                ledger.refresh();
            }
        }));
    }

    // Its market links, the biggest weighted change either way first. The end of the
    // title bar adds them up. They are read afresh on every refresh: the feeds come in one by one
    // (feed-loader.js), and a link only resolves once the feed it comes from is in, so the
    // government window's part, made as soon as the blocs feed is, would otherwise keep
    // none. The section hides while nothing pushes the bloc or corp, and shows once a feed
    // that does comes in (feeds:loaded) or the sheet renders anew (update).
    const linksOf = () => simulation.getRelationsTo(node);
    const linksTitle = `What pushes the ${label.toLowerCase()}, each with its value, and its change weighted by the link: how far that change moves where the ${label.toLowerCase()} settles. At the end of this bar, all of them together`;
    const { sectionNode: linksNode, ledger: linksLedger } = ledgerSection({ text: 'Market links', title: linksTitle }, { items: linksOf, line: linkLine, sort: 'magnitude', total: 'compound' });
    const showLinks = () => {
        linksNode.hidden = !linksOf().length;
        if (!linksNode.hidden) linksLedger.refresh();
    };
    showLinks();
    window.addEventListener('feeds:loaded', showLinks);
    return {
        key: blocKey,
        nodes,
        update: showLinks,
        destroy: () => {
            window.removeEventListener('feeds:loaded', showLinks);
            parts.forEach(part => part.destroy());
        }
    };
}

// The sections made anew on every render, from a bloc's context. view: what the sheet
// keeps across renders: the policies and situations whose details are open (openDetails).
const MADE = {
    event: ctx => eventSection(ctx),
    government: ctx => governmentSection(ctx),
    situations: (ctx, view) => situationsSection(ctx, view.openDetails),
    budget: ctx => budgetSection(ctx),
    groups: ctx => groupsSection(ctx),
    events: (ctx, view) => eventsSection(ctx, view.openDetails),
    policies: (ctx, view) => policiesSection(ctx, view.openDetails)
};

// The live sections: each made once for a bloc or corp, by its key, then kept across the
// sheet's renders, and fed each render's context, if it takes one (update). Each returns
// { key, nodes, update?, destroy }, or null while what it shows is still loading. The
// stats need the bloc's context; the market only its key.
const LIVE_PARTS = { stats: statsPart, market: marketPart };
const NEEDS_CONTEXT = new Set(['stats']);

// Puts nodes in host, in order: what is not among them leaves, the live sections stay
// where they are, and the rest goes in around them.
function placeNodes(host, nodes) {
    const keep = new Set(nodes);
    [...host.children].forEach(child => {
        if (!keep.has(child)) child.remove();
    });
    let next = host.firstElementChild;
    nodes.forEach(node => {
        if (node === next) {
            next = next.nextElementSibling;
            return;
        }
        host.insertBefore(node, next);
    });
}

// Fills host with the fact sheet of dataKey (a bloc's or corp's tag; null for the
// bloc played) and keeps it up to date. options: { sections, the SECTIONS to show, all
// of a POI's by default; controls, true for the player's controls }. Returns a function
// that stops the updates.
export function renderFactsheet(host, dataKey, { sections = POI_SECTIONS, controls = false } = {}) {
    let game = null;
    let queued = false;
    let stopped = false;
    // What is kept across renders: the policies whose details are open (MADE), and the
    // live sections of the bloc or corp on show (LIVE_PARTS), by section.
    const view = { openDetails: new Set(), live: new Map() };
    host.classList.add('factsheet');
    // Its numbers are read closely, so the screen's text glitches leave them alone (glitch.js).
    host.dataset.noGlitch = '';

    // A live section of the bloc or corp on show: made once what it shows has loaded,
    // then kept; made anew for another (the government window's bloc, once a new game
    // starts with another).
    function livePart(id, blocKey) {
        const current = view.live.get(id);
        if (current?.key === blocKey) return current;
        current?.destroy();
        view.live.delete(id);
        const part = LIVE_PARTS[id](blocKey);
        if (part) view.live.set(id, part);
        return part;
    }

    // A section's nodes for this render: made anew, or live and fed the context.
    function sectionNodes(id, blocKey, ctx) {
        if (!blocKey) return [];
        if (MADE[id]) return ctx ? MADE[id](ctx, view) : [];
        if (!LIVE_PARTS[id] || (!ctx && NEEDS_CONTEXT.has(id))) return [];
        const part = livePart(id, blocKey);
        part?.update?.(ctx);
        return part?.nodes ?? [];
    }

    // The game and the feeds publish in the same turn, so their updates merge into one
    // render. The sections are made anew, but for the live ones, which stay where they
    // are, so their ledgers and treemap keep their state (placeNodes). The scroll
    // position and the focused control are kept across it.
    function render() {
        queued = false;
        if (stopped) return;
        const box = host.closest('.tooltip-text, .view-window-body');
        const top = box?.scrollTop ?? 0;
        const focused = host.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
        const blocKey = dataKey ?? game?.world.blocKey ?? null;
        // The bloc's context: the bloc played, or another as a game with it would start.
        const ctx = game && blocKey && (blocKey === game.world.blocKey || game.starts.has(blocKey))
            ? blocContext(blocKey, game, controls, sections)
            : null;
        // The first of a section's nodes carries its name, for what opens the sheet on it
        // (government.js).
        const nodes = SECTIONS.filter(id => sections.includes(id)).flatMap(id => {
            const list = sectionNodes(id, blocKey, ctx);
            if (list[0]) list[0].dataset.section = id;
            return list;
        });
        if (!nodes.length) nodes.push(element('p', 'factsheet-empty', game ? 'No data yet.' : 'Loading the game...'));
        placeNodes(host, nodes);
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
    return () => {
        stopped = true;
        stops.forEach(stop => stop());
        view.live.forEach(part => part.destroy());
        view.live.clear();
    };
}

