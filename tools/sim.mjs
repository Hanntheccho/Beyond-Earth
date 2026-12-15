#!/usr/bin/env node
// Plays the game model in data/model with the engine in src/engine, without the page:
// every bloc with a profile, turn by turn, as the turn key does. It prints one bloc's
// numbers as a table, so they can be balanced, then where every bloc ended up and the
// revolts and new governments along the way. Run it from anywhere; needs no packages.
//
//   node tools/sim.mjs                           a run with the defaults below
//   node tools/sim.mjs --bloc <key>              the bloc to show (the player's otherwise)
//   node tools/sim.mjs --turns <n>               how many turns to play
//   node tools/sim.mjs --seed <n>                another seed rolls other chances
//   node tools/sim.mjs --every <n>               print every nth turn (and the last)
//   node tools/sim.mjs --set <policy>=<level>    set a policy of the shown bloc before the
//                                                first turn, at no cost and with no law to
//                                                pass (its effects still take their
//                                                inertia to arrive); repeat it for more
//   node tools/sim.mjs --government <a,b,...>    the shown bloc's coalition before the
//                                                first turn, at no cost
//   node tools/sim.mjs --keys <a,b,...>          the columns: keys, stat categories,
//                                                "groups" or "policies". By default, every
//                                                stat outside the affinity category, then
//                                                the derived keys.
//
// The treasury, the budget balance of the next turn and the political capital always
// print, and so does what happened in the shown bloc. The run ends early if the
// player's government falls.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createModel, MODEL_FILES, DERIVED_KEYS } from '../src/engine/model.js';
import { createWorld, turn, turnDate, budgetOf } from '../src/engine/world.js';
import { createRng } from '../src/engine/rng.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// What a run uses when the matching option is left out.
const DEFAULT_TURNS = 120;
const DEFAULT_EVERY = 6;
const DEFAULT_SEED = 1;
const OPTIONS = ['--bloc', '--turns', '--every', '--seed', '--set', '--government', '--keys'];

function fail(message) {
    console.error(`sim: ${message}`);
    process.exit(1);
}

function wholeNumber(option, text, min) {
    const value = Number(text);
    if (!Number.isInteger(value) || value < min) fail(`${option} needs a whole number of at least ${min}`);
    return value;
}

const listOf = text => text.split(',').map(item => item.trim()).filter(Boolean);

function readOptions(args) {
    const options = { bloc: null, turns: DEFAULT_TURNS, every: DEFAULT_EVERY, seed: DEFAULT_SEED, set: [], government: null, keys: null };
    for (let i = 0; i < args.length; i += 2) {
        const [option, value] = [args[i], args[i + 1]];
        if (!OPTIONS.includes(option)) fail(`unknown option ${option}`);
        if (value === undefined) fail(`${option} needs a value`);
        switch (option) {
            case '--bloc':
                options.bloc = value;
                break;
            case '--turns':
                options.turns = wholeNumber(option, value, 1);
                break;
            case '--every':
                options.every = wholeNumber(option, value, 1);
                break;
            case '--seed':
                options.seed = wholeNumber(option, value, 0);
                break;
            case '--government':
                options.government = listOf(value);
                break;
            case '--keys':
                options.keys = listOf(value);
                break;
            case '--set': {
                const match = /^([^=]+)=(.+)$/.exec(value);
                const level = match ? Number(match[2]) : NaN;
                if (!match || !(level >= 0 && level <= 1)) fail('--set needs <policy>=<level>, with a level from 0 to 1');
                options.set.push([match[1].trim(), level]);
                break;
            }
        }
    }
    return options;
}

// A JSON file of the project; trimStart() also drops a byte order mark.
function readJson(...parts) {
    try {
        return JSON.parse(fs.readFileSync(path.join(ROOT, ...parts), 'utf8').trimStart());
    } catch (error) {
        return fail(`${parts.join('/')} could not be read: ${error.message}`);
    }
}

function loadModel() {
    const files = Object.fromEntries(MODEL_FILES.map(name => [name, readJson('data', 'model', `${name}.json`)]));
    try {
        return createModel(files);
    } catch (error) {
        return fail(`the model could not be loaded: ${error.message}`);
    }
}

// The keys to print, from --keys: a key itself, a stat category (every stat in it),
// "groups" or "policies".
function resolveColumns(model, keys) {
    if (!keys) {
        return [...model.stats.filter(stat => stat.category !== 'affinity').map(stat => stat.id), ...DERIVED_KEYS];
    }
    return keys.flatMap(key => {
        if (key === 'groups') return model.groups.map(group => group.id);
        if (key === 'policies') return model.policies.map(policy => policy.id);
        if (model.kinds.has(key)) return [key];
        const category = model.stats.filter(stat => stat.category === key).map(stat => stat.id);
        if (!category.length) fail(`--keys: "${key}" is not a key, a stat category, "groups" or "policies"`);
        return category;
    });
}

