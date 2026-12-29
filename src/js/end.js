// end.js - The end of a game: from when the government falls until it is left behind for the next
// game, the rings round the globe are rings of the turns' hourglass, run out (body.is-over, globe.css),
// and nothing is left on it but the emblem of the bloc that fell (bare-globe.js), while the ticker says
// no more than how it fell (ticker.js). The windows close on the turn that brings it, so they do not
// hide it, and the rings come down with the sound of the fall (is-falling, globe.css; sounds.js).
// A game that was over when it was opened is just as it was left.
import { bareGlobe } from './bare-globe.js';
import { subscribeGame } from './game.js';
import { closeViews } from './view-toggle.js';

let lastGame = null;
subscribeGame(game => {
    const isOver = Boolean(game.world.over) && !game.isChoosing;
    const isFalling = isOver && game === lastGame;
    lastGame = game;
    if (isOver === document.body.classList.contains('is-over')) return;
    document.body.classList.toggle('is-over', isOver);
    document.body.classList.toggle('is-falling', isFalling);
    bareGlobe(isOver);
    if (isFalling) closeViews();
});

