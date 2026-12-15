// world.js - A game in progress and everything that changes it: every bloc with a
// profile in the model, played turn by turn on the same shared rules. A world is a plain
// object that JSON can hold as it is, so it can be saved, and nothing here changes the
// world it is given: the moves and turn() return a new one.
//
// The politics mix Democracy 4 and Victoria 3, adapted to the setting. From Democracy 4:
// policies as levels with costs, stats linked by effects with inertia, groups whose clout
// follows the stats like voter groups' membership, popularity as the vote, political
// capital. From Victoria 3: interest groups with clout tiers, approval and an ideology,
// a governing coalition, legitimacy from the coalition's clout, laws that take turns and
// pass on the stances of the groups and movements, the groups' approval swinging while a
// law is debated, the Big Six affinities' movements with support and activism, and
// revolts and revolutions.
//
// PUBLIC API (the model comes from createModel() in model.js)
//   createWorld(model, blocTree, seed)            a new game; blocTree is the parsed
//                                                 data/bloc-data.json
//   turn(world, model, rng)                       -> the world one turn later
//   setPolicy(world, model, blocKey, id, level)   -> { world, error } a policy move
//   setGovernment(world, model, blocKey, ids)     -> { world, error } a new coalition
//   policyChangeCost(bloc, model, id, level)      -> { capital, law }
//   governmentChangeCost(bloc, model, ids)        -> the capital a new coalition costs
//   coalitionLegitimacy(bloc, model, ids)         -> the legitimacy it would have
//   lawPassChance(bloc, model, id, level)         -> the chance such a law passes now
//   stancesOf(bloc, model, id, level)             -> each group's stance on such a law
//   cloutOf(bloc, model, groupId)                 -> a group's clout in a bloc
//   cloutShares(bloc, model)                      -> each group's share of all clout
//   cloutTier(share, model)                       -> marginal, influential or powerful
//   moodOf(approval, model)                       -> the name of an approval's mood
//   ideologyOf(bloc, model, groupId, affinity)    -> a group's leaning, from -1 to 1
//   revoltChance(bloc, model, groupId)            -> the chance it revolts this turn
//   movementsOf(bloc, model)                      -> each affinity's movement
//   budgetOf(values, model)                       -> { income, spending, balance }
//   turnDate(model, turnNumber)                   -> { year, month } a turn falls in
//
// WORLD
//   turn        turns played so far
//   rngState    where the random numbers stand (rng.js); turn() records it, and
//               createRng(world.rngState) resumes the game's sequence after a load
//   playerBloc  the key of the bloc the player governs
//   blocs       each bloc's state, by its key (below)
//   news        what happened during the last turn, in every bloc: { blocKey, type, ... }
//               with type law-passed, law-failed, election-won, election-lost, revolt,
//               revolution or government
//   over        null while the player's government stands, then { blocKey, kind,
//               reason, turn }: kind "revolt" (reason: the group), "revolution" (the
//               affinity) or "election"
//
// BLOC
//   regime      its regime's id (the regimes in rules.json)
//   government  the ids of the groups in its governing coalition, in the model's order
//   values      every key's value: policy levels, stats, group approval, and the derived
//               legitimacy, popularity and debt (model.js)
//   bases       where each stat and group approval rests with nothing pushing it,
//               worked out when the world is made so that every bloc starts at rest
//   drift       each stat's and group approval's random drift (rules.json drift)
//   activism    each affinity movement's activism, from 0 to 1
//   history     the recent values of every key an effect reads with inertia, oldest first
//   laws        laws on their way: { policyId, level, turnsLeft }
//   capital     political capital, spent on policy and coalition changes
//   treasury    money in hand; below zero it is debt
//
// A turn reads every value as it stood when the turn began, so the order of the effects
// never matters, and a change reaches the next link of the effect graph a turn later.
import { createRng } from './rng.js';

const clamp01 = value => Math.min(1, Math.max(0, value));
const finite = value => (Number.isFinite(value) ? value : 0);
// The stance of a group that neither gains nor loses by a change.
const NEUTRAL_STANCE = 0.5;

