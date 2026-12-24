// factsheet.js - Fact sheets: every number the page has on a bloc or a corp, in
// sections. The government window (government.js) shows the bloc the player governs on one
// page, every section of it, with the controls the player governs with: the policy levels,
// the coalition and the stances (game.js makes the moves); the event window (events.js)
// shows the event the bloc faces, with the keys that answer a dilemma; and the data side of
// a POI popup (pois.js) shows a corp's sheet, or a preview of a bloc (below), read only.
// Each section's first node carries its name (data-section), so a window can open scrolled
// to it. The bloc played shows live; any other bloc shows as a game with it would start, so
// without how its numbers move. In the sheets' words, every name goes with its icon
// before it (keyMark and markKeys, game-news.js), as in the lists, and as the data files'
// texts name the keys ({key}); a native tooltip says the names alone (plainText).
//
// SECTIONS
//   event       the event of the last turn, or the dilemma waiting for a choice: its quote
//               (loc.js quoteOf), what happened, what it does, and a dilemma's options, each
//               with what it does and, with controls, a key that chooses it
//   government  under the bloc's name and regime, its capital, reserves, legitimacy and
//               popularity, in gauges, then its coalition and its next election; and how
//               it fell, once it has
//   stats       the stats, in gauges, with a mark where each is heading (AHEAD_TURNS); a
//               press on one opens what it is, and what moves it and what it moves, as a
//               flow (below)
//   affinities  how the bloc's people split between the affinities and the undecided, in a
//               strip like a vote's, the opposed affinities across from each other and the
//               undecided in the middle, each by the name of its movement in the bloc, as
//               everywhere; a press on a part opens the same as a stat's
//   situations  the situations the bloc is in, and the ones near their lines: each with
//               the key that sets it off, how far that is from its line, and whether it
//               is in force; it opens on what it is, where it begins and ends, how likely
//               it is to bring the government down, and what it moves, as a flow
//   events      the events still felt and the options chosen in dilemmas, until what
//               they do has faded: how much of it is left, and the turns it has to go;
//               each opens on what it is and what it moves, as a flow
//   groups      the interest groups, each by its banner, raised for the coalition's, whose
//               names are in the brighter text color too: their leaning, by the icon alone
//               of the affinity it is toward, their clout and approval, and the chance of
//               their revolt; with controls, the banner is the key that brings a group in
//               or takes it out, with two more that bolster and suppress it, and a key
//               pointed at tells what it would bring, and its cost, in place of the clout;
//               each opens on who they are and what moves their approval, as a flow
//   policies    each policy's level, by the name of the step it is in, and the money it
//               earns or spends a turn; with controls, the level is a slider, cut where
//               one step ends and the next begins and tinted by how a vote to enter each
//               would go, and an enact key enacts it; each opens on what it is, what a
//               change costs and brings (any law on its way too), how the groups would vote
//               on it, and what more of it moves, as a flow that follows the slider
//   budget      the reserves, or the debt, the income and the spending, the output that
//               brings the money in and the share of it collected, in gauges; and for the
//               bloc played, each line of income and spending, which a press on either's
//               gauge narrows down to its own
//   market      a bloc's members, or a corp's divisions (the feeds, simulation.js), with
//               their treemap (treemap.js), and in their title bar what they come to, the
//               bloc's output, or the corp's value, which a corp with no divisions has
//               alone, in ledgers like the market window's; and what pushes it on the
//               market (data/relations.json), its market links, as a flow into it: each with
//               its change weighted by the link: how far that change moves where the bloc or
//               corp settles (marketPart)
//
// PREVIEW
//   A bloc's preview (POI_SECTIONS, isPreview) is for choosing one to play: how it stands,
//   at a glance, and not how it moves, but on the market. It has the government's numbers
//   and its coalition; the stats; how its people split between the affinities; the
//   situations it starts in or near, without their bars; the interest groups, without their
//   keys and their past; its members' treemap, with its output in their title; and its market
//   links, which show what it depends on. A press on a stat, an affinity, a situation or a
//   group still opens the rest. Its policies and its budget are left to the government window.
//
// Each section's title bar goes by its icon, and says at its end what the section comes to
// (titleBar); a press on it folds the section away under it, or unfolds it (foldable), which
// is remembered between visits. What opens and closes eases (unfold.js). The numbers at a
// glance are gauges (gauges.js), the top bar's own; the situations, the events, the groups
// and the policies all have one shape (entry). What moves what is drawn rather than told: a
// flow has the thing's icon in the middle, with links that run into it from what moves it,
// and out of it to what it moves (flow), and the market links run into the icon of a bloc or
// a corp, whichever they push (linksFlow). The market section is live (LIVE_PARTS): made once and
// kept across the sheet's renders, so its numbers move from turn to turn as the market
// window's do; the rest are made anew on every render. A
// number's change is how far it moved last turn, as in the top bar, or what the next one
// adds; its sparkline runs over the turns played so far, as far back as the game keeps them
// (game.js TRAIL_LENGTH).
import { playSound } from './audio.js';
import { applyChoice, applyGovernment, applyPolicy, applyStance, lastMove, subscribeGame } from './game.js';
import {
    affinityIcon, CAPITAL, describeFall, formatMoney, formatTurnDate, formatVote, groupIcon, groupName,
    iconMark, iconText, keyMark, keyName, kindIcon, lawText, markKeys, moneyParts, numberIcon, plainText, regimeMark, revoltMark, stepName
} from './game-news.js';
import { element, iconed, iconImage, titleBar } from './elements.js';
import { createGauge } from './gauges.js';
import { feedLine, goodsTooltip, mountLedger, percentText, shiftPercent } from './ledger.js';
import { getLocalization, quoteOf } from './loc.js';
import { amountFormat, natureOf, percent, points, signedFormat, STILL, toneOf } from './numbers.js';
import { simulation } from './simulation.js';
import { createSparkline, updateSparkline } from './sparkline.js';
import { readStored, writeStored } from './storage.js';
import { appendSvg } from './svg.js';
import { mountTreemap } from './treemap.js';
import { easeHeight, settle, unfold } from './unfold.js';
import { observeVisibility } from './viewport-visibility.js';
import {
    budgetOf, capitalChangeOf, capitalTargetOf, capitalUpkeepOf, cloutShares, cloutTier, coalitionLegitimacy, collectionOf,
    costFactorOf, debtLimitOf, forecast, governmentChangeCost, growthOf, ideologyOf, lawPassChance, lawVote, moodOf,
    outputTargetOf, policyChangeCost, policyPush, revoltChance, situationsOf, stepOf, turnsToDefault
} from '../engine/world.js';

export const SECTIONS = ['event', 'government', 'stats', 'affinities', 'situations', 'events', 'groups', 'policies', 'budget', 'market'];
// What a POI popup shows of a bloc, as a preview (isPreview): some of the government window's
// sections (government.js GOVERNMENT_SECTIONS), in the same order, each brought down to how
// the bloc stands. Of a corp, there is the market section alone, whole.
export const POI_SECTIONS = ['government', 'stats', 'affinities', 'situations', 'groups', 'market'];

// A group leans toward an affinity once its ideology toward it reaches this.
const LEANING = 0.15;
// A part of a strip (stripPart) with less than this share of it goes without its icon, as it is
// too small for one.
const SMALL_PART = 0.05;
// How many turns ahead a stat's gauge marks where it is heading (valuesAhead), and how far it
// has to move by then, from 0 to 1, for a mark.
const AHEAD_TURNS = 24;
const HEADING = 0.01;
// A policy slider moves by this many percent at a time.
const SLIDER_STEP = 5;
// How much of its color a policy's step takes on its slider, in percent, when a vote to enter
// it is sure to pass, or to fail.
const VOTE_TINT = 60;
// A group whose stance on a law is this close to the middle, either way, is undecided on it.
const UNDECIDED = 0.05;
// In the details: a push smaller than NOTICEABLE_PUSH is left out where many come
// together, and one at least as big as STRONG_PUSH gets a double arrow.
const NOTICEABLE_PUSH = 0.03;
const STRONG_PUSH = 0.15;
// A flow's links (flowArm) are drawn in units of their own, which factsheet.css stretches to
// the room they have: how wide they are, how tall a row is, and at the hub, how far apart
// they end, in rows, and the most rows all of them take there.
const LINK_WIDTH = 100;
const LINK_ROW = 20;
const LINK_GAP = 0.3;
const HUB_ROWS = 1.4;
// A market link that moves where the bloc or corp settles by this many percent is drawn as
// strong as one gets, or the strongest of them is, once it moves it farther.
const STRONG_LINK = 0.15;
// How long a group's key just pressed tells nothing of its next move (foretell), in ms: the
// pointer that pressed it may still lie on it.
const PRESS_REST_MS = 400;
// The icon of the key that enacts a policy move, and the parts of it that move on their own
// (factsheet.css); and the icon of the key that goes back up a level in the members' treemap.
const ENACT_ICON = 'assets/btn/enact.svg';
const ENACT_PARTS = ['frame', 'line', 'stamp'];
const BACK_ICON = 'assets/btn/back.svg';

// A growth a turn, in percent, which is small.
const growthFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// An amount of political capital: its number, then its icon (CAPITAL) on the same line.
const capitalAmount = amount => `${amountFormat.format(amount)}\u00a0${CAPITAL}`;
// A key's label with an amount of political capital after it, unless it comes to nothing.
const priced = (label, amount) => (Math.round(amount * 10) > 0 ? `${label} ${capitalAmount(amount)}` : label);

// What the player sees when a move is refused (setPolicy and setGovernment in world.js).
const ERRORS = {
    over: 'Your government has fallen.',
    loading: 'The game is still loading.',
    pending: 'A law for this policy is already on its way.',
    capital: `Not enough ${CAPITAL}.`,
    marginal: 'Too little clout to govern.',
    groups: 'A government needs at least one group.',
    coalition: 'A government does not suppress its own partners.',
    stance: 'No such stance.',
    none: 'No dilemma is waiting for a choice.',
    unknown: 'Not one of the choices.'
};
const errorText = error => ERRORS[error] ?? `Refused (${error}).`;

// A change's class: is-positive, is-negative or is-neutrale (toneOf, numbers.js).
const changeClass = (change, trend) => `is-${toneOf(change, trend)}`;
// The way a past goes, from its first value to its last (toneOf), or none without one.
const trendOf = (past, trend) => (past.length > 1 ? toneOf(past.at(-1) - past[0], trend) : 'neutrale');

// A key, with its words, if it has any. focusKey names it across the sheet's renders, so the
// one that takes its place gets the focus back (renderFactsheet).
function key(className, focusKey, onClick, label = '') {
    const button = element('button', className, label);
    button.type = 'button';
    button.dataset.focusKey = focusKey;
    button.addEventListener('click', onClick);
    return button;
}

// A part of what a title bar says: how many there are of something, or null for none.
const counted = (count, words, className = '') => (count ? { text: `${count} ${words}`, className } : null);

// A section: its title bar (titleBar, elements.js), if it has one, then what it holds. title:
// its name, or { text, ... } with the options of a bar that says more, or null for none.
function titled(title, ...content) {
    const node = element('section', 'factsheet-section');
    if (title) {
        const { text, ...bar } = typeof title === 'string' ? { text: title } : title;
        node.append(titleBar(text, bar));
    }
    node.append(...content);
    return node;
}

// ----------------------------------------------------------------- a bloc's context

