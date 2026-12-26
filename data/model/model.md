# Game model

The files in this folder are the political model that `src/engine` plays one turn at a time (`docs/plan-grand-strategy.md`). As in Democracy 4, a game is one bloc, the one the player chose: any bloc with a profile in `blocs.json`. The page plays it from the turn key (`src/js/game.js`): the player governs from the government window (`src/js/government.js`), answers dilemmas in the event window (`src/js/events.js`), and every bloc's numbers are on the data side of its POI popup (`src/js/factsheet.js`): the bloc played as it stands, any other as a game with it would start, with the key that chooses it. `tools/validate.mjs` checks the files, and `node tools/sim.mjs` plays them without the page and prints a table, for balancing (`--all` plays every bloc in turn).

## Victoria 3 and Democracy 4, in this setting

The model mixes Victoria 3's internal politics with Democracy 4's play, adapted to the world after the Great Mistake.

- From Democracy 4: one country, chosen at the start; policies as levels with a cost per turn, whose effects level off or build up along the way; a budget of taxes and spending, with interest on the debt and a default at its limit; stats linked by effects with inertia; iggys (interest groups) whose clout follows the stats, like voter groups' membership; popularity as the vote; political capital to spend on changes; situations that begin and end as the stats and the iggys' approval cross their lines, among them the zealots of an affy (affinity) grown too strong, who can overthrow the government as Democracy 4's extremists can; events that happen as the stats invite them, and dilemmas, whose options the government chooses from, each pushing the stats and iggys for a while; one-off dramatic falls (here, revolts and revolutions instead of an assassination).
- From Victoria 3: the eight iggys, each with clout, a clout tier and an approval mood; an ideology that sets their stance on laws; a governing coalition that raises its members' approval, and legitimacy from the coalition's clout and approval, which drops for every iggy past the size it allows; laws that take turns and pass on the iggys' stances, one for every step a policy climbs or comes down, while the iggys they do good or harm warm or cool to the government; statutes, laws that are a choice between ways to run the country rather than a level: something in the bloc that somebody has to hold, such as its camps, which one iggy holds, others claim, and a law hands over; ideologies along the Big Six affys, whose support each bloc's society holds; regimes that decide who holds power, and that a law can change; elections, which any regime can hold.

The eight iggys are Victoria 3's, recast for 2200: the Armed Forces, Corporations (Industrialists), Regional Elites (Landowners: governors, warlords, old families), Syndicates (Trade Unions), Faithful (Devout), Technocrats (Intelligentsia), Bureaucrats (Petite Bourgeoisie, which in Victoria 3 draws on the bureaucrats too) and Displaced (Rural Folk: the refugee towns, the camps and the frontier settlements). A bloc's profile can give them local names: the North American Union's Armed Forces are the Joint Chiefs, its Corporations ARC.

Every bloc shares the same stats, policies, statutes, iggys, effects and rules; a bloc's profile only says what sets it apart. Every value the model moves (stats, iggy approval, policy levels, legitimacy, popularity and debt) runs from 0 to 1. Stats, policies, statutes and their claims, iggys, situations, events and the events' options share one set of keys, and so do the regimes and `palace` (`rules.json`), so every `id` must be unique across their files, and none may be a derived key.

## Names in the texts

A `desc` can name any key as `{key}`: a stat, an iggy, a policy, a statute, a claim, a situation, an event or an option. The page shows it as the key's icon, then its name in the bloc (an iggy's or an affy's local name, from its profile's `names`), as it shows every name in the game's words and in its rows (`src/js/game-news.js`): "{syndicates} have shut the ports" reads "Strike Action" in the North American Union, "Syndicates" elsewhere, each after the syndicates' icon. `{capital}` is political capital's icon alone, which stands for the word after an amount, `{clout}` and `{approval}` are those of an iggy's clout and approval, and `{support}` that of an affy's support. A native tooltip holds text alone, so there the names show without their icons. `tools/validate.mjs` warns about a mark that names no key.

## Resting points

No file sets where a stat or an iggy's approval rests. When a game starts, the engine works out each bloc's resting points from where the bloc starts and everything that pushes it then, so every bloc starts at rest. Nothing moves until something changes: a policy, the coalition, or the drift, a small random push on every stat and iggy approval that fades turn by turn. A formula therefore never needs a constant tuned to one bloc: `a*x` and `a*(x-c)` play the same. The output's level (`output` below) starts at rest the same way.

