// factsheet.js - Fact sheets: every number the page has on a bloc, in sections. The
// government window (government.js) shows the bloc the player governs on one page, every
// section of it, with the controls the player governs with: the policy levels, who holds the
// statutes, the coalition and the stances (game.js makes the moves); the event window
// (events.js) shows the event the bloc faces, with the keys that answer a dilemma; and the
// data side of a bloc's POI popup (pois.js) shows a preview of it (below), read only. Each
// section's first node carries its name (data-section), so a window can open scrolled to it.
// The bloc played shows live; any other bloc shows as a game with it would start, so without
// how its numbers move. In the sheets' words, every name goes with its icon before it (keyMark
// and markKeys, game-news.js), as in the lists, and as the data files' texts name the keys
// ({key}); a native tooltip says the names alone (plainText).
//
// SECTIONS
//   event       the event of the last turn, or the dilemma waiting for a choice: its quote
//               (loc.js quoteOf), what happened, what it does, and a dilemma's options, each
//               with what it does and, with controls, a key that chooses it; one of them can
//               be the own way out of the iggy that holds a statute, by its icon
//   government  under the bloc's name and regime, its coalition, its next election and the
//               rule its regime plays by; and how it fell, once it has. The top bar has the
//               numbers of the bloc played (top-bar.js); a preview starts with its own, in
//               gauges: its capital, reserves, legitimacy and popularity, the last with a line
//               at the vote a win takes, where there are elections, short of which it is red
//   stats       the stats, in gauges, each in red while its crisis is in force, and in green
//               while its boom is, with the sign of either, as the situations have it, from when
//               it draws near, which opens it there; with a mark where the one in force ends, or
//               else where the crisis begins, and another where it is heading; a press on one
//               opens what it is, and what moves it and what it moves, as a flow (below), as all
//               that opens under its line, one at a time (elements.js detailsOf); the policies
//               and the statutes that would move it too, once enacted, are under that, behind a
//               key that counts them
//   affys       how the bloc's people split between the affys and the undecided, in a
//               strip like a vote's, the opposed affys across from each other and the
//               undecided in the middle, each by the name of its movement in the bloc, as
//               everywhere; a press on a part opens the same as a stat's
//   situations  the situations the bloc is in, the ones on their way, however far off they
//               still are, and the ones near their lines: each with the turns left to its
//               beginning, or to its end, if that is on its way (heading.js); the key that
//               sets it off, with marks at the line that is to cross next, where the situation
//               begins or ends, and where it is heading, so the second past the first is a
//               change to come; and a sign for how it stands, to come, in force or on its way
//               out; it opens on what it is, where it begins and ends, how likely it is to
//               bring the government down, and what it moves, as a flow. After them, by an
//               icon of their own, come the events still felt and the options chosen in
//               dilemmas, until what they do has faded: how much of it is left, and the turns
//               it has to go; each opens on what it is and what it moves, as a flow
//   iggys       how all the clout is split between the iggys, in a strip like the
//               affys', the coalition's first and deeper, each part of which opens its
//               iggy; then each iggy by its banner, down for the coalition's, whose
//               names are in the brighter text color too, and by its symbol alone, its part
//               of the strip dimmed, for one with too little clout for any say: their leaning,
//               by the icon alone of the affy it is toward, their clout and approval, each by
//               its icon, with how far the approval moved last turn, and a mark where it is
//               heading, as a stat's, and the chance of their revolt; with controls, the
//               banner is the key that brings an iggy in or takes it out, with two more that
//               bolster and suppress it, and while a key is pointed at, the strip shows how
//               it would split the clout, the title bar what that would do to the legitimacy
//               and the popularity, the iggy's figure what it costs, and its mark where its
//               approval would head; each opens on who they are and what moves their
//               approval, the government's own doing among it, as a stat's
//   statutes    who holds each of the statutes, in a strip of the iggys that claim it, a part
//               each, the holder's lit; with controls, the others' are tinted by how a vote to
//               hand it over would go, and each is a key that picks its claim, for an enact key
//               to enact; each opens on the name of the claim in force, what it is, what that
//               does, or what the one picked would do in its place, as a flow, and how the
//               iggys would vote on that. First, on a row of its own, comes the palace, whose
//               claims are the regimes, by their own icons: one can be put to the vote once its
//               iggy has held all else it claims for long enough, and until then its part is
//               the deeper the closer that is
//   policies    each policy's level, and the money it earns or spends a turn; with controls,
//               the level is a slider, cut where one step ends and the next begins and
//               tinted by how a vote to enter each would go, and an enact key enacts it;
//               each opens on the name of the step it is in, what it is, what a change costs
//               and brings (any law on its way too), how the iggys would vote on it, and what
//               more of it moves, as a flow, all of which follow the slider; the ones not in
//               force are under the others, behind a key that counts them
//   budget      the reserves, or the debt, the income and the spending, the output that
//               brings the money in and the share of it collected, in gauges, of which the
//               output's opens what moves it and what it brings, as a flow; and for the
//               bloc played, each line of income and spending, which a press on either's
//               gauge narrows down to its own
//
// PREVIEW
//   A bloc's preview (POI_SECTIONS, isPreview) is for choosing one to play: how it stands,
//   at a glance, and not how it moves. It has the government's numbers and its coalition; the
//   stats; how its people split between the affys; the situations it starts in or near,
//   without their bars, or any events; the iggys, with the strip of their clout, and without their keys;
//   and who holds its statutes, by their icons. A press on a stat, an affy, a
//   situation, an iggy or a statute still opens the rest. Its policies and its budget are left
//   to the government window.
//
// Each section's title bar goes by its icon, and says at its end what the section comes to
// (titleBar); a press on it folds the section away under it, or unfolds it (foldable), which
// is remembered between visits. What opens and closes eases (unfold.js). The numbers at a
// glance are gauges (gauges.js), the top bar's own; the situations, the events, the iggys,
// the statutes and the policies all have one shape (entry). What moves what is drawn rather
// than told: a flow has the thing's icon in the middle, with links that run into it from what
// moves it, and out of it to what it moves (flow.js), as the market links of a bloc, a corp or a good
// do in the market window (feed-links.js); a press on a name in it opens that in its own section,
// where the sheet has one (KIND_SECTIONS). The iggys' section is live (LIVE_PARTS): made once
// and kept across the sheet's renders, so the strip of the clout moves from turn to turn; the
// rest are made anew on every render. A number's change is how far it moved last turn, as in
// the top bar, or what the next one adds.
import { playSound } from './audio.js';
import { applyChoice, applyGovernment, applyPolicy, applyStance, applyStatute, lastMove, subscribeGame } from './game.js';
import {
    affyIcon, APPROVAL, CAPITAL, CLOUT, describeFall, formatMoney, formatVote, iggyIcon, iggyName, iconMark,
    iconText, keyMark, keyName, kindIcon, lawMark, lawText, LEGITIMACY, markKeys, measureMark, moneyParts, numberIcon, overthrowName, plainText, POPULARITY,
    regimeMark, revoltMark, stepMark, stepName, SUPPORT, TURN, turnsText, waitParts, watchedMark
} from './game-news.js';
import { detailsOf, element, iconed, iconImage, openById, partNodes, placeNodes, titleBar, titleInfo } from './elements.js';
import { countdown } from './countdown.js';
import { outputMoves } from './feed-links.js';
import { feedSections, showFeed } from './feed-panels.js';
import { arrowsOf, effectChip, figureChip, flow, unlinked } from './flow.js';
import { createGauge } from './gauges.js';
import { defaultIn, electionAhead, headingNote, headingOf, turnsTo } from './heading.js';
import { getLocalization, quoteOf } from './loc.js';
import { createMeter } from './meter.js';
import { amountFormat, chanceText, isSome, natureOf, percent, points, signedFormat, STILL, toneOf } from './numbers.js';
import { readStored, writeStored } from './storage.js';
import { easeStrip, setPart, stripPart } from './strip.js';
import { tweenFigures } from './tween.js';
import { easeHeight, openUnder, scrollerOf, settle, unfold } from './unfold.js';
import { createWay } from './way.js';
import { ELECTIONS, PALACE } from '../engine/model.js';
import {
    budgetOf, capitalProfitOf, capitalTargetOf, capitalUpkeepOf, claimOf, claimWait, cloutShares, cloutTier, collectionOf,
    collectionRuleOf, costFactorOf, debtLimitOf, decreePush, electionIn, governmentChangeCost, growthOf, ideologyOf, lawPassChance, lawTurnsOf,
    lawVote, mandateOf, moodOf, optionsFor, outputTargetOf, policyChangeCost, policyPush, revoltChance, situationsOf, statuteChangeCost,
    stepOf, supportOf, takesLaw, voteNeeded, whoIs
} from '../engine/world.js';

export const SECTIONS = ['event', 'government', 'stats', 'affys', 'situations', 'iggys', 'statutes', 'policies', 'budget'];
// What a POI popup shows of a bloc, as a preview (isPreview): some of the government window's
// sections (government.js GOVERNMENT_SECTIONS), in the same order, each brought down to how
// the bloc stands.
export const POI_SECTIONS = ['government', 'stats', 'affys', 'situations', 'iggys', 'statutes'];

// Each section's name and icon, for its title bar, where the government's goes by its bloc's name,
// and for the key that goes to it (government.js). An event's, alone in its window, has its own.
export const SECTION_TITLES = {
    government: { text: 'Government', icon: kindIcon('bloc') },
    stats: { text: 'Stats', icon: kindIcon('stat') },
    affys: { text: 'Affys', icon: kindIcon('affy') },
    situations: { text: 'Situations', icon: kindIcon('situation') },
    iggys: { text: 'Iggys', icon: kindIcon('iggy') },
    statutes: { text: 'Statutes', icon: kindIcon('statute') },
    policies: { text: 'Policies', icon: kindIcon('policy') },
    budget: { text: 'Budget', icon: numberIcon('reserves') }
};

// The section that lists each kind of key (model.js kinds); and for the numbers the engine works out,
// which are listed nowhere but for the undecided, the one that explains each, as the top bar has it
// (top-bar.js).
const KIND_SECTIONS = {
    stat: 'stats', situation: 'situations', event: 'situations', choice: 'situations', iggy: 'iggys', claim: 'statutes', policy: 'policies'
};
const DERIVED_SECTIONS = { neutrality: 'affys', legitimacy: 'iggys', popularity: 'iggys', debt: 'budget', output: 'budget' };

// An iggy leans toward an affy once its ideology toward it reaches this.
const LEANING = 0.15;
// A policy slider moves by this many percent at a time.
const SLIDER_STEP = 5;
// How much of its color a policy's step takes on its slider, in percent, when a vote to enter
// it is sure to pass, or to fail.
const VOTE_TINT = 60;
// An iggy whose stance on a law is this close to the middle, either way, is undecided on it.
const UNDECIDED = 0.05;
// In the details, a push smaller than this is left out where many come together.
const NOTICEABLE_PUSH = 0.03;
// How long the rest of the sheet waits for a move that a live section shows by itself
// (makeMove), in ms: until all that sets moving there is at rest (factsheet.css, strip.js).
const MOVE_MS = 700;
// The icon of the key that enacts a move on a policy or a statute, and the parts of it that
// move on their own (factsheet.css).
const ENACT_ICON = 'assets/btn/enact.svg';
const ENACT_PARTS = ['frame', 'line', 'stamp'];
// Its stamp alone, on the key that counts what would move something too, once enacted (idleMovers).
const STAMP_ICON = 'assets/btn/stamp.svg';

// A growth a turn, in percent, which is small.
const growthFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// An amount of political capital: its number, then its icon (CAPITAL) on the same line.
const capitalAmount = amount => `${amountFormat.format(amount)}\u00a0${CAPITAL}`;
// A share of the vote, or the popularity that will be one, as text (popularityText), then its
// icon (POPULARITY), the same way.
const voteAmount = share => `${share}\u00a0${POPULARITY}`;
// A key's label with an amount of political capital after it, unless it comes to nothing.
const priced = (label, amount) => (isSome(amount) ? `${label} ${capitalAmount(amount)}` : label);

// What the player sees when a move is refused (setPolicy and setGovernment in world.js).
const ERRORS = {
    over: 'Your government has fallen.',
    loading: 'The game is still loading.',
    pending: 'A law for it is already on its way.',
    banned: 'It is forbidden under this regime.',
    capital: `Not enough ${CAPITAL}.`,
    waiting: 'They have yet to hold all else they claim.',
    marginal: 'Too little clout to govern.',
    iggys: 'A government needs at least one iggy.',
    coalition: 'A government does not suppress its own partners.',
    stance: 'No such stance.',
    none: 'No dilemma is waiting for a choice.',
    unknown: 'Not one of the choices.'
};
const errorText = error => ERRORS[error] ?? `Refused (${error}).`;

// A change's class: is-positive, is-negative or is-neutrale (toneOf, numbers.js).
const changeClass = (change, trend) => `is-${toneOf(change, trend)}`;

// A key, with its words, if it has any. focusKey names it across the sheet's renders, so the
// one that takes its place gets the focus back (renderFactsheet).
function key(className, focusKey, onClick, label = '') {
    const button = element('button', className, label);
    button.type = 'button';
    button.dataset.focusKey = focusKey;
    button.addEventListener('click', onClick);
    return button;
}

// Says in words, in its tooltip and to a screen reader, what a node draws.
function labelled(node, words) {
    node.title = words;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', words);
    return node;
}
// The class of good news, or of bad news, or of neither, for null.
const natureClass = isGood => `is-${isGood === null ? 'neutrale' : isGood ? 'positive' : 'negative'}`;
// The sign of good news, of bad news, or of neither, in the shape of how that stands
// (.factsheet-sign, factsheet.css): "near" or "looming" before it comes, then "active", then
// "easing"; or "rising" or "falling", for what got better or worse.
const signOf = (isGood, state) => element('span', `factsheet-sign ${natureClass(isGood)} is-${state}`);
// A part of what a title bar says: how many there are of something, after its sign, or null for
// none; what they are, and their names, are left to its tooltip.
function signed(names, isGood, state, words) {
    if (!names.length) return null;
    const node = element('span', natureClass(isGood));
    node.append(signOf(isGood, state), element('span', '', String(names.length)));
    return labelled(node, `${words}: ${names.join(', ')}`);
}

// A bloc's popularity, as text: the vote, where there are elections.
const popularityText = ({ model, bloc }, popularity) => (voteNeeded(bloc, model) === null ? percent(popularity) : formatVote(popularity));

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

