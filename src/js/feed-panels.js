// feed-panels.js - The market window's panels, one per feed (index.html): the ledger of each
// (data-ledger), under its treemap, if it has one (treemap.js), and the market links of its
// blocs and corps: all that pushes one on the market (data/relations.json), as a flow into it
// (linksFlow). A press on a row opens its bloc's or corp's under it, and so does one on its
// tile, if that has nothing in it to open (treemap.js linkPointing), one at a time in all the
// window. Once a tile with more in it is opened, its own are on top of its members in their
// ledger. The members have none: what pushes one is what pushes the whole it is in.
import { element, iconed } from './elements.js';
import { flow } from './factsheet.js';
import { feedLine, mountLedger } from './ledger.js';
import { percentText } from './numbers.js';
import { simulation } from './simulation.js';
import { createSparkline, updateSparkline } from './sparkline.js';

// A market link that moves where the bloc or corp settles by this many percent is drawn as
// strong as one gets, or the strongest of them is, once it moves it farther.
const STRONG_LINK = 0.15;

const hasLinks = item => simulation.getRelationsTo(item).length > 0;

// A shift of where a bloc or a corp settles, in log terms, as a percent.
const shiftPercent = shift => (Math.exp(shift) - 1) * 100;

// The market links of a bloc or a corp (target, a node of its feed): what pushes in each, as
// its own row has it (feedLine), and its change weighted by the link: how far that change
// moves where the target settles, in log terms (shift), as those add up. A link shifts where
// its target rests by its weight times the log of its own move (restingShifts in
// simulation.js), so over the change's turns, that is the change's growth factor to the power
// of the weight. Its past is weighed the same way, so its sparkline runs the way the weighted
// change goes: down for a rise that pushes the target down.
function linksTo(target) {
    return simulation.getRelationsTo(target).map(({ from, weight }) => {
        const { name, icon, tooltip, change, history } = feedLine(from);
        return {
            name,
            icon,
            tooltip,
            shift: weight * Math.log1p(change / 100),
            past: history.map(value => weight * simulation.distanceFromStart({ value, baseValue: from.baseValue }))
        };
    });
}

// A market link's chip in its flow: what pushes, how far, and its past.
function linkChip({ icon, name, tooltip, shift, past, tone }) {
    const chip = iconed(icon, element('span', 'factsheet-chip-name', name), `factsheet-chip is-${tone}`);
    chip.title = tooltip;
    chip.append(element('span', 'factsheet-chip-figure', percentText(shiftPercent(shift))));
    updateSparkline(createSparkline(chip), past, shift >= 0);
    return chip;
}

// The market links of a bloc or a corp, as a flow into it, by its feed's icon, with what they
// come to together under that: what raises its output, or its value, on the left, and what
// lowers it on the right, each as thick as it is strong against the strongest (STRONG_LINK).
function linksFlow(target) {
    const links = linksTo(target);
    const strongest = Math.max(STRONG_LINK, ...links.map(({ shift }) => Math.abs(shiftPercent(shift))));
    const pushes = links.map(link => ({ ...link, push: shiftPercent(link.shift) / strongest, tone: link.shift < 0 ? 'negative' : 'positive' }));
    const sum = shiftPercent(links.reduce((all, { shift }) => all + shift, 0));
    return flow(
        simulation.iconOf(target), 1,
        { pushes: pushes.filter(({ tone }) => tone === 'positive'), into: true, label: 'Raised by' },
        { pushes: pushes.filter(({ tone }) => tone === 'negative'), into: true, label: 'Lowered by' },
        {
            className: 'is-links',
            chipOf: linkChip,
            sum: element('span', `factsheet-flow-sum is-${sum < 0 ? 'negative' : 'positive'}`, percentText(sum))
        }
    );
}

// Each panel's ledger shows its feed's top items, or once its treemap is drilled into, those
// of the item opened (treemap.js tells the level on its board with a treemap:level event), in
// the order data-sort names. What they come to, all of the feed or the item opened, is at the
// end of their title bar, where it has a place for that (data-ledger-total).
const openRows = new Set();
document.querySelectorAll('[data-ledger]').forEach(host => {
    const feedId = host.dataset.ledger;
    if (!feedId) return;
    const feed = simulation.getFeed(feedId);
    const total = host.parentElement.querySelector('[data-ledger-total]');
    let opened = null;
    const level = () => [opened ?? feed.root].filter(Boolean);
    const redraws = [mountLedger(host, {
        feed,
        items: () => level().flatMap(({ children }) => children),
        sort: host.dataset.sort || 'value',
        opens: item => (hasLinks(item) ? () => [linksFlow(item)] : null),
        openRows,
        above: () => level().filter(hasLinks).map(linksFlow)
    })];
    if (total) redraws.push(mountLedger(total, { feed, items: level }));
    document.addEventListener('treemap:level', ({ detail }) => {
        if (detail?.feedId !== feedId) return;
        opened = detail.node;
        redraws.forEach(redraw => redraw());
    });
});

