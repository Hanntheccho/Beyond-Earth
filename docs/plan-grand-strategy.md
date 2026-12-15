# Plan: from briefing to political grand strategy

Goal: turn BYOND UNiTY HTML into a turn-based game that mixes the gameplay of Democracy 4 (policies → stats → groups → votes) with the internal politics and world layer of Victoria 3 (interest groups, coalitions, laws, several blocs, a market, diplomacy). The player governs a bloc from 2200.

## Starting point

- `src/js/simulation.js` moves values at random with reversion to their base value; there is no player agency and no game state.
- `data/relations.json` is already a weighted influence graph (`fromKey → toKey, weight`): it is the seed of the effect graph.
- Reusable: `bloc-data.json` (subregions → provinces), `corp-data.json` (corporations → interest groups weighted by market value), `good-data.json` (supply and demand market), `scenario-data.json` (start date, eras, events), and in the interface `ledger.js`, `treemap.js` (budget), `chart.js`/`sparkline.js` (history), `tooltips.js` + `getRelationsTo()` (explaining causes), `ticker.js` (news), the globe (bloc selection and layers).

## Decisions

- Start: January 2200, the present of the lore, with today's blocs, corps and relations. The 2070–2200 history of the scenario chart is the backstory.
- One turn is one month.
- First playable bloc: the North American Union. The player is Central's new President, picked by the Central Council after Cygan. The Union holds no elections, so its government falls instead when one of its interest groups revolts (a coup by the Joint Chiefs, a takeover by ARC, a secession by the District Cliques...) or one of its movements rises in revolution (the Patriots, the Seekers...).
- Core tensions: corporations against citizens, reconstruction against austerity, climate refugees, and unity against separatism.
- Ideology: the Big Six affinities (Purity, Harmony, Supremacy, Synergy, Mastery and Divinity, with Neutrality for the undecided) are the perspectives each society uses to explain the Great Mistake and to choose what comes next. Each affinity is a stat (its support), a political movement (with activism when its policies fall short), an axis of every interest group's ideology, and a policy. They pull in opposed pairs: Purity and Synergy, Harmony and Mastery, Supremacy and Divinity.
- Interest groups: Victoria 3's eight, recast for 2200: Armed Forces, Corporations (Industrialists), Regional Elites (Landowners: governors, warlords, old families), Labor (Trade Unions), Faithful (Devout), Intelligentsia, Middle Class (Petite Bourgeoisie) and Settlers (Rural Folk: tribes, frontier farmers, the refugee towns). Blocs can give them local names (the NAU's Joint Chiefs, ARC, District Cliques...).
- The mix: from Democracy 4, policy sliders with costs, stats linked by effects with inertia, political capital, groups whose clout follows stats, popularity as the vote; from Victoria 3, clout tiers and approval moods, ideologies, a governing coalition and legitimacy from its clout (with a cost for crowding), laws that take turns and pass on the groups' and movements' stances while the debate swings their approval, movements and revolutions, regimes that decide who holds power, and governments the player does not run moving policies for their coalitions.
- Organic and procedural: every bloc plays on the same shared rules, stats, policies, groups and effects. A bloc's profile is short (regime, coalition, leading affinities, a few lore overrides), its starting economy and separatism come from `bloc-data.json`, and every bloc starts at rest, so a new bloc needs little tuning. Random drift that lasts for years, the feedback between effects and the other governments' moves keep the world moving.

## Data model

Everything a turn reads lives in `data/model/`; `data/model/model.md` explains every field.

- `rules.json`: what every bloc shares: start date, turn length, political capital, budget, drift, the government, legitimacy, clout, mood, law, revolt, ideology and movement rules, the other governments' moves, leanings, the stats derived from a bloc's data, and the regimes.
- `stats.json`: variables normalized from 0 to 1, with a default start and a response speed. Each bloc's resting points are worked out from where it starts.
- `policies.json`: id, category, default level, budget and political capital costs, turns to take effect. A policy's effects are the effects whose `fromKey` is that policy.
- `effects.json`: `{ fromKey, toKey, formula, inertia }` (extends `relations.json`); inertia makes changes take time to show.
- `groups.json`: the eight interest groups; clout (membership) from stats and the regime, an ideology, approval from effects, ideology and the coalition.
- `blocs.json`: one short profile per bloc the game plays.
- Later: `situations.json`, states that switch on and off at two different thresholds, and `events.json`, dilemmas with two choices.

## Engine

A pure function `turn(world, model, rng)` with a fixed random seed, separate from animation and saving (`src/engine/world.js`), playing every bloc:

1. Effects with inertia → a push on each stat.
2. Stats move toward their target (resting point + push, clamped to 0–1).
3. Groups, budget, movements, elections, revolts and revolutions, and the moves of the governments the player does not run; later situations and events.

Politics by regime: elections in democracies; legitimacy, stability and coups everywhere. Big laws take several turns and can fail; minor adjustments are immediate.

## Work order

1. Define the player's role, the turn length and the world's core tensions (see Decisions). Done.
2. Minimal hand-written content: ~8 stats, ~8 policies, 3–4 groups, plus the six affinities. Done, shared by every bloc: 9 stats and 6 policies, plus a stat, a policy and a movement for each affinity, the eight interest groups, and a profile for each of the 16 blocs. Roughly balanced with the sweeps below; fine-tuning comes at the end.
3. A pure, seeded `turn(world, model, rng)`. Done, in `src/engine/world.js`.
4. `tools/sim.mjs`: simulate N turns without the interface and print a table, for balancing. Done. With no moves from the player, the NAU falls in about one game in five within ten years (mostly to the Patriots' or the Seekers' revolution), and the other blocs see about one upheaval per bloc every two decades.
5. Win and loss conditions. Losses are done: a revolt, a revolution, or a lost election in a democracy ends the player's game; elsewhere it changes the government. The win condition is still open.
6. Minimal interface. Done: the turn key plays the game (`src/js/game.js`); the government window (`src/js/government.js`) holds the player's bloc with its controls (policy sliders with their cost and chance to pass, what each policy changes, the coalition keys with the legitimacy they would bring) and every bloc of the world; the game bar beside the turn key gives the date, capital, legitimacy and popularity; the ticker opens with the turn's headlines; and each bloc's or corp's POI popup has a data side with all its numbers (`src/js/factsheet.js`). `node tools/serve.mjs` serves the page while developing.
7. Later: situations and events (with dilemmas), the market feeding the game (a bloc's output driving its economy), smarter AI (coalition changes, petitions), an SVG bubble network of the effects, globe integration, saving, the campaign from 2200 on.

## Rules

- Shared rules for every bloc: a profile only holds what sets a bloc apart, and starting points come from the bloc's data where they can.
- Don't migrate all of `relations.json` until the effect format is settled.
- The new engine stays separate from `simulation.js`; the turn key plays both.
- Keep everything in 0–1 and add checks to `tools/validate.mjs` for nonexistent ids, cycles without inertia and malformed formulas.

## Still to decide

- The NAU's win condition: reunifying the Union, lasting until a given date, or something else.
- How Neutrality works: a stat of its own, or simply the share of people no affinity has won over.
- How the market feeds the game: which feed values drive which stats.

