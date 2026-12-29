// world.js - A game in progress and everything that changes it: one bloc, the one the
// player chose, played turn by turn on the rules every bloc shares, as in Democracy 4,
// where the player runs one country. Any bloc with a profile in the model can be chosen,
// and startingBlocs() shows each as a game with it would start. A world is a plain
// object that JSON can hold as it is, so it can be saved, and nothing here changes the
// world it is given: the moves and turn() return a new one.
//
// The politics mix Democracy 4 and Victoria 3, adapted to the setting. From Democracy 4:
// policies as levels with costs, whose effects level off or build up along the way, a
// budget of taxes and spending with interest on the debt, stats linked by effects with
// inertia, iggys whose clout follows the stats like voter groups' membership, popularity
// as the vote, political capital. From Victoria 3: iggys (interest groups) with clout tiers,
// approval and an ideology, a governing coalition, legitimacy from the coalition's clout,
// laws that take turns and pass on the iggys' stances, one for every step a policy climbs
// or comes down, the iggys' approval swinging while a law is debated, ideologies along the
// Big Six affys, revolts, and laws that are a choice rather than a level, here the statutes:
// each something in the bloc that somebody has to hold, such as its camps, which one iggy
// holds, others claim, and a law hands over. All of them lead to the palace, whose claims are
// the regimes: an iggy that has held all else it claims for long enough can have its own put
// to the vote, and each is governed by a rule of its own (ruleOf). From both: situations a bloc falls into as its stats and its iggys' approval
// cross their lines, for better or worse, some of which, an affy's zealots above all, can
// overthrow the government, as Democracy 4's extremists can; and events that happen to it,
// among them dilemmas, whose options the government chooses from.
//
// PUBLIC API (the model comes from createModel() in model.js; blocTree is the parsed
// data/bloc-data.json)
//   createWorld(model, blocTree, seed, blocKey)   a new game with a bloc (the rules'
//                                                 playerBloc by default)
//   startingBlocs(model, blocTree)                -> every bloc as a game would start it
//   turn(world, model, rng, market)               -> the world one turn later; market,
//                                                 if given, { output }: the bloc's
//                                                 output as the market moved it, as a
//                                                 share of its output at the start
//   outputTargetOf(bloc, model)                   -> where its output heads, as a share of
//                                                 its start (its economy)
//   growthOf(bloc, model)                         -> how much its output's trend grows a
//                                                 turn, on its way there
//   setPolicy(world, model, id, level)            -> { world, error } a policy move
//   setStatute(world, model, id, claimId)         -> { world, error } hand a statute over to
//                                                 another of its claims, or the palace to
//                                                 another regime
//   setGovernment(world, model, ids)              -> { world, error } a new coalition
//   setStance(world, model, iggyId, stance)       -> { world, error } bolster an iggy,
//                                                 suppress it, or neither (null)
//   choose(world, model, choiceId)                -> { world, error } answer the dilemma
//                                                 waiting with one of its options
//   optionsFor(bloc, model, event)                -> the options a dilemma leaves the bloc's
//                                                 government, whoever holds its statutes
//   whoIs(bloc, model, key)                       -> the iggy that plays a part there (model.js
//                                                 ROLES), or null; any other key as it is
//   policyChangeCost(bloc, model, id, level)      -> { capital, law, banned }
//   takesLaw(bloc, model, id)                     -> whether another step of a policy takes a
//                                                 law
//   lawTurnsOf(bloc, model, key)                  -> the turns a law on a policy or a
//                                                 statute takes to come to its vote
//   statuteChangeCost(bloc, model, id)            -> the capital it costs to hand one over
//   governmentChangeCost(bloc, model, ids)        -> the capital a new coalition costs
//   supportOf(bloc, model)                        -> { legitimacy, popularity }, as a bloc's
//                                                    coalition and stances make them, for a
//                                                    move not made yet
//   capitalIncomeOf(bloc, model)                  -> the capital a turn brings, the
//                                                 stances' upkeep taken off
//   capitalProfitOf(bloc, model)                  -> what of that the budget's balance
//                                                 brings, or takes, if its regime has it
//   capitalChangeOf(bloc, model)                  -> what a turn adds to the capital: its
//                                                 income, less what wanes
//   capitalTargetOf(bloc, model)                  -> where the capital settles at this
//                                                 income; null if it never wanes
//   capitalUpkeepOf(bloc, model)                  -> what the stances take a turn
//   costFactorOf(bloc, model)                     -> what every capital cost is
//                                                 multiplied by (its authority)
//   collectionOf(bloc, model)                     -> the share of the revenue and the
//                                                 taxes it collects
//   collectionRuleOf(bloc, model)                 -> the rule of that, which reads its
//                                                 authority, or what its regime says; null
//                                                 for all of it
//   debtLimitOf(bloc, model)                      -> the debt it defaults at, which grows
//                                                 with its output
//   turnsToDefault(bloc, model)                   -> the turns before it gets there, at
//                                                 this balance; null while its budget
//                                                 loses nothing
//   stepOf(level, model)                          -> the step of a policy a level is in,
//                                                 from 1; 0 for one not in force
//   claimOf(bloc, model, id)                      -> the claim in force of a statute
//   claimWait(bloc, model, claimId)               -> { missing, turns, share }: what a claim
//                                                 still takes before a law can bring it in
//   decreePush(bloc, model, claimId, iggyId)      -> how far what a regime decrees would push
//                                                 an iggy's approval
//   carryOut(bloc, model, law, turnNumber)        puts a law in force, in place on the bloc
//   electionIn(bloc, model, turnNumber)           -> the turns left to its next election;
//                                                 null for a bloc that holds none
//   voteNeeded(bloc, model)                       -> the share of the vote a win takes there;
//                                                 null for a bloc that holds none
//   mandateOf(bloc, model, share)                 -> the capital an election won with that
//                                                 share of the vote brings
//   lawPassChance(bloc, model, key, to)           -> the chance a law passes now: a policy's
//                                                 to a level, or a statute's to a claim
//   lawVote(bloc, model, key, to)                 -> { support, votes }: how such a law
//                                                 stands, and the vote on it of each iggy
//                                                 that has one, { id, weight, stance }
//   policyPush(bloc, model, id, toKey, level)     -> how far a policy at a level pushes a
//                                                 stat, or an iggy's approval
//   forecast(world, model, turns)                 -> the world so many turns on, with no
//                                                 move made and luck even, and all that
//                                                 would happen by then as its news
//   cloutOf(bloc, model, iggyId)                  -> an iggy's clout in a bloc
//   cloutShares(bloc, model)                      -> each iggy's share of all clout
//   cloutTier(share, model)                       -> marginal, influential or powerful
//   moodOf(approval, model)                       -> the name of an approval's mood
//   ideologyOf(bloc, model, iggyId, affy)         -> an iggy's leaning, from -1 to 1
//   revoltChance(bloc, model, iggyId)             -> the chance it revolts this turn
//   goalsOf(bloc, model)                          -> each goal of a game with it, the easiest
//                                                 first, and how it stands: { goal, held, won,
//                                                 met }
//   situationsOf(bloc, model)                     -> each situation, whether the bloc is
//                                                 in it, whether it is near its line, and
//                                                 the chance it overthrows the government
//                                                 this turn
//   budgetOf(bloc, model)                         -> { income, spending, balance, lines }
//   turnDate(model, turnNumber)                   -> { year, month } a turn falls in
//
// WORLD
//   turn        turns played so far
//   rngState    where the random numbers stand (rng.js); turn() records it, and
//               createRng(world.rngState) resumes the game's sequence after a load
//   blocKey     the key of the bloc the player governs
//   bloc        its state (below)
//   news        what happened during the last turn: { type, ... } with type law-passed,
//               law-failed (key: the policy or the statute, to: the level or the claim it
//               was to go to), regime-in-reach (key: the regime that can be put to the vote
//               from now on), election-won (share: of the vote, capital: what it
//               brought), election-lost (share), stances-lapsed, partner-left (key: the
//               iggy, whose clout no longer keeps it in the coalition),
//               situation-started, situation-ended (key: the situation), event (key: the
//               event, a dilemma's too), choice (key: the option, event: its dilemma,
//               ignored: true when the turn took the default for an undecided government;
//               choose() adds one too, after the turn), goal-won (key: the goal), revolt,
//               revolution (key: the situation) or default
//   over        null while the government stands, then { kind, reason, turn }: kind
//               "revolt" (reason: the iggy), "revolution" (the situation that
//               overthrew it), "election", or "default" (the debt went past its limit)
//
// BLOC
//   regime      its regime's id (the regimes in rules.json), the claim to the palace in force
//   lastRegime  the one it took the place of, by a law; null for the one the game started with
//   electionsSince  the turn its elections came in, which its terms count from; for those it
//               started with, a term before the first, where its profile dates that, or else
//               the start of the game
//   government  the ids of the iggys in its governing coalition, in the model's order
//   values      every key's value: policy levels, stats, iggy approval, the claims (1 for
//               the one in force of each statute, 0 for the others), the situations
//               (1 while the bloc is in one, 0 otherwise), the events and the dilemmas'
//               options (1 once one happens, or is chosen, fading back to 0 over its
//               turns), and the keys the engine works out (model.js DERIVED_KEYS)
//   bases       where each stat and iggy approval rests with nothing pushing it,
//               worked out when the world is made so that every bloc starts at rest
//   drift       each stat's and iggy approval's random drift (rules.json drift)
//   history     the recent values of every key an effect reads with inertia, and of every
//               claim but the regimes, oldest first
//   laws        laws on their way: { key, to, turnsLeft }, a policy's id and the level it is
//               to go to, or a statute's id and that of the claim
//   capital     political capital, spent on policy and coalition changes and on the
//               stances' upkeep; a share of what is left unspent wanes every turn
//   stances     the iggys the government bolsters or suppresses (Victoria 3), by id:
//               "bolster" or "suppress" (rules.json stances)
//   dilemma     the id of the dilemma waiting for the government's choice, or null
//   events      the turn each event last happened, by id
//   lastEvent   the turn the last event happened; the game's start counts as one
//   goals       how each of its goals stands (blocs.json goals), by id: { held, won }, the turns
//               in a row that all it takes has held, and the turn it was won, null until then
//   reserves    money in hand; below zero they are debt. A bloc starts with a share of its
//               yearly output (rules.json budget reserves, or its profile's)
//   yearlyOutput  its yearly output in the budget's units when the game started: the
//               rules' budget output a turn, for a year of turns
//   outputLevel the output's trend, as a share of the output at the start: where the
//               economy has taken it so far, around which the market moves it
//   levelBase   what the rules' output level gives at the start, which outputTargetOf()
//               takes off, so the output of every bloc starts at rest
//   revenueScale  what the bloc's own revenue is multiplied by, worked out when the game
//               starts so that its budget starts at the rules' balance
//   moneyScale  what one unit of the budget's money is worth in the currency of the
//               bloc's market value (data/bloc-data.json), worked out when the game
//               starts so that a turn's output comes to the rules' budget output in
//               units: the budget plays the same in every bloc, every cost the same
//               share of its output, and shows in proportion to what the bloc is worth
//
// A turn reads every value as it stood when the turn began, so the order of the effects
// never matters, and a change reaches the next link of the effect graph a turn later.
import { ELECTIONS, PALACE, ROLES } from './model.js';
import { createRng } from './rng.js';

