// numbers.js - How the page writes a bloc's numbers and colors them, the same wherever
// they are: in the top bar (top-bar.js), the turn panel (turn.js), the ticker (ticker.js)
// and the fact sheets (factsheet.js), and in their gauges (gauges.js). Money is written by
// game-news.js, as it takes the bloc's currency, and so is a vote, which is never rounded
// up to a majority.
export const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// With a + before a gain; nothing at all goes without a sign.
export const signedFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
export const percent = value => `${Math.round(value * 100)}%`;
// A change in a value from 0 to 1, in percentage points. Rounded first, so a change too
// small to show reads as none rather than as a signed zero.
export const points = change => signedFormat.format(Math.round(change * 1000) / 10 || 0);

// A change smaller than this, in a value from 0 to 1, counts as none.
export const STILL = 0.0005;

// What a change is: "positive" for good news, "negative" for bad, "neutrale" for a
// neutral stat or no change at all. trend: "positive" when higher is better, "negative"
// when higher is worse.
export function toneOf(change, trend = 'positive') {
    if (trend === 'neutral' || Math.abs(change) < STILL) return 'neutrale';
    return (change > 0) === (trend !== 'negative') ? 'positive' : 'negative';
}

// What having more of a stat is (stats.json trend): good news ("positive"), bad
// ("negative"), or neither ("neutrale"), the tone of its meter.
export const natureOf = stat => (stat.trend === 'negative' ? 'negative' : stat.trend === 'neutral' ? 'neutrale' : 'positive');