// Everything the bloc sections share: the bloc, its names, and how it shows. The bloc played is
// live; any other is as a game with it starts (game.starts). A preview (isPreview) shows how
// either stands, and not how it moves.
function blocContext(blocKey, game, { controls, isPreview, shows = () => null, opens = () => null, idleShown }) {
    const { model, world, starts } = game;
    const isPlayer = blocKey === world.blocKey;
    const bloc = isPlayer ? world.bloc : starts.get(blocKey);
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
        name: id => iggyName(game, blocKey, id),
        // A key's icon, then its name in the bloc, and a text from the data files with
        // every key it names so (game-news.js).
        mark: key => keyMark(game, blocKey, key),
        marks: text => markKeys(game, blocKey, text),
        // What a press on a section's name, or on a key's, opens in the sheet (renderFactsheet): a
        // function, or null.
        shows,
        opens,
        // The ids of what shows what is not in force, behind the key that counts it (idleKey).
        idleShown,
        // An amount of the bloc's money, in its currency, and its figure and currency apart.
        money: (amount, signed = false) => formatMoney(game, blocKey, amount, signed),
        moneyParts: (amount, signed = false) => moneyParts(game, blocKey, amount, signed),
        // How a value of the bloc played moves, as a gauge (gauges.js) shows it: how far it did
        // last turn; nothing for any other bloc, which stands still. trend: what more of it
        // means (toneOf).
        moving: (id, trend = 'positive') => {
            if (!isPlayer || isPreview) return {};
            const moved = lastMove(id);
            return { change: points(moved), tone: toneOf(moved, trend), per: 'last turn' };
        },
        // Where a value of the bloc played is heading, for its mark (heading.js); nothing for
        // any other bloc.
        heading: (key, options) => (isPlayer && !isPreview ? headingOf(game, key, options) : null),
        // How many turns off a situation's beginning is, or the end of one the bloc played is in,
        // if it is on its way (heading.js); null for any other bloc.
        turnsTo: id => (isPlayer && !isPreview ? turnsTo(game, id) : null),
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

// The bar of an entry: a meter (meter.js), and the same filled at once, as its fill() takes it.
const createBar = () => createMeter('factsheet-bar');
const bar = look => createBar().fill(look);

// An entry, the one shape of the situations, the events, the iggys, the statutes and the
// policies (.factsheet-entry): its name after its icon, with its figure at the end of the
// line, and under them a bar with its level after it. A press anywhere on it, but on its
// controls, opens its details. options:
//   id, icon, name, title   its key, its icon, its name and the name's tooltip
//   banner                  what stands before both of its lines in place of the icon, if
//                           anything: an iggy's banner
//   beside                  what goes right after the name, if anything
//   figure, figureClass     its figure, as text, and its color, or the figure as a node
//   of, ofMark, ofTitle     what the bar is of, before it, if that needs saying: a name, cut
//                           short if it must be, and a mark after it that never is
//                           (game-news.js), or either alone; and their tooltip, the name
//                           otherwise
//   before                  what else goes before the bar, if anything
//   gauge, level            the bar itself, or a slider or a strip in its place, and its
//                           level, if it has one, as text or a node; with no gauge, the entry
//                           is its first line alone
//   after                   what goes after the level, if anything
//   className               its variation
//   fill                    makes its details' content
//   onToggle                hears whether they are open, if anything else is to show it
// Returns { nodes, details, line }: the entry and its details' box, for the list, the details
// (detailsOf), and the line of its bar, if it has one, for a tooltip that says how it stands.
function entry(openDetails, { id, icon, name, title, banner = null, beside = [], figure = '', figureClass = '', of = '', ofMark = '', ofTitle = of, before = [], gauge = null, level = '', after = [], className = '', fill, onToggle = () => {} }) {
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
    const line = gauge ? element('span', 'factsheet-entry-bar') : null;
    if (line) {
        [[of, 'factsheet-entry-of'], [ofMark, 'factsheet-entry-mark']].forEach(([text, className]) => {
            if (!text) return;
            const subject = element('span', className, text);
            subject.title = plainText(ofTitle);
            line.append(subject);
        });
        line.append(...before, gauge);
        if (level) line.append(typeof level === 'string' ? element('span', 'factsheet-entry-level', level) : level);
        line.append(...after);
        node.append(line);
    }
    const details = detailsOf(id, openDetails, node, fill, shown => {
        nameKey.setAttribute('aria-expanded', String(shown));
        node.classList.toggle('is-open', shown);
        onToggle(shown);
    });
    // The name key's own press lands on the entry too.
    node.addEventListener('click', event => {
        const control = event.target.closest('input, button');
        if (!control || control === nameKey) details.toggle();
    });
    return { nodes: [node, details.box], details, line };
}

// ----------------------------------------------------------------- folding

// Lets a section fold away under its title bar, which a press anywhere on it folds or
// unfolds (unfold.js): what the bar says at a glance stays. A key at the bar's end shows
// which way it stands, for the keyboard. id: what the sheet remembers it by (view.folded).
// Returns the section.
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
    bar.addEventListener('click', () => {
        const isOpen = view.folded.has(id);
        if (isOpen) view.folded.delete(id);
        else view.folded.add(id);
        view.remember();
        show(isOpen);
        // A title that sticks while its section scrolls by under it would be left behind as
        // the section folds, so the sheet goes back to it first.
        const box = scrollerOf(section);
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

// How a key looks in a list or a flow: its name and its icon in the bloc (keyName, game-news.js), and
// beside its name, the mark of what there is of it, for an iggy its approval, and for an affy its
// support (measureMark). A claim to a statute, or the way out of a dilemma that comes with one, has the
// icon of its kind first, as by its iggy's alone, which it goes by in a text, it would pass for that
// iggy: that comes beside its name, with whose it is in its tooltip (title).
function looksOf(ctx, key) {
    const { claimById, choiceById } = ctx.model;
    const { name, icon } = keyName(ctx.game, ctx.blocKey, key);
    const claim = claimById.get(key) ?? claimById.get(choiceById.get(key)?.claim);
    return claim
        ? { name, icon: kindIcon(claim.id === key ? 'statute' : 'event'), beside: iconMark(icon), title: ctx.name(claim.iggy) }
        : { name, icon, beside: measureMark(ctx.model, key) };
}

// One push, as the sheet shows it: the key at its other end, and how it looks (looksOf); push, how far
// all of it goes; its tone, what that means for what it pushes, by that one's trend (toneOf); and
// level, how much of it there is now, from 0 to 1, for one that pushes; and open, what a press on its
// name opens, if anything.
function pushOf(ctx, key, push, trend, level) {
    return { key, ...looksOf(ctx, key), push, tone: toneOf(push, trend), level, open: ctx.opens(key) };
}

// What a flow is of, under its hub, for a key that is not that itself: as much as there is of an
// iggy's approval, or of an affy's support.
function measureOf(ctx, key) {
    const measure = measureMark(ctx.model, key);
    return measure ? element('span', 'factsheet-flow-sum', `${percent(ctx.bloc.values[key])}\u00a0${measure}`) : null;
}

// What more of a key pushes, through the effects that read it (model.js outgoing): the
// stats' pushes, and each iggy's, summed, for the caller to add to and show (iggyPushes).
function pushesFrom(ctx, key) {
    const { model } = ctx;
    const stats = [];
    const iggys = new Map();
    (model.outgoing.get(key) || []).forEach(effect => {
        const push = reachOf(effect);
        if (!push) return;
        const toKey = whoIs(ctx.bloc, model, effect.toKey);
        const stat = model.statById.get(toKey);
        if (stat) stats.push(pushOf(ctx, stat.id, push, stat.trend));
        else iggys.set(toKey, (iggys.get(toKey) || 0) + push);
    });
    return { stats, iggys };
}

// What follows a key by a rule of its own (rules.json, iggys.json), which is no effect, each a push as
// theirs are: the output, which the economy takes toward a level; the share of its money that the
// government collects, and what every change costs it in political capital; and an iggy's clout, by
// the icon of that, where the effects push its approval. One that goes further than all there is of a
// stat is drawn as far as that.
function ruledPushes(ctx, key) {
    const { model, bloc } = ctx;
    const { output, capital } = model.rules;
    return [
        { rule: output.level, ...pushOf(ctx, 'output', 0) },
        { rule: collectionRuleOf(bloc, model), name: 'Collection', icon: numberIcon('reserves'), open: ctx.shows('budget') },
        { rule: capital.cost, name: 'Cost of change', icon: numberIcon('capital'), trend: 'negative', open: ctx.shows('policies') },
        ...model.iggys.map(({ id, clout }) => ({
            rule: clout, key: `clout:${id}`, name: ctx.name(id), icon: iggyIcon(id), beside: CLOUT, trend: 'neutral', open: ctx.opens(id)
        }))
    ].filter(({ rule }) => rule?.fromKey === key).map(({ rule, trend, ...item }) => {
        const push = Math.max(-1, Math.min(1, reachOf(rule)));
        return { ...item, push, tone: toneOf(push, trend) };
    });
}

// The iggys' pushes, those at least as far as least, in the model's order.
function iggyPushes(ctx, iggys, least = STILL) {
    return ctx.model.iggys
        .filter(iggy => Math.abs(iggys.get(iggy.id) || 0) >= least)
        .map(iggy => pushOf(ctx, iggy.id, iggys.get(iggy.id)));
}

// What the government itself does to an iggy's approval, each a push by the sign that the iggy's own
// row has for it: having it in the coalition, or out of it, by its banner, and its stance toward it, if
// it takes one, by the key of that (rules.json government and stances).
function governmentPushes({ model, bloc, shows }, id) {
    const { inside, outside } = model.rules.government;
    const place = bloc.government.includes(id)
        ? { name: 'In the coalition', icon: COALITION_ICON, push: inside }
        : { name: 'Out of the coalition', icon: OUTSIDE_ICON, push: outside };
    const stance = bloc.stances?.[id];
    return [
        { ...place, key: 'coalition', open: shows('government') },
        ...(stance ? [{ key: 'stance', name: `${STANCES[stance]}ed`, icon: STANCE_ICONS[stance], push: model.rules.stances[stance].approval }] : [])
    ].map(item => ({ ...item, tone: toneOf(item.push), level: 1 }));
}

// What pushes a stat or an iggy's approval, by that one's trend: through the effects that reach it,
// the stats and the numbers the engine works out (model.js DERIVED_KEYS), the policies in force, the
// claims in force, and the situations and the events while they last; and an iggy's, by what the
// government does itself (governmentPushes). What would push it too, once enacted, comes apart:
// { movers, idle }: the policies not in force, and the claims not in force, each by all that handing
// its statute over would change, as the one in force goes then, with its own push. The palace's are
// left out, as a regime moves things by what it decrees (claimFlow).
function moversOf(ctx, key, trend = 'positive') {
    const { model, bloc } = ctx;
    const pushes = new Map();
    model.effects.filter(effect => whoIs(bloc, model, effect.toKey) === key).forEach(effect => {
        pushes.set(effect.fromKey, (pushes.get(effect.fromKey) ?? 0) + reachOf(effect));
    });
    // An affy's policy pleases and angers the iggys by their ideology as well.
    if (model.iggyById.has(key)) model.policies.forEach(({ id }) => pushes.set(id, policyPush(bloc, model, id, key, 1)));
    const claims = model.statutes.filter(({ id }) => id !== PALACE).flatMap(statute => {
        const held = claimOf(bloc, model, statute.id);
        return statute.claims.filter(claim => claim !== held).map(({ id }) => [id, (pushes.get(id) ?? 0) - (pushes.get(held.id) ?? 0)]);
    });
    const isPolicy = from => model.policyById.has(from);
    const passes = from => ['claim', 'situation', 'event', 'choice'].includes(model.kinds.get(from));
    const isIdle = ([from]) => isPolicy(from) && !bloc.values[from];
    const isNoticeable = ([, push]) => Math.abs(push) >= NOTICEABLE_PUSH;
    const all = [...pushes].filter(isNoticeable).filter(([from]) => bloc.values[from] > 0 || !passes(from));
    const made = list => list.map(([from, push]) => {
        const value = bloc.values[from];
        return pushOf(ctx, from, push, trend, isPolicy(from) ? shareOf(ctx, from, key, value) : Math.min(1, value));
    });
    const own = model.iggyById.has(key) ? governmentPushes(ctx, key) : [];
    return {
        movers: [...made(all.filter(item => !isIdle(item))), ...own],
        idle: made([...all.filter(isIdle), ...claims.filter(isNoticeable)])
    };
}

// What is under a flow (idleMovers), in words.
const IDLE_NOTE = 'Policies and statutes that would move it too, once enacted';

// A key that counts what is not in force, after its icon, and under it, once it is pressed, and until
// it is again, what shows that (content). id: what the sheet remembers it by, across renders
// (idleShown, data-idle); note: what it counts, in words.
function idleKey({ idleShown }, { id, icon, count, note }, content) {
    const box = element('div');
    box.dataset.idle = id;
    box.append(content);
    const show = isOpen => opener.setAttribute('aria-expanded', String(isOpen));
    const opener = key('factsheet-idle-key icon-name btn-plain', `idle:${id}`, () => {
        const isOpen = !idleShown.has(id);
        if (isOpen) idleShown.add(id);
        else idleShown.delete(id);
        show(isOpen);
        if (isOpen) openUnder(opener, box);
        else unfold(box, false);
    });
    opener.append(iconImage(icon), element('span', '', `${count} more`));
    opener.title = note;
    show(idleShown.has(id));
    settle(box, idleShown.has(id));
    const node = element('div', 'factsheet-idle');
    node.append(opener, box);
    return node;
}

// The policies and the claims to statutes that would move a stat, or an iggy's approval, too, once
// enacted (moversOf), by its id: under its flow, which has only what is there to push (unlinked,
// flow.js), behind a key (idleKey).
const idleMovers = (ctx, id, pushes) => (pushes.length
    ? [idleKey(ctx, { id, icon: STAMP_ICON, count: pushes.length, note: IDLE_NOTE }, unlinked(pushes, IDLE_NOTE))]
    : []);

// The lines of what an event does: a line of chips each, with no name, as the icons tell
// money, a stat and an iggy apart; an empty one is left out.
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

// The flow of something that only moves others, a policy, a claim to a statute, a situation or
// an event: the stats it pushes on the left, or what else it moves (label), and the iggys on the
// right.
function outflow(icon, level, stats, iggys, label = 'Stats it moves') {
    return flow(icon, level, { pushes: stats, label }, { pushes: iggys, label: 'Iggys it moves' });
}

// ----------------------------------------------------------------- government

// What there is to know about a bloc's political capital, in words, for its tooltip, here and in
// the top bar (top-bar.js): what authority does to every cost, what the stances take, what the
// budget brings or takes under a regime that runs on profit, what wanes, and where that has it
// settle at this income (capitalTargetOf in world.js).
export function capitalNote(bloc, model) {
    const target = capitalTargetOf(bloc, model);
    const upkeep = capitalUpkeepOf(bloc, model);
    const profit = capitalProfitOf(bloc, model);
    return `Political capital, spent on changes, which cost ${percent(costFactorOf(bloc, model))} of their price at this authority`
        + (upkeep ? `; the stances take ${amountFormat.format(upkeep)} a turn` : '')
        + (Math.round(profit * 10) ? `; the ${profit > 0 ? 'surplus brings' : 'deficit takes'} ${amountFormat.format(Math.abs(profit))} a turn` : '')
        + (target === null ? '' : `. Left unspent, ${percent(model.rules.capital.wane)} of it wanes each turn, so it settles at ${amountFormat.format(target)} at this income: the more legitimacy, the higher`);
}

// The bloc's reserves, or once they run below zero its debt, in red, with what the budget
// adds or takes a turn; its meter is the debt's share of its limit, where the government
// defaults, and falls (world.js).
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
            level: bloc.values.debt, state: inDebt ? 'negative' : ''
        }
    });
}

// A preview's numbers, in gauges, as the top bar has those of the bloc played (top-bar.js): its
// capital, whose meter fills toward where it settles, its reserves, its legitimacy, and its
// popularity, with a line at the vote a win takes, where there are elections, short of which it
// is red.
function previewGauges(ctx) {
    const { model, bloc } = ctx;
    const { legitimacy, popularity } = bloc.values;
    const least = voteNeeded(bloc, model);
    return gaugeRow([
        filledGauge({
            label: 'Capital',
            icon: numberIcon('capital'),
            title: capitalNote(bloc, model),
            fill: {
                value: amountFormat.format(bloc.capital),
                level: bloc.capital > 0 ? bloc.capital / (capitalTargetOf(bloc, model) ?? bloc.capital) : 0
            }
        }),
        reservesGauge(ctx),
        filledGauge({
            label: 'Legitimacy',
            icon: numberIcon('legitimacy'),
            title: 'How firmly the coalition holds power: its share of all clout and its own approval',
            fill: { value: percent(legitimacy), level: legitimacy }
        }),
        filledGauge({
            label: 'Popularity',
            icon: numberIcon('popularity'),
            title: `Every iggy's approval, weighted by clout${least === null ? '' : `. It is the vote: winning an election takes ${percent(least)}`}`,
            fill: {
                value: popularityText(ctx, popularity), level: popularity, line: least,
                state: least !== null && popularity < least ? 'negative' : ''
            }
        })
    ]);
}

