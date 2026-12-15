// factsheet.js - Fact sheets: every number the page has on a bloc or a corp, in
// sections. The data side of a POI popup (pois.js) shows the sheet of the bloc or corp
// the POI is about, read only. The government window (government.js) shows the bloc the
// player governs one section at a time, with the controls the player governs with: the
// policy levels and the coalition (game.js makes the moves). The bloc played shows live;
// any other bloc shows as a game with it would start, with a key to play it: a bloc's
// POI popup is where the player chooses it.
//
// SECTIONS
//   government  regime, coalition, legitimacy, popularity, capital and money, and what
//               happened during the last turn
//   budget      the reserves, or the debt, then each line of income and spending
//   groups      the interest groups: their leaning, clout (and its tier), approval (and
//               its mood) and revolt chance, in the coalition or out; with controls, a key
//               to bring each one in or out
//   movements   the affinity movements: support, activism, what they want, and their
//               revolution chance
//   policies    each policy's level, money per turn and any law on its way, and what it
//               changes; with controls, a slider and an enact key for each
//   stats       the stats and the affinities, with their change and sparkline
//   market      a bloc's output and members, or a corp's value and divisions (the feeds,
//               simulation.js), and what pushes it on the market (data/relations.json)
// Values from 0 to 1 show as percentages, and a row's change is how far it has moved
// along its sparkline: the turns played so far, up to the trail game.js keeps.
import { applyGovernment, applyPolicy, newGame, subscribeGame } from './game.js';
import {
    affinityIcon, describeFall, describeNews, formatMoney, formatVote, groupIcon, groupName, movementName,
    numberIcon
} from './game-news.js';
import { simulation } from './simulation.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import {
    budgetOf, capitalIncomeOf, cloutShares, cloutTier, coalitionLegitimacy, governmentChangeCost, ideologyOf,
    lawPassChance, moodOf, movementsOf, policyChangeCost, revoltChance
} from '../engine/world.js';

export const SECTIONS = ['government', 'budget', 'groups', 'movements', 'policies', 'stats', 'market'];
// What a POI popup shows.
const POI_SECTIONS = ['government', 'groups', 'movements', 'policies', 'stats', 'market'];

// A change smaller than this, in a value from 0 to 1, counts as none.
const STILL = 0.0005;
// A group leans toward an affinity once its ideology toward it reaches this.
const LEANING = 0.15;
// A policy slider moves in steps of this many percent.
const SLIDER_STEP = 5;
// The turns a sparkline, and a row's change, look back over.
const SPARK_TURNS = 60;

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

// A name cell with its icon before it (an interest group's, an affinity's); the name is
// cut short with an ellipsis, and title tells more.
function iconName(icon, text, title = '') {
    const cell = element('span', 'factsheet-cell factsheet-named');
    const image = element('img', 'factsheet-icon');
    image.src = icon;
    image.alt = '';
    cell.append(image, element('span', 'factsheet-named-text', text));
    if (title) cell.title = title;
    return cell;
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

// Everything the bloc sections share: the bloc, its names, and its trail. The bloc
// played is live; any other is as a game with it starts (game.starts), with no past.
function blocContext(blocKey, game, controls) {
    const { model, world, trail, starts } = game;
    const isPlayer = blocKey === world.blocKey;
    const bloc = isPlayer ? world.bloc : starts.get(blocKey);
    // A key's value now: one of the bloc's values, a movement's activism
    // ("activism:<affinity>"), or its political capital or reserves (game.js keeps them
    // all in the trail).
    const current = id => {
        if (id.startsWith('activism:')) return bloc.activism[id.slice('activism:'.length)];
        return id in bloc.values ? bloc.values[id] : bloc[id];
    };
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
        // An amount of the bloc's money, in its currency (game-news.js).
        money: (amount, signed = false) => formatMoney(game, blocKey, amount, signed),
        history,
        change,
        // A key's sparkline, colored by its change, the higher the better.
        trend: id => spark(history(id), changeClass(change(id))),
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
        row(['Coalition', bloc.government.map(ctx.name).join(', ')]),
        row(['Legitimacy', moving('legitimacy', 'How firmly the coalition holds power: its share of all clout and its own approval'), ctx.trend('legitimacy')]),
        row(['Popularity', moving('popularity', 'Every group\'s approval, weighted by clout; the vote, where there are elections'), ctx.trend('popularity')])
    );
    if (regime?.elections && !(ctx.isPlayer && world.over)) {
        const left = regime.elections - (turn % regime.elections);
        const short = values.popularity < model.rules.government.majority;
        rows.push(row(['Next election', { text: `in ${left} turn${left === 1 ? '' : 's'}: ${formatVote(values.popularity)} of the vote, ${percent(model.rules.government.majority)} needed`, className: short ? 'is-negative' : '' }]));
    }
    rows.push(capitalRow(ctx), reservesRow(ctx));
    const sections = [section('Government', 'trends', null, rows)];
    const news = ctx.isPlayer ? world.news.map(item => row(describeNews(ctx.game, item))) : [];
    if (news.length) sections.push(section('Last turn', 'pairs', null, news));
    return sections;
}

