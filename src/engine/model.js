// model.js - Builds the engine's model from the files in data/model (explained in
// data/model/model.md): the rules every bloc shares, the stats, policies and interest
// groups every bloc has, the effects between them, and each bloc's short profile.
// createModel() compiles every formula once and indexes every key, and throws at the
// first thing the engine could not play (a missing list, an unknown key, a malformed
// formula). tools/validate.mjs checks the same files more closely and reports every
// problem at once.
import { compileFormula, FormulaError } from './formula.js';

// The files createModel() takes, by name: the parsed data/model/<name>.json.
export const MODEL_FILES = ['rules', 'stats', 'policies', 'groups', 'effects', 'blocs'];

// Keys the engine works out itself every turn. Effects and rules can read them as a
// fromKey, but nothing can push them:
//   legitimacy  how firmly the government stands on the groups that hold power: the
//               share of all clout in its coalition and their approval (Victoria 3)
//   popularity  every group's approval, weighted by its clout: how the bloc feels about
//               its government, and in a regime with elections, the vote (Democracy 4)
//   debt        how far the reserves are below zero, as a share of the debt limit
//   output      the bloc's output on the market, as a share of what it was when the game
//               started: as the market moves it on the page (simulation.js), or without
//               one, as its growth alone moves it (world.js growthOf). The revenue and the
//               taxes read it, so the money follows the market
export const DERIVED_KEYS = ['legitimacy', 'popularity', 'debt', 'output'];

// What the engine measures on each bloc of data/bloc-data.json when a game starts, for
// the rules' derive section (world.js):
//   size           the bloc's total output, on a log scale from the smallest bloc's (0)
//                  to the largest bloc's (1)
//   fragmentation  how evenly that output is split among its members: 0 when one member
//                  holds it all, toward 1 for many equal members
export const MEASURES = ['size', 'fragmentation'];

// The stat category of the Big Six affinities: each has a movement and an ideology axis.
export const AFFINITY_CATEGORY = 'affinity';

function compile(text, where) {
    try {
        return compileFormula(text);
    } catch (error) {
        if (error instanceof FormulaError) throw new Error(`${where}: ${error.message} in ${JSON.stringify(text)}`);
        throw error;
    }
}