// Everything the bloc sections share: the bloc, its names, its past, and how it shows. The
// bloc played is live; any other is as a game with it starts (game.starts), with no past. A
// preview (isPreview) shows how either stands, and not how it moves.
function blocContext(blocKey, game, { controls, isPreview }) {
    const { model, world, trail, starts } = game;
    const isPlayer = blocKey === world.blocKey;
    const bloc = isPlayer ? world.bloc : starts.get(blocKey);
    const past = id => (isPlayer && !isPreview && trail.get(id)) || [];
    return {
        game,
        model,
        world,
        bloc,
        blocKey,
        isPlayer,
        isPreview,
        controls: controls && isPlayer && !world.over,
        blocName: game.blocNames.get(blocKey) ?? blocKey,
        name: id => groupName(game, blocKey, id),
        // A key's icon, then its name in the bloc, and a text from the data files with
        // every key it names so (game-news.js).
        mark: key => keyMark(game, blocKey, key),
        marks: text => markKeys(game, blocKey, text),
        // An amount of the bloc's money, in its currency, and its figure and currency apart.
        money: (amount, signed = false) => formatMoney(game, blocKey, amount, signed),
        moneyParts: (amount, signed = false) => moneyParts(game, blocKey, amount, signed),
        // A key's values over the last turns, oldest first: none for a bloc not played.
        past,
        // What a gauge (gauges.js) shows of how a value of the bloc played moves: how far
        // it did last turn, and its past; nothing for any other bloc, which stands still.
        // trend: what more of it means (toneOf).
        moving: (id, trend = 'positive') => {
            if (!isPlayer || isPreview) return {};
            const moved = lastMove(id);
            return { change: points(moved), tone: toneOf(moved, trend), per: 'last turn', history: past(id), trend: trendOf(past(id), trend) };
        },
        // What a turn adds to a number, as text; nothing for a bloc not played whose number
        // stands still, as it has not started moving, or in a preview.
        moves: (amount, text) => (!isPreview && (isPlayer || Math.abs(amount) >= STILL) ? text : ''),
        // Where a refused move says why: the section's note line.
        note: null
    };
}

// A note line under a section, for what a control has to say.
function noteLine(ctx) {
    ctx.note = element('p', 'factsheet-note');
    ctx.note.setAttribute('role', 'status');
    return ctx.note;
}
// Says there why a move was refused, if it was.
function refuse(ctx, error) {
    if (!error) return;
    playSound('refuse');
    ctx.note?.replaceChildren(...iconText(errorText(error)));
}

// A gauge (gauges.js), made from { ...its options, fill } and filled at once.
const filledGauge = ({ fill, ...options }) => createGauge(options).fill(fill);
// A row of them.
function gaugeRow(gauges) {
    const list = element('div', 'factsheet-gauges is-row');
    list.append(...gauges);
    return list;
}

// A line of facts, each { name, text, className }: its name, then what it is.
function factLine(facts) {
    const line = element('div', 'factsheet-facts');
    facts.forEach(({ name, text, className = '' }) => {
        const node = element('p', `factsheet-fact ${className}`.trim());
        node.append(element('span', 'factsheet-fact-name', name), ' ', element('span', '', text));
        line.append(node);
    });
    return line;
}

// ----------------------------------------------------------------- entries

// What a press on an entry, or on a stat's gauge, opens under it: a box across the list,
// filled the first time it opens, and kept open across renders while openDetails holds
// its id. It eases open and shut (unfold.js). onToggle hears whether it is open.
function detailsOf(id, openDetails, fill, onToggle) {
    const box = element('div', 'factsheet-details');
    const body = element('div', 'factsheet-details-body');
    box.append(body);
    let isOpen = openDetails.has(id);
    const set = () => {
        if (isOpen && !body.hasChildNodes()) body.append(...fill());
        if (isOpen) openDetails.add(id);
        else openDetails.delete(id);
        onToggle(isOpen);
    };
    const turn = shown => {
        if (shown === isOpen) return;
        isOpen = shown;
        set();
        unfold(box, isOpen);
    };
    box.hidden = !isOpen;
    set();
    return { box, open: () => turn(true), toggle: () => turn(!isOpen) };
}

// A bar filled to a level from 0 to 1, the shared meter (.meter, base.css), in a tone or
// the text color, with a mark standing on it, if any: the line a situation begins at.
function bar(level, { tone = '', mark = null } = {}) {
    const node = element('span', 'factsheet-bar');
    node.setAttribute('aria-hidden', 'true');
    const meter = element('span', `meter${tone ? ` is-${tone}` : ''}`);
    meter.style.setProperty('--level', String(level));
    node.append(meter);
    if (mark !== null) {
        const line = element('span', 'factsheet-mark');
        line.style.setProperty('--mark', String(mark));
        node.append(line);
    }
    return node;
}

// A part of a strip (.factsheet-strip), which draws a whole split into its parts, in one line:
// a law's vote among the groups, or the bloc's people among the affinities. node, made into
// the part, a key or not, is as wide as its share of the whole, by its icon, unless it is too
// small for one (SMALL_PART), over its color (tone), the deeper the more there is of what that
// says (depth, from 0 to 1).
function stripPart(node, icon, { share, depth, tone = '', title }) {
    node.classList.add('factsheet-strip-part', ...(tone ? [`is-${tone}`] : []));
    node.style.setProperty('--share', share.toFixed(3));
    node.style.setProperty('--depth', depth.toFixed(3));
    node.title = title;
    if (share >= SMALL_PART) node.append(iconImage(icon));
    return node;
}

// An entry, the one shape of the situations, the events, the groups and the policies
// (.factsheet-entry): its name after its icon, with its figure at the end of the line, and
// under them a bar with its level after it. A press anywhere on it, but on its controls,
// opens its details. options:
//   id, icon, name, title   its key, its icon, its name and the name's tooltip
//   banner                  what stands before both of its lines in place of the icon, if
//                           anything: a group's banner
//   beside                  what goes right after the name, if anything
//   figure, figureClass     its figure, as text, and its color, or the figure as a node
//   of                      what the bar is of, before it, if that needs saying
//   gauge, level            the bar itself, or a slider, and its level, as text or a node;
//                           with no gauge, the entry is its first line alone
//   after                   what goes after the level, if anything
//   className               its variation
//   fill                    makes its details' content
// Returns { nodes, details }: the entry and its details' box, for the list, and the
// details (detailsOf).
function entry(openDetails, { id, icon, name, title, banner = null, beside = [], figure = '', figureClass = '', of = '', gauge = null, level = '', after = [], className = '', fill }) {
    const node = element('div', `factsheet-entry${banner ? ' has-banner' : ''} ${className}`.trim());
    const nameKey = element('button', 'factsheet-name btn-plain', name);
    nameKey.type = 'button';
    nameKey.dataset.focusKey = `details:${id}`;
    nameKey.title = plainText(title);
    const head = element('span', 'icon-name factsheet-entry-name');
    if (banner) node.append(banner);
    else head.append(iconImage(icon));
    head.append(nameKey, ...beside);
    node.append(head, typeof figure === 'string' ? element('span', `factsheet-entry-figure ${figureClass}`.trim(), figure) : figure);
    if (gauge) {
        const line = element('span', 'factsheet-entry-bar');
        if (of) {
            const subject = element('span', 'factsheet-entry-of', of);
            subject.title = plainText(of);
            line.append(subject);
        }
        line.append(gauge, typeof level === 'string' ? element('span', 'factsheet-entry-level', level) : level, ...after);
        node.append(line);
    }
    const details = detailsOf(id, openDetails, fill, shown => {
        nameKey.setAttribute('aria-expanded', String(shown));
        node.classList.toggle('is-open', shown);
    });
    // The name key's own press lands on the entry too.
    node.addEventListener('click', event => {
        const control = event.target.closest('input, button');
        if (!control || control === nameKey) details.toggle();
    });
    return { nodes: [node, details.box], details };
}

// ----------------------------------------------------------------- folding

// Lets a section fold away under its title bar, which a press anywhere on it folds or
// unfolds (unfold.js), but for a treemap's back key: what the bar says at a glance stays.
// A key at the bar's end shows which way it stands, for the keyboard. id: what the sheet
// remembers it by (view.folded). Returns the section.
function foldable(section, id, view) {
    const bar = section.querySelector(':scope > .title-bar');
    const body = element('div', 'factsheet-section-body');
    body.append(...[...section.children].filter(child => child !== bar));
    section.append(body);
    const fold = element('button', 'factsheet-fold btn-plain');
    fold.type = 'button';
    fold.dataset.focusKey = `fold:${id}`;
    fold.setAttribute('aria-label', bar.querySelector('.title-bar-name').textContent.trim());
    bar.classList.add('is-foldable');
    bar.append(fold);
    const show = isOpen => {
        bar.classList.toggle('is-folded', !isOpen);
        fold.setAttribute('aria-expanded', String(isOpen));
        fold.title = isOpen ? 'Fold away' : 'Unfold';
    };
    // At once, as the sheet is made, or for what is about to be shown.
    const set = isOpen => {
        settle(body, isOpen);
        show(isOpen);
    };
    bar.addEventListener('click', event => {
        if (event.target.closest('.btn-nav')) return;
        const isOpen = view.folded.has(id);
        if (isOpen) view.folded.delete(id);
        else view.folded.add(id);
        view.remember();
        show(isOpen);
        // A title that sticks while its section scrolls by under it would be left behind as
        // the section folds, so the sheet goes back to it first.
        const box = section.closest('.tooltip-text, .view-window-body');
        const past = box ? box.getBoundingClientRect().top - section.getBoundingClientRect().top : 0;
        if (!isOpen && past > 0) box.scrollTop -= past;
        unfold(body, isOpen);
    });
    view.folds.set(id, set);
    set(!view.folded.has(id));
    return section;
}

// A list under its title: entries, or gauges that open, each with its details' box after
// it, side by side in as many columns as fit (className).
function listed(title, className, nodes) {
    const list = element('div', className);
    list.append(...nodes);
    return titled(title, list);
}

// ----------------------------------------------------------------- what moves what

// How far all of an effect's fromKey, against none of it, pushes its toKey.
function reachOf(effect) {
    const delta = effect.formula(1) - effect.formula(0);
    return Number.isFinite(delta) ? delta : 0;
}

// How much of all that a policy pushes a key by there is at a level of it, from 0 to 1
// (policyPush, world.js): what it helps comes sooner than what it harms, as their curves go.
function shareOf({ model, bloc }, policyId, key, level) {
    const all = policyPush(bloc, model, policyId, key, 1);
    return all ? Math.min(1, Math.max(0, policyPush(bloc, model, policyId, key, level) / all)) : 0;
}

// One push, as the sheet shows it: the key at its other end, with its name and its icon in
// the bloc (keyName, game-news.js); push, how far all of it goes; its tone, what that means
// for what it pushes, by that one's trend (toneOf); and level, how much of it there is now,
// from 0 to 1, for one that pushes. The output, the one key with no icon, goes by the blocs',
// as it does in the market section.
function pushOf(ctx, key, push, trend, level) {
    const { name, icon } = keyName(ctx.game, ctx.blocKey, key);
    return { key, name, icon: icon ?? kindIcon('bloc'), push, tone: toneOf(push, trend), level };
}

// What more of a key pushes, through the effects that read it (model.js outgoing): the
// stats' pushes, and each group's, summed, for the caller to add to and show (groupPushes).
function pushesFrom(ctx, key) {
    const { model } = ctx;
    const stats = [];
    const groups = new Map();
    (model.outgoing.get(key) || []).forEach(effect => {
        const push = reachOf(effect);
        if (!push) return;
        const stat = model.statById.get(effect.toKey);
        if (stat) stats.push(pushOf(ctx, stat.id, push, stat.trend));
        else groups.set(effect.toKey, (groups.get(effect.toKey) || 0) + push);
    });
    return { stats, groups };
}

// The groups' pushes, those at least as far as least, in the model's order.
function groupPushes(ctx, groups, least = STILL) {
    return ctx.model.groups
        .filter(group => Math.abs(groups.get(group.id) || 0) >= least)
        .map(group => pushOf(ctx, group.id, groups.get(group.id)));
}

// What pushes a stat or a group's approval, through the effects that reach it, by that one's
// trend: the stats and the numbers the engine works out (model.js DERIVED_KEYS), the
// policies, in force or not, and the situations and the events while they last.
function moversOf(ctx, key, trend = 'positive') {
    const { model, bloc } = ctx;
    const pushes = new Map();
    model.effects.filter(effect => effect.toKey === key).forEach(effect => {
        pushes.set(effect.fromKey, (pushes.get(effect.fromKey) ?? 0) + reachOf(effect));
    });
    // An affinity's policy pleases and angers the groups by their ideology as well.
    if (model.groupById.has(key)) model.policies.forEach(({ id }) => pushes.set(id, policyPush(bloc, model, id, key, 1)));
    const isPolicy = from => model.policyById.has(from);
    const passes = from => ['situation', 'event', 'choice'].includes(model.kinds.get(from));
    return [...pushes]
        .filter(([from, push]) => Math.abs(push) >= NOTICEABLE_PUSH && (bloc.values[from] > 0 || !passes(from)))
        .map(([from, push]) => {
            const value = bloc.values[from];
            return pushOf(ctx, from, push, trend, isPolicy(from) ? shareOf(ctx, from, key, value) : Math.min(1, value));
        });
}

