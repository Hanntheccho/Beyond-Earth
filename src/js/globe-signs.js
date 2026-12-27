// globe-signs.js - The situations of the player's bloc, by their signs, in a row under its marker on
// the globe (.globe-signs in index.html, globe.css), so how it stands shows with every window
// closed: the government window's own, in the same order (factsheet.js situationSigns). Pointing at
// one tells its name, as at a marker, and a press on it opens it in that window (government.js).
// globe-markers.js keeps the row under the marker. On the first screen there is none.
import { situationSigns } from './factsheet.js';
import { subscribeGame } from './game.js';
import { showGovernmentSection } from './government.js';

const host = document.querySelector('.globe-signs');

function signKey({ id, name, words, sign }) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'globe-sign btn-plain';
    key.dataset.label = name;
    key.title = `${name}, ${words}`;
    key.setAttribute('aria-label', `${key.title}. Opens it in the government window`);
    key.append(sign);
    key.addEventListener('click', () => showGovernmentSection('situations', id));
    return key;
}

if (host) {
    subscribeGame(game => {
        host.replaceChildren(...(game.isChoosing ? [] : situationSigns(game).map(signKey)));
    });
}