// A rule's value: its formula applied to its fromKey's current value. A formula that
// gives no finite number (a division by zero) counts as 0.
function evaluate(rule, values) {
    return finite(rule.formula(rule.fromKey ? values[rule.fromKey] : 0));
}

// The mean of the last count values of a history.
function average(past, count) {
    let sum = 0;
    for (let i = past.length - count; i < past.length; i++) sum += past[i];
    return sum / count;
}

// A group's clout: its clout rule, times what the bloc's regime gives it.
export function cloutOf(bloc, model, groupId) {
    const group = model.groupById.get(groupId);
    const multiplier = model.regimeById.get(bloc.regime)?.clout[groupId] ?? 1;
    return Math.max(0, evaluate(group.clout, bloc.values)) * multiplier;
}

// Each group's share of all clout in a bloc, by id.
export function cloutShares(bloc, model) {
    const clouts = model.groups.map(group => [group.id, cloutOf(bloc, model, group.id)]);
    const total = clouts.reduce((sum, [, clout]) => sum + clout, 0);
    return new Map(clouts.map(([id, clout]) => [id, total > 0 ? clout / total : 0]));
}

// A group's clout tier (Victoria 3): marginal below the rules' marginal share, which
// keeps it out of government, powerful from their powerful share, influential between.
export function cloutTier(share, model) {
    const { marginal, powerful } = model.rules.clout;
    if (share < marginal) return 'marginal';
    return share >= powerful ? 'powerful' : 'influential';
}

// The name of the mood an approval falls in (rules.json moods): the first mood whose
// bound the approval is below, or the last mood.
export function moodOf(approval, model) {
    const { moods } = model.rules;
    return (moods.find(mood => mood.below !== undefined && approval < mood.below) ?? moods[moods.length - 1])?.name ?? '';
}

// Popularity: every group's approval, weighted by its clout.
function popularityOf(bloc, model) {
    let weight = 0;
    let sum = 0;
    model.groups.forEach(group => {
        const clout = cloutOf(bloc, model, group.id);
        weight += clout;
        sum += clout * bloc.values[group.id];
    });
    return weight > 0 ? sum / weight : 0;
}

// Legitimacy: the coalition's share of all clout and the coalition's own approval
// (weighted by clout), as rules.json legitimacy weighs them, less its crowding cost for
// every group past the coalition size it allows.
function legitimacyOf(bloc, model) {
    const { clout, approval, size, crowding } = model.rules.legitimacy;
    let total = 0;
    let held = 0;
    let mood = 0;
    model.groups.forEach(group => {
        const groupClout = cloutOf(bloc, model, group.id);
        total += groupClout;
        if (!bloc.government.includes(group.id)) return;
        held += groupClout;
        mood += groupClout * bloc.values[group.id];
    });
    const share = total > 0 ? held / total : 0;
    const content = held > 0 ? mood / held : 0;
    return clamp01(clout * share + approval * content - crowding * Math.max(0, bloc.government.length - size));
}

// The legitimacy a bloc's government would have with the groups ids as its coalition.
export function coalitionLegitimacy(bloc, model, ids) {
    return legitimacyOf({ ...bloc, government: ids }, model);
}

// Debt: how far the treasury is below zero, as a share of the debt limit.
function debtOf(treasury, model) {
    return clamp01(-treasury / model.rules.budget.debtLimit);
}

// One turn's money: the bloc's income, plus what the policies in force earn (a
// negative cost), minus what they spend. A policy not in force costs nothing.
export function budgetOf(values, model) {
    let income = evaluate(model.rules.budget.income, values);
    let spending = 0;
    model.policies.forEach(policy => {
        const level = values[policy.id];
        if (!level) return;
        const cost = finite(policy.cost(level));
        if (cost >= 0) spending += cost;
        else income -= cost;
    });
    return { income, spending, balance: income - spending };
}

// The year and month a turn falls in; turn 0 is the start of the game.
export function turnDate(model, turnNumber) {
    const { start, turnMonths } = model.rules;
    const months = start.month - 1 + turnNumber * turnMonths;
    return { year: start.year + Math.floor(months / 12), month: months % 12 + 1 };
}