const clamp01 = value => Math.min(1, Math.max(0, value));
const finite = value => (Number.isFinite(value) ? value : 0);

// A copy of the world, which is plain data, as it is saved (save.js in src/js): much quicker than
// structuredClone, which is made for anything.
function copyOf(data) {
    if (data === null || typeof data !== 'object') return data;
    if (Array.isArray(data)) return data.map(copyOf);
    const copy = {};
    for (const key in data) copy[key] = copyOf(data[key]);
    return copy;
}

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

// Whether a situation's key, at level, has reached the line where it begins, or gone back
// past the one where it ends (model.js). One that watches an iggy with too little clout for
// any say (marginal: marginalIggys) never begins, and is over at once.
const begins = (situation, level, marginal) => !marginal.has(situation.key) && (situation.rises ? level >= situation.line : level <= situation.line);
const ends = (situation, level, marginal) => marginal.has(situation.key) || (situation.rises ? level < situation.ends : level > situation.ends);

// The chance a situation overthrows the government this turn: its revolution's, while the
// bloc is in it (model.js); none otherwise.
function revolutionChance(bloc, situation) {
    if (!situation.revolution || bloc.values[situation.id] !== 1) return 0;
    return clamp01(evaluate(situation.revolution, bloc.values));
}

// Each situation as the bloc stands: { situation, active, level, near, chance }, with level
// its key's value, near when that lies between the lines where it ends and where it
// begins (about to begin, or to end), and chance that of a revolution this turn.
export function situationsOf(bloc, model) {
    const marginal = marginalIggys(bloc, model);
    return model.situations.map(situation => {
        const level = finite(bloc.values[situation.key]);
        return {
            situation,
            active: bloc.values[situation.id] === 1,
            level,
            near: !begins(situation, level, marginal) && !ends(situation, level, marginal),
            chance: revolutionChance(bloc, situation)
        };
    });
}

// A value this close to none counts as none: a key that fades in steps (fadeEvents) ends
// at it, whatever the rounding.
const NONE_LEFT = 1e-9;

// Whether one of an event's conditions, or of a goal's, holds: its key at or past its line
// (model.js).
const holds = (condition, values) => (condition.rises ? finite(values[condition.key]) >= condition.line : finite(values[condition.key]) <= condition.line);

// The chance an event happens to the bloc on turn turnNumber, from 0 to 1: none while its
// cooldown since it last happened runs (its own, or else the rules', model.js), under a regime
// it does not name, while one of its conditions does not hold, while a claim that one of its
// options proposes cannot come to a vote, or while the iggy whose approval its chance reads has
// too little clout for any say (marginal: marginalIggys); else what its chance gives.
function eventChance(bloc, model, event, turnNumber, marginal) {
    const last = bloc.events?.[event.id];
    if (last !== undefined && turnNumber - last < event.cooldown) return 0;
    if (event.regimes.length && !event.regimes.includes(bloc.regime)) return 0;
    if (!event.when.every(condition => holds(condition, bloc.values))) return 0;
    if (event.options.some(({ proposes }) => proposes && !canPropose(bloc, model, proposes))) return 0;
    if (marginal.has(event.chance.fromKey)) return 0;
    return clamp01(evaluate(event.chance, bloc.values));
}

// The event that happens to the bloc this turn, or null: none while a dilemma waits or
// within the rules' gap of the last event; else at most one, each at its chance, so their
// chances add up, and past a certainty each keeps its share of it.
function rollEvent(world, model, rng) {
    const { bloc } = world;
    const turnNumber = world.turn + 1;
    if (!model.events.length || bloc.dilemma || turnNumber - (bloc.lastEvent ?? 0) < model.rules.events.gap) return null;
    const marginal = marginalIggys(bloc, model);
    const odds = model.events.map(event => [event, eventChance(bloc, model, event, turnNumber, marginal)]).filter(([, chance]) => chance > 0);
    if (!odds.length) return null;
    let roll = rng.next() * Math.max(1, odds.reduce((sum, [, chance]) => sum + chance, 0));
    for (const [event, chance] of odds) {
        if (roll < chance) return event;
        roll -= chance;
    }
    return null;
}

// What an event or a chosen option does at once, in place on the bloc: its key reads 1,
// to fade from the next turn's end, while its effects push; its money goes into the
// reserves, and its capital, never below none, into the political capital.
function setOff(bloc, model, entry) {
    bloc.values[entry.id] = 1;
    bloc.reserves += entry.money;
    bloc.capital = Math.max(0, bloc.capital + entry.capital);
    bloc.values.debt = debtOf(bloc, model);
}

// The government's answer to the dilemma waiting, in place on the bloc: what the option
// does sets off, the claim it proposes, if it does, is on its way to the vote, and the dilemma
// waits no more.
function takeChoice(bloc, model, option) {
    setOff(bloc, model, option);
    if (option.proposes) {
        const { id, statute } = model.claimById.get(option.proposes);
        bloc.laws.push({ key: statute, to: id, turnsLeft: lawTurnsOf(bloc, model, statute) });
    }
    bloc.dilemma = null;
}

// Every event's and option's key fades a step toward none, over its turns (model.js
// fades), so its effects weaken turn by turn until they are gone.
function fadeEvents(bloc, model) {
    model.fades.forEach((lasts, key) => {
        const left = finite(bloc.values[key]) - 1 / lasts;
        bloc.values[key] = left > NONE_LEFT ? left : 0;
    });
}

// What is different under the bloc's regime (rules.json regimes rule, model.js).
const ruleOf = (bloc, model) => model.regimeById.get(bloc.regime).rule;

// The iggy that plays a part in the bloc (model.js ROLES), by its id: the one whose regime is in
// force, or the one whose regime was before it; null while nobody does. Any other key is itself.
export function whoIs(bloc, model, key) {
    if (!ROLES.includes(key)) return key;
    return model.regimeById.get(key === 'ruler' ? bloc.regime : bloc.lastRegime)?.iggy ?? null;
}

// What a stance does to an iggy (rules.json stances), or null for none.
function stanceOf(bloc, model, iggyId) {
    const stance = bloc.stances?.[iggyId];
    return stance ? model.rules.stances[stance] ?? null : null;
}

// An iggy's clout: its clout rule, times what the bloc's regime gives it, and what the
// government's stance toward it does (bolstered, it weighs more; suppressed, less).
export function cloutOf(bloc, model, iggyId) {
    const iggy = model.iggyById.get(iggyId);
    const multiplier = model.regimeById.get(bloc.regime)?.clout[iggyId] ?? 1;
    const stance = stanceOf(bloc, model, iggyId)?.clout ?? 1;
    return Math.max(0, evaluate(iggy.clout, bloc.values)) * multiplier * stance;
}

// Each iggy's share of all clout in a bloc, by id.
export function cloutShares(bloc, model) {
    const clouts = model.iggys.map(iggy => [iggy.id, cloutOf(bloc, model, iggy.id)]);
    const total = clouts.reduce((sum, [, clout]) => sum + clout, 0);
    return new Map(clouts.map(([id, clout]) => [id, total > 0 ? clout / total : 0]));
}