A few stats do not stay at rest, as the setting will not let them (`creep` in `stats.json`): the climate wears the biosphere down and drives more people into the camps, the corporations' grip tightens, the members drift apart, and what was rebuilt wears out. Their resting points move a little every turn, so a bloc left alone slides, and holding it takes policies, money and political capital, turn after turn.

## The market and the money

A bloc's output is its market value (its GDP), the sum of its members in `data/bloc-data.json`, which the market on the page moves turn by turn (`src/js/simulation.js`): there, a bloc never swings at random as a whole. Its Economy sets the level its output heads for (`output` in `rules.json`), its trend goes a little of the way each turn, its market links (`data/relations.json`) push it around that trend, and its members shift among themselves. A lasting gain in the Economy is a lasting gain in output, not a boom that runs forever. The game reads it back every turn as the derived key `output`, the output as a share of what it was when the game started, and the money follows it: the revenue and the taxes read it, so a growing economy pays for more, and an oil crash empties an oil bloc's coffers. The debt limit grows and shrinks with it too, so growth eases a debt and a slump tightens it. How much of the revenue and the taxes actually comes in depends on the government's authority (`collection`), which corporate power and separatism wear down: the same stat makes every change cheaper or dearer in political capital (`capital` `cost`). Only the bloc played moves by its Economy; nobody governs the others, so they move with their links alone. Without the page (`node tools/sim.mjs`), the output is its trend alone.

Every bloc's budget is measured against its output (`budget` `output`): a unit of money is the same share of every bloc's output, so a policy costs a small bloc no more of its economy than a big one, and the page shows the units in the currency of the bloc's market value.

## rules.json