// A group's ideology toward an affinity, from -1 (against) to 1 (for): its own leaning
// (groups.json ideology), less a share of its leaning toward the opposite affinity
// (rules.json ideology), shifted by how far that affinity's support in the bloc is from
// the bloc's average, so every group takes some color from its society.
export function ideologyOf(bloc, model, groupId, affinity) {
    const { ideology } = model.groupById.get(groupId);
    const { blend, opposite } = model.rules.ideology;
    const against = model.opposites.get(affinity);
    const mean = model.affinities.reduce((sum, id) => sum + bloc.values[id], 0) / (model.affinities.length || 1);
    const leaning = (ideology[affinity] || 0) - opposite * (against ? ideology[against] || 0 : 0);
    return Math.max(-1, Math.min(1, leaning + blend * (bloc.values[affinity] - mean)));
}

// The sum of the levels of an affinity's policies.
function affinityLevel(values, model, affinity) {
    return (model.affinityPolicies.get(affinity) || []).reduce((sum, policy) => sum + values[policy.id], 0);
}

// How each group stands on moving a policy to a level, from 0 (against) to 1 (for), by
// id: by how much the change would raise its approval, through the policy's own effects
// on it and through its ideology, as sharply as rules.json laws sensitivity says.
export function stancesOf(bloc, model, policyId, level) {
    const current = bloc.values[policyId];
    const policy = model.policyById.get(policyId);
    const effects = model.outgoing.get(policyId) || [];
    const { sensitivity } = model.rules.laws;
    const stances = new Map();
    model.groups.forEach(group => {
        let change = effects
            .filter(effect => effect.toKey === group.id)
            .reduce((sum, effect) => sum + finite(effect.formula(level)) - finite(effect.formula(current)), 0);
        if (policy.affinity) change += model.rules.ideology.weight * ideologyOf(bloc, model, group.id, policy.affinity) * (level - current);
        stances.set(group.id, clamp01(NEUTRAL_STANCE + change * sensitivity));
    });
    return stances;
}

// What pushes each stat and group approval this turn: every effect, read through its
// inertia; its drift; and for a group, being in the government or out of it, its
// ideology toward the policies in force, and its stance on any law being debated.
function pushesOf(bloc, model) {
    const { values, history } = bloc;
    const pushes = new Map();
    const add = (key, push) => pushes.set(key, (pushes.get(key) || 0) + push);
    model.effects.forEach(effect => {
        const input = effect.inertia ? average(history[effect.fromKey], effect.inertia + 1) : values[effect.fromKey];
        add(effect.toKey, finite(effect.formula(input)));
    });
    const { inside, outside } = model.rules.government;
    model.groups.forEach(group => {
        add(group.id, bloc.government.includes(group.id) ? inside : outside);
        model.affinities.forEach(affinity => {
            const level = affinityLevel(values, model, affinity);
            if (level) add(group.id, model.rules.ideology.weight * ideologyOf(bloc, model, group.id, affinity) * level);
        });
    });
    bloc.laws.forEach(law => {
        stancesOf(bloc, model, law.policyId, law.level).forEach((stance, groupId) => {
            add(groupId, model.rules.laws.debate * (stance - NEUTRAL_STANCE) * 2);
        });
    });
    [...model.stats, ...model.groups].forEach(node => add(node.id, bloc.drift[node.id] || 0));
    return pushes;
}

// How far an affinity's policies fall short of what its movement wants: as high as its
// support (times rules.json movements demand), with the opposite affinity's policies out.
function grievanceOf(bloc, model, affinity) {
    const against = model.opposites.get(affinity);
    const satisfied = affinityLevel(bloc.values, model, affinity) - (against ? affinityLevel(bloc.values, model, against) : 0);
    return clamp01(model.rules.movements.demand * bloc.values[affinity] - satisfied);
}

// The chance an affinity's movement rises in revolution this turn, from its support
// times its activism, through rules.json movements revolution.
function revolutionChance(bloc, model, affinity) {
    const x = bloc.values[affinity] * (bloc.activism[affinity] || 0);
    return clamp01(finite(model.rules.movements.revolution(x)));
}

