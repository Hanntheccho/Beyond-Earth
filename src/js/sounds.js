// sounds.js - The interface's sounds, made on the spot (Web Audio), so they need no files.
// They are deep, dark and smooth: pure low waves that swell and die away, and no noise,
// which would hiss like a brush. Each is a few of these (SOUNDS), and they share their
// parts, so they sound like one place: a blow (blow) for what is pressed or falls to, a hum
// (hum) that rises for what opens and falls for what closes, a low minor chord (chord) for
// what changes the bloc's course, and a dull bell (bell) for what lands. audio.js plays
// them, at the interface sounds' volume, and says which press makes which.

// ----------------------------------------------------------------- the parts

// A wave, a sine:
//   hz        its pitch, or [from, to] for one that slides
//   slide     how long the slide takes, in seconds
//   gain      how loud it is at its peak, against the others
//   at        how long after the press it starts, in seconds
//   attack    how long it takes to reach its peak, in seconds
//   seconds   how long it lasts, dying away from its peak

// A deep note: a wave and its overtones, each [its pitch against it, its loudness, how long
// it takes to die away]. Small speakers play none of the deep one, but these, and the ear
// makes out the rest. They rise and slide as one, as overtones that strayed from their note
// would flutter.
const deep = (overtones, { hz, gain, seconds, at, attack, slide = seconds }) => overtones
    .map(([factor, loudness, fade]) => ({ hz: [hz].flat().map(pitch => pitch * factor), slide, gain: gain * loudness, at, attack, seconds: attack + (seconds - attack) * fade }));

// A blow: a deep note that drops at once, and then holds as it dies away, its start just
// soft enough not to snap.
const BLOW_OVERTONES = [[1, 1, 1], [2, 0.45, 0.7], [3, 0.2, 0.5], [4, 0.08, 0.4]];
const DROP_SHARE = 0.3;
const blow = (hz, gain, seconds, at = 0) => deep(BLOW_OVERTONES, { hz, gain, seconds, at, attack: 0.008, slide: seconds * DROP_SHARE });
// A boom: a blow that sinks for as long as it lasts.
const boom = (hz, gain, seconds, at = 0) => deep(BLOW_OVERTONES, { hz, gain, seconds, at, attack: 0.012 });
// A hum: two deep notes a hair apart, so they slowly beat against each other, with more
// overtones than a blow, as it has no start to be heard by. One that slides does so for as long as
// it lasts, or gets there sooner (slide) and holds as it dies away.
const HUM_OVERTONES = [[1, 1, 1], [2, 0.65, 0.9], [3, 0.4, 0.8], [4, 0.22, 0.7], [5, 0.1, 0.6]];
const BEAT_HZ = 1.7;
const hum = (hz, gain, seconds, at = 0, attack = seconds * 0.3, slide = seconds) => [0, BEAT_HZ]
    .flatMap(apart => deep(HUM_OVERTONES, { hz: [hz].flat().map(pitch => pitch + apart), gain: gain / 2, seconds, at, attack, slide }));
// A bell: overtones that belong to no one note, the higher ones gone the sooner.
const BELL_OVERTONES = [[1, 1, 1], [2.4, 0.4, 0.6], [3.9, 0.15, 0.35]];
const bell = (hz, gain, seconds, at = 0) => deep(BELL_OVERTONES, { hz, gain, seconds, at, attack: 0.01 });

// The notes, in Hz: A, over three octaves, with the E and the C of its minor chord. The deep
// ones grate when they are close together, so a sound has one of them at a time, or A with
// its octaves; only the chord sets E and C over it, wide apart.
const [A0, A1, A2] = [27.5, 55, 110];
const [E1, E2, C3] = [41.2, 82.4, 130.8];
const B_FLAT1 = 58.3;
const chord = (gain, seconds, at = 0) => [A1, E2, C3].flatMap(hz => hum(hz, gain, seconds, at, 0.05));
// The same with its third a half step up, which turns it from dark to warm, for good news alone.
const C_SHARP3 = 138.6;
const warmChord = (gain, seconds, at, attack) => [A1, E2, C_SHARP3].flatMap(hz => hum(hz, gain, seconds, at, attack));

// ----------------------------------------------------------------- the sounds

