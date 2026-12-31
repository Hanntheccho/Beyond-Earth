/**
 * BYOND UNiTY HTML — Main Entry Point
 * Consolidates all interactive components and initialization.
 */

// 1. Core Services (Loading, Localization & Data)
// The loading screen goes first: the other modules tell it what to wait for.
import './js/loading-screen.js';
import './js/loc.js';
import './js/viewport-visibility.js';
import './js/simulation.js';
import './js/game.js';

// 2. Visualization Components
import './js/globe.js';
import './js/treemap.js';
import './js/globe-markers-link.js';

// 3. UI Components & Logic
import './js/feed-panels.js';
import './js/pois.js';
import './js/audio.js';
import './js/theme-toggle.js';
import './js/glitch.js';
import './js/options-menu.js';
import './js/display-options.js';
import './js/view-window.js';
import './js/view-toggle.js';
import './js/government.js';
import './js/events.js';
import './js/top-bar.js';
import './js/turn.js';
import './js/tooltips.js';
import './js/ticker.js';
import './js/globe-signs.js';
import './js/bloc-rings.js';
import './js/start.js';
import './js/end.js';
import './js/win.js';

// Load and register the dataset feeds after their consumers have initialized.
import './js/feed-loader.js';

console.log('[BYOND UNiTY HTML] System initialized.');