// files: { rules, stats, policies, groups, effects, blocs }, each the parsed JSON of its file.
export function createModel(files) {
    const kinds = new Map(DERIVED_KEYS.map(key => [key, 'derived']));

    const listOf = (name, field) => {
        const items = files[name]?.[field];
        if (!Array.isArray(items)) throw new Error(`data/model/${name}.json needs a "${field}" list`);
        return items;
    };
    const addKey = (entry, kind, name) => {
        if (typeof entry?.id !== 'string' || !entry.id) throw new Error(`data/model/${name}.json: an entry has no id`);
        if (kinds.has(entry.id)) throw new Error(`data/model/${name}.json: the key "${entry.id}" is already taken`);
        kinds.set(entry.id, kind);
    };
    const requireKey = (key, where) => {
        if (!kinds.has(key)) throw new Error(`${where}: "${key}" is not a stat, policy, group or derived key`);
    };

    // A rule is { fromKey, formula }: the formula applied to fromKey's current value.
    // A plain number stands for a rule that always gives that number.
    const makeRule = (raw, where) => {
        if (typeof raw === 'number' && Number.isFinite(raw)) return { fromKey: null, formula: () => raw };
        if (!raw || typeof raw !== 'object') throw new Error(`${where}: expected a number or { fromKey, formula }`);
        requireKey(raw.fromKey, where);
        return { fromKey: raw.fromKey, formula: compile(raw.formula, where) };
    };

    // Keys first, so every reference below can be resolved, whatever the file order.
    const rawStats = listOf('stats', 'stats');
    const rawPolicies = listOf('policies', 'policies');
    const rawGroups = listOf('groups', 'groups');
    rawStats.forEach(stat => addKey(stat, 'stat', 'stats'));
    rawPolicies.forEach(policy => addKey(policy, 'policy', 'policies'));
    rawGroups.forEach(group => addKey(group, 'group', 'groups'));

    const stats = rawStats.map(stat => ({ ...stat }));
    const affinities = stats.filter(stat => stat.category === AFFINITY_CATEGORY).map(stat => stat.id);
    const requireAffinity = (id, where) => {
        if (!affinities.includes(id)) throw new Error(`${where}: "${id}" is not an affinity stat`);
    };

    const policies = rawPolicies.map(policy => {
        if (policy.affinity !== undefined) requireAffinity(policy.affinity, `policy "${policy.id}" affinity`);
        // A cost scaled by a key's value: a tax on the economy brings more from a bigger one.
        if (policy.scale !== undefined) requireKey(policy.scale, `policy "${policy.id}" scale`);
        return {
            ...policy,
            level: policy.level ?? 0,
            capital: policy.capital ?? 0,
            turns: policy.turns ?? 0,
            scale: policy.scale ?? null,
            cost: policy.cost === undefined ? () => 0 : compile(policy.cost, `policy "${policy.id}" cost`)
        };
    });
    // Every affinity's policies, for the groups' ideologies and the movements (world.js).
    const affinityPolicies = new Map(affinities.map(id => [id, policies.filter(policy => policy.affinity === id)]));

    const groups = rawGroups.map(group => {
        const ideology = group.ideology || {};
        Object.keys(ideology).forEach(id => requireAffinity(id, `group "${group.id}" ideology`));
        return { ...group, ideology, clout: makeRule(group.clout, `group "${group.id}" clout`) };
    });

    const effects = listOf('effects', 'effects').map((effect, index) => {
        const where = `effects[${index}] (${effect?.fromKey} -> ${effect?.toKey})`;
        requireKey(effect?.fromKey, where);
        const toKind = kinds.get(effect.toKey);
        if (toKind !== 'stat' && toKind !== 'group') throw new Error(`${where}: the toKey must be a stat or a group`);
        const inertia = effect.inertia ?? 0;
        if (!Number.isInteger(inertia) || inertia < 0) throw new Error(`${where}: inertia must be a whole number of turns, 0 or more`);
        return { fromKey: effect.fromKey, toKey: effect.toKey, formula: compile(effect.formula, where), inertia };
    });

    // Every effect by the key it reads, for a law's stances (world.js).
    const outgoing = new Map();
    effects.forEach(effect => {
        if (!outgoing.has(effect.fromKey)) outgoing.set(effect.fromKey, []);
        outgoing.get(effect.fromKey).push(effect);
    });

    // How many recent values each key keeps: enough for the effect with the most
    // inertia that reads it (its inertia + 1, the current value included).
    const memory = new Map();
    effects.forEach(effect => {
        if (effect.inertia > 0) memory.set(effect.fromKey, Math.max(memory.get(effect.fromKey) || 0, effect.inertia + 1));
    });

    const rules = files.rules;
    if (!rules || typeof rules !== 'object') throw new Error('data/model/rules.json must be an object');
    const SECTIONS = ['capital', 'budget', 'drift', 'government', 'legitimacy', 'clout', 'laws', 'revolt', 'ideology', 'movements'];
    SECTIONS.forEach(section => {
        if (!rules[section] || typeof rules[section] !== 'object') throw new Error(`data/model/rules.json needs a "${section}" section`);
    });

    // Opposed affinities (rules.json ideology pairs), each way.
    const opposites = new Map();
    (rules.ideology.pairs || []).forEach(pair => {
        if (!Array.isArray(pair) || pair.length !== 2) throw new Error('rules.json ideology pairs: each pair needs two affinities');
        pair.forEach(id => requireAffinity(id, 'rules.json ideology pairs'));
        opposites.set(pair[0], pair[1]);
        opposites.set(pair[1], pair[0]);
    });

    const regimes = (rules.regimes || []).map(regime => ({
        ...regime,
        clout: regime.clout || {},
        policies: regime.policies || {},
        elections: regime.elections || 0
    }));
    const regimeById = new Map(regimes.map(regime => [regime.id, regime]));
    const requireRegime = (id, where) => {
        if (!regimeById.has(id)) throw new Error(`${where}: "${id}" is not a regime in rules.json`);
    };
    groups.forEach(group => {
        if (group.seizes !== undefined) requireRegime(group.seizes, `group "${group.id}" seizes`);
    });

    const derive = Object.entries(rules.derive || {}).map(([key, raw]) => {
        if (kinds.get(key) !== 'stat') throw new Error(`rules.json derive: "${key}" is not a stat`);
        if (!MEASURES.includes(raw?.measure)) throw new Error(`rules.json derive.${key}: "${raw?.measure}" is not one of ${MEASURES.join(', ')}`);
        return { key, measure: raw.measure, formula: compile(raw.formula, `rules.json derive.${key}`) };
    });

    const blocs = listOf('blocs', 'blocs').map(profile => {
        if (typeof profile?.blocKey !== 'string' || !profile.blocKey) throw new Error('data/model/blocs.json: a profile has no blocKey');
        requireRegime(profile.regime, `bloc "${profile.blocKey}" regime`);
        // The money the bloc starts with; below zero, its debt, which must fall short of the
        // debt limit, or the government would default on its first turn.
        if (profile.reserves !== undefined && !(Number.isFinite(profile.reserves) && -profile.reserves < rules.budget.debtLimit)) {
            throw new Error(`data/model/blocs.json: bloc "${profile.blocKey}" reserves must be a number, and below zero a debt short of the debt limit`);
        }
        // The political capital it starts with, within what the rules let a bloc hold.
        if (profile.capital !== undefined && !(Number.isFinite(profile.capital) && profile.capital >= 0 && profile.capital <= rules.capital.max)) {
            throw new Error(`data/model/blocs.json: bloc "${profile.blocKey}" capital must be a number from 0 to the rules' capital max`);
        }
        return { ...profile };
    });
    if (!blocs.some(profile => profile.blocKey === rules.playerBloc)) {
        throw new Error(`rules.json playerBloc: "${rules.playerBloc}" has no profile in blocs.json`);
    }

    const { capital, budget, drift, government, legitimacy, clout, laws, revolt, ideology, movements } = rules;
    return {
        rules: {
            start: rules.start,
            turnMonths: rules.turnMonths,
            playerBloc: rules.playerBloc,
            capital: { start: capital.start, max: capital.max, income: makeRule(capital.income, 'rules.json capital.income') },
            budget: {
                reserves: budget.reserves,
                debtLimit: budget.debtLimit,
                income: makeRule(budget.income, 'rules.json budget.income'),
                // The balance per turn every bloc's budget starts at; none to leave the
                // revenue as the income rule gives it.
                balance: Number.isFinite(budget.balance) ? budget.balance : null,
                // The share of the debt paid in interest each turn; none without it.
                interest: budget.interest === undefined ? null : makeRule(budget.interest, 'rules.json budget.interest'),
                // The share of a bloc's yearly output its income comes to at the start, which
                // sets what its money is worth; none to leave the money as it is.
                outputShare: Number.isFinite(budget.outputShare) ? budget.outputShare : null
            },
            drift: { volatility: drift.volatility ?? 0, decay: drift.decay ?? 0 },
            government: {
                inside: government.inside ?? 0,
                outside: government.outside ?? 0,
                weight: government.weight ?? 1,
                capital: government.capital ?? 0,
                majority: government.majority ?? 0.5
            },
            legitimacy: {
                clout: legitimacy.clout ?? 0,
                approval: legitimacy.approval ?? 0,
                size: legitimacy.size ?? 0,
                crowding: legitimacy.crowding ?? 0
            },
            clout: { marginal: clout.marginal ?? 0, powerful: clout.powerful ?? 1 },
            moods: Array.isArray(rules.moods) ? rules.moods : [],
            laws: {
                sensitivity: laws.sensitivity ?? 0,
                pass: compile(laws.pass, 'rules.json laws.pass'),
                legitimacy: compile(laws.legitimacy, 'rules.json laws.legitimacy'),
                debate: laws.debate ?? 0
            },
            revolt: { below: revolt.below ?? 0, chance: compile(revolt.chance, 'rules.json revolt.chance') },
            ideology: { weight: ideology.weight ?? 0, blend: ideology.blend ?? 0, opposite: ideology.opposite ?? 0 },
            movements: {
                demand: movements.demand ?? 0,
                speed: movements.speed ?? 0,
                weight: movements.weight ?? 0,
                revolution: compile(movements.revolution, 'rules.json movements.revolution')
            },
            leanings: rules.leanings || [],
            leaningPolicies: rules.leaningPolicies || [],
            derive,
            // How much a bloc's output grows in a turn, as a share of it (world.js
            // growthOf); none to leave the output to the market alone.
            output: { growth: rules.output?.growth === undefined ? null : makeRule(rules.output.growth, 'rules.json output.growth') }
        },
        regimes,
        regimeById,
        blocs,
        stats,
        affinities,
        opposites,
        policies,
        affinityPolicies,
        groups,
        effects,
        outgoing,
        kinds,
        memory,
        statById: new Map(stats.map(stat => [stat.id, stat])),
        policyById: new Map(policies.map(policy => [policy.id, policy])),
        groupById: new Map(groups.map(group => [group.id, group]))
    };
}

