// game-news.js - What the game says in words: a turn's news (world.news,
// src/engine/world.js) for the ticker (ticker.js) and the fact sheets (factsheet.js), how
// the government fell, for the fact sheets, the top bar (top-bar.js) and the turn panel
// (turn.js), and its money. Iggys and affys go by the names their bloc's profile
// gives them (data/model/blocs.json names), or else by their shared names, and by their
// icons; an affy's name in a bloc is what its followers there are called. In the middle of a text, a name goes with its icon before it,
// as it does everywhere else, and political capital by its icon alone, after its amount, as
// do the vote and an iggy's clout and approval (the marks, below). It also knows which section
// of the government window each news item is about (newsSection), and what opens there (newsKey).
import { isSome, percent, signedFormat } from './numbers.js';
import { PALACE, ROLES } from '../engine/model.js';
import { stepOf, turnDate, whoIs } from '../engine/world.js';

// An iggy's name in a bloc.
export function iggyName(game, blocKey, iggyId) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[iggyId] ?? game.model.iggyById.get(iggyId)?.name ?? iggyId;
}

// The icon of an iggy (assets/iggys), of a regime (assets/regimes), a banner with
// the symbol of who holds power, and of an affy, which its followers go by too
// (assets/affys), each named after its id; of a number of the bloc's that has
// one (assets/numbers): political capital, the reserves, legitimacy and popularity, and an
// iggy's approval and clout, named after their keys; and of a kind of thing
// (assets/kinds), which every stat but the affys, every policy, every statute, every situation
// and every event go by, a dilemma's options with their event, and an iggy's revolt with the
// situations (revoltMark): "stat", "policy", "statute", "situation" and "event". A claim to a
// statute goes by its iggy's, or a regime, which is one to the palace, by its own, and so does
// the way out of a dilemma that is its holder's own.
// The market's blocs, corps and goods go by theirs there too (bloc, corp and good), each named
// on its feed in index.html (data-icon), and so does what a POI is about, in the title of its
// popup (poi-data.js KIND_NAMES).
export const iggyIcon = id => `assets/iggys/${id}.svg`;
export const regimeIcon = id => `assets/regimes/${id}.svg`;
export const affyIcon = id => `assets/affys/${id}.svg`;
export const numberIcon = key => `assets/numbers/${key}.svg`;
export const kindIcon = kind => `assets/kinds/${kind}.svg`;
// A goal goes by how hard it is (assets/goals), one icon for each of model.js DIFFICULTIES: a
// pointed banner, with a diamond more for each step up.
export const goalIcon = difficulty => `assets/goals/${difficulty}.svg`;
// A ring of that banner, for round the globe once a goal is won (win.js).
export const goalRing = difficulty => `assets/goals/${difficulty}-ring.svg`;
// The icons of the derived keys (model.js DERIVED_KEYS): the ones that are one of those
// numbers go by its own, the debt being the reserves below zero, and neutrality by its own
// among the affys'. The output, which brings the money in, goes by the reserves' as well, as all of the
// budget does.
const DERIVED_ICONS = {
    legitimacy: numberIcon('legitimacy'), popularity: numberIcon('popularity'), debt: numberIcon('reserves'),
    output: numberIcon('reserves'), neutrality: affyIcon('neutrality')
};

// An affy's name in a bloc: what its followers there, its movement, are called.
function movementName(game, blocKey, affy) {
    const profile = game.model.blocs.find(entry => entry.blocKey === blocKey);
    return profile?.names?.[affy] ?? `${game.model.statById.get(affy)?.name ?? affy} Movement`;
}

// Marks, which a text in the game's words can hold and iconText draws as icons in its line
// (.inline-icon, base.css): CAPITAL, APPROVAL, CLOUT and SUPPORT, the icons of political
// capital, of an iggy's approval and clout, and of an affy's support, its share of the people,
// and LEGITIMACY and POPULARITY, those of the government's own, the second of which is the vote
// where there are elections, and TURN, that of a turn; each stands for the word, so an amount of
// capital reads as its number and the icon, as a share of the vote does, and a number of turns
// (turnsText);
// and iconMark(path), any other icon, which comes before the name it goes with (keyMark), as in
// the rows and the chips.
// A text in the data files names a key as {key} (markKeys): a stat, an iggy, a policy, a
// statute or a claim to one, a situation, an event or one of a dilemma's options, which reads
// as its icon, then its name in the bloc. A native tooltip (title) and a screen reader's label
// hold text alone, so plainText puts the marks back into words there.
export const CAPITAL = '{capital}';
export const APPROVAL = '{approval}';
export const CLOUT = '{clout}';
export const SUPPORT = '{support}';
export const LEGITIMACY = '{legitimacy}';
export const POPULARITY = '{popularity}';
export const TURN = '{turn}';
export const iconMark = path => `{icon:${path}}`;
// The icon that stands for each word.
const WORD_ICONS = {
    capital: numberIcon('capital'), approval: numberIcon('approval'), clout: numberIcon('clout'), support: numberIcon('support'),
    legitimacy: numberIcon('legitimacy'), popularity: numberIcon('popularity'), turn: numberIcon('turn')
};
const WORD_MARKS = /\{(capital|approval|clout|support|legitimacy|popularity|turn)\}/g;
const ICON_MARKS = /\{(capital|approval|clout|support|legitimacy|popularity|turn|icon:[^}]+)\}/g;
const KEY_MARKS = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
// A stretch of a text with a mark in it and no space but no-break ones.
const MARKED_PIECES = /[^ \n]*\{(?:capital|approval|clout|support|legitimacy|popularity|turn|icon:[^}]+)\}[^ \n]*/g;

