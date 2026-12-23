// game-news.js - What the game says in words: a turn's news (world.news,
// src/engine/world.js) for the ticker (ticker.js) and the fact sheets (factsheet.js), how
// the government fell, for the fact sheets, the top bar (top-bar.js) and the turn panel
// (turn.js), and its money. Groups, and the followers of an affinity, go by the names
// their bloc's profile gives them (data/model/blocs.json names), or else by their shared
// names, and by their icons. In the middle of a text, a name goes with its icon before it,
// as it does everywhere else, and political capital by its icon alone, after its amount
// (the marks, below). It also knows which section of the government window each news item
// is about (NEWS_SECTIONS).
import { percent } from './numbers.js';
import { turnDate } from '../engine/world.js';

// A group's name in a bloc.
export function groupName(game, blocKey, groupId) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[groupId] ?? game.model.groupById.get(groupId)?.name ?? groupId;
}

// The icon of an interest group (assets/groups), of a regime (assets/regimes), a banner with
// the symbol of who holds power, and of an affinity, which its followers go by too
// (assets/affy), each named after its id; of a number of the bloc's that has
// one (assets/numbers): political capital, the reserves, legitimacy and popularity, named
// after their keys; and of a kind of thing (assets/kinds), which every stat but the
// affinities, every policy, every situation and every event go by, a dilemma's options
// with their event: "stat", "policy", "situation" and "event". The market's blocs, corps
// and goods go by theirs there too (bloc, corp and good), each named on its feed in
// index.html (data-icon).
export const groupIcon = id => `assets/groups/${id}.svg`;
export const regimeIcon = id => `assets/regimes/${id}.svg`;
export const affinityIcon = id => `assets/affy/${id}.svg`;
export const numberIcon = key => `assets/numbers/${key}.svg`;
export const kindIcon = kind => `assets/kinds/${kind}.svg`;
// The derived keys (model.js DERIVED_KEYS) that are one of those numbers, by its icon: the
// debt is the reserves below zero. The output has none.
const DERIVED_ICONS = { legitimacy: 'legitimacy', popularity: 'popularity', debt: 'reserves' };

// What a bloc calls the followers of an affinity, its movement, as the texts name them
// ({movement:<affinity>}, below): the profile's name for it, or else the affinity's.
export function movementName(game, blocKey, affinity) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[affinity] ?? `${game.model.statById.get(affinity)?.name ?? affinity} Movement`;
}

// Marks, which a text in the game's words can hold and iconText draws as icons in its line
// (.inline-icon, base.css): CAPITAL, political capital's icon, which stands for the word,
// so an amount of it reads as its number and the icon; and iconMark(path), any other
// icon, which comes before the name it goes with (keyMark), as in the rows and the chips.
// A text in the data files names a key as {key} (markKeys): a stat, a group, a policy, a
// situation, an event or one of a dilemma's options, or an affinity's followers as
// {movement:<affinity>}, which reads as its icon, then its name in the bloc. A native
// tooltip (title) and a screen reader's label hold text alone, so plainText puts the marks
// back into words there.
export const CAPITAL = '{capital}';
export const iconMark = path => `{icon:${path}}`;
const ICON_MARKS = /\{(capital|icon:[^}]+)\}/g;
const KEY_MARKS = /\{((?:movement:)?[A-Za-z][A-Za-z0-9]*)\}/g;

// A text's nodes: its words, and an image in the line for each mark, political capital's
// reading out as the word and any other as nothing, as its name comes before it. No text
// makes none.
export function iconText(text) {
    const source = String(text ?? '');
    const nodes = [];
    let from = 0;
    const words = to => {
        if (to > from) nodes.push(document.createTextNode(source.slice(from, to)));
    };
    for (const match of source.matchAll(ICON_MARKS)) {
        words(match.index);
        const image = document.createElement('img');
        image.className = 'inline-icon';
        const isCapital = match[1] === 'capital';
        image.src = isCapital ? numberIcon('capital') : match[1].slice('icon:'.length);
        image.alt = isCapital ? 'capital' : '';
        nodes.push(image);
        from = match.index + match[0].length;
    }
    words(source.length);
    return nodes;
}

// A text with its marks in words: political capital's as the word, and any other icon
// left out, with the space that held it to its name.
export function plainText(text) {
    return String(text ?? '').replace(/\{icon:[^}]+\}\u00a0?/g, '').replaceAll(CAPITAL, 'capital');
}

// What a key is called in a bloc, and its icon (null for none): { name, icon }, or null for
// a key the model does not have. Every model key has a kind (model.js kinds); a derived
// key goes by its own name, with the icon of the number it is, if any (DERIVED_ICONS).
export function keyName(game, blocKey, key) {
    const { model } = game;
    if (key.startsWith('movement:')) {
        const affinity = key.slice('movement:'.length);
        return model.affinities.includes(affinity) ? { name: movementName(game, blocKey, affinity), icon: affinityIcon(affinity) } : null;
    }
    switch (model.kinds.get(key)) {
        case 'stat': return { name: model.statById.get(key).name, icon: model.affinities.includes(key) ? affinityIcon(key) : kindIcon('stat') };
        case 'group': return { name: groupName(game, blocKey, key), icon: groupIcon(key) };
        case 'policy': return { name: model.policyById.get(key).name, icon: kindIcon('policy') };
        case 'situation': return { name: model.situationById.get(key).name, icon: kindIcon('situation') };
        case 'event': return { name: model.eventById.get(key).name, icon: kindIcon('event') };
        case 'choice': return { name: model.choiceById.get(key).name, icon: kindIcon('event') };
        case 'derived': return { name: key[0].toUpperCase() + key.slice(1), icon: DERIVED_ICONS[key] ? numberIcon(DERIVED_ICONS[key]) : null };
        default: return null;
    }
}