// A chip: the icon and name of what is at a push's other end, and an arrow for the way the
// push goes, up or down, doubled when that is far (STRONG_PUSH), in the color of what it
// means: good news, bad news, or neither.
function effectChip({ icon, name, push, tone }) {
    const chip = iconed(icon, element('span', 'factsheet-chip-name', name), `factsheet-chip is-${tone}`);
    chip.append(element('span', '', (push > 0 ? '↑' : '↓').repeat(Math.abs(push) >= STRONG_PUSH ? 2 : 1)));
    return chip;
}

// The lines of what an event does: a line of chips each, with no name, as the icons tell
// money, a stat and a group apart; an empty one is left out.
function effectLines(lines) {
    const node = element('div', 'factsheet-effects');
    lines.forEach(chips => {
        if (!chips.length) return;
        const line = element('p', 'factsheet-effects-line');
        line.append(...chips);
        node.append(line);
    });
    return node;
}

// ----------------------------------------------------------------- flows

// The good news first and the bad news last, so in an arm of a flow the links of a color run
// side by side, and the strongest first in each.
const TONES = ['positive', 'neutrale', 'negative'];
const inOrder = pushes => pushes.slice().sort((a, b) => TONES.indexOf(a.tone) - TONES.indexOf(b.tone) || Math.abs(b.push) - Math.abs(a.push));

// One arm of a flow (flow), on the side "left" or "right" of its hub: a chip a row (chipOf),
// and a link from each to the hub, or from the hub to each, which gather there. A link is as
// thick as its push is strong, in its color, and pulses run down it the way it pushes, as
// bright as there is of it now: its own level, or the flow's (factsheet.css). into: whether
// the arm pushes into the hub, or out of it; label: what it holds, in words, for a screen
// reader. An arm with nothing to show stays empty.
function flowArm(side, { pushes, into = false, label }, chipOf) {
    const arm = element('div', `factsheet-flow-arm is-${side} ${into ? 'is-in' : 'is-out'}`);
    if (!pushes.length) return arm;
    const names = element('div', 'factsheet-flow-names');
    names.setAttribute('role', 'list');
    names.setAttribute('aria-label', label);
    const links = element('div', 'factsheet-flow-links');
    links.setAttribute('aria-hidden', 'true');
    const height = pushes.length * LINK_ROW;
    const svg = appendSvg(links, 'svg', { viewBox: `0 0 ${LINK_WIDTH} ${height}`, preserveAspectRatio: 'none' });
    const gap = Math.min(LINK_GAP, HUB_ROWS / pushes.length) * LINK_ROW;
    const [atName, atHub] = side === 'left' ? [0, LINK_WIDTH] : [LINK_WIDTH, 0];
    inOrder(pushes).forEach((item, index) => {
        const chip = chipOf(item);
        chip.setAttribute('role', 'listitem');
        names.append(chip);
        const ends = [[atName, (index + 0.5) * LINK_ROW], [atHub, height / 2 + (index - (pushes.length - 1) / 2) * gap]];
        const [[fromX, fromY], [toX, toY]] = into ? ends : ends.reverse();
        const path = `M${fromX},${fromY} C${LINK_WIDTH / 2},${fromY} ${LINK_WIDTH / 2},${toY} ${toX},${toY}`;
        const link = appendSvg(svg, 'g', { class: `is-${item.tone}` });
        link.style.setProperty('--index', String(index));
        link.style.setProperty('--push', Math.abs(item.push).toFixed(3));
        if (item.key) link.dataset.key = item.key;
        if (item.level !== undefined) link.style.setProperty('--flow-level', item.level.toFixed(3));
        appendSvg(link, 'path', { d: path });
        appendSvg(link, 'path', { class: 'factsheet-pulse', d: path });
    });
    arm.append(...(side === 'left' ? [names, links] : [links, names]));
    return arm;
}

// What moves something, and what it moves, drawn as Democracy 4 draws its web of causes, so
// no words need to say which is which: its icon in the middle, the hub, and an arm on each
// side (flowArm). level: how much of it there is now, from 0 to 1. The market links' has chips
// of its own (linksFlow).
function flow(icon, level, left, right, { className = '', chipOf = effectChip } = {}) {
    const node = element('div', `factsheet-flow ${className}`.trim());
    node.style.setProperty('--flow-level', String(level));
    node.append(flowArm('left', left, chipOf), iconImage(icon, 'factsheet-flow-hub'), flowArm('right', right, chipOf));
    return node;
}

// The flow of something that only moves others, a policy, a situation or an event: the stats
// it pushes on the left, the groups on the right.
function outflow(icon, level, stats, groups) {
    return flow(icon, level, { pushes: stats, label: 'Stats it moves' }, { pushes: groups, label: 'Groups it moves' });
}

// ----------------------------------------------------------------- government

// The bloc's political capital, with what a turn adds to it, the stances' upkeep and the
// waning taken off; its meter fills toward where it settles at this income
// (capitalTargetOf in world.js). Its tooltip tells what authority does to every cost, and
// what wanes.
function capitalGauge(ctx) {
    const { model, bloc } = ctx;
    const target = capitalTargetOf(bloc, model);
    const upkeep = capitalUpkeepOf(bloc, model);
    const { wane } = model.rules.capital;
    return filledGauge({
        label: 'Capital',
        icon: numberIcon('capital'),
        title: `Political capital, spent on changes, which cost ${percent(costFactorOf(bloc, model))} of their price at this authority`
            + (upkeep ? `; the stances take ${amountFormat.format(upkeep)} a turn` : '')
            + (target === null ? '' : `. Left unspent, ${percent(wane)} of it wanes each turn, so it settles at ${amountFormat.format(target)} at this income: the more legitimacy, the higher`),
        fill: {
            value: amountFormat.format(bloc.capital),
            change: ctx.isPreview ? '' : signedFormat.format(capitalChangeOf(bloc, model)),
            level: bloc.capital > 0 ? bloc.capital / (target ?? bloc.capital) : 0,
            history: ctx.past('capital'), trend: trendOf(ctx.past('capital'))
        }
    });
}

// The bloc's reserves, or once they run below zero its debt, in red, with what the budget
// adds or takes a turn; its meter is the debt's share of its limit, where the government
// defaults, and falls (world.js). Its sparkline runs through both.
function reservesGauge(ctx) {
    const { model, bloc } = ctx;
    const inDebt = bloc.reserves < 0;
    const { balance } = budgetOf(bloc, model);
    const { figure, unit } = ctx.moneyParts(Math.abs(bloc.reserves));
    const limit = `${ctx.money(debtLimitOf(bloc, model))}, ${percent(model.rules.budget.debtLimit)} of a year's output`;
    return filledGauge({
        label: inDebt ? 'Debt' : 'Reserves',
        icon: numberIcon('reserves'),
        title: inDebt
            ? `${percent(bloc.values.debt)} of the debt limit, ${limit}: there the government defaults, and falls`
            : `Money in hand. Below zero it is debt, and at ${limit}, the government defaults, and falls`,
        fill: {
            value: figure, unit,
            change: ctx.moves(balance, ctx.moneyParts(balance, true).figure),
            level: bloc.values.debt, state: inDebt ? 'negative' : '',
            history: ctx.past('reserves'), trend: trendOf(ctx.past('reserves'))
        }
    });
}

// The government at a glance, under the bloc's name and its regime, which a preview leaves to
// its popup's title (sheetTitle): its numbers in gauges, then its coalition and, where there
// are elections, the next one, with the vote it would get now; and once it has fallen, how. A
// new game starts from the turn key (turn.js), or from the play key of a bloc's POI popup
// (pois.js).
function governmentSection(ctx) {
    const { model, world, bloc } = ctx;
    const { values } = bloc;
    const { majority } = model.rules.government;
    const regime = model.regimeById.get(bloc.regime);
    const fallen = ctx.isPlayer && world.over;
    const votes = Boolean(regime?.elections);
    const short = votes && values.popularity < majority;
    const facts = [];
    if (fallen) facts.push({ name: 'Fallen', text: describeFall(ctx.game), className: 'is-negative' });
    facts.push({ name: 'Coalition', text: bloc.government.map(ctx.mark).join(', ') });
    if (votes && !fallen) {
        // A bloc not played is as a game with it starts, before its first turn.
        const left = regime.elections - ((ctx.isPlayer ? world.turn : 0) % regime.elections);
        const vote = ctx.isPreview ? '' : `: ${formatVote(values.popularity)} of the vote, ${percent(majority)} needed`;
        facts.push({ name: 'Election', text: `in ${plural(left, 'turn')}${vote}`, className: short ? 'is-negative' : '' });
    }
    const title = ctx.isPreview ? null : { text: ctx.blocName, icon: kindIcon('bloc'), info: regimeMark(model, bloc.regime), isTitle: true };
    return [titled(title, gaugeRow([
        capitalGauge(ctx),
        reservesGauge(ctx),
        filledGauge({
            label: 'Legitimacy',
            icon: numberIcon('legitimacy'),
            title: 'How firmly the coalition holds power: its share of all clout and its own approval',
            fill: { value: percent(values.legitimacy), level: values.legitimacy, ...ctx.moving('legitimacy') }
        }),
        filledGauge({
            label: 'Popularity',
            icon: numberIcon('popularity'),
            title: 'Every group\'s approval, weighted by clout; the vote, where there are elections',
            fill: { value: votes ? formatVote(values.popularity) : percent(values.popularity), level: values.popularity, state: short ? 'negative' : '', ...ctx.moving('popularity') }
        })
    ]), factLine(facts))];
}

// ----------------------------------------------------------------- stats

// What having more of a stat is, in words, by its nature (natureOf, numbers.js).
const NATURE_NOTES = {
    positive: 'The higher, the better.',
    negative: 'The higher, the worse.',
    neutrale: 'Neither good nor bad in itself.'
};

// What a stat does on its own (stats.json creep, world.js), for its tooltip.
function creepNote(stat) {
    if (!stat.creep) return '';
    return `Left alone, it ${stat.creep > 0 ? 'rises' : 'falls'} a little every turn.`;
}

// The values of the bloc played as they would stand AHEAD_TURNS on, as things stand
// (forecast, world.js); null once its government has fallen. Kept for as long as its world is
// the one played, as a sheet renders anew for the market's sake too.
const ahead = new WeakMap();
function valuesAhead({ model, world }) {
    if (world.over) return null;
    if (!ahead.has(world)) ahead.set(world, forecast(world, model, AHEAD_TURNS).bloc.values);
    return ahead.get(world);
}

// Where a value of the bloc played is heading (valuesAhead), as its gauge shows it (gauges.js
// heading), by what more of it means (trend); null for one heading nowhere, and for any other
// bloc, which stands still.
function headingOf(ctx, id, trend) {
    const later = ctx.isPlayer && !ctx.isPreview ? valuesAhead(ctx) : null;
    const way = later ? later[id] - ctx.bloc.values[id] : 0;
    return Math.abs(way) < HEADING ? null : { value: percent(later[id]), level: later[id], tone: toneOf(way, trend) };
}
const headingNote = heading => (heading ? `As things stand, it is heading for ${heading.value} in ${plural(AHEAD_TURNS, 'turn')}.` : '');

// What a press on a stat's gauge opens, or on a part of the affinities' strip: what it is,
// what there is to know about it (notes), what moves it, and what it moves. trend: what more
// of it means (toneOf).
function statDetails(ctx, id, { desc, notes, trend }) {
    const { stats, groups } = pushesFrom(ctx, id);
    return [
        element('p', 'factsheet-details-label', ctx.marks(desc)),
        element('p', 'factsheet-details-change', notes),
        flow(
            keyName(ctx.game, ctx.blocKey, id).icon, ctx.bloc.values[id],
            { pushes: moversOf(ctx, id, trend), into: true, label: 'Moved by' },
            { pushes: [...stats, ...groupPushes(ctx, groups, NOTICEABLE_PUSH)], label: 'Moves' }
        )
    ];
}

