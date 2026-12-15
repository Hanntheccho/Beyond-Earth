// top-bar.js - The top bar (.top-bar in index.html, placed by top-bar.css): the bloc the
// player governs at a glance, across the top of the screen as in a strategy game. In the
// top left corner, the bloc's icon (its POI's, data/pois.json), the government window's
// key, which opens and closes it (view-toggle.js); beside it, the bloc's name, regime and
// coalition, which open the window on its government section. Then each number, a key
// that opens the section explaining it:
//   capital     political capital, and what a turn adds  the policies
//   treasury    money in hand, and the balance per turn  the budget
//   legitimacy  how firmly the coalition holds power     the interest groups
//   popularity  every group's approval, the vote         the interest groups
//   laws        laws on their way, and the next one due  the policies
//   danger      the likeliest revolt or revolution now   the groups or the movements
//   date        the date and turn, at the far end        the history
// Once the government has fallen, the bar says how, in red.
import { subscribeGame } from './game.js';
import { describeFall, formatTurnDate, formatVote, groupName, movementName } from './game-news.js';
import { getPois } from './poi-data.js';
import { showGovernmentTab } from './government.js';
import { budgetOf, capitalIncomeOf, movementsOf, revoltChance } from '../engine/world.js';

const bar = document.querySelector('.top-bar');
const icon = bar?.querySelector('.top-bar-bloc');
const nameKey = bar?.querySelector('.top-bar-name');
const title = nameKey?.querySelector('.top-bar-title');
const subtitle = nameKey?.querySelector('.top-bar-sub');
const itemsHost = bar?.querySelector('.top-bar-items');

const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signedFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const percent = value => `${Math.round(value * 100)}%`;
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// The status class for a signed amount: is-positive above zero, is-negative below.
const signClass = value => (value > 0 ? 'is-positive' : value < 0 ? 'is-negative' : '');

// Where the danger key leads: the groups for a revolt, the movements for a revolution.
let dangerTab = 'groups';

const ITEMS = [
    { id: 'capital', label: 'Capital', about: 'Political capital, spent to change policies and the coalition', opens: 'the policies', open: () => showGovernmentTab('policies') },
    { id: 'treasury', label: 'Treasury', about: 'Money in hand, and what the budget adds or takes each turn', opens: 'the budget', open: () => showGovernmentTab('budget') },
    { id: 'legitimacy', label: 'Legitimacy', about: 'How firmly the coalition holds power: its share of all clout and its own approval', opens: 'the interest groups', open: () => showGovernmentTab('groups') },
    { id: 'popularity', label: 'Popularity', about: 'Every group\'s approval, weighted by clout; the vote, where there are elections', opens: 'the interest groups', open: () => showGovernmentTab('groups') },
    { id: 'laws', label: 'Laws', about: 'Policy changes on their way through the debate', opens: 'the policies', open: () => showGovernmentTab('policies') },
    { id: 'danger', label: 'Danger', about: 'The likeliest revolt or revolution this turn', opens: 'the groups or movements behind it', open: () => showGovernmentTab(dangerTab) },
    { id: 'date', label: 'Date', about: 'The date and the turn', opens: 'the history', open: () => showGovernmentTab('history') }
];

// Each item's key and lines: { item, key, value, sub }, made once.
const items = new Map(ITEMS.map(item => {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'top-bar-item btn-plain';
    key.dataset.item = item.id;
    key.title = item.about;
    const [label, value, sub] = ['top-bar-label', 'top-bar-value', 'top-bar-sub'].map(className => {
        const line = document.createElement('span');
        line.className = className;
        return line;
    });
    label.textContent = item.label;
    key.append(label, value, sub);
    key.addEventListener('click', item.open);
    itemsHost?.append(key);
    return [item.id, { item, key, value, sub }];
}));

// Sets a line's text and status class (is-positive, is-negative, or none).
function setLine(line, text, status) {
    line.textContent = text;
    line.classList.toggle('is-positive', status === 'is-positive');
    line.classList.toggle('is-negative', status === 'is-negative');
}