// A key's icon, then its name in a bloc, held to its first word, as a text's marks
// (iconText); a key the model does not have stays as it is.
export function keyMark(game, blocKey, key) {
    const named = keyName(game, blocKey, key);
    if (!named) return key;
    return named.icon ? `${iconMark(named.icon)}\u00a0${named.name}` : named.name;
}

// A regime's icon, then its name, as a key's (keyMark); an id the model does not have stays
// as it is.
export function regimeMark(model, id) {
    const regime = model.regimeById.get(id);
    return regime ? `${iconMark(regimeIcon(id))}\u00a0${regime.name}` : id;
}

// A text from the data files with each {key} in it as the key's name and icon (keyMark);
// political capital's mark, and any key the model does not have, stay as they are.
export function markKeys(game, blocKey, text) {
    return String(text ?? '').replace(KEY_MARKS, (whole, key) => (key !== 'capital' && keyName(game, blocKey, key) ? keyMark(game, blocKey, key) : whole));
}

// A vote, or the popularity that will be one: to a tenth of a percent, rounded down, so
// a share short of a majority never reads as one.
export function formatVote(share) {
    return `${(Math.floor(share * 1000) / 10).toFixed(1)}%`;
}

// Money, as the bloc's market reckons it: an amount of its budget's money times what
// that is worth there (the bloc's moneyScale, world.js), in the currency of its market
// value (game.currencies, from data/bloc-data.json). signed puts a + before a gain. Big
// sums drop their decimals.
const moneyFormats = new Map();
export function formatMoney(game, blocKey, amount, signed = false) {
    const { figure, unit } = moneyParts(game, blocKey, amount, signed);
    return unit ? `${figure} ${unit}` : figure;
}

// Its figure and its currency apart, for what sets the one smaller than the other
// (top-bar.js).
export function moneyParts(game, blocKey, amount, signed = false) {
    const bloc = blocKey === game.world.blocKey ? game.world.bloc : game.starts.get(blocKey);
    const value = amount * (bloc?.moneyScale ?? 1);
    const digits = Math.abs(value) < 100 ? 1 : 0;
    const formatKey = `${digits}:${signed}`;
    if (!moneyFormats.has(formatKey)) {
        moneyFormats.set(formatKey, new Intl.NumberFormat('en-US', {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
            signDisplay: signed ? 'exceptZero' : 'auto'
        }));
    }
    return { figure: moneyFormats.get(formatKey).format(value), unit: game.currencies?.get(blocKey) ?? '' };
}

// A turn's date, as the game shows it: year and month.
export function formatTurnDate(model, turnNumber) {
    const { year, month } = turnDate(model, turnNumber);
    return `${year}-${String(month).padStart(2, '0')}`;
}

// [what, detail] for one news item of the bloc played: what happened, and to whom or what,
// each name with its icon and political capital by its icon (the marks, iconText).
export function describeNews(game, item) {
    const { model, world } = game;
    const mark = key => keyMark(game, world.blocKey, key);
    switch (item.type) {
        case 'law-passed': return ['Law passed', `${mark(item.key)} to ${percent(item.level)}`];
        case 'law-failed': return ['Law failed', `${mark(item.key)} to ${percent(item.level)}`];
        case 'election-won': return ['Election won', `${formatVote(item.share)} of the vote`];
        case 'election-lost': return ['Election lost', `${formatVote(item.share)} of the vote`];
        case 'stances-lapsed': return ['Stances lapsed', `no ${CAPITAL} left to keep them`];
        case 'situation-started': return ['Situation begins', mark(item.key)];
        case 'situation-ended': return ['Situation ends', mark(item.key)];
        case 'event': return [model.eventById.get(item.key)?.options.length ? 'Dilemma' : 'Event', mark(item.key)];
        case 'choice': return [item.ignored ? 'Undecided' : 'Decided', mark(item.key)];
        case 'revolt': return [model.groupById.get(item.key)?.revolt ?? 'Revolt', mark(item.key)];
        case 'revolution': return ['Revolution', mark(item.key)];
        case 'default': return ['Default', 'the debt reached its limit'];
        default: return [item.type, ''];
    }
}

// The government window's section (government.js GOVERNMENT_SECTIONS) that explains a news
// item, by its type, for the headline that opens it (ticker.js).
export const NEWS_SECTIONS = {
    'law-passed': 'policies',
    'law-failed': 'policies',
    'election-won': 'government',
    'election-lost': 'government',
    'stances-lapsed': 'groups',
    'situation-started': 'situations',
    'situation-ended': 'situations',
    event: 'events',
    choice: 'events',
    revolt: 'government',
    revolution: 'government',
    default: 'government'
};

// How the government fell (world.over), in a few words with the date, the group or the
// situation that brought it down with its icon (the marks, iconText); a revolt says which
// regime the group brings in, if it seizes another one (data/model/groups.json seizes).
export function describeFall(game) {
    const { model, world } = game;
    const { kind, reason, turn } = world.over;
    const date = formatTurnDate(model, turn);
    if (kind === 'election') return `Lost the election, ${date}`;
    if (kind === 'default') return `Defaulted on the debt, ${date}`;
    if (kind === 'revolution') return `Overthrown in the ${keyMark(game, world.blocKey, reason)}, ${date}`;
    const group = model.groupById.get(reason);
    const regime = group?.seizes && group.seizes !== world.bloc.regime ? `, who bring in a ${regimeMark(model, group.seizes)}` : '';
    return `${group?.revolt ?? 'Revolt'} by the ${keyMark(game, world.blocKey, reason)}${regime}, ${date}`;
}

