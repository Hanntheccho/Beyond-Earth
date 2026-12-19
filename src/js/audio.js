// audio.js - Background music and interface sounds, each with an on/off toggle and a
// volume slider in the options menu. Every choice is remembered between visits. The
// interface sounds are the click, and the turn's own, heavier sound (playTurnSound), which
// the turn key plays in place of the click (turn.js).
import { readFlag, readPercent, writeFlag, writeStored } from './storage.js';

const MUSIC_STORAGE_KEY = 'be-music';
const MUSIC_VOLUME_STORAGE_KEY = 'be-music-volume';
const SFX_STORAGE_KEY = 'be-sfx';
const SFX_VOLUME_STORAGE_KEY = 'be-sfx-volume';

// Clicks on these play the click sound (globe markers are buttons too; the ticker opens
// and closes the market), but on the turn key, which plays its own (turn.js).
const CLICK_SOUND_TARGETS = 'button, input[type="checkbox"], .treemap-tile.has-children, .ticker';
const OWN_SOUND = '#turn-key';

const backgroundMusic = document.getElementById('music');
const clickSound = document.getElementById('audio');
const musicToggle = document.getElementById('music-toggle');
const sfxToggle = document.getElementById('sfx-toggle');

// Volume slider, 0 to 100, applied to one audio element.
function bindVolume(audio, input, readout, storageKey) {
    function apply(percent, save) {
        if (audio) audio.volume = percent / 100;
        if (input) input.value = String(percent);
        if (readout) readout.textContent = `${percent}%`;
        if (save) writeStored(storageKey, String(percent));
    }

    apply(readPercent(storageKey), false);
    input?.addEventListener('input', () => apply(Number(input.value), true));
}

// ---------------------------------------------------------------- music

// Music is off until the player turns it on. The toggle is a checkbox: checked means on.
let musicWanted = readFlag(MUSIC_STORAGE_KEY, false);

function setMusicWanted(isOn) {
    musicWanted = isOn;
    writeFlag(MUSIC_STORAGE_KEY, isOn);
    if (musicToggle) musicToggle.checked = isOn;
}

if (musicToggle) musicToggle.checked = musicWanted;
bindVolume(backgroundMusic, document.getElementById('music-volume'),
    document.getElementById('music-volume-readout'), MUSIC_VOLUME_STORAGE_KEY);

// Browsers only allow audio after a user gesture. If music was left on last visit,
// it starts with the first click or key press.
const firstGesture = new AbortController();
function resumeMusic() {
    firstGesture.abort();
    if (musicWanted && backgroundMusic?.paused) backgroundMusic.play().catch(() => {});
}
document.addEventListener('click', resumeMusic, { signal: firstGesture.signal });
document.addEventListener('keydown', resumeMusic, { signal: firstGesture.signal });

musicToggle?.addEventListener('change', () => {
    setMusicWanted(musicToggle.checked);
    if (!backgroundMusic) return;
    if (musicWanted) {
        // Playback was refused, so show the toggle as off again.
        backgroundMusic.play().catch(() => setMusicWanted(false));
    } else {
        backgroundMusic.pause();
    }
});

// ----------------------------------------------------- interface sounds

// On by default, with their own volume.
let sfxWanted = readFlag(SFX_STORAGE_KEY, true);
if (sfxToggle) sfxToggle.checked = sfxWanted;
bindVolume(clickSound, document.getElementById('sfx-volume'),
    document.getElementById('sfx-volume-readout'), SFX_VOLUME_STORAGE_KEY);

sfxToggle?.addEventListener('change', () => {
    sfxWanted = sfxToggle.checked;
    writeFlag(SFX_STORAGE_KEY, sfxWanted);
});

// Plays the click sound from its start, while the interface sounds are on.
export function playClickSound() {
    if (!clickSound || !sfxWanted) return;
    try {
        clickSound.currentTime = 0;
        clickSound.play().catch(() => {});
    } catch (error) {
        console.error('Click sound failed:', error);
    }
}

