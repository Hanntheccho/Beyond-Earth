// turn.js - The turn panel (.turn-panel in index.html, turn-panel.css), docked to the
// bottom right corner of the screen: the date, what lies ahead, and the turn key
// (#turn-key), which brings it on.
//
// The world only moves on a turn, and each press of the key plays one: the simulation
// steps once (simulation.js) and its feeds publish the new numbers to the treemaps, the
// ledgers and the ticker, and the game plays a turn of the bloc played (game.js), which
// reads how far the market moved its output, and which the POI fact sheets follow.
// Whatever else is to change from one turn to the next goes in playTurn() too. A turn
// played while the views are still tweening the last one (tween.js) makes them go on from where
// they are. A month passing is heavier than a click: each turn played has its own sound
// (sounds.js), with another after it for what it brings (soundNews), breaks the signal
// everywhere at once (glitch.js glitchTurn), and sweeps a dark band down the screen (.vfx-turn,
// vfx.css) while the key's icon turns once (is-turning, turn-panel.css); with reduced motion, the
// sounds alone.
//
// The key says what a press does (KEY_LOOKS): it plays the next turn; while a dilemma
// waits for the player's choice (game.js), as in Democracy 4, it plays none, and opens the
// event window that asks it (events.js); and once the government has fallen, it goes
// back to the first screen (start.js), where the next game is chosen. The space bar presses it
// too, but for that last.
//
// What lies ahead (whatLiesAhead) is listed soonest first, each a key that opens what
// explains it, the very thing it names wherever the government window lists it (government.js), or
// for a goal, its bloc's popup (pois.js), with how it stands now and the turns left to it: a dilemma
// that waits, the likeliest revolt or revolution, the laws on their way, the regimes soon in reach of
// a vote, the goals that hold, the next election, and as things stand (heading.js), the situations
// on their way, and a default the debt is heading for.
// While a revolt or a revolution may break out, or the debt draws near its limit, a red glow
// round the screen's edges warns of it too (.vfx-alert, vfx.css), the stronger the graver;
// once the government has fallen, the panel says how, and it glows at full strength.
import { simulation } from './simulation.js';
import { dilemmaWaiting, leaveGame, playedOutput, playGameTurn, subscribeGame } from './game.js';
import { describeFall, formatTurnDate, formatVote, iconMark, iconText, iggyName, keyMark, kindIcon, lawText, numberIcon, overthrowName, plainText, turnsText, watchedMark } from './game-news.js';
import { showEvent } from './events.js';
import { showGovernmentSection } from './government.js';
import { showGoal } from './pois.js';
import { countdown } from './countdown.js';
import { defaultIn, electionAhead, turnsTo, winsGoal } from './heading.js';
import { amountFormat, chanceText, isSome, percent } from './numbers.js';
import { playSound } from './audio.js';
import { glitchTurn } from './glitch.js';
import { motionPreference } from './motion.js';
import { tweenFigures } from './tween.js';
import { PALACE } from '../engine/model.js';
import { claimWait, electionIn, goalsOf, lawPassChance, mandateOf, revoltChance, situationsOf, voteNeeded } from '../engine/world.js';

const panel = document.querySelector('.turn-panel');
const dateLine = panel?.querySelector('.turn-date-value');
const countLine = panel?.querySelector('.turn-date-count');
const aheadHost = panel?.querySelector('.turn-ahead');
const turnKey = document.getElementById('turn-key');
const keyLabel = turnKey?.querySelector('.turn-key-label');
const keyIcon = turnKey?.querySelector('img');
const sweep = document.querySelector('.vfx-turn');
const alertGlow = document.querySelector('.vfx-alert');

let game = null;

// ----------------------------------------------------------------- a turn

// Plays an animation that a class gives an element once more, from its start; the class
// comes off once it ends (below). None with reduced motion.
function playOnce(element, className) {
    if (!element || motionPreference.matches) return;
    element.hidden = false;
    element.classList.remove(className);
    void element.offsetWidth; // restart the animation
    element.classList.add(className);
}
sweep?.addEventListener('animationend', () => {
    sweep.classList.remove('is-sweeping');
    sweep.hidden = true;
});
turnKey?.addEventListener('animationend', () => turnKey.classList.remove('is-turning'));

// How a turn feels as it is played: its sound, its glitches, its sweep and the key's turn.
function feelTurn() {
    playSound('turn');
    glitchTurn();
    playOnce(sweep, 'is-sweeping');
    playOnce(turnKey, 'is-turning');
}

