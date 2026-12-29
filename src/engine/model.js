// model.js - Builds the engine's model from the files in data/model (explained in
// data/model/model.md): the rules every bloc shares, the stats, policies, statutes and
// iggys (interest groups) every bloc has, the situations it can fall into, the events that
// can happen to it (dilemmas among them), the effects between them, and each bloc's short
// profile. createModel() compiles every formula once and indexes every key, and throws at
// the first thing the engine could not play (a missing list, an unknown key, a malformed
// formula). tools/validate.mjs checks the same files more closely and reports every
// problem at once.
import { compileFormula, FormulaError } from './formula.js';

// The files createModel() takes, by name: the parsed data/model/<name>.json.
export const MODEL_FILES = ['rules', 'stats', 'policies', 'statutes', 'iggys', 'situations', 'events', 'effects', 'blocs'];

// Keys the engine works out itself every turn. Effects and rules can read them as a
// fromKey, but nothing can push them:
//   legitimacy  how firmly the government stands on the iggys that hold power: the
//               share of all clout in its coalition and their approval (Victoria 3)
//   popularity  every iggy's approval, weighted by its clout: how the bloc feels about
//               its government, and where there are elections, the vote (Democracy 4)
//   debt        how far the reserves are below zero, as a share of the debt limit
//   output      the bloc's output on the market, as a share of what it was when the game
//               started: as the market moves it on the page (simulation.js), or without
//               one, its trend alone (world.js growthOf). The revenue and the
//               taxes read it, so the money follows the market
//   neutrality  the share of the bloc's people no affy has won over, the undecided: all
//               that the affys' support, a share of the same people each, leaves of them
export const DERIVED_KEYS = ['legitimacy', 'popularity', 'debt', 'output', 'neutrality'];

// What the engine measures on each bloc of data/bloc-data.json when a game starts, for
// the rules' derive section (world.js):
//   size           the bloc's total output, on a log scale from the smallest bloc's (0)
//                  to the largest bloc's (1)
//   fragmentation  how evenly that output is split among its members: 0 when one member
//                  holds it all, toward 1 for many equal members
export const MEASURES = ['size', 'fragmentation'];

// The stat category of the Big Six affys (affinities): each is an axis of every iggy's
// ideology, with policies of its own, and a situation for its zealots once its support goes
// too far. Their support is their share of the bloc's people, who back one of them or none.
export const AFFY_CATEGORY = 'affy';

// The statute that all the others lead to: who rules. The regimes (rules.json) are its claims,
// so it is made from them, and statutes.json does not have it.
export const PALACE = 'palace';

// The policy that has the bloc vote on its government every term (rules.json elections), which
// any regime can have: its level is how honest the vote is.
export const ELECTIONS = 'elections';

// Whom an event's effects and texts can name by the part they play, as who that is depends on
// the bloc (world.js whoIs): the ruler, the iggy whose regime is in force, and the ousted, the
// one whose regime it took the place of.
export const ROLES = ['ruler', 'ousted'];

// How hard a bloc's goals are (blocs.json goals), the easiest first: its first goal is the first of
// these, and so on.
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'veryHard'];

function compile(text, where) {
    try {
        return compileFormula(text);
    } catch (error) {
        if (error instanceof FormulaError) throw new Error(`${where}: ${error.message} in ${JSON.stringify(text)}`);
        throw error;
    }
}

