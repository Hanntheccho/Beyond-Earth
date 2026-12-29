// win.js - A goal won (blocs.json goals, world.js): on the turn that brings it, rings of its banner
// close in on the globe, pointing at it, in place of the faint ones that turn there (.globe-win,
// globe.css): one for the easiest, and one more for each step up in how hard it is, the inner one
// first. They stay until the next turn is played, as the game goes on. What lies over the globe closes,
// so it does not hide them, but for an event of the same turn; and for a while, or until that turn,
// nothing is left on the globe but the emblem of the bloc played (bare-globe.js).
// A game taken up again on such a turn has its rings there, just as it was left.
import { bareGlobe } from './bare-globe.js';
import { element } from './elements.js';
import { goalRing } from './game-news.js';
import { subscribeGame } from './game.js';
import { closePoi } from './pois.js';
import { closeView } from './view-toggle.js';
import { DIFFICULTIES } from '../engine/model.js';

// Asset paths count from the project root.
const ROOT_URL = new URL('../../', import.meta.url);
// How long the globe is left to the rings, in ms.
const WIN_MS = 6000;

const stage = document.querySelector('.globe-preview');
let lastGame = null;
let count = 0;      // how many rings are on show
let rings = null;   // the box that holds them, or null
let timer = 0;

// How many rings the turn just played has earned: the hardest of the goals it won has the say.
function ringsWon({ model, world, isChoosing }) {
    if (isChoosing || world.over) return 0;
    const won = world.news.filter(({ type }) => type === 'goal-won').map(({ key }) => model.goalById.get(key));
    return Math.max(0, ...won.map(goal => DIFFICULTIES.indexOf(goal?.difficulty) + 1));
}

// isLanding: whether they close in on the globe, rather than being there.
function createRings(isLanding) {
    const box = element('div', `globe-win${isLanding ? ' is-landing' : ''}`);
    box.setAttribute('aria-hidden', 'true');
    box.style.setProperty('--img-won-url', `url("${new URL(goalRing(DIFFICULTIES[count - 1]), ROOT_URL).href}")`);
    box.append(...Array.from({ length: count }, (_, index) => {
        const ring = element('div', 'globe-ring');
        ring.style.setProperty('--ring', String(index));
        return ring;
    }));
    return box;
}

// Takes the rings away, once they have faded.
function removeRings(box) {
    box.classList.add('is-leaving');
    Promise.allSettled(box.getAnimations().map(({ finished }) => finished)).then(() => box.remove());
}

subscribeGame(game => {
    const isPlayed = game === lastGame;
    lastGame = game;
    const earned = ringsWon(game);
    if (earned === count) return;
    count = earned;
    if (rings) removeRings(rings);
    rings = count ? createRings(isPlayed) : null;
    if (rings) stage?.append(rings);
    document.body.classList.toggle('is-won', Boolean(rings));
    clearTimeout(timer);
    if (rings && isPlayed) {
        bareGlobe(true);
        timer = setTimeout(() => bareGlobe(false), WIN_MS);
        closePoi();
        ['market', 'government'].forEach(closeView);
    } else if (!game.world.over) bareGlobe(false); // after a fall, it stays bare (end.js)
});

