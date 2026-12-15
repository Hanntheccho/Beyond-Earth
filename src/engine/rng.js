// rng.js - The seeded random numbers behind every chance the engine rolls (a law that
// fails, a risk that brings the government down). The same seed always plays the same
// game, so a run can be repeated and a saved game can resume where it stopped.
//
// The generator is Mulberry32: its whole state is one 32-bit number, which next()
// advances. state() reads that number and createRng(state) resumes from it, which is
// how a game state keeps its place in the sequence (state.rngState, see state.js).
export function createRng(seed = 0) {
    let current = Number(seed) >>> 0;
    return {
        // A number from 0 (included) to 1 (excluded).
        next() {
            current = (current + 0x6D2B79F5) >>> 0;
            let t = current;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        },
        state() {
            return current;
        }
    };
}

