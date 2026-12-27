// feed-links.js - What pushes what on the market (data/relations.json), as flows draw it (flow.js):
// for the market window's panels (feed-panels.js), all that pushes a bloc or a corp, into it, or all
// that a good pushes, which nothing pushes itself, out of it (linksFlow); and for the government
// window's budget (factsheet.js), what moves the output of the player's bloc (outputMoves).
import { element } from './elements.js';
import { figureChip, flow } from './flow.js';
import { playedItem, subscribeGame } from './game.js';
import { keyName } from './game-news.js';
import { feedLine } from './ledger.js';
import { percent, percentText, trendOf } from './numbers.js';
import { simulation } from './simulation.js';
import { outputTargetOf } from '../engine/world.js';

// A link that moves where its target settles by this many percent is drawn as strong as one
// gets, or the strongest of them is, once it moves it farther.
const STRONG_LINK = 0.15;

let game = null;
subscribeGame(current => { game = current; });

// The player's bloc, as the item of its feed: none while they choose one.
const ownItem = () => (game && !game.isChoosing ? playedItem() : null);

const isPushed = item => simulation.getRelationsTo(item).length > 0;
export const hasLinks = item => isPushed(item) || simulation.getRelationsFrom(item).length > 0;

// A shift of where a bloc or a corp settles, in log terms, as a percent.
const shiftPercent = shift => (Math.exp(shift) - 1) * 100;

// A link, as a chip shows it: the item at its other end (shown), as its own row has it
// (feedLine), and the change of the one that pushes (mover) weighted by the link: how far that
// change moves where the target settles, in log terms (shift), as those add up. A link shifts
// where its target rests by its weight times the log of the mover's own move (restingShifts in
// simulation.js), so over the change's turns, that is the change's growth factor to the power of
// the weight. The mover's past is weighed the same way, so its sparkline runs the way the
// weighted change goes: down for a rise that pushes the target down.
function linkOf(shown, mover, weight) {
    const { key, name, icon, tooltip } = feedLine(shown);
    return {
        itemKey: key, name, icon, title: tooltip,
        shift: weight * Math.log1p(trendOf(mover) / 100),
        past: mover.history.map(value => weight * simulation.distanceFromStart({ value, baseValue: mover.baseValue }))
    };
}
const linksInto = item => simulation.getRelationsTo(item).map(({ from, weight }) => linkOf(from, from, weight));
// The pasts of what a good pushes would all be its own, which its row has already.
const linksOutOf = item => simulation.getRelationsFrom(item).map(({ to, weight }) => ({ ...linkOf(to, item, weight), past: null }));

// What pushes the output of the player's bloc from home, as a link too: its economy, by how far
// its move over as many turns takes the level that the output heads for (outputTargetOf, world.js).
function homeLinks() {
    const { model, trail, world: { bloc, blocKey } } = game;
    const key = model.rules.output.level?.fromKey;
    if (!key) return [];
    const past = (trail.get(key) ?? [bloc.values[key]])
        .map(value => Math.log(outputTargetOf({ ...bloc, values: { ...bloc.values, [key]: value } }, model)));
    const { name, icon } = keyName(game, blocKey, key);
    return [{
        key, name, icon, title: `${name}\n${percent(bloc.values[key])}`,
        shift: past.at(-1) - (past.at(-1 - simulation.trendTicks) ?? past[0]), past
    }];
}

// The links as a flow draws them: each as thick as it is strong against the strongest
// (STRONG_LINK), in the color of the way it pushes.
function drawn(links) {
    const strongest = Math.max(STRONG_LINK, ...links.map(({ shift }) => Math.abs(shiftPercent(shift))));
    return links.map(link => {
        const change = shiftPercent(link.shift);
        const isStill = !Number(change.toFixed(2));
        return {
            ...link, push: change / strongest, figure: isStill ? '0.00%' : percentText(change),
            tone: isStill ? 'neutrale' : change < 0 ? 'negative' : 'positive'
        };
    });
}

// The links of an item, as a flow into it, by its feed's icon, with what they come to together
// under that: what raises its output, or its value, on the left, and what lowers it on the right,
// for the player's bloc its economy too. Or for a good, as a flow out of it: what it raises on the
// left, and what it lowers on the right.
export function linksFlow(item) {
    const into = isPushed(item);
    const links = drawn(into ? [...(item === ownItem() ? homeLinks() : []), ...linksInto(item)] : linksOutOf(item));
    const sum = shiftPercent(links.reduce((all, { shift }) => all + shift, 0));
    return flow(
        simulation.iconOf(item), 1,
        { pushes: links.filter(({ tone }) => tone !== 'negative'), into, label: into ? 'Raised by' : 'Raises' },
        { pushes: links.filter(({ tone }) => tone === 'negative'), into, label: into ? 'Lowered by' : 'Lowers' },
        {
            className: 'is-links',
            chip: figureChip,
            sum: into ? element('span', `factsheet-flow-sum is-${sum < 0 ? 'negative' : 'positive'}`, percentText(sum)) : null
        }
    );
}

// Links together, as one: how far they move their target in all, now and before.
function together(links) {
    const turns = Math.min(...links.map(({ past }) => past.length));
    return {
        shift: links.reduce((all, { shift }) => all + shift, 0),
        past: Array.from({ length: turns }, (_, index) => links.reduce((all, { past }) => all + past.at(index - turns), 0))
    };
}

// What moves the output of the player's bloc, as a flow draws it: its economy, which a press opens
// as opens(key) says, then all that pushes it on the market, a feed's together, as one: feeds are
// each { id, text, icon, open }, in the order they are to stand. None while they choose a bloc.
export function outputMoves(feeds, opens) {
    const item = ownItem();
    if (!item) return [];
    const groups = feeds.flatMap(({ id, text, icon, open }) => {
        const links = simulation.getRelationsTo(item)
            .filter(({ from }) => simulation.feedOf(from) === id)
            .map(({ from, weight }) => linkOf(from, from, weight));
        return links.length ? [{ name: text, icon, title: `All the ${id} that push it, together`, ...together(links), open }] : [];
    });
    return drawn([...homeLinks().map(link => ({ ...link, open: opens(link.key) })), ...groups]);
}

