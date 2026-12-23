# BYOND UNiTY HTML

Interactive scenario briefing for the world after the Great Mistake of 2070, and the grand strategy game growing out of it. A static site: serve it locally (`npm run serve`) and open `http://localhost:8080`, since browsers refuse the JSON data to a page opened from a file.

## What it shows

- Interactive globe with hotspots, in three faint turning rings that zoom with it
- Faction profiles and points of interest
- The game, as in Democracy 4: you govern one bloc, any of the sixteen, chosen from its popup on the globe; the North American Union first
- The market, a window the ticker's MondayMarket key opens and closes: the bloc and corp treemaps, whose height `--treemap-ratio` in `src/css/treemap.css` sets, each over its ledger, and the good ledger; every panel there, as in the fact sheets and the options menu, under one kind of title bar, its name on a rail that runs on to what the panel comes to at a glance: a treemap and its ledger share theirs, which names the bloc or the member opened, with its total and a back key
- The turn panel, in the bottom right corner: the date, what lies ahead, soonest first, and the turn key. Each thing ahead opens the section that explains it, and shows how it stands and the turns left to it: a dilemma that waits, the likeliest revolt or revolution, each law on its way with its chance to pass, the next election with the vote you would get now, and a default the debt is heading for
- The turn key says what a press does: it plays a turn, opens the dilemma that waits, or starts a new game once the government has fallen. Each turn moves the bloc, corp, and good values one step, and plays a month of your bloc's politics, with weight: a sound of its own, a burst of glitches and a dark sweep down the screen
- Every key has its sound, made on the spot rather than played from a file, all of them deep, dark and smooth: short blows for what is pressed or switched, hums that rise for what opens and fall for what closes, and the heaviest for what weighs something: capital spent, a dilemma's answer, the stamp of a policy enacted, a new game, a turn
- The ticker, along the foot of the screen: the MondayMarket key, which opens the market; your bloc's stats, scrolling by, each with how far it moved last turn and its recent past, the biggest movers first, which open the government window on them; then the game's latest headlines, which hold still beside the turn panel, the last turn's lit up, each opening what it is about
- The market and the game drive each other: your bloc's Economy sets the level its output (its GDP) heads for, its market links push it, and its output brings in its revenue and taxes, every budget measured against its own output; a bloc never swings at random as a whole, while its members shift among themselves
- A world that slides: the climate wears the land down and fills the camps, the corporations' grip tightens, the members drift apart and what was rebuilt wears out, a little every turn, so holding a bloc together takes money and political capital all game
- The top bar, in the top left corner: your bloc's name, regime and leading group, over its emblem, which open and close the government window; then its political capital, its reserves (its debt, below zero), legitimacy and popularity, each with how it changes and a meter, and a key to the section that explains it
- A red glow round the screen, behind its panels, while a revolt, a revolution or a default draws near, in full once the government falls
- The government window, one page of categories, each of which folds away under its title, which keeps its summary, and stays so on your next visit; all that opens there or closes eases into place; the top bar's numbers, the turn panel and the headlines open it scrolled to the category that explains them; and over your bloc's emblem, it has its government, the top bar's numbers and its coalition, with its next election; its stats, each opening on what moves it and what it moves, drawn as Democracy 4 draws its causes: links that run into its icon and out of it, green for good news and red for bad, as thick as the push is strong and as bright as there is of it now; its situations; the events and dilemma choices still felt, each with how much is left and the turns to go, until it fades; its interest groups, each with its clout, its approval and what moves it (which it can bring into the coalition, or bolster or suppress for political capital each turn, every key showing its cost); its policies (a slider each, whose details open as it moves: what a change costs, political capital by its icon, and the stats and groups it moves, links that brighten with the slider, and an enact key, a stamp that comes down as the change is enacted); its budget (its income, its spending, its output against the start and its growth, the share of its taxes it collects, and every line of taxes and spending, which a press on the income or the spending narrows down to its own); and its members with their treemap, its output and how it moves in their title, and its market links; with the player's controls, every number with a sparkline of its recent past
- Political capital with no fixed limit: what is left unspent wanes a little every turn, so it settles where its income meets the waning, and a more legitimate government holds more
- Situations, as in Democracy 4: one for every stat going too far the wrong way (refugee crises, corporate capture, secession, ecological collapse, disorder, depressions, failing states, famine, crumbling cities), for the debt, for every group angry enough to revolt (officers' plots, capital strikes, regional defiance, general strikes, pulpit revolts, brain drains, paper strikes, camp riots) and for every affinity grown too strong, its zealots (purity crusades, green insurgencies, machine zeal, splicer riots, terraformer zeal, holy fervor), who can overthrow the government, as Democracy 4's extremists can; and booms. Each begins as its key crosses its line and ends once it is back, pushing the stats and the groups while it lasts; a bloc starts in the ones its lore puts it in, and the government window lists them with those that loom, a red warning by each bad one in force, each saying how likely it is to bring the government down
- Events and dilemmas, as in Democracy 4, which the government window lists until what they do has faded: camp fevers, dock strikes, sea wall breaches, referendum calls, corporate offers, failed harvests and more, each more likely as the stats behind it worsen; an event pushes the stats and groups for a while, fading, and a dilemma waits in the event window, which opens by itself, for you to choose among its options, each with its money, political capital and pushes shown; the turn key plays no turn until you decide
- Every name in the game's words goes with its icon before it, as in the rows, a stat's, a group's, a policy's, a situation's, an event's or a government type's, whose banner bears the symbol of who holds power, and political capital by its icon alone, after its amount
- A preview of each bloc on the data side of its POI popup, how a game with it starts, at a glance: its government's numbers, its coalition, what its people lean toward and when it votes next; its stats; the situations it starts in, and those that loom; its interest groups in one strip, each as wide as its clout, the coalition's lit; and its members' treemap with their output. A stat, a situation or a group still opens on what is behind it. A corp's has its divisions with their treemap, its value in their title, or its value alone if it has none, and its market links, each with its value and its change weighted by the link, how far that change moves the corp's value
- At the foot of a bloc's POI popup, a play key that starts a new game as it, or yours over again; while a game is under way, it asks for a second press before it ends it
- The game saves itself as you play, so it goes on where you left it after a reload or on your next visit; a new game takes its place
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