// Every affinity's movement in a bloc: { affinity, support, activism, grievance,
// demand, chance }, demand being the level its policies should reach.
export function movementsOf(bloc, model) {
    return model.affinities.map(affinity => ({
        affinity,
        support: bloc.values[affinity],
        activism: bloc.activism[affinity] || 0,
        grievance: grievanceOf(bloc, model, affinity),
        demand: clamp01(model.rules.movements.demand * bloc.values[affinity]),
        chance: revolutionChance(bloc, model, affinity)
    }));
}

// The chance a group revolts this turn: nothing while its approval stays at or above
// the rules' threshold, then growing with how far below it the approval has fallen,
// times the group's share of all clout, through the rules' revolt formula. A marginal
// group cannot revolt.
export function revoltChance(bloc, model, groupId) {
    const { below, chance } = model.rules.revolt;
    const share = cloutShares(bloc, model).get(groupId) || 0;
    if (!below || cloutTier(share, model) === 'marginal') return 0;
    const anger = Math.max(0, below - bloc.values[groupId]) / below;
    return anger > 0 ? clamp01(finite(chance(share * anger))) : 0;
}

// A coalition for a bloc: the leader if there is one, then the other groups that are not
// marginal, by clout, biggest first, until the coalition holds the share of all clout
// that the rules call a majority. Ids come back in the model's order.
function formGovernment(bloc, model, leaderId = null) {
    const shares = cloutShares(bloc, model);
    const ranked = [...shares]
        .filter(([id, share]) => id !== leaderId && cloutTier(share, model) !== 'marginal')
        .sort((a, b) => b[1] - a[1]);
    const chosen = new Set(leaderId ? [leaderId] : []);
    let held = leaderId ? shares.get(leaderId) : 0;
    ranked.forEach(([id, share]) => {
        if (chosen.size && held >= model.rules.government.majority) return;
        chosen.add(id);
        held += share;
    });
    return model.groups.map(group => group.id).filter(id => chosen.has(id));
}

// Output and fragmentation (model.js MEASURES) of every top-level bloc in the bloc tree,
// by tag.
function measureBlocs(blocTree) {
    const total = node => (Array.isArray(node.children) && node.children.length
        ? node.children.reduce((sum, child) => sum + total(child), 0)
        : Math.max(0, Number(node.value) || 0));
    const blocs = (blocTree?.children || []).map(node => {
        const members = (node.children || []).map(total);
        const output = members.reduce((sum, value) => sum + value, 0);
        const concentration = output > 0 ? members.reduce((sum, value) => sum + (value / output) ** 2, 0) : 1;
        return { key: node.tag, output, fragmentation: 1 - concentration };
    });
    const logs = blocs.filter(bloc => bloc.output > 0).map(bloc => Math.log(bloc.output));
    const low = Math.min(...logs);
    const high = Math.max(...logs);
    return new Map(blocs.map(bloc => [bloc.key, {
        output: bloc.output > 0 && high > low ? (Math.log(bloc.output) - low) / (high - low) : 0.5,
        fragmentation: bloc.fragmentation
    }]));
}

