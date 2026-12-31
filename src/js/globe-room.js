// globe-room.js - How big the globe is at its smallest, which is how it starts (globe.js): as big as
// it can be with the rings of the bloc played round it (bloc-rings.js) in the room that the panels
// docked to the screen leave free round its middle (.bloc-rings, bloc-rings.css), up to
// GLOBE_RADIUS. On a screen where that would make it smaller than LEAST_RADIUS, there are no rings,
// and it has its full size, whatever lies over it.

// All in px.
const GLOBE_RADIUS = 240;
const LEAST_RADIUS = 175;
// How far out from its edge the rings reach.
export const RINGS_REACH = 65;

const free = document.querySelector('.bloc-rings');

// The globe's radius, and whether the rings have room round it.
export function globeRoom() {
    const reach = free ? Math.min(free.clientWidth, free.clientHeight) / 2 : 0;
    const radius = Math.min(GLOBE_RADIUS, reach - RINGS_REACH);
    return radius < LEAST_RADIUS ? { radius: GLOBE_RADIUS, hasRings: false } : { radius, hasRings: true };
}