// The government at a glance, under the bloc's name and its regime, which a preview leaves to
// its popup's title (pois.js): its coalition and, where there are elections, the next one, how
// honest it is, by the step of their policy, and the vote it is heading for on the day, or would
// get now, with what winning with that would bring; then the rule its regime plays by; and once
// it has fallen, how. A preview has its numbers first (previewGauges). A new game starts from the
// play key of a bloc's POI popup (pois.js), which the turn key leads back to (turn.js).
function governmentSection(ctx) {
    const { model, world, bloc } = ctx;
    const { values } = bloc;
    const regime = model.regimeById.get(bloc.regime);
    const fallen = ctx.isPlayer && world.over;
    const least = voteNeeded(bloc, model);
    const votes = least !== null;
    const short = votes && values.popularity < least;
    const facts = [];
    if (fallen) facts.push({ name: 'Fallen', text: describeFall(ctx.game), className: 'is-negative' });
    facts.push({ name: 'Coalition', text: bloc.government.map(ctx.mark).join(', ') });
    if (votes && !fallen) {
        // A bloc not played is as a game with it starts, before its first turn.
        const left = electionIn(bloc, model, ctx.isPlayer ? world.turn : 0);
        // The vote on the day, once that is in sight (heading.js); until then, the one it would
        // be now.
        const ahead = ctx.isPlayer && !ctx.isPreview ? electionAhead(ctx.game) : null;
        const share = ahead?.share ?? values.popularity;
        const isLost = ahead ? !ahead.isWon : short;
        const prize = isLost ? 0 : mandateOf(bloc, model, share);
        const vote = ctx.isPreview ? '' : `: ${ahead ? 'heading for ' : ''}${voteAmount(formatVote(share))}, ${voteAmount(percent(least))} needed${isSome(prize) ? `, for ${capitalAmount(prize)}` : ''}`;
        const honesty = stepMark(model, ELECTIONS, values[ELECTIONS]);
        facts.push({ name: 'Election', text: `in ${turnsText(left)}${honesty ? `, by ${honesty}` : ''}${vote}`, className: isLost ? 'is-negative' : '' });
    }
    if (!fallen) facts.push({ name: regime.name, text: ctx.marks(regime.rule.desc) });
    const title = ctx.isPreview ? null : { ...SECTION_TITLES.government, text: ctx.blocName, info: regimeMark(model, bloc.regime), isTitle: true };
    return [titled(title, ...(ctx.isPreview ? [previewGauges(ctx)] : []), factLine(facts))];
}

// ----------------------------------------------------------------- stats

// What having more of a stat is, in words, by its nature (natureOf, numbers.js).
const NATURE_NOTES = {
    positive: 'The higher, the better.',
    negative: 'The higher, the worse.',
    neutrale: 'Neither good nor bad in itself.'
};

// What a stat does on its own (stats.json creep, world.js), for its tooltip and its details.
function creepNote(stat) {
    if (!stat.creep) return '';
    return `Left alone, it ${stat.creep > 0 ? 'rises' : 'falls'} a little every\u00a0${TURN}.`;
}

// What a press on a stat's gauge opens, or on a part of the affys' strip: what it is,
// what there is to know about it (notes), what moves it, and what it moves, by the effects and by the
// rules (ruledPushes), and what would move it too, once enacted (idleMovers). trend: what more of it
// means (toneOf).
function statDetails(ctx, id, { desc, notes, trend }) {
    const { stats, iggys } = pushesFrom(ctx, id);
    const { movers, idle } = moversOf(ctx, id, trend);
    return [
        element('p', 'factsheet-details-label', ctx.marks(desc)),
        element('p', 'factsheet-details-change', notes),
        flow(
            keyName(ctx.game, ctx.blocKey, id).icon, ctx.bloc.values[id],
            { pushes: movers, into: true, label: 'Moved by' },
            { pushes: [...stats, ...ruledPushes(ctx, id), ...iggyPushes(ctx, iggys, NOTICEABLE_PUSH)], label: 'Moves' },
            { sum: measureOf(ctx, id) }
        ),
        ...idleMovers(ctx, id, idle)
    ];
}

// How a stat stands, by the situations that watch it (world.js situationsOf), its crisis, and its
// boom, if it has one: { state, line, notes }. state is "negative" while the crisis is in force,
// and "positive" while the boom is; line, where the one in force ends, or while neither is, where
// the crisis begins, as their own bars have it (situationsSection); and notes, the lines of both,
// in words.
function standingOf(ctx, id) {
    const watching = situationsOf(ctx.bloc, ctx.model)
        .filter(({ situation }) => situation.key === id)
        .sort((a, b) => a.situation.good - b.situation.good);
    const nextLine = ({ situation, active }) => (active ? situation.ends : situation.line);
    const inForce = watching.find(({ active }) => active);
    const marked = inForce ?? watching.find(({ situation }) => !situation.good);
    return {
        state: inForce ? (inForce.situation.good ? 'positive' : 'negative') : '',
        line: marked ? nextLine(marked) : null,
        notes: watching.map(item => {
            const { situation, active } = item;
            return `${ctx.mark(situation.id)} ${active ? 'lasts until it is back' : 'begins'} ${situation.rises === active ? 'below' : 'above'} ${percent(nextLine(item))}.`;
        })
    };
}

// How a stat stands, for its gauge (statsSection) and for its place round the globe (ringLooks):
// { value, state, line, heading, notes, title, signs }: its value, what standingOf has on it, where
// it is heading (heading.js), what there is to know about it, in words, and the same after what it
// is, for its tooltip, and the signs of its crisis and its boom, of the situations that count for
// now (situationsNow), as keys that open them (show).
function statLook(ctx, stat, situations, show) {
    const { state, line, notes: standing } = standingOf(ctx, stat.id);
    const heading = ctx.heading(stat.id, { trend: stat.trend });
    const notes = [NATURE_NOTES[natureOf(stat)], ...standing, creepNote(stat), headingNote(heading)].filter(Boolean).join(' ');
    return {
        value: ctx.bloc.values[stat.id], state, line, heading, notes,
        title: plainText(`${ctx.marks(stat.desc)} ${notes}`),
        signs: situations.filter(({ situation }) => situation.key === stat.id).map(item => signKey(item, id => show('situations', id)))
    };
}

// The bloc's stats, in the model's order, in gauges, and in the title bar how many of them
// got better last turn, and worse, after a line that goes up or down: the value, and how far it
// moved last turn, in the color of what that means for the stat. The value and the meter are in
// the color of how the stat stands (standingOf), and of none while nothing is wrong with it, so
// what needs looking at stands out, whichever way the stat is better, with the sign of its
// crisis or its boom at the end of that line, which opens it under Situations (signKey);
// the meter has a mark at its line, and another where the stat of the bloc played is heading,
// unless it is heading nowhere. A press on one opens what it is, what moves it, and what it moves.
// The affys have a section of their own.
function statsSection(ctx, { openDetails, show }) {
    const { model } = ctx;
    const stats = model.stats.filter(stat => !model.affys.includes(stat.id));
    const moving = ctx.isPlayer && !ctx.isPreview ? stats : [];
    const now = situationsNow(ctx);
    const info = [true, false].map(isGood => {
        const names = moving.filter(stat => toneOf(lastMove(stat.id), stat.trend) === (isGood ? 'positive' : 'negative'))
            .map(stat => `${stat.name} ${points(lastMove(stat.id))}`);
        return signed(names, isGood, isGood ? 'rising' : 'falling', `${plural(names.length, 'stat')} ${isGood ? 'better' : 'worse'} than last turn`);
    });
    return [listed({ ...SECTION_TITLES.stats, info }, 'factsheet-gauges', stats.flatMap(stat => {
        const { value, state, line, heading, notes, title, signs } = statLook(ctx, stat, now, show);
        const { node, key: opener, fill } = createGauge({
            label: stat.name,
            icon: kindIcon('stat'),
            title,
            does: 'Opens what moves it',
            press: () => details.toggle()
        });
        fill({ value: percent(value), level: value, state, line, heading, signs, ...ctx.moving(stat.id, stat.trend) });
        opener.dataset.focusKey = `details:${stat.id}`;
        const details = detailsOf(stat.id, openDetails, node, () => statDetails(ctx, stat.id, { desc: stat.desc, notes, trend: stat.trend }), shown => {
            opener.setAttribute('aria-expanded', String(shown));
            node.classList.toggle('is-open', shown);
        });
        return [node, details.box];
    }))];
}

// ----------------------------------------------------------------- affys

// What the undecided are (the derived key neutrality, model.js), in words, as the data files
// say it of each affy.
const NEUTRALITY_DESC = 'The people no movement has won over. A movement that grows wins them over first; once none are left, it only grows at the others\' expense.';

// The parts of the affys' strip, from one end to the other: the first affy of each
// opposed pair, in their order (rules.json ideology pairs), the undecided, then the others the
// other way round, so each stands across from its opposite.
function splitOrder({ rules }) {
    const { pairs } = rules.ideology;
    return [...pairs.map(([one]) => one), 'neutrality', ...pairs.map(([, other]) => other).reverse()];
}

// How the bloc's people split between the affys and the undecided, in a strip
// (stripPart): each affy's part is the deeper the closer its zealots are to rising, and
// red once they are about to, or have. A press on a part opens its gauge, as a stat's, with its
// support by the icon that stands for that (SUPPORT, game-news.js), then what it is, what moves
// it, and what it moves. The title bar counts the affys whose zealots are
// out, and those whose may rise, as the iggys' does those that may revolt (tally), then has the
// icon and the share of the one that leads.
function affysSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const strip = element('div', 'factsheet-strip');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'How the people split');
    const boxes = splitOrder(model).map(id => {
        const { name, icon } = keyName(ctx.game, ctx.blocKey, id);
        const value = bloc.values[id];
        const zealots = model.situations.find(situation => situation.key === id && situation.rises && !situation.good);
        const heading = ctx.heading(id, { trend: 'neutral' });
        const desc = model.statById.get(id)?.desc ?? NEUTRALITY_DESC;
        // What its share of the people is, by its icon; the undecided support none.
        const measure = measureMark(model, id);
        const unit = measure ? `\u00a0${measure}` : '';
        const notes = [
            NATURE_NOTES.neutrale,
            zealots ? `Past ${percent(zealots.line)}${unit}, its zealots rise: ${ctx.mark(zealots.id)}.` : '',
            headingNote(heading, 'it is', unit)
        ].filter(Boolean).join(' ');
        const part = stripPart(key('btn-plain', `details:${id}`, () => details.toggle()), icon, {
            share: value,
            depth: zealots ? Math.min(1, value / zealots.line) : 0,
            tone: zealots && value >= zealots.ends ? 'negative' : '',
            title: `${name}: ${percent(value)}. ${plainText(ctx.marks(desc))} ${plainText(notes)}`
        });
        part.setAttribute('aria-label', `${name}: ${percent(value)}. Opens what moves it`);
        strip.append(part);
        const details = detailsOf(id, openDetails, strip, () => [
            gaugeRow([filledGauge({ label: name, icon, fill: { value: percent(value), unit: measure, level: value, nature: 'neutrale', heading, ...ctx.moving(id, 'neutral') } })]),
            ...statDetails(ctx, id, { desc, notes, trend: 'neutral' })
        ], shown => {
            part.setAttribute('aria-expanded', String(shown));
            part.classList.toggle('is-open', shown);
        });
        return details.box;
    });
    const [leader] = model.affys.slice().sort((a, b) => bloc.values[b] - bloc.values[a]);
    const share = percent(bloc.values[leader]);
    const zealots = situationsNow(ctx).filter(({ situation }) => model.affys.includes(situation.key) && situation.rises);
    const named = situation => plainText(ctx.mark(situation.key));
    const info = [
        tally(zealots, true, false, named, count => `${plural(count, 'affy')} whose zealots are out`),
        tally(zealots, false, false, named, count => `${plural(count, 'affy')} whose zealots may rise`),
        labelled(element('span', '', `${iconMark(affyIcon(leader))}\u00a0${share}\u00a0${SUPPORT}`), `${plainText(ctx.mark(leader))} lead with ${share} support`)
    ];
    return [titled({ ...SECTION_TITLES.affys, info }, strip, ...boxes)];
}

// ----------------------------------------------------------------- situations and events

// The situations that count for now, as world.js situationsOf has them: the ones the bloc is in,
// those near their lines, and those on their way, each with the turns left to its beginning, or
// to its end (turns), or null.
const situationsNow = ctx => situationsOf(ctx.bloc, ctx.model)
    .map(item => ({ ...item, turns: ctx.turnsTo(item.situation.id) }))
    .filter(({ active, near, turns }) => active || near || turns !== null);

// The sign of one of them, and how it stands, in words: near its line, looming, once it is on its
// way there, active, while it is in force, or easing, once it is on its way out, back inside its
// lines or with its end in sight.
function situationSign({ situation, active, near, turns }) {
    const [state, stands] = active
        ? (near || turns !== null ? ['easing', 'in force, but easing'] : ['active', 'in force'])
        : (turns !== null ? ['looming', 'on its way'] : ['near', 'near its line']);
    const soon = turns === null ? '' : `: as things stand, it ${active ? 'ends' : 'begins'} in ${plural(turns, 'turn')}`;
    return { sign: signOf(situation.good, state), words: `${stands}${soon}` };
}

// The same in order: the bad ones the bloc is in, then the good ones, then those on their way, the
// soonest first, then those no more than near.
function situationsInOrder(ctx) {
    const rank = item => (item.active ? (item.situation.good ? 1 : 0) : item.turns !== null ? 2 : 3);
    return situationsNow(ctx).sort((a, b) => rank(a) - rank(b) || (a.active ? 0 : a.turns - b.turns));
}

// The sign of one of them wherever it stands without its line, by its stat's name or on the globe:
// a key, which opens the situation (press, given its id), with its name (data-label) and how it
// stands in its tooltip.
function signKey(item, press) {
    const { id, name } = item.situation;
    const { sign, words } = situationSign(item);
    const node = key('factsheet-sign-key btn-plain', `sign:${id}`, () => press(id));
    node.append(sign);
    node.dataset.label = name;
    node.title = `${name}, ${words}`;
    node.setAttribute('aria-label', `${node.title}. Opens it under Situations`);
    return node;
}

// The situations of the bloc played, by their signs (signKey), for the globe (globe-signs.js).
export function situationKeys(game, press) {
    const ctx = blocContext(game.world.blocKey, game, { controls: false, isPreview: false });
    return situationsInOrder(ctx).map(item => signKey(item, press));
}

// How many of them are in force, or are not yet (inForce), of the good ones or of the bad ones,
// for a title bar (signed); the sign of those that are not yet is lit if any of them is on its
// way. nameOf: what one goes by in its tooltip, which adds the turns left to it; words: what
// that says of so many.
function tally(items, inForce, isGood, nameOf, words) {
    const some = items.filter(({ situation, active }) => active === inForce && situation.good === isGood);
    const names = some.map(({ situation, turns }) => `${nameOf(situation)}${inForce || turns === null ? '' : ` in ${plural(turns, 'turn')}`}`);
    const state = inForce ? 'active' : some.some(({ turns }) => turns !== null) ? 'looming' : 'near';
    return signed(names, isGood, state, words(some.length));
}

// What an iggy with too little clout for any say goes without (world.js marginalIggys).
const marginalLine = ({ model }) => `Below ${percent(model.rules.clout.marginal)}\u00a0${CLOUT}, they have no vote and no place in the coalition, and cause no dilemma, situation or revolt.`;

// What an iggy's revolt is, and how likely: its chance this turn (risk, revoltChance in
// world.js), or while it has none, the approval below which it can break out; worded as an
// affy's zealots are (affysSection).
function revoltLine({ model }, iggy, risk) {
    return risk > 0
        ? `They may revolt: ${revoltMark(model, iggy.id)}, ${chanceText(risk)} a\u00a0${TURN}.`
        : `Below ${percent(model.rules.revolt.below)}\u00a0${APPROVAL}, they can revolt: ${revoltMark(model, iggy.id)}.`;
}

