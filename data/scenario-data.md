# Scenario data

`scenario-data.json` holds the fictional global indicators of the setting's backstory, from the Great Mistake of 2070 up to the game's start. The values are narrative estimates, not model output, and pre-modern values are especially approximate. The dip after the Great Mistake represents temporary nuclear-winter cooling, followed by recovery as ash settles.

The page no longer draws it: the outlook charts that did were retired when the data view turned to the game, whose own history the data view charts instead (`src/js/history.js`). It is kept as the record to write from, and the globe's coastline is still built at its last sea level (below). The fields below say what each meant to the charts, should a view of the backstory come back.

## series

One entry per indicator, keyed by series id.

- `name`: label shown in the chart window's nav bar and in the summary ledger, and in the accessible names of the chart and of the step keys that go to it
- `unit`: unit shown in tooltips and the summary ledger
- `trend`: `"positive"` (higher is better, the default) or `"negative"` (higher is worse). It decides which changes are drawn green and which red.
- `min` / `max`: optional fixed y-axis bounds

## timeline

- `baselineYear`: the summary ledger shows each series' change since this year. A series without a point in that year shows N/A.
- `events`: a `year` and a `label`, plus these optional fields:
  - `series`: a list of series ids, to show the event on those charts only
  - `y`: moves the tag, in chart pixels. Positive moves it down, negative moves it up, and 0 or no `y` keeps it just above the plot.
  - `positive`: `true` draws the event in green instead of red
- `eras`: a `start`, an `end` and a `label`, plus the same optional `series` and `positive`. "AoP" is the Age of Plenty.

## points

One list of `{ "year", "value" }` points per series id, in any order (the chart sorts them).

- From the Antarctic Collapse on, `seaLevel` follows the ice lost since then, in proportion to the drop in `iceVolume`, so it slows and settles as the ice sheets do.
- The last `seaLevel` value should equal `SEA_LEVEL_M` in `tools/make-land-mask.mjs`, the sea level the globe's coastline is built at. After changing it, rerun that script.