// An iggy's clout tier (Victoria 3): marginal below the rules' marginal share, too little for
// any say (marginalIggys), powerful from their powerful share, influential between.
export function cloutTier(share, model) {
    const { marginal, powerful } = model.rules.clout;
    if (share < marginal) return 'marginal';
    return share >= powerful ? 'powerful' : 'influential';
}

// The iggys with too little clout for any say in the bloc (cloutTier), by id. They have no vote
// (lawVote) and no place in the coalition, which they cannot join (setGovernment) and have to
// leave (playTurn), and they can neither revolt (revoltChance) nor bring about a situation
// (begins) or a dilemma (eventChance) of their own. As a stance moves an iggy's clout,
// bolstering one can give it its say back, and suppressing one can take it away.
function marginalIggys(bloc, model) {
    return new Set([...cloutShares(bloc, model)].filter(([, share]) => cloutTier(share, model) === 'marginal').map(([id]) => id));
}

// The name of the mood an approval falls in (rules.json moods): the first mood whose
// bound the approval is below, or the last mood.
export function moodOf(approval, model) {
    const { moods } = model.rules;
    return (moods.find(mood => mood.below !== undefined && approval < mood.below) ?? moods[moods.length - 1])?.name ?? '';
}

// Popularity: every iggy's approval, weighted by its clout.
function popularityOf(bloc, model) {
    let weight = 0;
    let sum = 0;
    model.iggys.forEach(iggy => {
        const clout = cloutOf(bloc, model, iggy.id);
        weight += clout;
        sum += clout * bloc.values[iggy.id];
    });
    return weight > 0 ? sum / weight : 0;
}

// Legitimacy: the coalition's share of all clout and the coalition's own approval
// (weighted by clout), as rules.json legitimacy weighs them, less its crowding cost for
// every iggy past the coalition size it allows.
function legitimacyOf(bloc, model) {
    const { clout, approval, size, crowding } = model.rules.legitimacy;
    let total = 0;
    let held = 0;
    let mood = 0;
    model.iggys.forEach(iggy => {
        const iggyClout = cloutOf(bloc, model, iggy.id);
        total += iggyClout;
        if (!bloc.government.includes(iggy.id)) return;
        held += iggyClout;
        mood += iggyClout * bloc.values[iggy.id];
    });
    const share = total > 0 ? held / total : 0;
    const content = held > 0 ? mood / held : 0;
    return clamp01(clout * share + approval * content - crowding * Math.max(0, bloc.government.length - size));
}

// What the government's stances take from its political capital each turn: each one's
// upkeep (rules.json stances).
export function capitalUpkeepOf(bloc, model) {
    return model.iggys.reduce((sum, iggy) => sum + (stanceOf(bloc, model, iggy.id)?.upkeep ?? 0), 0);
}

// What the budget's balance brings in political capital each turn, or with a deficit, takes,
// under a regime that runs on profit; nothing under any other.
export function capitalProfitOf(bloc, model) {
    const { profit } = ruleOf(bloc, model);
    return profit ? profit * budgetOf(bloc, model).balance : 0;
}

// The political capital a bloc's government gains each turn (rules.json capital income),
// less what its stances take, and with its profit (capitalProfitOf).
export function capitalIncomeOf(bloc, model) {
    return evaluate(model.rules.capital.income, bloc.values) - capitalUpkeepOf(bloc, model) + capitalProfitOf(bloc, model);
}

// What a turn adds to the political capital, or takes from it: its income, less the
// share of what is held that wanes (rules.json capital wane), as goodwill left unspent
// fades.
export function capitalChangeOf(bloc, model) {
    return capitalIncomeOf(bloc, model) - model.rules.capital.wane * bloc.capital;
}

// Where the political capital settles at this income: the level where the waning takes
// what a turn brings, so a more legitimate government holds more. Null without waning,
// where it piles up for good.
export function capitalTargetOf(bloc, model) {
    const { wane } = model.rules.capital;
    return wane > 0 ? Math.max(0, capitalIncomeOf(bloc, model) / wane) : null;
}

// What every political capital cost is multiplied by (rules.json capital cost): with more
// authority, the government's writ runs further, and a change takes less.
export function costFactorOf(bloc, model) {
    const rule = model.rules.capital.cost;
    return rule ? Math.max(0, evaluate(rule, bloc.values)) : 1;
}

// The rule of what the government collects of its revenue and taxes: the budget's (rules.json
// budget collection), by its authority, as with less of it more slips past; or its regime's own.
export const collectionRuleOf = (bloc, model) => ruleOf(bloc, model).collection ?? model.rules.budget.collection;

// The share of what its revenue and taxes come to that the government collects.
export function collectionOf(bloc, model) {
    const rule = collectionRuleOf(bloc, model);
    return rule ? Math.max(0, evaluate(rule, bloc.values)) : 1;
}

// The debt at which the government defaults: the rules' debtLimit, a share of the bloc's
// yearly output, so it grows and shrinks with the output, as a bigger economy carries a
// bigger debt.
export function debtLimitOf(bloc, model) {
    return model.rules.budget.debtLimit * (bloc.yearlyOutput ?? 0) * (bloc.values.output ?? 1);
}

// The turns left before the debt reaches its limit, and the government defaults, if the
// budget's balance stays as it is; null while it loses nothing.
export function turnsToDefault(bloc, model) {
    const { balance } = budgetOf(bloc, model);
    if (balance >= 0) return null;
    return Math.max(0, Math.ceil((debtLimitOf(bloc, model) + bloc.reserves) / -balance));
}

// The legitimacy and the popularity a bloc's government would have at once, with its coalition
// and its stances as they are in it.
export function supportOf(bloc, model) {
    return { legitimacy: legitimacyOf(bloc, model), popularity: popularityOf(bloc, model) };
}

// Debt: how far the reserves are below zero, as a share of the debt limit; all of it,
// with a debt and no limit.
function debtOf(bloc, model) {
    const limit = debtLimitOf(bloc, model);
    if (limit > 0) return clamp01(-bloc.reserves / limit);
    return bloc.reserves < 0 ? 1 : 0;
}

// One turn's money in a bloc, line by line, as Democracy 4's budget shows it: its own
// revenue (rules.json budget income, times the bloc's revenueScale), what each policy in
// force earns (a tax: a negative cost) or spends, its cost times the value of its scale
// key if it has one (a tax on the output brings more from a bigger one), and the
// interest on the debt (rules.json budget interest, the share of the debt it takes each
// turn). The revenue and the taxes come in as far as the government collects them
// (collectionOf). A policy not in force costs nothing. Returns { income, spending,
// balance, lines }, each line { key, amount } with key "revenue", a policy's id or
// "interest", and amount positive for income and negative for spending.
export function budgetOf(bloc, model) {
    const { budget } = model.rules;
    const { values } = bloc;
    const collection = collectionOf(bloc, model);
    const lines = [{ key: 'revenue', amount: evaluate(budget.income, values) * (bloc.revenueScale ?? 1) * collection }];
    model.policies.forEach(policy => {
        const level = values[policy.id];
        if (!level) return;
        const amount = -finite(policy.cost(level) * (policy.scale ? values[policy.scale] : 1));
        if (amount) lines.push({ key: policy.id, amount: amount > 0 ? amount * collection : amount });
    });
    const debt = Math.max(0, -bloc.reserves);
    if (debt > 0 && budget.interest) lines.push({ key: 'interest', amount: -debt * Math.max(0, evaluate(budget.interest, values)) });
    const income = lines.reduce((sum, line) => sum + Math.max(0, line.amount), 0);
    const spending = lines.reduce((sum, line) => sum - Math.min(0, line.amount), 0);
    return { income, spending, balance: income - spending, lines };
}

// The year and month a turn falls in; turn 0 is the start of the game.
export function turnDate(model, turnNumber) {
    const { start, turnMonths } = model.rules;
    const months = start.month - 1 + turnNumber * turnMonths;
    return { year: start.year + Math.floor(months / 12), month: months % 12 + 1 };
}

// An iggy's ideology toward an affy, from -1 (against) to 1 (for): its own leaning
// (iggys.json ideology), less a share of its leaning toward the opposite affy
// (rules.json ideology), shifted by how far that affy's support in the bloc is from
// the bloc's average, so every iggy takes some color from its society.
export function ideologyOf(bloc, model, iggyId, affy) {
    const { ideology } = model.iggyById.get(iggyId);
    const { blend, opposite } = model.rules.ideology;
    const against = model.opposites.get(affy);
    const mean = model.affys.reduce((sum, id) => sum + bloc.values[id], 0) / (model.affys.length || 1);
    const leaning = (ideology[affy] || 0) - opposite * (against ? ideology[against] || 0 : 0);
    return Math.max(-1, Math.min(1, leaning + blend * (bloc.values[affy] - mean)));
}

