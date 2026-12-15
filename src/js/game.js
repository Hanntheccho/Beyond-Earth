// game.js - The game on the page. It loads the model (data/model) and the bloc tree
// (data/bloc-data.json), makes the world of every bloc (src/engine/world.js), plays one
// turn of it each time the turn key plays one (turn.js), and makes the player's moves:
// policy changes and coalition changes in the bloc the player governs. Views follow it
// with subscribeGame(): the government window (government.js), the game bar
// (game-bar.js), the ticker's news (ticker.js) and the POI popups' fact sheets
// (factsheet.js).
//
// A new world, from a new random seed, starts on every visit and with restartGame();
// nothing is saved yet. Besides the world, this keeps each bloc's recent values for the
// sparklines: its last TRAIL_LENGTH turns of every key, and of every movement's activism
// under "activism:<affinity>".
import { createModel, MODEL_FILES } from '../engine/model.js';
import { createWorld, setGovernment, setPolicy, turn } from '../engine/world.js';
import { createRng } from '../engine/rng.js';
import { holdLoadingScreen } from './loading-screen.js';

const TRAIL_LENGTH = 60;

// { model, world, rng, trails, blocNames } once loaded: trails maps each bloc's key to
// its keys' recent values, oldest first; blocNames each bloc's key to its name.
let game = null;
let blocTree = null;
const listeners = new Set();

async function readJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} could not be loaded (${response.status})`);
    return response.json();
}

function record(trails, world) {
    Object.entries(world.blocs).forEach(([blocKey, bloc]) => {
        if (!trails.has(blocKey)) trails.set(blocKey, new Map());
        const trail = trails.get(blocKey);
        const add = (key, value) => {
            if (!trail.has(key)) trail.set(key, []);
            const past = trail.get(key);
            past.push(value);
            if (past.length > TRAIL_LENGTH) past.shift();
        };
        Object.entries(bloc.values).forEach(([key, value]) => add(key, value));
        Object.entries(bloc.activism).forEach(([affinity, value]) => add(`activism:${affinity}`, value));
    });
}

function publish() {
    listeners.forEach(listener => listener(game));
}

// A new world on the loaded model, from a new random seed.
function startWorld(model) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const world = createWorld(model, blocTree, seed);
    const trails = new Map();
    record(trails, world);
    const blocNames = new Map((blocTree.children || []).map(node => [node.tag, node.name]));
    game = { model, world, rng: createRng(world.rngState), trails, blocNames };
}

async function loadGame() {
    try {
        const [tree, ...parts] = await Promise.all([
            readJson('data/bloc-data.json'),
            ...MODEL_FILES.map(name => readJson(`data/model/${name}.json`))
        ]);
        blocTree = tree;
        startWorld(createModel(Object.fromEntries(MODEL_FILES.map((name, index) => [name, parts[index]]))));
        publish();
    } catch (error) {
        console.error('[Game] The game could not be loaded.', error);
    }
}

// One turn of the world, published to the subscribers. Before the game has loaded, or
// once the player's government has fallen, it does nothing.
export function playGameTurn() {
    if (!game || game.world.over) return;
    game.world = turn(game.world, game.model, game.rng);
    record(game.trails, game.world);
    publish();
}

// A fresh world in place of the one on screen.
export function restartGame() {
    if (!game) return;
    startWorld(game.model);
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

// Moves the policy id of the player's bloc to a level, from 0 to 1.
export function applyPolicy(id, level) {
    return move(world => setPolicy(world, game.model, world.playerBloc, id, level));
}

// Makes the groups ids the coalition of the player's bloc.
export function applyGovernment(ids) {
    return move(world => setGovernment(world, game.model, world.playerBloc, ids));
}

// listener(game) gets { model, world, trails, blocNames } once the game has loaded (at
// once, if it already has) and after every turn and move. Returns a function that
// unsubscribes it.
export function subscribeGame(listener) {
    if (typeof listener !== 'function') throw new TypeError('Game subscriber must be a function');
    listeners.add(listener);
    if (game) listener(game);
    return () => listeners.delete(listener);
}

// The label is announced to screen readers while loading, so it stays plain wording.
holdLoadingScreen('game', loadGame());

