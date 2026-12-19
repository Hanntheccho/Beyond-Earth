// top-bar.js - The top bar (.top-bar in index.html, placed by top-bar.css): the bloc the
// player governs at a glance, across the top of the screen as in a strategy game. First
// the bloc's name, regime and the coalition's leading group (the whole coalition in its
// title), the government window's key, which opens and closes it (view-toggle.js), over
// the bloc's art: its icon (its POI's, data/pois.json), faint, in a turning ring. Then
// each number, a key that opens the government window scrolled to the section explaining
// it (government.js showGovernmentSection), the first two beside their icons
// (assets/numbers):
//   capital     political capital, and what a turn adds  the policies
//   reserves    money in hand, or the debt below zero,   the budget
//               and the balance per turn
//   legitimacy  how firmly the coalition holds power     the interest groups
//   popularity  every group's approval, the vote         the interest groups
//   laws        laws on their way, and the next one due  the policies
//   danger      the likeliest revolt or revolution now   the groups or the situations
//   date        the date and turn, at the far end        the government
// Once the government has fallen, the bar says how, in red. While a revolt or a
// revolution may break out, or the debt draws near its limit, a red glow round the
// screen's edges warns of it (.vfx-alert, vfx.css), the stronger the graver; once the
// government has fallen, it glows at full strength. A group or a situation it names goes
// with its icon before it (the marks, game-news.js), and its tooltips and what a screen
// reader hears say the names alone.
import { subscribeGame } from './game.js';
import { describeFall, formatMoney, formatTurnDate, formatVote, groupName, iconText, keyMark, numberIcon, plainText } from './game-news.js';
import { getPois } from './poi-data.js';
import { showGovernmentSection } from './government.js';
import { budgetOf, capitalChangeOf, cloutShares, revoltChance, situationsOf } from '../engine/world.js';

const bar = document.querySelector('.top-bar');
const art = bar?.querySelector('.top-bar-art');
const nameKey = bar?.querySelector('.top-bar-name');
const title = nameKey?.querySelector('.top-bar-title');
const subtitle = nameKey?.querySelector('.top-bar-sub');
const itemsHost = bar?.querySelector('.top-bar-items');
const alertGlow = document.querySelector('.vfx-alert');

const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signedFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const percent = value => `${Math.round(value * 100)}%`;
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// The status class for a signed amount: is-positive above zero, is-negative below.
const signClass = value => (value > 0 ? 'is-positive' : value < 0 ? 'is-negative' : '');

// Where the danger key leads: the groups for a revolt, the situations for a revolution.
let dangerSection = 'groups';

const ITEMS = [
    { id: 'capital', label: 'Capital', icon: numberIcon('capital'), about: 'Political capital, spent to change policies and the coalition', opens: 'the policies', open: () => showGovernmentSection('policies') },
    { id: 'reserves', label: 'Reserves', icon: numberIcon('reserves'), about: 'Money in hand, or the debt once it runs out, and what the budget adds or takes each turn', opens: 'the budget', open: () => showGovernmentSection('budget') },
    { id: 'legitimacy', label: 'Legitimacy', about: 'How firmly the coalition holds power: its share of all clout and its own approval', opens: 'the interest groups', open: () => showGovernmentSection('groups') },
    { id: 'popularity', label: 'Popularity', about: 'Every group\'s approval, weighted by clout; the vote, where there are elections', opens: 'the interest groups', open: () => showGovernmentSection('groups') },
    { id: 'laws', label: 'Laws', about: 'Policy changes on their way through the debate', opens: 'the policies', open: () => showGovernmentSection('policies') },
    { id: 'danger', label: 'Danger', about: 'The likeliest revolt or revolution this turn', opens: 'the groups or situations behind it', open: () => showGovernmentSection(dangerSection) },
    { id: 'date', label: 'Date', about: 'The date and the turn', opens: 'the government', open: () => showGovernmentSection('government') }
];

// Each item's key and lines: { item, key, label, value, sub }, made once. An item with
// an icon has it before its lines (has-icon, top-bar.css).
const items = new Map(ITEMS.map(item => {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'top-bar-item btn-plain';
    key.dataset.item = item.id;
    key.title = item.about;
    if (item.icon) {
        const image = document.createElement('img');
        image.className = 'top-bar-icon';
        image.src = item.icon;
        image.alt = '';
        key.classList.add('has-icon');
        key.append(image);
    }
    const [label, value, sub] = ['top-bar-label', 'top-bar-value', 'top-bar-sub'].map(className => {
        const line = document.createElement('span');
        line.className = className;
        return line;
    });
    label.textContent = item.label;
    key.append(label, value, sub);
    key.addEventListener('click', item.open);
    itemsHost?.append(key);
    return [item.id, { item, key, label, value, sub }];
}));