// What an affy's policy, at a level, pushes an iggy's approval by for its ideology
// alone (rules.json ideology): its leaning toward the affy, along the curve of what
// pleases it, or against it, along the one of what angers it.
function ideologyPush(bloc, model, iggyId, affy, level) {
    const { weight, pleases, angers } = model.rules.ideology;
    const leaning = ideologyOf(bloc, model, iggyId, affy);
    return weight * leaning * finite((leaning > 0 ? pleases : angers)(level));
}

// What a policy at a level pushes a stat by, or an iggy's approval: through its effects on
// it, and for an affy's policy, through the iggy's ideology.
export function policyPush(bloc, model, policyId, toKey, level) {
    const { affy } = model.policyById.get(policyId);
    const push = (model.outgoing.get(policyId) || [])
        .filter(effect => effect.toKey === toKey)
        .reduce((sum, effect) => sum + finite(effect.formula(level)), 0);
    return affy && model.iggyById.has(toKey) ? push + ideologyPush(bloc, model, toKey, affy, level) : push;
}

// The step of a policy that a level is in (rules.json laws steps), from 1 for the first; 0
// for a policy not in force. A government moves a policy as it likes within its step, and
// needs a law to bring it into another, or to end it (policyChangeCost).
export function stepOf(level, model) {
    return level > 0 ? model.rules.laws.steps.findIndex(top => level <= top) + 1 : 0;
}

// The level a law is weighed at: the far end of the step it would bring the policy into, its
// top on the way up and its foot on the way down, as the government could then go that far
// with no other law. So a law's vote is the same wherever in the step it would set the
// policy, and no law can be passed as a small one and made a big one later.
function weighedLevel(model, current, level) {
    const { steps } = model.rules.laws;
    const step = stepOf(level, model);
    if (!step) return 0;
    return level > current ? steps[step - 1] : steps[step - 2] ?? 0;
}

// The claim in force of a statute: how the iggy that holds it does.
export function claimOf(bloc, model, id) {
    return model.statuteById.get(id).claims.find(claim => bloc.values[claim.id] === 1);
}

// How many turns in a row a claim has been in force, as far back as the bloc's history of it
// goes (model.js memory): what a bloc starts with counts as held for all of it.
function turnsHeld(bloc, claimId) {
    const past = bloc.history[claimId] ?? [];
    let turns = 0;
    while (past.at(-1 - turns) === 1) turns += 1;
    return turns;
}

// What a claim still takes before a law can bring it in: { missing, turns, share }. Only the
// palace's take anything: a regime can be put to the vote once its iggy has held all else it
// claims for as many turns as the palace's hold. missing: how many of those statutes it does not
// hold; turns: how many more turns it has to hold them all, none once it is ready; and share:
// how far it has come, from 0 to 1, each of them counting by how long it has held it.
export function claimWait(bloc, model, claimId) {
    const { needs, statute } = model.claimById.get(claimId);
    const { hold } = model.statuteById.get(statute);
    const held = needs.map(id => Math.min(hold, turnsHeld(bloc, id)));
    return {
        missing: needs.filter(id => bloc.values[id] !== 1).length,
        turns: held.length ? hold - Math.min(...held) : 0,
        share: held.length ? held.reduce((sum, turns) => sum + turns, 0) / (hold * held.length) : 1
    };
}

// Whether a claim could be put to the vote now, but for the capital: one not in force, with no
// law on its statute on the way, and nothing left to wait for (claimWait).
function canPropose(bloc, model, claimId) {
    const { statute } = model.claimById.get(claimId);
    return bloc.values[claimId] !== 1 && !bloc.laws.some(({ key }) => key === statute) && !claimWait(bloc, model, claimId).turns;
}

// How far the policies a regime decrees would push an iggy's approval, from where they push it
// now; nothing for a claim to any other statute, which decrees none.
export function decreePush(bloc, model, claimId, iggyId) {
    return Object.entries(model.claimById.get(claimId).policies ?? {}).reduce((sum, [id, level]) => (
        sum + policyPush(bloc, model, id, iggyId, level) - policyPush(bloc, model, id, iggyId, bloc.values[id])
    ), 0);
}

// How far a law moving a policy to a level would push an iggy's approval, by its id, from
// where the policy pushes it now.
function policySwing(bloc, model, policyId, level) {
    const current = bloc.values[policyId];
    const weighed = weighedLevel(model, current, level);
    return id => policyPush(bloc, model, policyId, id, weighed) - policyPush(bloc, model, policyId, id, current);
}

// How far handing a statute over to a claim would push an iggy's approval, by its id: up for
// the one that gets it and down for the one that loses it; and for any of them, by what the
// one claim in place of the other would do to the stats that move its approval, as much of
// that as rules.json statutes lean says. So one that only stands by leans too, but more gently.
// For the palace, up for those the new regime gives more clout, and down for those the old one
// did; and for any of them, by what the policies it decrees would do to its approval.
function statuteSwing(bloc, model, statuteId, claimId) {
    const moved = new Map();
    const swayed = new Map();
    const add = (pushes, key, push) => pushes.set(key, (pushes.get(key) || 0) + push);
    [[claimId, 1], [claimOf(bloc, model, statuteId).id, -1]].forEach(([id, way]) => {
        (model.outgoing.get(id) || []).forEach(({ toKey, formula }) => add(moved, toKey, way * finite(formula(1))));
    });
    moved.forEach((push, key) => {
        if (!model.statById.has(key)) return;
        const now = bloc.values[key];
        (model.outgoing.get(key) || []).forEach(({ toKey, formula }) => add(swayed, toKey, finite(formula(now + push)) - finite(formula(now))));
    });
    return id => (moved.get(id) || 0) + model.rules.statutes.lean * (swayed.get(id) || 0) + decreePush(bloc, model, claimId, id);
}

// What a law would do for each iggy, by id: how far it would push the iggy's approval, as
// sharply as rules.json laws sensitivity says.
function gainsOf(bloc, model, key, to) {
    const swing = (model.statuteById.has(key) ? statuteSwing : policySwing)(bloc, model, key, to);
    return new Map(model.iggys.map(({ id }) => [id, swing(id) * model.rules.laws.sensitivity]));
}

// Puts a claim in force, in place on the bloc, and no other claim to its statute.
function handOver(bloc, { claims }, claimId) {
    claims.forEach(({ id }) => { bloc.values[id] = id === claimId ? 1 : 0; });
}

// Sets a policy's level, in place on the bloc, on turn turnNumber. Elections that come in where
// there were none count their terms from here on.
function setLevel(bloc, id, level, turnNumber) {
    if (id === ELECTIONS && level > 0 && !bloc.values[id]) bloc.electionsSince = turnNumber;
    bloc.values[id] = level;
}

// Puts a law in force, in place on the bloc, on turn turnNumber: its policy goes to its level,
// or its statute to its claim. With the palace, that is the bloc's new regime, which decrees
// the policies that come with it.
export function carryOut(bloc, model, { key, to }, turnNumber) {
    const statute = model.statuteById.get(key);
    if (!statute) {
        setLevel(bloc, key, to, turnNumber);
        return;
    }
    handOver(bloc, statute, to);
    if (key !== PALACE) return;
    bloc.lastRegime = bloc.regime;
    bloc.regime = to;
    Object.entries(model.regimeById.get(to).policies).forEach(([id, level]) => setLevel(bloc, id, level, turnNumber));
}

// The turns left to a bloc's next election on turn turnNumber: one ends every term, counted
// from the turn its elections came in; null for a bloc that holds none.
export function electionIn(bloc, model, turnNumber) {
    const { term } = model.rules.elections;
    return bloc.values[ELECTIONS] > 0 ? term - (turnNumber - bloc.electionsSince) % term : null;
}

// The share of the vote that wins an election, by how honest it is: that of the step its policy
// is in (rules.json elections needs); null for a bloc that holds none.
export function voteNeeded(bloc, model) {
    const step = stepOf(bloc.values[ELECTIONS], model);
    return step ? model.rules.elections.needs[step - 1] : null;
}

// The political capital an election won with a share of the vote brings (rules.json elections
// mandate): the more honest the vote, the more of it, and as many times that as the regime's
// rule says.
export function mandateOf(bloc, model, share) {
    return Math.max(0, finite(model.rules.elections.mandate(share))) * bloc.values[ELECTIONS] * ruleOf(bloc, model).mandate;
}

// What pushes each stat and iggy approval this turn, in the order of the model's nodes: every
// effect, read through its inertia; its drift; and for an iggy, being in the government or out of
// it, its ideology toward the policies in force, and what any law being debated would do for it.
function pushesOf(bloc, model) {
    const { values, history } = bloc;
    const { nodes } = model;
    const pushes = nodes.map(() => 0);
    const placeOf = key => nodes.findIndex(({ id }) => id === key);
    const inputs = [];
    for (const effect of model.effects) {
        const input = inputs[effect.input] ??= effect.inertia ? average(history[effect.fromKey], effect.inertia + 1) : values[effect.fromKey];
        if (!input && effect.restsAtZero) continue;
        // One on a part to play pushes the iggy that plays it, if any does (whoIs).
        const to = effect.to < 0 ? placeOf(whoIs(bloc, model, effect.toKey)) : effect.to;
        if (to >= 0) pushes[to] += finite(effect.formula(input));
    }
    const { inside, outside } = model.rules.government;
    nodes.forEach(({ id }, place) => {
        if (!model.iggyById.has(id)) return;
        pushes[place] += bloc.government.includes(id) ? inside : outside;
        pushes[place] += stanceOf(bloc, model, id)?.approval ?? 0;
        model.policies.forEach(policy => {
            const level = values[policy.id];
            if (policy.affy && level) pushes[place] += ideologyPush(bloc, model, id, policy.affy, level);
        });
    });
    bloc.laws.forEach(law => {
        gainsOf(bloc, model, law.key, law.to).forEach((gain, iggyId) => {
            pushes[placeOf(iggyId)] += model.rules.laws.debate * Math.max(-1, Math.min(1, gain));
        });
    });
    nodes.forEach(({ id }, place) => { pushes[place] += bloc.drift[id] || 0; });
    return pushes;
}

