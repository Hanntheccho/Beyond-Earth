// game-news.js - What the game says in words: a turn's news (world.news,
// src/engine/world.js) for the ticker (ticker.js) and the fact sheets (factsheet.js), how
// the government fell, for those and the top bar (top-bar.js), and its money. Groups and
// movements go by the names their bloc's profile gives them (data/model/blocs.json
// names), or else by their shared names, and by their icons; political capital goes by
// its icon in the middle of a text too (iconText).
import { turnDate } from '../engine/world.js';

// A group's name in a bloc.
export function groupName(game, blocKey, groupId) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[groupId] ?? game.model.groupById.get(groupId)?.name ?? groupId;
}

// The icon of an interest group (assets/groups) and of an affinity, which its movement
// goes by too (assets/affy), each named after its id; of a number of the bloc's that has
// one (assets/numbers): political capital and the reserves, named after their keys; and
// of a kind of thing (assets/kinds), which every stat but the affinities and every policy
// go by: "stat" and "policy". The market's blocs, corps and goods go by theirs there too
// (bloc, corp and good), each named on its feed in index.html (data-icon).
export const groupIcon = id => `assets/groups/${id}.svg`;
export const affinityIcon = id => `assets/affy/${id}.svg`;
export const numberIcon = key => `assets/numbers/${key}.svg`;
export const kindIcon = kind => `assets/kinds/${kind}.svg`;

// Political capital in the game's words: CAPITAL in a text stands for its icon, so an
// amount of it reads as its number and the icon rather than its number and the word.
// iconText makes a text's nodes, each CAPITAL an image of the icon in the line
// (.inline-icon, base.css) that reads out as the word; no text makes none. A native
// tooltip (title) holds text alone, so the word stays there.
export const CAPITAL = '{capital}';
export function iconText(text) {
    return String(text ?? '').split(CAPITAL).flatMap((piece, index) => {
        const nodes = [];
        if (index) {
            const image = document.createElement('img');
            image.className = 'inline-icon';
            image.src = numberIcon('capital');
            image.alt = 'capital';
            nodes.push(image);
        }
        if (piece) nodes.push(document.createTextNode(piece));
        return nodes;
    });
}

// An affinity movement's name in a bloc.
export function movementName(game, blocKey, affinity) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[affinity] ?? `${game.model.statById.get(affinity)?.name ?? affinity} Movement`;
}

const percent = value => `${Math.round(value * 100)}%`;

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
    const unit = game.currencies?.get(blocKey) ?? '';
    return `${moneyFormats.get(formatKey).format(value)}${unit ? ` ${unit}` : ''}`;
}

// A turn's date, as the game shows it: year and month.
export function formatTurnDate(model, turnNumber) {
    const { year, month } = turnDate(model, turnNumber);
    return `${year}-${String(month).padStart(2, '0')}`;
}

// [what, detail] for one news item of the bloc played: what happened, and to whom or what,
// political capital by its icon (CAPITAL, iconText).
export function describeNews(game, item) {
    const { model, world } = game;
    const policy = id => model.policyById.get(id)?.name ?? id;
    switch (item.type) {
        case 'law-passed': return ['Law passed', `${policy(item.key)} to ${percent(item.level)}`];
        case 'law-failed': return ['Law failed', `${policy(item.key)} to ${percent(item.level)}`];
        case 'election-won': return ['Election won', `${formatVote(item.share)} of the vote`];
        case 'election-lost': return ['Election lost', `${formatVote(item.share)} of the vote`];
        case 'stances-lapsed': return ['Stances lapsed', `no ${CAPITAL} left to keep them`];
        case 'revolt': return [model.groupById.get(item.key)?.revolt ?? 'Revolt', groupName(game, world.blocKey, item.key)];
        case 'revolution': return ['Revolution', movementName(game, world.blocKey, item.key)];
        case 'default': return ['Default', 'the debt reached its limit'];
        default: return [item.type, ''];
    }
}

// How the government fell (world.over), in a few words with the date; a revolt says
// which regime the group brings in, if it seizes another one (data/model/groups.json
// seizes).
export function describeFall(game) {
    const { model, world } = game;
    const { kind, reason, turn } = world.over;
    const date = formatTurnDate(model, turn);
    if (kind === 'election') return `Lost the election, ${date}`;
    if (kind === 'default') return `Defaulted on the debt, ${date}`;
    if (kind === 'revolution') return `Revolution of the ${movementName(game, world.blocKey, reason)}, ${date}`;
    const group = model.groupById.get(reason);
    const regime = group?.seizes !== world.bloc.regime ? model.regimeById.get(group?.seizes)?.name : null;
    return `${group?.revolt ?? 'Revolt'} by the ${groupName(game, world.blocKey, reason)}${regime ? `, who bring in a ${regime}` : ''}, ${date}`;
}