// How likely a situation is to bring the government down, in its details: its revolution, or its
// defeat (overthrowName, game-news.js), at its chance while it lasts (world.js situationsOf), as an
// affy's zealots can rise, or a war be lost; and for one that watches an iggy's approval fall, that
// iggy's revolt (revoltLine), as the iggys' section has it. Null for neither.
function dangerLine(ctx, entry) {
    const { model, bloc } = ctx;
    const { situation, active, chance } = entry;
    const parts = [];
    if (situation.revolution) {
        parts.push(active
            ? { text: `${overthrowName(model, situation.id)}: ${chanceText(chance)} a\u00a0${TURN} while it lasts.`, className: chance > 0 ? 'is-negative' : '' }
            : { text: 'Once it begins, it can overthrow the government.' });
    }
    const iggy = situation.rises ? null : model.iggyById.get(situation.key);
    if (iggy) {
        const risk = revoltChance(bloc, model, iggy.id);
        parts.push({ text: revoltLine(ctx, iggy, risk), className: risk > 0 ? 'is-negative' : '' });
    }
    if (!parts.length) return null;
    const line = element('p', 'factsheet-details-change');
    parts.forEach((part, index) => {
        if (index) line.append(' ');
        line.append(element('span', part.className ?? '', part.text));
    });
    return line;
}

// The situations the bloc is in, those on their way (turnsTo, heading.js), and those near their
// lines (world.js situationsOf), each an entry: the key that sets it off, where that stands, in
// a bar with a mark at the line it is to cross next, where the situation begins, or once it
// has, where it ends, and another where it is heading, in the color of what that means for the
// situation, so the situation is about to begin, or to end, where the second is past the first;
// and its sign, a red one for a bad situation and a green one for a good one (signOf), whose
// shape says how it stands: near its line, looming, once it is on its way there, active, while
// it is in force, or easing, once it is on its way out, back inside its lines or with its end in
// sight. The turns left to its beginning, or to its end, if that is on its way, go before the
// sign, so the signs line up, as triangles (countdown.js), in green for good news, such as the
// end of a bad one, and in red for bad. It opens what it is, where it begins and ends, how likely
// it is to bring the government down (dangerLine), and what it moves. The bad ones the bloc is in
// come first, then the good ones, then those on their way, the soonest first, then those no more
// than near; and after them all, but in a preview, the events still felt (feltEvents). The title bar
// counts the bad ones and the good ones in force, then the bad ones looming and the good ones in
// reach (tally), then the events, by their icon.
function situationsSection(ctx, openDetails) {
    const { model, bloc } = ctx;
    const items = situationsInOrder(ctx);
    const felt = ctx.isPreview ? [] : feltEvents(ctx);
    const info = [
        ...[true, false].flatMap(inForce => [false, true].map(good => tally(items, inForce, good, ({ name }) => name,
            count => `${plural(count, `${good ? 'good' : 'bad'} situation`)} ${inForce ? 'in force' : good ? 'in reach' : 'looming'}`))),
        felt.length ? labelled(element('span', '', `${iconMark(kindIcon('event'))}\u00a0${felt.length}`), `${plural(felt.length, 'event')} still felt: ${felt.map(({ item }) => item.name).join(', ')}`) : null
    ];
    const nodes = items.flatMap(item => {
        const { situation, active, level, near, turns } = item;
        const what = watchedMark(ctx.game, ctx.blocKey, situation.key);
        const tone = !active || near ? 'neutrale' : situation.good ? 'positive' : 'negative';
        const [rises, falls] = situation.rises ? ['above', 'below'] : ['below', 'above'];
        const { sign, words } = situationSign(item);
        const figure = element('span', 'factsheet-entry-figure');
        // The turns left to its beginning, or to its end, in the color of what that means.
        if (turns !== null) figure.append(countdown(turns, natureClass(active !== situation.good)));
        figure.append(sign);
        labelled(figure, `A ${situation.good ? 'good' : 'bad'} situation, ${words}`);
        const when = turns === null ? '' : `, about ${turnsText(turns)} from now`;
        // More of its key is good news for one that is good and rises, or that is neither.
        const heading = ctx.heading(situation.key, { trend: situation.good === situation.rises ? 'positive' : 'negative' });
        const story = [
            active
                ? `Began once ${what} went ${rises} ${percent(situation.line)}; it ends once it is back ${falls} ${percent(situation.ends)}${when}.`
                : `Begins once ${what} goes ${rises} ${percent(situation.line)}${when}; it stands at ${percent(level)}.`,
            headingNote(heading)
        ].filter(Boolean);
        const { nodes: made, line } = entry(openDetails, {
            id: situation.id,
            icon: kindIcon('situation'),
            name: situation.name,
            title: 'What it is, where it begins and ends, and what it moves',
            figure,
            of: ctx.mark(situation.key),
            ofMark: measureMark(model, situation.key),
            ofTitle: what,
            gauge: ctx.isPreview ? null : bar({ level, tone, line: active ? situation.ends : situation.line, heading }),
            level: percent(level),
            fill: () => {
                const { stats, iggys } = pushesFrom(ctx, situation.id);
                const danger = dangerLine(ctx, item);
                return [
                    element('p', 'factsheet-details-label', ctx.marks(situation.desc)),
                    element('p', 'factsheet-details-change', story.join(' ')),
                    ...(danger ? [danger] : []),
                    outflow(kindIcon('situation'), bloc.values[situation.id], stats, iggyPushes(ctx, iggys))
                ];
            }
        });
        if (line) line.title = plainText(story.join('\n'));
        return made;
    });
    nodes.push(...felt.flatMap(event => eventNodes(ctx, event, openDetails)));
    if (!nodes.length) nodes.push(element('p', 'factsheet-empty', 'None for now'));
    return [listed({ ...SECTION_TITLES.situations, info }, 'factsheet-entries', nodes)];
}

// The events the bloc still feels (world.js), until what they do has faded: each event, and
// each option chosen in a dilemma, as { item, left }, with how much of it is left, the one with
// the most first. One that pushes nothing has nothing to show.
function feltEvents({ model, bloc }) {
    return [...model.fades.keys()]
        .filter(key => bloc.values[key] > 0 && model.outgoing.has(key))
        .map(key => ({ item: model.eventById.get(key) ?? model.choiceById.get(key), left: bloc.values[key] }))
        .sort((a, b) => b.left - a.left);
}

// One of them, an entry with what it is (an event, a dilemma, or the dilemma an option was chosen
// in), how much of it is left, and the turns it has to go; it opens what it is and what it moves.
function eventNodes(ctx, { item, left }, openDetails) {
    const turns = Math.max(1, Math.round(left * item.lasts));
    const figure = element('span', 'factsheet-entry-figure');
    figure.append(countdown(turns));
    const { icon, beside, title: whose } = looksOf(ctx, item.id);
    return entry(openDetails, {
        id: item.id,
        icon,
        name: item.name,
        title: 'What it is, and what it moves while it fades',
        beside: beside ? [labelled(element('span', 'factsheet-beside', beside), whose)] : [],
        figure: labelled(figure, `What it does has faded in ${plural(turns, 'turn')}`),
        // A choice knows its dilemma (model.js); an event has its options, if it is one.
        of: item.event ? ctx.mark(item.event) : item.options.length ? 'Dilemma' : 'Event',
        gauge: bar({ level: left, tone: item.good ? 'positive' : '' }),
        level: percent(left),
        fill: () => {
            const { stats, iggys } = pushesFrom(ctx, item.id);
            return [
                element('p', 'factsheet-details-label', ctx.marks(item.desc)),
                element('p', 'factsheet-details-change', `At ${percent(left)} of its strength, it fades over ${turnsText(item.lasts)}: ${turnsText(turns)} to go.`),
                outflow(icon, left, stats, iggyPushes(ctx, iggys))
            ];
        }
    }).nodes;
}

// ----------------------------------------------------------------- iggys

// What the government can do to an iggy (world.js setStance), as its keys' labels.
const STANCES = { bolster: 'Bolster', suppress: 'Suppress' };
// The icons of the coalition, a lit banner, as each of its iggys has in its row; of being out of it, a
// hollow one; and of the stances, their keys, lit.
const COALITION_ICON = 'assets/interface/coalition.svg';
const OUTSIDE_ICON = 'assets/interface/coalition-out.svg';
const STANCE_ICONS = { bolster: 'assets/interface/bolster.svg', suppress: 'assets/interface/suppress.svg' };

// A move on an iggy is what one of its keys makes (moveKey), as the bloc stands:
//   isOn     whether what the key stands for is so
//   title    what a press does, and brings, in words
//   error    why the engine would refuse it (one of ERRORS), if it would
//   after    the bloc as the move would leave it
//   cost     what it costs, { text, className }
//   make     makes it

// What a move would do to the government's support, each part of it by its icon.
function supportText(ctx, after) {
    const { legitimacy, popularity } = supportOf(after, ctx.model);
    return `you would have ${percent(legitimacy)}\u00a0${LEGITIMACY} and ${voteAmount(popularityText(ctx, popularity))}`;
}

// The iggy's banner brings it into the coalition, or takes it out.
function coalitionMove(ctx, iggy, { tier, isInside }) {
    const { model, bloc } = ctx;
    const ids = isInside ? bloc.government.filter(id => id !== iggy.id) : [...bloc.government, iggy.id];
    // A government does not suppress its own partners (world.js setGovernment).
    const stances = Object.entries(bloc.stances ?? {}).filter(([id, stance]) => stance !== 'suppress' || !ids.includes(id));
    const after = { ...bloc, government: ids, stances: Object.fromEntries(stances) };
    const cost = governmentChangeCost(bloc, model, ids);
    const isShort = cost > bloc.capital;
    return {
        isOn: isInside,
        title: `${isInside ? 'Out of' : 'Into'} the coalition, for ${amountFormat.format(cost)} capital: ${plainText(supportText(ctx, after))}`,
        error: !ids.length ? 'iggys' : !isInside && tier === 'marginal' ? 'marginal' : isShort ? 'capital' : null,
        after,
        cost: { text: capitalAmount(cost), className: isShort ? 'is-negative' : '' },
        make: () => applyGovernment(ids)
    };
}

// Its two arrows each take up one of the government's stances toward it, the other one's in
// its place, or let it go: one bolsters it, the other suppresses it, never a partner in the
// coalition. What a stance costs is what it takes of the capital a turn brings.
function stanceMove(ctx, iggy, { isInside }, stance) {
    const { model, bloc } = ctx;
    const rule = model.rules.stances[stance];
    const isOn = bloc.stances?.[iggy.id] === stance;
    const next = isOn ? null : stance;
    const after = { ...bloc, stances: { ...bloc.stances, [iggy.id]: next } };
    const [upkeep, upkeepAfter] = [bloc, after].map(state => capitalUpkeepOf(state, model));
    const isShort = !isOn && upkeepAfter > bloc.capital;
    return {
        isOn,
        title: isOn
            ? `${STANCES[stance]}: takes ${amountFormat.format(rule.upkeep)} capital a turn. Let go, ${plainText(supportText(ctx, after))}`
            : `${STANCES[stance]}: clout ×${rule.clout}, approval ${rule.approval >= 0 ? 'up' : 'down'}, for ${amountFormat.format(rule.upkeep)} capital a turn: ${plainText(supportText(ctx, after))}`,
        error: stance === 'suppress' && isInside ? 'coalition' : isShort ? 'capital' : null,
        after,
        cost: { text: `${signedFormat.format(upkeep - upkeepAfter)}\u00a0${CAPITAL}`, className: isShort ? 'is-negative' : '' },
        make: () => applyStance(iggy.id, next)
    };
}

// A key that makes a move on an iggy. It has no words, so label names it for a screen reader.
// It stays as the bloc changes, with its move as that then is (set), so what it shows eases
// from one to the other (factsheet.css). While it is pointed at, or has the focus from the
// keyboard, it makes ready for a press (is-aimed), and tell(move) shows what that would bring,
// until stop() takes it back. A move the engine would refuse dims it, but a press still says
// why; it tells what the move would bring only while nothing but the capital is missing.
// press(move) makes the move, and returns the engine's error, if it is refused.
function moveKey(className, focusKey, label, { tell, stop, press }) {
    let move = null;
    let isTelling = false;
    const button = key(`${className} btn-plain`, focusKey, () => {
        isTelling = false;
        // How a press moves it, set before the move shows on it.
        button.classList.remove('is-aimed');
        button.classList.add('is-enacted');
        if (press(move)) button.classList.remove('is-enacted');
    });
    button.setAttribute('aria-label', label);
    const leave = () => {
        isTelling = false;
        button.classList.remove('is-aimed');
        stop();
    };
    const aim = () => {
        if (move.error && move.error !== 'capital') {
            if (isTelling) leave();
            return;
        }
        isTelling = true;
        button.classList.remove('is-enacted');
        button.classList.toggle('is-aimed', !move.error);
        tell(move);
    };
    button.addEventListener('pointerenter', aim);
    button.addEventListener('pointerleave', leave);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) aim(); });
    button.addEventListener('blur', leave);
    const set = next => {
        move = next;
        const { isOn, title, error } = move;
        button.setAttribute('aria-pressed', String(isOn));
        button.setAttribute('aria-disabled', String(Boolean(error)));
        button.title = plainText(error ? `${title}\n${errorText(error)}` : title);
        if (isTelling) aim();
    };
    return { button, set };
}

// How an iggy stands in the bloc: its share of all clout, and its tier; its approval, where
// that is heading, its mood, and the mood's tone, "negative" for the first (angry) and
// "positive" for the last two (happy, loyal); its chance of a revolt this turn; whether it is
// in the coalition; and the affy it leans toward, if any.
function iggyStanding(ctx, iggy, share) {
    const { model, bloc } = ctx;
    const { moods } = model.rules;
    const approval = bloc.values[iggy.id];
    const mood = moodOf(approval, model);
    const rank = moods.findIndex(item => item.name === mood);
    const [affy, pull] = model.affys
        .map(id => [id, ideologyOf(bloc, model, iggy.id, id)])
        .sort((a, b) => b[1] - a[1])[0];
    return {
        share, tier: cloutTier(share, model),
        approval, heading: ctx.heading(iggy.id),
        mood, tone: rank === 0 ? 'negative' : rank >= moods.length - 2 ? 'positive' : '',
        risk: revoltChance(bloc, model, iggy.id),
        isInside: bloc.government.includes(iggy.id),
        leaning: pull >= LEANING ? affy : null
    };
}

// Where an iggy's approval is heading, in words.
const approvalNote = heading => headingNote(heading, 'they are', `\u00a0${APPROVAL}`);

// What a press on an iggy opens: who they are, how they stand, what moves their approval, and what
// would move it too, once enacted (idleMovers).
function iggyDetails(ctx, iggy, { approval, heading, mood, tier, risk, isInside, leaning }) {
    const { movers, idle } = moversOf(ctx, iggy.id);
    return [
        element('p', 'factsheet-details-label', ctx.marks(iggy.desc)),
        element('p', 'factsheet-details-change', [
            `${mood}, with ${tier} clout${isInside ? ', in the coalition' : ''}.`,
            leaning ? `Leans toward the ${ctx.mark(leaning)}.` : '',
            approvalNote(heading),
            tier === 'marginal' ? marginalLine(ctx) : revoltLine(ctx, iggy, risk)
        ].filter(Boolean).join(' ')),
        // What pleases them on the left, and what angers them on the right.
        flow(
            iggyIcon(iggy.id), approval,
            { pushes: movers.filter(item => item.push > 0), into: true, label: 'Raised by' },
            { pushes: movers.filter(item => item.push < 0), into: true, label: 'Lowered by' },
            { sum: measureOf(ctx, iggy.id) }
        ),
        ...idleMovers(ctx, iggy.id, idle)
    ];
}

