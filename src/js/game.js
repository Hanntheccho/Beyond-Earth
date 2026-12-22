// game.js - The game on the page, as in Democracy 4: the player governs one bloc, any
// bloc with a profile. It loads the model (data/model) and the bloc tree
// (data/bloc-data.json), starts a game with the bloc chosen last (the rules' playerBloc
// on a first visit; storage.js), plays one turn of it each time the turn key plays one
// (turn.js), and makes the player's moves: policy changes, coalition changes, the
// stances toward the groups (bolster or suppress), and the answer to a dilemma.
// newGame() starts again, with the same bloc or another. Views follow it with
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
// A game starts from a new random seed; nothing is saved yet. Besides the world, this
// keeps the bloc's past for the sparklines: its last TRAIL_LENGTH turns of every key, and
// of its political capital and reserves under "capital" and "reserves"; its last
// LOG_LENGTH news items, for the headlines; and every bloc as a game with it would start
// (startingBlocs in world.js), to choose from, and for what the fact sheets show of the
// blocs not played.
import { createModel, MODEL_FILES } from '../engine/model.js';
import { choose, createWorld, growthOf, setGovernment, setPolicy, setStance, startingBlocs, turn } from '../engine/world.js';
import { createRng } from '../engine/rng.js';
import { holdLoadingScreen } from './loading-screen.js';
import { simulation } from './simulation.js';
import { readStored, writeStored } from './storage.js';

const TRAIL_LENGTH = 600;
const LOG_LENGTH = 20;
// Where the bloc chosen last is kept between visits.
const BLOC_STORAGE_KEY = 'be-bloc';
// The market feed whose top-level items are the blocs: it grows by the rates the game
// gives it (data-growth in index.html), and its numbers are the blocs' output.
const OUTPUT_FEED = 'blocs';

// { model, world, rng, trail, log, starts, blocNames, currencies } once loaded: trail maps
// each key to its recent values, oldest first; log holds the news of the game so far,
// newest first, each { turn, item } (keepNews); starts each bloc's key to its state at the
// start of a game; blocNames each bloc's key to its name, and currencies to the currency
// its market value is given in (its own unit in data/bloc-data.json, or the tree's).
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

// The market's growth for the turns to come: the bloc played's, from its economy, and
// none once its government has fallen; every other bloc's none.
function driveMarket() {
    const rates = new Map();
    if (game && !game.world.over) rates.set(game.world.blocKey, growthOf(game.world.bloc, game.model));
    simulation.setGrowth(OUTPUT_FEED, rates);
}

function publish() {
    keepNews();
    driveMarket();
    listeners.forEach(listener => listener(game));
}

// The bloc played's output on the market now (simulation.js), or null before the game
// and the market have loaded.
export function playedOutput() {
    if (!game) return null;
    const node = simulation.getFeed(OUTPUT_FEED).root?.children.find(item => item.tag === game.world.blocKey);
    return node?.value > 0 ? node.value : null;
}

// A new game with the bloc blocKey, from a new random seed.
function startGame(model, starts, blocKey) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const world = createWorld(model, blocTree, seed, blocKey);
    const trail = new Map();
    record(trail, world);
    const blocNames = new Map((blocTree.children || []).map(node => [node.tag, node.name]));
    const currencies = new Map((blocTree.children || []).map(node => [node.tag, node.unit ?? blocTree.unit ?? '']));
    game = { model, world, rng: createRng(world.rngState), trail, log: [], starts, blocNames, currencies };
    writeStored(BLOC_STORAGE_KEY, blocKey);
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
        const stored = readStored(BLOC_STORAGE_KEY);
        startGame(model, starts, starts.has(stored) ? stored : model.rules.playerBloc);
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

// A new game in place of the one on screen: with the bloc blocKey, or the same one again.
export function newGame(blocKey = game?.world.blocKey) {
    if (!game?.starts.has(blocKey)) return;
    startGame(game.model, game.starts, blocKey);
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

// Makes the groups ids the coalition.
export function applyGovernment(ids) {
    return move(world => setGovernment(world, game.model, ids));
}

// Bolsters the group groupId ("bolster"), suppresses it ("suppress"), or leaves it be (null).
export function applyStance(groupId, stance) {
    return move(world => setStance(world, game.model, groupId, stance));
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