// The bloc's stats, in the model's order, in gauges, and in the title bar how many of them
// got better last turn, and worse: the value, how far it moved last turn, in the color of
// what that means for the stat, and its past; the meter is green for a stat where more is
// better and red where more is worse, and has a mark where the stat of the bloc played is
// heading (headingOf), unless it is heading nowhere. A press on one opens what it is, what
// moves it, and what it moves. The affinities have a section of their own.
function statsSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const stats = model.stats.filter(stat => !model.affinities.includes(stat.id));
    const tones = ctx.isPlayer && !ctx.isPreview ? stats.map(stat => toneOf(lastMove(stat.id), stat.trend)) : [];
    const info = [
        counted(tones.filter(tone => tone === 'positive').length, 'better', 'is-positive'),
        counted(tones.filter(tone => tone === 'negative').length, 'worse', 'is-negative')
    ];
    return [listed({ text: 'Stats', icon: kindIcon('stat'), info }, 'factsheet-gauges', stats.flatMap(stat => {
        const value = bloc.values[stat.id];
        const heading = headingOf(ctx, stat.id, stat.trend);
        const notes = [NATURE_NOTES[natureOf(stat)], creepNote(stat), headingNote(heading)].filter(Boolean).join(' ');
        const { node, fill } = createGauge({
            label: stat.name,
            icon: kindIcon('stat'),
            title: `${plainText(ctx.marks(stat.desc))} ${notes}`,
            does: 'Opens what moves it',
            press: () => details.toggle()
        });
        fill({ value: percent(value), level: value, nature: natureOf(stat), heading, ...ctx.moving(stat.id, stat.trend) });
        node.dataset.focusKey = `details:${stat.id}`;
        const details = detailsOf(stat.id, openDetails, () => statDetails(ctx, stat.id, { desc: stat.desc, notes, trend: stat.trend }), shown => {
            node.setAttribute('aria-expanded', String(shown));
            node.classList.toggle('is-open', shown);
        });
        return [node, details.box];
    }))];
}

// ----------------------------------------------------------------- affinities

// What the undecided are (the derived key neutrality, model.js), in words, as the data files
// say it of each affinity.
const NEUTRALITY_DESC = 'The people no movement has won over. A movement that grows wins them over first; once none are left, it only grows at the others\' expense.';

// The parts of the affinities' strip, from one end to the other: the first affinity of each
// opposed pair, in their order (rules.json ideology pairs), the undecided, then the others the
// other way round, so each stands across from its opposite.
function splitOrder({ rules }) {
    const { pairs } = rules.ideology;
    return [...pairs.map(([one]) => one), 'neutrality', ...pairs.map(([, other]) => other).reverse()];
}

// How the bloc's people split between the affinities and the undecided, in a strip
// (stripPart): each affinity's part is the deeper the closer its zealots are to rising, and
// red once they are about to, or have. A press on a part opens its gauge, as a stat's, then
// what it is, what moves it, and what it moves. The title bar says which one leads.
function affinitiesSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const strip = element('div', 'factsheet-strip');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'How the people split');
    const boxes = splitOrder(model).map(id => {
        const { name, icon } = keyName(ctx.game, ctx.blocKey, id);
        const value = bloc.values[id];
        const zealots = model.situations.find(situation => situation.key === id && situation.rises && !situation.good);
        const heading = headingOf(ctx, id, 'neutral');
        const desc = model.statById.get(id)?.desc ?? NEUTRALITY_DESC;
        const notes = [
            NATURE_NOTES.neutrale,
            zealots ? `Past ${percent(zealots.line)}, its zealots rise: ${ctx.mark(zealots.id)}.` : '',
            headingNote(heading)
        ].filter(Boolean).join(' ');
        const part = stripPart(key('btn-plain', `details:${id}`, () => details.toggle()), icon, {
            share: value,
            depth: zealots ? Math.min(1, value / zealots.line) : 0,
            tone: zealots && value >= zealots.ends ? 'negative' : '',
            title: `${name}: ${percent(value)}. ${plainText(ctx.marks(desc))} ${plainText(notes)}`
        });
        part.setAttribute('aria-label', `${name}: ${percent(value)}. Opens what moves it`);
        strip.append(part);
        const details = detailsOf(id, openDetails, () => [
            gaugeRow([filledGauge({ label: name, icon, fill: { value: percent(value), level: value, nature: 'neutrale', heading, ...ctx.moving(id, 'neutral') } })]),
            ...statDetails(ctx, id, { desc, notes, trend: 'neutral' })
        ], shown => {
            part.setAttribute('aria-expanded', String(shown));
            part.classList.toggle('is-open', shown);
        });
        return details.box;
    });
    const [leader] = model.affinities.slice().sort((a, b) => bloc.values[b] - bloc.values[a]);
    const info = `${ctx.mark(leader)} lead with ${percent(bloc.values[leader])}`;
    return [titled({ text: 'Affinities', icon: kindIcon('affinity'), info }, strip, ...boxes)];
}

// ----------------------------------------------------------------- situations and events

// What a situation watches, in a sheet's words: its key's name with its icon, which for a
// group is its approval, and for an affinity its movement's share of the people.
function watchedName(ctx, key) {
    if (ctx.model.groupById.has(key)) return `${ctx.mark(key)} approval`;
    return ctx.model.affinities.includes(key) ? `the share of the ${ctx.mark(key)}` : ctx.mark(key);
}

// What a group's revolt is, and how likely: its chance this turn (risk, revoltChance in
// world.js), or while it has none, the approval below which it can break out; worded as an
// affinity's zealots are (affinitiesSection).
function revoltLine({ model }, group, risk) {
    return risk > 0
        ? `They may revolt: ${revoltMark(model, group.id)}, ${amountFormat.format(risk * 100)}% a turn.`
        : `Below ${percent(model.rules.revolt.below)} approval, they can revolt: ${revoltMark(model, group.id)}.`;
}

// How likely a situation is to bring the government down, in its details: its revolution,
// at its chance while it lasts (world.js situationsOf), as an affinity's zealots can rise;
// and for one that watches a group's approval fall, that group's revolt (revoltLine), as the
// interest groups' section has it. Null for neither.
function dangerLine(ctx, entry) {
    const { model, bloc } = ctx;
    const { situation, active, chance } = entry;
    const parts = [];
    if (situation.revolution) {
        parts.push(active
            ? { text: `Revolution: ${amountFormat.format(chance * 100)}% a turn while it lasts.`, className: chance > 0 ? 'is-negative' : '' }
            : { text: 'Once it begins, it can overthrow the government.' });
    }
    const group = situation.rises ? null : model.groupById.get(situation.key);
    if (group) {
        const risk = revoltChance(bloc, model, group.id);
        parts.push({ text: revoltLine(ctx, group, risk), className: risk > 0 ? 'is-negative' : '' });
    }
    if (!parts.length) return null;
    const line = element('p', 'factsheet-details-change');
    parts.forEach((part, index) => {
        if (index) line.append(' ');
        line.append(element('span', part.className ?? '', part.text));
    });
    return line;
}

// The situations the bloc is in, and those near their lines (world.js situationsOf), each an
// entry: the key that sets it off, where that stands, in a bar with a mark at the line where
// the situation begins, and how it stands: active, easing (back inside its lines, close to
// ending), or looming, or in reach for a good one (close to beginning); a bad one in force,
// active or easing, has a red warning before it (has-warning). It opens what it is, where it
// begins and ends, how likely it is to bring the government down (dangerLine), and what it
// moves. The bad ones the bloc is in come first, then the good ones, then the ones near;
// the title bar counts each.
function situationsSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const rank = item => (item.active ? (item.situation.good ? 1 : 0) : 2);
    const items = situationsOf(bloc, model).filter(item => item.active || item.near).sort((a, b) => rank(a) - rank(b));
    const count = (active, good) => items.filter(item => item.active === active && Boolean(item.situation.good) === good).length;
    const info = [
        counted(count(true, false), 'active', 'is-negative'),
        counted(count(true, true), 'good', 'is-positive'),
        counted(count(false, false), 'looming'),
        counted(count(false, true), 'in reach')
    ];
    const nodes = items.flatMap(item => {
        const { situation, active, level, near } = item;
        const what = watchedName(ctx, situation.key);
        const tone = active && !near ? (situation.good ? 'positive' : 'negative') : 'neutrale';
        const [rises, falls] = situation.rises ? ['above', 'below'] : ['below', 'above'];
        return entry(openDetails, {
            id: situation.id,
            icon: kindIcon('situation'),
            name: situation.name,
            title: 'What it is, where it begins and ends, and what it moves',
            figure: active ? (near ? 'Easing' : 'Active') : (situation.good ? 'In reach' : 'Looming'),
            figureClass: `is-${tone}${active && !situation.good ? ' has-warning' : ''}`,
            of: model.affinities.includes(situation.key) ? ctx.mark(situation.key) : what,
            gauge: ctx.isPreview ? null : bar(level, { tone, mark: situation.line }),
            level: percent(level),
            fill: () => {
                const { stats, groups } = pushesFrom(ctx, situation.id);
                const danger = dangerLine(ctx, item);
                return [
                    element('p', 'factsheet-details-label', ctx.marks(situation.desc)),
                    element('p', 'factsheet-details-change', active
                        ? `Began once ${what} went ${rises} ${percent(situation.line)}; it ends once it is back ${falls} ${percent(situation.ends)}.`
                        : `Begins once ${what} goes ${rises} ${percent(situation.line)}; it stands at ${percent(level)}.`),
                    ...(danger ? [danger] : []),
                    outflow(kindIcon('situation'), bloc.values[situation.id], stats, groupPushes(ctx, groups))
                ];
            }
        }).nodes;
    });
    if (!nodes.length) nodes.push(element('p', 'factsheet-empty', 'None for now'));
    return [listed({ text: 'Situations', icon: kindIcon('situation'), info }, 'factsheet-entries', nodes)];
}

// The events the bloc still feels (world.js), until what they do has faded: each event, and
// each option chosen in a dilemma, the one with the most left first, an entry with what it
// is (an event, a dilemma, or the dilemma an option was chosen in), how much of it is left,
// and the turns it has to go; it opens what it is and what it moves. One that pushes nothing
// has nothing to show, and the section is left out while nothing is felt.
function eventsSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const felt = [...model.fades.keys()]
        .filter(key => bloc.values[key] > 0 && model.outgoing.has(key))
        .map(key => ({ item: model.eventById.get(key) ?? model.choiceById.get(key), left: bloc.values[key] }))
        .sort((a, b) => b.left - a.left);
    if (!felt.length) return [];
    return [listed({ text: 'Events', icon: kindIcon('event'), info: `${felt.length} still felt` }, 'factsheet-entries', felt.flatMap(({ item, left }) => {
        const turns = Math.max(1, Math.round(left * item.lasts));
        return entry(openDetails, {
            id: item.id,
            icon: kindIcon('event'),
            name: item.name,
            title: 'What it is, and what it moves while it fades',
            figure: `${plural(turns, 'turn')} left`,
            figureClass: item.good ? 'is-positive' : '',
            // A choice knows its dilemma (model.js); an event has its options, if it is one.
            of: item.event ? ctx.mark(item.event) : item.options.length ? 'Dilemma' : 'Event',
            gauge: bar(left, { tone: item.good ? 'positive' : '' }),
            level: percent(left),
            fill: () => {
                const { stats, groups } = pushesFrom(ctx, item.id);
                return [
                    element('p', 'factsheet-details-label', ctx.marks(item.desc)),
                    element('p', 'factsheet-details-change', `At ${percent(left)} of its strength, it fades over ${plural(item.lasts, 'turn')}: ${plural(turns, 'turn')} to go.`),
                    outflow(kindIcon('event'), left, stats, groupPushes(ctx, groups))
                ];
            }
        }).nodes;
    }))];
}

// ----------------------------------------------------------------- interest groups

// What the government can do to a group (world.js setStance), as its keys' labels.
const STANCES = { bolster: 'Bolster', suppress: 'Suppress' };

