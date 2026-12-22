// turn.js - The turn panel (.turn-panel in index.html, turn-panel.css), docked to the
// bottom right corner of the screen: the date, what lies ahead, and the turn key
// (#turn-key), which brings it on.
//
// The world only moves on a turn, and each press of the key plays one: the simulation
// steps once (simulation.js) and its feeds publish the new numbers to the treemaps, the
// ledgers and the ticker, and the game plays a turn of the bloc played (game.js), which
// reads how far the market moved its output, and which the POI fact sheets follow.
// Whatever else is to change from one turn to the next goes in playTurn() too. A turn
// played while the views are still tweening the last one makes them go on from where they
// are. A month passing is heavier than a click: each turn played has its own sound
// (audio.js playTurnSound), breaks the signal everywhere at once (glitch.js glitchTurn),
// and sweeps a dark band down the screen (.vfx-turn, vfx.css) while the key's icon turns
// once (is-turning, turn-panel.css); with reduced motion, the sound alone.
//
// The key says what a press does (KEY_LOOKS): it plays the next turn; while a dilemma
// waits for the player's choice (game.js), as in Democracy 4, it plays none, and opens the
// event window that asks it (events.js); and once the government has fallen, it starts a
// new game with the same bloc.
//
// What lies ahead (whatLiesAhead) is listed soonest first, each a key that opens what
// explains it, with how it stands now and the turns left to it: a dilemma that waits, the
// likeliest revolt or revolution, the laws on their way, the next election, and a default
// the debt is heading for. While a revolt or a revolution may break out, or the debt draws
// near its limit, a red glow round the screen's edges warns of it too (.vfx-alert,
// vfx.css), the stronger the graver; once the government has fallen, the panel says how,
// and it glows at full strength.
import { simulation } from './simulation.js';
import { dilemmaWaiting, newGame, playedOutput, playGameTurn, subscribeGame } from './game.js';
import { describeFall, formatTurnDate, formatVote, iconMark, iconText, keyMark, kindIcon, numberIcon, plainText } from './game-news.js';
import { showEvent } from './events.js';
import { showGovernmentSection } from './government.js';
import { playClickSound, playTurnSound } from './audio.js';
import { glitchTurn } from './glitch.js';
import { motionPreference } from './motion.js';
import { lawPassChance, revoltChance, situationsOf, turnsToDefault } from '../engine/world.js';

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
    playTurnSound();
    glitchTurn();
    playOnce(sweep, 'is-sweeping');
    playOnce(turnKey, 'is-turning');
}

function playTurn() {
    feelTurn();
    const outputBefore = playedOutput();
    simulation.tick();
    playGameTurn(outputBefore);
}

// ----------------------------------------------------------------- the key

// What the key shows, by what a press on it does: the words, their icon, and a tooltip.
// index.html has it as it is when ready.
const KEY_LOOKS = {
    ready: { label: 'Next turn', icon: 'assets/btn/next.svg', title: '' },
    waiting: { label: 'Decide', icon: kindIcon('event'), title: 'A dilemma waits for your choice before the next turn' },
    fallen: { label: 'New game', icon: 'assets/btn/play.svg', title: 'Your government has fallen: start again with the same bloc' }
};
// A press this soon after the fall, in ms, was meant for one more turn, so it starts no
// new game.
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
    turnKey.classList.toggle('is-waiting', state === 'waiting');
}

turnKey?.addEventListener('click', () => {
    if (keyState === 'ready') {
        playTurn();
        return;
    }
    if (keyState === 'fallen' && performance.now() - fellAt < FALL_PAUSE_MS) return;
    playClickSound();
    if (keyState === 'waiting') showEvent();
    else newGame();
});

// ----------------------------------------------------------------- what lies ahead

// A default further off than this, in turns, is not in sight yet.
const DEFAULT_SIGHT_TURNS = 48;

const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const percent = value => `${Math.round(value * 100)}%`;
const inTurns = count => `in ${count} turn${count === 1 ? '' : 's'}`;
// A name after the icon of one of the bloc's numbers, as keyMark has a key's (game-news.js).
const numberMark = (key, name) => `${iconMark(numberIcon(key))}\u00a0${name}`;