// A bloc as its profile describes it, on top of the shared rules. Each value comes from
// the first of these that sets it: the profile; for a policy, the bloc's regime, then
// the policies of its leading affinities; for a stat, what the bloc's data measures
// (rules.json derive), with more support for its leading affinities; for a group's
// approval, being in the government or out of it; and last the shared default.
function createBloc(profile, model, measure) {
    const { rules } = model;
    const regime = model.regimeById.get(profile.regime);
    const leanings = profile.leanings || [];
    const values = {};

    model.stats.forEach(stat => { values[stat.id] = stat.start; });
    if (measure) {
        rules.derive.forEach(({ key, measure: name, formula }) => {
            const value = formula(measure[name]);
            if (Number.isFinite(value)) values[key] = clamp01(value);
        });
    }
    // A leading affinity has more support, the first one most.
    leanings.forEach((affinity, index) => {
        if (index < rules.leanings.length && model.affinities.includes(affinity)) {
            values[affinity] = clamp01(values[affinity] + rules.leanings[index]);
        }
    });

    model.policies.forEach(policy => { values[policy.id] = policy.level; });
    // The policies of a leading affinity are in force, the first one's furthest.
    leanings.forEach((affinity, index) => {
        if (index >= rules.leaningPolicies.length) return;
        (model.affinityPolicies.get(affinity) || []).forEach(policy => {
            values[policy.id] = rules.leaningPolicies[index];
        });
    });
    Object.assign(values, regime.policies, profile.policies);

    const bloc = {
        regime: profile.regime,
        government: [],
        values,
        bases: {},
        drift: {},
        activism: {},
        history: {},
        laws: [],
        capital: rules.capital.start,
        treasury: rules.budget.treasury
    };
    [...model.stats, ...model.groups].forEach(node => { bloc.drift[node.id] = 0; });
    Object.entries(profile.start || {}).forEach(([key, value]) => {
        if (model.kinds.get(key) === 'stat') values[key] = value;
    });

    // The coalition needs the clout of the groups, which only needs the stats.
    model.groups.forEach(group => { values[group.id] = group.start; });
    const named = new Set(profile.government || []);
    bloc.government = named.size ? model.groups.map(group => group.id).filter(id => named.has(id)) : formGovernment(bloc, model);
    // Groups in government start out happier than those outside, unless the profile says otherwise.
    const { inside, outside } = rules.government;
    model.groups.forEach(group => {
        const start = profile.start?.[group.id];
        values[group.id] = start ?? clamp01(group.start + (bloc.government.includes(group.id) ? inside : outside));
    });

    values.debt = debtOf(bloc.treasury, model);
    values.popularity = popularityOf(bloc, model);
    values.legitimacy = legitimacyOf(bloc, model);
    // Each movement starts as active as its grievance makes it.
    model.affinities.forEach(affinity => { bloc.activism[affinity] = grievanceOf(bloc, model, affinity); });
    // The past is taken to be the present, so what is in force at the start is already
    // fully felt.
    model.memory.forEach((length, key) => { bloc.history[key] = new Array(length).fill(values[key]); });
    // Every stat and group approval rests where it starts, given everything that pushes it.
    const pushes = pushesOf(bloc, model);
    [...model.stats, ...model.groups].forEach(node => {
        bloc.bases[node.id] = values[node.id] - (pushes.get(node.id) || 0);
    });
    return bloc;
}

export function createWorld(model, blocTree, seed = 0) {
    const measures = measureBlocs(blocTree);
    const blocs = {};
    model.blocs.forEach(profile => {
        blocs[profile.blocKey] = createBloc(profile, model, measures.get(profile.blocKey));
    });
    return {
        turn: 0,
        rngState: createRng(seed).state(),
        playerBloc: model.rules.playerBloc,
        blocs,
        news: [],
        over: null
    };
}

// A law's support: how much of the bloc's weight backs moving a policy to a level, from
// 0 (all against) to 1 (all for). Each group weighs its clout, more if it is in
// government; each movement whose affinity the policy serves, or opposes, weighs its
// support, more the more active it is (rules.json movements weight).
function lawSupport(bloc, model, policyId, level) {
    const shares = cloutShares(bloc, model);
    const { weight } = model.rules.government;
    let total = 0;
    let support = 0;
    stancesOf(bloc, model, policyId, level).forEach((stance, groupId) => {
        const groupWeight = (shares.get(groupId) || 0) * (bloc.government.includes(groupId) ? weight : 1);
        total += groupWeight;
        support += groupWeight * stance;
    });
    const { affinity } = model.policyById.get(policyId);
    if (affinity) {
        const rising = level > bloc.values[policyId];
        [[affinity, rising], [model.opposites.get(affinity), !rising]].forEach(([id, backs]) => {
            if (!id) return;
            const movementWeight = model.rules.movements.weight * bloc.values[id] * (1 + (bloc.activism[id] || 0));
            total += movementWeight;
            if (backs) support += movementWeight;
        });
    }
    return total > 0 ? support / total : NEUTRAL_STANCE;
}

