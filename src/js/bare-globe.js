// bare-globe.js - The globe with nothing left on it but the emblem of the bloc played: the other
// markers and the signs under it (globe-markers.js, globe-signs.js) fade out (body.is-bare, globe.css),
// however far it is zoomed in,
// from the fall of a government until it is left behind (end.js), and for a while as a goal is won
// (win.js), and then back in (body.is-returning).

// How long they are given to fade back in, in ms: a little more than it takes (globe.css).
const RETURN_MS = 700;

let timer = 0;

export function bareGlobe(isBare) {
    const { classList } = document.body;
    if (isBare === classList.contains('is-bare')) return;
    clearTimeout(timer);
    classList.toggle('is-bare', isBare);
    classList.toggle('is-returning', !isBare);
    if (!isBare) timer = setTimeout(() => classList.remove('is-returning'), RETURN_MS);
}