// While a group's key is pointed at, or has the focus from the keyboard, its entry's figure
// makes way for what a press would bring (parts, each { text, className }), as a policy's
// follows its slider, and the key makes ready for it (is-aimed, factsheet.css). The key just
// pressed rests first (PRESS_REST_MS), as what undoes a move would read as what the move has
// done.
function foretell(button, figure, parts) {
    const own = [...figure.childNodes];
    let isResting = button.classList.contains('is-enacted');
    if (isResting) setTimeout(() => { isResting = false; }, PRESS_REST_MS);
    const tell = () => {
        if (isResting) return;
        button.classList.toggle('is-aimed', !button.hasAttribute('aria-disabled'));
        figure.replaceChildren(...parts().flatMap(({ text, className }, index) => [...(index ? ['·'] : []), element('span', className, text)]));
    };
    const leave = () => {
        button.classList.remove('is-aimed');
        figure.replaceChildren(...own);
    };
    button.addEventListener('pointerenter', tell);
    button.addEventListener('pointerleave', leave);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) tell(); });
    button.addEventListener('blur', leave);
}

// A key that makes a move on a group, lit while what it stands for is so (isOn). It has no
// words: label names it for a screen reader, title says what a press does, and brings, what
// the entry's figure tells of that (foretell). One the engine would refuse now (error, one of
// ERRORS) is dimmed, but a press on it still says why; it tells what it would bring only while
// nothing but the capital is missing. The one just pressed shows that it was, in the render
// that follows (view.enacted).
function moveKey(ctx, view, figure, className, { id, label, title, isOn, error, move, brings }) {
    const button = key(`${className} btn-plain`, id, () => {
        const refused = move();
        if (refused) refuse(ctx, refused);
        else view.enacted = id;
    });
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(isOn));
    if (error) button.setAttribute('aria-disabled', 'true');
    button.title = plainText(error ? `${title}\n${errorText(error)}` : title);
    button.classList.toggle('is-enacted', view.enacted === id);
    if (!error || error === 'capital') foretell(button, figure, brings);
    return button;
}

// A group's banner: its symbol on a cloth, as on a regime's icon, where that stands for who
// holds power, so it is raised while the group is in the coalition. With controls, it is the
// key that brings the group in, or takes it out, and tells the legitimacy that would leave
// and what it costs in political capital.
function groupBanner(ctx, view, figure, group, { tier, isInside }) {
    const { model, bloc } = ctx;
    const className = `factsheet-banner${isInside ? ' is-raised' : ''}`;
    const symbol = iconImage(groupIcon(group.id));
    if (!ctx.controls) {
        const banner = element('span', className);
        banner.title = isInside ? 'In the coalition' : '';
        symbol.alt = banner.title;
        banner.append(symbol);
        return banner;
    }
    const ids = isInside ? bloc.government.filter(id => id !== group.id) : [...bloc.government, group.id];
    const cost = governmentChangeCost(bloc, model, ids);
    const legitimacy = coalitionLegitimacy(bloc, model, ids);
    const isShort = cost > bloc.capital;
    const button = moveKey(ctx, view, figure, className, {
        id: `group:${group.id}`,
        label: `${ctx.name(group.id)} in the coalition`,
        title: `${isInside ? 'Out of' : 'Into'} the coalition, for ${amountFormat.format(cost)} capital: legitimacy would be ${percent(legitimacy)}`,
        isOn: isInside,
        error: !ids.length ? 'groups' : !isInside && tier === 'marginal' ? 'marginal' : isShort ? 'capital' : null,
        move: () => applyGovernment(ids),
        brings: () => [
            { text: `${iconMark(numberIcon('legitimacy'))}\u00a0${percent(legitimacy)}`, className: changeClass(legitimacy - bloc.values.legitimacy) },
            { text: capitalAmount(cost), className: isShort ? 'is-negative' : '' }
        ]
    });
    button.append(symbol);
    return button;
}

// The keys of the government's stance toward a group, which share one frame: one bolsters it,
// the other suppresses it, never a partner in the coalition, and a press on the one in force
// lets it go. Each tells the clout the group would have, and what the political capital a turn
// brings would gain or lose.
function stanceKeys(ctx, view, figure, group, { share, isInside }) {
    const { model, bloc } = ctx;
    const keys = element('span', 'factsheet-stance');
    keys.setAttribute('role', 'group');
    keys.setAttribute('aria-label', `Stance toward ${ctx.name(group.id)}`);
    const upkeep = capitalUpkeepOf(bloc, model);
    Object.entries(model.rules.stances).forEach(([stance, rule]) => {
        const isOn = bloc.stances?.[group.id] === stance;
        const next = isOn ? null : stance;
        const after = { ...bloc, stances: { ...bloc.stances, [group.id]: next } };
        const upkeepAfter = capitalUpkeepOf(after, model);
        const isShort = !isOn && upkeepAfter > bloc.capital;
        keys.append(moveKey(ctx, view, figure, `factsheet-stance-key is-${stance}`, {
            id: `stance:${group.id}:${stance}`,
            label: STANCES[stance],
            title: isOn
                ? `${STANCES[stance]}: takes ${amountFormat.format(rule.upkeep)} capital a turn. Press to let it go`
                : `${STANCES[stance]}: clout ×${rule.clout}, approval ${rule.approval >= 0 ? 'up' : 'down'}, for ${amountFormat.format(rule.upkeep)} capital a turn`,
            isOn,
            error: stance === 'suppress' && isInside ? 'coalition' : isShort ? 'capital' : null,
            move: () => applyStance(group.id, next),
            brings: () => {
                const clout = cloutShares(after, model).get(group.id);
                return [
                    { text: `${percent(clout)} clout`, className: changeClass(clout - share) },
                    { text: `${signedFormat.format(upkeep - upkeepAfter)}\u00a0${CAPITAL}`, className: isShort ? 'is-negative' : '' }
                ];
            }
        }));
    });
    return keys;
}

// How a group stands in the bloc: its share of all clout, and its tier; its approval, its
// mood, and the mood's tone, "negative" for the first (angry) and "positive" for the last two
// (happy, loyal); its chance of a revolt this turn, as a number and as text; whether it is in
// the coalition; and the affinity it leans toward, if any.
function groupStanding(ctx, group, share) {
    const { model, bloc } = ctx;
    const { moods } = model.rules;
    const approval = bloc.values[group.id];
    const mood = moodOf(approval, model);
    const rank = moods.findIndex(item => item.name === mood);
    const risk = revoltChance(bloc, model, group.id);
    const [affinity, pull] = model.affinities
        .map(id => [id, ideologyOf(bloc, model, group.id, id)])
        .sort((a, b) => b[1] - a[1])[0];
    return {
        share, tier: cloutTier(share, model),
        approval, mood, tone: rank === 0 ? 'negative' : rank >= moods.length - 2 ? 'positive' : '',
        risk, chance: `${amountFormat.format(risk * 100)}%`,
        isInside: bloc.government.includes(group.id),
        leaning: pull >= LEANING ? affinity : null
    };
}

// What a press on a group opens: who they are, how they stand, and what moves their approval.
function groupDetails(ctx, group, { approval, mood, tier, risk, isInside, leaning }) {
    const movers = moversOf(ctx, group.id);
    return [
        element('p', 'factsheet-details-label', ctx.marks(group.desc)),
        element('p', 'factsheet-details-change', [
            `${mood}, with ${tier} clout${isInside ? ', in the coalition' : ''}.`,
            leaning ? `Leans toward the ${ctx.mark(leaning)}.` : '',
            revoltLine(ctx, group, risk)
        ].filter(Boolean).join(' ')),
        // What pleases them on the left, and what angers them on the right.
        flow(
            groupIcon(group.id), approval,
            { pushes: movers.filter(item => item.push > 0), into: true, label: 'Raised by' },
            { pushes: movers.filter(item => item.push < 0), into: true, label: 'Lowered by' }
        )
    ];
}

// A group as an entry, by its banner: its clout, and its approval in a bar, in its mood's
// tone; in place of the word for the bar, the chance of its revolt, in red, while there is
// one. The coalition's names are in the brighter text color. With controls, it ends on the
// keys of the government's stance toward it.
function groupEntry(ctx, view, group, standing) {
    const { share, approval, tone, risk, chance, isInside, leaning } = standing;
    const beside = [];
    if (leaning) {
        const image = iconImage(affinityIcon(leaning), 'factsheet-leaning');
        image.title = `Leans toward the ${plainText(ctx.mark(leaning))}`;
        image.alt = image.title;
        beside.push(image);
    }
    const figure = element('span', 'factsheet-entry-figure', `${percent(share)} clout`);
    const after = [];
    const past = ctx.past(group.id);
    if (past.length > 1) {
        const holder = element('span', 'factsheet-entry-spark');
        const trend = trendOf(past);
        updateSparkline(createSparkline(holder), past, trend === 'neutrale' ? null : trend === 'positive');
        after.push(holder);
    }
    if (ctx.controls) after.push(stanceKeys(ctx, view, figure, group, standing));
    return entry(view.openDetails, {
        id: group.id,
        banner: groupBanner(ctx, view, figure, group, standing),
        name: ctx.name(group.id),
        title: ctx.marks(group.desc),
        beside,
        figure,
        of: risk > 0 ? `Revolt ${chance}` : 'Approval',
        gauge: bar(approval, { tone }),
        level: percent(approval),
        after,
        className: [isInside ? '' : 'is-dimmed', risk > 0 ? 'is-danger' : ''].filter(Boolean).join(' '),
        fill: () => groupDetails(ctx, group, standing)
    }).nodes;
}

// The interest groups, by clout, each an entry (groupEntry). The title bar sums up how many
// may revolt, and the share of all clout the coalition holds, after a raised banner, as those
// of the groups in it.
function groupsSection(ctx, view) {
    const { model, bloc } = ctx;
    const shares = cloutShares(bloc, model);
    const standings = model.groups
        .map(group => [group, groupStanding(ctx, group, shares.get(group.id))])
        .sort(([, a], [, b]) => b.share - a.share);
    const held = standings.reduce((sum, [, standing]) => sum + (standing.isInside ? standing.share : 0), 0);
    const info = [
        counted(standings.filter(([, standing]) => standing.risk > 0).length, 'may revolt', 'is-negative'),
        { text: `coalition ${percent(held)} of clout`, className: 'has-banner' }
    ];
    const node = listed({ text: 'Interest groups', icon: kindIcon('group'), info }, 'factsheet-entries', standings.flatMap(([group, standing]) => groupEntry(ctx, view, group, standing)));
    if (ctx.controls) node.append(noteLine(ctx));
    return [node];
}

// ----------------------------------------------------------------- policies

// What more of a policy moves, as a flow, at a level of it: the stats its effects push, an
// affinity's support among them; and the groups it pleases or angers, through its effects
// and, for an affinity's policy, their ideology (policyPush, world.js).
function policyFlow(ctx, policy, level) {
    const { model, bloc } = ctx;
    const { stats } = pushesFrom(ctx, policy.id);
    const groups = new Map(model.groups.map(({ id }) => [id, policyPush(bloc, model, policy.id, id, 1)]));
    const node = outflow(kindIcon('policy'), level, stats, groupPushes(ctx, groups, NOTICEABLE_PUSH));
    lightPolicy(ctx, policy, node, level);
    return node;
}

// Lights a policy's flow as it is at a level of it: each link as much as there is of its push
// by then (shareOf), so what the policy helps lights up first, and what it harms later on.
function lightPolicy(ctx, policy, node, level) {
    node.querySelectorAll('[data-key]').forEach(link => {
        link.style.setProperty('--flow-level', shareOf(ctx, policy.id, link.dataset.key, level).toFixed(3));
    });
}

// A policy's steps (rules.json laws steps) as a gradient along its bar, in the color rest, cut
// in the color cut where one ends and the next begins.
function stepCuts(model, rest, cut) {
    const cuts = model.rules.laws.steps.slice(0, -1).map(top => {
        const at = `${top * 100}%`;
        return ` calc(${at} - 1px), ${cut} calc(${at} - 1px) calc(${at} + 1px), ${rest} calc(${at} + 1px)`;
    });
    return `linear-gradient(to right, ${rest} 0${cuts.join('')} 100%)`;
}

