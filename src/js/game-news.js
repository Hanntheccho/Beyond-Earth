// game-news.js - What the game says in words: a turn's news (world.news,
// src/engine/world.js) for the ticker (ticker.js) and the fact sheets (factsheet.js), and
// how the government fell, for those and the top bar (top-bar.js). Groups and movements
// go by the names their bloc's profile gives them (data/model/blocs.json names), or else
// by their shared names.
import { turnDate } from '../engine/world.js';

// A group's name in a bloc.
export function groupName(game, blocKey, groupId) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[groupId] ?? game.model.groupById.get(groupId)?.name ?? groupId;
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

// A turn's date, as the game shows it: year and month.
export function formatTurnDate(model, turnNumber) {
    const { year, month } = turnDate(model, turnNumber);
    return `${year}-${String(month).padStart(2, '0')}`;
}

// [what, detail] for one news item of the bloc played: what happened, and to whom or what.
export function describeNews(game, item) {
    const { model, world } = game;
    const policy = id => model.policyById.get(id)?.name ?? id;
    switch (item.type) {
        case 'law-passed': return ['Law passed', `${policy(item.key)} to ${percent(item.level)}`];
        case 'law-failed': return ['Law failed', `${policy(item.key)} to ${percent(item.level)}`];
        case 'election-won': return ['Election won', `${formatVote(item.share)} of the vote`];
        case 'election-lost': return ['Election lost', `${formatVote(item.share)} of the vote`];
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