function describeNews(item, model) {
    switch (item.type) {
        case 'law-passed': return `passed ${item.key}=${item.level}`;
        case 'law-failed': return `failed ${item.key}=${item.level}`;
        case 'election-won': return `election won (${item.share.toFixed(2)})`;
        case 'election-lost': return `election lost (${item.share.toFixed(2)})`;
        case 'revolt': return `REVOLT ${item.key} (${model.groupById.get(item.key)?.revolt ?? 'revolt'})`;
        case 'revolution': return `REVOLUTION ${item.key}`;
        case 'government': return `government ${(item.groups || []).join('+')}${item.regime ? ` under ${item.regime}` : ''}`;
        default: return item.type;
    }
}

function formatDate(model, turnNumber) {
    const { year, month } = turnDate(model, turnNumber);
    return `${year}-${String(month).padStart(2, '0')}`;
}

function row(world, blocKey, model, columns, news) {
    const bloc = world.blocs[blocKey];
    return [
        formatDate(model, world.turn),
        ...columns.map(key => bloc.values[key].toFixed(2)),
        bloc.treasury.toFixed(1),
        budgetOf(bloc.values, model).balance.toFixed(1),
        bloc.capital.toFixed(1),
        news.join('; ')
    ];
}

function printTable(header, rows) {
    // Every column but the last is padded to its widest cell.
    const widths = header.map((title, index) => Math.max(title.length, ...rows.map(cells => cells[index].length)));
    const line = cells => cells
        .map((cell, index) => (index === cells.length - 1 ? cell : cell.padStart(widths[index])))
        .join('  ')
        .trimEnd();
    console.log(line(header));
    rows.forEach(cells => console.log(line(cells)));
}

const options = readOptions(process.argv.slice(2));
const model = loadModel();
const blocKey = options.bloc ?? model.rules.playerBloc;
let world = createWorld(model, readJson('data', 'bloc-data.json'), options.seed);
const shown = world.blocs[blocKey];
if (!shown) fail(`--bloc: "${blocKey}" has no profile in data/model/blocs.json`);
options.set.forEach(([id, level]) => {
    if (!model.policyById.has(id)) fail(`--set: "${id}" is not a policy`);
    shown.values[id] = level;
});
if (options.government) {
    const unknown = options.government.filter(id => !model.groupById.has(id));
    if (unknown.length || !options.government.length) fail(`--government needs group ids; not groups: ${unknown.join(', ')}`);
    shown.government = model.groups.map(group => group.id).filter(id => options.government.includes(id));
}
const columns = resolveColumns(model, options.keys);

const rng = createRng(world.rngState);
const rows = [row(world, blocKey, model, columns, [])];
const upheavals = [];
let news = [];
for (let i = 1; i <= options.turns && !world.over; i++) {
    world = turn(world, model, rng);
    world.news.forEach(item => {
        if (item.blocKey === blocKey) news.push(describeNews(item, model));
        if (['revolt', 'revolution', 'government', 'election-lost'].includes(item.type)) {
            upheavals.push(`${formatDate(model, world.turn)}  ${item.blocKey}: ${describeNews(item, model)}`);
        }
    });
    if (world.turn % options.every === 0 || i === options.turns || world.over) {
        rows.push(row(world, blocKey, model, columns, news));
        news = [];
    }
}

console.log(`${blocKey}, seed ${options.seed}, ${world.turn} turn(s) from ${formatDate(model, 0)}\n`);
printTable(['date', ...columns, 'treasury', 'balance', 'capital', 'news'], rows);
if (world.over) {
    const { kind, reason } = world.over;
    const name = kind === 'election' ? 'lost the election'
        : kind === 'revolution' ? `revolution of the ${reason} movement`
            : `${model.groupById.get(reason)?.revolt ?? 'revolt'} by ${reason}`;
    console.log(`\nThe player's government fell in ${formatDate(model, world.over.turn)}: ${name}.`);
}

console.log('\nEvery bloc at the end\n');
printTable(['bloc', 'regime', 'legitimacy', 'popularity', 'treasury', 'government'], Object.entries(world.blocs).map(([key, bloc]) => [
    key,
    bloc.regime,
    bloc.values.legitimacy.toFixed(2),
    bloc.values.popularity.toFixed(2),
    bloc.treasury.toFixed(1),
    bloc.government.join('+')
]));
if (upheavals.length) {
    console.log('\nRevolts, lost elections and new governments\n');
    upheavals.forEach(line => console.log(line));
}