// The colors of a policy's slider past its level, step by step, as a gradient along it: plain
// in the step it is in, where it moves freely, and in any other tinted by how a vote to enter
// it would go now, in green where it would pass and in red where it would fail, the deeper
// the surer.
function votesTrack({ model, bloc }, policy) {
    const { steps } = model.rules.laws;
    const now = stepOf(bloc.values[policy.id], model);
    const colors = steps.map((top, index) => {
        const lead = index + 1 === now || !policy.turns ? 0 : lawPassChance(bloc, model, policy.id, top) * 2 - 1;
        const color = `color-mix(in srgb, var(--clr-${lead < 0 ? 'negative' : 'positive'}) ${Math.round(Math.abs(lead) * VOTE_TINT)}%, var(--clr-border))`;
        return `${color} ${(steps[index - 1] ?? 0) * 100}% ${top * 100}%`;
    });
    return `linear-gradient(to right, ${colors.join(', ')})`;
}

// The same in words, a line for each step, for the slider's tooltip.
function votesText({ model, bloc }, policy) {
    const { steps } = model.rules.laws;
    const now = stepOf(bloc.values[policy.id], model);
    return steps.map((top, index) => {
        const name = stepName(model, policy.id, top) || `Up to ${percent(top)}`;
        if (index + 1 === now) return `${name}: in force`;
        return policy.turns ? `${name}: ${percent(lawPassChance(bloc, model, policy.id, top))} to pass` : name;
    }).join('\n');
}

// The vote on a law moving a policy to a level, as it would go now (lawVote, world.js): all of
// its weight in a strip (stripPart), the groups for the law first, in green, and the ones
// against it last, in red, the deeper the surer, with a mark in the middle (factsheet.css).
// Its words are in its tooltips, and in its label for a screen reader.
function voteStrip(ctx, policy, level) {
    const { model, bloc } = ctx;
    const strip = element('div', 'factsheet-strip has-middle');
    const sides = { positive: ['For it', []], neutrale: ['Undecided', []], negative: ['Against it', []] };
    lawVote(bloc, model, policy.id, level).votes.sort((a, b) => b.stance - a.stance).forEach(({ id, weight, stance }) => {
        const lead = stance - 0.5;
        const tone = Math.abs(lead) < UNDECIDED ? 'neutrale' : lead > 0 ? 'positive' : 'negative';
        const [side, names] = sides[tone];
        names.push(ctx.name(id));
        strip.append(stripPart(element('span'), groupIcon(id), {
            share: weight,
            depth: Math.abs(lead * 2),
            tone,
            title: `${ctx.name(id)}: ${side.toLowerCase()}, with ${percent(weight)} of the vote`
        }));
    });
    strip.setAttribute('role', 'img');
    strip.setAttribute('aria-label', Object.values(sides).filter(([, names]) => names.length).map(([side, names]) => `${side}: ${names.join(', ')}.`).join(' '));
    return strip;
}

// What changing a policy costs and brings, as parts of a line ({ text, className }): with
// a law on its way, that law; with the slider moved (target, from 0 to 1), the move to it:
// whether it is done at once or is a law (its turns and its chance), its capital, and what it
// does to the balance a turn; otherwise what it takes to move it.
function changeParts(ctx, policy, target) {
    const { model, bloc } = ctx;
    const level = bloc.values[policy.id];
    const law = bloc.laws.find(entry => entry.policyId === policy.id);
    if (law) {
        return [{ text: `${lawText(model, law)} is on its way: ${plural(law.turnsLeft, 'turn')} left, ${percent(lawPassChance(bloc, model, policy.id, law.level))} to pass.` }];
    }
    const takes = `a law over ${plural(policy.turns, 'turn')}`;
    if (target === null || Math.abs(target - level) < STILL) {
        if (!policy.turns) return [{ text: 'It moves at once.' }];
        if (!level) return [{ text: `Bringing it in takes ${takes}, for ${capitalAmount(policyChangeCost(bloc, model, policy.id, 1).capital)}.` }];
        return [{ text: `It moves at once within ${stepName(model, policy.id, level) || 'its step'}; any other step takes ${takes}.` }];
    }
    const change = policyChangeCost(bloc, model, policy.id, target);
    const affordable = change.capital <= bloc.capital;
    const { balance } = budgetOf(bloc, model);
    const money = budgetOf({ ...bloc, values: { ...bloc.values, [policy.id]: target } }, model).balance - balance;
    const step = stepName(model, policy.id, target);
    const parts = [{ text: target ? `To ${percent(target)}${step ? `, ${step}` : ''}: ` : 'Ending it: ' }];
    if (change.law) {
        const chance = lawPassChance(bloc, model, policy.id, target);
        parts.push({ text: `${takes}, ` }, { text: `${percent(chance)} to pass`, className: chance < 0.5 ? 'is-negative' : 'is-positive' }, { text: ', ' });
    } else {
        parts.push({ text: 'at once, ' });
    }
    parts.push({ text: capitalAmount(change.capital), className: affordable ? '' : 'is-negative' });
    if (Math.abs(money) >= 0.05) parts.push({ text: ', ' }, { text: `${ctx.money(money, true)} a turn`, className: money > 0 ? 'is-positive' : 'is-negative' });
    parts.push({ text: affordable ? '.' : `; not enough ${CAPITAL}.`, className: affordable ? '' : 'is-negative' });
    return parts;
}

// The color of the money a policy or a line of the budget earns, or spends.
const moneyClass = amount => (!amount ? 'is-dimmed' : amount > 0 ? 'is-positive' : 'is-negative');

// The policies, each an entry: the name of the step it is in after its own, its level in a
// bar, cut at its steps (stepCuts), and the money it earns or spends a turn; while a law on
// it is on its way, the turns left to its vote before the bar. With controls, the bar is a
// slider, tinted by how the votes would go (votesTrack), and an enact key enacts what it is
// set to, and a move of the slider opens the details: what the policy is, what the change
// costs and brings, how the groups would vote on it, if it takes a law (voteStrip), and what
// more of it moves (policyFlow), which grows stronger and weaker with the slider. The key
// stamps as it enacts (factsheet.css), which the one that takes its place in the render that
// follows shows (view.enacted). A bloc not played shows the ones in force alone. The title
// bar counts the ones in force, and the laws on their way.
function policiesSection(ctx, view) {
    const { model, bloc } = ctx;
    const amounts = new Map(budgetOf(bloc, model).lines.map(line => [line.key, line.amount]));
    const nodes = model.policies.filter(policy => ctx.isPlayer || bloc.values[policy.id]).flatMap(policy => {
        const level = bloc.values[policy.id];
        const law = bloc.laws.find(item => item.policyId === policy.id);
        const shown = law ? law.level : level;
        const amount = amounts.get(policy.id) ?? 0;
        const levelText = element('span', 'factsheet-entry-level', percent(shown));
        const stepText = element('span', 'factsheet-step', stepName(model, policy.id, shown));
        const changeLine = element('p', 'factsheet-details-change');
        const voteHost = element('div');
        // What the change to target takes, and the vote on it, or on the law on its way; no
        // vote where it takes none. As a vote comes or goes, the details open already ease to
        // the height that leaves them.
        const showChange = target => {
            changeLine.replaceChildren(...changeParts(ctx, policy, target)
                .flatMap(part => (part.className ? [element('span', part.className, part.text)] : iconText(part.text))));
            const voted = law ? law.level : target !== null && policyChangeCost(bloc, model, policy.id, target).law ? target : null;
            const showVote = () => {
                voteHost.replaceChildren(...(voted === null ? [] : [voteStrip(ctx, policy, voted)]));
                voteHost.hidden = voted === null;
            };
            if (voteHost.parentElement && voteHost.hidden !== (voted === null)) easeHeight(voteHost.parentElement, showVote);
            else showVote();
        };
        showChange(null);

        let slider = null;
        let enact = null;
        let effects = null;
        if (ctx.controls) {
            slider = element('input', 'factsheet-slider');
            slider.type = 'range';
            slider.min = '0';
            slider.max = '100';
            slider.step = String(SLIDER_STEP);
            slider.value = String(Math.round(shown * 100));
            slider.style.setProperty('--level', String(shown));
            slider.style.setProperty('--factsheet-cuts', stepCuts(model, 'transparent', 'var(--clr-body-background)'));
            if (!law) slider.style.setProperty('--factsheet-votes', votesTrack(ctx, policy));
            slider.title = law ? '' : votesText(ctx, policy);
            slider.disabled = Boolean(law);
            slider.dataset.focusKey = `slider:${policy.id}`;
            slider.setAttribute('aria-label', `${policy.name} level`);
            slider.setAttribute('aria-valuetext', [percent(shown), stepText.textContent].filter(Boolean).join(', '));
            enact = element('button', 'factsheet-enact');
            enact.type = 'button';
            enact.dataset.focusKey = `enact:${policy.id}`;
            enact.setAttribute('aria-label', `Enact ${policy.name}`);
            enact.title = law ? 'A law for it is already on its way' : 'Move the slider, then enact the change';
            enact.append(...ENACT_PARTS.map(part => iconImage(ENACT_ICON, `is-${part}`)));
            enact.disabled = true;
            enact.classList.toggle('is-enacted', view.enacted === policy.id);
        }
        const gauge = slider ?? bar(shown);
        if (!slider) gauge.firstElementChild.style.setProperty('--meter-quarters', stepCuts(model, '#000', 'transparent'));

        const { nodes: [node, box], details } = entry(view.openDetails, {
            id: policy.id,
            icon: kindIcon('policy'),
            name: policy.name,
            title: 'What it is, what a change costs, and what it moves',
            beside: [stepText],
            figure: amount ? ctx.money(amount, true) : '-',
            figureClass: moneyClass(amount),
            of: law ? `Vote T-${law.turnsLeft}` : '',
            gauge,
            level: levelText,
            after: enact ? [enact] : [],
            className: level || law ? '' : 'is-dimmed',
            fill: () => {
                effects = policyFlow(ctx, policy, slider ? Number(slider.value) / 100 : shown);
                return [element('p', 'factsheet-details-label', ctx.marks(policy.desc)), changeLine, voteHost, effects];
            }
        });
        if (!slider) return [node, box];

        enact.addEventListener('click', () => {
            view.enacted = policy.id;
            const error = applyPolicy(policy.id, Number(slider.value) / 100);
            if (!error) return;
            view.enacted = null;
            playSound('refuse');
            details.open();
            changeLine.replaceChildren(element('span', 'is-negative', errorText(error)));
        });
        // While it moves, the entry reads as the policy would at the slider's level: its
        // level, its step, in the color of how the vote to enter it would go, if it takes one,
        // and the money it would earn or spend a turn.
        const figure = node.querySelector('.factsheet-entry-figure');
        slider.addEventListener('input', () => {
            const value = Number(slider.value) / 100;
            slider.style.setProperty('--level', String(value));
            levelText.textContent = percent(value);
            stepText.textContent = stepName(model, policy.id, value);
            const change = policyChangeCost(bloc, model, policy.id, value);
            stepText.className = `factsheet-step${change.law ? ` is-${lawPassChance(bloc, model, policy.id, value) < 0.5 ? 'negative' : 'positive'}` : ''}`;
            slider.setAttribute('aria-valuetext', [percent(value), stepText.textContent].filter(Boolean).join(', '));
            const projected = budgetOf({ ...bloc, values: { ...bloc.values, [policy.id]: value } }, model).lines.find(line => line.key === policy.id)?.amount ?? 0;
            figure.className = `factsheet-entry-figure ${moneyClass(projected)}`;
            figure.textContent = projected ? ctx.money(projected, true) : '-';
            showChange(value);
            details.open();
            lightPolicy(ctx, policy, effects, value);
            const moved = Math.abs(value - level) >= STILL;
            enact.disabled = !moved || change.capital > bloc.capital;
            enact.title = moved ? 'Enact this change, as its details show it' : 'Move the slider, then enact the change';
        });
        return [node, box];
    });
    const inForce = model.policies.filter(policy => bloc.values[policy.id]).length;
    const info = [counted(bloc.laws.length, bloc.laws.length === 1 ? 'law on its way' : 'laws on their way'), `${inForce} of ${model.policies.length} in force`];
    return [listed({ text: 'Policies', icon: kindIcon('policy'), info }, 'factsheet-entries', nodes)];
}

