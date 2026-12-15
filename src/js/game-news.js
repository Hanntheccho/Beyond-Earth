// game-news.js - What a turn's news (world.news, src/engine/world.js) says, in words,
// for the ticker (ticker.js) and the fact sheets (factsheet.js). Groups and movements go
// by the names their bloc's profile gives them (data/model/blocs.json names), or else by
// their shared names.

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

// [what, detail] for one news item: what happened, and to whom or what.
export function describeNews(game, item) {
    const { model } = game;
    const policy = id => model.policyById.get(id)?.name ?? id;
    switch (item.type) {
        case 'law-passed': return ['Law passed', `${policy(item.key)} to ${percent(item.level)}`];
        case 'law-failed': return ['Law failed', `${policy(item.key)} to ${percent(item.level)}`];
        case 'election-won': return ['Election won', `${percent(item.share)} of the vote`];
        case 'election-lost': return ['Election lost', `${percent(item.share)} of the vote`];
        case 'revolt': return [model.groupById.get(item.key)?.revolt ?? 'Revolt', groupName(game, item.blocKey, item.key)];
        case 'revolution': return ['Revolution', movementName(game, item.blocKey, item.key)];
        case 'government': {
            const regime = model.regimeById.get(item.regime)?.name;
            const groups = (item.groups || []).map(id => groupName(game, item.blocKey, id)).join(', ');
            return ['New government', regime ? `${groups} (${regime})` : groups];
        }
        default: return [item.type, ''];
    }
}

// Whether a news item matters beyond its bloc: an upheaval anywhere, or a law in the
// player's bloc.
export function isHeadline(game, item) {
    if (['revolt', 'revolution', 'government', 'election-lost'].includes(item.type)) return true;
    return item.blocKey === game.world.playerBloc;
}