// How all the clout is split among the iggys, in the bloc as it is, or as a move on the iggy aimed
// would leave it (after): { now, then, risky, looks }: each one's share before and after
// (cloutShares, world.js), those that may revolt, and how each one's part looks, as [id, look]
// (strip.js setPart). The coalition's come first, and deeper, and those that may revolt are in red;
// the parts keep that order whatever the move, and on the aimed iggy's is the share it would have, if
// that changes, in the color of the way it goes. One whose clout is too little for any say, or would
// be, is dimmed.
function cloutSplit(ctx, after = ctx.bloc, aimed = null) {
    const { model, bloc } = ctx;
    const [now, then] = [bloc, after].map(state => cloutShares(state, model));
    const ids = [...now.keys()].sort((a, b) => bloc.government.includes(b) - bloc.government.includes(a) || now.get(b) - now.get(a));
    const risky = ids.filter(id => revoltChance(after, model, id) > 0);
    const looks = ids.map((id, place) => {
        const share = then.get(id);
        const isIn = after.government.includes(id);
        const isDimmed = cloutTier(share, model) === 'marginal';
        const moved = id === aimed && Math.abs(share - now.get(id)) >= STILL ? toneOf(share - now.get(id)) : null;
        return [id, {
            share, order: place, isAimed: id === aimed, isDimmed,
            depth: isIn || moved ? 1 : 0,
            tone: moved ?? (risky.includes(id) ? 'negative' : ''),
            figure: moved ? percent(share) : '',
            title: `${ctx.name(id)}: ${percent(share)} of all clout${isDimmed ? ', too little for any say' : ''}${isIn ? ', in the coalition' : ''}${risky.includes(id) ? ', and may revolt' : ''}`
        }];
    });
    return { now, then, risky, looks };
}
// What a part's key says to a screen reader, after its title.
const PART_OPENS = 'Opens who they are and what moves their approval';

// The stats of the bloc played, but its affys, and its iggys, as its sections have them, for the
// rings round the globe (bloc-rings.js): { stats, iggys }, each stat's { id, name }, with how it
// stands (statLook), and each iggy's { id, icon, look, label }, with the look of its part of the
// clout (cloutSplit). show: what opens one of the sections on something in it (government.js).
export function ringLooks(game, show) {
    const { model, world } = game;
    const ctx = blocContext(world.blocKey, game, { controls: false, isPreview: false });
    const situations = situationsNow(ctx);
    return {
        stats: model.stats.filter(({ id }) => !model.affys.includes(id)).map(stat => ({ id: stat.id, name: stat.name, ...statLook(ctx, stat, situations, show) })),
        iggys: cloutSplit(ctx).looks.map(([id, look]) => ({ id, icon: iggyIcon(id), look, label: `${look.title}. ${PART_OPENS}` }))
    };
}

// The iggys, live (LIVE_PARTS): how all the clout is split among them, in a strip
// (strip.js), and under it the iggys, each an entry, which its part of the strip opens too. Both
// stay on show, and are filled anew (update) every time the sheet is, and at once after a press on
// one of their keys, before the rest of it (view.makeMove): so what a press changes here moves to
// its new place, with nothing made anew around it as it does.
function iggysPart(blocKey, view) {
    let ctx = null;
    const strip = element('div', 'factsheet-strip');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'How the clout is split');
    const list = element('div', 'factsheet-entries');
    const note = noteLine({});
    const node = foldable(titled(SECTION_TITLES.iggys, strip, list, note), 'iggys', view);
    let info = titleInfo(null);
    node.querySelector(':scope > .title-bar').append(info);
    const parts = new Map();
    const rows = new Map();
    let shown = '';
    let order = { turn: null, ids: [] };
    let isTelling = false;

    // Has an iggy's part of the strip show whether its details are open, as its entry does.
    function showOpen(id) {
        const part = parts.get(id);
        if (!part) return;
        const isOpen = view.openDetails.has(id);
        part.setAttribute('aria-expanded', String(isOpen));
        part.classList.toggle('is-open', isOpen);
    }

    // Shows how the clout is split (cloutSplit): in the bloc as it is, or as a move on the iggy aimed
    // would leave it (after), while the key that makes it is pointed at. An iggy whose clout is too
    // little for any say, or would be, has no banner in its entry (is-marginal). The title bar sums
    // up how many may revolt, after the warning, and
    // the share of all clout the coalition holds, by its icon; and while a key is pointed at,
    // before that, the legitimacy and the popularity its move would leave, each, as that share,
    // by its icon, then how far it would move, in the color of the way it goes.
    function showClout(after = ctx.bloc, aimed = null) {
        const { model, bloc } = ctx;
        const { now, then, risky, looks } = cloutSplit(ctx, after, aimed);
        looks.forEach(([id, { isDimmed }]) => rows.get(id).nodes[0].classList.toggle('is-marginal', isDimmed));
        const support = aimed ? [bloc, after].map(state => supportOf(state, model)) : null;
        const state = JSON.stringify([looks, support]);
        if (state === shown) return;
        shown = state;
        const sums = [signed(risky.map(ctx.name), false, 'looming', `${plural(risky.length, 'iggy')} may revolt`)];
        if (support) {
            const [was, is] = support;
            const sum = (key, text) => ({
                text: `${text}\u00a0${iconMark(numberIcon(key))} ${points(is[key] - was[key])}`,
                className: changeClass(is[key] - was[key])
            });
            sums.push(sum('legitimacy', percent(is.legitimacy)), sum('popularity', popularityText(ctx, is.popularity)));
        }
        const heldIn = (split, { government }) => government.reduce((sum, id) => sum + split.get(id), 0);
        const held = heldIn(then, after);
        const change = held - heldIn(now, bloc);
        const coalition = `${iconMark(COALITION_ICON)}\u00a0${percent(held)}\u00a0${CLOUT}${aimed ? ` ${points(change)}` : ''}`;
        const next = titleInfo([...sums, labelled(element('span', aimed ? changeClass(change) : '', coalition), `The coalition: ${percent(held)} of all clout`)]);
        info.replaceWith(next);
        info = next;
        if (parts.size) {
            easeStrip(strip, () => looks.forEach(([id, look]) => setPart(parts.get(id), look)));
        } else {
            looks.forEach(([id, look]) => {
                parts.set(id, stripPart(key('btn-plain', `part:${id}`, () => rows.get(id).toggle()), iggyIcon(id), look));
                showOpen(id);
            });
            strip.append(...parts.values());
        }
        looks.forEach(([id, { title }]) => parts.get(id).setAttribute('aria-label', `${title}. ${PART_OPENS}`));
    }

    // An iggy's entry ({ nodes, update }), by its banner: its symbol on a faint cloth, as on a
    // regime's icon, where that stands for who holds power, and another cloth over it, lit,
    // with the symbol dark on it, which is down while the iggy is in the coalition
    // (factsheet.css). While the iggy has too little clout for any say, the faint cloth is gone
    // (showClout). It has the icon of the affy the iggy leans toward beside its name,
    // which is in the brighter text color for the coalition's; its clout, after the chance of
    // its revolt, in red after a warning sign, while there is one; and its approval in a bar,
    // in its mood's tone, with a mark where it is heading, and how far it moved last turn after
    // it, in the color of what that means. With controls, the banner is a key, and the entry ends
    // on the keys of the government's stance toward it, in one frame. A key pointed at tells what
    // its move would bring in the strip, the title bar and the mark, and what it costs in place of
    // the figure.
    function iggyRow(iggy, standing) {
        const { id } = iggy;
        const name = ctx.name(id);
        const figure = element('span', 'factsheet-entry-figure');
        const leaning = element('img', 'factsheet-leaning');
        const level = element('span', 'factsheet-entry-level');
        const change = element('span');
        const gauge = createBar();
        let filled = '';
        let resting = [];
        const showApproval = heading => gauge.fill({ level: standing.approval, tone: standing.tone, heading });
        const does = {
            tell: move => {
                isTelling = true;
                figure.replaceChildren(element('span', move.cost.className, move.cost.text));
                showApproval(ctx.heading(id, { after: move.after }));
                showClout(move.after, id);
            },
            stop: () => {
                isTelling = false;
                figure.replaceChildren(...resting);
                showApproval(standing.heading);
                showClout();
            },
            press: move => {
                isTelling = false;
                const error = view.makeMove(move.make, update);
                refuse(ctx, error);
                return error;
            }
        };
        const symbol = iconImage(iggyIcon(id));
        const cloth = element('span', 'factsheet-cloth');
        cloth.append(iconImage(iggyIcon(id)));
        const bannerKey = ctx.controls ? moveKey('factsheet-banner', `iggy:${id}`, `${name} in the coalition`, does) : null;
        const banner = bannerKey?.button ?? element('span', 'factsheet-banner');
        banner.append(symbol, cloth);
        const stances = element('span', 'factsheet-stance');
        stances.setAttribute('role', 'group');
        stances.setAttribute('aria-label', `Stance toward ${name}`);
        const stanceKeys = !ctx.controls ? [] : Object.keys(ctx.model.rules.stances).map(stance => {
            const { button, set } = moveKey(`factsheet-stance-key is-${stance}`, `stance:${id}:${stance}`, STANCES[stance], does);
            stances.append(button);
            return { stance, set };
        });
        const { nodes, details, line } = entry(view.openDetails, {
            id,
            banner,
            name,
            title: ctx.marks(iggy.desc),
            beside: [leaning],
            figure,
            ofMark: APPROVAL,
            ofTitle: 'Approval of the government',
            gauge: gauge.node,
            level,
            after: ctx.controls ? [change, stances] : [change],
            fill: () => iggyDetails(ctx, iggy, standing),
            onToggle: () => showOpen(id)
        });
        return {
            nodes,
            toggle: details.toggle,
            update: now => {
                standing = now;
                const { share, tier, approval, heading, risk, isInside, leaning: affy } = standing;
                nodes[0].classList.toggle('is-dimmed', !isInside);
                leaning.hidden = !affy;
                if (affy) {
                    leaning.src = affyIcon(affy);
                    leaning.title = leaning.alt = `Leans toward the ${plainText(ctx.mark(affy))}`;
                }
                const chance = chanceText(risk);
                figure.title = [`${percent(share)} of all clout: ${tier}`, risk > 0 ? `${chance} chance of a revolt this turn` : '', tier === 'marginal' ? plainText(marginalLine(ctx)) : ''].filter(Boolean).join('\n');
                resting = [
                    ...(risk > 0 ? [signOf(false, 'looming'), element('span', 'is-negative', chance)] : []),
                    element('span', 'is-quiet', `${percent(share)}\u00a0${CLOUT}`)
                ];
                figure.replaceChildren(...resting);
                showApproval(heading);
                // Its approval, and how far that moved last turn, neither of which a press moves.
                const { change: moved = '', tone = 'neutrale' } = ctx.moving(id);
                line.title = plainText([`Approval of the government${moved ? ', and how far it moved last turn' : ''}`, approvalNote(heading)].filter(Boolean).join('\n'));
                const state = JSON.stringify([approval, moved]);
                if (state !== filled) {
                    filled = state;
                    level.textContent = percent(approval);
                    change.hidden = !moved;
                    change.className = `factsheet-entry-change is-${tone}`;
                    change.textContent = moved;
                }
                if (bannerKey) {
                    bannerKey.set(coalitionMove(ctx, iggy, standing));
                } else {
                    banner.classList.toggle('is-raised', isInside);
                    banner.title = symbol.alt = isInside ? 'In the coalition' : '';
                }
                stanceKeys.forEach(({ stance, set }) => set(stanceMove(ctx, iggy, standing, stance)));
                details.refresh();
            }
        };
    }

    // Fills it all anew, for the bloc as it is now. The iggys go by clout as the turn began, so
    // no press moves an iggy from under the pointer. Their keys come and go with the player's
    // controls, as the government falls, or a new game starts.
    function update(now) {
        part.nodes = now ? [node] : [];
        if (!now) return;
        if (now.controls !== ctx?.controls) rows.clear();
        ctx = now;
        ctx.note = note;
        note.replaceChildren();
        const { model, bloc, world } = ctx;
        const shares = cloutShares(bloc, model);
        if (order.turn !== world.turn) order = { turn: world.turn, ids: [...shares.keys()].sort((a, b) => shares.get(b) - shares.get(a)) };
        placeNodes(list, order.ids.flatMap(id => {
            const iggy = model.iggyById.get(id);
            const standing = iggyStanding(ctx, iggy, shares.get(id));
            if (!rows.has(id)) rows.set(id, iggyRow(iggy, standing));
            rows.get(id).update(standing);
            return rows.get(id).nodes;
        }));
        if (!isTelling) showClout();
    }

    const part = { key: blocKey, nodes: [], update };
    return part;
}

// ----------------------------------------------------------------- laws

// How a law would go now (lawPassChance, world.js), a policy's to a level or a statute's to a
// claim, as the tone of what it means: likelier to pass than not, or to fail.
const voteTone = chance => (chance < 0.5 ? 'negative' : 'positive');

// Its chance, as a part of a line (partNodes).
function chancePart({ model, bloc }, id, to) {
    const chance = lawPassChance(bloc, model, id, to);
    return { text: `${percent(chance)} to pass`, className: `is-${voteTone(chance)}` };
}

// What a change costs in political capital, at the end of a line, as its last parts; what comes
// after it, if anything (rest), goes before the point.
function costParts({ bloc }, capital, rest = []) {
    const className = capital > bloc.capital ? 'is-negative' : '';
    return [
        { text: capitalAmount(capital), className },
        ...rest,
        { text: className ? `; not enough ${CAPITAL}.` : '.', className }
    ];
}

// What policies set to these levels, by id, would add to the balance a turn, or take from it, as
// parts of a line after what leads to it (before); none where that is next to nothing.
function balanceParts(ctx, before, levels) {
    const { model, bloc } = ctx;
    const money = budgetOf({ ...bloc, values: { ...bloc.values, ...levels } }, model).balance - budgetOf(bloc, model).balance;
    return Math.abs(money) < 0.05 ? [] : [{ text: before }, { text: `${ctx.money(money, true)} a\u00a0${TURN}`, className: money > 0 ? 'is-positive' : 'is-negative' }];
}

// A law on its way, in words: what it would do, and the turns left to its vote, with its
// chance to pass, as things stand.
function pendingText({ game, model, bloc }, law) {
    return `${lawText(game, law)} is on its way: ${turnsText(law.turnsLeft)} left, ${percent(lawPassChance(bloc, model, law.key, law.to))} to pass.`;
}

// The turns left to a law's vote (countdown.js), then its sign, which is that of neither good
// news nor bad.
function votedIn(turns) {
    const node = element('span', 'factsheet-entry-vote');
    node.append(countdown(turns), signOf(null, 'looming'));
    return labelled(node, `Comes to the vote in ${plural(turns, 'turn')}`);
}

// The laws on their way for the policies, or for the statutes (byId, model.js), for their title
// bar (signed).
function lawsTally({ bloc }, byId) {
    const laws = bloc.laws.filter(law => byId.has(law.key)).map(law => `${byId.get(law.key).name} in ${plural(law.turnsLeft, 'turn')}`);
    return signed(laws, null, 'looming', laws.length === 1 ? '1 law on its way' : `${laws.length} laws on their way`);
}

// The vote on a law, as it would go now (lawVote, world.js): all of its weight in a strip
// (stripPart), the iggys for the law first, in green, and the ones against it last, in red,
// the deeper the surer, with a mark in the middle (factsheet.css). Its words are in its
// tooltips, and in its label for a screen reader.
function voteStrip(ctx, id, to) {
    const { model, bloc } = ctx;
    const strip = element('div', 'factsheet-strip has-middle');
    const sides = { positive: ['For it', []], neutrale: ['Undecided', []], negative: ['Against it', []] };
    lawVote(bloc, model, id, to).votes.sort((a, b) => b.stance - a.stance).forEach(({ id: voter, weight, stance }) => {
        const lead = stance - 0.5;
        const tone = Math.abs(lead) < UNDECIDED ? 'neutrale' : lead > 0 ? 'positive' : 'negative';
        const [side, names] = sides[tone];
        names.push(ctx.name(voter));
        strip.append(stripPart(element('span'), iggyIcon(voter), {
            share: weight,
            depth: Math.abs(lead * 2),
            tone,
            title: `${ctx.name(voter)}: ${side.toLowerCase()}, with ${percent(weight)} of the vote`
        }));
    });
    strip.setAttribute('role', 'img');
    strip.setAttribute('aria-label', Object.values(sides).filter(([, names]) => names.length).map(([side, names]) => `${side}: ${names.join(', ')}.`).join(' '));
    return strip;
}

