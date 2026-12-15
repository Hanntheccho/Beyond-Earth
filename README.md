# BYOND UNiTY HTML

Interactive scenario briefing for the world after the Great Mistake of 2070, and the grand strategy game growing out of it. A static site: serve it locally (`npm run serve`) and open `http://localhost:8080`, since browsers refuse the JSON data to a page opened from a file.

## What it shows

- Interactive globe with hotspots
- Faction profiles and points of interest
- Bloc and corp treemaps, and bloc, corp, and good ledgers (shown as World, Market, and Resource values)
- A turn key: each turn moves the bloc, corp, and good values one step, and plays a month of every bloc's politics
- The government window: the North American Union's policies, coalition, interest groups, movements, and stats, with the player's controls, and every bloc of the world; the game bar beside the turn key, and the turn's headlines at the head of the ticker
- Bloc and corp fact sheets on the data side of their POI popups: government, legitimacy, popularity, interest groups, movements, policies, stats, affinities, output, and market links
- Scenario outlook from 2070 to 2200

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
| `tools/sim.mjs` | Plays the model without the page and prints a table, for balancing (`npm run sim`) |
| `tools/serve.mjs` | Serves the page at `http://localhost:8080` while developing (`npm run serve`) |
| `tools/make-land-mask.mjs` | Rebuilds `data/globe-land-mask.png` from `data/globe-heightmap.png` (`node tools/make-land-mask.mjs`) |

The globe loads `data/globe-land-mask.png`, a land and sea mask built from the heightmap `data/globe-heightmap.png` at the scenario's final sea level. After editing the heightmap or that sea level, rerun the script. The page never loads the heightmap itself.

No build step and no script dependencies: every module is plain JavaScript in `src/js`, loaded from `src/default.js`.