// Sets a line's text, with its marks as icons (iconText), and its status class
// (is-positive, is-negative, or none).
function setLine(line, text, status) {
    line.replaceChildren(...iconText(text));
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
    entry.key.setAttribute('aria-label', plainText(`${entry.label.textContent}: ${value}${sub ? `, ${sub}` : ''}. Opens ${entry.item.opens}`));
}

// Names an item anew, for a number whose name follows its value: the reserves, which are
// debt below zero.
function rename(id, text) {
    const entry = items.get(id);
    if (entry) entry.label.textContent = text;
}

// The likeliest revolt or revolution in the bloc this turn: { chance, who, section }, with
// section the government window's section that shows it.
function gravestDanger(game, bloc, blocKey) {
    const { model } = game;
    let worst = { chance: 0, who: '', section: 'groups' };
    model.groups.forEach(group => {
        const chance = revoltChance(bloc, model, group.id);
        if (chance > worst.chance) worst = { chance, who: `${group.revolt}: ${keyMark(game, blocKey, group.id)}`, section: 'groups' };
    });
    situationsOf(bloc, model).forEach(({ situation, chance }) => {
        if (chance > worst.chance) worst = { chance, who: `Revolution: ${keyMark(game, blocKey, situation.id)}`, section: 'situations' };
    });
    return worst;
}

// An alert fainter than this could not be seen, so it is not shown at all.
const FAINTEST_ALERT = 0.005;
const clamp01 = value => Math.min(1, Math.max(0, value || 0));

// The danger alert's strength, from 0 to 1, whichever is stronger: the square root of the
// chance of the gravest revolt or revolution this turn, so an unlikely one still shows,
// faintly; or the square of the debt's share of its limit (world.js), so it builds up as
// a default draws near.
const alertLevel = (chance, debt) => Math.max(Math.sqrt(clamp01(chance)), clamp01(debt) ** 2);

// Shows the danger alert at its strength, and at full strength once the government has
// fallen.
function showAlert(level, fallen) {
    if (!alertGlow) return;
    alertGlow.hidden = !(fallen || level >= FAINTEST_ALERT);
    alertGlow.classList.toggle('is-fallen', fallen);
    alertGlow.style.setProperty('--alert', fallen ? '1' : level.toFixed(3));
}

// The coalition's leading group: the one in it with the most clout.
function leaderOf(bloc, model) {
    const shares = cloutShares(bloc, model);
    return bloc.government.reduce((best, id) => ((shares.get(id) ?? 0) > (shares.get(best) ?? 0) ? id : best), bloc.government[0]);
}

// The bloc whose icon the art shows.
let iconFor = null;
async function showIcon(blocKey) {
    if (iconFor === blocKey || !art) return;
    iconFor = blocKey;
    try {
        const poi = (await getPois()).find(entry => entry.dataKey === blocKey);
        const image = art.querySelector('img');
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
    const regimeName = regime?.name ?? bloc.regime;
    const coalition = bloc.government.map(id => groupName(game, blocKey, id)).join(', ');
    const fall = world.over ? describeFall(game) : '';
    subtitle.replaceChildren(...iconText(world.over ? fall : `${regimeName} · ${keyMark(game, blocKey, leaderOf(bloc, model))}`));
    bar.classList.toggle('is-fallen', Boolean(world.over));
    const about = world.over ? plainText(fall) : `${regimeName} · ${coalition}`;
    nameKey.setAttribute('aria-label', `${name}, ${about}. Government window`);
    nameKey.title = `${name}: ${about}`;
    showIcon(blocKey);

    // What a turn adds to the capital: its income, less the stances' upkeep and the waning.
    const capitalChange = capitalChangeOf(bloc, model);
    fill('capital', amountFormat.format(bloc.capital), `${signedFormat.format(capitalChange)} a turn`, '', signClass(capitalChange));
    // The reserves, or below zero the debt, in red.
    const { balance } = budgetOf(bloc, model);
    const inDebt = bloc.reserves < 0;
    rename('reserves', inDebt ? 'Debt' : 'Reserves');
    fill('reserves', formatMoney(game, blocKey, Math.abs(bloc.reserves)), `${formatMoney(game, blocKey, balance, true)} a turn`,
        inDebt ? 'is-negative' : '', signClass(balance));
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

    let chance = 0;
    if (world.over) {
        dangerSection = 'government';
        fill('danger', 'Fallen', '', 'is-negative');
    } else {
        const danger = gravestDanger(game, bloc, blocKey);
        dangerSection = danger.section;
        chance = danger.chance;
        if (danger.chance > 0) fill('danger', `${amountFormat.format(danger.chance * 100)}%`, danger.who, 'is-negative', 'is-negative');
        else fill('danger', 'None', 'all quiet', 'is-positive');
    }
    showAlert(alertLevel(chance, values.debt), Boolean(world.over));

    fill('date', formatTurnDate(model, world.turn), `Turn ${world.turn}`);
});

