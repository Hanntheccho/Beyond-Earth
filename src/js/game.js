// game.js - The game on the page, as in Democracy 4: the player governs one bloc, any
// bloc with a profile. It loads the model (data/model) and the bloc tree
// (data/bloc-data.json), takes up the saved game (save.js), plays one turn of it each time the
// turn key plays one (turn.js), and makes the player's moves: policy changes, statutes handed
// over, coalition changes, the stances toward the iggys (bolster or suppress), and the answer to
// a dilemma.
// newGame() starts one, from the popup of the bloc chosen for it (pois.js). Until then, on a
// first visit, or once a fallen government is left behind (leaveGame), the player is choosing
// (isChoosing): the page shows the globe alone (start.js), over a game that nobody plays, as the
// views need one to draw, and none is saved. Views follow it with
// subscribeGame(): the top bar (top-bar.js), the turn panel (turn.js), the government
// window (government.js), the event window (events.js), the ticker's headlines
// (ticker.js) and the POI popups' fact sheets (factsheet.js).
//
// The game and the market (simulation.js) drive each other. Each turn, the market moves
// the bloc played's output, and the game reads how far (playGameTurn): its revenue and
// taxes follow the output. And after every change, the game gives the market the bloc's
// growth from its economy (growthOf in world.js), which the next turn grows it by; the
// blocs not played grow by none, as nobody governs them.
//
// A game starts from a new random seed. Besides the world, this keeps the bloc's past, which
// tells how far each number moved: its last TRAIL_LENGTH turns of every key, and of its political
// capital and reserves under "capital" and "reserves"; its last LOG_LENGTH news items, for the
// headlines; and every bloc as a game with it would start (startingBlocs in world.js), to
// choose from, and for what the fact sheets show of the blocs not played. The world, its
// past and its news are saved after every change, and a game taken up again plays on as it
// would have, as the world keeps its place in the random numbers (rng.js).
import { createModel, MODEL_FILES } from '../engine/model.js';
import { choose, createWorld, growthOf, setGovernment, setPolicy, setStance, setStatute, startingBlocs, turn } from '../engine/world.js';
import { createRng } from '../engine/rng.js';
import { keepWon, markWon } from './goals-won.js';
import { holdLoadingScreen } from './loading-screen.js';
import { keepSaved, saveSoon, savedPart, shortened } from './save.js';
import { simulation } from './simulation.js';

// The turns of its past that the bloc played keeps: as many as the market's items do
// (HISTORY_LENGTH, simulation.js), as its economy has its own among theirs in its market links
// (feed-links.js).
const TRAIL_LENGTH = 60;
const LOG_LENGTH = 20;
// The market feed whose top-level items are the blocs: it grows by the rates the game
// gives it (data-growth in index.html), and its numbers are the blocs' output.
const OUTPUT_FEED = 'blocs';

// { model, world, rng, trail, log, starts, blocNames, currencies, resumed, isChoosing } once loaded:
// trail maps each key to its recent values, oldest first; log holds the news of the game so
// far, newest first, each { turn, item } (keepNews); starts each bloc's key to its state at
// the start of a game, with the goals won with it before (goals-won.js) won already; blocNames each
// bloc's key to its name, and currencies to the
// currency its market value is given in (its own unit in data/bloc-data.json, or the
// tree's); resumed is whether the game was taken up again from a save; and isChoosing whether the
// player has yet to choose a bloc to play.
let game = null;
let blocTree = null;
const listeners = new Set();