// The share of the bloc's people no affy has won over (the derived key neutrality): all
// that the affys' support leaves of them.
const undecidedOf = (values, model) => clamp01(1 - model.affys.reduce((sum, id) => sum + values[id], 0));

// Where each stat and iggy approval heads this turn, by id: its base plus every push, from 0
// to 1. The affys have one people to share: each wins over the undecided while there are
// any, and once together they would win more people than there are, each heads for its part
// of them all, so from there on one grows only at the others' expense.
function targetsOf(bloc, model) {
    const pushes = pushesOf(bloc, model);
    const targets = new Map(model.nodes.map(({ id }, place) => [id, clamp01(bloc.bases[id] + pushes[place])]));
    const won = model.affys.reduce((sum, id) => sum + targets.get(id), 0);
    if (won > 1) model.affys.forEach(id => targets.set(id, targets.get(id) / won));
    return targets;
}

// The chance an iggy revolts this turn: nothing while its approval stays at or above
// the rules' threshold, then growing with how far below it the approval has fallen,
// times the iggy's share of all clout, through the rules' revolt formula. A marginal
// iggy cannot revolt.
export function revoltChance(bloc, model, iggyId) {
    const { below, chance } = model.rules.revolt;
    if (!below || bloc.values[iggyId] >= below) return 0;
    const anger = (below - bloc.values[iggyId]) / below;
    const share = cloutShares(bloc, model).get(iggyId) || 0;
    return cloutTier(share, model) === 'marginal' ? 0 : clamp01(finite(chance(share * anger)));
}

// The goals of a game with the bloc (blocs.json goals), the easiest first, and how each stands:
// { goal, held, won, met }, with held the turns in a row that all it takes has held, won the turn it
// was won, null until then, and met whether each of its conditions holds now.
export function goalsOf(bloc, model) {
    return model.goals.filter(({ id }) => bloc.goals?.[id]).map(goal => ({
        goal, ...bloc.goals[goal.id], met: goal.when.map(condition => holds(condition, bloc.values))
    }));
}

// Counts the turn toward the bloc's goals, in place on it: one more for each whose conditions all
// hold, which is won once that makes as many in a row as the rules say, and stays won, whatever
// comes after; and none for any other, which starts over. Returns the ids of those won by it.
function countGoals(bloc, model, turnNumber) {
    return goalsOf(bloc, model).filter(({ goal, won, met }) => {
        if (won !== null) return false;
        const stands = bloc.goals[goal.id];
        stands.held = met.every(Boolean) ? stands.held + 1 : 0;
        if (stands.held < model.rules.goals.hold) return false;
        stands.won = turnNumber;
        return true;
    }).map(({ goal }) => goal.id);
}

// A coalition for a bloc whose profile names none: the iggys that are not marginal, by
// clout, biggest first, until the coalition holds the share of all clout that the rules
// call a majority. Ids come back in the model's order.
function formGovernment(bloc, model) {
    const shares = cloutShares(bloc, model);
    const ranked = [...shares]
        .filter(([, share]) => cloutTier(share, model) !== 'marginal')
        .sort((a, b) => b[1] - a[1]);
    const chosen = new Set();
    let held = 0;
    ranked.forEach(([id, share]) => {
        if (chosen.size && held >= model.rules.government.majority) return;
        chosen.add(id);
        held += share;
    });
    return model.iggys.map(iggy => iggy.id).filter(id => chosen.has(id));
}

// Size and fragmentation (model.js MEASURES) of every top-level bloc in the bloc tree,
// by tag, with its output as the tree gives it (value), in its market's currency.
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
        size: bloc.output > 0 && high > low ? (Math.log(bloc.output) - low) / (high - low) : 0.5,
        fragmentation: bloc.fragmentation,
        value: bloc.output
    }]));
}

// A bloc as its profile describes it, on top of the shared rules, before startBloc() sets it
// going: its stats, its policies, its coalition, its iggys' approval and its political
// capital. Each comes from the first of these that sets it: the profile; for a policy, the
// bloc's regime, then the policies of its leading affys; for a stat, what the bloc's data
// measures (rules.json derive), with more support for its leading affys; for an iggy's
// approval, being in the government or out of it; and last the shared default.
function foundBloc(profile, model, measure) {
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
    // A leading affy has more support, the first one most.
    leanings.forEach((affy, index) => {
        if (index < rules.leanings.length && model.affys.includes(affy)) {
            values[affy] = clamp01(values[affy] + rules.leanings[index]);
        }
    });

    model.policies.forEach(policy => { values[policy.id] = policy.level; });
    // The policies of a leading affy are in force, the first one's furthest.
    leanings.forEach((affy, index) => {
        if (index >= rules.leaningPolicies.length) return;
        (model.affyPolicies.get(affy) || []).forEach(policy => {
            values[policy.id] = rules.leaningPolicies[index];
        });
    });
    Object.assign(values, regime.policies, profile.policies);

    const bloc = {
        regime: profile.regime,
        lastRegime: null,
        // Its terms count from a whole one before its first election, where its profile dates that.
        electionsSince: profile.firstElection ? profile.firstElection - rules.elections.term : 0,
        government: [],
        values,
        bases: {},
        drift: {},
        history: {},
        laws: [],
        stances: {},
        capital: profile.capital ?? rules.capital.start,
        // Worked out with the budget, as it starts.
        reserves: 0,
        yearlyOutput: 0,
        revenueScale: 1,
        moneyScale: 1
    };
    model.nodes.forEach(node => { bloc.drift[node.id] = 0; });
    Object.entries(profile.start || {}).forEach(([key, value]) => {
        if (model.kinds.get(key) === 'stat') values[key] = value;
    });
    values.neutrality = undecidedOf(values, model);

    // The coalition needs the clout of the iggys, which only needs the stats.
    model.iggys.forEach(iggy => { values[iggy.id] = iggy.start; });
    const named = new Set(profile.government || []);
    bloc.government = named.size ? model.iggys.map(iggy => iggy.id).filter(id => named.has(id)) : formGovernment(bloc, model);
    // Iggys in government start out happier than those outside, unless the profile says otherwise.
    const { inside, outside } = rules.government;
    model.iggys.forEach(iggy => {
        const start = profile.start?.[iggy.id];
        values[iggy.id] = start ?? clamp01(iggy.start + (bloc.government.includes(iggy.id) ? inside : outside));
    });
    return bloc;
}

// How much each iggy counts in a vote, by id: its share of all the weight, which is its
// clout, and more of it if it is in the government.
function voteWeights(bloc, model) {
    const { weight } = model.rules.government;
    const weights = [...cloutShares(bloc, model)].map(([id, share]) => [id, share * (bloc.government.includes(id) ? weight : 1)]);
    const total = weights.reduce((sum, [, share]) => sum + share, 0) || 1;
    return new Map(weights.map(([id, share]) => [id, share / total]));
}

// What each iggy usually weighs in a vote, by id: the mean over the blocs.
function usualWeights(blocs, model) {
    const weights = blocs.map(bloc => voteWeights(bloc, model));
    return new Map(model.iggys.map(({ id }) => [id, weights.reduce((sum, shares) => sum + shares.get(id), 0) / weights.length]));
}

// The claim a statute starts with in a bloc: the one its profile names, as it does its regime,
// or else that of the iggy that stands out the most there: by its weight in the bloc's votes,
// and as much by how that compares with what it usually weighs, so one that is strong for its
// kind can come before a heavier one that is weak for its own.
function firstClaim(statute, profile, weights, usual) {
    const standsOut = ({ iggy }) => weights.get(iggy) / Math.sqrt(usual.get(iggy) || 1);
    return statute.claims.find(({ id }) => id === profile.regime || id === profile.statutes?.[statute.id])
        ?? statute.claims.reduce((first, claim) => (standsOut(claim) > standsOut(first) ? claim : first));
}