- `start`: the `year` and `month` of turn 0. `turnMonths`: months per turn. `playerBloc`: the bloc a first game is played with; after that, the page plays the bloc chosen last.
- `capital`: political capital, spent on policy and coalition changes and on the stances' upkeep: `start`, what a bloc starts with unless its profile says otherwise, `wane`, the share of the capital held that fades every turn, as goodwill left unspent does, so the capital settles where its income meets the waning rather than at a fixed limit, and a more legitimate government holds more, `income`, a rule for what each turn adds, and `cost`, a rule for what every capital cost is multiplied by, read from `authority`: a government whose writ runs further gets a change through for less.
- `budget`: `reserves`, the money each bloc starts with unless its profile says otherwise, as a share of its yearly output (below zero they are debt); `balance`, the balance per turn every bloc's budget starts at before the interest on its debt: each bloc's own revenue is scaled to it when a game starts, whatever its economy and the policies it starts with, so no bloc starts out rich or broke by accident, while the interest comes on top, so a bloc in debt starts in deficit, the deeper the debt, the deeper the deficit; `debtLimit`, the debt at which the derived key `debt` reaches 1 and the government defaults, which ends the game, as a share of the bloc's yearly output: it grows and shrinks with the output, as a bigger economy carries a bigger debt, and a bloc of any size has the same room to borrow for its income; `income`, a rule for the bloc's own revenue each turn (duties and its enterprises), before what the policies earn and spend, read from `output` so that it follows the market; `interest`, a rule for the share of the debt paid each turn, read from `debt` so it grows as the debt does; `collection`, a rule for the share of the revenue and the taxes the government collects, read from `authority`, so a government that reaches less of its bloc collects less of what it is owed, unless its regime has a rule of its own for that; and `output`, a bloc's output a turn at the start, in the budget's units, which every amount of the budget is measured against: a policy's cost of 10 is a tenth of that output, in any bloc. The page shows the units in the currency of the bloc's market value (`data/bloc-data.json`), so a big bloc's reserves run to many times a small one's, as in Democracy 4.
- `output`: `level`, a rule for where a bloc's output heads, as a share of its output at the start, read from its Economy: one, plus what the rule gives now, less what it gave when the game started, so every bloc's output starts at rest and moves only as its Economy does; and `speed`, the share of the way there (in log terms) its trend goes each turn.
- `events`: when events happen: `gap`, the turns at least between two events, the game's start counting as one; `cooldown`, the turns before the same event can happen again; and `lasts`, the turns over which what an event or an option does fades, unless it says otherwise.
- `stances`: what a government can do to an iggy besides bringing it into the coalition, as Victoria 3's bolster and suppress: `bolster` and `suppress`, each with `clout`, what it multiplies the iggy's clout by, `approval`, the push on the iggy's approval, and `upkeep`, the political capital it takes every turn. A government does not suppress an iggy in its coalition, and once its capital cannot pay the upkeep, every stance lapses. Suppressing an iggy can make it marginal, so it can neither revolt nor govern, at the price of its anger.
- `drift`: the random push on every stat and iggy approval: `volatility`, the most a turn adds to it, and `decay`, the share of it kept from one turn to the next. A stat's or iggy's own `volatility` overrides the first.
- `government`: `inside` and `outside`, the push on the approval of the iggys in the coalition and of those outside it; `weight`, how much more a governing iggy counts when a law is weighed; `capital`, what each iggy joining or leaving the coalition costs; and `majority`, the share of all clout a new coalition gathers.
- `elections`: the votes on the government. Any regime can hold them, by their policy (`elections` in `policies.json`, a key the engine knows by name), whose level is how honest they are: `term`, the turns from one to the next, counted from when they came in; `needs`, the share of the vote a win takes, for each of the policy's steps, so a rigged one takes less; and `mandate`, a formula for the political capital a win brings, from the share of the vote (`x`), times the policy's level, and times the `mandate` of the regime's rule.
- `legitimacy`: how it weighs the coalition's share of all clout (`clout`) and the coalition's own approval (`approval`), and what it loses (`crowding`) for every iggy past `size`.
- `clout`: the tiers of an iggy's share of all clout: below `marginal` it cannot join a government or revolt; from `powerful` it is powerful.
- `moods`: the names of approval's tiers, each with the approval it is `below`; the last has none and takes the rest.
- `laws`: `steps`, the levels a policy's steps end at, lowest first, the last one 1: a policy moves freely within its step, and into another one by law (`policies.json` `steps`); `sensitivity`, how sharply an iggy takes sides on what a law would do for it; `pass`, a formula for the chance a law passes from its support (`x`, from 0 when all the weight is against it to 1 when all of it is for it): `x^n/(x^n+(1-x)^n)` gives even odds at half, and the higher `n`, the less is left to luck on either side of it; `legitimacy`, a formula of the government's legitimacy that multiplies that chance; and `debate`, how far a law on its way pushes the approval of the iggys it would do good or harm.
- `statutes`: what handing a statute over takes, the same for all of them, and what comes of it: `capital`, the political capital it takes; `turns`, how long its law does; `approval`, the push on the approval of the iggy that holds one, for as long as it does; `inertia`, how many turns what a claim does to the stats takes to arrive in full, as an effect's; and `lean`, how much of what that does to their approval the iggys weigh in the vote, beside the gain of the one that gets the statute and the loss of the one that had it.
- `palace`: the statute that all the others lead to, who rules (`statutes.json`, below), whose claims are the `regimes`: its `name` and `desc`; `capital` and `turns`, what a law to change the regime takes; `hold`, how many turns an iggy has to have held every other statute it claims before its regime can be put to the vote; and `approval`, the push on the approval of an iggy whose clout a regime doubles, for as long as it lasts: one it gives less to gets less.
- `revolt`: `below`, the approval under which an iggy can revolt, and `chance`, a formula for the chance it does each turn from `x`, its share of all clout times how far below that approval it has fallen.
- `ideology`: `weight`, how far an iggy's ideology toward an affy pushes its approval once a policy of that affy is at its full level; `pleases` and `angers`, formulas for how much of that there is at a level (`x`) of the policy, from 0 to 1, for an iggy that leans toward the affy and for one against it; `pairs`, the opposed affys, which the fact sheets draw across from each other in one strip, the first pair at its ends and the last beside the undecided; `opposite`, the share of an iggy's leaning toward an affy that counts against its opposite; and `blend`, how far an affy's support in a bloc, above or below the bloc's average, colors every iggy's leaning toward it.
- `leanings` and `leaningPolicies`: what a bloc's leading affys get, first one first: more support, unless its profile says how its people split (`blocs.json` `start`), and the level of the policies of that affy.
- `derive`: stats a bloc starts at from its data in `data/bloc-data.json`, each a `measure` and a `formula` of it. The measures are `size`, the bloc's output on a log scale from the smallest bloc (0) to the largest (1), and `fragmentation`, from 0 when one member holds all of its output toward 1 when many members share it evenly.
- `regimes`: who holds power, one regime for each iggy: the one that `seizes` it (`iggys.json`), which every regime needs, as each is that iggy's claim to the palace too. Each has an `id`; a `name`, the political term it goes by wherever the bloc is spoken of; a `claim`, what the palace turns into under it, which is its name wherever the palace is; and a `desc`, what living under it is like. It goes by an icon named after its `id`, `assets/regimes/<id>.svg`, a banner with the symbol of who holds it. `clout` is what it multiplies the clout of some iggys by; and `policies`, the levels it decrees, when a bloc starts under it or a vote brings it in, 0 ending one. Its `rule` is what is different under it: a `desc`, the same in words, and one or more of these, each of which stays as it is anywhere else when left out:
  - `orders`: the policies an order is enough for, so no step of theirs takes a law.
  - `bans`: the policies it lets go no further, though they can still go down.
  - `keeps`: the policies it lets go no lower, though they can still go up.
  - `laws`: what the `capital` and the `turns` of every law are multiplied by, those of the statutes and the palace too.
  - `asOne`: whether the whole coalition votes on a law as its partner with the most weight does.
  - `certain`: whether a law passes with half the vote behind it and fails without it, with no luck, whatever the legitimacy.
  - `collection`: a rule for the share of the revenue and the taxes collected, in place of the budget's.
  - `profit`: the political capital that each unit of the budget's balance brings a turn, or with a deficit, takes.
  - `mandate`: what the political capital an election won brings is multiplied by.