function playTurn() {
    feelTurn();
    const outputBefore = playedOutput();
    simulation.tick();
    playGameTurn(outputBefore);
    if (game) soundNews();
}

// What a turn brings is heard after its boom (sounds.js), the weightiest of it alone, so it never
// piles up: the government's fall, a goal or an election won, a crisis that begins, an event or a
// dilemma, or a good situation that begins.
function soundNews() {
    const { model, world } = game;
    const begins = isGood => world.news.some(({ type, key }) => type === 'situation-started' && Boolean(model.situationById.get(key)?.good) === isGood);
    if (world.over) playSound('fall');
    else if (world.news.some(({ type }) => type === 'goal-won' || type === 'election-won')) playSound('elected');
    else if (begins(false)) playSound('crisis');
    else if (world.news.some(({ type }) => type === 'event')) playSound('call');
    else if (begins(true)) playSound('boon');
}

// ----------------------------------------------------------------- the key

// What the key shows, by what a press on it does: the words, their icon, and a tooltip.
// index.html has it as it is when ready.
const KEY_LOOKS = {
    ready: { label: 'Next turn', icon: 'assets/btn/next.svg', title: 'Play the next turn (Space)' },
    waiting: { label: 'Decide', icon: kindIcon('event'), title: 'A dilemma waits for your choice before the next turn' },
    fallen: { label: 'New game', icon: 'assets/btn/play.svg', title: 'Your government has fallen: choose a bloc for a new game' }
};
// A press this soon after the fall, in ms, was meant for one more turn, so it does nothing.
const FALL_PAUSE_MS = 1500;

let keyState = 'ready';
let fellAt = 0;

function showKey() {
    const state = game.world.over ? 'fallen' : dilemmaWaiting() ? 'waiting' : 'ready';
    if (state === keyState || !turnKey) return;
    if (state === 'fallen') fellAt = performance.now();
    keyState = state;
    const { label, icon, title } = KEY_LOOKS[state];
    if (keyLabel) keyLabel.textContent = label;
    if (keyIcon) keyIcon.src = icon;
    turnKey.title = title;
    turnKey.classList.toggle('is-warning', state === 'waiting');
}

turnKey?.addEventListener('click', () => {
    if (keyState === 'ready') {
        playTurn();
        return;
    }
    if (keyState === 'fallen' && performance.now() - fellAt < FALL_PAUSE_MS) return;
    if (keyState === 'waiting') {
        if (showEvent()) playSound('open');
        else playSound('click');
    } else {
        playSound('close');
        leaveGame();
    }
});

// The space bar presses the key, once however long it is held, whatever the pointer pressed last;
// but a control that the Tab key went to keeps it, as that is how it is pressed (isTabbing: Tab was
// used since the pointer last pressed anything; :focus-visible cannot tell, as this very press makes
// it match). Once the government has fallen it does nothing, so no press too many leaves the game
// behind. A browser may press what has the focus as the bar comes up again, so that is kept from it
// too; and it would ring what the pointer left the focus on, as if the keyboard had gone there, so
// that lets go of it.
let isTabbing = false;
window.addEventListener('pointerdown', () => { isTabbing = false; }, { capture: true });
['keydown', 'keyup'].forEach(type => window.addEventListener(type, event => {
    if (event.key === 'Tab') isTabbing = true;
    if (event.key !== ' ' || event.ctrlKey || event.altKey || event.metaKey) return;
    const control = document.activeElement?.closest('button, input, [role="button"]');
    if (control && isTabbing) return;
    control?.blur();
    event.preventDefault();
    if (type === 'keydown' && !event.repeat && game && !game.isChoosing && keyState !== 'fallen') turnKey?.click();
}, { capture: true }));

// ----------------------------------------------------------------- what lies ahead

const inTurns = count => `in ${count} turn${count === 1 ? '' : 's'}`;
// A name after the icon of one of the bloc's numbers, as keyMark has a key's (game-news.js).
const numberMark = (key, name) => `${iconMark(numberIcon(key))}\u00a0${name}`;

