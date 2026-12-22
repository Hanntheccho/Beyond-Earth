// top-bar.js - The top bar (.top-bar in index.html, placed by top-bar.css): what the bloc
// the player governs has, docked to the top left corner of the screen as in a strategy
// game. First the bloc's icon (its POI's, data/pois.json), its name, and its regime and
// the coalition's leading group (the whole coalition in its title): the government
// window's key, which opens and closes it (view-toggle.js). Then its numbers, each a key
// that opens the government window scrolled to the section explaining it (government.js
// showGovernmentSection), with its icon (assets/numbers), how it changes, and a meter, the
// ledgers' own (ledger.css):
//   capital     political capital, and what a turn adds;    the policies
//               its meter fills toward where it settles
//   reserves    money in hand, or the debt below zero, and  the budget
//               the balance per turn; its meter is the
//               debt's share of its limit
//   legitimacy  how firmly the coalition holds power, and   the interest groups
//               how far that moved last turn
//   popularity  every group's approval, the vote, and how   the interest groups
//               far that moved last turn
// What comes next (the date, the laws on their way, the election, a default, a revolt) is
// in the turn panel (turn.js). Once the government has fallen, the bar says when, in red.
// A group it names goes with its icon before it (the marks, game-news.js), and its
// tooltips and what a screen reader hears say the names alone.
import { subscribeGame } from './game.js';
import { describeFall, formatTurnDate, formatVote, groupName, iconText, keyMark, moneyParts, numberIcon, plainText } from './game-news.js';
import { getPois } from './poi-data.js';
import { showGovernmentSection } from './government.js';
import { budgetOf, capitalChangeOf, capitalTargetOf, cloutShares } from '../engine/world.js';

const bar = document.querySelector('.top-bar');
const nameKey = bar?.querySelector('.top-bar-name');
const blocIcon = nameKey?.querySelector('img');
const title = nameKey?.querySelector('.top-bar-title');
const subtitle = nameKey?.querySelector('.top-bar-sub');
const itemsHost = bar?.querySelector('.top-bar-items');

const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signedFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const percent = value => `${Math.round(value * 100)}%`;

const ITEMS = [
    {
        id: 'capital', label: 'Capital', icon: numberIcon('capital'),
        about: 'Political capital, spent to change policies and the coalition, and what a turn adds to it. Its meter fills toward where it settles at this income',
        opens: 'the policies', open: () => showGovernmentSection('policies')
    },
    {
        id: 'reserves', label: 'Reserves', icon: numberIcon('reserves'),
        about: 'Money in hand, or the debt once it runs out, and what the budget adds or takes each turn. Its meter is the debt\'s share of the limit your government defaults at',
        opens: 'the budget', open: () => showGovernmentSection('budget')
    },
    {
        id: 'legitimacy', label: 'Legitimacy', icon: numberIcon('legitimacy'),
        about: 'How firmly the coalition holds power, by its share of all clout and its own approval, and how far that moved last turn',
        opens: 'the interest groups', open: () => showGovernmentSection('groups')
    },
    {
        id: 'popularity', label: 'Popularity', icon: numberIcon('popularity'),
        about: 'Every group\'s approval, weighted by clout, which is the vote where there are elections, and how far it moved last turn',
        opens: 'the interest groups', open: () => showGovernmentSection('groups')
    }
];

function span(className) {
    const node = document.createElement('span');
    node.className = className;
    return node;
}

// Each item's key and its parts, made once: { item, key, value, unit, change, label, meter }.
const items = new Map(ITEMS.map(item => {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'top-bar-item btn-plain';
    key.title = item.about;
    const icon = document.createElement('img');
    icon.src = item.icon;
    icon.alt = '';
    const figures = span('top-bar-figures');
    const [value, unit, change] = ['top-bar-value', 'top-bar-unit', 'top-bar-change'].map(span);
    figures.append(value, unit, change);
    const label = span('top-bar-label');
    label.textContent = item.label;
    const meter = span('top-bar-meter ledger-meter');
    meter.setAttribute('aria-hidden', 'true');
    key.append(icon, figures, label, meter);
    key.addEventListener('click', item.open);
    itemsHost?.append(key);
    return [item.id, { item, key, value, unit, change, label, meter }];
}));