A rule is a `fromKey` and a `formula`: the formula applied to the current value of `fromKey`. Where a fixed value will do, a plain number works too.

## stats.json

`stats` lists the stats every bloc has.

- `id`, `name`, `desc`.
- `category`: groups the stats in the interface; `affy` marks the Big Six, which are each an axis of every iggy's ideology too, with policies of their own, a situation for their zealots, and what their support is worth to a bloc, and costs it, in `effects.json`. An affy's support is its share of the bloc's people, who back one of the six or none: together the six start below all of them, the rest being the undecided (the derived key `neutrality`), and they share one `speed`, so their shares keep adding up.
- `start`: the value a bloc starts at unless its profile, its data (`derive`) or its leanings say otherwise.
- `speed`: the share of the gap to its target that it closes each turn.
- `trend`: `positive` (higher is better, the default), `negative` (higher is worse) or `neutral`. The fact sheets give each stat a meter filled to its value, in the color of having more of it: green, red, or grey for neutral.
- `volatility`: optional, its own drift size.
- `creep`: optional, how far its resting point moves each turn on its own, up or down: the slide a bloc's government has to hold back.

## policies.json

`policies` lists what a government can change.

- `id`, `name`, `desc`, `category`.
- `affy`: the Big Six affy the policy serves, if any: an affy stat, with an icon in `assets/affys`. The iggys' ideologies take sides on it, and its effects raise that affy's support and lower its opposite's, so pushing an ideology's policies hard can grow it until its zealots go too far.
- `level`: the level a bloc starts at, from 0 (not in force) to 1, unless its profile, regime or leanings say otherwise.
- `steps`: what each of its steps is called, the lowest first, as many as the rules' `laws` `steps` has: Martial Law goes from Curfews to Patrols to Military Rule. Within its step, a government moves the policy as it likes, at once; into another step, or out of force, takes a law.
- `capital`: the political capital it takes to bring the policy in or to end it. Moving it within its step costs this in proportion to the move; into another step, no less than a step's share of it for every step it moves.
- `turns`: how long a law on the policy takes. Once its turns are up it passes or fails, and a failed law keeps the capital spent on it. 0 makes every change immediate.
- `cost`: a formula in the level for what the policy costs each turn; a negative cost is income, a tax. A policy not in force costs nothing.
- `scale`: a key whose value multiplies the cost each turn, if any. The taxes scale with `output`, so a bigger output brings more; a spending policy could scale with what it answers, such as relief with `displacement`.

Every stat has more than one policy that improves it, each wanted by some iggys and hated by others, so mending it is also a choice of whom to side with, and every iggy has policies worth fighting for and against; `tools/validate.mjs` warns about a stat or an iggy left without. A new policy should have a price too: what it harms, what it costs each turn, and an event of its own.