// The enact key of a policy or a statute, by its id and name: a press makes the change set
// beside it (make), and says why if the engine refuses it (refused, given its error). It rests
// until it is set to one, which it can enact if the capital covers it (set); hint: how to set
// one, until then; law: the one on its way, if there is one, which takes its place. It stamps
// as it enacts (factsheet.css), which the one that takes its place in the render that follows
// shows (view.enacted).
function enactKey(view, { id, name, law, hint, make, refused }) {
    const button = key('factsheet-enact', `enact:${id}`, () => {
        view.enacted = id;
        const error = make();
        if (!error) return;
        view.enacted = null;
        playSound('refuse');
        refused(error);
    });
    button.setAttribute('aria-label', `Enact ${name}`);
    button.append(...ENACT_PARTS.map(part => iconImage(ENACT_ICON, `is-${part}`)));
    button.classList.toggle('is-enacted', view.enacted === id);
    const set = (isChange, isCovered = false) => {
        button.disabled = !(isChange && isCovered);
        button.title = isChange ? 'Enact this change, as its details show it' : hint;
    };
    set(false);
    if (law) button.title = 'A law for it is already on its way';
    return { button, set };
}

// ----------------------------------------------------------------- statutes

// What a claim to a statute moves, as a flow, round the statutes' icon: the stats it does good and harm,
// and the iggy itself, which it pleases; and in the place of another (instead), if there is one,
// less all that the other did, which leaves with it, so the one that loses the statute shows as
// well. A regime in the place of another moves no stat of its own, but the policies it decrees,
// each by the level it would bring it to, and the iggys by those too.
function claimFlow(ctx, claim, instead = null) {
    const { model, bloc } = ctx;
    const icon = kindIcon('statute');
    const pushes = new Map();
    const add = (key, push) => pushes.set(key, (pushes.get(key) ?? 0) + push);
    [[claim, 1], [instead, -1]].forEach(([one, way]) => (model.outgoing.get(one?.id) ?? []).forEach(effect => add(effect.toKey, way * reachOf(effect))));
    if (claim.statute === PALACE) {
        if (instead) model.iggys.forEach(({ id }) => add(id, decreePush(bloc, model, claim.id, id)));
        const decrees = Object.entries(instead ? claim.policies : {})
            .map(([id, level]) => ({ ...pushOf(ctx, id, level - bloc.values[id], 'neutral'), name: `${model.policyById.get(id).name} ${percent(level)}` }))
            .filter(({ push }) => Math.abs(push) >= STILL);
        return outflow(icon, 1, decrees, iggyPushes(ctx, pushes), 'Policies it decrees');
    }
    const stats = model.stats.filter(({ id }) => Math.abs(pushes.get(id) ?? 0) >= STILL)
        .map(({ id, trend }) => pushOf(ctx, id, pushes.get(id), trend));
    return outflow(icon, 1, stats, iggyPushes(ctx, pushes));
}

// What a regime would bring as it comes in, as parts of a line: what it does to the government's
// support, and what its decrees do to the balance a turn.
function regimeParts(ctx, { id, policies }) {
    return [{ text: `As it comes in, ${supportText(ctx, { ...ctx.bloc, regime: id })}` }, ...balanceParts(ctx, '. Its decrees come to ', policies), { text: '.' }];
}

// The statutes, each an entry on one line (.is-statutes, factsheet.css): in place of a bar, the
// iggys that claim it in a strip (strip.js), a part each and all as wide, the holder's lit, with
// its symbol dark on it, as an iggy's banner in the coalition is. With controls, the others' are
// tinted by how a vote to hand the statute over to them would go, as the steps of a policy's
// slider are; each part is a key, which picks its claim, and opens the entry on it, for an enact
// key to enact; the holder's, or a second press, takes it back. While a law is on its way, the
// entry has the turns left to its vote before the strip, and the part it goes to framed. Its
// details start with the statute's name and that of the claim in force, or the one picked, in the
// color of the vote on it, or the one the law is for; then what the statute is, who has that
// claim, and what it is; what handing it over takes, how the iggys would vote on it, and what
// that moves (claimFlow). A preview shows the holder's icon alone, in place of the strip. The
// title bar counts the laws on their way, and the statutes each holder has, the one with the most
// first.
//
// The palace comes first, on a row of its own, as all the others lead to it. Its claims are the
// regimes, by their own icons, and its details have the rule each plays by. One whose iggy has
// yet to hold all else it claims for long enough (claimWait, world.js) can be picked, for what
// it would bring (regimeParts) and what it still takes (waitParts), but not enacted. Its part
// has no tint until that iggy holds all of it, only the deeper a grey the closer it has come. A
// preview leaves the palace out, as its popup's title has the regime (pois.js).
function statutesSection(ctx, view) {
    const { model, bloc } = ctx;
    const holders = new Map();
    const nodes = model.statutes.filter(({ id }) => id !== PALACE || !ctx.isPreview).flatMap(statute => {
        const isPalace = statute.id === PALACE;
        const held = claimOf(bloc, model, statute.id);
        if (held.iggy) holders.set(held.iggy, [...(holders.get(held.iggy) ?? []), statute.name]);
        const waits = new Map(statute.claims.map(claim => [claim, claimWait(bloc, model, claim.id)]));
        const law = bloc.laws.find(item => item.key === statute.id);
        const hasKeys = ctx.controls && !law;
        const cost = statuteChangeCost(bloc, model, statute.id);
        // The claim its details are about: the one the law on its way is for, or else the one
        // picked, or the one in force.
        let shown = law ? model.claimById.get(law.to) : held;
        const claimText = element('span', 'factsheet-step');
        const names = iconed(kindIcon('statute'), element('span', '', statute.name), 'factsheet-details-name');
        names.append(claimText);

        // How each part of the strip looks: tinted by how a vote on it would go now, or while a
        // law is on its way, that one's alone. A regime's has no tint while its iggy is missing
        // any of what it takes, and is as deep as it has come toward it.
        const looks = new Map(statute.claims.map(claim => {
            const { missing, turns, share: progress } = waits.get(claim);
            const isHeld = claim === held;
            const isVoted = !isHeld && ctx.controls && (law ? claim === shown : !missing);
            const chance = isVoted ? lawPassChance(bloc, model, statute.id, claim.id) : null;
            const stands = [
                isHeld ? 'in force' : isVoted ? `${percent(chance)} to pass` : '',
                isHeld || !turns ? '' : missing ? 'out of reach' : `in reach in ${plural(turns, 'turn')}`
            ].filter(Boolean);
            return [claim, {
                share: 1 / statute.claims.length,
                depth: isVoted ? Math.abs(chance * 2 - 1) : isPalace && !isHeld ? progress : 0,
                tone: isVoted ? voteTone(chance) : '',
                title: `${ctx.name(claim.iggy)}: ${[claim.name, ...stands].join(', ')}`
            }];
        }));
        const strip = element('div', 'factsheet-strip');
        strip.setAttribute('role', hasKeys ? 'group' : 'img');
        strip.setAttribute('aria-label', hasKeys ? `Who is to hold ${statute.name}` : `${[...looks.values()].map(({ title }) => title).join('. ')}.`);
        const parts = new Map([...looks].map(([claim, look]) => {
            const { icon } = keyName(ctx.game, ctx.blocKey, claim.id);
            const part = stripPart(hasKeys ? key('btn-plain', `claim:${claim.id}`, () => pick(claim)) : element('span'), icon, look);
            part.classList.toggle('is-held', claim === held);
            if (hasKeys) part.setAttribute('aria-label', look.title);
            return [claim, part];
        }));
        strip.append(...parts.values());

        const enact = !ctx.controls ? null : enactKey(view, {
            id: statute.id, name: statute.name, law,
            hint: 'Pick who is to hold it, then enact the change',
            make: () => applyStatute(statute.id, shown.id),
            refused: error => {
                details.open();
                details.box.querySelector('.factsheet-details-change').replaceChildren(element('span', 'is-negative', errorText(error)));
            }
        });

        // Has all of it stand as the claim shown, by its name in the color of the vote on it.
        const show = () => {
            const isChange = shown !== held;
            const { tone } = looks.get(shown);
            claimText.textContent = shown.name;
            claimText.className = `factsheet-step${hasKeys && tone ? ` is-${tone}` : ''}`;
            parts.forEach((part, claim) => {
                setPart(part, { ...looks.get(claim), isAimed: isChange && claim === shown });
                if (hasKeys) part.setAttribute('aria-pressed', String(claim === shown));
            });
            if (hasKeys) enact.set(isChange, cost <= bloc.capital && !waits.get(shown).turns);
        };
        const pick = claim => {
            const last = shown;
            shown = claim === shown ? held : claim;
            show();
            if (shown !== last) easeHeight(details.box.firstElementChild, details.refresh, made[0]);
            details.open();
        };
        show();

        const takes = `a law over ${turnsText(lawTurnsOf(bloc, model, statute.id))}`;
        const changeParts = () => {
            if (law) return [{ text: pendingText(ctx, law) }];
            const wait = waits.get(shown);
            if (shown !== held) {
                return [
                    ...(wait.turns ? waitParts(ctx.game, ctx.blocKey, bloc, shown, wait) : []),
                    { text: `Handing it over: ${takes}, ` }, chancePart(ctx, statute.id, shown.id), { text: ', ' }, ...costParts(ctx, cost)
                ];
            }
            const who = isPalace ? `Whoever has held all else they claim for ${turnsText(statute.hold)} can claim it` : 'Handing it over takes';
            return [{ text: `${who}${isPalace ? ', by' : ''} ${takes}, for ` }, ...costParts(ctx, cost)];
        };
        const { nodes: made, details } = entry(view.openDetails, {
            id: statute.id,
            icon: kindIcon('statute'),
            name: statute.name,
            title: 'What it is, what whoever holds it does with it, and what handing it over takes',
            figure: ctx.isPreview ? labelled(element('span', 'factsheet-entry-figure', iconMark(iggyIcon(held.iggy))), `Held by ${ctx.name(held.iggy)}`) : '',
            before: law ? [votedIn(law.turnsLeft)] : [],
            gauge: ctx.isPreview ? null : strip,
            after: enact ? [enact.button] : [],
            className: isPalace ? 'is-wide' : '',
            fill: () => {
                const isChange = shown !== held;
                const lines = [ctx.controls ? changeParts() : null, isChange && isPalace ? regimeParts(ctx, shown) : null];
                const kind = isPalace ? `a ${regimeMark(model, shown.id)}. ` : '';
                return [
                    names,
                    element('p', 'factsheet-details-label', ctx.marks(statute.desc)),
                    element('p', 'factsheet-details-label', `${ctx.mark(shown.iggy)}: ${kind}${ctx.marks(shown.desc)}`),
                    ...(isPalace ? [element('p', 'factsheet-details-label', ctx.marks(shown.rule.desc))] : []),
                    ...lines.filter(Boolean).map(parts => {
                        const line = element('p', 'factsheet-details-change');
                        line.append(...partNodes(parts));
                        return line;
                    }),
                    ...(isChange ? [voteStrip(ctx, statute.id, shown.id)] : []),
                    claimFlow(ctx, shown, isChange ? held : null)
                ];
            }
        });
        return made;
    });
    const info = [
        lawsTally(ctx, model.statuteById),
        ...[...holders].sort(([, a], [, b]) => b.length - a.length).map(([id, names]) => labelled(
            element('span', '', `${iconMark(iggyIcon(id))}\u00a0${names.length}`),
            `${ctx.name(id)}: ${names.join(', ')}`
        ))
    ];
    return [listed({ ...SECTION_TITLES.statutes, info }, `factsheet-entries${ctx.isPreview ? '' : ' is-statutes'}`, nodes)];
}

// ----------------------------------------------------------------- policies