// The likeliest revolt, revolution or defeat in the bloc this turn: { chance, what, key, section },
// with key the iggy or the situation behind it, and section the government window's
// section that shows it.
function gravestDanger(bloc, model) {
    let worst = { chance: 0, what: '', key: '', section: 'iggys' };
    model.iggys.forEach(iggy => {
        const chance = revoltChance(bloc, model, iggy.id);
        if (chance > worst.chance) worst = { chance, what: iggy.revolt, key: iggy.id, section: 'iggys' };
    });
    situationsOf(bloc, model).forEach(({ situation, chance }) => {
        if (chance > worst.chance) worst = { chance, what: overthrowName(model, situation.id), key: situation.id, section: 'situations' };
    });
    return worst;
}

// What lies ahead of the bloc, soonest first, each { turns, text, stands, about, isBad, tone,
// open, isWide }: the turns left to it, none for a dilemma, which waits now; what it is, after its
// icon (the marks, game-news.js); how it stands, a share; what that means, in words;
// whether it would bring the government down, or holds the turn up; what its coming means,
// "positive" or "negative", for a situation, a goal or an election that would be won; what a press
// on it opens; and whether its name has the room of how it stands as well, as a goal's does.
function whatLiesAhead(danger) {
    const { model, world } = game;
    const { blocKey, bloc } = world;
    const { values } = bloc;
    const rows = [];
    if (bloc.dilemma) {
        rows.push({
            turns: 0, text: keyMark(game, blocKey, bloc.dilemma), stands: '', isBad: true,
            about: 'A dilemma waits for your choice before the next turn',
            open: showEvent
        });
    }
    if (danger.chance > 0) {
        const chance = chanceText(danger.chance);
        rows.push({
            turns: 1, text: keyMark(game, blocKey, danger.key), stands: chance, isBad: true,
            about: `${danger.what}: its chance to bring your government down next turn is ${chance}`,
            open: () => showGovernmentSection(danger.section, danger.key)
        });
    }
    bloc.laws.forEach(law => {
        const chance = percent(lawPassChance(bloc, model, law.key, law.to));
        rows.push({
            turns: law.turnsLeft, text: keyMark(game, blocKey, law.key), stands: chance, isBad: false,
            about: `${lawText(game, law)} comes to the vote ${inTurns(law.turnsLeft)}; its chance to pass, as things stand, is ${chance}`,
            open: () => showGovernmentSection(model.statuteById.has(law.key) ? 'statutes' : 'policies', law.key)
        });
    });
    // A regime whose iggy holds all else it claims, and only has to go on holding it for a while.
    model.regimes.forEach(({ id, iggy }) => {
        const { missing, turns } = claimWait(bloc, model, id);
        if (!turns || missing || id === bloc.regime) return;
        const chance = percent(lawPassChance(bloc, model, PALACE, id));
        rows.push({
            turns, text: keyMark(game, blocKey, id), stands: chance, isBad: false,
            about: `${iggyName(game, blocKey, iggy)} hold all else they claim, so it can be put to the vote ${inTurns(turns)}; its chance to pass, as things stand, is ${chance}`,
            open: () => showGovernmentSection('statutes', PALACE)
        });
    });
    // A goal that holds, and only has to go on holding for a while: green, or red if it would not, as
    // things stand.
    goalsOf(bloc, model).forEach(({ goal, held, won, met }) => {
        if (won !== null || !met.every(Boolean)) return;
        const { hold } = model.rules.goals;
        const turns = hold - held;
        const lasts = winsGoal(game, goal.id);
        rows.push({
            turns, text: keyMark(game, blocKey, goal.id), stands: '', isBad: false, tone: lasts ? 'positive' : 'negative', isWide: true,
            about: `${lasts ? 'You win it' : 'You would win it'} ${inTurns(turns)}, once it has held for ${hold}${lasts ? '' : ', but as things stand, it will not last that long'}`,
            open: () => showGoal(blocKey, goal.id)
        });
    });
    situationsOf(bloc, model).forEach(({ situation, active, level }) => {
        const turns = active ? null : turnsTo(game, situation.id);
        if (turns === null) return;
        const stands = percent(level);
        rows.push({
            turns, text: keyMark(game, blocKey, situation.id), stands, isBad: false, tone: situation.good ? 'positive' : 'negative',
            about: `As things stand, it begins ${inTurns(turns)}, as ${watchedMark(game, blocKey, situation.key)} goes ${situation.rises ? 'above' : 'below'} ${percent(situation.line)}, from ${stands} now`,
            open: () => showGovernmentSection('situations', situation.id)
        });
    });
    const election = electionIn(bloc, model, world.turn);
    if (election !== null) {
        // The vote on the day, once that is in sight; until then, the one it would be now.
        const needed = voteNeeded(bloc, model);
        const ahead = electionAhead(game);
        const [vote, now] = [ahead?.share ?? values.popularity, values.popularity].map(formatVote);
        const prize = ahead?.isWon ? mandateOf(bloc, model, ahead.share) : 0;
        rows.push({
            turns: election, text: numberMark('popularity', 'Election'), stands: vote,
            isBad: ahead ? !ahead.isWon : values.popularity < needed, tone: ahead?.isWon ? 'positive' : '',
            about: ahead
                ? `The next election comes ${inTurns(election)}. As things stand, you ${ahead.isWon ? 'win' : 'lose'} it, with ${vote} of the vote, from ${now} now; it takes ${percent(needed)}${isSome(prize) ? `, and that would bring ${amountFormat.format(prize)} political capital` : ''}`
                : `The next election comes ${inTurns(election)}. You have ${now} of the vote now; it takes ${percent(needed)}, or your government falls`,
            open: () => showGovernmentSection('government')
        });
    }
    const turns = defaultIn(game);
    if (turns !== null) {
        const debt = percent(values.debt);
        rows.push({
            turns, text: numberMark('reserves', 'Default'), stands: debt, isBad: true,
            about: `As things stand, the debt, now at ${debt} of its limit, reaches it ${inTurns(turns)}, and your government falls`,
            open: () => showGovernmentSection('budget')
        });
    }
    return rows.sort((a, b) => a.turns - b.turns);
}