An iggy's stance on a law starts from its approval of the government, and goes up or down with what the law would do for it: how far it would push the iggy's approval, through the policy's own effects on it and, for an affy's policy, the iggy's ideology. So a government its iggys trust passes more, and one they do not only passes what they gain by. A law is weighed at the far end of the step it moves the policy into, its top on the way up and its foot on the way down, as the government could go that far with no other law: its vote is the same wherever in the step it sets the policy.

## statutes.json

`statutes` lists what somebody in every bloc has to hold. Policies ask how much, and statutes ask who: each is in the hands of one iggy, and others claim it. It has no level, costs no money, and is never left empty, so taking the camps from the corporations means handing them to another iggy that claims them. `docs/draft-statutes.md` has the thinking behind them, and more of them, ready to add.

- `id`, `name`, `desc`: its name is "The" and one word for a thing an iggy can hold, guard or lock, and its desc the question it asks, who does what.
- `claims`: how each iggy that claims it would hold it, in the order the page shows them. One of them is in force: its key reads 1, and the others' 0.
  - `id`, `name`, `desc`: its name is what people meet once that iggy holds the statute, in two words at most and with no "The", as the two names always stand side by side, and its desc what that is like, for better and for worse.
  - `iggy`: whose claim it is. The claim goes by its icon, so its name does not have to say whose it is.
  - `effects`: what it pushes while it is in force: a push for each stat, one that does good and one that does harm. The turn and the fact sheets treat them as they do any effect, over the `inertia` of the `statutes` in `rules.json`, which also gives its iggy's approval for holding it.

Every iggy claims as many statutes as the next, so new ones come in pairs, with a claim for each iggy between the two, and no two claims do the same; `tools/validate.mjs` warns about either, and about a claim that does no good, or no harm. What one claim to a statute spoils, another mends, so there is always a reason to hand it on. No claim sets the Economy against Welfare or Reconstruction, or Welfare against Public Order, as one feeds the other, and it would undo itself.

Handing a statute over is a law, which takes turns, can fail, and is voted on as a policy's is. The iggy that would get it is for it, and the one that holds it against, each by as much as holding it is worth. The rest lean, more gently (`lean`), by what the one claim in place of the other would do to the stats that move their approval (`effects.json`): the Armed Forces want no riots, the Regional Elites no strong government, the Displaced fewer tents. So a new statute needs no numbers for them.

Who holds a statute also matters when something happens. Each has a dilemma that knows who does (`events.json` `claim`): beside the answers that any government can give, its holder has one of their own, which costs no money and no political capital, pleases them, angers somebody else, and does a little more of what their claim does, for better and for worse. A fever in the camps can be sealed in or paid for in any bloc, but a cure is sold on credit only where the corporations hold them.

A bloc starts with each statute in the hands of the claimant that stands out most in it, by its weight in the bloc's votes, and as much by how that compares with what it usually weighs over all the blocs: a church that is strong for a church comes before a company that is weak for a company. What those first holders do is already in the numbers the bloc starts with (Resting points, above), so only a hand-over moves them.

One more statute is not in this file: the palace, who rules. Its claims are the regimes, so `rules.json` has it all (`palace` and `regimes`), and the claim in force is the bloc's regime. An iggy can claim it only once it has held every other statute it claims for the palace's `hold`: hand the camps, the papers and the airwaves to the Displaced, and in time, Democracy can be put to the vote. What a bloc starts with counts as held for long enough. It is a law like the rest, with a price and a debate of its own. An iggy is for the regime that adds to its clout, against losing the one that does, and weighs what the policies the new one decrees would do to its approval. Once in force, a regime changes the clout, sets its policies at once and plays by its own rule; what the old one decreed stays, its elections too, until a law ends it.

## iggys.json

`iggys` lists the iggys every bloc has. Each goes by an icon named after its `id`, `assets/iggys/<id>.svg`, as each affy goes by `assets/affys/<id>.svg`, and its followers with it; every other stat goes by `assets/kinds/stat.svg`, every policy by `assets/kinds/policy.svg`, every statute by `assets/kinds/statute.svg`, two opposed halves, the full one for the iggy that holds it and the hollow one for those that claim it, every claim to one by its iggy's icon, every situation by `assets/kinds/situation.svg`, and every event, and each of a dilemma's options, by `assets/kinds/event.svg`, but for the one that is a statute's holder's own, which goes by their icon. The market's blocs, corps and goods go by `bloc.svg`, `corp.svg` and `good.svg` in the same folder, each named on its feed in `index.html` (`data-icon`).