// Fills an item: its value and the line under it, each with a status, and what a screen
// reader hears.
function fill(id, value, sub = '', valueStatus = '', subStatus = '') {
    const entry = items.get(id);
    if (!entry) return;
    setLine(entry.value, value, valueStatus);
    setLine(entry.sub, sub, subStatus);
    entry.key.setAttribute('aria-label', `${entry.item.label}: ${value}${sub ? `, ${sub}` : ''}. Opens ${entry.item.opens}`);
}

// The likeliest revolt or revolution in the bloc this turn: { chance, who, tab }.
function gravestDanger(game, bloc, blocKey) {
    const { model } = game;
    let worst = { chance: 0, who: '', tab: 'groups' };
    model.groups.forEach(group => {
        const chance = revoltChance(bloc, model, group.id);
        if (chance > worst.chance) worst = { chance, who: `${group.revolt}: ${groupName(game, blocKey, group.id)}`, tab: 'groups' };
    });
    movementsOf(bloc, model).forEach(movement => {
        if (movement.chance > worst.chance) worst = { chance: movement.chance, who: `Revolution: ${movementName(game, blocKey, movement.affinity)}`, tab: 'movements' };
    });
    return worst;
}

nameKey?.addEventListener('click', () => showGovernmentTab('government'));

// The bloc whose icon the corner key shows.
let iconFor = null;
async function showIcon(blocKey, name) {
    if (iconFor === blocKey || !icon) return;
    iconFor = blocKey;
    icon.setAttribute('aria-label', `${name} government`);
    icon.title = `${name} government`;
    try {
        const poi = (await getPois()).find(entry => entry.dataKey === blocKey);
        const image = icon.querySelector('img');
        if (!poi?.icon || !image || iconFor !== blocKey) return;
        image.src = poi.icon;
        image.hidden = false;
    } catch (error) {
        console.error('[Top bar] The POIs could not be read, so the bloc has no icon.', error);
    }
}

subscribeGame(game => {
    // Without the name's two lines in index.html (validate.mjs warns), the bar stays empty.
    if (!title || !subtitle) return;
    const { model, world, blocNames } = game;
    const { blocKey, bloc } = world;
    const { values } = bloc;
    const name = blocNames.get(blocKey) ?? blocKey;
    const regime = model.regimeById.get(bloc.regime);

    title.textContent = name;
    subtitle.textContent = world.over
        ? describeFall(game)
        : `${regime?.name ?? bloc.regime} · ${bloc.government.map(id => groupName(game, blocKey, id)).join(', ')}`;
    bar.classList.toggle('is-fallen', Boolean(world.over));
    nameKey.setAttribute('aria-label', `${name}, ${subtitle.textContent}. Opens the government window`);
    nameKey.title = `${name}: ${subtitle.textContent}`;
    showIcon(blocKey, name);

    const income = capitalIncomeOf(bloc, model);
    fill('capital', amountFormat.format(bloc.capital), `${signedFormat.format(income)} a turn`, '', signClass(income));
    const { balance } = budgetOf(bloc, model);
    fill('treasury', amountFormat.format(bloc.treasury), `${signedFormat.format(balance)} a turn`,
        bloc.treasury < 0 ? 'is-negative' : '', signClass(balance));
    fill('legitimacy', percent(values.legitimacy));

    // Where there are elections, popularity is the vote: short of a majority, the next
    // election is lost.
    if (regime?.elections) {
        const left = regime.elections - (world.turn % regime.elections);
        const short = values.popularity < model.rules.government.majority ? 'is-negative' : '';
        fill('popularity', formatVote(values.popularity), `election in ${plural(left, 'turn')}`, short, short);
    } else {
        fill('popularity', percent(values.popularity), 'no elections');
    }

    const next = Math.min(...bloc.laws.map(law => law.turnsLeft));
    fill('laws', String(bloc.laws.length), bloc.laws.length ? `next in ${plural(next, 'turn')}` : 'none pending');

    if (world.over) {
        dangerTab = 'government';
        fill('danger', 'Fallen', '', 'is-negative');
    } else {
        const danger = gravestDanger(game, bloc, blocKey);
        dangerTab = danger.tab;
        if (danger.chance > 0) fill('danger', `${amountFormat.format(danger.chance * 100)}%`, danger.who, 'is-negative', 'is-negative');
        else fill('danger', 'None', 'all quiet', 'is-positive');
    }

    fill('date', formatTurnDate(model, world.turn), `Turn ${world.turn}`);
});