// The chance a law moving a policy to a level passes now: its support through the
// rules' pass formula, times the government's legitimacy through theirs.
export function lawPassChance(bloc, model, policyId, level) {
    const { pass, legitimacy } = model.rules.laws;
    return clamp01(finite(pass(lawSupport(bloc, model, policyId, level))) * finite(legitimacy(bloc.values.legitimacy)));
}

// What moving a policy to a level costs: { capital, law }. Bringing a policy in (from 0)
// or ending it (to 0) costs its full capital, and is a law (law: true) that takes its
// turns and can fail, unless it takes no turns. Moving a policy that stays in force
// costs its capital in proportion to the move, and is immediate.
export function policyChangeCost(bloc, model, id, level) {
    const policy = model.policyById.get(id);
    const current = bloc.values[id];
    const bigChange = (current === 0) !== (level === 0);
    return {
        capital: bigChange ? policy.capital : policy.capital * Math.abs(level - current),
        law: bigChange && policy.turns > 0
    };
}

// What a new coalition of ids costs: the rules' government capital for each group that
// joins or leaves.
export function governmentChangeCost(bloc, model, ids) {
    const wanted = new Set(ids);
    const moves = [...wanted].filter(id => !bloc.government.includes(id)).length
        + bloc.government.filter(id => !wanted.has(id)).length;
    return moves * model.rules.government.capital;
}

// A policy move in a bloc: set a policy's level, from 0 (not in force) to 1. Returns
// { world, error }: error is null when it worked, or else says why not, and the world
// comes back unchanged:
//   over      the player's government has fallen
//   bloc      no bloc has that key
//   unknown   no policy has that id
//   level     the level is not a number
//   pending   a law for that policy is already on its way
//   capital   not enough political capital
export function setPolicy(world, model, blocKey, id, level) {
    if (world.over) return { world, error: 'over' };
    const bloc = world.blocs[blocKey];
    if (!bloc) return { world, error: 'bloc' };
    if (!model.policyById.has(id)) return { world, error: 'unknown' };
    if (typeof level !== 'number' || Number.isNaN(level)) return { world, error: 'level' };
    if (bloc.laws.some(law => law.policyId === id)) return { world, error: 'pending' };
    const target = clamp01(level);
    if (target === bloc.values[id]) return { world, error: null };
    const cost = policyChangeCost(bloc, model, id, target);
    if (cost.capital > bloc.capital) return { world, error: 'capital' };

    const next = structuredClone(world);
    const nextBloc = next.blocs[blocKey];
    nextBloc.capital -= cost.capital;
    if (cost.law) nextBloc.laws.push({ policyId: id, level: target, turnsLeft: model.policyById.get(id).turns });
    else nextBloc.values[id] = target;
    return { world: next, error: null };
}

// A coalition move in a bloc: the groups in its government become ids. Errors as
// setPolicy(), plus 'groups' for an empty list or an unknown group, and 'marginal' for
// a group that would join with too little clout to govern.
export function setGovernment(world, model, blocKey, ids) {
    if (world.over) return { world, error: 'over' };
    const bloc = world.blocs[blocKey];
    if (!bloc) return { world, error: 'bloc' };
    const wanted = new Set(ids);
    if (!wanted.size || [...wanted].some(id => !model.groupById.has(id))) return { world, error: 'groups' };
    const shares = cloutShares(bloc, model);
    const joining = [...wanted].filter(id => !bloc.government.includes(id));
    if (joining.some(id => cloutTier(shares.get(id) || 0, model) === 'marginal')) return { world, error: 'marginal' };
    const cost = governmentChangeCost(bloc, model, ids);
    if (!cost) return { world, error: null };
    if (cost > bloc.capital) return { world, error: 'capital' };

    const next = structuredClone(world);
    const nextBloc = next.blocs[blocKey];
    nextBloc.capital -= cost;
    nextBloc.government = model.groups.map(group => group.id).filter(id => wanted.has(id));
    // The new coalition's legitimacy shows at once; approval follows over the turns.
    nextBloc.values.legitimacy = legitimacyOf(nextBloc, model);
    return { world: next, error: null };
}

