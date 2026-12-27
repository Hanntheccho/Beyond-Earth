// start.js - The first screen, where a game is chosen: the globe and the options key, and nothing
// else (body.is-choosing, layout.css), as index.html has the page open. A saved game goes straight
// on from there; otherwise it stays until the player starts a game from its bloc's popup
// (pois.js), and the bars slide in. The turn key brings it back once the government has fallen, for
// the next one (turn.js, game.js leaveGame), and the windows left open close.
import { subscribeGame } from './game.js';
import { closeViews } from './view-toggle.js';

let shown = null;
subscribeGame(({ isChoosing }) => {
    if (isChoosing === shown) return;
    shown = isChoosing;
    document.body.classList.toggle('is-choosing', isChoosing);
    if (isChoosing) closeViews();
});