// A number of turns, as text: the number, then the icon that stands for the word.
export const turnsText = count => `${count}\u00a0${TURN}`;
// The word a mark stands for, as it reads after what is before it: turns, after any number of
// them but one.
const wordOf = (word, before) => (word === 'turn' && /\d\u00a0$/.test(before) && !/(?:^|\D)1\u00a0$/.test(before) ? 'turns' : word);

// The image of a mark, as match has it (ICON_MARKS), after the text before it: one that stands
// for a word reads out as the word, and any other as nothing, as its name comes after it.
function markImage(match, before) {
    const image = document.createElement('img');
    image.className = 'inline-icon';
    const word = match in WORD_ICONS ? match : '';
    image.src = word ? WORD_ICONS[word] : match.slice('icon:'.length);
    image.alt = wordOf(word, before);
    return image;
}

// The nodes of a stretch of text: its words, and the image of each mark in it.
function markNodes(text) {
    const nodes = [];
    let from = 0;
    for (const match of text.matchAll(ICON_MARKS)) {
        if (match.index > from) nodes.push(document.createTextNode(text.slice(from, match.index)));
        nodes.push(markImage(match[1], text.slice(0, match.index)));
        from = match.index + match[0].length;
    }
    if (from < text.length) nodes.push(document.createTextNode(text.slice(from)));
    return nodes;
}

// A text's nodes: its words, and an image in the line for each mark. A line can break beside an
// image even at a no-break space, so what one holds to an image, an amount before it or the
// first word of a name after it, goes with it in a piece that never breaks (.inline-kept,
// base.css). No text makes none.
export function iconText(text) {
    const source = String(text ?? '');
    const nodes = [];
    let from = 0;
    for (const { 0: piece, index } of source.matchAll(MARKED_PIECES)) {
        if (!piece.includes('\u00a0')) continue;
        nodes.push(...markNodes(source.slice(from, index)));
        const kept = document.createElement('span');
        kept.className = 'inline-kept';
        kept.append(...markNodes(piece));
        nodes.push(kept);
        from = index + piece.length;
    }
    nodes.push(...markNodes(source.slice(from)));
    return nodes;
}

// A text with its marks in words: one that stands for a word as the word, and any other icon
// left out, with the space that held it to its name.
export function plainText(text) {
    return String(text ?? '').replace(/\{icon:[^}]+\}\u00a0?/g, '')
        .replace(WORD_MARKS, (mark, word, index, whole) => wordOf(word, whole.slice(0, index)));
}