// ----------------------------------------------------------------- budget

// A line of the budget (budgetOf in world.js): its name after its icon, what it brings or
// takes a turn, and its share of all that comes in, or goes out (of). The bloc's own revenue
// and the interest on the debt, the treasury's own lines, go by the reserves' icon, and a
// policy by the policies'.
function budgetLine(ctx, line, of) {
    const policy = ctx.model.policyById.get(line.key);
    const isRevenue = line.key === 'revenue';
    const node = element('div', 'factsheet-line');
    node.title = policy
        ? plainText(ctx.marks(policy.desc))
        : isRevenue
            ? 'What the bloc\'s own enterprises and duties bring in; it follows the bloc\'s output on the market'
            : 'A share of the debt each turn, which grows with the debt';
    node.append(
        iconed(policy ? kindIcon('policy') : numberIcon('reserves'), element('span', '', policy?.name ?? (isRevenue ? 'Revenue' : 'Interest on the debt'))),
        element('span', moneyClass(line.amount), ctx.money(line.amount, true)),
        element('span', 'factsheet-line-share', percent(Math.abs(line.amount) / of))
    );
    return node;
}

// The budget, as Democracy 4 shows it: the reserves, or the debt, what comes in, in green,
// and goes out, in red, a turn, the output that brings the money in, against where it stood
// when the game started, and the share of it collected; then, for the bloc played, each
// line of income, then of spending, the biggest first. A press on the income's gauge, or on
// the spending's, leaves its own lines alone, and another brings the rest back
// (view.budgetSide). The title bar says whether the balance is a surplus or a deficit, or
// when it brings a default, if it does.
function budgetSection(ctx, view) {
    const { model, bloc } = ctx;
    const { values } = bloc;
    const { income, spending, balance, lines } = budgetOf(bloc, model);
    const turns = ctx.isPlayer ? turnsToDefault(bloc, model) : null;
    const info = turns !== null
        ? { text: `default in ${plural(turns, 'turn')}`, className: 'is-negative' }
        : Math.abs(balance) < STILL ? 'balanced' : balance > 0 ? { text: 'surplus', className: 'is-positive' } : { text: 'deficit', className: 'is-negative' };
    const growth = growthOf(bloc, model);
    const most = Math.max(income, spending) || 1;
    // The two sides: each its gauge, and its lines, sign being that of their amounts.
    const sides = [
        { id: 'income', label: 'Income', title: 'What the revenue and the taxes bring in a turn', amount: income, sign: 1 },
        { id: 'spending', label: 'Spending', title: 'What the policies and the interest on the debt take a turn', amount: spending, sign: -1 }
    ].map(({ id, label, title, amount, sign }) => {
        const { figure, unit } = ctx.moneyParts(amount);
        const gauge = filledGauge({
            label,
            title: ctx.isPlayer ? `${title}. Press to see its lines alone, or all of them again` : title,
            does: 'Shows its lines alone',
            press: ctx.isPlayer ? () => setSide(view.budgetSide === id ? null : id) : null,
            fill: { value: figure, unit, level: amount / most, state: sign > 0 ? 'positive' : 'negative' }
        });
        gauge.dataset.focusKey = `budget:${id}`;
        const own = !ctx.isPlayer ? [] : lines.filter(line => line.amount * sign > 0)
            .sort((a, b) => (b.amount - a.amount) * sign)
            .map(line => budgetLine(ctx, line, amount));
        return { id, gauge, lines: own };
    });
    const list = element('div', 'factsheet-lines');
    list.append(...sides.flatMap(side => side.lines));
    function setSide(side) {
        view.budgetSide = side;
        sides.forEach(({ id, gauge, lines: own }) => {
            gauge.setAttribute('aria-pressed', String(id === side));
            own.forEach(line => { line.hidden = side !== null && id !== side; });
        });
    }
    const content = [gaugeRow([
        reservesGauge(ctx),
        ...sides.map(side => side.gauge),
        filledGauge({
            label: 'Output',
            title: `The bloc's output (its GDP) on the market, against where it stood when the game started; its economy takes it toward ${percent(outputTargetOf(bloc, model))}. The revenue, the taxes and the debt limit follow it`,
            fill: { value: percent(values.output), change: ctx.moves(growth, `${growthFormat.format(Math.round(growth * 10000) / 100 || 0)}%`), history: ctx.past('output'), trend: trendOf(ctx.past('output')) }
        }),
        filledGauge({
            label: 'Collection',
            title: `The share of what the revenue and the taxes come to that the government collects, at ${percent(values.authority)} authority: the more authority, the more it collects`,
            fill: { value: percent(collectionOf(bloc, model)), level: collectionOf(bloc, model) }
        })
    ])];
    if (ctx.isPlayer) {
        content.push(list);
        setSide(view.budgetSide);
    }
    return [titled({ text: 'Budget', icon: numberIcon('reserves'), info }, ...content)];
}

// ----------------------------------------------------------------- event

// An amount in an event's or an option's outcome, after its icon, colored by what it
// means for the bloc: money, or political capital.
function amountChip(icon, text, colorClass) {
    return iconed(icon, element('span', '', text), `factsheet-chip ${colorClass}`);
}

// What an event does once it happens, or a dilemma's option once chosen (world.js): the
// money and the political capital it brings or takes at once, then a chip for each stat
// and group its effects push (pushesFrom), and at the end of the last line how many turns
// those take to fade; nothing for one that does none of it, as a dilemma whose options do
// it all. A cost in capital shows on its option's key instead (priced), as the coalition's
// do, unless costs is set.
function outcomeOf(ctx, entry, costs = true) {
    const { stats, groups } = pushesFrom(ctx, entry.id);
    const amounts = [];
    if (entry.money) amounts.push(amountChip(numberIcon('reserves'), ctx.money(entry.money, true), changeClass(entry.money)));
    if (entry.capital > 0 || (entry.capital && costs)) amounts.push(amountChip(numberIcon('capital'), signedFormat.format(entry.capital), changeClass(entry.capital)));
    const pushed = [stats, groupPushes(ctx, groups)].map(pushes => pushes.map(effectChip));
    const pushes = pushed.some(chips => chips.length);
    if (!amounts.length && !pushes) return [];
    const lines = effectLines([amounts, ...pushed]);
    if (pushes) lines.lastElementChild.append(element('span', 'factsheet-effects-fade', `fades over ${plural(entry.lasts, 'turn')}`));
    return [lines];
}

// One of a dilemma's options: its name, what it is, and what it does. With controls, while
// the dilemma waits, its name is the key that chooses it, with its cost in political
// capital, dimmed while the capital falls short of it; a refusal says why on the section's
// note line. Once the government has chosen, the choice stands out and the rest dim.
function choiceBlock(ctx, option, waiting, chosen) {
    const block = element('div', `factsheet-choice${option.id === chosen ? ' is-chosen' : chosen ? ' is-dimmed' : ''}`);
    const cost = Math.max(0, -option.capital);
    let name;
    if (ctx.controls && waiting) {
        name = key('factsheet-choice-key', `choice:${option.id}`, () => refuse(ctx, applyChoice(option.id)), priced(option.name, cost));
        name.disabled = cost > ctx.bloc.capital;
        name.title = cost > ctx.bloc.capital ? `Takes ${amountFormat.format(cost)} capital, more than there is` : 'Choose this, and the next turn goes on from it';
    } else {
        name = element('p', 'factsheet-choice-name', option.id === chosen ? `${option.name}: chosen` : priced(option.name, cost));
    }
    block.append(name);
    if (option.desc) block.append(element('p', 'factsheet-details-label', ctx.marks(option.desc)));
    block.append(...outcomeOf(ctx, option, false));
    return block;
}

// The event the bloc played faces (world.js), as Democracy 4 shows one: the dilemma
// waiting for the government's choice, or else what the last turn brought. Its quote, if it
// has one, its name with its icon, what happened and what that does; then a dilemma's
// options (choiceBlock), or for an event with none, a key that takes note of it, which
// closes its window (events.js, data-event-done). Its title bar says which it is, and at
// its end the date it came, and whether a dilemma still waits for the government's choice.
// Only the bloc played has one.
function eventSection(ctx) {
    const { model, world, bloc } = ctx;
    if (!ctx.isPlayer) return [];
    const fired = world.news.find(item => item.type === 'event');
    const event = model.eventById.get(bloc.dilemma ?? fired?.key);
    if (!event) return [];
    const waiting = bloc.dilemma === event.id;
    const chosen = world.news.find(item => item.type === 'choice' && item.event === event.id)?.key ?? null;
    const body = element('div', `factsheet-event${event.good ? ' is-good' : ''}`);
    body.innerHTML = quoteOf(event.id);
    const head = element('p', 'factsheet-event-name icon-name');
    head.append(iconImage(kindIcon('event')), element('span', '', event.name));
    body.append(head, element('p', 'factsheet-event-desc', ctx.marks(event.desc)), ...outcomeOf(ctx, event));
    event.options.forEach(option => body.append(choiceBlock(ctx, option, waiting, chosen)));
    if (!event.options.length && ctx.controls) {
        const noted = key('factsheet-choice-key', 'event-noted', () => {}, 'Noted');
        noted.dataset.eventDone = '';
        body.append(noted);
    }
    if (ctx.controls && waiting) body.append(noteLine(ctx));
    const date = formatTurnDate(model, bloc.events?.[event.id] ?? world.turn);
    const state = !event.options.length ? null : waiting ? 'to decide before the next turn' : 'decided';
    return [titled({ text: event.options.length ? 'Dilemma' : 'Event', icon: kindIcon('event'), info: [state, date] }, body)];
}

// ----------------------------------------------------------------- market

// The node a key names in a feed's tree: its tag first, then its name, at any depth.
function findNode(root, dataKey) {
    const queue = root ? [...root.children] : [];
    while (queue.length) {
        const node = queue.shift();
        if (node.tag === dataKey || node.name === dataKey) return node;
        queue.push(...node.children);
    }
    return null;
}

// The bloc or corp a sheet is of (dataKey), as its feed has it: { feed, node, isBloc }, with
// no node for a key that is neither's, or while the feeds load.
function subjectOf(dataKey) {
    const blocs = simulation.getFeed('blocs');
    const bloc = findNode(blocs.root, dataKey);
    const feed = bloc ? blocs : simulation.getFeed('corps');
    return { feed, node: bloc ?? findNode(feed.root, dataKey), isBloc: Boolean(bloc) };
}

// What the title over the sheet of dataKey says, for the popup that shows it (pois.js): the
// name of the bloc or corp, which of the two it is (kind), and a bloc's regime, for the bar's
// end (info), as the government window's has it; nothing for what is not loaded. game: the one
// on (game.js), or null.
export function sheetTitle(dataKey, game) {
    const { node, isBloc } = subjectOf(dataKey);
    const bloc = dataKey === game?.world.blocKey ? game.world.bloc : game?.starts.get(dataKey);
    return {
        name: node?.name,
        kind: node ? (isBloc ? 'bloc' : 'corp') : undefined,
        info: bloc ? regimeMark(game.model, bloc.regime) : null
    };
}

// A market link, as its flow shows it: what pushes, by its icon and its name, with its value
// and its own change in its tooltip; and its change weighted by the link: how far that change
// moves where the bloc or corp settles, in log terms (shift), as those add up. A link shifts
// where its target rests by its weight times the log of its own move (restingShifts in
// simulation.js), so over the change's turns, that is the change's growth factor to the power
// of the weight. Its past is weighed the same way, so its sparkline runs the way the weighted
// change goes: down for a rise that pushes the bloc or corp down.
function linkOf({ from, weight }) {
    const { name, icon, value, unit, change, history } = feedLine(from);
    return {
        name,
        icon,
        title: `${name}\n${amountFormat.format(value)} ${unit}\n${percentText(change)}`,
        shift: weight * Math.log1p(change / 100),
        past: history.map(value => weight * simulation.distanceFromStart({ value, baseValue: from.baseValue }))
    };
}