// The likeliest revolt or revolution in the bloc this turn: { chance, what, key, section },
// with key the group or the situation behind it, and section the government window's
// section that shows it.
function gravestDanger(bloc, model) {
    let worst = { chance: 0, what: '', key: '', section: 'groups' };
    model.groups.forEach(group => {
        const chance = revoltChance(bloc, model, group.id);
        if (chance > worst.chance) worst = { chance, what: group.revolt, key: group.id, section: 'groups' };
    });
    situationsOf(bloc, model).forEach(({ situation, chance }) => {
        if (chance > worst.chance) worst = { chance, what: 'Revolution', key: situation.id, section: 'situations' };
    });
    return worst;
}

// What lies ahead of the bloc, soonest first, each { turns, text, stands, about, isBad,
// open }: the turns left to it, none for a dilemma, which waits now; what it is, after its
// icon (the marks, game-news.js); how it stands, a share; what that means, in words;
// whether it would bring the government down, or holds the turn up; and what a press on
// it opens.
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
        const chance = `${amountFormat.format(danger.chance * 100)}%`;
        rows.push({
            turns: 1, text: keyMark(game, blocKey, danger.key), stands: chance, isBad: true,
            about: `${danger.what}: its chance to bring your government down next turn is ${chance}`,
            open: () => showGovernmentSection(danger.section)
        });
    }
    bloc.laws.forEach(law => {
        const chance = percent(lawPassChance(bloc, model, law.policyId, law.level));
        rows.push({
            turns: law.turnsLeft, text: keyMark(game, blocKey, law.policyId), stands: chance, isBad: false,
            about: `A law to bring it to ${percent(law.level)} comes to the vote ${inTurns(law.turnsLeft)}; its chance to pass, as things stand, is ${chance}`,
            open: () => showGovernmentSection('policies')
        });
    });
    const { elections } = model.regimeById.get(bloc.regime) ?? {};
    if (elections) {
        const { majority } = model.rules.government;
        const turns = elections - (world.turn % elections);
        const vote = formatVote(values.popularity);
        rows.push({
            turns, text: numberMark('popularity', 'Election'), stands: vote, isBad: values.popularity < majority,
            about: `The next election comes ${inTurns(turns)}: ${vote} of the vote as things stand, and your government falls below ${percent(majority)}`,
            open: () => showGovernmentSection('government')
        });
    }
    const turns = turnsToDefault(bloc, model);
    if (turns !== null && turns <= DEFAULT_SIGHT_TURNS) {
        const debt = percent(values.debt);
        rows.push({
            turns, text: numberMark('reserves', 'Default'), stands: debt, isBad: true,
            about: `At this balance the debt, now at ${debt} of its limit, reaches it ${inTurns(turns)}, and your government falls`,
            open: () => showGovernmentSection('budget')
        });
    }
    return rows.sort((a, b) => a.turns - b.turns);
}

// The key of one thing that lies ahead: what it is, how it stands, and the turns left to
// it, counted down as to a launch. Its tooltip tells it all in words, its name whole.
function aheadKey({ turns, text, stands, about, isBad, open }) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'turn-row btn-plain';
    key.classList.toggle('is-bad', isBad);
    key.title = `${plainText(text)}. ${about}`;
    key.setAttribute('aria-label', key.title);
    const cells = { 'turn-row-what': text, 'turn-row-stands': stands, 'turn-row-when': turns > 0 ? `T-${turns}` : 'now' };
    Object.entries(cells).forEach(([className, content]) => {
        const cell = document.createElement('span');
        cell.className = className;
        cell.append(...iconText(content));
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
    if (countLine) countLine.textContent = `Turn ${world.turn}`;
    showKey();
    const danger = gravestDanger(world.bloc, model);
    showAlert(alertLevel(danger.chance, world.bloc.values.debt), fallen);
    const rows = fallen ? [] : whatLiesAhead(danger).map(aheadKey);
    if (!rows.length) rows.push(fallen ? noteLine(describeFall(game), 'is-negative') : noteLine('Nothing due'));
    aheadHost?.replaceChildren(...rows);
});

