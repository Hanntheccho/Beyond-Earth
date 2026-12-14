# BYOND UNiTY HTML

Interactive scenario briefing for the world after the Great Mistake of 2070. A static site: open `index.html` in a browser (a local server is safest for the JSON data).

## What it shows

- Interactive globe with hotspots
- Faction profiles and points of interest
- Bloc and corp treemaps, and bloc, corp, and good ledgers (shown as World, Market, and Resource values)
- A turn key: each turn moves the bloc, corp, and good values one step
- Scenario outlook from 2070 to 2200

## Layout

| Path | Role |
| --- | --- |
| `index.html` | Page entry |
| `src/js`, `src/css` | Interface scripts and styles |
| `data/` | Scenario, bloc, corp, good, relations, POI, and locale JSON; `scenario-data.md` and `relations.md` explain how to edit them |
| `assets/` | Icons, faction marks, and audio |
| `docs/legacy/` | Legacy worldbuilding text, not loaded by the site |
| `tools/validate.mjs` | Data checks (`npm run validate`) |
| `tools/make-land-mask.mjs` | Rebuilds `data/globe-land-mask.png` from `data/globe-heightmap.png` (`node tools/make-land-mask.mjs`) |

The globe loads `data/globe-land-mask.png`, a land and sea mask built from the heightmap `data/globe-heightmap.png` at the scenario's final sea level. After editing the heightmap or that sea level, rerun the script. The page never loads the heightmap itself.

No build step and no script dependencies: every module is plain JavaScript in `src/js`, loaded from `src/default.js`.