// A market link's chip in its flow: what pushes, how far, and its past.
function linkChip({ icon, name, title, shift, past, tone }) {
    const chip = iconed(icon, element('span', 'factsheet-chip-name', name), `factsheet-chip is-${tone}`);
    chip.title = title;
    chip.append(element('span', 'factsheet-chip-figure', percentText(shiftPercent(shift))));
    updateSparkline(createSparkline(chip), past, shift >= 0);
    return chip;
}

// The market links (linkOf) as a flow into the bloc or corp they push, by its icon: what
// raises its output, or its value, on the left, and what lowers it on the right, each as
// thick as it is strong against the strongest (STRONG_LINK).
function linksFlow(links, icon) {
    const strongest = Math.max(STRONG_LINK, ...links.map(({ shift }) => Math.abs(shiftPercent(shift))));
    const pushes = links.map(link => ({ ...link, push: shiftPercent(link.shift) / strongest, tone: link.shift < 0 ? 'negative' : 'positive' }));
    return flow(
        icon, 1,
        { pushes: pushes.filter(({ tone }) => tone === 'positive'), into: true, label: 'Raised by' },
        { pushes: pushes.filter(({ tone }) => tone === 'negative'), into: true, label: 'Lowered by' },
        { className: 'is-market', chipOf: linkChip }
    );
}

// The market sections of a bloc or a corp: ledgers like the market window's, a treemap, and
// the market links' flow, each of which folds away (foldable). They are live: made once and
// kept across the sheet's renders (renderFactsheet), while the ledgers and the treemap follow
// the feed's ticks on their own. A bloc's preview has no ledger beside its members' treemap.
// null while the feeds load. Returns { key, nodes, update, destroy }.
function marketPart(blocKey, view) {
    const { feed, node, isBloc } = subjectOf(blocKey);
    if (!node) return null;
    const isPreview = view.isPreview && isBloc;
    const label = isBloc ? 'Output' : 'Value';
    const nodes = [];
    const parts = [];
    const tooltip = item => goodsTooltip(feed, item);
    const add = (id, title, content) => {
        const sectionNode = foldable(titled(title, content), id, view);
        nodes.push(sectionNode);
        return sectionNode;
    };
    // The end of a section's title bar, for what it comes to.
    const endOf = (sectionNode, className = '') => {
        const info = element('div', `title-bar-info ${className}`.trim());
        sectionNode.querySelector(':scope > .title-bar').append(info);
        return info;
    };
    // A ledger of the feed in host.
    const ledgerIn = (host, items) => {
        const ledger = mountLedger(host, { feed, items, tooltip });
        parts.push(ledger);
        return ledger;
    };

    // Its sections go by its feed's icon (ledger.js).
    const icon = simulation.iconOf(node);

    // Its members, or divisions, by value, in a treemap and a ledger under one title, as in
    // the market window, side by side where there is room (factsheet.css). A tile with more
    // in it opens it, in both alike: the title says which, with a back key that goes up
    // again, and has at its end what they come to: the bloc or corp itself, or the member
    // opened, in a row of its own (is-total, ledger.css). A ledger longer than the treemap
    // scrolls.
    if (node.children.length) {
        const title = isBloc ? 'Members' : 'Divisions';
        const back = element('button', 'btn-nav');
        back.append(iconImage(BACK_ICON));
        back.type = 'button';
        back.hidden = true;
        const level = element('span', '', title);
        level.setAttribute('aria-live', 'polite');
        const board = element('div', 'treemap');
        board.setAttribute('role', 'group');
        board.setAttribute('aria-label', `${title} treemap`);
        const split = element('div', `factsheet-split${isPreview ? ' is-alone' : ''}`);
        split.append(board);
        const sectionNode = add('members', { text: level, icon, start: back }, split);
        let opened = node;
        const ledgers = [ledgerIn(endOf(sectionNode, 'is-total'), () => [opened])];
        if (!isPreview) {
            const host = element('div', 'ledger is-single');
            split.append(host);
            ledgers.push(ledgerIn(host, () => opened.children));
        }
        parts.push(mountTreemap(board, node, {
            feedId: feed.key,
            backButton: back,
            nameElement: level,
            onLevel: now => {
                opened = now;
                ledgers.forEach(ledger => ledger.refresh());
            }
        }));
    } else if (!isPreview) {
        // With none, itself alone, one row.
        const host = element('div', 'ledger is-single');
        add('output', { text: label, icon }, host);
        ledgerIn(host, () => [node]);
    }

    // Its market links, as a flow into it; the end of the title bar adds them up. The flow is
    // drawn anew every time the sheet renders (update), which every turn has it do, and once a
    // feed comes in (feeds:loaded): they come in one by one (feed-loader.js), and a link only
    // resolves once the feed it comes from is in. The section hides while nothing pushes the
    // bloc or corp.
    const linksTitle = `What pushes the ${label.toLowerCase()}, each with its change weighted by the link: how far that change moves where the ${label.toLowerCase()} settles. At the end of this bar, all of them together`;
    const linksHost = element('div');
    const linksNode = add('links', { text: 'Market links', icon: kindIcon('good'), title: linksTitle }, linksHost);
    const linksTotal = element('span');
    endOf(linksNode).append(linksTotal);
    // Its pulses only run while they are in sight (factsheet.css is-away).
    const stopWatching = observeVisibility(linksHost, isVisible => linksHost.classList.toggle('is-away', !isVisible));
    const showLinks = () => {
        const links = simulation.getRelationsTo(node).map(linkOf);
        linksNode.hidden = !links.length;
        if (!links.length) return;
        const shift = links.reduce((sum, link) => sum + link.shift, 0);
        linksTotal.className = shift < 0 ? 'is-negative' : 'is-positive';
        linksTotal.textContent = percentText(shiftPercent(shift));
        linksHost.replaceChildren(linksFlow(links, icon));
    };
    showLinks();
    window.addEventListener('feeds:loaded', showLinks);
    return {
        key: blocKey,
        nodes,
        update: showLinks,
        destroy: () => {
            window.removeEventListener('feeds:loaded', showLinks);
            stopWatching();
            parts.forEach(part => part.destroy());
        }
    };
}

// ----------------------------------------------------------------- the sheet

// The sections made anew on every render, from a bloc's context. view: what the sheet
// keeps across renders: what has its details open (openDetails), the policy just enacted, or
// the group's key just pressed, for the next render alone (enacted), and the side of the
// budget whose lines show alone, if one does (budgetSide).
const MADE = {
    event: ctx => eventSection(ctx),
    government: ctx => governmentSection(ctx),
    stats: (ctx, view) => statsSection(ctx, view.openDetails),
    affinities: (ctx, view) => affinitiesSection(ctx, view.openDetails),
    situations: (ctx, view) => situationsSection(ctx, view.openDetails),
    events: (ctx, view) => eventsSection(ctx, view.openDetails),
    groups: (ctx, view) => groupsSection(ctx, view),
    policies: (ctx, view) => policiesSection(ctx, view),
    budget: (ctx, view) => budgetSection(ctx, view)
};
// Those that never fold away: what the sheet is of, and what has just happened to it.
const FIXED = ['event', 'government'];

// The live sections: each made once for a bloc or corp, by its key, then kept across the
// sheet's renders, each of which it hears of, if it cares (update). Each returns { key,
// nodes, update?, destroy }, or null while what it shows is still loading. They fold their
// own (foldable).
const LIVE_PARTS = { market: marketPart };

// Puts nodes in host, in order: what is not among them leaves, the live sections stay
// where they are, and the rest goes in around them.
function placeNodes(host, nodes) {
    const keep = new Set(nodes);
    [...host.children].forEach(child => {
        if (!keep.has(child)) child.remove();
    });
    let next = host.firstElementChild;
    nodes.forEach(node => {
        if (node === next) {
            next = next.nextElementSibling;
            return;
        }
        host.insertBefore(node, next);
    });
}

// Fills host with the fact sheet of dataKey (a bloc's or corp's tag; null for the
// bloc played) and keeps it up to date. options:
//   sections     the SECTIONS to show
//   controls     true for the player's controls
//   isPreview    true for a preview of a bloc: how it stands, at a glance, and no more
//   foldedKey    where the sections folded away are kept between visits (storage.js), if
//                they are
// Returns { stop, open }: stop() ends the updates, and open(id) unfolds a section that is
// folded away, for what is about to show it.
export function renderFactsheet(host, dataKey, { sections = SECTIONS, controls = false, isPreview = false, foldedKey = null } = {}) {
    let game = null;
    let queued = false;
    let stopped = false;
    // What is kept across renders: what the sections made anew keep (MADE), the live
    // sections of the bloc or corp on show (LIVE_PARTS), by section, the ones folded away,
    // and what folds each (foldable), by its id.
    const view = {
        openDetails: new Set(), enacted: null, budgetSide: null, isPreview,
        live: new Map(), folds: new Map(),
        folded: new Set(foldedKey ? (readStored(foldedKey) ?? '').split(',').filter(Boolean) : []),
        remember: () => { if (foldedKey) writeStored(foldedKey, [...view.folded].join(',')); }
    };
    host.classList.add('factsheet');
    // Its numbers are read closely, so the screen's text glitches leave them alone (glitch.js).
    host.dataset.noGlitch = '';

    // A live section of the bloc or corp on show: made once what it shows has loaded,
    // then kept; made anew for another (the government window's bloc, once a new game
    // starts with another).
    function livePart(id, blocKey) {
        const current = view.live.get(id);
        if (current?.key === blocKey) return current;
        current?.destroy();
        view.live.delete(id);
        const part = LIVE_PARTS[id](blocKey, view);
        if (part) view.live.set(id, part);
        return part;
    }

    // A section's nodes for this render: made anew, or live and fed the context.
    function sectionNodes(id, blocKey, ctx) {
        if (!blocKey) return [];
        if (MADE[id]) {
            const made = ctx ? MADE[id](ctx, view) : [];
            return FIXED.includes(id) ? made : made.map(node => foldable(node, id, view));
        }
        if (!LIVE_PARTS[id]) return [];
        const part = livePart(id, blocKey);
        part?.update?.(ctx);
        return part?.nodes ?? [];
    }

    // The game and the feeds publish in the same turn, so their updates merge into one
    // render. The sections are made anew, but for the live ones, which stay where they
    // are, so their ledgers and treemap keep their state (placeNodes). The scroll
    // position and the focused control are kept across it.
    function render() {
        queued = false;
        if (stopped) return;
        const box = host.closest('.tooltip-text, .view-window-body');
        const top = box?.scrollTop ?? 0;
        const focused = host.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
        const blocKey = dataKey ?? game?.world.blocKey ?? null;
        // The bloc's context: the bloc played, or another as a game with it would start.
        const ctx = game && blocKey && (blocKey === game.world.blocKey || game.starts.has(blocKey))
            ? blocContext(blocKey, game, { controls, isPreview })
            : null;
        // The first of a section's nodes carries its name, for what opens the sheet on it
        // (government.js).
        const nodes = SECTIONS.filter(id => sections.includes(id)).flatMap(id => {
            const list = sectionNodes(id, blocKey, ctx);
            if (list[0]) list[0].dataset.section = id;
            return list;
        });
        view.enacted = null;
        if (!nodes.length) nodes.push(element('p', 'factsheet-empty', game ? 'No data yet.' : 'Loading the game...'));
        placeNodes(host, nodes);
        if (box) box.scrollTop = top;
        if (focused) host.querySelector(`[data-focus-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
    }
    function requestRender() {
        if (queued) return;
        queued = true;
        queueMicrotask(render);
    }

    const stops = [
        subscribeGame(current => {
            game = current;
            requestRender();
        }),
        simulation.getFeed('blocs').subscribe(requestRender, { immediate: false }),
        simulation.getFeed('corps').subscribe(requestRender, { immediate: false })
    ];
    // An event's quote comes with the texts, which can load after the game.
    if (sections.includes('event')) getLocalization().then(requestRender, () => { /* loc.js reports it */ });
    requestRender();
    return {
        stop: () => {
            stopped = true;
            stops.forEach(stop => stop());
            view.live.forEach(part => part.destroy());
            view.live.clear();
        },
        open: id => {
            if (!view.folded.delete(id)) return;
            view.remember();
            view.folds.get(id)?.(true);
        }
    };
}

