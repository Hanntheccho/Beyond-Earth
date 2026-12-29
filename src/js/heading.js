// heading.js - Where the bloc played is heading: its values as they would stand AHEAD_TURNS on
// if its government made no move, luck were even and no new event came (forecast, world.js),
// or up to its fall, if it would fall by then. The top bar (top-bar.js) and the fact sheets
// (factsheet.js) mark it on their gauges and bars (meter.js), all by the same rules; and they and
// the turn panel (turn.js) count down to what is on its way.
import { forecast, turnsToDefault } from '../engine/world.js';
import { turnsText } from './game-news.js';
import { percent, toneOf } from './numbers.js';

// How many turns ahead a mark looks, and how far a value has to move by then, from 0 to 1,
// for one.
const AHEAD_TURNS = 24;
const HEADING = 0.01;
// A default further off than this, in turns, is not in sight yet.
const DEFAULT_SIGHT_TURNS = 48;

// The world that far ahead, with the bloc as it is, or as a move would leave it; null once its
// government has fallen. Kept for as long as that bloc is: every mark asks for it, the sheets
// render anew for the market's sake too, and the same key can be pointed at again.
const ahead = new WeakMap();
function worldAhead({ model, world }, bloc) {
    if (world.over) return null;
    if (!ahead.has(bloc)) ahead.set(bloc, forecast({ ...world, bloc }, model, AHEAD_TURNS));
    return ahead.get(bloc);
}

// Where a value of the bloc played (game.js) is heading, for its mark: { value, level, tone,
// turns, falls }, as text, as the level it would be at, what getting there means, in how many
// turns, and whether the government would fall there; null for one heading nowhere. options:
//   trend    what more of it means (numbers.js toneOf)
//   least    the least it takes, if there is such a thing, as an election takes so many votes:
//            getting there is then good or bad news by whether it is enough, whichever way it
//            goes
//   after    the bloc as a move would leave it, for where that would send it
//   format   what writes it as text
export function headingOf({ model, world }, key, { trend = 'positive', least = null, after = world.bloc, format = percent } = {}) {
    const later = worldAhead({ model, world }, after);
    if (!later) return null;
    const level = later.bloc.values[key];
    const way = level - world.bloc.values[key];
    if (Math.abs(way) < HEADING) return null;
    return {
        value: format(level), level,
        tone: least === null ? toneOf(way, trend) : level < least ? 'negative' : 'positive',
        turns: later.turn - world.turn, falls: Boolean(later.over)
    };
}

// The same in words, with the turns by their mark (game-news.js), or nothing for one heading
// nowhere: who, what the sentence before it calls it; and of, what goes right after the value, if
// anything.
export function headingNote(heading, who = 'it is', of = '') {
    if (!heading) return '';
    const { value, turns, falls } = heading;
    return `As things stand, ${who} heading for ${value}${of} in ${turnsText(turns)}${falls ? ', when your government falls' : ''}.`;
}

// How many turns off a situation's beginning is, as things stand, or for one the bloc played is
// in, its end; null for one that would neither begin nor end by then.
export function turnsTo({ model, world }, situationId) {
    const news = worldAhead({ model, world }, world.bloc)?.news ?? [];
    const next = news.find(({ type, key }) => key === situationId && (type === 'situation-started' || type === 'situation-ended'));
    return next ? next.turn - world.turn : null;
}

// The next election the bloc played holds by then, as things stand: { turns, share, isWon }, in
// how many turns it comes, the share of the vote it would bring, and whether that would win it;
// null for one further off, or for none.
export function electionAhead({ model, world }) {
    const news = worldAhead({ model, world }, world.bloc)?.news ?? [];
    const vote = news.find(({ type }) => type === 'election-won' || type === 'election-lost');
    return vote ? { turns: vote.turn - world.turn, share: vote.share, isWon: vote.type === 'election-won' } : null;
}

// Whether the bloc played wins a goal by then, as things stand; null where nothing can be seen, as
// its government has fallen.
export function winsGoal({ model, world }, goalId) {
    const later = worldAhead({ model, world }, world.bloc);
    return later && later.news.some(({ type, key }) => type === 'goal-won' && key === goalId);
}

// How many turns off a default is, as things stand: by then, or past it, at the balance the bloc
// would have there (turnsToDefault, world.js); null for none, or for one not in sight yet.
export function defaultIn({ model, world }) {
    const later = worldAhead({ model, world }, world.bloc);
    if (!later) return null;
    const turns = later.turn - world.turn;
    if (later.over?.kind === 'default') return turns;
    const rest = turnsToDefault(later.bloc, model);
    return rest === null || turns + rest > DEFAULT_SIGHT_TURNS ? null : turns + rest;
}