// What a budget line is called, and what it is: the bloc's own revenue, a policy, or
// the interest on the debt (budgetOf in world.js).
function budgetLineName(model, line) {
    if (line.key === 'revenue') return { text: 'Revenue', title: 'What the bloc\'s own enterprises and duties bring in; it grows with the economy' };
    if (line.key === 'interest') return { text: 'Interest on the debt', title: 'A share of the debt each turn, which grows with the debt' };
    const policy = model.policyById.get(line.key);
    return { text: policy?.name ?? line.key, title: policy?.desc ?? '' };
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

// The bloc's political capital, of the most it can hold, with what a turn adds to it.
function capitalRow(ctx) {
    const { model, bloc } = ctx;
    const income = capitalIncomeOf(bloc, model);
    return row([
        iconName(numberIcon('capital'), 'Political capital'),
        withRate({ text: `${amountFormat.format(bloc.capital)} of ${model.rules.capital.max}` }, { text: signedFormat.format(income), className: changeClass(income) }),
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
    const { debtLimit } = model.rules.budget;
    return row([
        iconName(icon, 'Debt', 'The reserves run below zero'),
        withRate({ text: `${ctx.money(-bloc.reserves)} of ${ctx.money(debtLimit)}, ${percent(bloc.values.debt)}`, className: 'is-negative', title: 'The government defaults, and falls, once the debt reaches its limit' }, rate),
        ctx.trend('reserves')
    ]);
}

// The budget, as Democracy 4 shows it: the reserves, or the debt, then each line of
// income and each of spending this turn, biggest first, with its share of the total.
function budgetSection(ctx) {
    const { model, bloc } = ctx;
    const { values } = bloc;
    const { debtLimit } = model.rules.budget;
    const budget = budgetOf(bloc, model);
    const rows = [reservesRow(ctx)];
    if (bloc.reserves >= 0) rows.push(row(['Debt limit', { text: ctx.money(debtLimit), title: 'The government defaults, and falls, once the debt reaches it' }]));
    // At this balance, the turns left before the debt reaches its limit, the default.
    if (budget.balance < 0) {
        const turns = Math.max(0, Math.ceil((debtLimit + bloc.reserves) / -budget.balance));
        rows.push(row(['Default', { text: `in ${turns} turn${turns === 1 ? '' : 's'} at this balance`, className: 'is-negative', title: 'The government falls once the debt reaches its limit' }]));
    }
    const lineRow = (line, total) => row([
        budgetLineName(model, line),
        model.policyById.has(line.key) ? percent(values[line.key]) : '',
        { text: ctx.money(line.amount, true), className: line.amount < 0 ? 'is-negative' : 'is-positive' },
        total > 0 ? percent(Math.abs(line.amount) / total) : '-'
    ]);
    const income = budget.lines.filter(line => line.amount > 0).sort((a, b) => b.amount - a.amount);
    const spending = budget.lines.filter(line => line.amount < 0).sort((a, b) => a.amount - b.amount);
    const nothing = [row(['Nothing', '', '', ''])];
    const sections = [
        section('Budget', 'trends', null, rows),
        section(`Income, ${ctx.money(budget.income)} a turn`, 'budget', ['source', 'level', 'per turn', 'share'],
            income.length ? income.map(line => lineRow(line, budget.income)) : nothing),
        section(`Spending, ${ctx.money(budget.spending)} a turn`, 'budget', ['item', 'level', 'per turn', 'share'],
            spending.length ? spending.map(line => lineRow(line, budget.spending)) : nothing)
    ];
    if (ctx.controls) sections[sections.length - 1].append(element('p', 'factsheet-summary', 'Taxes and spending are set in Policies.'));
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
            iconName(groupIcon(group.id), ctx.name(group.id), group.desc),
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
            iconName(affinityIcon(movement.affinity), movementName(ctx.game, ctx.blocKey, movement.affinity), model.statById.get(movement.affinity)?.desc),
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
    // What each policy in force earns (a tax) or spends this turn (budgetOf in world.js).
    const { balance, lines } = budgetOf(bloc, model);
    const amounts = new Map(lines.map(line => [line.key, line.amount]));
    const rows = [];
    model.policies.forEach(policy => {
        const level = bloc.values[policy.id];
        const amount = amounts.get(policy.id) ?? 0;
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
            amount ? { text: ctx.money(amount, true), className: amount > 0 ? 'is-positive' : '' } : '-'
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
                // What the new level would do to the balance per turn.
                const money = budgetOf({ ...bloc, values: { ...bloc.values, [policy.id]: value } }, model).balance - balance;
                const moneyText = Math.abs(money) >= 0.05 ? `, ${ctx.money(money, true)} a turn` : '';
                note.textContent = change.law
                    ? `law in ${policy.turns}, ${percent(lawPassChance(bloc, model, policy.id, value))} to pass, ${amountFormat.format(change.capital)} capital${moneyText}`
                    : `now, ${amountFormat.format(change.capital)} capital${moneyText}`;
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
            model.affinities.includes(stat.id) ? iconName(affinityIcon(stat.id), stat.name, stat.desc) : { text: stat.name, title: stat.desc },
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

// view: what the sheet keeps across renders: the policies whose details are open
// (openDetails).
function buildSheet(dataKey, game, options, view) {
    const { sections, controls } = options;
    const { openDetails } = view;
    const wanted = id => sections.includes(id);
    const nodes = [];
    const blocKey = dataKey ?? game?.world.blocKey;
    if (game && blocKey && (blocKey === game.world.blocKey || game.starts.has(blocKey))) {
        const ctx = blocContext(blocKey, game, controls);
        if (wanted('government')) nodes.push(...governmentSection(ctx));
        if (wanted('budget')) nodes.push(...budgetSection(ctx));
        if (wanted('groups')) nodes.push(...groupsSection(ctx));
        if (wanted('movements')) nodes.push(...movementsSection(ctx));
        if (wanted('policies')) nodes.push(...policiesSection(ctx, openDetails));
        if (wanted('stats')) nodes.push(...statsSections(ctx));
    }
    if (blocKey && wanted('market')) nodes.push(...marketSections(blocKey));
    if (!nodes.length) nodes.push(element('p', 'factsheet-empty', game ? 'No data yet.' : 'Loading the game...'));
    return nodes;
}

// Fills host with the fact sheet of dataKey (a bloc's or corp's tag; null for the
// bloc played) and keeps it up to date. options: { sections, the SECTIONS to show, all
// of a POI's by default; controls, true for the player's controls }. Returns a function
// that stops the updates.
export function renderFactsheet(host, dataKey, { sections = POI_SECTIONS, controls = false } = {}) {
    let game = null;
    let queued = false;
    // What is kept across renders (buildSheet).
    const view = { openDetails: new Set() };
    host.classList.add('factsheet');
    // Its numbers are read closely, so the screen's text glitches leave them alone (glitch.js).
    host.dataset.noGlitch = '';

    // The game and the feeds publish in the same turn, so their updates merge into one
    // render. The scroll position and the focused control are kept across it.
    function render() {
        queued = false;
        const box = host.closest('.tooltip-text, .view-window-body');
        const top = box?.scrollTop ?? 0;
        const focused = host.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
        host.replaceChildren(...buildSheet(dataKey, game, { sections, controls }, view));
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