// When the stamp of the enact key hits its line, in seconds: a moment before its animation
// has it there (factsheet-enact-stamp, factsheet.css), as speakers lag behind the screen.
const STAMP_SECONDS = 0.1;
// When what rises for a new game lands.
const LANDING_SECONDS = 0.7;
// When what a turn brings is heard, once the turn itself has rung out.
const NEWS_SECONDS = 0.7;
// How long what a fall brings down sinks before it lands.
const SINKING_SECONDS = 1.2;

const SOUNDS = {
    // Any key with no sound of its own.
    click: [...blow([130, 65], 0.3, 0.11)],
    // A switch, and what stays pressed: thrown up, or down.
    on: [...blow([88, 62], 0.2, 0.08), ...blow([140, 98], 0.24, 0.13, 0.07)],
    off: [...blow([140, 98], 0.2, 0.08), ...blow([80, 49], 0.32, 0.17, 0.07)],
    // What opens and closes inside a window: details, a treemap's levels.
    unfold: [...hum([78, 124], 0.18, 0.24, 0, 0.07)],
    fold: [...hum([124, 74], 0.14, 0.24, 0, 0.03)],
    // Windows, popups and menus: something big swings open, or shuts.
    open: [...hum([E1, A1], 0.28, 0.75, 0, 0.2), ...hum([E2, A2], 0.09, 0.65, 0, 0.2)],
    close: [...hum([A2, A1], 0.18, 0.26, 0, 0.04), ...blow([98, A1], 0.32, 0.55, 0.09), ...bell(A2, 0.05, 0.7, 0.09)],
    // A move that costs political capital: the coalition, a stance.
    commit: [...blow([98, A1], 0.34, 0.4), ...hum(A1, 0.1, 0.75, 0.02, 0.05), ...hum(C3, 0.04, 0.65, 0.02, 0.05)],
    // A dilemma's answer.
    decide: [...blow([104, A1], 0.44, 1.1), ...chord(0.09, 1.9, 0.03)],
    // A policy enacted: the stamp comes down, hits its line, and rings.
    enact: [
        ...hum([A0, A1], 0.2, STAMP_SECONDS + 0.04, 0, STAMP_SECONDS), ...blow([110, A1], 0.44, 0.75, STAMP_SECONDS),
        ...bell(A2, 0.12, 1.3, STAMP_SECONDS), ...hum(A1, 0.1, 1.1, STAMP_SECONDS, 0.03)
    ],
    // A move refused.
    refuse: [...hum(B_FLAT1, 0.24, 0.18, 0, 0.02), ...hum(A1, 0.26, 0.38, 0.2, 0.02)],
    // A key that asks to be pressed again: a horn, far off.
    warn: [...hum(98, 0.14, 0.4, 0, 0.08), ...hum(E2, 0.17, 1.1, 0.4, 0.08)],
    // A new game: something rises out of the deep, and lands.
    start: [
        ...hum([A0, A1], 0.28, LANDING_SECONDS + 0.12, 0, LANDING_SECONDS), ...hum([A1, A2], 0.09, LANDING_SECONDS + 0.12, 0, LANDING_SECONDS),
        ...blow([E2, A0], 0.46, 1.8, LANDING_SECONDS), ...chord(0.09, 2.6, LANDING_SECONDS)
    ],
    // A turn, a month gone by: a low boom that sinks as it fades, with a hum that sinks with
    // it, and a faint bell above both.
    turn: [...boom([92, 34], 0.56, 1.8), ...hum([92, 34], 0.14, 1.8, 0, 0.16), ...bell(165, 0.035, 1.6, 0.02)],
    // The government falls, on the heels of a turn: a new game's sound the other way round. Its chord
    // gives way, as the notes under it sink back into the deep, and lands there, with a dull bell.
    fall: [
        ...[E2, C3].flatMap(hz => hum(hz, 0.09, 1.6, NEWS_SECONDS, 0.05)),
        ...hum([A1, A0], 0.3, 3.6, NEWS_SECONDS, 0.45, SINKING_SECONDS), ...hum([A2, A1], 0.09, 3, NEWS_SECONDS, 0.3, SINKING_SECONDS),
        ...boom([E2, A0], 0.5, 2.6, NEWS_SECONDS + SINKING_SECONDS), ...bell(A2, 0.12, 2.8, NEWS_SECONDS + SINKING_SECONDS)
    ],
    // An event, or a dilemma that waits: two knocks at the door, and a hum left hanging.
    call: [...blow([110, 62], 0.34, 0.3, NEWS_SECONDS), ...blow([110, 62], 0.4, 0.45, NEWS_SECONDS + 0.24), ...hum(E2, 0.14, 2, NEWS_SECONDS + 0.3, 0.35)],
    // A crisis begins: a blow, and the ground slides away under it, to the note that fits it least.
    crisis: [
        ...blow([E2, A1], 0.36, 0.6, NEWS_SECONDS),
        ...hum([E2, B_FLAT1], 0.28, 3, NEWS_SECONDS, 0.15, 0.9), ...hum([2 * E2, 2 * B_FLAT1], 0.09, 2.6, NEWS_SECONDS, 0.15, 0.9)
    ],
    // A good situation begins: a warm chord swells, and dies away.
    boon: [...warmChord(0.1, 2.8, NEWS_SECONDS, 0.7)],
    // An election or a goal won: a new game's sound, in short and in warm. The first of a goal's rings
    // lands with it (globe.css).
    elected: [
        ...hum([A0, A1], 0.24, 0.62, NEWS_SECONDS, 0.5),
        ...blow([E2, A1], 0.44, 1.4, NEWS_SECONDS + 0.5), ...warmChord(0.1, 3, NEWS_SECONDS + 0.5, 0.05)
    ]
};

