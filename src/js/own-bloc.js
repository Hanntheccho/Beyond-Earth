// own-bloc.js - The bloc the player governs, lit wherever the blocs are shown together (is-own), so
// it is found at a glance: its marker on the globe (globe-markers.js, globe.css), and in the market
// window, its tile (treemap.js, treemap.css), its row (ledger.js, ledger.css), and its name among
// what a good or another bloc pushes, or is pushed by (feed-links.js, factsheet.css). Each knows its
// bloc by its key (data-item-key). On the first screen, where there is none yet, nothing is lit.
import { subscribeGame } from './game.js';

let own = null;

// Lights a node, one just made, if it is of the player's bloc; from then on it follows by itself.
export function lightOwn(node) {
    node.classList.toggle('is-own', own !== null && node.dataset.itemKey === own);
}

subscribeGame(({ isChoosing, world }) => {
    const played = isChoosing ? null : world.blocKey;
    if (played === own) return;
    own = played;
    document.querySelectorAll('[data-item-key]').forEach(lightOwn);
});

