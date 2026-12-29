#!/usr/bin/env node
// Plays the game model in data/model with the engine in src/engine, without the page:
// a game with one bloc, turn by turn, as the turn key does, with nobody at the controls.
// It prints the bloc's numbers as a table, so they can be balanced; with --all, it plays
// a game with every bloc in turn and prints how each ended. Run it from anywhere; needs
// no packages.
//
//   node tools/sim.mjs                           a run with the defaults below
//   node tools/sim.mjs --bloc <key>              the bloc to play (the rules' playerBloc
//                                                otherwise)
//   node tools/sim.mjs --all                     every bloc in turn, one line each: how
//                                                its game ended, its numbers then, where
//                                                its capital settles, how many events it
//                                                met, and the situations it is in
//   node tools/sim.mjs --turns <n>               how many turns to play
//   node tools/sim.mjs --seed <n>                another seed rolls other chances
//   node tools/sim.mjs --every <n>               print every nth turn (and the last)
//   node tools/sim.mjs --set <policy>=<level>    set a policy before the first turn, at no
//                                                cost and with no law to pass (its effects
//                                                still take their inertia to arrive);
//                                                repeat it for more
//   node tools/sim.mjs --set <statute>=<claim>   hand a statute over the same way, or with
//                                                palace=<regime>, bring another regime in,
//                                                with the policies it decrees
//   node tools/sim.mjs --government <a,b,...>    the coalition before the first turn, at
//                                                no cost
//   node tools/sim.mjs --stance <iggy>=<stance>  bolster or suppress an iggy from the
//                                                first turn (its upkeep still comes off
//                                                the capital every turn); repeat it for
//                                                more
//   node tools/sim.mjs --keys <a,b,...>          the columns: keys, stat categories,
//                                                "iggys", "policies" or "statutes", each
//                                                of which shows the claim it is held by.
//                                                By default, every stat outside the affy
//                                                category, then the derived keys.
//
// The reserves, the budget balance of the next turn and the political capital always
// print, and so does what happened. A game ends early if the government falls. Nobody
// answers a dilemma here, so each takes its default option on the next turn, as an
// undecided government's does (src/engine/world.js). There is no market here: a bloc's
// output (the derived key output, which its revenue and taxes follow) is the trend its
// economy sets alone (outputTargetOf and growthOf in src/engine/world.js).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createModel, MODEL_FILES, DERIVED_KEYS } from '../src/engine/model.js';
import { createWorld, turn, turnDate, budgetOf, capitalTargetOf, carryOut, claimOf } from '../src/engine/world.js';
import { createRng } from '../src/engine/rng.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// What a run uses when the matching option is left out.
const DEFAULT_TURNS = 120;
const DEFAULT_EVERY = 6;
const DEFAULT_SEED = 1;
const OPTIONS = ['--bloc', '--all', '--turns', '--every', '--seed', '--set', '--government', '--stance', '--keys'];
// The options that take no value.
const FLAGS = ['--all'];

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
    const options = { bloc: null, all: false, turns: DEFAULT_TURNS, every: DEFAULT_EVERY, seed: DEFAULT_SEED, set: [], government: null, stances: [], keys: null };
    for (let i = 0; i < args.length; i += 2) {
        const [option, value] = [args[i], args[i + 1]];
        if (!OPTIONS.includes(option)) fail(`unknown option ${option}`);
        if (FLAGS.includes(option)) {
            options.all = true;
            i -= 1;
            continue;
        }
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
            case '--stance': {
                const match = /^([^=]+)=(.+)$/.exec(value);
                if (!match) fail('--stance needs <iggy>=<stance>');
                options.stances.push([match[1].trim(), match[2].trim()]);
                break;
            }
            case '--set': {
                const match = /^([^=]+)=(.+)$/.exec(value);
                if (!match) fail('--set needs <policy>=<level> or <statute>=<claim>');
                options.set.push([match[1].trim(), match[2].trim()]);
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
// "iggys", "policies" or "statutes".
function resolveColumns(model, keys) {
    if (!keys) {
        return [...model.stats.filter(stat => stat.category !== 'affy').map(stat => stat.id), ...DERIVED_KEYS];
    }
    return keys.flatMap(key => {
        if (key === 'iggys') return model.iggys.map(iggy => iggy.id);
        if (key === 'policies') return model.policies.map(policy => policy.id);
        if (key === 'statutes') return model.statutes.map(statute => statute.id);
        if (model.kinds.has(key)) return [key];
        const category = model.stats.filter(stat => stat.category === key).map(stat => stat.id);
        if (!category.length) fail(`--keys: "${key}" is not a key, a stat category, "iggys", "policies" or "statutes"`);
        return category;
    });
}

function describeNews(item, model) {
    switch (item.type) {
        case 'law-passed': return `passed ${item.key}=${item.to}`;
        case 'law-failed': return `failed ${item.key}=${item.to}`;
        case 'regime-in-reach': return `in reach ${item.key}`;
        case 'election-won': return `election won (${item.share.toFixed(2)}, +${item.capital.toFixed(1)} capital)`;
        case 'election-lost': return `election lost (${item.share.toFixed(2)})`;
        case 'stances-lapsed': return 'stances lapsed';
        case 'partner-left': return `left the coalition ${item.key}`;
        case 'goal-won': return `won ${item.key}`;
        case 'situation-started': return `SITUATION ${item.key}`;
        case 'situation-ended': return `ended ${item.key}`;
        case 'event': return `${model.eventById.get(item.key)?.options.length ? 'DILEMMA' : 'EVENT'} ${item.key}`;
        case 'choice': return `${item.ignored ? 'undecided' : 'chose'} ${item.key}`;
        case 'revolt': return `REVOLT ${item.key} (${model.iggyById.get(item.key)?.revolt ?? 'revolt'})`;
        case 'revolution': return `REVOLUTION ${item.key}`;
        case 'default': return 'DEFAULT';
        default: return item.type;
    }
}

function formatDate(model, turnNumber) {
    const { year, month } = turnDate(model, turnNumber);
    return `${year}-${String(month).padStart(2, '0')}`;
}

function row(world, model, columns, news) {
    const { bloc } = world;
    return [
        formatDate(model, world.turn),
        ...columns.map(key => (model.statuteById.has(key) ? claimOf(bloc, model, key).id : bloc.values[key].toFixed(2))),
        bloc.reserves.toFixed(1),
        budgetOf(bloc, model).balance.toFixed(1),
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

// How a game's government fell, in a few words, or that it stood.
function describeEnd(world, model) {
    if (!world.over) return `stood ${world.turn} turns`;
    const { kind, reason, turn } = world.over;
    const how = kind === 'election' ? 'lost the election'
        : kind === 'default' ? 'defaulted'
            : kind === 'revolution' ? `overthrown in ${reason}`
                : `${model.iggyById.get(reason)?.revolt ?? 'revolt'} by ${reason}`;
    return `fell ${formatDate(model, turn)}: ${how}`;
}

// A new game with a bloc, with the options' policies, statutes and coalition set before it
// starts.
function startGame(model, blocTree, blocKey, options) {
    if (!model.blocs.some(profile => profile.blocKey === blocKey)) fail(`--bloc: "${blocKey}" has no profile in data/model/blocs.json`);
    const world = createWorld(model, blocTree, options.seed, blocKey);
    options.set.forEach(([id, to]) => {
        const claims = model.statuteById.get(id)?.claims;
        if (claims) {
            if (!claims.some(claim => claim.id === to)) fail(`--set: "${to}" is not a claim to ${id}, which has ${claims.map(claim => claim.id).join(', ')}`);
            carryOut(world.bloc, model, { key: id, to }, world.turn);
            return;
        }
        const level = Number(to);
        if (!model.policyById.has(id)) fail(`--set: "${id}" is not a policy or a statute`);
        if (!(level >= 0 && level <= 1)) fail(`--set: ${id} needs a level from 0 to 1`);
        world.bloc.values[id] = level;
    });
    if (options.government) {
        const unknown = options.government.filter(id => !model.iggyById.has(id));
        if (unknown.length || !options.government.length) fail(`--government needs iggy ids; not iggys: ${unknown.join(', ')}`);
        world.bloc.government = model.iggys.map(iggy => iggy.id).filter(id => options.government.includes(id));
    }
    options.stances.forEach(([id, stance]) => {
        if (!model.iggyById.has(id)) fail(`--stance: "${id}" is not an iggy`);
        if (!model.rules.stances[stance]) fail(`--stance: "${stance}" is not one of ${Object.keys(model.rules.stances).join(', ') || 'the rules\' stances (none)'}`);
        world.bloc.stances[id] = stance;
    });
    return world;
}

const options = readOptions(process.argv.slice(2));
const model = loadModel();
const blocTree = readJson('data', 'bloc-data.json');

if (options.all) {
    // Every bloc's game from the same seed, one line each.
    const lines = model.blocs.map(({ blocKey }) => {
        let world = startGame(model, blocTree, blocKey, options);
        // The situations the bloc starts in, so the ones it falls into later stand out.
        const startedIn = new Set(model.situations.filter(situation => world.bloc.values[situation.id] === 1).map(situation => situation.id));
        const rng = createRng(world.rngState);
        let events = 0;
        for (let i = 1; i <= options.turns && !world.over; i++) {
            world = turn(world, model, rng);
            events += world.news.filter(item => item.type === 'event').length;
        }
        const { bloc } = world;
        // Where the capital settles at the income it has then (capitalTargetOf), if it wanes.
        const settles = capitalTargetOf(bloc, model);
        return [
            blocKey,
            bloc.regime,
            bloc.values.legitimacy.toFixed(2),
            bloc.values.popularity.toFixed(2),
            bloc.reserves.toFixed(1),
            budgetOf(bloc, model).balance.toFixed(1),
            bloc.capital.toFixed(1),
            settles === null ? '-' : settles.toFixed(1),
            String(events),
            describeEnd(world, model),
            // The situations the bloc is in at the end, a star on each it fell into in play.
            model.situations.filter(situation => bloc.values[situation.id] === 1)
                .map(situation => `${situation.id}${startedIn.has(situation.id) ? '' : '*'}`).join(' ')
        ];
    });
    console.log(`Every bloc, seed ${options.seed}, up to ${options.turns} turn(s) from ${formatDate(model, 0)}\n`);
    printTable(['bloc', 'regime', 'legitimacy', 'popularity', 'reserves', 'balance', 'capital', 'settles', 'events', 'end', 'situations (* fell into in play)'], lines);
} else {
    const blocKey = options.bloc ?? model.rules.playerBloc;
    let world = startGame(model, blocTree, blocKey, options);
    const columns = resolveColumns(model, options.keys);
    const rng = createRng(world.rngState);
    const rows = [row(world, model, columns, [])];
    let news = [];
    for (let i = 1; i <= options.turns && !world.over; i++) {
        world = turn(world, model, rng);
        world.news.forEach(item => news.push(describeNews(item, model)));
        if (world.turn % options.every === 0 || i === options.turns || world.over) {
            rows.push(row(world, model, columns, news));
            news = [];
        }
    }
    console.log(`${blocKey}, seed ${options.seed}, ${world.turn} turn(s) from ${formatDate(model, 0)}\n`);
    printTable(['date', ...columns, 'reserves', 'balance', 'capital', 'news'], rows);
    if (world.over) console.log(`\nThe government ${describeEnd(world, model)}.`);
}

