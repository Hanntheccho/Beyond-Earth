// bare-globe.js - The globe with nothing left on it but the emblem of the bloc played: the other
// markers and the signs under it (globe-markers.js, globe-signs.js) go (body.is-bare, globe.css), from
// the fall of a government until it is left behind (end.js), and for a while as a goal is won (win.js),
// and then come back (body.is-returning), a few at a time both ways.

// How long they take to come back, in ms, the last of them included (globe.css).
const RETURN_MS = 1200;

let timer = 0;

export function bareGlobe(isBare) {
    const { classList } = document.body;
    if (isBare === classList.contains('is-bare')) return;
    clearTimeout(timer);
    classList.toggle('is-bare', isBare);
    classList.toggle('is-returning', !isBare);
    if (!isBare) timer = setTimeout(() => classList.remove('is-returning'), RETURN_MS);
}