- `id`, `name`, `desc`.
- `start` and `speed`: like a stat's, for the iggy's approval of the government. An iggy in the starting coalition starts higher, one outside it lower (`government`).
- `clout`: how much the iggy weighs in legitimacy, popularity, laws and revolts: a number, or a rule when its membership follows a stat (the Faithful grow with Divinity's support, the Displaced with displacement). The regime multiplies it.
- `ideology`: its leaning toward some affys, each from -1 (against) to 1 (for).
- `revolt`: the name of its revolt (a coup, a secession...), which shows after the situations' icon, as an affy's zealots do.
- `seizes`: the regime its revolt brings in, if any, which the end of the game names, and which it can claim the palace for by law (`statutes.json`, above).

## situations.json

`situations` lists the situations a bloc can fall into, as in Democracy 4: one for every stat going too far the wrong way (a refugee crisis, corporate capture, a secession crisis, ecological collapse, civil disorder, a depression, a failing state, famine, crumbling cities) and for the debt (a debt crisis); one for every iggy whose approval falls to where it can revolt (an officers' plot, a capital strike, regional defiance, a general strike, a pulpit revolt, a brain drain, a paper strike, camp riots); one for every affy whose support grows too far, its zealots (a heritage crusade, a green insurgency, machine zeal, splicer riots, terraformer zeal, holy fervor), each of which can overthrow the government while it lasts, as Democracy 4's extremists can; and the good news: one for every iggy grown loyal, what its loyalty is worth (a standing guard, open purses, pledged regions, full shifts, open kitchens, open laboratories, clean ledgers, new roots), a reconstruction boom and an economic boom. `tools/validate.mjs` warns about a stat, an iggy or an affy with none. Each watches one key, and begins once that key reaches its line; it ends once the key is back past its `ends`, a little nearer, so a situation close to its line does not flicker on and off. A bloc starts in every situation its lore puts it in: the North American Union in a refugee crisis, corporate capture and a secession crisis, the Pact of Hyderabad with its zealots already out, in a holy fervor. While a situation lasts, its own key reads 1, and 0 otherwise, so its weight is in `effects.json` like any other: a fromKey that the effects read. Each goes by `assets/kinds/situation.svg`.

- `id`, `name`, `desc`.
- `key`: what it watches: a stat, an iggy (its approval), a policy (its level) or a derived key.
- `above` or `below`: the line where it begins, as the key goes above it or below it.
- `ends`: where it ends, on the near side of the line.
- `good`: true for good news; it shows in green.
- `revolution`: optional, the chance each turn, while the situation lasts, that it overthrows the government, which ends the game: a number, or a rule (a `fromKey` and a `formula`), so it grows the further its key goes past the line. The affys' zealots have one.

The fact sheets list the situations the bloc is in and those near their lines, each by its sign, red for a bad one and green for a good one: a square while it is in force, a triangle pointing up before it begins, and one pointing down once it is on its way out, back inside its lines or with its end in sight. The government window also lists one that would begin by where the bloc is heading, however far it still is from its line (`src/js/heading.js`), and counts down the turns left to every one that would, a small triangle for each (`src/js/countdown.js`), and to the end of every one that would end by then. A situation's details say how likely it is to bring the government down: its revolution, or for one that watches an iggy's approval fall, the iggy's revolt.

## events.json

`events` lists what can happen to a bloc, as in Democracy 4: an event, which simply happens, or a dilemma, an event with options the government chooses from. Each turn a government still standing may meet one, at most: each event whose conditions hold has its chance, and their chances add up. Once an event happens, its key reads 1, then fades back to 0, a step each turn over its `lasts`, and its `effects` push with it, in full at first and less each turn; its `money` and `capital` come at once. A dilemma waits for the government's choice, which comes before the next turn: on the page, the event window asks it, and the turn key plays no turn until it is answered. The option chosen does as an event does, with its own key, effects, money and capital. A government that leaves a dilemma undecided (`node tools/sim.mjs`, which nobody plays) takes its default option on the next turn. An event can come again only after the rules' `cooldown`, and no event comes within the rules' `gap` of the last one. Each goes by `assets/kinds/event.svg`.

- `id`, `name`, `desc`; a desc can name keys (`{key}`, above).
- `chance`: the chance it happens each turn, from 0 to 1: a number, or a rule (a `fromKey` and a `formula`), so that it grows as things get worse, as a fever in the camps grows likelier with displacement, or as a policy goes further: every policy has an event of its own, whose `chance` or `when` reads its level, so pushing one far comes back to the government. Every affy's zealots have a dilemma, whose `when` reads their situation, and which is sure to come once the rules' `gap` allows, so a government can answer them before they overthrow it. A formula such as `0.15*max(0,x-0.35)` gives none until its key passes a line.
- `when`: optional, conditions that must all hold for it to happen at all, each a `key` with an `above` or a `below`, the line its key must reach.
- `regimes`: optional, the regimes it can happen under, by id; left out, any.
- `effects`: what it pushes while its key fades: a push for each stat or iggy, which acts as an effect of `x` times that push, `x` its key (`effects.json`). The turn and the fact sheets treat these pushes as they do any effect.
- `lasts`: the turns its effects take to fade, in place of the rules' `lasts`.
- `money`: what it brings into the reserves at once, in the budget's units (below zero, what it costs). `capital`: the political capital it brings or takes at once.
- `good`: true for good news; it shows in green.
- `options`: a dilemma's options, each with its own `id` (a key), `name`, `desc`, `effects`, `lasts` (the event's, unless it says otherwise), `money` and `capital`. A cost in capital must be covered to choose it. `default`: true on the option an undecided government takes; left out, the first. The default can take no capital, as an undecided government may have none. `claim`: optional, a claim to a statute (`statutes.json`), for its holder's own answer: the option is there only while that claim is in force, and shows by its iggy's icon. A dilemma that has one has one for each claim to that statute, and none of them can be the default; `tools/validate.mjs` warns about a claim left out, and about a statute with no such dilemma.

## effects.json

`effects` lists every push in the model, each `{ fromKey, toKey, formula, inertia }`.

- `fromKey`: a policy (its level), a stat, an iggy (its approval), a claim to a statute (1 while it is in force), a situation (1 while the bloc is in it), an event or an option (1 once it happens or is chosen, fading to 0) or a derived key.
- `toKey`: a stat or an iggy.
- `formula`: what the effect adds to its target's resting point, from `x`, the value it reads from `fromKey`. It may use numbers, `x`, `+ - * / ^`, parentheses, `min()`, `max()` and `abs()`. A policy's is `a*x^n`: `a` is what it does at its full level, and `n` its shape, below 1 for what it helps or pleases, which levels off, and above 1 for what it harms or angers, which builds up, so its best level is seldom an end of the slider, and depends on who the government needs. Its push on an affy, which is neither good nor bad, is a straight line, `a*x`, as every other effect is.
- `inertia`: how many turns a change of `fromKey` takes to arrive in full. The effect reads the average of its last `inertia + 1` values, so 0 reads only the current one.

A loop of effects with no inertia anywhere along it acts in full every turn and can swing back and forth; `tools/validate.mjs` warns about one.

## blocs.json

`blocs` lists the blocs the game plays, each a short profile on top of everything above.

- `blocKey`: the bloc's tag in `data/bloc-data.json`.
- `regime`: a regime id from `rules.json`, the one it starts under.
- `government`: the iggys of its starting coalition; left out, the biggest iggys by clout form one.
- `leanings`: its leading affys, strongest first, whose policies it starts with.
- `start`: starting values of stats or iggy approval, where the lore says more than the shared defaults and the bloc's data. Among them, how its people split between the affys, as its lore has it, which leaves the undecided the rest; without them, the shared `start` and what its `leanings` add. The closer its leading affy starts to its zealots' line, the less far that affy's policy can go before they rise.
- `policies`: starting policy levels, likewise.
- `statutes`: the claims it starts with, by statute, where the lore says who holds one, in place of the claimant that stands out most (`statutes.json`): Brasilia's junta runs on state propaganda, so its ministries hold the airwaves.
- `reserves`: the money it starts with, in place of the budget's shared `reserves`, as a share of its yearly output too; below zero, the debt it starts with, which must fall short of `debtLimit`, and starts at that share of it. Set from the lore: the Andean Compact's lithium and the Central Asian Federation's untouched resources leave them well off, while Brasilia's junta, the North American Union's Central and the ruined subcontinent of the Pact of Hyderabad start deep in debt.
- `capital`: the political capital it starts with, in place of the shared `start`. Set from the lore too: the steady Central Asian Federation, the Kimpwanza League and INTEGR start with plenty, while the North American Union's Central, the bickering Conosur council and the loose Bamako Compact have little to spend.
- `names`: what the interface calls the iggys in this bloc, by iggy id, and its affys, by affy id, each after its movement there, from the lore where it has them: in the North American Union, Purity goes by the Patriots, everywhere the game names it, and by its icon, which the blocs share. Their own names are categories, for these files alone: no text of the game or the lore says Purity or Purist. One left out goes by the shared name. The texts put them in their sentences, the Corporations and the Syndicates on their own ("{syndicates} have downed tools") and the others after an article ("the {military} want new armour"), so a name has no article of its own, and reads with a plural verb.

## Derived keys

The engine works these out every turn. Effects and rules can read them, but nothing can push them.

- `legitimacy`: how firmly the coalition holds power: its share of all clout and its own approval, less its crowding. It feeds the chance laws pass and the political capital each turn brings, and so where the capital settles as the unspent capital wanes.
- `popularity`: every iggy's approval, weighted by its clout. Where there are elections it is the vote.
- `debt`: how far the reserves are below zero, as a share of `debtLimit`.
- `output`: the bloc's output on the market (its GDP), as a share of what it was when the game started (1 then): as the market moved it, or without the page, its trend alone. The revenue, the taxes and the debt limit follow it, and so, more slowly, does welfare.
- `neutrality`: the undecided, the share of the bloc's people no affy has won over: all that the affys' support leaves of them. It does a bloc some good and some harm, as each affy does.

## A turn

The bloc played goes through these steps each turn.

1. A dilemma still waiting takes its default option. Its output's trend moves toward the level its Economy sets, and its output follows: on the page, as the market moved it this turn, links and all; without it, the trend alone. Then laws whose turns are up pass or fail, a new regime among them, and an iggy that has now held all else it claims for long enough can have its own put to the vote.
2. Every stat's and iggy's drift moves, the resting point of every stat with a `creep` moves by it, and every effect works out its push from the values the turn started with, along with the iggys' coalition, ideology, stance and debate pushes.
3. Each stat and iggy approval moves toward its target (its resting point plus every push on it, kept between 0 and 1) by its `speed`. The affys win over the undecided while there are any; once together they would win more people than there are, each heads for its part of them all, so from there on one grows only at the others' expense.
4. The budget's balance, interest on the debt included, goes into the reserves; then debt, popularity and legitimacy are updated; each situation begins or ends as its key now stands, which the next turn's effects read; every event's and option's key fades a step; then political capital is updated (its income less the stances' upkeep and the share of it that wanes, and with what the balance brings or takes under a regime that runs on profit; every stance lapses once the capital cannot pay the upkeep).
5. A debt that has reached `debtLimit` is a default, and the government falls.
6. A bloc with elections holds one when it is due. Short of the vote that a win takes, the government is out; past it, it gets the political capital of its mandate.
7. Each iggy may revolt, then each situation with a revolution may overthrow the government.
8. A government still standing may meet an event; a dilemma then waits for its choice.

Each fall ends the game; the player can start again with the same bloc or another.

The government window marks where each stat, each iggy's approval, each situation's key and the popularity are heading, and the top bar marks the popularity too: the engine plays the bloc on by itself for some turns, with no move made, no new event and even luck (`forecast` in `src/engine/world.js`), so the mark counts all that the stats do to each other on the way; it stops at a fall, such as an election lost by then. An affy's is on the gauge in its details. A situation's stands beside the line its key is to cross next, where the situation begins, or once it has, where it ends; and where there are elections, the popularity's stands beside the share of the vote they take, and is green or red by whether it would be enough, whichever way it goes. While a key that would bring an iggy into the coalition, take it out, bolster it or suppress it is pointed at, the iggy's mark is where its approval would head after that move.