document.body.addEventListener('click', event => {
    const target = event.target.closest?.(CLICK_SOUND_TARGETS);
    if (target && !target.matches(OWN_SOUND)) playClickSound();
});

// ---------------------------------------------------------------- turn sound

// The turn's own sound, heavier than a click, made on the spot (Web Audio), so it needs no
// file: a low boom that sinks as it fades, under a dark rumble of noise whose filter
// closes as it swells and dies, and a faint, out-of-tune ring above both. It lasts
// TURN_SECONDS. Its parts' loudness is set against each other here, and the whole follows
// the interface sounds' volume (the click's), at TURN_GAIN of it, which keeps a sound this
// low as loud to the ear as the click.
const TURN_SECONDS = 1.8;
const TURN_GAIN = 0.8;
// The boom: a sine from its first pitch down to its last, in Hz, at its loudness, which it
// reaches within its attack, in seconds.
const BOOM_HZ = [92, 34];
const BOOM_GAIN = 0.9;
const BOOM_ATTACK_SECONDS = 0.01;
// The rumble: noise through a low-pass filter from its first cutoff down to its last, in
// Hz, swelling to its loudness after RUMBLE_SWELL_SECONDS, then dying away.
const RUMBLE_HZ = [900, 90];
const RUMBLE_GAIN = 0.35;
const RUMBLE_SWELL_SECONDS = 0.12;
// The ring: two triangle waves a little apart, in Hz, faint, which beat against each other,
// reaching their loudness within their attack, in seconds.
const RING_HZ = [311, 329];
const RING_GAIN = 0.05;
const RING_ATTACK_SECONDS = 0.05;
// A level this close to silence counts as silence, as an exponential ramp cannot reach 0.
const SILENCE = 0.0001;

// Made on the first turn, a user's gesture, which browsers ask before any audio plays.
let audioContext = null;
let noise = null;

// A stretch of white noise, made once and looped for every rumble.
function noiseBuffer(context) {
    if (noise) return noise;
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return noise;
}

// A gain that rises from silence to level within attack seconds of start, then dies away to
// silence by end.
function envelope(context, level, start, attack, end) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(SILENCE, start);
    gain.gain.exponentialRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(SILENCE, end);
    return gain;
}

// Plays the turn's sound, while the interface sounds are on and the browser can make it.
export function playTurnSound() {
    if (!sfxWanted) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
        audioContext ??= new Context();
        if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
        const context = audioContext;
        const start = context.currentTime;
        const end = start + TURN_SECONDS;
        const out = context.createGain();
        out.gain.value = (clickSound?.volume ?? 1) * TURN_GAIN;
        out.connect(context.destination);

        const boom = context.createOscillator();
        boom.type = 'sine';
        boom.frequency.setValueAtTime(BOOM_HZ[0], start);
        boom.frequency.exponentialRampToValueAtTime(BOOM_HZ[1], end);
        boom.connect(envelope(context, BOOM_GAIN, start, BOOM_ATTACK_SECONDS, end)).connect(out);
        boom.start(start);
        boom.stop(end);

        const rumble = context.createBufferSource();
        rumble.buffer = noiseBuffer(context);
        rumble.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(RUMBLE_HZ[0], start);
        filter.frequency.exponentialRampToValueAtTime(RUMBLE_HZ[1], end);
        rumble.connect(filter).connect(envelope(context, RUMBLE_GAIN, start, RUMBLE_SWELL_SECONDS, end)).connect(out);
        rumble.start(start);
        rumble.stop(end);

        RING_HZ.forEach(hz => {
            const ring = context.createOscillator();
            ring.type = 'triangle';
            ring.frequency.value = hz;
            ring.connect(envelope(context, RING_GAIN, start, RING_ATTACK_SECONDS, end)).connect(out);
            ring.start(start);
            ring.stop(end);
        });
    } catch (error) {
        console.error('Turn sound failed:', error);
    }
}

