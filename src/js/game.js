// game.js - The game on the page, as in Democracy 4: the player governs one bloc, any
// bloc with a profile. It loads the model (data/model) and the bloc tree
// (data/bloc-data.json), starts a game with the bloc chosen last (the rules' playerBloc
// on a first visit; storage.js), plays one turn of it each time the turn key plays one
// (turn.js), and makes the player's moves: policy changes and coalition changes.
// newGame() starts again, with the same bloc or another. Views follow it with
// subscribeGame(): the top bar (top-bar.js), the government window (government.js), the
// ticker's news (ticker.js) and the POI popups' fact sheets (factsheet.js).
//
// A game starts from a new random seed; nothing is saved yet. Besides the world, this
// keeps the bloc's past for the sparklines: its last TRAIL_LENGTH turns of
// every key, of every movement's activism under "activism:<affinity>", and of its
// political capital and reserves under "capital" and "reserves"; and every bloc as a
// game with it would start (startingBlocs in world.js), to choose from, and for what
// the fact sheets show of the blocs not played.
import { createModel, MODEL_FILES } from '../engine/model.js';
import { createWorld, setGovernment, setPolicy, startingBlocs, turn } from '../engine/world.js';
import { createRng } from '../engine/rng.js';
import { holdLoadingScreen } from './loading-screen.js';
import { readStored, writeStored } from './storage.js';

const TRAIL_LENGTH = 600;
// Where the bloc chosen last is kept between visits.
const BLOC_STORAGE_KEY = 'be-bloc';

// { model, world, rng, trail, starts, blocNames, currencies } once loaded: trail maps
// each key to its recent values, oldest first; starts each bloc's key to its state at the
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
    Object.entries(bloc.activism).forEach(([affinity, value]) => add(`activism:${affinity}`, value));
    add('capital', bloc.capital);
    add('reserves', bloc.reserves);
}

function publish() {
    listeners.forEach(listener => listener(game));
}

// A new game with the bloc blocKey, from a new random seed.
function startGame(model, starts, blocKey) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const world = createWorld(model, blocTree, seed, blocKey);
    const trail = new Map();
    record(trail, world);
    const blocNames = new Map((blocTree.children || []).map(node => [node.tag, node.name]));
    const currencies = new Map((blocTree.children || []).map(node => [node.tag, node.unit ?? blocTree.unit ?? '']));
    game = { model, world, rng: createRng(world.rngState), trail, starts, blocNames, currencies };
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

// One turn of the game, published to the subscribers. Before the game has loaded, or
// once the government has fallen, it does nothing.
export function playGameTurn() {
    if (!game || game.world.over) return;
    game.world = turn(game.world, game.model, game.rng);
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