async function readJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} could not be loaded (${response.status})`);
    return response.json();
}

function record(trail, world) {
    const { bloc } = world;
    const add = (key, value) => {
        if (!trail.has(key)) trail.set(key, []);
        const past = trail.get(key);
        past.push(value);
        if (past.length > TRAIL_LENGTH) past.shift();
    };
    Object.entries(bloc.values).forEach(([key, value]) => add(key, value));
    add('capital', bloc.capital);
    add('reserves', bloc.reserves);
}

// Keeps the last turn's news in the log, in place of what it held of that turn, as a choice
// made since then adds to them (choose in world.js).
function keepNews() {
    const { news, turn: now } = game.world;
    const latest = news.map(item => ({ turn: now, item })).reverse();
    game.log = [...latest, ...game.log.filter(entry => entry.turn !== now)].slice(0, LOG_LENGTH);
}

// How far one of the bloc played's values, or its capital or reserves, has moved over that many
// turns, or since its past starts, if that is less: the last of its trail is where it stood as
// this turn began (record).
export function moveOver(key, turns) {
    if (!game) return 0;
    const { bloc } = game.world;
    const past = game.trail.get(key) ?? [];
    const now = key in bloc.values ? bloc.values[key] : bloc[key];
    return now - (past.at(-1 - turns) ?? past[0] ?? now);
}
// The same since the turn before.
export const lastMove = key => moveOver(key, 1);

// The market's growth for the turns to come: the bloc played's, from its economy, and
// none once its government has fallen; every other bloc's none.
function driveMarket() {
    const rates = new Map();
    if (game && !game.world.over) rates.set(game.world.blocKey, growthOf(game.world.bloc, game.model));
    simulation.setGrowth(OUTPUT_FEED, rates);
}

// Keeps the goals won so far, so every game after this one starts with them.
function keepGoals() {
    if (keepWon(game.world.bloc)) game.starts.forEach(bloc => markWon(bloc));
}

function publish() {
    keepNews();
    keepGoals();
    driveMarket();
    listeners.forEach(listener => listener(game));
    saveSoon();
}

// The bloc played, as the item of its feed (simulation.js), or null before the game and the market
// have loaded.
export function playedItem() {
    return simulation.getFeed(OUTPUT_FEED).root?.children.find(item => item.tag === game?.world.blocKey) ?? null;
}

// Its output on the market now, or null.
export function playedOutput() {
    const value = playedItem()?.value;
    return value > 0 ? value : null;
}

// Puts a game on the page: its world, its past and its news so far.
function openGame(model, starts, world, trail, log, { resumed = false, isChoosing = false } = {}) {
    const blocNames = new Map((blocTree.children || []).map(node => [node.tag, node.name]));
    const currencies = new Map((blocTree.children || []).map(node => [node.tag, node.unit ?? blocTree.unit ?? '']));
    game = { model, world, rng: createRng(world.rngState), trail, log, starts, blocNames, currencies, resumed, isChoosing };
}

// A new game with the bloc blocKey, from a new random seed, or one that only stands in for it
// until the player has chosen (isChoosing).
function startGame(model, starts, blocKey, isChoosing = false) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const world = createWorld(model, blocTree, seed, blocKey);
    markWon(world.bloc);
    const trail = new Map();
    record(trail, world);
    openGame(model, starts, world, trail, [], { isChoosing });
}

// The game as it is saved (save.js), or null before it has loaded; an empty one while the player
// is choosing, so the next visit goes on from there.
keepSaved('game', () => {
    if (!game) return null;
    if (game.isChoosing) return {};
    const { world, trail, log } = game;
    return { world, log, trail: Object.fromEntries([...trail].map(([key, past]) => [key, past.map(shortened)])) };
});

// The game may have grown since one was saved. What is new in it since then, such as an event or
// a regime, stands in the saved bloc as it does at the start of a game with it.
const isPlain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function addWhatIsNew(saved, start) {
    Object.entries(start).forEach(([key, value]) => {
        if (!(key in saved)) saved[key] = structuredClone(value);
        else if (isPlain(value) && isPlain(saved[key])) addWhatIsNew(saved[key], value);
    });
}

// The same for a whole saved game, whose past starts now for what is new.
function bringUpToDate(saved, starts) {
    const { world, trail } = saved;
    const start = starts.get(world?.blocKey);
    if (!start || !isPlain(world.bloc?.values) || !isPlain(trail)) return;
    addWhatIsNew(world.bloc, start);
    Object.entries(world.bloc.values).forEach(([key, value]) => { trail[key] ??= [value]; });
}

// Whether a saved game still fits the model: its bloc can be played, and has the same keys
// as a game with it would start with, as the data files may have changed since.
function fits(saved, model, starts) {
    const bloc = saved?.world?.bloc;
    const start = starts.get(saved?.world?.blocKey);
    if (!bloc?.values || !start || !saved.trail || !Array.isArray(saved.log)) return false;
    const keys = Object.keys(start.values);
    return Object.keys(start).every(key => key in bloc)
        && model.regimeById.has(bloc.regime)
        && keys.length === Object.keys(bloc.values).length
        && keys.every(key => Number.isFinite(bloc.values[key]) && saved.trail[key]?.length > 0);
}

// Takes up the saved game. Returns whether there was one to take up.
function resumeGame(model, starts) {
    const saved = savedPart('game');
    if (!saved?.world) return false;
    bringUpToDate(saved, starts);
    if (!fits(saved, model, starts)) {
        console.warn('[Game] The saved game no longer fits the data files, so it is dropped.');
        return false;
    }
    openGame(model, starts, saved.world, new Map(Object.entries(saved.trail)), saved.log, { resumed: true });
    return true;
}

async function loadGame() {
    try {
        const [tree, ...parts] = await Promise.all([
            readJson('data/bloc-data.json'),
            ...MODEL_FILES.map(name => readJson(`data/model/${name}.json`))
        ]);
        blocTree = tree;
        const model = createModel(Object.fromEntries(MODEL_FILES.map((name, index) => [name, parts[index]])));
        const starts = startingBlocs(model, blocTree);
        if (!resumeGame(model, starts)) startGame(model, starts, model.rules.playerBloc, true);
        // Only now, as a saved game takes what is new in the model from them (bringUpToDate).
        starts.forEach(bloc => markWon(bloc));
        publish();
    } catch (error) {
        console.error('[Game] The game could not be loaded.', error);
    }
}

// One turn of the game, published to the subscribers, once the market has played its own
// (turn.js): outputBefore is the bloc's output before the market moved it, which the
// output now is measured against. Without both, the engine grows the output by the
// bloc's economy alone. Before the game has loaded, or once the government has fallen,
// it does nothing.
export function playGameTurn(outputBefore = null) {
    if (!game || game.world.over) return;
    const outputNow = playedOutput();
    const market = outputBefore > 0 && outputNow > 0
        ? { output: game.world.bloc.values.output * outputNow / outputBefore }
        : null;
    game.world = turn(game.world, game.model, game.rng, market);
    record(game.trail, game.world);
    publish();
}

// A new game with the bloc blocKey, in place of the one on screen.
export function newGame(blocKey) {
    if (!game?.starts.has(blocKey)) return;
    startGame(game.model, game.starts, blocKey);
    publish();
}

// Leaves the game on screen behind, for the player to choose the next one.
export function leaveGame() {
    if (!game) return;
    game.isChoosing = true;
    publish();
}

// A move by the player: changes the world and publishes it when it worked. Returns the
// engine's error (setPolicy and setGovernment in world.js), or "loading", or null.
function move(make) {
    if (!game) return 'loading';
    const { world, error } = make(game.world);
    if (error) return error;
    if (world !== game.world) {
        game.world = world;
        publish();
    }
    return null;
}

// Moves the policy id to a level, from 0 to 1.
export function applyPolicy(id, level) {
    return move(world => setPolicy(world, game.model, id, level));
}

// Hands the statute id over to the iggy of its claim claimId; for the palace, puts the regime
// claimId to the vote.
export function applyStatute(id, claimId) {
    return move(world => setStatute(world, game.model, id, claimId));
}

// Makes the iggys ids the coalition.
export function applyGovernment(ids) {
    return move(world => setGovernment(world, game.model, ids));
}

// Bolsters the iggy iggyId ("bolster"), suppresses it ("suppress"), or leaves it be (null).
export function applyStance(iggyId, stance) {
    return move(world => setStance(world, game.model, iggyId, stance));
}

// Answers the dilemma waiting with its option choiceId.
export function applyChoice(choiceId) {
    return move(world => choose(world, game.model, choiceId));
}

// Whether a dilemma waits for the player's choice, which comes before the next turn
// (turn.js).
export function dilemmaWaiting() {
    return Boolean(game && !game.world.over && game.world.bloc.dilemma);
}

// listener(game) gets the game once it has loaded (at once, if it already has) and after
// every turn, move and new game. Returns a function that unsubscribes it.
export function subscribeGame(listener) {
    if (typeof listener !== 'function') throw new TypeError('Game subscriber must be a function');
    listeners.add(listener);
    if (game) listener(game);
    return () => listeners.delete(listener);
}

// The label is announced to screen readers while loading, so it stays plain wording.
holdLoadingScreen('game', loadGame());