// What a key is called in a bloc, and its icon (null for none): { name, icon }, or null for
// a key the model does not have. Every model key has a kind (model.js kinds); a derived
// key goes by its own name, with its icon, if any (DERIVED_ICONS). A part to play (model.js
// ROLES) goes by the iggy that plays it, or is null while nobody does. A goal, which is no key,
// goes by its id the same way.
export function keyName(game, blocKey, key) {
    const { model, world } = game;
    if (ROLES.includes(key)) {
        const iggy = whoIs(blocKey === world.blocKey ? world.bloc : game.starts.get(blocKey), model, key);
        return iggy ? keyName(game, blocKey, iggy) : null;
    }
    const claimIcon = id => {
        const { statute, iggy } = model.claimById.get(id);
        return statute === PALACE ? regimeIcon(id) : iggyIcon(iggy);
    };
    if (model.affys.includes(key)) return { name: movementName(game, blocKey, key), icon: affyIcon(key) };
    if (model.goalById.has(key)) return { name: model.goalById.get(key).name, icon: goalIcon(model.goalById.get(key).difficulty) };
    switch (model.kinds.get(key)) {
        case 'stat': return { name: model.statById.get(key).name, icon: kindIcon('stat') };
        case 'iggy': return { name: iggyName(game, blocKey, key), icon: iggyIcon(key) };
        case 'policy': return { name: model.policyById.get(key).name, icon: kindIcon('policy') };
        case 'statute': return { name: model.statuteById.get(key).name, icon: kindIcon('statute') };
        case 'claim': return { name: model.claimById.get(key).name, icon: claimIcon(key) };
        case 'situation': return { name: model.situationById.get(key).name, icon: kindIcon('situation') };
        case 'event': return { name: model.eventById.get(key).name, icon: kindIcon('event') };
        case 'choice': {
            const { name, claim } = model.choiceById.get(key);
            return { name, icon: claim ? claimIcon(claim) : kindIcon('event') };
        }
        case 'derived': return { name: key[0].toUpperCase() + key.slice(1), icon: DERIVED_ICONS[key] ?? null };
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

// What there is of an iggy or an affy, its approval or its support, by the icon that stands for
// it; nothing for any other key, which is what there is of it.
export const measureMark = (model, key) => (model.iggyById.has(key) ? APPROVAL : model.affys.includes(key) ? SUPPORT : '');

// What a situation watches (situations.json key), as a text's marks: its key (keyMark), and what
// there is of it (measureMark).
export function watchedMark(game, blocKey, key) {
    return [keyMark(game, blocKey, key), measureMark(game.model, key)].filter(Boolean).join('\u00a0');
}

// A regime's icon, then its name, as a key's (keyMark), wherever the bloc is spoken of; as a
// claim to the palace it is a key too, which goes by what the palace turns into (keyName). An
// id the model does not have stays as it is.
export function regimeMark(model, id) {
    const regime = model.regimeById.get(id);
    return regime ? `${iconMark(regimeIcon(id))}\u00a0${regime.name}` : id;
}

// What a regime still takes before it can be put to the vote in a bloc, as parts of a line, each
// { text, className } (partNodes, elements.js): claim, the regime, and wait, claimWait() of it
// (world.js): all else its iggy claims, held for as long as the palace asks, in green what it holds,
// and in red what it does not.
export function waitParts(game, blocKey, bloc, { iggy }, { missing, turns }) {
    const { model } = game;
    const { hold } = model.statuteById.get(PALACE);
    const others = model.statutes.flatMap(({ claims }) => claims).filter(claim => claim.iggy === iggy && claim.statute !== PALACE);
    return [
        { text: `${keyMark(game, blocKey, iggy)} can claim it once they have held ` },
        ...others.flatMap(({ id, statute }, index) => [
            { text: !index ? '' : index === others.length - 1 ? ' and ' : ', ' },
            { text: keyMark(game, blocKey, statute), className: bloc.values[id] === 1 ? 'is-positive' : 'is-negative' }
        ]),
        { text: ` for ${turnsText(hold)}${missing ? '' : `: ${turns} to go`}. ` }
    ];
}

// An iggy's revolt, by its name (iggys.json revolt), after its icon, as a key's (keyMark): the
// situations', as an affy's zealots are one too.
export function revoltMark(model, iggyId) {
    return `${iconMark(kindIcon('situation'))}\u00a0${model.iggyById.get(iggyId)?.revolt ?? 'Revolt'}`;
}

// What a situation that can overthrow the government would do to it, in a word (situations.json
// revolution): an affy's zealots bring a revolution, and any other, which comes from outside, a
// defeat.
export function overthrowName(model, situationId) {
    return model.affys.includes(model.situationById.get(situationId)?.key) ? 'Revolution' : 'Defeat';
}

// A text from the data files with each {key} in it as the key's name and icon (keyMark); a
// mark that stands for a word, and any key the model does not have, stay as they are.
export function markKeys(game, blocKey, text) {
    return String(text ?? '').replace(KEY_MARKS, (whole, key) => (!(key in WORD_ICONS) && keyName(game, blocKey, key) ? keyMark(game, blocKey, key) : whole));
}

// What a policy's step at a level is called (data/model/policies.json steps); nothing for one
// not in force.
export function stepName(model, policyId, level) {
    return model.policyById.get(policyId)?.steps[stepOf(level, model) - 1] ?? '';
}

// The same after its policy's icon, as a text's marks, as any name in a sentence goes by its own
// (keyMark); nothing for one not in force.
export function stepMark(model, policyId, level) {
    const name = stepName(model, policyId, level);
    return name && `${iconMark(kindIcon('policy'))}\u00a0${name}`;
}

// The claim id by its name, or its mark (keyMark), as a sentence has it: there is only one
// palace, so what it turns into takes "the".
const claimWords = (model, id, name) => (model.claimById.get(id).statute === PALACE ? `the ${name}` : name);

// A law on its way (world.js laws), in words: what it would do to its policy, or to its
// statute, with the mark of the step or the claim it would bring it to.
export function lawText(game, { key, to }) {
    const { model, world } = game;
    if (model.statuteById.has(key)) return `A law to hand it over to ${claimWords(model, to, keyMark(game, world.blocKey, to))}`;
    if (!to) return 'A law to end it';
    const step = stepMark(model, key, to);
    return `A law to bring it to ${percent(to)}${step ? `, ${step},` : ''}`;
}

// The same as a headline has it, by the marks of both: its policy, and the step it was to bring
// it into, or its level without one; or its statute, and the claim it was to hand it over to.
export function lawMark(game, { key, to }) {
    const { model, world } = game;
    const mark = id => keyMark(game, world.blocKey, id);
    return `${mark(key)} to ${model.claimById.has(to) ? claimWords(model, to, mark(to)) : stepMark(model, key, to) || percent(to)}`;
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

// [what, detail, tone] for one news item of the bloc played: what happened, and to whom or what,
// each name with its icon, and political capital and the vote by theirs (the marks, iconText).
export function describeNews(game, item) {
    const { model, world } = game;
    const mark = key => keyMark(game, world.blocKey, key);
    switch (item.type) {
        case 'law-passed': return ['Law passed', lawMark(game, item)];
        case 'law-failed': return ['Law failed', lawMark(game, item)];
        case 'regime-in-reach': return ['Regime in reach', regimeMark(model, item.key)];
        case 'election-won': return ['Election won', `${formatVote(item.share)}\u00a0${POPULARITY}${isSome(item.capital) ? `, ${signedFormat.format(item.capital)}\u00a0${CAPITAL}` : ''}`];
        case 'election-lost': return ['Election lost', `${formatVote(item.share)}\u00a0${POPULARITY}`, 'negative'];
        case 'stances-lapsed': return ['Stances lapsed', `no ${CAPITAL} left to keep them`];
        case 'partner-left': return ['Partner lost', `${mark(item.key)}, below ${percent(model.rules.clout.marginal)}\u00a0${CLOUT}`];
        case 'situation-started': return ['Situation begins', mark(item.key)];
        case 'situation-ended': return ['Situation ends', mark(item.key)];
        case 'event': return [model.eventById.get(item.key)?.options.length ? 'Dilemma' : 'Event', mark(item.key)];
        case 'choice': return [item.ignored ? 'Undecided' : 'Decided', mark(item.key)];
        case 'goal-won': return ['Goal won', mark(item.key), 'positive'];
        case 'revolt': return ['Revolt', `${revoltMark(model, item.key)} by ${mark(item.key)}`];
        case 'revolution': return [overthrowName(model, item.key), mark(item.key)];
        case 'default': return ['Default', 'the debt reached its limit'];
        default: return [item.type, ''];
    }
}

// The government window's section (government.js GOVERNMENT_SECTIONS) that explains a news
// item, by its type; newsSection() has it for the headline that opens it (ticker.js), which
// for a law on a statute is the statutes'. A goal won has none: its headline opens it in its
// bloc's popup instead (pois.js showGoal).
export const NEWS_SECTIONS = {
    'law-passed': 'policies',
    'law-failed': 'policies',
    'regime-in-reach': 'statutes',
    'election-won': 'government',
    'election-lost': 'government',
    'stances-lapsed': 'iggys',
    'partner-left': 'iggys',
    'situation-started': 'situations',
    'situation-ended': 'situations',
    event: 'situations',
    choice: 'situations',
    revolt: 'government',
    revolution: 'government',
    default: 'government'
};
export const newsSection = (model, { type, key }) => (model.statuteById.has(key) ? 'statutes' : NEWS_SECTIONS[type] ?? 'government');
// What the headline opens in that section, by its id: what the news is about, which for a regime in
// reach is the palace it claims; or null for news of the government itself, whose section has it all.
export const newsKey = (model, item) => (newsSection(model, item) === 'government' ? null : model.regimeById.has(item.key) ? PALACE : item.key ?? null);

// How the government fell (world.over), in a few words with the date, the iggy or the
// situation that brought it down with its icon (the marks, iconText); a revolt says which
// regime the iggy brings in, if it seizes another one (data/model/iggys.json seizes).
export function describeFall(game) {
    const { model, world } = game;
    const { kind, reason, turn } = world.over;
    const date = formatTurnDate(model, turn);
    if (kind === 'election') return `Lost the ${iconMark(numberIcon('popularity'))}\u00a0election, ${date}`;
    if (kind === 'default') return `Defaulted on the ${iconMark(numberIcon('reserves'))}\u00a0debt, ${date}`;
    if (kind === 'revolution') return `Overthrown in the ${keyMark(game, world.blocKey, reason)}, ${date}`;
    const iggy = model.iggyById.get(reason);
    const regime = iggy?.seizes && iggy.seizes !== world.bloc.regime ? `, who bring in a ${regimeMark(model, iggy.seizes)}` : '';
    return `${revoltMark(model, reason)} by ${keyMark(game, world.blocKey, reason)}${regime}, ${date}`;
}

