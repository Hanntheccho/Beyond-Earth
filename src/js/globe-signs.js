// globe-signs.js - The situations of the player's bloc, by their signs, in a row under its marker on
// the globe (.globe-signs in index.html, globe.css), so how it stands shows with every window
// closed: the government window's own, in the same order (factsheet.js situationKeys). Pointing at
// one tells its name, as at a marker, and a press on it opens it in that window (government.js).
// globe-markers.js keeps the row under the marker. On the first screen there is none.
import { situationKeys } from './factsheet.js';
import { subscribeGame } from './game.js';
import { showGovernmentSection } from './government.js';

const host = document.querySelector('.globe-signs');

if (host) {
    subscribeGame(game => {
        const keys = game.isChoosing ? [] : situationKeys(game, id => showGovernmentSection('situations', id));
        keys.forEach(key => key.classList.add('globe-sign'));
        host.replaceChildren(...keys);
    });
}