// The key of one thing that lies ahead: what it is, the turns left to it (countdown.js), and
// how it stands. Its tooltip tells it all in words, its name whole.
function aheadKey({ turns, text, stands, about, isBad, tone = '', open, isWide = false }) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'turn-row btn-plain';
    key.classList.toggle('is-bad', isBad);
    key.classList.toggle('is-wide', isWide);
    key.title = plainText(`${text}. ${about}`);
    key.setAttribute('aria-label', key.title);
    const cells = {
        'turn-row-what': iconText(text),
        [`turn-row-when${tone ? ` is-${tone}` : ''}`]: turns > 0 ? [countdown(turns)] : ['now'],
        'turn-row-stands': [stands]
    };
    Object.entries(cells).forEach(([className, content]) => {
        const cell = document.createElement('span');
        cell.className = className;
        cell.append(...content);
        key.append(cell);
    });
    key.addEventListener('click', () => open());
    return key;
}

// A line in the list's place: how the government fell, or that nothing lies ahead.
function noteLine(text, className = '') {
    const line = document.createElement('div');
    line.className = `turn-note ${className}`.trim();
    line.append(...iconText(text));
    return line;
}

// ----------------------------------------------------------------- the danger alert

// An alert fainter than this could not be seen, so it is not shown at all.
const FAINTEST_ALERT = 0.005;
const clamp01 = value => Math.min(1, Math.max(0, value || 0));

// The danger alert's strength, from 0 to 1, whichever is stronger: the square root of the
// chance of the gravest revolt or revolution this turn, so an unlikely one still shows,
// faintly; or the square of the debt's share of its limit (world.js), so it builds up as
// a default draws near.
const alertLevel = (chance, debt) => Math.max(Math.sqrt(clamp01(chance)), clamp01(debt) ** 2);

// Shows the danger alert at its strength, and at full strength once the government has
// fallen.
function showAlert(level, fallen) {
    if (!alertGlow) return;
    alertGlow.hidden = !(fallen || level >= FAINTEST_ALERT);
    alertGlow.classList.toggle('is-fallen', fallen);
    alertGlow.style.setProperty('--alert', fallen ? '1' : level.toFixed(3));
}

subscribeGame(current => {
    game = current;
    const { model, world } = game;
    const fallen = Boolean(world.over);
    if (dateLine) dateLine.textContent = formatTurnDate(model, world.turn);
    countLine?.replaceChildren(...iconText(turnsText(world.turn)));
    showKey();
    const danger = gravestDanger(world.bloc, model);
    showAlert(alertLevel(danger.chance, world.bloc.values.debt), fallen);
    const rows = fallen ? [] : whatLiesAhead(danger).map(aheadKey);
    if (!rows.length) rows.push(fallen ? noteLine(describeFall(game), 'is-negative') : noteLine('Nothing due'));
    if (aheadHost) tweenFigures(aheadHost, game, () => aheadHost.replaceChildren(...rows));
});