// What more of a policy moves, as a flow, at a level of it: the stats its effects push, an
// affy's support among them; and the iggys it pleases or angers, through its effects
// and, for an affy's policy, their ideology (policyPush, world.js).
function policyFlow(ctx, policy, level) {
    const { model, bloc } = ctx;
    const { stats } = pushesFrom(ctx, policy.id);
    const iggys = new Map(model.iggys.map(({ id }) => [id, policyPush(bloc, model, policy.id, id, 1)]));
    const node = outflow(kindIcon('policy'), level, stats, iggyPushes(ctx, iggys, NOTICEABLE_PUSH));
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
// where it moves freely, as in the step it is in, and in any other tinted by how a vote to
// enter it would go now, in green where it would pass and in red where it would fail, the
// deeper the surer.
function votesTrack({ model, bloc }, policy) {
    const { steps } = model.rules.laws;
    const now = stepOf(bloc.values[policy.id], model);
    const isVoted = takesLaw(bloc, model, policy.id);
    const colors = steps.map((top, index) => {
        const chance = index + 1 === now || !isVoted ? 0.5 : lawPassChance(bloc, model, policy.id, top);
        const color = `color-mix(in srgb, var(--clr-${voteTone(chance)}) ${Math.round(Math.abs(chance * 2 - 1) * VOTE_TINT)}%, var(--clr-border))`;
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
        const { law, banned } = policyChangeCost(bloc, model, policy.id, top);
        return banned ? `${name}: forbidden` : law ? `${name}: ${percent(lawPassChance(bloc, model, policy.id, top))} to pass` : name;
    }).join('\n');
}

// What changing a policy costs and brings, as parts of a line (partNodes), under the name of the
// step it is in, or that its slider is set to: with a law on its way, that law; with the slider
// moved (target, from 0 to 1), the move to it:
// whether it is done at once, is a law (its turns and its chance), or is forbidden, its capital,
// and what it does to the balance a turn; otherwise what it takes to move it, and what the
// regime has to say about that, if anything.
function changeParts(ctx, policy, target) {
    const { model, bloc } = ctx;
    const level = bloc.values[policy.id];
    const law = bloc.laws.find(entry => entry.key === policy.id);
    if (law) return [{ text: pendingText(ctx, law) }];
    const takes = `a law over ${turnsText(lawTurnsOf(bloc, model, policy.id))}`;
    const regime = `a ${regimeMark(model, bloc.regime)}`;
    if (target === null || Math.abs(target - level) < STILL) {
        const [more, less] = [1, 0].map(end => policyChangeCost(bloc, model, policy.id, end));
        if (more.banned && !level) return [{ text: `Forbidden in ${regime}.`, className: 'is-negative' }];
        if (less.banned && level === 1) return [{ text: `It cannot go any lower in ${regime}.`, className: 'is-negative' }];
        const ban = !more.banned && !less.banned ? [] : [{ text: `${more.banned ? 'More' : 'Less'} of it is forbidden in ${regime}. `, className: 'is-negative' }];
        if (!takesLaw(bloc, model, policy.id)) return [...ban, { text: policy.turns ? `An order is enough for it in ${regime}: it moves at once.` : 'It moves at once.' }];
        if (!level) return [{ text: `Bringing it in takes ${takes}, for ${capitalAmount(more.capital)}.` }];
        return [...ban, { text: `It moves at once within this step; any other takes ${takes}.` }];
    }
    const change = policyChangeCost(bloc, model, policy.id, target);
    const parts = [{ text: target ? `To ${percent(target)}: ` : 'Ending it: ' }];
    if (change.banned) return [...parts, { text: `forbidden in ${regime}.`, className: 'is-negative' }];
    if (change.law) parts.push({ text: `${takes}, ` }, chancePart(ctx, policy.id, target), { text: ', ' });
    else parts.push({ text: 'at once, ' });
    return [...parts, ...costParts(ctx, change.capital, balanceParts(ctx, ', ', { [policy.id]: target }))];
}

// What elections as honest as a level of their policy has them come to, as text: how often there
// is one, the share of the vote that wins it, and what a win would bring with today's.
function electionText({ model, bloc }, level) {
    const after = { ...bloc, values: { ...bloc.values, [ELECTIONS]: level } };
    const needed = voteNeeded(after, model);
    if (needed === null) return `With none, no vote can bring your government down, or bring it any ${CAPITAL}.`;
    const { popularity } = bloc.values;
    const prize = mandateOf(after, model, popularity);
    const outcome = popularity < needed ? 'your government would fall' : isSome(prize) ? `that would bring ${capitalAmount(prize)}` : 'your government would stay, and no more';
    return `There is one every ${turnsText(model.rules.elections.term)}, and it takes ${voteAmount(percent(needed))}. With today's ${voteAmount(formatVote(popularity))}, ${outcome}.`;
}

// The color of the money a policy or a line of the budget earns, or spends.
const moneyClass = amount => (!amount ? 'is-dimmed' : amount > 0 ? 'is-positive' : 'is-negative');

// The policies, each an entry, on one line where there is room for it (.is-policies,
// factsheet.css): its level in a bar, cut at its steps (stepCuts), and the money it earns or
// spends a turn. With controls, the bar is a slider, tinted by how the votes would go
// (votesTrack), and an enact key enacts what it is set to (enactKey); while a law on it is on its
// way, it cannot be moved, so the turns left to its vote are in the bar's place (votedIn), and
// the level is the one it would bring. The details, which a move of the slider opens, start with
// the policy's name and that of the step it is in, or that the slider is set to; then what it is,
// and for the elections, what they come to there (electionText); what the change costs and
// brings, how the iggys would vote on it, if it takes a law (voteStrip), and what more of it
// moves (policyFlow), which grows stronger and weaker with the slider. The title bar counts the
// laws on their way, and the policies in force, out of all of them. Those are listed first, and the
// others under them, behind a key that counts them (idleKey). A bloc not played shows the ones in
// force alone.
function policiesSection(ctx, view) {
    const { model, bloc } = ctx;
    const amounts = new Map(budgetOf(bloc, model).lines.map(line => [line.key, line.amount]));
    const entryOf = policy => {
        const level = bloc.values[policy.id];
        const law = bloc.laws.find(item => item.key === policy.id);
        const shown = law ? law.to : level;
        const amount = amounts.get(policy.id) ?? 0;
        const levelText = element('span', 'factsheet-entry-level', percent(shown));
        const stepText = element('span', 'factsheet-step', stepName(model, policy.id, level));
        const names = iconed(kindIcon('policy'), element('span', '', policy.name), 'factsheet-details-name');
        names.append(stepText);
        const changeLine = element('p', 'factsheet-details-change');
        const voteHost = element('div');
        // What the change to target takes, and the vote on it, or on the law on its way; no
        // vote where it takes none. As a vote comes or goes, the details open already ease to
        // the height that leaves them.
        const showChange = target => {
            changeLine.replaceChildren(...partNodes(changeParts(ctx, policy, target)));
            const change = target === null ? null : policyChangeCost(bloc, model, policy.id, target);
            const voted = law ? law.to : change?.law && !change.banned ? target : null;
            const showVote = () => {
                voteHost.replaceChildren(...(voted === null ? [] : [voteStrip(ctx, policy.id, voted)]));
                voteHost.hidden = voted === null;
            };
            if (voteHost.parentElement && voteHost.hidden !== (voted === null)) easeHeight(voteHost.parentElement, showVote, node);
            else showVote();
        };
        showChange(null);
        // What the elections come to at a level of theirs, under what they are.
        const electionLine = policy.id === ELECTIONS ? element('p', 'factsheet-details-label') : null;
        const showElection = at => electionLine?.replaceChildren(...iconText(electionText(ctx, at)));
        showElection(shown);

        let slider = null;
        let enact = null;
        let effects = null;
        if (ctx.controls && !law) {
            slider = element('input', 'factsheet-slider');
            slider.type = 'range';
            slider.min = '0';
            slider.max = '100';
            slider.step = String(SLIDER_STEP);
            slider.value = String(Math.round(level * 100));
            slider.style.setProperty('--level', String(level));
            slider.style.setProperty('--factsheet-cuts', stepCuts(model, 'transparent', 'var(--clr-body-background)'));
            slider.style.setProperty('--factsheet-votes', votesTrack(ctx, policy));
            slider.title = votesText(ctx, policy);
            slider.dataset.focusKey = `slider:${policy.id}`;
            slider.setAttribute('aria-label', `${policy.name} level`);
            slider.setAttribute('aria-valuetext', [percent(level), stepText.textContent].filter(Boolean).join(', '));
        }
        if (ctx.controls) {
            enact = enactKey(view, {
                id: policy.id, name: policy.name, law,
                hint: 'Move the slider, then enact the change',
                make: () => {
                    const to = Number(slider.value) / 100;
                    const error = applyPolicy(policy.id, to);
                    // One that comes into force at once, or out of it, goes from one list to the
                    // other as the sheet is drawn anew, which then goes along with it.
                    if (!error && !takesLaw(bloc, model, policy.id) && !to !== !level) queueMicrotask(() => view.show('policies', policy.id));
                    return error;
                },
                refused: error => {
                    details.open();
                    changeLine.replaceChildren(element('span', 'is-negative', errorText(error)));
                }
            });
        }
        const gauge = law ? votedIn(law.turnsLeft) : slider ?? bar({ level });
        if (!law && !slider) gauge.style.setProperty('--meter-quarters', stepCuts(model, '#000', 'transparent'));

        const { nodes: [node, box], details } = entry(view.openDetails, {
            id: policy.id,
            icon: kindIcon('policy'),
            name: policy.name,
            title: 'What it is, what a change costs, and what it moves',
            figure: amount ? ctx.money(amount, true) : '',
            figureClass: moneyClass(amount),
            gauge,
            level: levelText,
            after: enact ? [enact.button] : [],
            className: level || law ? '' : 'is-dimmed',
            fill: () => {
                effects = policyFlow(ctx, policy, slider ? Number(slider.value) / 100 : shown);
                return [names, element('p', 'factsheet-details-label', ctx.marks(policy.desc)), ...(electionLine ? [electionLine] : []), changeLine, voteHost, effects];
            }
        });
        if (!slider) return [node, box];

        // While it moves, all of it reads as the policy would at the slider's level: its level,
        // the money it would earn or spend a turn, and in the details, its step, in the color of
        // how the vote to enter it would go, if it takes one, or in red if the regime forbids it.
        const figure = node.querySelector('.factsheet-entry-figure');
        slider.addEventListener('input', () => {
            const value = Number(slider.value) / 100;
            slider.style.setProperty('--level', String(value));
            levelText.textContent = percent(value);
            stepText.textContent = stepName(model, policy.id, value);
            const change = policyChangeCost(bloc, model, policy.id, value);
            const tone = change.banned ? 'negative' : change.law ? voteTone(lawPassChance(bloc, model, policy.id, value)) : '';
            stepText.className = `factsheet-step${tone ? ` is-${tone}` : ''}`;
            slider.setAttribute('aria-valuetext', [percent(value), stepText.textContent].filter(Boolean).join(', '));
            const projected = budgetOf({ ...bloc, values: { ...bloc.values, [policy.id]: value } }, model).lines.find(line => line.key === policy.id)?.amount ?? 0;
            figure.className = `factsheet-entry-figure ${moneyClass(projected)}`;
            figure.textContent = projected ? ctx.money(projected, true) : '';
            showChange(value);
            showElection(value);
            details.open();
            lightPolicy(ctx, policy, effects, value);
            enact.set(Math.abs(value - level) >= STILL, !change.banned && change.capital <= bloc.capital);
        });
        return [node, box];
    };
    const all = model.policies.length;
    const [inForce, idle] = [true, false].map(isIn => model.policies.filter(({ id }) => Boolean(bloc.values[id]) === isIn));
    const info = [
        lawsTally(ctx, model.policyById),
        labelled(element('span', '', `${inForce.length}/${all}`), `${inForce.length} of ${all} policies in force`)
    ];
    const listOf = policies => {
        const list = element('div', 'factsheet-entries is-policies');
        list.append(...policies.flatMap(entryOf));
        return list;
    };
    const section = titled({ ...SECTION_TITLES.policies, info }, listOf(inForce));
    if (ctx.isPlayer && idle.length) {
        section.append(idleKey(ctx, { id: 'policies', icon: kindIcon('policy'), count: idle.length, note: 'The policies not in force' }, listOf(idle)));
    }
    return [section];
}

// ----------------------------------------------------------------- budget

// What a line of the budget is, by its key (budgetOf in world.js): its name, its icon, and what it is
// in words. The bloc's own revenue and the interest on the debt, the treasury's own lines, go by the
// reserves' icon, and a policy by the policies'.
function budgetWords(ctx, key) {
    const policy = ctx.model.policyById.get(key);
    if (policy) return { name: policy.name, icon: kindIcon('policy'), about: plainText(ctx.marks(policy.desc)) };
    return {
        icon: numberIcon('reserves'),
        ...(key === 'revenue'
            ? { name: 'Revenue', about: 'What the bloc\'s own enterprises and duties bring in; it follows the bloc\'s output on the market' }
            : { name: 'Interest on the debt', about: 'A share of the debt each turn, which grows with the debt' })
    };
}

// A line of the budget: its name after its icon, what it brings or takes a turn, and its share of all
// that comes in, or goes out (of).
function budgetLine(ctx, line, of) {
    const { name, icon, about } = budgetWords(ctx, line.key);
    const node = element('div', 'factsheet-line');
    node.title = about;
    node.append(
        iconed(icon, element('span', '', name)),
        element('span', moneyClass(line.amount), ctx.money(line.amount, true)),
        element('span', 'factsheet-line-share', percent(Math.abs(line.amount) / of))
    );
    return node;
}

// What the output is, in words, for its gauge's tooltip and what that opens; and for the tooltip,
// what that draws.
const OUTPUT_DESC = 'What the bloc makes (its GDP) on the market, against where it stood when the game started.';
const OUTPUT_FOLLOWERS = 'The revenue, the taxes and the debt limit follow it.';

// What the output brings the government, each a push out of it: the revenue and the taxes that follow
// it, by what they come to a turn, each as thick as it is big, against the biggest; what it pushes in
// the bloc; and the debt that it can carry (debtLimitOf, world.js), which follows it as well.
function broughtBy(ctx) {
    const { model, bloc } = ctx;
    const { income, debtLimit } = model.rules.budget;
    const followed = id => (id === 'revenue' ? income.fromKey : model.policyById.get(id)?.scale);
    const lines = budgetOf(bloc, model).lines.filter(line => followed(line.key) === 'output');
    const most = Math.max(...lines.map(({ amount }) => Math.abs(amount)));
    const { stats, iggys } = pushesFrom(ctx, 'output');
    return [
        ...lines.map(({ key: id, amount }) => {
            const { name, icon, about } = budgetWords(ctx, id);
            return {
                key: id, name, icon, title: about, figure: ctx.money(amount, true),
                push: amount / most, tone: amount < 0 ? 'negative' : 'positive', open: ctx.opens(id)
            };
        }),
        ...[...stats, ...iggyPushes(ctx, iggys)].map(item => ({ ...item, figure: arrowsOf(item.push) })),
        {
            name: 'Debt limit', icon: numberIcon('reserves'), title: `The debt at which the government defaults, and falls: ${percent(debtLimit)} of a year's output`,
            figure: ctx.money(debtLimitOf(bloc, model)), push: debtLimit, tone: 'neutrale'
        }
    ];
}

// What a press on the output's gauge opens, as on a stat's: what it is, where its economy takes it
// (note), and a flow: into it what moves it, the economy and all the blocs, corps and goods that push
// it on the market, each kind together, whose names open their lists there; and out of it what it
// brings. Each keeps its place in it from turn to turn.
function outputDetails(ctx, note) {
    const feeds = feedSections.map(feed => ({
        ...feed,
        open: () => {
            playSound('open');
            showFeed(feed.id);
        }
    }));
    return [
        element('p', 'factsheet-details-label', OUTPUT_DESC),
        element('p', 'factsheet-details-change', note),
        flow(
            keyName(ctx.game, ctx.blocKey, 'output').icon, 1,
            { pushes: outputMoves(feeds, ctx.opens), into: true, isSteady: true, label: 'Moved by' },
            { pushes: broughtBy(ctx), isSteady: true, label: 'Brings' },
            { className: 'is-links is-output', chip: figureChip }
        )
    ];
}

// The budget, as Democracy 4 shows it: the reserves, or the debt, what comes in, in green,
// and goes out, in red, a turn, the output that brings the money in, against where it stood
// when the game started, and the share of it collected; then, for the bloc played, each
// line of income, then of spending, the biggest first. A press on the income's gauge, or on
// the spending's, leaves its own lines alone, and another brings the rest back
// (view.budgetSide); and one on the output's opens what moves it, and what it brings, under
// them all. The title bar has the balance, in green for a surplus and in red for a
// deficit, after a warning once a default is in sight (defaultIn, heading.js).
function budgetSection(ctx, view) {
    const { model, bloc } = ctx;
    const { values } = bloc;
    const { income, spending, balance, lines } = budgetOf(bloc, model);
    const turns = ctx.isPlayer ? defaultIn(ctx.game) : null;
    const isStill = Math.abs(balance) < STILL;
    const info = [
        turns === null ? null : labelled(signOf(false, 'looming'), `As things stand, a default in ${plural(turns, 'turn')}`),
        labelled(element('span', isStill ? '' : natureClass(balance > 0), ctx.money(balance, true)),
            isStill ? 'The budget is balanced' : `The ${balance > 0 ? 'surplus' : 'deficit'} of a turn`)
    ];
    const growth = growthOf(bloc, model);
    const most = Math.max(income, spending) || 1;
    // The two sides: each its gauge, and its lines, sign being that of their amounts.
    const sides = [
        { id: 'income', label: 'Income', title: 'What the revenue and the taxes bring in a turn', amount: income, sign: 1 },
        { id: 'spending', label: 'Spending', title: 'What the policies and the interest on the debt take a turn', amount: spending, sign: -1 }
    ].map(({ id, label, title, amount, sign }) => {
        const { figure, unit } = ctx.moneyParts(amount);
        const { node: gauge, key: picker, fill } = createGauge({
            label,
            title: ctx.isPlayer ? `${title}. Press to see its lines alone, or all of them again` : title,
            does: 'Shows its lines alone',
            press: ctx.isPlayer ? () => setSide(view.budgetSide === id ? null : id) : null
        });
        fill({ value: figure, unit, level: amount / most, state: sign > 0 ? 'positive' : 'negative' });
        if (picker) picker.dataset.focusKey = `budget:${id}`;
        const own = !ctx.isPlayer ? [] : lines.filter(line => line.amount * sign > 0)
            .sort((a, b) => (b.amount - a.amount) * sign)
            .map(line => budgetLine(ctx, line, amount));
        return { id, gauge, picker, lines: own };
    });
    // What the share collected follows: the bloc's authority, or what its regime says.
    const from = collectionRuleOf(bloc, model)?.fromKey;
    const follows = from ? `, at ${percent(values[from])} ${plainText(ctx.mark(from))}${model.iggyById.has(from) ? ' approval' : ''}: the more of that, the more it collects` : '';
    const list = element('div', 'factsheet-lines');
    list.append(...sides.flatMap(side => side.lines));
    function setSide(side) {
        view.budgetSide = side;
        sides.forEach(({ id, picker, lines: own }) => {
            picker?.setAttribute('aria-pressed', String(id === side));
            own.forEach(line => { line.hidden = side !== null && id !== side; });
        });
    }
    // The output's gauge, a key for the bloc played, as a stat's is.
    const homeKey = model.rules.output.level?.fromKey;
    const outputNote = homeKey ? `${ctx.mark(homeKey)} takes it toward ${percent(outputTargetOf(bloc, model))}.` : '';
    const output = createGauge({
        label: 'Output',
        title: plainText(`${OUTPUT_DESC} ${OUTPUT_FOLLOWERS} ${outputNote}`),
        does: 'Opens what moves it and what it brings',
        press: ctx.isPlayer ? () => details.toggle() : null
    });
    output.fill({ value: percent(values.output), change: ctx.moves(growth, `${growthFormat.format(Math.round(growth * 10000) / 100 || 0)}%`) });
    const details = ctx.isPlayer ? detailsOf('output', view.openDetails, output.node, () => outputDetails(ctx, outputNote), shown => {
        output.key.setAttribute('aria-expanded', String(shown));
        output.node.classList.toggle('is-open', shown);
    }) : null;
    if (output.key) output.key.dataset.focusKey = 'details:output';
    const content = [gaugeRow([
        reservesGauge(ctx),
        ...sides.map(side => side.gauge),
        output.node,
        filledGauge({
            label: 'Collection',
            title: `The share of what the revenue and the taxes come to that the government collects${follows}`,
            fill: { value: percent(collectionOf(bloc, model)), level: collectionOf(bloc, model) }
        })
    ])];
    if (ctx.isPlayer) {
        content.push(details.box, list);
        setSide(view.budgetSide);
    }
    return [titled({ ...SECTION_TITLES.budget, info }, ...content)];
}

// ----------------------------------------------------------------- event

// An amount in an event's or an option's outcome, after its icon, colored by what it
// means for the bloc: money, or political capital.
function amountChip(icon, text, colorClass) {
    return iconed(icon, element('span', '', text), `factsheet-chip ${colorClass}`);
}

// What an event does once it happens, or a dilemma's option once chosen (world.js): the
// money and the political capital it brings or takes at once, then a chip for each stat
// and iggy its effects push (pushesFrom), and how many turns those take to fade, at the end
// of their first line, the stats', as the iggys' is often full; nothing for one that does
// none of it, as a dilemma whose options do it all. A cost in capital shows on its option's
// key instead (priced), as the coalition's do, unless costs is set.
function outcomeOf(ctx, entry, costs = true) {
    const { stats, iggys } = pushesFrom(ctx, entry.id);
    const amounts = [];
    if (entry.money) amounts.push(amountChip(numberIcon('reserves'), ctx.money(entry.money, true), changeClass(entry.money)));
    if (entry.capital > 0 || (entry.capital && costs)) amounts.push(amountChip(numberIcon('capital'), signedFormat.format(entry.capital), changeClass(entry.capital)));
    const pushed = [stats, iggyPushes(ctx, iggys)].map(pushes => pushes.map(effectChip));
    const pushes = pushed.some(chips => chips.length);
    if (!amounts.length && !pushes) return [];
    const lines = effectLines([amounts, ...pushed]);
    if (pushes) lines.children[amounts.length ? 1 : 0].append(element('span', 'factsheet-effects-fade', `fades over ${turnsText(entry.lasts)}`));
    return [lines];
}

// What an event tells: its own words, and if it follows the palace, before them, those of the
// regime that has just made way (rules.json regimes leaves).
function eventText(ctx, event) {
    const { model, bloc } = ctx;
    const gone = event.follows === PALACE ? model.regimeById.get(bloc.lastRegime) : null;
    return ctx.marks([gone?.leaves, event.desc].filter(Boolean).join(' '));
}

// The vote that an option puts a claim to, while it can still be chosen: the law it puts on its
// way, the turns it takes, and its chance as things stand.
function proposalLine(ctx, { proposes }) {
    const { model, bloc } = ctx;
    const { statute } = model.claimById.get(proposes);
    const line = element('p', 'factsheet-details-change');
    line.append(...partNodes([
        { text: `${lawMark(ctx.game, { key: statute, to: proposes })}, by a law over ${turnsText(lawTurnsOf(bloc, model, statute))}: ` },
        chancePart(ctx, statute, proposes),
        { text: `, for no ${CAPITAL}.` }
    ]));
    return line;
}

// One of a dilemma's options: its name, what it is, the vote it starts, if it does
// (proposalLine), and what it does. The own way out of the iggy that holds a statute has its
// icon before its name. With controls, while the dilemma waits, its name is the key that chooses
// it, with its cost in political capital at its end, dimmed while the capital falls short of it; a
// refusal says why on the section's note line. Once the government has chosen, the choice stands out
// and the rest dim.
function choiceBlock(ctx, option, waiting, chosen) {
    const { model } = ctx;
    const block = element('div', `factsheet-choice${option.id === chosen ? ' is-chosen' : chosen ? ' is-dimmed' : ''}`);
    const cost = Math.max(0, -option.capital);
    const claim = option.claim ? model.claimById.get(option.claim) : null;
    const text = claim ? ctx.mark(option.id) : option.name;
    let name;
    if (ctx.controls && waiting) {
        name = key('factsheet-choice-key', `choice:${option.id}`, () => refuse(ctx, applyChoice(option.id)));
        name.append(element('span', '', text), ...(isSome(cost) ? [' ', element('span', 'factsheet-choice-price', capitalAmount(cost))] : []));
        name.disabled = cost > ctx.bloc.capital;
        const whose = claim ? `Only there while ${ctx.name(claim.iggy)} hold ${model.statuteById.get(claim.statute).name}. ` : '';
        name.title = cost > ctx.bloc.capital ? `Takes ${amountFormat.format(cost)} capital, more than there is` : `${whose}Choose this, and the next turn goes on from it`;
    } else {
        name = element('p', 'factsheet-choice-name', option.id === chosen ? `${text}: chosen` : priced(text, cost));
    }
    block.append(name);
    if (option.desc) block.append(element('p', 'factsheet-details-label', ctx.marks(option.desc)));
    if (option.proposes && waiting) block.append(proposalLine(ctx, option));
    block.append(...outcomeOf(ctx, option, false));
    return block;
}

// The event the bloc played faces (world.js), as Democracy 4 shows one: the dilemma
// waiting for the government's choice, or else what the last turn brought. Its name goes in the
// title bar, in green for good news; then its quote, if it has one, what happened (eventText) and
// what that does, and on the day the palace changes hands, the rule its new regime plays by; then a
// dilemma's options (optionsFor, choiceBlock), side by side, so they can be told against each other,
// the one chosen among them, though a vote it has started cannot be started again; or for an event
// with none, a key that takes note of it, which closes its window (events.js, data-event-done). Only
// the bloc played has one.
function eventSection(ctx) {
    const { model, world, bloc } = ctx;
    if (!ctx.isPlayer) return [];
    const fired = world.news.find(item => item.type === 'event');
    const event = model.eventById.get(bloc.dilemma ?? fired?.key);
    if (!event) return [];
    const waiting = bloc.dilemma === event.id;
    const chosen = world.news.find(item => item.type === 'choice' && item.event === event.id)?.key ?? null;
    const body = element('div', 'factsheet-event');
    body.innerHTML = quoteOf(event.id);
    body.append(element('p', 'factsheet-event-desc', eventText(ctx, event)), ...outcomeOf(ctx, event));
    if (event.follows === PALACE) body.append(element('p', 'factsheet-details-label', `${regimeMark(model, bloc.regime)}: ${ctx.marks(model.regimeById.get(bloc.regime).rule.desc)}`));
    const left = optionsFor(bloc, model, event);
    const options = event.options.filter(option => left.includes(option) || option.id === chosen);
    if (options.length) {
        const choices = element('div', 'factsheet-choices');
        // As many as go in a row at most: all of them, or half where they fill two.
        choices.style.setProperty('--in-row', String(options.length === 4 ? 2 : Math.min(options.length, 3)));
        choices.append(...options.map(option => choiceBlock(ctx, option, waiting, chosen)));
        body.append(choices);
    }
    if (!event.options.length && ctx.controls) {
        const noted = key('factsheet-choice-key', 'event-noted', () => {}, 'Noted');
        noted.dataset.eventDone = '';
        body.append(noted);
    }
    if (ctx.controls && waiting) body.append(noteLine(ctx));
    const section = titled({ text: event.name, icon: kindIcon('event') }, body);
    section.classList.toggle('is-good', Boolean(event.good));
    return [section];
}

// ----------------------------------------------------------------- the sheet

// The sections made anew on every render, from a bloc's context. view: what the sheet
// keeps across renders: what has its details open (openDetails), what shows what is not in force,
// behind the key that counts it (idleShown), the policy or the statute whose change was just enacted,
// for the next render alone (enacted), and the side of the budget whose lines show alone, if one does
// (budgetSide).
const MADE = {
    event: ctx => eventSection(ctx),
    government: ctx => governmentSection(ctx),
    stats: (ctx, view) => statsSection(ctx, view),
    affys: (ctx, view) => affysSection(ctx, view.openDetails),
    situations: (ctx, view) => situationsSection(ctx, view.openDetails),
    statutes: (ctx, view) => statutesSection(ctx, view),
    policies: (ctx, view) => policiesSection(ctx, view),
    budget: (ctx, view) => budgetSection(ctx, view)
};
// Those that never fold away: what the sheet is of, and what has just happened to it.
const FIXED = ['event', 'government'];

// The live sections: each made once for a bloc, by its key, then kept across the sheet's
// renders, each of which it hears of, with the bloc's context, if there is one (update). Each
// returns { key, nodes, update }, and folds its own (foldable).
const LIVE_PARTS = { iggys: iggysPart };

// Fills host with the fact sheet of a bloc, by its tag (dataKey; null for the bloc played),
// and keeps it up to date. options:
//   sections     the SECTIONS to show
//   controls     true for the player's controls
//   isPreview    true for a preview of a bloc: how it stands, at a glance, and no more
//   foldedKey    where the sections folded away are kept between visits (storage.js), if
//                they are
//   onDraw       runs each time the sheet has been drawn
//   onWay        hears whether there is a way back, as that changes
// Returns { stop, show, back, forget }. stop() ends the updates. show(section, id) unfolds a section,
// if it is folded away, then opens what is under the line of an id in it, such as a situation's, and
// brings it into sight, or without one, scrolls to where the section starts; at once with fromAfar,
// for a press outside the sheet. back() undoes the last of these, and forget() leaves the way back
// behind (way.js).
export function renderFactsheet(host, dataKey, { sections = SECTIONS, controls = false, isPreview = false, foldedKey = null, onDraw = () => {}, onWay = () => {} } = {}) {
    let game = null;
    let queued = false;
    let stopped = false;
    // While a move is made that a live section shows by itself, what shows it (makeMove); and
    // the timer of the render that then waits.
    let showMove = null;
    let waiting = 0;
    // Unfolds a section, for what is to show in it; and shows the policies not in force there, if the
    // line of an id is one of those, behind their key (idleKey).
    const unfoldTo = (section, id = null) => {
        if (view.folded.delete(section)) {
            view.remember();
            view.folds.get(section)?.(true);
        }
        const line = id === null ? null : host.querySelector(`[data-focus-key="${CSS.escape(`details:${id}`)}"]`);
        const box = line?.closest('[data-idle]');
        if (!box?.hidden) return;
        view.idleShown.add(box.dataset.idle);
        box.previousElementSibling.setAttribute('aria-expanded', 'true');
        settle(box, true);
    };
    // What is kept across renders: what the sections made anew keep (MADE), the live
    // sections of the bloc on show (LIVE_PARTS), by section, the ones folded away, and what
    // folds each (foldable), by its id. With it goes what shows a thing of another section (show).
    const view = {
        openDetails: new Set(), idleShown: new Set(), enacted: null, budgetSide: null,
        live: new Map(), folds: new Map(),
        folded: new Set(foldedKey ? (readStored(foldedKey) ?? '').split(',').filter(Boolean) : []),
        remember: () => { if (foldedKey) writeStored(foldedKey, [...view.folded].join(',')); },
        show: (section, id = null, { fromAfar = false } = {}) => {
            way.leave();
            unfoldTo(section, id);
            let isLed = fromAfar && way.goTo(section, true);
            const isListed = openById(view.openDetails, id);
            if (!isListed && !fromAfar) isLed = way.goTo(section);
            if (!isListed && !isLed) way.tidy();
            // The focus goes along from what was pressed here, which may go away with what it was in.
            if (!host.contains(document.activeElement)) return;
            host.querySelector(`[data-focus-key="${CSS.escape(isListed ? `details:${id}` : `fold:${section}`)}"]`)?.focus({ preventScroll: true });
        }
    };
    // The way back from each press that led elsewhere in it (show).
    const way = createWay(host, view.openDetails, {
        onWay,
        prepare: ({ section, id }) => { if (section) unfoldTo(section, id); }
    });
    // What a press on a section's name opens (show), with what is to open there, if anything, or null
    // where the sheet lacks it; and what one on a key's does, in the section it is in: a claim's is its
    // statute, and an affy, one of the stats, has a section of its own.
    const shows = (section, id = null) => (sections.includes(section) ? () => view.show(section, id) : null);
    const opens = key => {
        const { affys, claimById, kinds } = game.model;
        const section = affys.includes(key) ? 'affys' : DERIVED_SECTIONS[key] ?? KIND_SECTIONS[kinds.get(key)];
        return shows(section, claimById.get(key)?.statute ?? key);
    };
    host.classList.add('factsheet');
    // Its numbers are read closely, so the screen's text glitches leave them alone (glitch.js).
    host.dataset.noGlitch = '';

    // The bloc on show, by its key, and its context: the bloc played, or another as a game with
    // it would start; none while the game loads.
    const blocKeyNow = () => dataKey ?? game?.world.blocKey ?? null;
    function contextNow() {
        const blocKey = blocKeyNow();
        return game && blocKey && (blocKey === game.world.blocKey || game.starts.has(blocKey))
            ? blocContext(blocKey, game, { controls, isPreview, shows, opens, idleShown: view.idleShown })
            : null;
    }

    // A live section of the bloc on show, made anew for another (the government window's, once
    // a new game starts with another).
    function livePart(id, blocKey) {
        if (view.live.get(id)?.key !== blocKey) view.live.set(id, LIVE_PARTS[id](blocKey, view));
        return view.live.get(id);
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
        part.update(ctx);
        return part.nodes;
    }

    // The numbers tween from what they were to what they are (tween.js), but in a preview, which
    // shows how a bloc stands, and not how it moves.
    function render() {
        queued = false;
        clearTimeout(waiting);
        if (stopped) return;
        if (isPreview) draw();
        else tweenFigures(host, game, draw);
    }
    // The sections are made anew, but for the live ones, which stay where they are, so what
    // moves in them goes on (placeNodes). The scroll position and the focused control are kept
    // across it.
    function draw() {
        const box = scrollerOf(host);
        const top = box?.scrollTop ?? 0;
        const focused = host.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
        const blocKey = blocKeyNow();
        const ctx = contextNow();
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
        onDraw();
    }
    function requestRender() {
        if (showMove) {
            showMove(contextNow());
            clearTimeout(waiting);
            waiting = setTimeout(render, MOVE_MS);
            return;
        }
        if (queued) return;
        queued = true;
        queueMicrotask(render);
    }
    // Makes a move that a live section shows by itself, at once (show, given the context): the
    // rest of the sheet waits until all that sets moving is at rest (MOVE_MS), as making it
    // anew takes longer than a frame, which the motion would skip. Returns the engine's error,
    // if it refused.
    view.makeMove = (make, show) => {
        showMove = show;
        const error = make();
        showMove = null;
        return error;
    };

    const stopGame = subscribeGame(current => {
        if (current !== game) way.forget();
        game = current;
        requestRender();
    });
    // An event's quote comes with the texts, which can load after the game.
    if (sections.includes('event')) getLocalization().then(requestRender, () => { /* loc.js reports it */ });
    requestRender();
    return {
        stop: () => {
            stopped = true;
            clearTimeout(waiting);
            stopGame();
        },
        show: view.show,
        back: way.back,
        forget: way.forget
    };
}