// Sets a founded bloc going, in place: who holds its statutes, its money, the situations it
// starts in, and where all of it rests. Its reserves, or its debt, are its profile's, or else
// the rules' default. usual: what each iggy usually weighs in a vote (usualWeights).
function startBloc(bloc, profile, model, measure, usual) {
    const { rules } = model;
    const { values } = bloc;
    const weights = voteWeights(bloc, model);
    model.statutes.forEach(statute => handOver(bloc, statute, firstClaim(statute, profile, weights, usual).id));

    // The output is measured against where it starts. The reserves, or the debt, are a
    // share of the yearly output, and so is the debt limit, so the debt starts at the same
    // share of its limit in a bloc of any size.
    values.output = 1;
    const reservesShare = profile.reserves ?? rules.budget.reserves;
    const debtShare = Math.max(0, -reservesShare);
    values.debt = clamp01(debtShare / rules.budget.debtLimit);
    values.popularity = popularityOf(bloc, model);
    values.legitimacy = legitimacyOf(bloc, model);
    // The revenue is scaled so that the budget starts at the rules' balance before the
    // interest on any debt, whatever the economy and the policies the bloc starts with;
    // never below none, so a bloc whose taxes alone pass that balance starts above it. The
    // interest comes on top: a bloc in debt starts in deficit, the deeper the debt, the
    // deeper the deficit, and pays it off only as its government finds the money.
    if (rules.budget.balance !== null) {
        // Without reserves yet, the budget has no interest line.
        const { lines, balance } = budgetOf(bloc, model);
        const revenue = lines[0].amount;
        if (revenue > 0) bloc.revenueScale = Math.max(0, (rules.budget.balance - (balance - revenue)) / revenue);
    }
    // Every bloc's budget is measured against its output: a turn's output at the start is
    // the rules' budget output in units, whatever the bloc's size, so a policy costs every
    // bloc the same share of its output, and a unit is worth that share of its market
    // value, a year of which the bloc tree gives (measure.value).
    bloc.yearlyOutput = rules.budget.output * 12 / rules.turnMonths;
    bloc.reserves = reservesShare * bloc.yearlyOutput;
    values.debt = debtOf(bloc, model);
    if (measure?.value > 0) bloc.moneyScale = measure.value / bloc.yearlyOutput;
    // The bloc starts in every situation whose key has reached its line, so its lore can
    // put it in a crisis from the first turn; what that does is already felt (below).
    const marginal = marginalIggys(bloc, model);
    model.situations.forEach(situation => {
        values[situation.id] = begins(situation, finite(values[situation.key]), marginal) ? 1 : 0;
    });
    // No event has happened yet, and no dilemma waits; the start counts as the last event,
    // so the first comes no sooner than the rules' gap.
    model.fades.forEach((lasts, key) => { values[key] = 0; });
    bloc.dilemma = null;
    bloc.events = {};
    bloc.lastEvent = 0;
    bloc.goals = Object.fromEntries(profile.goals.map(({ id }) => [id, { held: 0, won: null }]));
    // The past is taken to be the present, so what is in force at the start is already
    // fully felt.
    model.memory.forEach((length, key) => { bloc.history[key] = new Array(length).fill(values[key]); });
    // Every stat and iggy approval rests where it starts, given everything that pushes it,
    // and the output starts flat.
    const pushes = pushesOf(bloc, model);
    model.nodes.forEach(({ id }, place) => { bloc.bases[id] = values[id] - pushes[place]; });
    bloc.outputLevel = 1;
    bloc.levelBase = rules.output.level ? evaluate(rules.output.level, values) : 0;
}

// The least a bloc's output heads for, as a share of its start, however low its economy.
const MIN_OUTPUT_TARGET = 0.1;

// Where a bloc's output heads, as a share of its output when the game started: one, and
// what the rules' output level gives from its values now (its economy), less what it gave
// at the start, so every bloc's output starts at rest, and rises or falls only as its
// economy does.
export function outputTargetOf(bloc, model) {
    const rule = model.rules.output.level;
    return rule ? Math.max(MIN_OUTPUT_TARGET, 1 + evaluate(rule, bloc.values) - (bloc.levelBase ?? 0)) : 1;
}

// How much the bloc's output's trend grows in a turn, as a share of it: the rules' output
// speed of the way to its target (in log terms, so a rise and a fall of the same factor
// take as long), shrinking as it nears it.
export function growthOf(bloc, model) {
    const target = outputTargetOf(bloc, model);
    const level = bloc.outputLevel ?? 1;
    return level > 0 ? (target / level) ** model.rules.output.speed - 1 : 0;
}

// A new game with the bloc blocKey, from a seed for its random numbers. Throws for a bloc
// with no profile.
export function createWorld(model, blocTree, seed = 0, blocKey = model.rules.playerBloc) {
    const bloc = startingBlocs(model, blocTree).get(blocKey);
    if (!bloc) throw new Error(`No bloc profile has the key "${blocKey}"`);
    return {
        turn: 0,
        rngState: createRng(seed).state(),
        blocKey,
        bloc,
        news: [],
        over: null
    };
}

// Every bloc with a profile as a game with it would start, by key, in the model's order:
// what the player chooses from, and what the other blocs show while one is played.
export function startingBlocs(model, blocTree) {
    const measures = measureBlocs(blocTree);
    const blocs = new Map(model.blocs.map(profile => [profile.blocKey, foundBloc(profile, model, measures.get(profile.blocKey))]));
    const usual = usualWeights([...blocs.values()], model);
    model.blocs.forEach(profile => startBloc(blocs.get(profile.blocKey), profile, model, measures.get(profile.blocKey), usual));
    return blocs;
}

// The vote on a law, as it would go now: a policy's to a level, or a statute's to a claim (key
// and to, as in the bloc's laws). { support, votes }, with support the share of the weight
// that is for it, from 0 (none) to 1 (all), and votes one for each iggy with clout enough to
// have one (marginalIggys), { id, weight, stance }. weight is its share of all their weight
// (voteWeights). stance is how it stands, from 0 (against) to 1 (for): from its approval of the
// government, as far either way as the law would do it good or harm (gainsOf). So a government
// its iggys trust passes more, and an iggy that does not trust it only backs what it gains by.
// Under a regime whose coalition votes as one, all of it stands as its partner with the most
// weight does.
export function lawVote(bloc, model, key, to) {
    const marginal = marginalIggys(bloc, model);
    const voters = [...voteWeights(bloc, model)].filter(([id]) => !marginal.has(id));
    const total = voters.reduce((sum, [, weight]) => sum + weight, 0) || 1;
    const gains = gainsOf(bloc, model, key, to);
    const votes = voters.map(([id, weight]) => ({ id, weight: weight / total, stance: clamp01(bloc.values[id] + gains.get(id)) }));
    const partners = ruleOf(bloc, model).asOne ? votes.filter(({ id }) => bloc.government.includes(id)) : [];
    if (partners.length) {
        const { stance } = partners.reduce((lead, vote) => (vote.weight > lead.weight ? vote : lead));
        partners.forEach(vote => { vote.stance = stance; });
    }
    return { support: votes.reduce((sum, { weight, stance }) => sum + weight * stance, 0), votes };
}

// Whether the bloc's regime forbids moving a policy to a level, as it lets it go no further, or
// no lower.
function isBanned(bloc, model, id, level) {
    const { bans, keeps } = ruleOf(bloc, model);
    return (level > bloc.values[id] && bans.includes(id)) || (level < bloc.values[id] && keeps.includes(id));
}

// The chance a law passes now: its support (lawVote) through the rules' pass formula, times
// the government's legitimacy through theirs. None for what the regime forbids; and under one
// that leaves nothing to luck, all or nothing, by whether it has half the vote behind it.
export function lawPassChance(bloc, model, key, to) {
    if (isBanned(bloc, model, key, to)) return 0;
    const { support } = lawVote(bloc, model, key, to);
    if (ruleOf(bloc, model).certain) return support >= 0.5 ? 1 : 0;
    const { pass, legitimacy } = model.rules.laws;
    return clamp01(finite(pass(support)) * finite(legitimacy(bloc.values.legitimacy)));
}

// Whether moving a policy into another of its steps takes a law: unless it takes no turns, or
// an order is enough for it under the bloc's regime.
export function takesLaw(bloc, model, id) {
    return model.policyById.get(id).turns > 0 && !ruleOf(bloc, model).orders.includes(id);
}

// The turns a law on a policy or a statute takes to come to its vote, as many times its own as
// the bloc's regime says.
export function lawTurnsOf(bloc, model, key) {
    const { turns } = model.policyById.get(key) ?? model.statuteById.get(key);
    return Math.round(turns * ruleOf(bloc, model).laws.turns);
}

// What moving a policy to a level costs: { capital, law, banned }. Within its step (stepOf),
// it costs its capital in proportion to the move, and is immediate. Into another step, it is a
// law (law: true), which takes its turns (lawTurnsOf) and can fail, unless it takes none
// (takesLaw), and costs no less than a step's share of its capital for every step it moves;
// bringing it in (from 0) or ending it (to 0) costs all of it. Authority scales every cost
// (costFactorOf), and the regime, those of laws. banned: whether the regime forbids it.
export function policyChangeCost(bloc, model, id, level) {
    const policy = model.policyById.get(id);
    const current = bloc.values[id];
    const moved = Math.abs(stepOf(level, model) - stepOf(current, model));
    const share = (current === 0) !== (level === 0)
        ? 1
        : Math.max(Math.abs(level - current), moved / model.rules.laws.steps.length);
    const law = moved > 0 && takesLaw(bloc, model, id);
    return {
        capital: policy.capital * share * costFactorOf(bloc, model) * (law ? ruleOf(bloc, model).laws.capital : 1),
        law,
        banned: isBanned(bloc, model, id, level)
    };
}

