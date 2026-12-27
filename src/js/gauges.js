// gauges.js - Gauges (.gauge, gauges.css): one of a bloc's numbers at a glance, the same in
// the top bar (top-bar.js) and in the fact sheets (factsheet.js): its icon if it has one,
// its value with its unit and how far it moves, over its name, a sparkline of its past if
// it is given one, and a meter along its foot (meter.js), with its marks, if any. A gauge that
// does something when pressed has a key, which covers it all but its signs: those can be keys of
// their own, which no key can hold.
import { iconText, plainText } from './game-news.js';
import { createMeter, paint } from './meter.js';
import { createSparkline, updateSparkline } from './sparkline.js';

// A gauge: { node, key, fill }, its element, its key, or null without one, and what fills it anew.
// options:
//   icon      its icon's path, if any
//   label     its name, which fill can change
//   title     its tooltip, its key's if it has one
//   press     what a press on it runs, if anything, which gives the gauge its key; and does,
//             what that does, in words, for a screen reader
// fill() takes, each one left out for what the gauge goes without:
//   label     its name anew
//   value     its value, as text, and unit, after it, which can hold marks (game-news.js)
//   change    how far it moves, as text; tone, "positive", "negative" or "neutrale", the
//             color of that, its sign's by default; and per, over what, for a screen reader
//   level     how full its meter is, from 0 to 1; nature, the tone of having more of it,
//             which colors the meter (the text color without one)
//   line      the level of a line to cross, if there is one, and heading, where it is heading,
//             if anywhere, { value, level, tone } (heading.js), which a screen reader hears
//             too: each a mark on the meter (meter.js)
//   state     "positive" or "negative" for good or bad news as it stands, such as money
//             that comes in, a debt, or a stat in its crisis, which colors its value and its
//             meter
//   signs     the nodes that go at the end of its name's line, such as the sign of a crisis,
//             which can be keys
//   history   its past, oldest first, for its sparkline; trend, the sparkline's tone
export function createGauge({ icon = '', label = '', title = '', does = '', press = null }) {
    const span = (className, text = '') => {
        const node = document.createElement('span');
        node.className = className;
        node.textContent = text;
        return node;
    };
    const node = document.createElement('div');
    node.className = 'gauge';
    const key = press ? document.createElement('button') : null;
    if (key) {
        key.type = 'button';
        key.className = 'gauge-key btn-plain';
        key.addEventListener('click', () => press());
        node.append(key);
    }
    if (title) (key ?? node).title = title;
    if (icon) {
        const image = document.createElement('img');
        image.src = icon;
        image.alt = '';
        node.append(image);
    }
    const figures = span('gauge-figures');
    const [valueEl, unitEl, changeEl] = ['gauge-value', 'gauge-unit', 'gauge-change'].map(name => span(name));
    figures.append(valueEl, ' ', unitEl, ' ', changeEl);
    const labelEl = span('gauge-label', label);
    const signsEl = span('gauge-signs');
    node.append(figures, labelEl, signsEl);
    // Its key says them to a screen reader (fill).
    if (key) [figures, labelEl].forEach(part => part.setAttribute('aria-hidden', 'true'));
    let meter = null;
    let spark = null;

    function fill({ label: name, value, unit = '', change = '', tone, per = '', level = null, nature = '', line = null, heading = null, state = '', signs = [], history = null, trend = 'neutrale' }) {
        if (name !== undefined) labelEl.textContent = name;
        signsEl.replaceChildren(...signs);
        node.classList.toggle('has-signs', signs.length > 0);
        valueEl.textContent = value;
        unitEl.replaceChildren(...iconText(unit));
        changeEl.textContent = change;
        paint(valueEl, state);
        paint(changeEl, tone ?? (change.startsWith('+') ? 'positive' : change.startsWith('-') ? 'negative' : 'neutrale'));
        if (level !== null) {
            if (!meter) {
                meter = createMeter('gauge-meter');
                node.append(meter.node);
            }
            meter.fill({ level, tone: state || nature, line, heading });
        }
        if (history && history.length > 1) {
            spark ??= createSparkline(node, 'gauge-spark');
            updateSparkline(spark, history, trend === 'neutrale' ? null : trend === 'positive');
        }
        key?.setAttribute('aria-label', `${labelEl.textContent}: ${value}${unit ? ` ${plainText(unit)}` : ''}${change ? `, ${change} ${per}`.trimEnd() : ''}${heading ? `, heading for ${heading.value}` : ''}. ${does}`);
        return node;
    }
    return { node, key, fill };
}