// The governments the player does not run, kept simple. Every so many turns (rules.json
// ai every, staggered by bloc), a government with no law on its way weighs moving each
// policy a step up and a step down (ai step). It scores each move by how far its groups
// stand to gain, weighted by clout, with the groups outside the coalition counting for a
// share (ai others), plus, while the bloc runs a deficit, what the move does to the
// balance (ai budget). A law counts for its chance to pass. The best move is made if it
// scores at least the ai threshold and the government can pay for it.
function governBloc(bloc, model) {
    const { ai } = model.rules;
    const shares = cloutShares(bloc, model);
    const balance = budgetOf(bloc.values, model).balance;
    let best = null;
    model.policies.forEach(policy => {
        const current = bloc.values[policy.id];
        [current + ai.step, current - ai.step].forEach(raw => {
            const level = Math.round(clamp01(raw) * 100) / 100;
            if (level === current) return;
            const cost = policyChangeCost(bloc, model, policy.id, level);
            if (cost.capital > bloc.capital) return;
            let score = 0;
            stancesOf(bloc, model, policy.id, level).forEach((stance, groupId) => {
                score += shares.get(groupId) * (stance - NEUTRAL_STANCE) * (bloc.government.includes(groupId) ? 1 : ai.others);
            });
            if (balance < 0) score += (budgetOf({ ...bloc.values, [policy.id]: level }, model).balance - balance) * ai.budget;
            if (cost.law) score *= lawPassChance(bloc, model, policy.id, level);
            if (!best || score > best.score) best = { policy, level, cost, score };
        });
    });
    if (!best || best.score < ai.threshold) return;
    bloc.capital -= best.cost.capital;
    if (best.cost.law) bloc.laws.push({ policyId: best.policy.id, level: best.level, turnsLeft: best.policy.turns });
    else bloc.values[best.policy.id] = best.level;
}

// A new regime decrees its policies at once.
function changeRegime(bloc, model, regimeId) {
    bloc.regime = regimeId;
    Object.assign(bloc.values, model.regimeById.get(regimeId).policies);
}

// A takeover outside the player's bloc: the leader forms a coalition and, if it seizes
// one, brings in its regime.
function takeOver(bloc, model, leaderId) {
    const seizes = model.groupById.get(leaderId).seizes;
    if (seizes && seizes !== bloc.regime) changeRegime(bloc, model, seizes);
    bloc.government = formGovernment(bloc, model, leaderId);
}