// Fills an item: its value and its unit; how much it changes, as text, whose sign gives it
// its color, and over what (per); how full its meter is, from 0 to 1; and whether it is bad
// news, which turns its value and its meter red. A screen reader hears it all.
function fill(id, { value, unit = '', change, per, level, isBad = false }) {
    const entry = items.get(id);
    if (!entry) return;
    entry.value.textContent = value;
    entry.unit.textContent = unit;
    entry.change.textContent = change;
    entry.value.classList.toggle('is-negative', isBad);
    entry.meter.classList.toggle('is-negative', isBad);
    entry.change.classList.toggle('is-positive', change.startsWith('+'));
    entry.change.classList.toggle('is-negative', change.startsWith('-'));
    entry.meter.style.setProperty('--ledger-level', level.toFixed(3));
    entry.key.setAttribute('aria-label', `${entry.label.textContent}: ${value}${unit ? ` ${unit}` : ''}, ${change} ${per}. Opens ${entry.item.opens}`);
}

// Names an item anew, for a number whose name follows its value: the reserves, which are
// debt below zero.
function rename(id, text) {
    const entry = items.get(id);
    if (entry) entry.label.textContent = text;
}

// The coalition's leading group: the one in it with the most clout.
function leaderOf(bloc, model) {
    const shares = cloutShares(bloc, model);
    return bloc.government.reduce((best, id) => ((shares.get(id) ?? 0) > (shares.get(best) ?? 0) ? id : best), bloc.government[0]);
}

// The bloc whose icon the name shows.
let iconFor = null;
async function showIcon(blocKey) {
    if (iconFor === blocKey || !blocIcon) return;
    iconFor = blocKey;
    try {
        const poi = (await getPois()).find(entry => entry.dataKey === blocKey);
        if (!poi?.icon || iconFor !== blocKey) return;
        blocIcon.src = poi.icon;
        blocIcon.hidden = false;
    } catch (error) {
        console.error('[Top bar] The POIs could not be read, so the bloc has no icon.', error);
    }
}

subscribeGame(game => {
    // Without the name's two lines in index.html (validate.mjs warns), the bar stays empty.
    if (!title || !subtitle) return;
    const { model, world, trail, blocNames } = game;
    const { blocKey, bloc } = world;
    const { values } = bloc;
    const name = blocNames.get(blocKey) ?? blocKey;
    const regime = model.regimeById.get(bloc.regime);
    const regimeName = regime?.name ?? bloc.regime;
    const fallen = Boolean(world.over);

    // How it fell is in the turn panel, the government window and the name's title.
    title.textContent = name;
    subtitle.replaceChildren(...iconText(fallen
        ? `Fallen, ${formatTurnDate(model, world.over.turn)}`
        : `${regimeName} · ${keyMark(game, blocKey, leaderOf(bloc, model))}`));
    bar.classList.toggle('is-fallen', fallen);
    const about = fallen
        ? plainText(describeFall(game))
        : `${regimeName} · ${bloc.government.map(id => groupName(game, blocKey, id)).join(', ')}`;
    nameKey.setAttribute('aria-label', `${name}, ${about}. Government window`);
    nameKey.title = `${name}: ${about}`;
    showIcon(blocKey);

    // What a turn adds to the capital: its income, less the stances' upkeep and the waning.
    // Capital that never wanes settles nowhere, so its meter is full.
    const gain = capitalChangeOf(bloc, model);
    const settles = capitalTargetOf(bloc, model) ?? bloc.capital;
    fill('capital', {
        value: amountFormat.format(bloc.capital),
        change: signedFormat.format(gain), per: 'a turn',
        level: bloc.capital > 0 ? Math.min(1, bloc.capital / settles) : 0
    });

    // The reserves, or below zero the debt, in red.
    const { balance } = budgetOf(bloc, model);
    const inDebt = bloc.reserves < 0;
    const { figure, unit } = moneyParts(game, blocKey, Math.abs(bloc.reserves));
    rename('reserves', inDebt ? 'Debt' : 'Reserves');
    fill('reserves', {
        value: figure, unit,
        change: moneyParts(game, blocKey, balance, true).figure, per: 'a turn',
        level: values.debt, isBad: inDebt
    });

    // How far a value from 0 to 1 has moved since the turn before, in percentage points:
    // the last of its trail is where it stood as this turn began (game.js).
    const moved = id => {
        const past = trail.get(id) ?? [];
        return Math.round((values[id] - (past.at(-2) ?? past.at(-1) ?? values[id])) * 1000) / 10 || 0;
    };
    const share = (id, value, isBad) => {
        fill(id, { value, change: signedFormat.format(moved(id)), per: 'last turn', level: values[id], isBad });
    };
    share('legitimacy', percent(values.legitimacy), false);
    // Where there are elections, popularity is the vote: short of a majority, the next
    // election is lost.
    const votes = Boolean(regime?.elections);
    share('popularity', votes ? formatVote(values.popularity) : percent(values.popularity),
        votes && values.popularity < model.rules.government.majority);
});