// What handing a statute over costs: its capital (rules.json statutes, or the palace's own), the
// same for any of its claims, scaled by authority (costFactorOf), and by the regime, as it
// always takes a law.
export function statuteChangeCost(bloc, model, id) {
    return model.statuteById.get(id).capital * costFactorOf(bloc, model) * ruleOf(bloc, model).laws.capital;
}

// What a new coalition of ids costs: the rules' government capital for each iggy that
// joins or leaves, scaled by authority (costFactorOf).
export function governmentChangeCost(bloc, model, ids) {
    const wanted = new Set(ids);
    const moves = [...wanted].filter(id => !bloc.government.includes(id)).length
        + bloc.government.filter(id => !wanted.has(id)).length;
    return moves * model.rules.government.capital * costFactorOf(bloc, model);
}

// A policy move: set a policy's level, from 0 (not in force) to 1. Returns { world,
// error }: error is null when it worked, or else says why not, and the world comes back
// unchanged:
//   over      the government has fallen
//   unknown   no policy has that id
//   level     the level is not a number
//   pending   a law for that policy is already on its way
//   banned    the bloc's regime forbids it
//   capital   not enough political capital
export function setPolicy(world, model, id, level) {
    if (world.over) return { world, error: 'over' };
    const { bloc } = world;
    if (!model.policyById.has(id)) return { world, error: 'unknown' };
    if (typeof level !== 'number' || Number.isNaN(level)) return { world, error: 'level' };
    if (bloc.laws.some(law => law.key === id)) return { world, error: 'pending' };
    const target = clamp01(level);
    if (target === bloc.values[id]) return { world, error: null };
    const cost = policyChangeCost(bloc, model, id, target);
    if (cost.banned) return { world, error: 'banned' };
    if (cost.capital > bloc.capital) return { world, error: 'capital' };

    const next = copyOf(world);
    const nextBloc = next.bloc;
    nextBloc.capital -= cost.capital;
    if (cost.law) nextBloc.laws.push({ key: id, to: target, turnsLeft: lawTurnsOf(bloc, model, id) });
    else setLevel(nextBloc, id, target, world.turn);
    return { world: next, error: null };
}

// A statute move: a law to hand the statute id over to another of its claims, which takes its
// turns, and can fail. Errors as setPolicy(), with 'unknown' for what is no claim to it, and
// 'waiting' for a regime whose iggy has yet to hold all else it claims for long enough
// (claimWait).
export function setStatute(world, model, id, claimId) {
    if (world.over) return { world, error: 'over' };
    const { bloc } = world;
    const statute = model.statuteById.get(id);
    if (!statute?.claims.some(claim => claim.id === claimId)) return { world, error: 'unknown' };
    if (bloc.laws.some(law => law.key === id)) return { world, error: 'pending' };
    if (claimOf(bloc, model, id).id === claimId) return { world, error: null };
    if (claimWait(bloc, model, claimId).turns) return { world, error: 'waiting' };
    const cost = statuteChangeCost(bloc, model, id);
    if (cost > bloc.capital) return { world, error: 'capital' };

    const next = copyOf(world);
    next.bloc.capital -= cost;
    next.bloc.laws.push({ key: id, to: claimId, turnsLeft: lawTurnsOf(bloc, model, id) });
    return { world: next, error: null };
}

// A coalition move: the iggys in the government become ids. Errors as setPolicy(),
// plus 'iggys' for an empty list or an unknown iggy, and 'marginal' for an iggy that
// would join with too little clout to govern.
export function setGovernment(world, model, ids) {
    if (world.over) return { world, error: 'over' };
    const { bloc } = world;
    const wanted = new Set(ids);
    if (!wanted.size || [...wanted].some(id => !model.iggyById.has(id))) return { world, error: 'iggys' };
    const shares = cloutShares(bloc, model);
    const joining = [...wanted].filter(id => !bloc.government.includes(id));
    if (joining.some(id => cloutTier(shares.get(id) || 0, model) === 'marginal')) return { world, error: 'marginal' };
    const cost = governmentChangeCost(bloc, model, ids);
    if (!cost) return { world, error: null };
    if (cost > bloc.capital) return { world, error: 'capital' };

    const next = copyOf(world);
    const nextBloc = next.bloc;
    nextBloc.capital -= cost;
    nextBloc.government = model.iggys.map(iggy => iggy.id).filter(id => wanted.has(id));
    // A government does not suppress its own partners.
    nextBloc.government.forEach(id => {
        if (nextBloc.stances[id] === 'suppress') delete nextBloc.stances[id];
    });
    // The new coalition's legitimacy shows at once, and the popularity with the clout of a
    // partner no longer suppressed; approval follows over the turns.
    Object.assign(nextBloc.values, supportOf(nextBloc, model));
    return { world: next, error: null };
}

// A stance move (Victoria 3's bolster and suppress): the government bolsters an iggy
// (stance "bolster"), suppresses it ("suppress"), or leaves it be (null). A stance costs
// nothing to take up, but takes its upkeep in political capital every turn
// (rules.json stances). Errors as setPolicy(), plus 'iggys' for an unknown iggy,
// 'stance' for an unknown stance, 'coalition' to suppress an iggy in the coalition, and
// 'capital' when the capital would not cover a turn of the upkeep.
export function setStance(world, model, iggyId, stance) {
    if (world.over) return { world, error: 'over' };
    const { bloc } = world;
    if (!model.iggyById.has(iggyId)) return { world, error: 'iggys' };
    if (stance !== null && !model.rules.stances[stance]) return { world, error: 'stance' };
    if ((bloc.stances[iggyId] ?? null) === stance) return { world, error: null };
    if (stance === 'suppress' && bloc.government.includes(iggyId)) return { world, error: 'coalition' };
    if (stance && bloc.capital < capitalUpkeepOf(bloc, model) - (stanceOf(bloc, model, iggyId)?.upkeep ?? 0) + model.rules.stances[stance].upkeep) {
        return { world, error: 'capital' };
    }

    const next = copyOf(world);
    if (stance) next.bloc.stances[iggyId] = stance;
    else delete next.bloc.stances[iggyId];
    // The new stance's clout shows at once; approval follows over the turns.
    Object.assign(next.bloc.values, supportOf(next.bloc, model));
    return { world: next, error: null };
}

// The options a dilemma leaves a bloc's government: the ones that are always there; of those
// with a claim to a statute (model.js), the one in force's, its holder's own way out; and of
// those that propose one, the ones whose claim can still come to a vote.
export function optionsFor(bloc, model, event) {
    return event.options.filter(({ claim, proposes }) => (!claim || bloc.values[claim] === 1) && (!proposes || canPropose(bloc, model, proposes)));
}

// A dilemma's answer: the government chooses one of the options of the dilemma waiting
// (bloc.dilemma, optionsFor), whose money and capital come at once and whose effects push
// from the next turn on, fading over its turns. A cost in capital must be covered. Reported
// among the last turn's news (choice), as it stands until the next one. Errors as
// setPolicy(), plus 'none' with no dilemma waiting and 'unknown' for no option it leaves.
export function choose(world, model, choiceId) {
    if (world.over) return { world, error: 'over' };
    const event = model.eventById.get(world.bloc.dilemma);
    if (!event) return { world, error: 'none' };
    const option = optionsFor(world.bloc, model, event).find(entry => entry.id === choiceId);
    if (!option) return { world, error: 'unknown' };
    if (option.capital < 0 && -option.capital > world.bloc.capital) return { world, error: 'capital' };

    const next = copyOf(world);
    takeChoice(next.bloc, model, option);
    next.news.push({ type: 'choice', key: option.id, event: event.id });
    return { world: next, error: null };
}