// files: { rules, stats, policies, statutes, iggys, situations, events, effects, blocs },
// each the parsed JSON of its file; without statutes, nobody holds anything, without
// situations, a bloc falls into none, and without events, nothing happens to it.
export function createModel(files) {
    const { rules } = files;
    if (!rules || typeof rules !== 'object') throw new Error('data/model/rules.json must be an object');
    const SECTIONS = ['capital', 'budget', 'drift', 'government', 'legitimacy', 'clout', 'laws', 'palace', 'revolt', 'ideology'];
    SECTIONS.forEach(section => {
        if (!rules[section] || typeof rules[section] !== 'object') throw new Error(`data/model/rules.json needs a "${section}" section`);
    });

    const kinds = new Map(DERIVED_KEYS.map(key => [key, 'derived']));

    const listOf = (name, field) => {
        const items = files[name]?.[field];
        if (!Array.isArray(items)) throw new Error(`data/model/${name}.json needs a "${field}" list`);
        return items;
    };
    const addKey = (entry, kind, name) => {
        if (typeof entry?.id !== 'string' || !entry.id) throw new Error(`data/model/${name}.json: an entry has no id`);
        if (kinds.has(entry.id) || ROLES.includes(entry.id)) throw new Error(`data/model/${name}.json: the key "${entry.id}" is already taken`);
        kinds.set(entry.id, kind);
    };
    // A key that has a value to read, as all have but a statute's: its claims have theirs.
    const requireKey = (key, where) => {
        if (!kinds.has(key)) throw new Error(`${where}: "${key}" is not a stat, policy, claim, iggy, situation, event, choice or derived key`);
        if (kinds.get(key) === 'statute') throw new Error(`${where}: the statute "${key}" has no value of its own; name one of its claims`);
    };

    // A rule is { fromKey, formula }: the formula applied to fromKey's current value.
    // A plain number stands for a rule that always gives that number.
    const makeRule = (raw, where) => {
        if (typeof raw === 'number' && Number.isFinite(raw)) return { fromKey: null, formula: () => raw };
        if (!raw || typeof raw !== 'object') throw new Error(`${where}: expected a number or { fromKey, formula }`);
        requireKey(raw.fromKey, where);
        return { fromKey: raw.fromKey, formula: compile(raw.formula, where) };
    };

    // Conditions, of an event or a goal (when): each is a key at or past its line, above it
    // (rises) or below it. A situation, or a claim to a statute, reads 1 while it is in force and
    // 0 while it is not.
    const conditionsOf = (raw, where) => {
        if (raw !== undefined && !Array.isArray(raw)) throw new Error(`${where}: when must be a list`);
        return (raw || []).map((condition, index) => {
            const at = `${where} when[${index}]`;
            requireKey(condition?.key, at);
            const rises = condition.above !== undefined;
            const line = rises ? condition.above : condition.below;
            if (rises === (condition.below !== undefined) || !Number.isFinite(line)) throw new Error(`${at}: needs one of above and below, a number`);
            return { key: condition.key, rises, line };
        });
    };

    // Keys first, so every reference below can be resolved, whatever the file order.
    const rawStats = listOf('stats', 'stats');
    const rawPolicies = listOf('policies', 'policies');
    const rawStatutes = files.statutes ? listOf('statutes', 'statutes') : [];
    const claimsOf = statute => (Array.isArray(statute?.claims) ? statute.claims : []);
    const rawIggys = listOf('iggys', 'iggys');
    const rawSituations = files.situations ? listOf('situations', 'situations') : [];
    const rawEvents = files.events ? listOf('events', 'events') : [];
    const optionsOf = event => (Array.isArray(event?.options) ? event.options : []);
    rawStats.forEach(stat => addKey(stat, 'stat', 'stats'));
    rawPolicies.forEach(policy => addKey(policy, 'policy', 'policies'));
    // A statute's key, and each of its claims', share the keys too.
    rawStatutes.forEach(statute => {
        addKey(statute, 'statute', 'statutes');
        claimsOf(statute).forEach(claim => addKey(claim, 'claim', 'statutes'));
    });
    // So do the palace's, and the regimes', which are the claims to it.
    const rawRegimes = Array.isArray(rules.regimes) ? rules.regimes : [];
    addKey({ id: PALACE }, 'statute', 'rules');
    rawRegimes.forEach(regime => addKey(regime, 'claim', 'rules'));
    rawIggys.forEach(iggy => addKey(iggy, 'iggy', 'iggys'));
    rawSituations.forEach(situation => addKey(situation, 'situation', 'situations'));
    // So do an event's, and each of its options' (a choice).
    rawEvents.forEach(event => {
        addKey(event, 'event', 'events');
        optionsOf(event).forEach(option => addKey(option, 'choice', 'events'));
    });

    // A stat's creep: how far its resting point moves every turn on its own (world.js).
    const stats = rawStats.map(stat => ({ ...stat, creep: Number.isFinite(stat.creep) ? stat.creep : 0 }));
    const affys = stats.filter(stat => stat.category === AFFY_CATEGORY).map(stat => stat.id);
    const requireAffy = (id, where) => {
        if (!affys.includes(id)) throw new Error(`${where}: "${id}" is not an affy stat`);
    };

    const policies = rawPolicies.map(policy => {
        if (policy.affy !== undefined) requireAffy(policy.affy, `policy "${policy.id}" affy`);
        // A cost scaled by a key's value: a tax on the economy brings more from a bigger one.
        if (policy.scale !== undefined) requireKey(policy.scale, `policy "${policy.id}" scale`);
        return {
            ...policy,
            level: policy.level ?? 0,
            capital: policy.capital ?? 0,
            turns: policy.turns ?? 0,
            // What each of its steps is called, the lowest first (rules.json laws steps).
            steps: Array.isArray(policy.steps) ? policy.steps : [],
            scale: policy.scale ?? null,
            cost: policy.cost === undefined ? () => 0 : compile(policy.cost, `policy "${policy.id}" cost`)
        };
    });
    // Every affy's policies, for what a bloc's leanings put in force (world.js).
    const affyPolicies = new Map(affys.map(id => [id, policies.filter(policy => policy.affy === id)]));

    const iggys = rawIggys.map(iggy => {
        const ideology = iggy.ideology || {};
        Object.keys(ideology).forEach(id => requireAffy(id, `iggy "${iggy.id}" ideology`));
        return { ...iggy, ideology, clout: makeRule(iggy.clout, `iggy "${iggy.id}" clout`) };
    });

    // A situation, as in Democracy 4: a state the bloc is in or not. It begins once its
    // key's value reaches its line, going above it (rises) or below it, and ends once the
    // value is back past its ends, nearer, so one close to its line does not flicker on and
    // off (world.js). While it lasts its own key reads 1, and 0 otherwise, so the effects
    // read it as any other key; good marks the ones that are good news. One with a
    // revolution can overthrow the government while it lasts, at that chance a turn (a
    // number, or a rule read from a key), as an affy's zealots can: Democracy 4's
    // extremists.
    const situations = rawSituations.map(situation => {
        const where = `situation "${situation.id}"`;
        requireKey(situation.key, `${where} key`);
        if (situation.key === situation.id) throw new Error(`${where}: its key cannot be itself`);
        const rises = situation.above !== undefined;
        const line = rises ? situation.above : situation.below;
        if (rises === (situation.below !== undefined) || !Number.isFinite(line)) {
            throw new Error(`${where}: needs one of above and below, a number`);
        }
        const ends = situation.ends ?? line;
        if (!Number.isFinite(ends) || (rises ? ends > line : ends < line)) {
            throw new Error(`${where}: ends must be a number no further than its ${rises ? 'above' : 'below'}`);
        }
        const revolution = situation.revolution === undefined ? null : makeRule(situation.revolution, `${where} revolution`);
        return { ...situation, rises, line, ends, good: situation.good === true, revolution };
    });

    const effects = listOf('effects', 'effects').map((effect, index) => {
        const where = `effects[${index}] (${effect?.fromKey} -> ${effect?.toKey})`;
        requireKey(effect?.fromKey, where);
        const toKind = kinds.get(effect.toKey);
        if (toKind !== 'stat' && toKind !== 'iggy') throw new Error(`${where}: the toKey must be a stat or an iggy`);
        const inertia = effect.inertia ?? 0;
        if (!Number.isInteger(inertia) || inertia < 0) throw new Error(`${where}: inertia must be a whole number of turns, 0 or more`);
        return { fromKey: effect.fromKey, toKey: effect.toKey, formula: compile(effect.formula, where), inertia };
    });
    // An event's effects, and each of its options', are written with it (events.json): a
    // push for each stat or iggy, which acts in full while its key reads 1 and fades with
    // it. Each is an effect like the rest, read with no inertia, so the turn and the fact
    // sheets treat it as they do any other, but for one on a part to play (ROLES), whose iggy
    // they look up (world.js whoIs). A claim's are written the same way.
    const inlineEffects = (entry, where, inertia = 0) => Object.entries(entry.effects ?? {}).map(([toKey, push]) => {
        const toKind = kinds.get(toKey);
        if (toKind !== 'stat' && toKind !== 'iggy' && !ROLES.includes(toKey)) throw new Error(`${where} effects: "${toKey}" must be a stat or an iggy`);
        if (!Number.isFinite(push)) throw new Error(`${where} effects.${toKey}: must be a number`);
        return { fromKey: entry.id, toKey, formula: x => push * x, inertia };
    });
    rawEvents.forEach(event => {
        effects.push(...inlineEffects(event, `event "${event.id}"`));
        optionsOf(event).forEach(option => effects.push(...inlineEffects(option, `event "${event.id}" option "${option.id}"`)));
    });

    // What handing a statute over takes, its political capital and the turns of its law, and
    // what comes of it (world.js): approval, the push on that of the iggy that holds it;
    // inertia, how many turns what a claim does to the stats takes to arrive in full, as an
    // effect's; and lean, how much of what that does to their approval the iggys weigh in the
    // vote. Left out, none of it.
    const statuteRules = { capital: 0, turns: 0, approval: 0, inertia: 0, lean: 0, ...rules.statutes };
    if (!Number.isInteger(statuteRules.inertia) || statuteRules.inertia < 0) throw new Error('rules.json statutes.inertia must be a whole number of turns, 0 or more');

    // A statute: something in the bloc that somebody has to hold, such as its camps. Each of
    // its claims is how one iggy would hold it, and knows its statute. One of them is in
    // force, whose key reads 1, and the others' 0 (world.js), so all it does is in its
    // effects: a push for each stat it does good or harm, and one that pleases its iggy.
    const statutes = rawStatutes.map(statute => {
        const where = `statute "${statute.id}"`;
        const claims = claimsOf(statute).map(claim => {
            const at = `${where} claim "${claim.id}"`;
            if (kinds.get(claim.iggy) !== 'iggy') throw new Error(`${at}: "${claim.iggy}" is not an iggy`);
            effects.push(
                ...inlineEffects(claim, at, statuteRules.inertia),
                { fromKey: claim.id, toKey: claim.iggy, formula: x => statuteRules.approval * x, inertia: 0 }
            );
            return { ...claim, statute: statute.id };
        });
        if (!claims.length) throw new Error(`${where}: needs claims, as one of them is always in force`);
        return { ...statute, capital: statuteRules.capital, turns: statuteRules.turns, claims };
    });

    // What is different under a regime (rules.json regimes rule), in words (desc), and in play
    // (world.js), each part left out being as it is under any other:
    //   orders      the policies an order is enough for: no step of theirs takes a law
    //   bans        the policies it lets go no further
    //   keeps       the policies it lets go no lower
    //   laws        what the capital and the turns of every law are multiplied by
    //   asOne       whether the whole coalition votes as its strongest partner does
    //   certain     whether a law passes with half the vote behind it and fails without it,
    //               with no luck
    //   collection  the rule of what the government collects, in place of the budget's
    //   profit      the political capital the budget's balance brings a turn, or takes, for
    //               each unit of it
    //   mandate     what the political capital an election won brings is multiplied by
    const regimeRule = ({ desc = '', orders = [], bans = [], keeps = [], laws = {}, asOne = false, certain = false, collection, profit = 0, mandate = 1 }, where) => {
        [...orders, ...bans, ...keeps].forEach(id => {
            if (kinds.get(id) !== 'policy') throw new Error(`${where}: "${id}" is not a policy`);
        });
        const lawFactors = { capital: laws.capital ?? 1, turns: laws.turns ?? 1 };
        if (![profit, mandate, lawFactors.capital, lawFactors.turns].every(Number.isFinite)) throw new Error(`${where}: profit, mandate, laws.capital and laws.turns must be numbers`);
        return {
            desc, orders, bans, keeps, asOne, certain, profit, mandate,
            laws: lawFactors,
            collection: collection === undefined ? null : makeRule(collection, `${where} collection`)
        };
    };

    // The palace: who rules. The bloc's regime is the claim to it in force. Each regime is that
    // of the iggy whose revolt would bring it in (iggys.json seizes), which can put it to the
    // vote once it has held all else it claims for the palace's hold (world.js claimWait).
    // Handing it over has a capital and turns of its own, and a regime pleases the iggys as far
    // as it adds to their clout: by all of the palace's approval where it doubles it. A regime
    // goes by its name where the bloc is spoken of, and as a claim, by what the palace turns
    // into under it (claim). It comes before the statutes that lead to it.
    const palace = { capital: 0, turns: 0, approval: 0, ...rules.palace, id: PALACE };
    if (!Number.isInteger(palace.hold) || palace.hold < 1) throw new Error('rules.json palace.hold must be a whole number of turns, 1 or more');
    const regimes = rawRegimes.map(regime => {
        const where = `rules.json regime "${regime.id}"`;
        const iggy = iggys.find(({ seizes }) => seizes === regime.id);
        if (!iggy) throw new Error(`${where}: no iggy seizes it (iggys.json), so nobody could claim the palace for it`);
        return {
            ...regime,
            statute: PALACE,
            iggy: iggy.id,
            clout: regime.clout || {},
            policies: regime.policies || {},

            rule: regimeRule(regime.rule || {}, `${where} rule`)
        };
    });
    regimes.forEach(regime => Object.entries(regime.clout).forEach(([iggy, multiplier]) => {
        effects.push({ fromKey: regime.id, toKey: iggy, formula: x => palace.approval * (multiplier - 1) * x, inertia: 0 });
    }));
    statutes.unshift({ ...palace, claims: regimes.map(regime => ({ ...regime, name: regime.claim })) });
    const claims = statutes.flatMap(statute => statute.claims);
    const claimById = new Map(claims.map(claim => [claim.id, claim]));
    // What a claim to a statute with a hold needs, by id: all else its iggy claims.
    statutes.forEach(({ hold, claims: own }) => own.forEach(claim => {
        claim.needs = hold ? claims.filter(({ iggy, statute }) => iggy === claim.iggy && statute !== claim.statute).map(({ id }) => id) : [];
    }));

    // Every stat and iggy, in the order a turn goes over them.
    const nodes = [...stats, ...iggys];
    // A turn goes over every effect (world.js pushesOf), so each knows ahead:
    //   restsAtZero  whether it pushes nothing while its key reads 0, as an event's does until
    //                it happens, so the turn can pass it over
    //   to           the place among the nodes of the one it pushes, or -1 for one on a part to
    //                play (ROLES)
    //   input        a number for what it reads, its key with its inertia, the same for every
    //                effect that reads the same, so the turn only reads it once
    const places = new Map(nodes.map(({ id }, index) => [id, index]));
    const inputs = new Map();
    effects.forEach(effect => {
        const read = `${effect.fromKey} ${effect.inertia}`;
        if (!inputs.has(read)) inputs.set(read, inputs.size);
        effect.restsAtZero = effect.formula(0) === 0;
        effect.to = places.get(effect.toKey) ?? -1;
        effect.input = inputs.get(read);
    });

    // Every effect by the key it reads, for what a policy pushes (world.js policyPush).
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
    // A claim keeps enough of them to tell how long it has been in force, as the palace asks.
    rawStatutes.flatMap(claimsOf).forEach(({ id }) => memory.set(id, Math.max(memory.get(id) || 0, palace.hold)));

    // When events happen (world.js): at least gap turns after the last one, the same one
    // at least cooldown turns after it last did, and what an event or option does fades
    // over lasts turns, both unless it says otherwise. Left out, events come with no gap
    // between them and fade within a turn.
    const turnsOf = (value, least) => (Number.isInteger(value) && value >= least ? value : null);
    const eventRules = {
        gap: turnsOf(rules.events?.gap, 0) ?? 0,
        cooldown: turnsOf(rules.events?.cooldown, 0) ?? 0,
        lasts: turnsOf(rules.events?.lasts, 1) ?? 1
    };

    // Opposed affys (rules.json ideology pairs), each way.
    const opposites = new Map();
    (rules.ideology.pairs || []).forEach(pair => {
        if (!Array.isArray(pair) || pair.length !== 2) throw new Error('rules.json ideology pairs: each pair needs two affys');
        pair.forEach(id => requireAffy(id, 'rules.json ideology pairs'));
        opposites.set(pair[0], pair[1]);
        opposites.set(pair[1], pair[0]);
    });

    const regimeById = new Map(regimes.map(regime => [regime.id, regime]));
    const requireRegime = (id, where) => {
        if (!regimeById.has(id)) throw new Error(`${where}: "${id}" is not a regime in rules.json`);
    };
    iggys.forEach(iggy => {
        if (iggy.seizes !== undefined) requireRegime(iggy.seizes, `iggy "${iggy.id}" seizes`);
    });

    // An event, as in Democracy 4: something that happens to the bloc, at its chance each
    // turn (a number, or a rule read from a key) while each of its conditions (when) holds,
    // its key at or past its line, and its regime is one of its regimes, if it names any.
    // Once it happens, its key reads 1 and fades back to 0 over its lasts turns, pushing as
    // its effects say all the while, and its money and capital come at once. An event with
    // options is a dilemma: the government chooses one, whose key, money and capital do the
    // same. An option with a claim to a statute is its holder's own way out, there only while
    // that claim is in force (world.js optionsFor). One that proposes a claim puts it to the
    // vote, at no more capital than its own, so its dilemma only comes while that can be done
    // (world.js canPropose). A dilemma left undecided takes its default option (default, or else
    // its first), of those that are there whoever holds what, and which can take no capital and
    // propose nothing (world.js). Each option knows its event. An event that follows a statute
    // comes for sure, on the turn a law hands it over, and by no chance.
    const lastsOf = (value, fallback, where) => {
        if (value === undefined) return fallback;
        if (!Number.isInteger(value) || value < 1) throw new Error(`${where}: lasts must be a whole number of turns, 1 or more`);
        return value;
    };
    const amountOf = (value, where, field) => {
        if (value === undefined) return 0;
        if (!Number.isFinite(value)) throw new Error(`${where}: ${field} must be a number`);
        return value;
    };
    const events = rawEvents.map(event => {
        const where = `event "${event.id}"`;
        if (event.regimes !== undefined && !Array.isArray(event.regimes)) throw new Error(`${where}: regimes must be a list`);
        const when = conditionsOf(event.when, where);
        const regimesNamed = event.regimes || [];
        regimesNamed.forEach(id => requireRegime(id, `${where} regimes`));
        const lasts = lastsOf(event.lasts, eventRules.lasts, where);
        if (event.cooldown !== undefined && turnsOf(event.cooldown, 0) === null) throw new Error(`${where}: cooldown must be a whole number of turns, 0 or more`);
        const options = optionsOf(event).map(option => {
            const at = `${where} option "${option.id}"`;
            ['claim', 'proposes'].forEach(field => {
                if (option[field] !== undefined && kinds.get(option[field]) !== 'claim') throw new Error(`${at}: "${option[field]}" is not a claim to a statute`);
            });
            return {
                ...option,
                event: event.id,
                claim: option.claim ?? null,
                proposes: option.proposes ?? null,
                lasts: lastsOf(option.lasts, lasts, at),
                money: amountOf(option.money, at, 'money'),
                capital: amountOf(option.capital, at, 'capital'),
                default: option.default === true
            };
        });
        const always = options.filter(({ claim, proposes }) => !claim && !proposes);
        const fallback = always.find(option => option.default) ?? always[0] ?? null;
        if (options.length && !fallback) throw new Error(`${where}: needs an option with no claim that proposes none, for an undecided government to take whoever holds what`);
        if (event.follows !== undefined && kinds.get(event.follows) !== 'statute') throw new Error(`${where}: follows "${event.follows}", which is not a statute`);
        if (fallback && fallback.capital < 0) throw new Error(`${where}: its default option "${fallback.id}" cannot take capital, as it is what an undecided government does`);
        return {
            ...event,
            when,
            regimes: regimesNamed,
            chance: makeRule(event.chance ?? 0, `${where} chance`),
            follows: event.follows ?? null,
            cooldown: event.cooldown ?? eventRules.cooldown,
            lasts,
            money: amountOf(event.money, where, 'money'),
            capital: amountOf(event.capital, where, 'capital'),
            good: event.good === true,
            options,
            fallback: fallback?.id ?? null
        };
    });
    const choices = events.flatMap(event => event.options);
    // How long each event's and choice's key takes to fade, by key (world.js).
    const fades = new Map([...events, ...choices].map(entry => [entry.id, entry.lasts]));

    const derive = Object.entries(rules.derive || {}).map(([key, raw]) => {
        if (kinds.get(key) !== 'stat') throw new Error(`rules.json derive: "${key}" is not a stat`);
        if (!MEASURES.includes(raw?.measure)) throw new Error(`rules.json derive.${key}: "${raw?.measure}" is not one of ${MEASURES.join(', ')}`);
        return { key, measure: raw.measure, formula: compile(raw.formula, `rules.json derive.${key}`) };
    });

    // How many turns in a row all that a goal takes has to hold for the goal to be won.
    const goalRules = { hold: rules.goals?.hold ?? 1 };
    if (!Number.isInteger(goalRules.hold) || goalRules.hold < 1) throw new Error('rules.json goals.hold must be a whole number of turns, 1 or more');

    // A bloc's goals: what there is to win a game with it by, in the order of how hard they are
    // (DIFFICULTIES). Each is won once all of its conditions (when) have held together for the
    // rules' hold (world.js). They are no keys, as nothing reads them, but their ids are told
    // apart from those all the same, as the page opens either by its id.
    const goals = [];
    const goalsOf = (raw, where) => {
        if (raw !== undefined && !Array.isArray(raw)) throw new Error(`${where}: goals must be a list`);
        if (raw?.length > DIFFICULTIES.length) throw new Error(`${where}: has more goals than there are difficulties (${DIFFICULTIES.join(', ')})`);
        return (raw || []).map((goal, index) => {
            const at = `${where} goal "${goal?.id}"`;
            if (typeof goal?.id !== 'string' || !goal.id) throw new Error(`${where}: goals[${index}] has no id`);
            if (kinds.has(goal.id) || goals.some(({ id }) => id === goal.id)) throw new Error(`${at}: that id is already taken`);
            const when = conditionsOf(goal.when, at);
            if (!when.length) throw new Error(`${at}: needs conditions (when), or it would be won by itself`);
            goals.push({ ...goal, difficulty: DIFFICULTIES[index], when });
            return goals.at(-1);
        });
    };

    const blocs = listOf('blocs', 'blocs').map(profile => {
        if (typeof profile?.blocKey !== 'string' || !profile.blocKey) throw new Error('data/model/blocs.json: a profile has no blocKey');
        requireRegime(profile.regime, `bloc "${profile.blocKey}" regime`);
        // The money the bloc starts with, as a share of its yearly output; below zero, its
        // debt, which must fall short of the debt limit (a share of the output too), or the
        // government would default on its first turn.
        if (profile.reserves !== undefined && !(Number.isFinite(profile.reserves) && -profile.reserves < rules.budget.debtLimit)) {
            throw new Error(`data/model/blocs.json: bloc "${profile.blocKey}" reserves must be a share of its yearly output, and below zero a debt short of the debt limit`);
        }
        // The political capital it starts with.
        if (profile.capital !== undefined && !(Number.isFinite(profile.capital) && profile.capital >= 0)) {
            throw new Error(`data/model/blocs.json: bloc "${profile.blocKey}" capital must be a number, 0 or more`);
        }
        // The turns to its first election, within a term, for one that starts with a vote.
        const { firstElection } = profile;
        if (firstElection !== undefined && !(Number.isInteger(firstElection) && firstElection >= 1 && firstElection <= rules.elections?.term)) {
            throw new Error(`data/model/blocs.json: bloc "${profile.blocKey}" firstElection must be a whole number of turns, from 1 to a term (rules.json elections.term)`);
        }
        // The claims its statutes start with, where its lore says who holds one.
        Object.entries(profile.statutes || {}).forEach(([id, claim]) => {
            if (claimById.get(claim)?.statute !== id) throw new Error(`data/model/blocs.json: bloc "${profile.blocKey}" statutes: "${claim}" is not a claim to "${id}"`);
        });
        return { ...profile, goals: goalsOf(profile.goals, `data/model/blocs.json: bloc "${profile.blocKey}"`) };
    });
    if (!blocs.some(profile => profile.blocKey === rules.playerBloc)) {
        throw new Error(`rules.json playerBloc: "${rules.playerBloc}" has no profile in blocs.json`);
    }

    // What every bloc's budget is measured against: its output a turn at the start.
    if (!(Number.isFinite(rules.budget.output) && rules.budget.output > 0)) {
        throw new Error('rules.json budget.output must be a number above 0, a bloc\'s output a turn in the budget\'s units');
    }

    // The stances a government can take toward an iggy (world.js setStance), by name:
    // what it multiplies the iggy's clout by, the push on its approval, and its upkeep
    // in political capital a turn. None leaves the government no stance to take.
    const STANCES = ['bolster', 'suppress'];
    const stances = {};
    Object.entries(rules.stances || {}).forEach(([name, raw]) => {
        if (!STANCES.includes(name)) throw new Error(`rules.json stances: "${name}" is not one of ${STANCES.join(', ')}`);
        if (!(Number.isFinite(raw?.clout) && raw.clout >= 0 && Number.isFinite(raw?.approval) && Number.isFinite(raw?.upkeep) && raw.upkeep >= 0)) {
            throw new Error(`rules.json stances.${name} needs a clout of 0 or more, an approval and an upkeep of 0 or more`);
        }
        stances[name] = { clout: raw.clout, approval: raw.approval, upkeep: raw.upkeep };
    });

    const { capital, budget, drift, government, elections, legitimacy, clout, laws, revolt, ideology } = rules;

    // The levels a policy's steps end at (world.js stepOf), the last at its full level; a
    // single step without them, so only bringing a policy in or ending it is a law.
    const steps = laws.steps ?? [1];
    if (!Array.isArray(steps) || steps.at(-1) !== 1 || !steps.every((top, index) => Number.isFinite(top) && top > (steps[index - 1] ?? 0))) {
        throw new Error('rules.json laws.steps must be levels above 0, each higher than the one before it, the last one 1');
    }

    // Elections: the turns of a term, the share of the vote a win needs at each step of their
    // policy, and the political capital one brings, by that share, where the vote is as honest
    // as can be (world.js mandateOf).
    if (kinds.get(ELECTIONS) !== 'policy') throw new Error(`data/model/policies.json needs the policy "${ELECTIONS}"`);
    if (!Number.isInteger(elections?.term) || elections.term < 1) throw new Error('rules.json elections.term must be a whole number of turns, 1 or more');
    if (!Array.isArray(elections.needs) || elections.needs.length !== steps.length || !elections.needs.every(Number.isFinite)) {
        throw new Error('rules.json elections.needs must be a share of the vote for each of the laws\' steps');
    }

    return {
        rules: {
            start: rules.start,
            turnMonths: rules.turnMonths,
            playerBloc: rules.playerBloc,
            events: eventRules,
            capital: {
                start: capital.start,
                // The share of the capital held that fades each turn (world.js), so it
                // settles where its income and the waning meet; none to let it pile up.
                wane: Number.isFinite(capital.wane) && capital.wane > 0 && capital.wane < 1 ? capital.wane : 0,
                income: makeRule(capital.income, 'rules.json capital.income'),
                // What every capital cost is multiplied by (world.js costFactorOf); none
                // to leave the costs as the policies and the rules give them.
                cost: capital.cost === undefined ? null : makeRule(capital.cost, 'rules.json capital.cost')
            },
            budget: {
                // Both shares of a bloc's yearly output (world.js).
                reserves: budget.reserves,
                debtLimit: budget.debtLimit,
                income: makeRule(budget.income, 'rules.json budget.income'),
                // The balance per turn every bloc's budget starts at; none to leave the
                // revenue as the income rule gives it.
                balance: Number.isFinite(budget.balance) ? budget.balance : null,
                // The share of the debt paid in interest each turn; none without it.
                interest: budget.interest === undefined ? null : makeRule(budget.interest, 'rules.json budget.interest'),
                // The share of the revenue and the taxes the government collects (world.js
                // collectionOf); none to collect it all.
                collection: budget.collection === undefined ? null : makeRule(budget.collection, 'rules.json budget.collection'),
                // A bloc's output a turn at the start, in the budget's units: what every amount
                // of the budget is measured against (world.js).
                output: budget.output
            },
            drift: { volatility: drift.volatility ?? 0, decay: drift.decay ?? 0 },
            government: {
                inside: government.inside ?? 0,
                outside: government.outside ?? 0,
                weight: government.weight ?? 1,
                capital: government.capital ?? 0,
                majority: government.majority ?? 0.5
            },
            elections: { term: elections.term, needs: elections.needs, mandate: compile(elections.mandate, 'rules.json elections.mandate') },
            goals: goalRules,
            legitimacy: {
                clout: legitimacy.clout ?? 0,
                approval: legitimacy.approval ?? 0,
                size: legitimacy.size ?? 0,
                crowding: legitimacy.crowding ?? 0
            },
            clout: { marginal: clout.marginal ?? 0, powerful: clout.powerful ?? 1 },
            moods: Array.isArray(rules.moods) ? rules.moods : [],
            laws: {
                steps,
                sensitivity: laws.sensitivity ?? 0,
                pass: compile(laws.pass, 'rules.json laws.pass'),
                legitimacy: compile(laws.legitimacy, 'rules.json laws.legitimacy'),
                debate: laws.debate ?? 0
            },
            statutes: statuteRules,
            revolt: { below: revolt.below ?? 0, chance: compile(revolt.chance, 'rules.json revolt.chance') },
            ideology: {
                weight: ideology.weight ?? 0,
                blend: ideology.blend ?? 0,
                opposite: ideology.opposite ?? 0,
                // How an affy's policy pleases the iggys that lean toward it, and angers
                // those against it, along its level (world.js ideologyPush); a straight line
                // without them.
                pleases: compile(ideology.pleases ?? 'x', 'rules.json ideology.pleases'),
                angers: compile(ideology.angers ?? 'x', 'rules.json ideology.angers'),
                // The opposed affys, two by two (opposites, below), in the order their
                // strip has them, from its ends to its middle (factsheet.js splitOrder).
                pairs: ideology.pairs || []
            },
            leanings: rules.leanings || [],
            leaningPolicies: rules.leaningPolicies || [],
            derive,
            // Where a bloc's output heads, from its economy, and the share of the way it
            // goes a turn (world.js outputTargetOf, growthOf); without a level, the
            // output is left to the market alone.
            output: {
                level: rules.output?.level === undefined ? null : makeRule(rules.output.level, 'rules.json output.level'),
                speed: Number.isFinite(rules.output?.speed) ? rules.output.speed : 0
            },
            stances
        },
        regimes,
        regimeById,
        blocs,
        // Every bloc's, one after another.
        goals,
        stats,
        affys,
        opposites,
        policies,
        affyPolicies,
        statutes,
        iggys,
        situations,
        events,
        fades,
        effects,
        nodes,
        outgoing,
        kinds,
        memory,
        statById: new Map(stats.map(stat => [stat.id, stat])),
        policyById: new Map(policies.map(policy => [policy.id, policy])),
        statuteById: new Map(statutes.map(statute => [statute.id, statute])),
        claimById,
        iggyById: new Map(iggys.map(iggy => [iggy.id, iggy])),
        situationById: new Map(situations.map(situation => [situation.id, situation])),
        eventById: new Map(events.map(event => [event.id, event])),
        choiceById: new Map(choices.map(choice => [choice.id, choice])),
        goalById: new Map(goals.map(goal => [goal.id, goal]))
    };
}

