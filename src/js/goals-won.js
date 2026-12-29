// goals-won.js - The goals the player has won so far, with any bloc (blocs.json goals), kept for good.
// They are kept apart from the saved game (save.js), as the next game replaces that one: each is won
// from the start in every game after it (game.js), so it is not counted, nor celebrated, once more.
import { readStored, writeStored } from './storage.js';

const GOALS_STORAGE_KEY = 'be-goals-won';

function readWon() {
    try {
        const saved = JSON.parse(readStored(GOALS_STORAGE_KEY) ?? '{}');
        return new Map(Object.entries(saved).filter(([, turn]) => Number.isInteger(turn)));
    } catch (error) {
        console.warn('[Goals] The goals won so far could not be read, so they are to be won again.', error);
        return new Map();
    }
}

// The turn each was won on, by its id, which no other bloc's goal has.
const wonOn = readWon();

// Keeps the goals a bloc has won. Returns whether any of them is new.
export function keepWon({ goals = {} }) {
    const fresh = Object.entries(goals).filter(([id, { won }]) => won !== null && !wonOn.has(id));
    if (!fresh.length) return false;
    fresh.forEach(([id, { won }]) => wonOn.set(id, won));
    writeStored(GOALS_STORAGE_KEY, JSON.stringify(Object.fromEntries(wonOn)));
    return true;
}

// Has a bloc at the start of a game (world.js) stand with the goals won with it before: each on the
// turn it was won then, with isEarlier, as that turn was another game's.
export function markWon({ goals = {} }) {
    Object.entries(goals).forEach(([id, stands]) => {
        if (stands.won === null && wonOn.has(id)) goals[id] = { ...stands, won: wonOn.get(id), isEarlier: true };
    });
}