// One bloc's turn, in place on the world's copy. index: the bloc's place in the world,
// which staggers when the governments the player does not run make their moves.
function playBloc(world, blocKey, bloc, model, rng, index) {
    const { rules } = model;
    const { values, history } = bloc;
    const report = (type, fields = {}) => world.news.push({ blocKey, type, ...fields });
    const isPlayer = blocKey === world.playerBloc;
    const fall = (kind, reason) => {
        world.over = { blocKey, kind, reason, turn: world.turn + 1 };
    };

    // Laws whose turns are up pass or fail, with the chance their support gives them.
    bloc.laws = bloc.laws.filter(law => {
        law.turnsLeft -= 1;
        if (law.turnsLeft > 0) return true;
        const passed = rng.next() < lawPassChance(bloc, model, law.policyId, law.level);
        if (passed) values[law.policyId] = law.level;
        report(passed ? 'law-passed' : 'law-failed', { key: law.policyId, level: law.level });
        return false;
    });

    if (!isPlayer && !bloc.laws.length && (world.turn + index) % rules.ai.every === 0) governBloc(bloc, model);

    // Remember the values the turn starts from, for the effects that read with inertia.
    Object.keys(history).forEach(key => {
        history[key].push(values[key]);
        history[key].shift();
    });

    // Drift: a small random push on every stat and group approval that fades turn by
    // turn, so that no bloc ever stands quite still and a mood can last for years.
    const { volatility, decay } = rules.drift;
    [...model.stats, ...model.groups].forEach(node => {
        const size = node.volatility ?? volatility;
        bloc.drift[node.id] = bloc.drift[node.id] * decay + (rng.next() * 2 - 1) * size;
    });

    // Each stat and group approval moves toward its target (its base plus every push,
    // clamped to the 0-1 range) by its speed: the share of the gap it closes per turn.
    const pushes = pushesOf(bloc, model);
    [...model.stats, ...model.groups].forEach(node => {
        const target = clamp01(bloc.bases[node.id] + (pushes.get(node.id) || 0));
        values[node.id] += (target - values[node.id]) * node.speed;
    });

    bloc.treasury += budgetOf(values, model).balance;
    values.debt = debtOf(bloc.treasury, model);
    values.popularity = popularityOf(bloc, model);
    values.legitimacy = legitimacyOf(bloc, model);
    bloc.capital = Math.min(rules.capital.max, Math.max(0, bloc.capital + evaluate(rules.capital.income, values)));
    model.affinities.forEach(affinity => {
        bloc.activism[affinity] += (grievanceOf(bloc, model, affinity) - bloc.activism[affinity]) * rules.movements.speed;
    });

    // Elections, in a regime that holds them: popularity is the vote, and below a
    // majority the government is out. The biggest group outside it leads the next one.
    const regime = model.regimeById.get(bloc.regime);
    if (regime.elections && (world.turn + 1) % regime.elections === 0) {
        const won = values.popularity >= rules.government.majority;
        report(won ? 'election-won' : 'election-lost', { share: values.popularity });
        if (!won) {
            if (isPlayer) return fall('election', 'election');
            const shares = cloutShares(bloc, model);
            const leader = model.groups
                .filter(group => !bloc.government.includes(group.id))
                .sort((a, b) => shares.get(b.id) - shares.get(a.id))[0];
            bloc.government = formGovernment(bloc, model, leader?.id ?? null);
            report('government', { groups: bloc.government, regime: bloc.regime });
        }
    }

    // Revolts: an angry group with clout can bring the government down; the first one
    // whose chance hits does. In the player's bloc that ends the game. Elsewhere the
    // group takes over.
    for (const group of model.groups) {
        if (rng.next() >= revoltChance(bloc, model, group.id)) continue;
        report('revolt', { key: group.id });
        if (isPlayer) return fall('revolt', group.id);
        takeOver(bloc, model, group.id);
        report('government', { groups: bloc.government, regime: bloc.regime });
        return;
    }

    // Revolutions: an active movement with support can rise. In the player's bloc that
    // ends the game. Elsewhere its policies come in at what it demands, the opposite
    // affinity's go, and the group that leans its way most, weighted by clout, takes over.
    for (const movement of movementsOf(bloc, model)) {
        if (rng.next() >= movement.chance) continue;
        report('revolution', { key: movement.affinity });
        if (isPlayer) return fall('revolution', movement.affinity);
        (model.affinityPolicies.get(movement.affinity) || []).forEach(policy => { values[policy.id] = movement.demand; });
        const against = model.opposites.get(movement.affinity);
        (model.affinityPolicies.get(against) || []).forEach(policy => { values[policy.id] = 0; });
        bloc.activism[movement.affinity] = 0;
        const shares = cloutShares(bloc, model);
        const leader = model.groups
            .map(group => [group.id, shares.get(group.id) * ideologyOf(bloc, model, group.id, movement.affinity)])
            .sort((a, b) => b[1] - a[1])[0][0];
        takeOver(bloc, model, leader);
        report('government', { groups: bloc.government, regime: bloc.regime });
        return;
    }
}

// One turn for every bloc. rng is the game's random sequence (rng.js), advanced by
// every chance the turn rolls. Once the player's government has fallen, nothing moves.
export function turn(world, model, rng) {
    if (world.over) return world;
    const next = structuredClone(world);
    next.news = [];
    Object.entries(next.blocs).forEach(([blocKey, bloc], index) => playBloc(next, blocKey, bloc, model, rng, index));
    next.turn += 1;
    next.rngState = rng.state();
    return next;
}