// ----------------------------------------------------------------- making them

// How far a sound's pitch strays each time it plays, either way, as a share of it, so one
// heard over and over is never quite the same.
const STRAY = 0.02;
// A level this close to silence counts as silence, as an exponential ramp cannot reach 0.
const SILENCE = 0.0001;
// The most the sounds may add up to: near it, they are gently pressed down rather than cut
// off, so many at once never crackle.
const CEILING = 2;
const CURVE_POINTS = 1025;

// Made for the first sound, a press, as browsers ask for one before any audio plays:
// { context, out }, with out what every sound goes through.
let stage = null;

function makeStage(Context) {
    const context = new Context();
    const out = context.createGain();
    out.gain.value = 1 / CEILING;
    const bend = context.createWaveShaper();
    bend.curve = Float32Array.from({ length: CURVE_POINTS }, (_, i) => Math.tanh(CEILING * (i / (CURVE_POINTS - 1) * 2 - 1)));
    out.connect(bend).connect(context.destination);
    return { context, out };
}

// Plays one wave of a sound that starts at start, its pitch strayed by pitch.
function playWave({ context, out }, start, pitch, volume, { hz, slide, gain, seconds, at, attack }) {
    const from = start + at;
    const to = from + seconds;
    const source = context.createOscillator();
    const [first, last] = hz;
    source.frequency.setValueAtTime(first * pitch, from);
    if (last !== undefined) source.frequency.exponentialRampToValueAtTime(last * pitch, from + slide);
    const level = context.createGain();
    // It rises evenly, as one that rose as it falls would snap at its peak.
    level.gain.setValueAtTime(0, from);
    level.gain.linearRampToValueAtTime(Math.max(gain * volume, SILENCE), from + attack);
    level.gain.exponentialRampToValueAtTime(SILENCE, to);
    source.connect(level).connect(out);
    source.start(from);
    source.stop(to);
}

// Plays a sound, one of SOUNDS, at a volume from 0 to 1. A browser that cannot make it stays
// silent.
export function makeSound(name, volume) {
    const waves = SOUNDS[name];
    if (!waves) {
        console.warn(`[Sounds] There is no sound "${name}" (sounds.js SOUNDS).`);
        return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || !(volume > 0)) return;
    try {
        stage ??= makeStage(Context);
        const { context } = stage;
        if (context.state === 'suspended') context.resume().catch(() => {});
        const pitch = 1 + (Math.random() * 2 - 1) * STRAY;
        const start = context.currentTime;
        waves.forEach(item => playWave(stage, start, pitch, volume, item));
    } catch (error) {
        console.error(`[Sounds] "${name}" could not be played.`, error);
    }
}

