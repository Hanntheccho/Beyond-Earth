# BYOND UNiTY HTML

Interactive scenario briefing for the world after the Great Mistake of 2070, and the grand strategy game growing out of it. A static site: serve it locally (`npm run serve`) and open `http://localhost:8080`, since browsers refuse the JSON data to a page opened from a file.

## What it shows

- Interactive globe with hotspots, in three faint turning rings that zoom with it
- Faction profiles and points of interest
- The game, as in Democracy 4: you govern one bloc, any of the sixteen, chosen from its popup on the globe; the North American Union first
- The market, a window the ticker opens and closes: the bloc and corp treemaps, whose height `--treemap-ratio` in `src/css/treemap.css` sets, and the bloc, corp, and good ledgers; every panel there, as in the fact sheets and the options menu, under one kind of title bar, a treemap's with its back key and a ledger's with its total
- A turn key: each turn moves the bloc, corp, and good values one step, and plays a month of your bloc's politics, with weight: a sound of its own, a burst of glitches and a dark sweep down the screen
- The market and the game drive each other: your bloc's Economy sets the level its output (its GDP) heads for, its market links push it, and its output brings in its revenue and taxes, every budget measured against its own output; a bloc never swings at random as a whole, while its members shift among themselves
- A world that slides: the climate wears the land down and fills the camps, the corporations' grip tightens, the members drift apart and what was rebuilt wears out, a little every turn, so holding a bloc together takes money and political capital all game
- The top bar: your bloc's name, regime and coalition, which open and close the government window, over its icon, faint; then its political capital, its reserves (its debt, below zero), legitimacy, popularity, laws on their way, the gravest danger, and the date, each a key to the section that explains it; and while a revolt, a revolution or a default draws near, a red glow round the screen, in full once the government falls
- The government window, one page with the same sections as a POI popup's data side, which each of the top bar's numbers opens scrolled to its own section: your bloc's government, with its coalition; its situations; the events and dilemma choices still felt, each with how much is left and the turns to go, until it fades; its budget (its output against the start and its growth, the share of its taxes it collects, every line of taxes and spending, the debt and its interest); its interest groups (which it can bring into the coalition, or bolster or suppress for political capital each turn, every key showing its cost); its policies (a slider each, whose details open as it moves: what a change costs, political capital by its icon, and the stats and groups it moves, and an enact key); its stats; and, as in a POI popup, its output, its members under their treemap and its market links; with the player's controls, every number with a sparkline of its recent past; and the turn's headlines at the head of the ticker
- Political capital with no fixed limit: what is left unspent wanes a little every turn, so it settles where its income meets the waning, and a more legitimate government holds more
- Situations, as in Democracy 4: one for every stat going too far the wrong way (refugee crises, corporate capture, secession, ecological collapse, disorder, depressions, failing states, famine, crumbling cities), for the debt, for every group angry enough to revolt (officers' plots, capital strikes, regional defiance, general strikes, pulpit revolts, brain drains, paper strikes, camp riots) and for every affinity grown too strong, its zealots (purity crusades, green insurgencies, machine zeal, splicer riots, terraformer zeal, holy fervor), who can overthrow the government, as Democracy 4's extremists can; and booms. Each begins as its key crosses its line and ends once it is back, pushing the stats and the groups while it lasts; a bloc starts in the ones its lore puts it in, and the government window lists them with those that loom, a red warning by each bad one in force, each saying how likely it is to bring the government down
- Events and dilemmas, as in Democracy 4, which the government window lists until what they do has faded: camp fevers, dock strikes, sea wall breaches, referendum calls, corporate offers, failed harvests and more, each more likely as the stats behind it worsen; an event pushes the stats and groups for a while, fading, and a dilemma waits in the event window, which opens by itself, for you to choose among its options, each with its money, political capital and pushes shown; the turn key plays no turn until you decide
- Every name in the game's words goes with its icon before it, as in the rows, a stat's, a group's, a policy's, a situation's or an event's, and political capital by its icon alone, after its amount
- Bloc and corp fact sheets on the data side of their POI popups, in the government window's sections: government, legitimacy, popularity, situations, the events still felt, the budget, interest groups and policies; then, in ledgers like the market window's, the stats, the affinities, the output, the members under their treemap, and the market links, each with its value and its change weighted by the link, how far that change moves the output; any bloc but yours as a game with it would start; under the data key, a play key starts a new game as that bloc, or yours over again
- A quote from the setting on the loading screen

## Layout

| Path | Role |
| --- | --- |
| `index.html` | Page entry |
| `src/js`, `src/css` | Interface scripts and styles |
| `src/engine` | Turn engine of the grand strategy layer (`docs/plan-grand-strategy.md`), played by `src/js/game.js` and by `tools/sim.mjs` |
| `data/` | Scenario, bloc, corp, good, relations, POI, and locale JSON; `scenario-data.md` and `relations.md` explain how to edit them |
| `data/model/` | The political model the engine plays; `model.md` explains how to edit it |
| `assets/` | Icons, faction marks, and audio |
| `docs/legacy/` | Legacy worldbuilding text, not loaded by the site |
| `tools/validate.mjs` | Data checks (`npm run validate`) |
| `tools/sim.mjs` | Plays a game without the page and prints a table, for balancing; `--all` plays every bloc in turn (`npm run sim`) |
| `tools/serve.mjs` | Serves the page at `http://localhost:8080` while developing (`npm run serve`) |
| `tools/make-land-mask.mjs` | Rebuilds `data/globe-land-mask.png` from `data/globe-heightmap.png` (`node tools/make-land-mask.mjs`) |

The globe loads `data/globe-land-mask.png`, a land and sea mask built from the heightmap `data/globe-heightmap.png` at the scenario's final sea level. After editing the heightmap or that sea level, rerun the script. The page never loads the heightmap itself.

No build step and no script dependencies: every module is plain JavaScript in `src/js`, loaded from `src/default.js`.