// The bloc's turn, in place on the world's copy. A dilemma still waiting takes its default
// option first, as a government that does not decide lets things take their course. Then
// its output moves, as the market moved it, or without one, by its growth; the laws whose
// turns are up pass or fail; every stat and iggy approval moves toward where its pushes
// take it; and the money (which the output brings in), the partners who no longer have the
// clout to stay in the coalition, the situations, the fading of what events did and the
// capital follow. Then come the ways the government can fall, each of
// which ends the game: a default, an election lost, a revolt and a revolution, a
// situation that overthrows it. For a government still standing, the turn counts toward its goals,
// and it may meet an event last.
function playTurn(world, model, rng, market) {
    const { rules } = model;
    const { bloc } = world;
    const { values, history } = bloc;
    const report = (type, fields = {}) => world.news.push({ type, ...fields });
    const fall = (kind, reason) => {
        world.over = { kind, reason, turn: world.turn + 1 };
    };

    // An undecided dilemma takes its default option (model.js fallback).
    const waiting = model.eventById.get(bloc.dilemma);
    const fallback = waiting?.options.find(option => option.id === waiting.fallback);
    if (fallback) {
        takeChoice(bloc, model, fallback);
        report('choice', { key: fallback.id, event: waiting.id, ignored: true });
    } else {
        bloc.dilemma = null;
    }

    // The trend moves on, as the market moved it (setGrowth in simulation.js); the output
    // is what the market made of it, links and all, or without one, the trend itself.
    bloc.outputLevel *= 1 + growthOf(bloc, model);
    const measured = market?.output;
    values.output = Number.isFinite(measured) && measured > 0 ? measured : bloc.outputLevel;

    // Laws whose turns are up pass or fail, with the chance their support gives them.
    const enacted = [];
    bloc.laws = bloc.laws.filter(law => {
        law.turnsLeft -= 1;
        if (law.turnsLeft > 0) return true;
        const { key, to } = law;
        const passed = rng.next() < lawPassChance(bloc, model, key, to);
        if (passed) {
            carryOut(bloc, model, law, world.turn + 1);
            enacted.push(key);
        }
        report(passed ? 'law-passed' : 'law-failed', { key, to });
        return false;
    });

    // Remember the values the turn starts from, for the effects that read with inertia, and to
    // tell how long each claim has been in force. An iggy that has now held all else it claims
    // for long enough can have its regime put to the vote (claimWait).
    const outOfReach = model.regimes.filter(({ id }) => id !== bloc.regime && claimWait(bloc, model, id)?.turns);
    for (const key in history) {
        history[key].push(values[key]);
        if (history[key].length > (model.memory.get(key) ?? 0)) history[key].shift();
    }
    outOfReach.filter(({ id }) => !claimWait(bloc, model, id).turns).forEach(({ id }) => report('regime-in-reach', { key: id }));

    // Drift: a small random push on every stat and iggy approval that fades turn by
    // turn, so that no bloc ever stands quite still and a mood can last for years.
    const { volatility, decay } = rules.drift;
    model.nodes.forEach(node => {
        const size = node.volatility ?? volatility;
        bloc.drift[node.id] = bloc.drift[node.id] * decay + (rng.next() * 2 - 1) * size;
    });

    // Creep: a stat's resting point can move a little every turn on its own (stats.json
    // creep): the climate wears the land down and drives people out, the corporations'
    // grip tightens, the members drift apart, what was rebuilt wears out. Left alone, a
    // bloc slides; holding it takes policies, and so money and political capital.
    model.stats.forEach(stat => {
        if (stat.creep) bloc.bases[stat.id] += stat.creep;
    });

    // Each stat and iggy approval moves toward its target (targetsOf) by its speed: the
    // share of the gap it closes per turn. The affys all have the same one, so their
    // shares of the people never add up to more than all of them.
    const targets = targetsOf(bloc, model);
    model.nodes.forEach(node => {
        values[node.id] += (targets.get(node.id) - values[node.id]) * node.speed;
    });
    values.neutrality = undecidedOf(values, model);

    bloc.reserves += budgetOf(bloc, model).balance;
    values.debt = debtOf(bloc, model);
    // A partner left with too little clout for any say leaves the coalition, at no cost in
    // capital; but a government needs one, so the one with the most clout always stays.
    const marginal = marginalIggys(bloc, model);
    const shares = cloutShares(bloc, model);
    const strongest = bloc.government.reduce((lead, id) => (shares.get(id) > shares.get(lead) ? id : lead), bloc.government[0]);
    bloc.government = bloc.government.filter(id => {
        if (id === strongest || !marginal.has(id)) return true;
        report('partner-left', { key: id });
        return false;
    });
    values.popularity = popularityOf(bloc, model);
    values.legitimacy = legitimacyOf(bloc, model);
    // A situation begins once its key reaches its line, and ends once the key is back past
    // its end; the next turn's effects read it.
    model.situations.forEach(situation => {
        const level = finite(values[situation.key]);
        if (values[situation.id] !== 1 && begins(situation, level, marginal)) {
            values[situation.id] = 1;
            report('situation-started', { key: situation.id });
        } else if (values[situation.id] === 1 && ends(situation, level, marginal)) {
            values[situation.id] = 0;
            report('situation-ended', { key: situation.id });
        }
    });
    // What the events and the options chosen did has pushed this turn, and fades a step.
    fadeEvents(bloc, model);
    // The capital takes its income, less the stances' upkeep and the share of it that wanes
    // (capitalChangeOf), so it settles where its income and the waning meet rather than at
    // a fixed limit; when it cannot pay the upkeep, the government lets every stance go.
    const capital = bloc.capital + capitalChangeOf(bloc, model);
    if (capital < 0 && Object.keys(bloc.stances).length) {
        bloc.stances = {};
        report('stances-lapsed');
        values.popularity = popularityOf(bloc, model);
        values.legitimacy = legitimacyOf(bloc, model);
        bloc.capital = Math.max(0, bloc.capital + capitalChangeOf(bloc, model));
    } else {
        bloc.capital = Math.max(0, capital);
    }

    // A default: once the debt reaches its limit (debtLimitOf), the government has no
    // credit left, and falls.
    if (bloc.reserves < 0 && -bloc.reserves >= debtLimitOf(bloc, model)) {
        report('default');
        return fall('default', 'debt');
    }

    // Elections, in a bloc that holds them: popularity is the vote. Below what a win takes
    // (voteNeeded), the government is out; otherwise it has its mandate (mandateOf).
    if (electionIn(bloc, model, world.turn) === 1) {
        const share = values.popularity;
        if (share < voteNeeded(bloc, model)) {
            report('election-lost', { share });
            return fall('election', 'election');
        }
        const capital = mandateOf(bloc, model, share);
        bloc.capital += capital;
        report('election-won', { share, capital });
    }

    // Revolts: an angry iggy with clout can bring the government down; the first one
    // whose chance hits does.
    for (const iggy of model.iggys) {
        if (rng.next() >= revoltChance(bloc, model, iggy.id)) continue;
        report('revolt', { key: iggy.id });
        return fall('revolt', iggy.id);
    }

    // Revolutions: a situation with a revolution can overthrow the government while it
    // lasts (revolutionChance), as an affy's zealots can; the first whose chance hits does.
    for (const situation of model.situations) {
        const chance = revolutionChance(bloc, situation);
        if (!chance || rng.next() >= chance) continue;
        report('revolution', { key: situation.id });
        return fall('revolution', situation.id);
    }

    countGoals(bloc, model, world.turn + 1).forEach(key => report('goal-won', { key }));

    // Events: at most one a turn, the one that follows a statute handed over this turn, or else
    // each at its chance (rollEvent). What it does sets off at once, and a dilemma waits for the
    // government's choice (choose) until the next turn.
    const event = model.events.find(({ follows }) => enacted.includes(follows)) ?? rollEvent(world, model, rng);
    if (event) {
        setOff(bloc, model, event);
        bloc.events[event.id] = world.turn + 1;
        bloc.lastEvent = world.turn + 1;
        if (event.options.length) bloc.dilemma = event.id;
        report('event', { key: event.id });
    }
}

// A random sequence with no luck in it: every roll lands in the middle, so nothing is added
// to the drift, a law passes if it is likelier to than not, and the government falls to
// nothing unlikely.
const EVEN_LUCK = { next: () => 0.5 };

// The model for a look ahead (forecast), where no new event comes, without all that can do nothing
// on the way, as every turn goes over the rest: the events, what an event or an option did once it has
// faded, and the goals of the other blocs. The default option of a dilemma that waits stays, as the
// first turn takes it.
function quietModel(model, { dilemma, values, goals }) {
    const next = model.eventById.get(dilemma)?.fallback;
    const isSpent = key => model.fades.has(key) && key !== next && values[key] === 0;
    return {
        ...model,
        events: [],
        fades: new Map([...model.fades].filter(([key]) => !isSpent(key))),
        effects: model.effects.filter(({ fromKey }) => !isSpent(fromKey)),
        goals: model.goals.filter(({ id }) => goals?.[id])
    };
}

// The world so many turns on, if the government made no move, luck were even (EVEN_LUCK) and
// no new event came: where the bloc is heading as things stand, with all that its stats do to
// each other on the way. Its output stays as far from its trend as the market has it now. A
// fall on the way, such as a lost election, stops it there. Its news is all that would happen
// on the way, each item with the turn it would come on.
export function forecast(world, model, turns) {
    const ahead = copyOf(world);
    const quiet = quietModel(model, ahead.bloc);
    const news = [];
    for (let i = 0; i < turns && !ahead.over; i++) {
        const { bloc } = ahead;
        ahead.news = [];
        playTurn(ahead, quiet, EVEN_LUCK, { output: bloc.values.output * (1 + growthOf(bloc, model)) });
        ahead.turn += 1;
        news.push(...ahead.news.map(item => ({ ...item, turn: ahead.turn })));
    }
    ahead.news = news;
    return ahead;
}

// The bloc's next turn. rng is the game's random sequence (rng.js), advanced by every
// chance the turn rolls. market, on the page: { output }, the bloc's output as the market
// moved it this turn, as a share of its output when the game started; without it, the
// output is its trend alone (growthOf). Once the government has fallen, nothing moves.
export function turn(world, model, rng, market = null) {
    if (world.over) return world;
    const next = copyOf(world);
    next.news = [];
    playTurn(next, model, rng, market);
    next.turn += 1;
    next.rngState = rng.state();
    return next;
}

