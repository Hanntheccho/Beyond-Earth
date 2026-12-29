#!/usr/bin/env node
// Project sanity checks. Put this file in tools/ and run it from anywhere:
//
//   node tools/validate.mjs          errors and warnings
//   node tools/validate.mjs --info   also lists POI stubs and which POIs have globe markers
//
// Errors are things that break the page and make the exit code 1. Warnings are
// suspicious but not fatal. Needs Node 20.10 or newer (for the JSON import syntax),
// and no packages.
//
// What it cannot do: it checks syntax, not undefined variables. For that class
// of bug (a leftover constant after a rename, say) use ESLint with "no-undef".

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOW_INFO = process.argv.includes('--info');

const errors = [];
const warnings = [];
const infos = [];
const error = (area, message) => errors.push(`[${area}] ${message}`);
const warn = (area, message) => warnings.push(`[${area}] ${message}`);
const info = (area, message) => infos.push(`[${area}] ${message}`);

const abs = (...parts) => path.join(ROOT, ...parts);
const exists = file => fs.existsSync(file);
const read = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
// Absolute URLs, protocol-relative URLs, data: URIs and in-page anchors are not local files.
const isExternal = ref => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref);
const stripQuery = ref => ref.split(/[?#]/)[0];

function readJson(rel) {
    const file = abs(rel);
    if (!exists(file)) {
        error('files', `${rel} is missing`);
        return null;
    }
    try {
        return JSON.parse(read(file));
    } catch (e) {
        error('json', `${rel}: ${e.message}`);
        return null;
    }
}

// Every top-level key of a JSON object, in file order and however the file is laid
// out (one key per line, several on one line, any indentation). JSON.parse keeps only
// the last duplicate, so duplicates can only be found by walking the raw text.
function topLevelKeys(text) {
    const keys = [];
    const isObject = text.trimStart().startsWith('{');
    let depth = 0;
    let expectKey = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
            let end = i + 1;
            while (end < text.length && text[end] !== '"') end += text[end] === '\\' ? 2 : 1;
            if (depth === 1 && expectKey) {
                keys.push(JSON.parse(text.slice(i, end + 1)));
                expectKey = false;
            }
            i = end;
        } else if (ch === '{' || ch === '[') {
            depth++;
            if (depth === 1) expectKey = isObject;
        } else if (ch === '}' || ch === ']') {
            depth--;
        } else if (ch === ',' && depth === 1) {
            expectKey = isObject;
        }
    }
    return keys;
}

// ---------------------------------------------------------------- localization

function checkLocalization() {
    const manifest = readJson('data/loc/manifest.json');
    if (!Array.isArray(manifest)) return {};

    const merged = {};
    const origin = {};
    manifest.forEach(file => {
        const rel = `data/loc/${file}`;
        if (!exists(abs(rel))) {
            error('loc', `${rel} is listed in manifest.json but does not exist`);
            return;
        }
        const text = read(abs(rel));
        let data;
        try {
            data = JSON.parse(text);
        } catch (e) {
            error('loc', `${rel}: invalid JSON (${e.message})`);
            return;
        }

        // JSON.parse silently keeps the last duplicate, so scan the raw text.
        const seen = new Set();
        for (const key of topLevelKeys(text)) {
            if (seen.has(key)) error('loc', `${rel}: duplicate key "${key}"`);
            seen.add(key);
        }

        Object.keys(data).forEach(key => {
            if (key in merged) warn('loc', `"${key}" is in both ${origin[key]} and ${rel}; the later file wins`);
            merged[key] = data[key];
            origin[key] = rel;
        });
    });

    // JSON files in data/loc/ that the manifest does not load (the quotes and the keyword
    // lists are loaded separately).
    fs.readdirSync(abs('data/loc'))
        .filter(f => f.endsWith('.json') && f !== 'manifest.json' && f !== 'quotes.json' && !f.startsWith('keywords-'))
        .filter(f => !manifest.includes(f))
        .forEach(f => warn('loc', `data/loc/${f} is not listed in manifest.json, so it is never loaded`));

    const seenKeywords = new Map();
    ['keywords-ph1.json', 'keywords-ph2.json', 'keywords-ph3.json'].forEach(file => {
        const list = readJson(`data/loc/${file}`);
        if (!list) return;

        if (!Array.isArray(list) || list.some(item => typeof item !== 'string')) {
            error('loc', `data/loc/${file} must be an array of strings`);
            return;
        }

        list.forEach(keyword => {
            // A leading "=" makes loc.js match the keyword with exact case.
            const exactCase = keyword.startsWith('=');
            const word = exactCase ? keyword.slice(1) : keyword;
            if (!word) {
                error('loc', `data/loc/${file} has an empty keyword ("${keyword}")`);
                return;
            }
            if (exactCase && word.toLowerCase() === word) {
                warn('loc', `keyword "${keyword}" in ${file} is exact-case but has no capital letters, so "=" changes nothing`);
            }
            if (seenKeywords.has(word)) {
                warn('loc', `keyword "${word}" is in both ${seenKeywords.get(word)} and ${file}`);
            } else {
                seenKeywords.set(word, file);
            }
        });
    });

    return merged;
}

// The quotes (src/js/loc.js): each has its words, in plain text, who said them, and the ids
// of the events and the POIs it opens, if any, one quote each. A popup that already has the
// words in its text would say them twice.
const QUOTE_FIELDS = new Set(['text', 'by', 'on']);

function checkQuotes(loc) {
    const rel = 'data/loc/quotes.json';
    const list = readJson(rel);
    if (!list) return;
    if (!Array.isArray(list)) {
        error('quotes', `${rel} must contain an array, so no quote shows`);
        return;
    }
    const events = readJson('data/model/events.json')?.events;
    const eventIds = new Set((Array.isArray(events) ? events : []).map(event => event?.id));
    const isText = value => typeof value === 'string' && value.trim() !== '';
    const wordsOf = text => text.replace(/<[^>]*>/g, ' ').toLowerCase().match(/[\p{L}\p{N}']+/gu)?.join(' ') ?? '';

    const said = new Map(); // words -> the quote that has them
    const shown = new Map(); // id -> the quote it shows
    let waiting = 0;
    list.forEach((quote, index) => {
        const at = `${rel} quote #${index + 1}`;
        if (!quote || typeof quote !== 'object' || Array.isArray(quote)) {
            error('quotes', `${at} must be an object with a text and a by`);
            return;
        }
        ['text', 'by'].forEach(field => {
            if (!isText(quote[field])) error('quotes', `${at} has no "${field}", ${field === 'text' ? 'what was said' : 'who said it'}`);
            else if (/<[a-z/!]|&#?\w+;/i.test(quote[field])) warn('quotes', `${at}: its ${field} has markup, which shows as it is written`);
        });
        const unknown = Object.keys(quote).filter(field => !QUOTE_FIELDS.has(field));
        if (unknown.length) warn('quotes', `${at}: unknown field(s) ${unknown.join(', ')} are ignored`);

        const words = isText(quote.text) ? wordsOf(quote.text) : '';
        if (words && said.has(words)) warn('quotes', `${at} says the same as #${said.get(words)}`);
        else if (words) said.set(words, index + 1);

        if (quote.on === undefined) {
            waiting++;
            return;
        }
        if (!Array.isArray(quote.on)) {
            error('quotes', `${at}: "on" must be a list of event and POI ids`);
            return;
        }
        quote.on.forEach(id => {
            const description = loc[`${id}-desc`];
            if (!eventIds.has(id) && typeof description !== 'string') {
                error('quotes', `${at}: "${id}" is neither an event (data/model/events.json) nor a POI with a description, so the quote does not show there`);
                return;
            }
            if (typeof description === 'string' && words && wordsOf(description).includes(words)) {
                warn('quotes', `${at}: the description of "${id}" already has its words, so the popup says them twice`);
            }
            if (shown.has(id)) warn('quotes', `"${id}" is given both quote #${shown.get(id)} and #${index + 1}; only the later one shows`);
            shown.set(id, index + 1);
        });
    });
    // The quotes inside the descriptions, which are signed too.
    Object.keys(loc).forEach(key => {
        const inside = typeof loc[key] === 'string' ? loc[key].match(/<blockquote>.*?<\/blockquote>/gs) ?? [] : [];
        if (inside.some(text => !/<cite>[^<]/.test(text))) warn('quotes', `"${key}" has a quote with no <cite>, so it does not say whose words they are`);
    });
    eventIds.forEach(id => {
        if (id && !shown.has(id)) info('quotes', `event "${id}" has no quote, so its window opens without one`);
    });
    if (waiting) info('quotes', `${waiting} of the ${list.length} quotes are on nothing yet, so they never show`);
}

// ------------------------------------------------------------------------ POIs

// Same rules as src/js/poi-data.js, which logs and drops a bad field (or the whole entry,
// for a bad id), so a problem that loses a marker or a popup's background is an error
// here. A globe marker opens its POI's popup (src/js/pois.js).
const POI_FIELDS = new Set(['id', 'kind', 'icon', 'background', 'children', 'globe', 'dataKey']);

// The kinds of things a POI can be about (poi-data.js KIND_NAMES), or null if not found.
function poiKinds() {
    const file = abs('src/js/poi-data.js');
    const block = exists(file) && /^const KIND_NAMES = \{([\s\S]*?)^\};/m.exec(read(file));
    return block ? [...block[1].matchAll(/^\s*([A-Za-z_$][\w$]*)\s*:/gm)].map(match => match[1]) : null;
}

function checkPois(loc) {
    const rel = 'data/pois.json';
    const hasText = key => typeof loc[key] === 'string';
    const list = readJson(rel);
    if (list && !Array.isArray(list)) error('pois', `${rel} must contain an array`);

    // The tags a POI's dataKey can name: the blocs', whose numbers its popup then shows
    // (src/js/factsheet.js).
    const blocTags = new Set([readJson('data/bloc-data.json')?.children].flat().map(bloc => bloc?.tag).filter(Boolean));

    // What each POI is about gives its title its icon, assets/kinds/<kind>.svg.
    const poiKindNames = poiKinds();
    if (!poiKindNames) warn('modules', 'src/js/poi-data.js: KIND_NAMES was not found, so the kinds in data/pois.json were not checked');
    (poiKindNames ?? []).forEach(kind => {
        if (!exists(abs(`assets/kinds/${kind}.svg`))) error('assets', `the kind "${kind}" has no icon, assets/kinds/${kind}.svg, so the titles of the POIs about one show a broken image`);
    });
    const checkKind = (where, kind) => {
        if (poiKindNames && !poiKindNames.includes(kind)) error('pois', `${where}: its kind, ${JSON.stringify(kind) ?? 'which is missing'}, must be one of ${poiKindNames.join(', ')}, so its title has no icon`);
    };

    const ids = new Set();
    const shown = [];
    const parentOf = new Map();
    const withMarker = [];
    const withoutMarker = [];
    (Array.isArray(list) ? list : []).forEach((entry, index) => {
        if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id) {
            error('pois', `${rel} entry #${index} has no id, so it is skipped`);
            return;
        }
        const { id } = entry;
        const where = `POI "${id}"`;
        if (ids.has(id)) {
            error('pois', `${where} appears more than once in ${rel}; only the first is used`);
            return;
        }
        ids.add(id);

        const unknown = Object.keys(entry).filter(field => !POI_FIELDS.has(field));
        if (unknown.length) warn('pois', `${where}: unknown field(s) ${unknown.join(', ')} are ignored`);
        checkKind(where, entry.kind);

        if (!hasText(id)) {
            warn('pois', `${where} has no "${id}" localization, so its popup has no title${entry.globe !== undefined ? ' and its globe marker is labeled with its id' : ''}`);
        }
        if (!hasText(`${id}-desc`)) {
            error('pois', `${where} has no "${id}-desc", so it has no popup${entry.globe !== undefined ? ' and its globe marker opens nothing' : ''}`);
        }

        const hasIcon = typeof entry.icon === 'string' && entry.icon.length > 0;
        if (entry.icon !== undefined && !hasIcon) {
            error('pois', `${where}: "icon" must be a non-empty path`);
        } else if (hasIcon && !exists(path.resolve(ROOT, stripQuery(entry.icon)))) {
            // poi-data.js resolves icons against the project root.
            error('pois', `${where}: icon "${entry.icon}" not found (resolved from the project root)`);
        }

        if (entry.background !== undefined) {
            const background = entry.background;
            if (!background || typeof background !== 'object' || Array.isArray(background)) {
                error('pois', `${where}: "background" must be an object, so its popup has no background`);
            } else {
                if (!Number.isFinite(background.size) || background.size <= 0 || background.size > 100) {
                    error('pois', `${where}: background size must be a percentage above 0 and at most 100, so its popup has no background`);
                }
                if (!hasIcon) error('pois', `${where}: a background needs an icon, so its popup has no background`);
            }
        }

        if (entry.children !== undefined) {
            if (!entry.children || typeof entry.children !== 'object' || Array.isArray(entry.children)) {
                error('pois', `${where}: "children" must be an object, { id: kind }, so the titles of its nested POIs have no icons`);
            } else {
                Object.entries(entry.children).forEach(([child, kind]) => {
                    checkKind(`${where}: child "${child}"`, kind);
                    if (parentOf.has(child)) warn('pois', `"${child}" is a child of both "${parentOf.get(child)}" and "${id}"`);
                    else parentOf.set(child, id);
                    if (!hasText(`${child}-desc`)) {
                        warn('pois', `${where}: child "${child}" has no "${child}-desc", so it has nothing to show`);
                    } else if (!hasText(child)) {
                        error('pois', `${where}: child "${child}" has no "${child}" localization, so its tooltip has no title`);
                    }
                });
            }
        }

        if (entry.dataKey !== undefined) {
            if (typeof entry.dataKey !== 'string' || !entry.dataKey) {
                error('pois', `${where}: "dataKey" must be a non-empty tag, so its popup has no fact sheet`);
            } else if (!blocTags.has(entry.dataKey)) {
                warn('pois', `${where}: dataKey "${entry.dataKey}" is not the tag of a bloc in data/bloc-data.json, so the data side of its popup is empty; only a bloc's popup has one, as a corp's numbers and market links are in the market window (src/js/feed-panels.js)`);
            }
        }

        if (entry.globe === undefined) {
            withoutMarker.push(id);
            return;
        }
        const globe = entry.globe;
        if (!globe || typeof globe !== 'object' || Array.isArray(globe)) {
            error('pois', `${where}: "globe" must be an object, so it has no globe marker`);
            return;
        }
        const number = (field, ok, rule) => {
            if (!Number.isFinite(globe[field]) || !ok(globe[field])) error('pois', `${where}: globe ${field} ${rule}, so it has no globe marker`);
        };
        number('lat', v => v >= -90 && v <= 90, 'must be a number from -90 to 90');
        number('lon', v => v >= -180 && v <= 180, 'must be a number from -180 to 180');
        number('altitudeKm', v => v >= 0 && v <= 100000, 'must be a number from 0 to 100000');
        number('size', v => v > 0 && v <= 256, 'must be above 0 and at most 256');
        if (!hasIcon) error('pois', `${where}: a globe marker needs an icon, so it has no globe marker`);
        withMarker.push(id);
        // Its marker opens its popup, from which its links reach further POIs.
        if (hasText(`${id}-desc`)) shown.push(id);
    });

    parentOf.forEach((parent, child) => {
        if (ids.has(child)) warn('pois', `"${child}" is both a POI of its own and a child of "${parent}"`);
    });

    // Nested POI ids are their parent's id plus a number ("poiFRA" -> "poiFRA001").
    const isNestedId = (key, parent) => key.startsWith(parent) && /^\d+$/.test(key.slice(parent.length));
    ids.forEach(id => {
        if (!id.startsWith('poi')) warn('pois', `POI "${id}" does not start with "poi" like the other ids`);
    });
    parentOf.forEach((parent, child) => {
        if (!isNestedId(child, parent)) warn('pois', `child "${child}" of "${parent}" is not named "${parent}" plus a number`);
    });

    // Localized names that look like POIs but that no entry in data/pois.json uses.
    Object.keys(loc).filter(key => key.startsWith('poi') && !key.endsWith('-desc')).forEach(key => {
        if (ids.has(key) || parentOf.has(key)) return;
        const parent = [...ids].find(id => isNestedId(key, id));
        if (parent) {
            warn('pois', `"${key}" is localized but not in the "children" of "${parent}" in ${rel}, so its title has no icon`);
        } else {
            warn('pois', `"${key}" is localized but not in ${rel}, so it never appears`);
        }
    });

    Object.keys(loc).filter(k => k.endsWith('-desc')).forEach(descKey => {
        const base = descKey.slice(0, -5);
        const text = loc[descKey];
        if (typeof text !== 'string') return;
        const isPoiKey = ids.has(base) || parentOf.has(base) || base.startsWith('poi');
        if (isPoiKey && typeof loc[base] !== 'string') {
            error('pois', `"${descKey}" has no matching title key "${base}"`);
        }
    });

    // The images in the texts, such as a heading's icon (src/css/typography.css), which
    // resolve against the page.
    Object.entries(loc).forEach(([key, text]) => {
        for (const [, src] of String(text).matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/g)) {
            if (!isExternal(src) && !exists(abs(stripQuery(src)))) error('assets', `"${key}" shows the image "${src}", which does not exist`);
        }
    });

    // Inline POI links, {{id|text}} or {{id}}; the same pattern as in src/js/loc.js, which
    // shows a link to a POI without a description as plain text. They are the only way
    // to reach a nested POI, or a POI without a globe marker, so each one needs a link in
    // a text the reader can get to: the popup of a POI with a marker, a text that is not
    // a POI's, or a POI reached that way in turn.
    const POI_LINK = /\{\{([^{}|]+)(?:\|([^{}]*))?\}\}/g;
    const isPoi = key => ids.has(key) || parentOf.has(key);
    const linked = new Set();
    const linksFrom = new Map();
    const reached = new Set(shown);
    Object.entries(loc).forEach(([key, text]) => {
        if (typeof text !== 'string' || !text.includes('{{')) return;
        const rest = text.replace(POI_LINK, '');
        if (rest.includes('{{') || rest.includes('}}')) {
            warn('pois', `"${key}" has a "{{" or "}}" that is not a complete {{id|text}} link, so it shows as typed`);
        }
        const base = key.endsWith('-desc') ? key.slice(0, -5) : key;
        const owner = isPoi(base) ? base : null;
        for (const [, rawId, rawText] of text.matchAll(POI_LINK)) {
            const id = rawId.trim();
            if (!hasText(`${id}-desc`)) {
                warn('pois', `"${key}" links to "${id}", which has no "${id}-desc", so the link shows as plain text`);
                continue;
            }
            if (!rawText?.trim() && !hasText(id)) {
                warn('pois', `"${key}" links to "${id}" without a text and "${id}" has no name, so the link shows the id`);
            }
            // A description linking to its own POI does not make it reachable.
            if (id === owner) continue;
            linked.add(id);
            if (!owner) reached.add(id);
            else {
                if (!linksFrom.has(owner)) linksFrom.set(owner, new Set());
                linksFrom.get(owner).add(id);
            }
        }
    });
    const queue = [...reached];
    while (queue.length) {
        (linksFrom.get(queue.shift()) ?? []).forEach(id => {
            if (reached.has(id)) return;
            reached.add(id);
            queue.push(id);
        });
    }
    parentOf.forEach((parent, child) => {
        if (!hasText(`${child}-desc`) || reached.has(child)) return;
        if (!linked.has(child)) {
            warn('pois', `child "${child}" of "${parent}" is not linked from any text with {{${child}|text}}, so it cannot be reached`);
        } else {
            const from = [...linksFrom].filter(([, targets]) => targets.has(child)).map(([owner]) => owner);
            warn('pois', `child "${child}" of "${parent}" is only linked from ${from.join(', ')}, which cannot be reached either; link it, or one of them, from a text that can`);
        }
    });

    withoutMarker.forEach(id => {
        if (hasText(`${id}-desc`) && !reached.has(id)) {
            warn('pois', `POI "${id}" has no globe marker and no {{${id}|text}} link from a text that can be reached, so its popup never opens`);
        }
    });

    const stubs = shown.filter(id => !loc[`${id}-desc`].includes('<p'));
    if (stubs.length) info('pois', `${stubs.length} of ${shown.length} popups are still stubs (title only): ${stubs.join(', ')}`);
    info('pois', `${withMarker.length} POI(s) have a globe marker; none for: ${withoutMarker.join(', ') || 'none'}`);
}

// ------------------------------------------------------------------ feed files

function checkFeedFiles(html) {
    // A leaf "volatility" is the largest random move per tick, as a fraction of the
    // value. Anything above this is probably a percent typed as a fraction.
    const MAX_VOLATILITY = 0.05;

    // The files and tag settings come from the elements in index.html that declare a feed:
    // the treemaps (data-treemap) and other consumers such as the goods' ledger (data-feed).
    const feedFiles = [...html.matchAll(/<[a-z][\w-]*\b[^>]*\bdata-(?:treemap|feed)="[^"]*"[^>]*>/g)]
        .map(match => ({
            file: (/data-url="([^"]+)"/.exec(match[0]) || [])[1],
            useTags: /data-use-tags="true"/.test(match[0])
        }))
        .filter(entry => entry.file);

    feedFiles.forEach(({ file, useTags }) => {
        const root = readJson(file);
        if (!root) return;

        const walk = (node, trail) => {
            const label = node.name || node.tag || '(unnamed)';
            const here = [...trail, label].join(' > ');
            if (!node.name && !node.tag) warn(file, `${here}: node has no name or tag`);
            const hasVolatility = Object.prototype.hasOwnProperty.call(node, 'volatility');

            const children = Array.isArray(node.children) ? node.children : [];
            if (children.length) {
                if (Object.prototype.hasOwnProperty.call(node, 'value')) {
                    error(file, `${here}: parent has an explicit "value"; it is ignored and computed from its children`);
                }
                if (hasVolatility) {
                    warn(file, `${here}: parent has a "volatility"; only leaves move on their own, so it is ignored. Set it on the leaves instead`);
                }
                const seen = new Set();
                children.forEach(child => {
                    const key = child.tag || child.name;
                    if (seen.has(key)) error(file, `${here}: two children share the key "${key}"`);
                    seen.add(key);
                    if (useTags && !child.tag) warn(file, `${here} > ${child.name || '(unnamed)'}: no "tag" (tags are used as labels here)`);
                    walk(child, [...trail, label]);
                });
            } else {
                if (!(Number(node.value) > 0)) warn(file, `${here}: leaf has no positive "value"`);
                if (!hasVolatility) return;
                const volatility = node.volatility;
                if (typeof volatility !== 'number' || !Number.isFinite(volatility) || volatility < 0) {
                    warn(file, `${here}: "volatility" must be a number from 0 (a fraction of the value per tick, 0.01 is 1%); simulation.js falls back to its size rule`);
                } else if (volatility > MAX_VOLATILITY) {
                    warn(file, `${here}: "volatility" ${volatility} is larger than ${MAX_VOLATILITY}; it is a fraction of the value per tick (0.01 is 1%), not a percent`);
                }
            }
        };
        walk(root, []);
    });
}

// ---------------------------------------------------------------------- feeds

// A feed only loads when an element in index.html declares it with a data-url: a treemap
// (data-treemap) or another consumer (data-feed). A ledger or a script that reads an
// undeclared feed stays empty without an error in the browser.
function checkFeeds(html) {
    if (!html) return;
    const declared = new Set();
    for (const match of html.matchAll(/<[a-z][\w-]*\b[^>]*>/g)) {
        const tag = match[0];
        if (!/\bdata-url="/.test(tag)) continue;
        const id = /\bdata-(?:treemap|feed)="([^"]+)"/.exec(tag)?.[1];
        if (id) declared.add(id);
    }
    for (const match of html.matchAll(/\bdata-ledger="([^"]+)"/g)) {
        if (!declared.has(match[1])) {
            warn('html', `index.html: data-ledger="${match[1]}" names a feed that no element declares with a data-url (data-treemap or data-feed), so the ledger stays empty`);
        }
    }
    // data-sort orders a ledger: one of the orders ledger.js knows (SORTS).
    const sorts = ledgerSorts();
    if (!sorts) warn('modules', 'src/js/ledger.js: no SORTS found, so the data-sort values in index.html go unchecked');
    for (const match of html.matchAll(/<[a-z][\w-]*\b[^>]*\bdata-sort="([^"]*)"[^>]*>/g)) {
        if (!/\bdata-ledger="/.test(match[0])) {
            warn('html', `index.html: data-sort="${match[1]}" is on an element without data-ledger, so nothing reads it`);
        } else if (sorts && !sorts.includes(match[1])) {
            warn('html', `index.html: data-sort="${match[1]}" is not one of ${sorts.map(sort => `"${sort}"`).join(', ')} (ledger.js SORTS), so the ledger sorts by value`);
        }
    }
    // Every ledger row shows its value and unit (ledger.js): nothing trims a ledger any
    // more.
    if (/\sdata-compact\b/.test(withoutComments(html))) {
        warn('html', 'index.html: data-compact is left on an element, but nothing reads it any more: every ledger row shows its value and unit');
    }
    // A growing feed (data-growth, simulation.js) is one the game drives: the one
    // game.js names as OUTPUT_FEED. Declared without it, the feed swings at random and
    // the bloc played's growth changes nothing.
    const growing = new Set();
    for (const match of withoutComments(html).matchAll(/<[a-z][\w-]*\b[^>]*\sdata-growth="([^"]*)"[^>]*>/g)) {
        const tag = match[0];
        const id = /\bdata-(?:treemap|feed)="([^"]+)"/.exec(tag)?.[1];
        if (!/\bdata-url="/.test(tag) || !id) warn('html', 'index.html: data-growth is on an element that declares no feed (data-url with data-treemap or data-feed), so nothing reads it');
        else if (match[1] !== 'true') warn('html', `index.html: data-growth="${match[1]}" on the "${id}" feed is not "true", so the feed does not grow`);
        else growing.add(id);
    }
    // A feed's icon (data-icon on its declaration), which its items' names start with in
    // the ledgers (ledger.js feedLine): a file that is there, on a feed's declaration.
    for (const match of withoutComments(html).matchAll(/<[a-z][\w-]*\b[^>]*\sdata-icon="([^"]*)"[^>]*>/g)) {
        const tag = match[0];
        if (!/\bdata-url="/.test(tag) || !/\bdata-(?:treemap|feed)="/.test(tag)) {
            warn('html', `index.html: data-icon="${match[1]}" is on an element that declares no feed, so nothing reads it`);
        } else if (!match[1] || !exists(abs(match[1]))) {
            warn('html', `index.html: data-icon="${match[1]}" names no file, so the feed's items show a broken icon`);
        }
    }
    const gameFile = abs('src/js/game.js');
    const driven = exists(gameFile) && /^const OUTPUT_FEED = '([^']+)'/m.exec(read(gameFile))?.[1];
    if (driven && !growing.has(driven)) {
        warn('html', `index.html: the "${driven}" feed, whose blocs the game grows (game.js OUTPUT_FEED), is not declared with data-growth="true", so it swings at random and the bloc played's economy grows nothing`);
    }
    listJs('src/js').forEach(rel => {
        for (const match of read(abs(rel)).matchAll(/\bgetFeed\(\s*['"]([^'"]+)['"]\s*\)/g)) {
            if (!declared.has(match[1])) {
                warn('html', `${rel} reads the "${match[1]}" feed, which no element in index.html declares with a data-url (data-treemap or data-feed)`);
            }
        }
    });
}

// ---------------------------------------------------------------------- panels

// index.html without its comments, so the markup checks below only see real elements.
const withoutComments = html => html.replace(/<!--[\s\S]*?-->/g, '');

// What the first button with a class holds, or null for no such button.
const buttonWith = (markup, name) => new RegExp(`<button\\b[^>]*\\sclass="[^"]*\\b${name}\\b(?!-)[^"]*"[^>]*>([\\s\\S]*?)</button>`).exec(markup)?.[1] ?? null;

// The orders a ledger knows (ledger.js SORTS), or null if not found.
function ledgerSorts() {
    const file = abs('src/js/ledger.js');
    const block = exists(file) && /^const SORTS = \{([\s\S]*?)^\};/m.exec(read(file));
    return block ? [...block[1].matchAll(/^\s*([A-Za-z_$][\w$]*)\s*:/gm)].map(match => match[1]) : null;
}

// The section names a fact sheet knows (factsheet.js SECTIONS), or null if not found.
function factsheetSections() {
    const file = abs('src/js/factsheet.js');
    const list = exists(file) && /^export const SECTIONS = \[([^\]]*)\]/m.exec(read(file));
    return list ? [...list[1].matchAll(/'([^']+)'/g)].map(match => match[1]) : null;
}

// Every fact sheet section is made anew on each render (factsheet.js MADE) or kept live
// across them (LIVE_PARTS). A section with neither shows nothing, without an error in
// the browser.
function checkFactsheetMakers() {
    const file = abs('src/js/factsheet.js');
    const sections = factsheetSections();
    if (!sections) return;
    const code = read(file);
    const keysOf = name => {
        const block = new RegExp(`^const ${name} = \\{([\\s\\S]*?)\\};`, 'm').exec(code);
        return block ? [...block[1].matchAll(/(?:^|[{,])\s*([A-Za-z_$][\w$]*)\s*:/gm)].map(match => match[1]) : null;
    };
    const made = keysOf('MADE');
    const live = keysOf('LIVE_PARTS');
    if (!made || !live) {
        warn('modules', 'src/js/factsheet.js: MADE or LIVE_PARTS was not found, so its sections were not checked');
        return;
    }
    sections.filter(id => !made.includes(id) && !live.includes(id)).forEach(id => {
        warn('modules', `src/js/factsheet.js: the "${id}" section is in SECTIONS but neither MADE nor LIVE_PARTS makes it, so it never shows`);
    });
    [...made, ...live].filter(id => !sections.includes(id)).forEach(id => {
        warn('modules', `src/js/factsheet.js: ${made.includes(id) ? 'MADE' : 'LIVE_PARTS'} makes "${id}", which is not in SECTIONS, so it never shows`);
    });
}

// The interface's sounds (sounds.js SOUNDS) go by name: in what each press sounds like
// (audio.js PRESS_SOUNDS), and where a press plays its own (playSound). A name with no sound
// stays silent, with no more than a warning in the browser as it is played; a sound nothing
// plays is never heard.
function checkSounds() {
    const [maker, player] = ['src/js/sounds.js', 'src/js/audio.js'];
    if (!exists(abs(maker)) || !exists(abs(player))) return;
    const made = /^const SOUNDS = \{([\s\S]*?)^\};/m.exec(read(abs(maker)));
    const table = /^const PRESS_SOUNDS = \[([\s\S]*?)^\];/m.exec(read(abs(player)));
    if (!made || !table) {
        warn('modules', `${made ? player : maker}: ${made ? 'PRESS_SOUNDS' : 'SOUNDS'} was not found, so the sounds were not checked`);
        return;
    }
    const sounds = new Set([...made[1].matchAll(/^ {4}(\w+): \[/gm)].map(match => match[1]));
    const played = new Map();
    // A line of the table is its selector, then the sound's name, or a choice of them.
    for (const [, sound] of table[1].matchAll(/^\s*\['[^']*',(.*)\],?\s*$/gm)) {
        for (const [, name] of sound.replace(/'\[[^']*'/g, '').matchAll(/'(\w+)'/g)) played.set(name, player);
    }
    listJs('src/js').forEach(rel => {
        for (const match of read(abs(rel)).matchAll(/\bplaySound\('(\w+)'\)/g)) played.set(match[1], rel);
    });
    played.forEach((rel, name) => {
        if (!sounds.has(name)) warn('modules', `${rel} plays the sound "${name}", which ${maker} does not have (SOUNDS), so it is silent`);
    });
    sounds.forEach(name => {
        if (!played.has(name)) warn('modules', `${maker} has the sound "${name}", which nothing plays`);
    });
}

// The enact key shows its icon in parts (factsheet.js ENACT_PARTS), an image of the whole
// icon for each, which factsheet.css cuts down to that part (.factsheet-enact > .is-<part>),
// so the stamp can move on its own. A part with no cut shows the whole icon over the others.
function checkEnactParts() {
    const [script, sheet] = ['src/js/factsheet.js', 'src/css/factsheet.css'];
    if (!exists(abs(script)) || !exists(abs(sheet))) return;
    const list = /^const ENACT_PARTS = \[([^\]]*)\]/m.exec(read(abs(script)));
    if (!list) {
        warn('modules', `${script}: ENACT_PARTS was not found, so the enact key's parts were not checked`);
        return;
    }
    const css = read(abs(sheet)).replace(/\/\*[\s\S]*?\*\//g, '');
    [...list[1].matchAll(/'([^']+)'/g)].map(match => match[1]).forEach(part => {
        if (!new RegExp(`\\.factsheet-enact > \\.is-${part}\\s*\\{[^}]*\\bclip-path\\s*:`).test(css)) {
            warn('css', `${sheet}: .factsheet-enact > .is-${part} has no clip-path, so that part of the enact key shows its whole icon`);
        }
    });
}

// The stance keys have no words (factsheet.js stanceKeys): each stance the engine knows
// (model.js STANCES) needs a label there for a screen reader (STANCES), and a way and a color
// in factsheet.css (.factsheet-stance-key.is-<stance>), which tell it from the other.
function checkStanceKeys() {
    const [engine, script, sheet] = ['src/engine/model.js', 'src/js/factsheet.js', 'src/css/factsheet.css'];
    if (![engine, script, sheet].every(rel => exists(abs(rel)))) return;
    const stances = /\bconst STANCES = \[([^\]]*)\]/.exec(read(abs(engine)));
    const labels = /^const STANCES = \{([^}]*)\}/m.exec(read(abs(script)));
    if (!stances || !labels) {
        warn('modules', `${stances ? script : engine}: STANCES was not found, so the stance keys were not checked`);
        return;
    }
    const css = read(abs(sheet)).replace(/\/\*[\s\S]*?\*\//g, '');
    [...stances[1].matchAll(/'([^']+)'/g)].map(match => match[1]).forEach(stance => {
        if (!new RegExp(`\\b${stance}\\s*:`).test(labels[1])) {
            warn('modules', `${script}: STANCES has no label for "${stance}", so a screen reader cannot name its key`);
        }
        if (!new RegExp(`\\.factsheet-stance-key\\.is-${stance}\\s*\\{[^}]*--stance-way\\s*:[^}]*--stance-color\\s*:`).test(css)) {
            warn('css', `${sheet}: .factsheet-stance-key.is-${stance} has no --stance-way and --stance-color, so its key looks like no stance of its own`);
        }
    });
}

// Political capital, an iggy's approval and clout, an affy's support, legitimacy, the vote and
// turns go by their icons in the middle of a text (game-news.js CAPITAL, APPROVAL, CLOUT,
// SUPPORT, LEGITIMACY, POPULARITY and TURN, turnsText, and heading.js headingNote), and a name by
// its own before it (keyMark, watchedMark, measureMark, markKeys, regimeMark, stepMark, lawMark
// and lawText, and the fact sheets' ctx.mark and ctx.marks), which only iconText's nodes draw: a
// mark put straight into a native tooltip (title) or a plain text (textContent, innerText) shows
// as it is, unless plainText puts it into words first.
function checkCapitalMarks() {
    for (const file of fs.readdirSync(abs('src/js')).filter(name => name.endsWith('.js'))) {
        read(abs(`src/js/${file}`)).split('\n').forEach((text, index) => {
            if (!/\.(title|textContent|innerText)\s*=[^=]/.test(text) || /\bplainText\(/.test(text)) return;
            const word = /\b(?:CAPITAL|APPROVAL|CLOUT|SUPPORT|LEGITIMACY|POPULARITY|TURN|turnsText|headingNote)\b/.exec(text)?.[0];
            if (word) {
                warn('modules', `src/js/${file}:${index + 1}: ${word} goes into a title or a plain text, which shows its mark rather than its icon; pass the text through iconText, or name it in words there`);
            } else if (/\b(?:keyMark|watchedMark|measureMark|markKeys|regimeMark|stepMark|lawMark|lawText)\(|\.marks?\(/.test(text)) {
                warn('modules', `src/js/${file}:${index + 1}: a name's mark (keyMark, watchedMark, measureMark, markKeys, regimeMark, stepMark, lawMark, lawText, ctx.mark or ctx.marks) goes into a title or a plain text, which shows the mark rather than the icon; pass the text through iconText, or through plainText there`);
            }
        });
    }
}

// The saved game (save.js) is made of parts, each packed by keepSaved() and taken up again
// by savedPart(), by name, in the module it belongs to. A part with only one of the two is
// saved for nothing, or never there to take up, so a reload loses that much of the game
// without an error in the browser.
function checkSavedParts() {
    const packed = new Map();
    const taken = new Map();
    listJs('src/js').filter(rel => !rel.endsWith('/save.js')).forEach(rel => {
        const code = read(abs(rel));
        for (const match of code.matchAll(/\bkeepSaved\('([^']+)'/g)) packed.set(match[1], rel);
        for (const match of code.matchAll(/\bsavedPart\('([^']+)'/g)) taken.set(match[1], rel);
    });
    packed.forEach((rel, name) => {
        if (!taken.has(name)) warn('modules', `${rel} saves the part "${name}" of the game (save.js keepSaved), but nothing takes it up again (savedPart), so a reload loses it`);
    });
    taken.forEach((rel, name) => {
        if (!packed.has(name)) warn('modules', `${rel} takes up the part "${name}" of a saved game (save.js savedPart), but nothing saves it (keepSaved), so there never is one`);
    });
}

// Each view window's content scrolls in its body (view-window-body), which fills it inside
// its border, leaving only its bare edges for the double-click that puts it back
// (view-window.js); view-toggle.js closes it with the key in its top left corner
// (data-view-close). The government window (government.js) shows the fact sheet sections
// in its GOVERNMENT_SECTIONS on one page, in its [data-government-sheet] box, and the
// scripts open it scrolled to one of them (showGovernmentSection); a POI popup's preview of
// a bloc shows some of the same sections, in brief (factsheet.js POI_SECTIONS). The event
// window (events.js) shows the sections in its EVENT_SECTIONS, in its [data-event-sheet]
// box.
function checkViewWindows(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const count = pattern => (markup.match(pattern) || []).length;
    const windows = count(/\sclass="[^"]*\bview-window\b(?!-)[^"]*"/g);
    if (count(/\sclass="[^"]*\bview-window-body\b[^"]*"/g) < windows) {
        warn('html', 'index.html: a view window has no body (view-window-body), so its content does not scroll');
    }
    if (count(/\sdata-view-close\b/g) < windows) {
        warn('html', 'index.html: a view window has no close key (data-view-close)');
    }

    const eventsFile = abs('src/js/events.js');
    if (exists(eventsFile)) {
        if (!/\sdata-event-sheet\b/.test(markup)) warn('html', 'index.html: the event window has no [data-event-sheet] box, so no event or dilemma ever shows');
        const eventList = /^export const EVENT_SECTIONS = \[([^\]]*)\]/m.exec(read(eventsFile));
        const known = factsheetSections();
        if (!eventList) {
            warn('modules', 'src/js/events.js: EVENT_SECTIONS was not found, so the event window\'s sections were not checked');
        } else if (known) {
            [...eventList[1].matchAll(/'([^']+)'/g)].map(match => match[1]).filter(section => !known.includes(section)).forEach(section => {
                warn('modules', `src/js/events.js: EVENT_SECTIONS names "${section}", which is no fact sheet section (factsheet.js SECTIONS), so the window shows nothing for it`);
            });
        }
    }

    const governmentFile = abs('src/js/government.js');
    if (!exists(governmentFile)) return;
    if (!/\sdata-government-sheet\b/.test(markup)) {
        warn('html', 'index.html: the government window has no [data-government-sheet] box, so it shows nothing');
    }
    const list = /^export const GOVERNMENT_SECTIONS = \[([^\]]*)\]/m.exec(read(governmentFile));
    if (!list) {
        warn('modules', 'src/js/government.js: GOVERNMENT_SECTIONS was not found, so the government window\'s sections were not checked');
        return;
    }
    const shown = [...list[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
    const poiList = /^export const POI_SECTIONS = \[([^\]]*)\]/m.exec(read(abs('src/js/factsheet.js')));
    if (!poiList) {
        warn('modules', 'src/js/factsheet.js: POI_SECTIONS was not found, so the POI popups\' sections were not held against the government window\'s');
    } else {
        const poi = [...poiList[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
        const lacking = poi.filter(section => !shown.includes(section));
        if (lacking.length) {
            warn('modules', `src/js/factsheet.js: POI_SECTIONS has ${lacking.join(', ')}, which the government window (GOVERNMENT_SECTIONS) lacks, so a preview shows of a bloc what its own window does not`);
        }
    }
    const sections = factsheetSections();
    if (sections) {
        shown.filter(section => !sections.includes(section)).forEach(section => {
            warn('modules', `src/js/government.js: GOVERNMENT_SECTIONS names "${section}", which is no fact sheet section (factsheet.js SECTIONS), so the window shows nothing for it`);
        });
    }
    // By name, or by one of the names a condition picks from; a class is none.
    listJs('src/js').forEach(rel => {
        for (const call of read(abs(rel)).matchAll(/\bshowGovernmentSection\((.*)\)/g)) {
            [...call[1].matchAll(/'([\w-]+)'/g)].map(match => match[1]).filter(section => !shown.includes(section)).forEach(section => {
                warn('modules', `${rel} opens the government window on "${section}", which is not in its GOVERNMENT_SECTIONS, so it opens unscrolled`);
            });
        }
    });
}

// top-bar.js fills the top bar (.top-bar): the bloc's emblem, its name and its regime go in
// the image drawn behind them, the .top-bar-title and the .top-bar-sub of .top-bar-name, a
// button, which view-toggle.js makes the government window's key, and its numbers, in
// gauges (gauges.js), in .top-bar-items. Without the name's two lines it shows nothing.
function checkTopBar(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const has = name => new RegExp(`\\sclass="[^"]*\\b${name}\\b(?!-)`).test(markup);
    if (!has('top-bar')) {
        warn('html', 'index.html: there is no top bar (.top-bar), so the player\'s bloc and its numbers are never on screen');
        return;
    }
    const name = buttonWith(markup, 'top-bar-name');
    if (name === null) {
        warn('html', 'index.html: the top bar has no name key (a button with .top-bar-name), so top-bar.js leaves the whole bar empty, and no key opens and closes the government window');
    } else if (!/<img\b/.test(name)) {
        warn('html', 'index.html: the top bar\'s name key (.top-bar-name) holds no <img>, so the bloc\'s emblem is never drawn behind its name');
    }
    ['top-bar-title', 'top-bar-sub'].filter(name => !has(name)).forEach(name => {
        warn('html', `index.html: the top bar has no .${name}, so top-bar.js leaves the whole bar empty`);
    });
    if (!has('top-bar-items')) warn('html', 'index.html: the top bar has no .top-bar-items, so it shows none of the bloc\'s numbers');
}

// The ticker (.ticker): .ticker-market, a button, which view-toggle.js makes the market
// window's key; then the bloc's stats, which ticker.js scrolls by in the .ticker-line of
// .ticker-stats, a button that opens them; and the game's headlines, which it puts in
// .ticker-news.
function checkTicker(html) {
    if (!html) return;
    const markup = withoutComments(html);
    if (buttonWith(markup, 'ticker-market') === null) {
        warn('html', 'index.html: the ticker has no market key (a button with .ticker-market), so no key opens and closes the market');
    }
    const stats = buttonWith(markup, 'ticker-stats');
    if (stats === null) {
        warn('html', 'index.html: the ticker has no stats key (a button with .ticker-stats), so the bloc\'s stats never scroll by');
    } else if (!/\sclass="[^"]*\bticker-line\b[^"]*"/.test(stats)) {
        warn('html', 'index.html: the ticker\'s stats key (.ticker-stats) holds no .ticker-line, so the bloc\'s stats never scroll by in it');
    }
    if (!/\sclass="[^"]*\bticker-news\b[^"]*"/.test(markup)) {
        warn('html', 'index.html: the ticker has no .ticker-news, so the game\'s headlines are never on screen');
    }
}

// Each kind of news the engine reports (world.js) needs its words (game-news.js
// describeNews), or its headline shows the bare name of the kind, and the section of the
// government window that explains it (NEWS_SECTIONS), or the headline opens the wrong one, unless
// it opens a goal in its bloc's popup instead (showGoal, in ticker.js); and so do the sections that
// newsSection() names on its own, as the statutes'.
function checkNews() {
    const rels = { engine: 'src/engine/world.js', words: 'src/js/game-news.js', window: 'src/js/government.js', ticker: 'src/js/ticker.js' };
    if (Object.values(rels).some(rel => !exists(abs(rel)))) return;
    const engine = read(abs(rels.engine));
    const words = read(abs(rels.words));
    const quoted = text => [...text.matchAll(/'([\w-]+)'/g)].map(match => match[1]);
    // report('kind', ...), its kind picked by a condition or not, and a choice's own push.
    const kinds = new Set([
        ...[...engine.matchAll(/\breport\(([^,)]*)/g)].flatMap(match => quoted(match[1])),
        ...[...engine.matchAll(/\bnews\.push\(\{\s*type:\s*('[^']+')/g)].flatMap(match => quoted(match[1]))
    ]);
    const describe = /^export function describeNews\([\s\S]*?^\}/m.exec(words)?.[0];
    const map = /^export const NEWS_SECTIONS = \{([\s\S]*?)^\};/m.exec(words)?.[1];
    if (!kinds.size || !describe || !map) {
        warn('modules', `${rels.words}: describeNews or NEWS_SECTIONS, or the news ${rels.engine} reports, was not found, so the headlines were not checked`);
        return;
    }
    const worded = new Set([...describe.matchAll(/case '([\w-]+)':/g)].map(match => match[1]));
    const sections = new Map([...map.matchAll(/^\s*'?([\w-]+)'?:\s*'([^']+)'/gm)].map(match => [match[1], match[2]]));
    const ofGoals = new Set([...read(abs(rels.ticker)).matchAll(/item\.type === '([\w-]+)'\) showGoal\(/g)].map(match => match[1]));
    kinds.forEach(kind => {
        if (!worded.has(kind)) warn('modules', `${rels.words}: describeNews has no words for "${kind}" news, which ${rels.engine} reports, so its headline shows the bare name`);
        if (!sections.has(kind) && !ofGoals.has(kind)) warn('modules', `${rels.words}: NEWS_SECTIONS has no section for "${kind}" news, which ${rels.engine} reports, so its headline opens the government section`);
    });
    const shown = /^export const GOVERNMENT_SECTIONS = \[([^\]]*)\]/m.exec(read(abs(rels.window)))?.[1];
    if (!shown) return; // checkViewWindows reports it.
    sections.forEach((section, kind) => {
        if (!quoted(shown).includes(section)) warn('modules', `${rels.words}: NEWS_SECTIONS opens the government window on "${section}" for "${kind}" news, which is not in its GOVERNMENT_SECTIONS, so it opens unscrolled`);
    });
    quoted(/^export const newsSection\b.*$/m.exec(words)?.[0] ?? '').filter(section => !quoted(shown).includes(section)).forEach(section => {
        warn('modules', `${rels.words}: newsSection opens the government window on "${section}", which is not in its GOVERNMENT_SECTIONS, so it opens unscrolled`);
    });
}

// The turning rings round the globe (.globe-ring, globe.css) show once the globe's canvas
// has loaded, through a selector that only reaches what comes after the canvas.
function checkGlobeRing(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const canvas = markup.search(/\sclass="[^"]*\bglobe-canvas\b(?!-)/);
    if (canvas < 0) return;
    const rings = [...markup.matchAll(/\sclass="[^"]*\bglobe-ring\b(?!-)/g)].map(match => match.index);
    if (!rings.length) warn('html', 'index.html: the globe has no rings (.globe-ring), so no turning ring is drawn round it');
    const early = rings.filter(index => index < canvas).length;
    if (early) warn('html', `index.html: ${early} of the globe's rings (.globe-ring) come before its canvas (.globe-canvas), so they never show: globe.css shows them after a loaded canvas`);
}

// treemap.js fills the title bar of each treemap panel: the level name (data-treemap-name)
// and the back key (data-treemap-back); and feed-panels.js, what the level comes to
// (data-ledger-total).
function checkTreemapPanels(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const count = name => markup.split(name).length - 1;
    const panels = count('data-treemap-panel');
    if (count('data-treemap-name') < panels) {
        warn('html', 'index.html: a data-treemap-panel has no data-treemap-name, so its title bar names no level');
    }
    if (count('data-treemap-back') < panels) {
        warn('html', 'index.html: a data-treemap-panel has no data-treemap-back, so there is no key back up from a level');
    }
    if (count('data-ledger-total') < panels) {
        warn('html', 'index.html: a data-treemap-panel has no data-ledger-total, so its title bar does not show what the level on screen comes to');
    }
}

// Every panel's title is the one title bar (.title-bar, layout.css), with its name
// (.title-bar-name) at its start and what more it says at its end (.title-bar-info),
// where ledger.js shows a ledger's total. The status bar (.div-win-top) and the treemaps'
// nav bar (.nav-bar) it replaced are styled no more, so a panel still using them shows a
// bare line of text, and a ledger under one shows no total.
function checkTitleBars(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const scripts = ['src/default.js', ...listJs('src/js')]
        .filter(rel => exists(abs(rel)))
        .map(rel => [rel, read(abs(rel)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')]);
    [['index.html', markup], ...scripts].forEach(([rel, text]) => {
        const old = [...new Set([...text.matchAll(/\b(div-win-top|nav-bar(?:-name)?)\b/g)].map(match => `.${match[1]}`))];
        if (old.length) {
            warn(rel === 'index.html' ? 'html' : 'modules', `${rel}: ${old.join(', ')} is left over and styled no more; a panel's title is a .title-bar (layout.css), its name a .title-bar-name`);
        }
    });
    const count = pattern => (markup.match(pattern) || []).length;
    if (count(/\sclass="[^"]*\btitle-bar-name\b[^"]*"/g) < count(/\sclass="[^"]*\btitle-bar\b(?!-)[^"]*"/g)) {
        warn('html', 'index.html: a title bar (.title-bar) has no name (.title-bar-name), so it shows no title');
    }
}

// Every meter (.meter, base.css) is made by meter.js, which puts the track that shows in it
// (.meter-track). One made by hand, of the class alone, shows nothing, without an error in the
// browser.
function checkMeters(html) {
    if (!html) return;
    const maker = 'src/js/meter.js';
    const scripts = ['src/default.js', ...listJs('src/js')]
        .filter(rel => rel !== maker && exists(abs(rel)))
        .map(rel => [rel, withoutCodeComments(read(abs(rel)))]);
    [['index.html', withoutComments(html)], ...scripts].forEach(([rel, text]) => {
        // "meter" among the class names in a string, whatever comes after it.
        if (/(["'`])(?:[\w-]+ +)*meter(?:(?: +[\w-]+)*\1|\$)/.test(text)) {
            warn(rel === 'index.html' ? 'html' : 'modules', `${rel}: a .meter made by hand has no .meter-track, so it shows nothing; createMeter (${maker}) makes a whole one`);
        }
    });
}

// treemap.js draws each treemap as tall as --treemap-ratio (treemap.css, and the
// stylesheets that give theirs another) times its width, and square when that is not a
// positive number.
function checkTreemapRatio() {
    const base = 'src/css/treemap.css';
    if (!exists(abs(base))) return;
    listCss('src/css').forEach(rel => {
        const css = read(abs(rel)).replace(/\/\*[\s\S]*?\*\//g, '');
        const values = [...css.matchAll(/--treemap-ratio\s*:\s*([^;}]*)/g)].map(match => match[1].trim());
        if (rel === base && !values.length) warn('css', `${rel} sets no --treemap-ratio, so every treemap is drawn square`);
        values.filter(value => !(Number(value) > 0)).forEach(value => {
            warn('css', `${rel}: --treemap-ratio "${value}" is not a positive number, so a treemap given it is drawn square`);
        });
    });
}

// turn.js fills the turn panel (.turn-panel): the date, what lies ahead, and the turn key,
// whose words and icon say what a press does. Nothing but the key steps the simulation, so
// without it the numbers never move; and a turn played sweeps the screen (.vfx-turn). It
// shows the danger alert (.vfx-alert) too.
function checkTurnPanel(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const has = name => new RegExp(`\\sclass="[^"]*\\b${name}\\b(?!-)`).test(markup);
    if (!/\sid="turn-key"/.test(markup)) {
        warn('html', 'index.html: there is no turn key (id="turn-key"), so no turn is ever played and the numbers never move');
    } else if (!has('turn-key-label') || !/<img\b/.test(buttonWith(markup, 'turn-key') ?? '')) {
        warn('html', 'index.html: the turn key (id="turn-key") has no .turn-key-label or no <img>, so it does not say when a press opens a dilemma or starts a new game');
    }
    if (!has('turn-panel')) {
        warn('html', 'index.html: there is no turn panel (.turn-panel), so the date and what lies ahead are never on screen');
    } else {
        ['turn-date-value', 'turn-date-count', 'turn-ahead'].filter(name => !has(name)).forEach(name => {
            warn('html', `index.html: the turn panel has no .${name}, so turn.js leaves that part of it out`);
        });
    }
    if (!has('vfx-alert')) {
        warn('html', 'index.html: there is no danger alert (.vfx-alert), so nothing but the turn panel warns that a revolt, a revolution or a default draws near');
    }
    // A turn sweeps the screen (turn.js, .vfx-turn in vfx.css).
    if (!/\sclass="[^"]*\bvfx-turn\b[^"]*"/.test(markup)) {
        warn('html', 'index.html: there is no turn sweep (.vfx-turn), so a turn plays with its sound and glitches alone');
    }
}

// -------------------------------------------------------------- glitch sliders

// glitch.js reads its factors from the options menu's glitch sliders, #glitch-<name>, in
// percent. Every clock's wait is divided by the rate, so a rate slider that can reach
// zero would leave the glitches no wait at all.
function checkGlitchSliders(html) {
    if (!html) return;
    const markup = withoutComments(html);
    for (const name of ['strength', 'rate', 'duration']) {
        const slider = new RegExp(`<input\\b[^>]*\\sid="glitch-${name}"[^>]*>`).exec(markup)?.[0];
        if (!slider) {
            warn('html', `index.html: there is no #glitch-${name} slider, so the glitch ${name} stays at its default`);
        } else if (name === 'rate' && !(Number(/\smin="([^"]*)"/.exec(slider)?.[1]) > 0)) {
            error('html', 'index.html: #glitch-rate has no min above 0, so at 0 every glitch clock would fire with no wait at all');
        }
    }
}

// ----------------------------------------------------------- aberration splits

// The options menu picks how the page's chromatic aberration splits its colors
// (display-options.js): each aberration-split radio button's value names a filter in
// index.html, #vfx-aberration-<value>, which vfx.css puts on the page and whose feOffsets
// glitch.js throws. A split with a part of this missing shows no error in the browser.
function checkAberrationSplits(html) {
    if (!html) return;
    const markup = withoutComments(html);
    const splits = [...markup.matchAll(/<input\b[^>]*\sname="aberration-split"[^>]*>/g)].map(match => match[0]);
    if (!splits.length) {
        warn('html', 'index.html: there are no aberration-split radio buttons, so the aberration stays at its default split');
        return;
    }
    if (splits.filter(split => /\schecked\b/.test(split)).length !== 1) {
        warn('html', 'index.html: not exactly one aberration-split radio button is checked, so the default split is unclear');
    }
    const styles = exists(abs('src/css/vfx.css')) ? read(abs('src/css/vfx.css')) : '';
    splits.forEach(split => {
        const value = /\svalue="([^"]*)"/.exec(split)?.[1];
        const id = `vfx-aberration-${value}`;
        const filter = new RegExp(`<filter\\b[^>]*\\sid="${id}"[^>]*>([\\s\\S]*?)</filter>`).exec(markup)?.[1];
        if (filter === undefined) {
            warn('html', `index.html: the aberration split "${value}" has no filter (#${id}), so there is nothing to draw it`);
        } else if (!/<feOffset\b/.test(filter)) {
            warn('html', `index.html: #${id} has no feOffset, so that split shows no fringes and never jolts`);
        }
        if (!styles.includes(`url(#${id})`)) {
            warn('css', `src/css/vfx.css never puts #${id} on the page, so picking the aberration split "${value}" changes nothing`);
        }
    });
}

// -------------------------------------------------------------- scenario data

// data/scenario-data.json is the setting's backstory: the outlook up to the game's start,
// in series of yearly points, eras and events. Nothing on the page draws it any more (see
// data/scenario-data.md), but it is kept whole, and the globe's coastline is built at its
// last sea level.
function checkScenario() {
    const rel = 'data/scenario-data.json';
    const scenario = readJson(rel);
    if (!scenario) return;
    const series = scenario.series || {};
    const pointsBySeries = scenario.points || {};
    const timeline = scenario.timeline || {};

    Object.keys(pointsBySeries).forEach(key => {
        if (!series[key]) warn(rel, `points "${key}" has no entry in series`);
        const points = Array.isArray(pointsBySeries[key]) ? pointsBySeries[key] : [];
        const valid = points.filter(p => Number.isFinite(p.year) && Number.isFinite(p.value));
        if (valid.length !== points.length) warn(rel, `${key}: ${points.length - valid.length} point(s) without a numeric year/value`);
        const years = valid.map(p => p.year);
        if (new Set(years).size !== years.length) warn(rel, `${key}: has duplicate years`);
    });

    const unknownSeries = (item, kind, label) => (item.series || []).forEach(s => {
        if (!series[s]) warn(rel, `${kind} "${label}" refers to unknown series "${s}"`);
    });
    (timeline.events || []).forEach(event => {
        if (!Number.isFinite(event.year)) warn(rel, `event "${event.label}" has no numeric year`);
        unknownSeries(event, 'event', `${event.label} (${event.year})`);
    });
    (timeline.eras || []).forEach(era => {
        if (!(era.start < era.end)) warn(rel, `era "${era.label}": start (${era.start}) must be before end (${era.end})`);
        unknownSeries(era, 'era', era.label);
    });

    // The globe's coastline is built at the sea level in tools/make-land-mask.mjs, so it
    // should match where the outlook ends.
    const maskTool = abs('tools/make-land-mask.mjs');
    const sea = Array.isArray(pointsBySeries.seaLevel) ? pointsBySeries.seaLevel.slice().sort((a, b) => a.year - b.year) : [];
    if (sea.length) {
        const match = exists(maskTool) && /^const\s+SEA_LEVEL_M\s*=\s*(-?[\d.]+)/m.exec(read(maskTool));
        const last = sea[sea.length - 1].value;
        if (!match) {
            warn('globe', 'SEA_LEVEL_M was not found in tools/make-land-mask.mjs, so the globe coastline was not checked against seaLevel');
        } else if (Number(match[1]) !== last) {
            warn('globe', `SEA_LEVEL_M is ${match[1]} in tools/make-land-mask.mjs but the last seaLevel value is ${last}; change it and rebuild data/globe-land-mask.png`);
        }
    }
}

// ------------------------------------------------------------- html and assets

function checkHtmlAndAssets(loc) {
    if (!exists(abs('index.html'))) {
        error('files', 'index.html is missing');
        return '';
    }
    const html = read(abs('index.html'));

    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    new Set(ids.filter((id, i) => ids.indexOf(id) !== i)).forEach(id => {
        error('html', `index.html: id "${id}" is used more than once`);
    });

    for (const match of html.matchAll(/\b(?:src|href|data-url)="([^"]+)"/g)) {
        if (isExternal(match[1])) continue;
        if (!exists(abs(stripQuery(match[1])))) error('assets', `index.html references "${match[1]}" which does not exist`);
    }
    // The images the scripts name in their own code ('assets/...'), which resolve against
    // the page, as index.html's do: the keys' icons, such as the POI popup's and the
    // policies' enact key.
    listJs('src/js').forEach(rel => {
        for (const match of read(abs(rel)).matchAll(/['"`](assets\/[^'"`$]+\.(?:svg|png|jpe?g|webp|gif))['"`]/g)) {
            if (!exists(abs(match[1]))) error('assets', `${rel} names "${match[1]}", which does not exist, so it shows a broken image`);
        }
    });

    // A button only fits an image to itself when its class says how (src/css/buttons.css):
    // btn-plain for a button with no key look, whose own styles size its image, close-key
    // for a box's close key, side-key for a key in the column under it, btn-nav for a title
    // bar's back key, and btn-main for a main key, such as the turn key.
    const FITTING = ['btn-plain', 'close-key', 'side-key', 'btn-nav', 'btn-main'];
    for (const match of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
        if (!/<img\b/.test(match[2])) continue;
        const classes = (/\bclass="([^"]*)"/.exec(match[1])?.[1] || '').split(/\s+/);
        if (FITTING.some(name => classes.includes(name))) continue;
        const label = /\b(?:id|aria-label)="([^"]*)"/.exec(match[1])?.[1] || 'a button';
        warn('html', `index.html: "${label}" holds an image but has none of the ${FITTING.join(', ')} classes, so the image is drawn at its own size`);
    }

    // Stylesheets: every url() must resolve and every @import must point at a real file.
    // url()s resolve against the stylesheet that contains them, so each file is checked in its own directory.
    for (const file of listCss('src/css')) {
        const dir = path.dirname(abs(file));
        const text = read(abs(file));
        for (const match of text.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)) {
            if (isExternal(match[2])) continue;
            if (!exists(path.resolve(dir, stripQuery(match[2])))) error('assets', `${file} references "${match[2]}" which does not exist`);
        }
        for (const match of text.matchAll(/@import\s+(?:url\(\s*)?["']([^"')]+)["']/g)) {
            if (isExternal(match[1])) continue;
            if (!exists(path.resolve(dir, stripQuery(match[1])))) error('assets', `${file} imports "${match[1]}" which does not exist`);
        }
    }

    if (exists(abs('src/js/globe.js'))) {
        // globe.js resolves LAND_MASK_URL against its own location, src/js/.
        const globeCode = read(abs('src/js/globe.js'));
        const landMaskUrl = /const\s+LAND_MASK_URL\s*=\s*'([^']+)'/.exec(globeCode)?.[1];
        if (!landMaskUrl) {
            warn('globe', 'LAND_MASK_URL was not found in globe.js, so the land mask file was not checked');
        } else if (!exists(path.resolve(abs('src/js'), landMaskUrl))) {
            error('assets', `globe.js loads "${landMaskUrl}" (resolved from src/js/) which does not exist; build it with node tools/make-land-mask.mjs`);
        }

        // The land mask is generated from the heightmap; flag a heightmap edited without a rebuild.
        const heightmap = abs('data/globe-heightmap.png');
        const mask = abs('data/globe-land-mask.png');
        if (exists(heightmap) && exists(mask) && fs.statSync(heightmap).mtimeMs > fs.statSync(mask).mtimeMs) {
            warn('globe', 'data/globe-heightmap.png is newer than data/globe-land-mask.png; rebuild it with node tools/make-land-mask.mjs');
        }
    }

    return html;
}

// ---------------------------------------------------------------------- relations

function checkRelations() {
    // Relations larger than this are probably a typo (the guide in data/relations.md
    // suggests small fixed steps, and the existing data stays below this).
    const MAX_RELATION_WEIGHT = 0.25;
    // simulation.js passes bloc/corp pushes on from link to link and shifts resting
    // values by them. They fade only while each item's total incoming bloc/corp weight
    // stays small, so warn when one goes above this.
    const MAX_INCOMING_LINK_WEIGHT = 0.75;
    const incomingLinkWeight = new Map();

    // Index every node of the database files by its tag and by its name, the two keys
    // simulation.js uses to resolve a fromKey/toKey. depth 1 is a top-level
    // entity (a direct child of the root); the root itself is not a valid key.
    const nodesByKey = new Map();
    let nodeCount = 0;
    ['data/good-data.json', 'data/corp-data.json', 'data/bloc-data.json'].forEach(file => {
        const data = readJson(file);
        if (!data) return;
        const isGood = file === 'data/good-data.json';
        (function walk(node, depth) {
            if (!node || typeof node !== 'object') return;
            const id = ++nodeCount;
            if (depth > 0) {
                new Set([node.tag, node.name].filter(key => typeof key === 'string' && key)).forEach(key => {
                    if (!nodesByKey.has(key)) nodesByKey.set(key, []);
                    nodesByKey.get(key).push({ id, good: isGood, topLevel: depth === 1, byTag: key === node.tag });
                });
            }
            (node.children || []).forEach(child => walk(child, depth + 1));
        })(data, 0);
    });

    const rel = readJson('data/relations.json');
    if (!rel) return;

    if (!Array.isArray(rel.relations)) {
        error('relations', 'relations.json must contain a "relations" array');
        return;
    }

    const seenPairs = new Map();
    rel.relations.forEach((entry, index) => {
        const where = `relations.json relations[${index}]`;
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            error('relations', `${where}: expected an object`);
            return;
        }

        const matches = {};
        ['fromKey', 'toKey'].forEach(field => {
            const value = entry[field];
            if (typeof value !== 'string' || !value) {
                error('relations', `${where}: missing ${field}`);
                return;
            }
            const records = nodesByKey.get(value);
            if (!records) {
                error('relations', `${where}: ${field} "${value}" is not a known name or tag in good-data.json, corp-data.json, or bloc-data.json`);
                return;
            }
            matches[field] = records;
            if (new Set(records.map(record => record.id)).size > 1) {
                warn('relations', `${where}: ${field} "${value}" matches more than one entry in the data files, so it is ambiguous`);
            }
        });

        // Rules from data/relations.md.
        const { fromKey: from, toKey: to } = matches;
        if (to) {
            if (to.some(record => record.good)) {
                error('relations', `${where}: toKey "${entry.toKey}" is a good; goods can only be a fromKey`);
            } else if (!to.some(record => record.topLevel)) {
                error('relations', `${where}: toKey "${entry.toKey}" is a child entity; a toKey must be a top-level parent entity`);
            }
        }
        if (from && from.some(record => record.good) && !from.some(record => record.good && record.byTag)) {
            warn('relations', `${where}: good fromKey "${entry.fromKey}" is a name; use the good's tag`);
        }

        if (from && to) {
            if (entry.fromKey === entry.toKey) {
                error('relations', `${where}: fromKey and toKey are both "${entry.fromKey}"`);
            }
            const pair = `${entry.fromKey}\u0000${entry.toKey}`;
            if (seenPairs.has(pair)) {
                warn('relations', `${where}: repeats relations[${seenPairs.get(pair)}] (${entry.fromKey} -> ${entry.toKey})`);
            } else {
                seenPairs.set(pair, index);
            }
        }

        if (typeof entry.weight !== 'number' || !Number.isFinite(entry.weight)) {
            error('relations', `${where}: weight must be a finite JSON number`);
        } else if (entry.weight === 0) {
            warn('relations', `${where}: weight is 0, so this relation has no effect`);
        } else if (Math.abs(entry.weight) > MAX_RELATION_WEIGHT) {
            warn('relations', `${where}: weight ${entry.weight} is larger than ${MAX_RELATION_WEIGHT}`);
        }

        if (from && to && !from.some(record => record.good) && Number.isFinite(entry.weight)) {
            incomingLinkWeight.set(entry.toKey, (incomingLinkWeight.get(entry.toKey) || 0) + Math.abs(entry.weight));
        }
    });

    incomingLinkWeight.forEach((total, toKey) => {
        if (total > MAX_INCOMING_LINK_WEIGHT) {
            warn('relations', `"${toKey}" receives bloc/corp links totalling ${total.toFixed(2)} (absolute weights); above ${MAX_INCOMING_LINK_WEIGHT} pushes passed between linked items fade slowly, and at 1 they stop fading`);
        }
    });
}

// ------------------------------------------------------------------ game model

// data/model holds the political model that src/engine plays (data/model/model.md): the
// shared rules, the stats, policies, statutes, iggys and effects every bloc has, and each
// bloc's profile. The engine stops loading it at the first key it cannot resolve or formula it
// cannot parse; this reports every problem at once, plus what loads but plays badly. It
// uses the engine's own formula parser and key lists, so the two always agree.
async function checkModel() {
    const dir = 'data/model';
    let engine;
    try {
        engine = { ...(await import('../src/engine/formula.js')), ...(await import('../src/engine/model.js')), ...(await import('../src/engine/world.js')) };
    } catch (e) {
        error('model', `src/engine could not be loaded, so ${dir} was not checked: ${e.message}`);
        return;
    }
    const { cloutShares, cloutTier, compileFormula, createModel, goalsOf, startingBlocs, MODEL_FILES, DERIVED_KEYS, DIFFICULTIES, ELECTIONS, MEASURES, PALACE, ROLES } = engine;
    // The longest name of a goal that the turn panel shows whole beside the turns left to it.
    const GOAL_NAME_LENGTH = 19;
    // A name as it is told apart from others: "The Drowned Port" reads as the Drowned Ports.
    const bareName = name => String(name).trim().toLowerCase().replace(/^the\s+/, '').replace(/s$/, '');
    const errorsBefore = errors.length;

    const files = {};
    MODEL_FILES.forEach(name => { files[name] = readJson(`${dir}/${name}.json`); });
    if (MODEL_FILES.some(name => !files[name])) return;

    const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const isNumber = value => typeof value === 'number' && Number.isFinite(value);
    const isUnit = value => isNumber(value) && value >= 0 && value <= 1;
    const listOf = (name, field) => {
        if (Array.isArray(files[name][field])) return files[name][field];
        error('model', `${dir}/${name}.json must contain a "${field}" array`);
        return [];
    };
    const stats = listOf('stats', 'stats');
    const policies = listOf('policies', 'policies');
    const statutes = listOf('statutes', 'statutes');
    const iggys = listOf('iggys', 'iggys');
    const situations = listOf('situations', 'situations');
    const events = listOf('events', 'events');
    const effects = listOf('effects', 'effects');
    const profiles = listOf('blocs', 'blocs');
    const rules = isObject(files.rules) ? files.rules : null;
    const rulesAt = `${dir}/rules.json`;
    if (!rules) error('model', `${rulesAt} must be an object`);

    // Stats, policies, statutes with their claims, iggys, situations, events with their options
    // (choices) and the derived keys share one set of keys. All but a statute's have a value
    // to read, a claim's being whether it is the one in force.
    const kinds = new Map(DERIVED_KEYS.map(key => [key, 'derived']));
    const isRead = key => kinds.has(key) && kinds.get(key) !== 'statute';
    const keyKinds = 'a stat, policy, claim, iggy, situation, event, choice or derived key';
    const label = (name, index, entry) => `${dir}/${name}.json ${name}[${index}]${typeof entry?.id === 'string' ? ` "${entry.id}"` : ''}`;
    const register = (entry, at, kind) => {
        if (!isObject(entry)) {
            error('model', `${at}: expected an object`);
            return;
        }
        if (typeof entry.id !== 'string' || !/^[a-z][A-Za-z0-9]*$/.test(entry.id)) {
            error('model', `${at}: needs an id in camelCase`);
        } else if (kinds.has(entry.id)) {
            error('model', `${at}: the key "${entry.id}" is already taken by one of kind "${kinds.get(entry.id)}"`);
        } else {
            kinds.set(entry.id, kind);
        }
        if (typeof entry.name !== 'string' || !entry.name.trim()) warn('model', `${at}: has no name to show`);
    };
    [['stats', stats, 'stat'], ['policies', policies, 'policy'], ['iggys', iggys, 'iggy'], ['situations', situations, 'situation']].forEach(([name, items, kind]) => {
        items.forEach((entry, index) => register(entry, label(name, index, entry), kind));
    });
    const claimsOf = statute => (isObject(statute) && Array.isArray(statute.claims) ? statute.claims : []);
    const claimLabel = (statuteAt, index, claim) => `${statuteAt} claims[${index}]${typeof claim?.id === 'string' ? ` "${claim.id}"` : ''}`;
    statutes.forEach((statute, index) => {
        const at = label('statutes', index, statute);
        register(statute, at, 'statute');
        claimsOf(statute).forEach((claim, claimIndex) => register(claim, claimLabel(at, claimIndex, claim), 'claim'));
    });
    const optionsOf = event => (isObject(event) && Array.isArray(event.options) ? event.options : []);
    const optionLabel = (eventAt, index, option) => `${eventAt} options[${index}]${typeof option?.id === 'string' ? ` "${option.id}"` : ''}`;
    events.forEach((event, index) => {
        const at = label('events', index, event);
        register(event, at, 'event');
        optionsOf(event).forEach((option, optionIndex) => register(option, optionLabel(at, optionIndex, option), 'choice'));
    });

    // A formula must parse and give a number for every x across the 0-1 range (sampled).
    // Returns the sampled results, or null.
    const SAMPLES = [0, 0.25, 0.5, 0.75, 1];
    const checkFormula = (text, at) => {
        if (typeof text !== 'string') {
            error('model', `${at}: needs a formula (a string)`);
            return null;
        }
        let formula;
        try {
            formula = compileFormula(text);
        } catch (e) {
            error('model', `${at}: formula "${text}" is malformed: ${e.message}`);
            return null;
        }
        const results = SAMPLES.map(x => formula(x));
        if (results.some(value => !Number.isFinite(value))) {
            error('model', `${at}: formula "${text}" gives no number for some x from 0 to 1`);
            return null;
        }
        return results;
    };
    // A rule is a fromKey and a formula; a plain number also works where one will do.
    const checkRule = (rule, at) => {
        if (typeof rule === 'number') return;
        if (!isObject(rule)) {
            error('model', `${at}: expected a number, or a fromKey and a formula`);
            return;
        }
        if (!isRead(rule.fromKey)) error('model', `${at}: fromKey "${rule.fromKey}" is not ${keyKinds}`);
        checkFormula(rule.formula, at);
    };
    // Stats and iggy approval: a start and a speed. Each bloc's resting points are
    // worked out from where it starts (src/engine/world.js), so a base is left over.
    const checkNode = (entry, at) => {
        if (!isUnit(entry.start)) error('model', `${at}: start must be a number from 0 to 1`);
        if (!(isNumber(entry.speed) && entry.speed > 0 && entry.speed <= 1)) {
            error('model', `${at}: speed must be above 0 and at most 1 (the share of the gap to its target closed each turn)`);
        }
        if (entry.base !== undefined) warn('model', `${at}: "base" is no longer read; every bloc rests where it starts`);
    };
    // An affy names one of the Big Six: a stat of the affy category, which the
    // engine requires, with an icon in assets/affys.
    const isAffy = id => stats.some(stat => stat?.id === id && stat.category === 'affy');
    const checkAffy = (affy, at) => {
        if (affy === undefined) return;
        if (!isAffy(affy)) {
            error('model', `${at}: affy "${affy}" is not a stat of the affy category in stats.json`);
        } else if (!exists(abs('assets', 'affys', `${affy}.svg`))) {
            warn('model', `${at}: affy "${affy}" has no icon in assets/affys`);
        }
    };

    // The palace (src/engine/model.js PALACE): the statute of who rules, whose claims are the
    // regimes, so it is among the rules, and what handing it over takes is its own.
    const palace = rules?.palace;
    if (rules && !isObject(palace)) {
        error('model', `${rulesAt} needs a "palace" section: its name, desc, capital, turns, hold and approval`);
    } else if (palace) {
        const at = `${rulesAt} palace`;
        register({ ...palace, id: PALACE }, at, 'statute');
        if (typeof palace.name === 'string' && !/^The \S+$/.test(palace.name)) warn('model', `${at}: its name "${palace.name}" is not "The" and one word, as every statute's is`);
        if (typeof palace.desc !== 'string' || !palace.desc.trim()) warn('model', `${at}: has no desc, so its details do not say what it is`);
        ['capital', 'approval'].forEach(field => {
            if (!(isNumber(palace[field]) && palace[field] >= 0)) error('model', `${at}: ${field} must be a number, 0 or more`);
        });
        ['turns', 'hold'].forEach(field => {
            if (!(Number.isInteger(palace[field]) && palace[field] >= 1)) error('model', `${at}: ${field} must be a whole number of turns, 1 or more`);
        });
        if (palace.approval === 0) warn('model', `${at}: approval is 0, so no iggy minds who rules but for what a regime decrees`);
    }

    // A regime's own rule (src/engine/model.js regimeRule): its line, and one or more parts of
    // the game that it changes, each of which has to have something to change.
    const RULE_PARTS = ['orders', 'bans', 'keeps', 'laws', 'asOne', 'certain', 'collection', 'profit', 'mandate'];
    const checkRegimeRule = (regime, regimeAt) => {
        const { rule } = regime;
        if (!isObject(rule)) {
            warn('model', `${regimeAt}: has no rule of its own, so but for its clout and its policies it plays like any other`);
            return;
        }
        const at = `${regimeAt} rule`;
        if (typeof rule.desc !== 'string' || !rule.desc.trim()) warn('model', `${at}: has no desc, so nothing tells the player what is different under it`);
        const parts = Object.keys(rule).filter(key => key !== 'desc');
        parts.filter(key => !RULE_PARTS.includes(key)).forEach(key => warn('model', `${at}: "${key}" is no part of a rule, so the engine does not read it`));
        if (!parts.some(key => RULE_PARTS.includes(key))) warn('model', `${at}: changes nothing`);
        ['orders', 'bans', 'keeps'].forEach(field => {
            if (rule[field] === undefined) return;
            if (!Array.isArray(rule[field])) {
                error('model', `${at}: ${field} must be a list of policies`);
                return;
            }
            rule[field].forEach(id => {
                if (kinds.get(id) !== 'policy') error('model', `${at}: ${field} names "${id}", which is no policy`);
                else if (field === 'orders' && !(policies.find(policy => policy?.id === id).turns > 0)) warn('model', `${at}: orders names "${id}", which takes no law under any regime`);
                else if (field === 'bans' && Array.isArray(rule.orders) && rule.orders.includes(id)) warn('model', `${at}: "${id}" is both among its orders and its bans`);
                else if (field === 'keeps' && Array.isArray(rule.bans) && rule.bans.includes(id)) warn('model', `${at}: "${id}" is both among its bans and what it keeps, so it can never move`);
                else if (field === 'keeps' && !(regime.policies?.[id] > 0)) warn('model', `${at}: it keeps "${id}" from going lower, but does not decree it, so there may be nothing to keep`);
            });
        });
        if (rule.laws !== undefined && !isObject(rule.laws)) error('model', `${at}: laws must be an object, with what the capital and the turns of every law are multiplied by`);
        ['capital', 'turns'].forEach(field => {
            const value = isObject(rule.laws) ? rule.laws[field] : undefined;
            if (value !== undefined && !(isNumber(value) && value > 0)) error('model', `${at}: laws.${field} must be a number above 0`);
        });
        ['asOne', 'certain'].forEach(field => {
            if (rule[field] !== undefined && typeof rule[field] !== 'boolean') error('model', `${at}: ${field} must be true or false`);
        });
        if (rule.collection !== undefined) checkRule(rule.collection, `${at} collection`);
        if (rule.profit !== undefined && !isNumber(rule.profit)) error('model', `${at}: profit must be a number, the political capital a unit of the budget's balance brings`);
        if (rule.mandate !== undefined && !(isNumber(rule.mandate) && rule.mandate >= 0)) error('model', `${at}: mandate must be a number, 0 or more, what an election won brings is multiplied by`);
    };

    // Regimes: what the palace turns into under each, which is its name as a claim to it, what
    // it gives the iggys' clout, the policies it decrees, and its own rule. Their ids are keys
    // too, as claims to the palace, each that of the iggy that seizes it.
    const regimeIds = new Set();
    const regimes = rules?.regimes;
    if (!Array.isArray(regimes) || !regimes.length) {
        error('model', `${rulesAt} needs a "regimes" list`);
    } else {
        regimes.forEach((regime, index) => {
            const at = `${rulesAt} regimes[${index}]${typeof regime?.id === 'string' ? ` "${regime.id}"` : ''}`;
            register(regime, at, 'claim');
            if (!isObject(regime)) return;
            if (kinds.get(regime.id) === 'claim') regimeIds.add(regime.id);
            if (typeof regime.desc !== 'string' || !regime.desc.trim()) warn('model', `${at}: has no desc, so the palace's details do not say what it is like`);
            if (typeof regime.leaves !== 'string' || !regime.leaves.trim()) warn('model', `${at}: has no leaves, so it says nothing as it makes way for another`);
            if (typeof regime.claim !== 'string' || !regime.claim.trim()) error('model', `${at}: needs a claim, what the palace turns into under it, as its name there`);
            else if (/^the\s/i.test(regime.claim)) warn('model', `${at}: its claim "${regime.claim}" starts with "The", as only a statute's name does`);
            else if (regime.claim === regime.name) warn('model', `${at}: its claim is its own name again, so the palace says no more than the top bar does`);
            if (!iggys.some(iggy => iggy?.seizes === regime.id)) error('model', `${at}: no iggy seizes it (iggys.json), so nobody could claim the palace for it`);
            checkRegimeRule(regime, at);
            if (regime.elections !== undefined) warn('model', `${at}: elections is no longer read; a regime that holds them decrees their policy, policies.${ELECTIONS}`);
            [['clout', 'iggy', value => isNumber(value) && value >= 0, 'must be a number, 0 or more'],
                ['policies', 'policy', isUnit, 'must be a level from 0 to 1']].forEach(([field, kind, ok, rule]) => {
                if (regime[field] === undefined) return;
                if (!isObject(regime[field])) {
                    error('model', `${at}: ${field} must be an object`);
                    return;
                }
                Object.entries(regime[field]).forEach(([key, value]) => {
                    if (kinds.get(key) !== kind) error('model', `${at}: ${field} names "${key}", which is no ${kind}`);
                    else if (!ok(value)) error('model', `${at}: ${field}.${key} ${rule}`);
                });
            });
        });
    }

    stats.forEach((stat, index) => {
        if (!isObject(stat)) return;
        const at = label('stats', index, stat);
        checkNode(stat, at);
        if (stat.category === 'affinity') warn('model', `${at}: the category "affinity" is "affy" now, so this is a stat like any other, and no affy`);
        if (stat.trend !== undefined && !['positive', 'negative', 'neutral'].includes(stat.trend)) {
            warn('model', `${at}: trend "${stat.trend}" is not positive, negative or neutral`);
        }
        // How far its resting point moves every turn on its own (world.js creep): small,
        // or the stat runs off to an end within a few years.
        if (stat.creep !== undefined && !isNumber(stat.creep)) {
            error('model', `${at}: creep must be a number, how far its resting point moves a turn`);
        } else if (isNumber(stat.creep) && Math.abs(stat.creep) > 0.01) {
            warn('model', `${at}: creep of ${stat.creep} a turn moves its resting point across the whole range within a decade of turns`);
        }
        if (stat.volatility !== undefined && !(isNumber(stat.volatility) && stat.volatility >= 0)) {
            error('model', `${at}: volatility must be a number, 0 or more`);
        }
    });

    // How many steps every policy has (rules.json laws steps), each a law of its own to enter.
    const stepCount = Array.isArray(rules?.laws?.steps) ? rules.laws.steps.length : 1;
    policies.forEach((policy, index) => {
        if (!isObject(policy)) return;
        const at = label('policies', index, policy);
        if (policy.steps === undefined) {
            warn('model', `${at}: has no steps, what each of its steps is called, so the page only shows its level`);
        } else if (!Array.isArray(policy.steps) || !policy.steps.every(name => typeof name === 'string' && name.trim() !== '')) {
            error('model', `${at}: steps must be a list of names, the lowest step's first`);
        } else if (policy.steps.length !== stepCount) {
            warn('model', `${at}: names ${policy.steps.length} step(s), but rules.json laws.steps has ${stepCount}, so ${policy.steps.length < stepCount ? 'the last ones go without a name' : 'the last names never show'}`);
        }
        if (!isUnit(policy.level)) error('model', `${at}: level must be a number from 0 to 1`);
        if (!(isNumber(policy.capital) && policy.capital >= 0)) error('model', `${at}: capital must be a number, 0 or more`);
        if (!(Number.isInteger(policy.turns) && policy.turns >= 0)) error('model', `${at}: turns must be a whole number, 0 or more`);
        if (policy.cost !== undefined) checkFormula(policy.cost, `${at} cost`);
        // The cost is multiplied by this key's value each turn (world.js budgetOf).
        if (policy.scale !== undefined) {
            const kind = kinds.get(policy.scale);
            if (!isRead(policy.scale)) error('model', `${at}: scale "${policy.scale}" is not ${keyKinds}`);
            else if (kind !== 'stat' && kind !== 'derived') warn('model', `${at}: scale "${policy.scale}" is of kind "${kind}", so its cost follows that rather than a stat`);
            if (policy.cost === undefined) warn('model', `${at}: has a scale but no cost, so the scale does nothing`);
        }
        if (typeof policy.category !== 'string' || !policy.category) warn('model', `${at}: has no category`);
        checkAffy(policy.affy, at);
        if (policy.affinity !== undefined) warn('model', `${at}: "affinity" is no longer read; the affy it serves goes in "affy"`);
    });

    iggys.forEach((iggy, index) => {
        if (!isObject(iggy)) return;
        const at = label('iggys', index, iggy);
        checkNode(iggy, at);
        if (iggy.clout === undefined) {
            error('model', `${at}: needs a clout (a number, or a fromKey and a formula)`);
        } else {
            checkRule(iggy.clout, `${at} clout`);
            if (typeof iggy.clout === 'number' && iggy.clout < 0) warn('model', `${at}: a clout below 0 counts as 0`);
            else if (typeof iggy.clout === 'number') warn('model', `${at}: its clout is a number of its own, so nothing that happens to the bloc moves it; give it a fromKey and a formula`);
        }
        if (iggy.ideology !== undefined) {
            if (!isObject(iggy.ideology)) {
                error('model', `${at}: ideology must be an object of affys`);
            } else {
                Object.entries(iggy.ideology).forEach(([affy, leaning]) => {
                    if (!isAffy(affy)) error('model', `${at}: ideology names "${affy}", which is not an affy stat`);
                    else if (!(isNumber(leaning) && leaning >= -1 && leaning <= 1)) error('model', `${at}: ideology.${affy} must be a leaning from -1 to 1`);
                });
            }
        }
        if (typeof iggy.revolt !== 'string' || !iggy.revolt.trim()) warn('model', `${at}: has no revolt name to show`);
        if (iggy.seizes !== undefined && !regimeIds.has(iggy.seizes)) {
            error('model', `${at}: seizes "${iggy.seizes}", which is not a regime in rules.json`);
        } else if (iggy.seizes !== undefined) {
            // It is the regime the iggy can claim the palace for too, once it holds all else it
            // claims (world.js claimWait).
            if (iggys.findIndex(entry => entry?.seizes === iggy.seizes) < index) warn('model', `${at}: seizes "${iggy.seizes}", as an iggy before it does, which alone can claim the palace for it`);
            if (!(regimes.find(regime => regime?.id === iggy.seizes)?.clout?.[iggy.id] > 1)) warn('model', `${at}: the regime it seizes, "${iggy.seizes}", adds nothing to its clout, so it has no reason to want it`);
            if (!statutes.flatMap(claimsOf).some(claim => claim?.iggy === iggy.id)) warn('model', `${at}: claims no statute, so its regime can be put to the vote from the start, with nothing to hold first`);
        } else {
            warn('model', `${at}: seizes no regime, so its revolt leaves the one in force as it is, and it never claims the palace`);
        }
        checkAffy(iggy.affy, at);
    });

    // Effects. The links that act within the same turn (no inertia) are kept for the
    // loop check below.
    const pushedKeys = new Set();
    const readKeys = new Set();
    const instant = new Map();
    const link = (fromKey, toKey) => {
        if (!instant.has(fromKey)) instant.set(fromKey, new Set());
        instant.get(fromKey).add(toKey);
    };
    const seenPairs = new Map();
    effects.forEach((effect, index) => {
        const at = `${dir}/effects.json effects[${index}]${isObject(effect) ? ` (${effect.fromKey} -> ${effect.toKey})` : ''}`;
        if (!isObject(effect)) {
            error('model', `${at}: expected an object`);
            return;
        }
        const fromKind = kinds.get(effect.fromKey);
        const toKind = kinds.get(effect.toKey);
        const pushable = toKind === 'stat' || toKind === 'iggy';
        if (!isRead(effect.fromKey)) error('model', `${at}: fromKey "${effect.fromKey}" is not ${keyKinds}`);
        if (!toKind) error('model', `${at}: toKey "${effect.toKey}" is not a stat or iggy`);
        else if (!pushable) error('model', `${at}: toKey "${effect.toKey}" is a ${toKind} key; only stats and iggys can be pushed`);
        const inertia = effect.inertia ?? 0;
        const inertiaOk = Number.isInteger(inertia) && inertia >= 0;
        if (!inertiaOk) error('model', `${at}: inertia must be a whole number of turns, 0 or more`);
        const results = checkFormula(effect.formula, at);
        if (results?.every(value => value === 0)) {
            warn('model', `${at}: formula "${effect.formula}" is 0 for every x, so the effect does nothing`);
        } else if (results && Math.max(...results.map(value => Math.abs(value))) > 1) {
            warn('model', `${at}: formula "${effect.formula}" pushes by more than the whole 0 to 1 range for some x`);
        }
        // A policy's effect starts from nothing, as the policy does, and curves along its level,
        // or its slider has no reason to stop short of an end; its push on an affy, which
        // is neither good nor bad, can go in a straight line.
        if (results && fromKind === 'policy') {
            const [none, , half, , all] = results;
            if (none !== 0) warn('model', `${at}: formula "${effect.formula}" pushes by ${none} even with the policy not in force`);
            if (all !== none && Math.abs(half - (none + all) / 2) < 1e-9 && !isAffy(effect.toKey)) {
                warn('model', `${at}: formula "${effect.formula}" is a straight line, so half of the policy does half of it; a power of x below 1 levels off, for what the policy helps, and one above 1 builds up, for what it harms`);
            }
        }
        if (!fromKind || !pushable) return;
        const pair = `${effect.fromKey} -> ${effect.toKey}`;
        if (seenPairs.has(pair)) warn('model', `${at}: repeats effects[${seenPairs.get(pair)}]; both apply, so merge them`);
        else seenPairs.set(pair, index);
        pushedKeys.add(effect.toKey);
        readKeys.add(effect.fromKey);
        if (inertiaOk && inertia === 0) link(effect.fromKey, effect.toKey);
    });

    // Statutes (src/engine/model.js): each is something that one iggy holds and others claim, and
    // each claim is how its iggy would hold it, with a name, a line and what it does to the
    // stats: one good and one harm, so there is always a reason to hand it on, and no last
    // answer. A name is "The" and a word for a thing, and a claim's has no "The", so the two are
    // told apart wherever they stand side by side.
    const claimCounts = new Map(iggys.filter(iggy => kinds.get(iggy?.id) === 'iggy').map(iggy => [iggy.id, 0]));
    const claimsAlike = new Map();
    const claimed = { good: new Set(), harm: new Set() };
    statutes.forEach((statute, index) => {
        if (!isObject(statute)) return;
        const at = label('statutes', index, statute);
        if (typeof statute.desc !== 'string' || !statute.desc.trim()) warn('model', `${at}: has no desc, so its details do not say what it is`);
        if (typeof statute.name === 'string' && !/^The \S+$/.test(statute.name)) warn('model', `${at}: its name "${statute.name}" is not "The" and one word, as every statute's is`);
        const claims = claimsOf(statute);
        if (!claims.length) error('model', `${at}: needs a list of claims, as one of them is always in force`);
        else if (claims.length === 1) warn('model', `${at}: has a single claim, so there is nobody to hand it over to`);
        const claimants = new Set();
        claims.forEach((claim, claimIndex) => {
            if (!isObject(claim)) return;
            const where = claimLabel(at, claimIndex, claim);
            if (kinds.get(claim.iggy) !== 'iggy') {
                error('model', `${where}: iggy "${claim.iggy}" is not an iggy`);
            } else {
                if (claimants.has(claim.iggy)) warn('model', `${where}: "${claim.iggy}" claims this statute twice, so a vote between the two pleases it and angers it at once`);
                claimants.add(claim.iggy);
                claimCounts.set(claim.iggy, claimCounts.get(claim.iggy) + 1);
            }
            if (typeof claim.desc !== 'string' || !claim.desc.trim()) warn('model', `${where}: has no desc, so its details do not say what it is like`);
            if (/^the\s/i.test(claim.name ?? '')) warn('model', `${where}: its name "${claim.name}" starts with "The", as only a statute's does`);
            if (!isObject(claim.effects)) {
                error('model', `${where}: needs effects, an object of stats, each with its push`);
                return;
            }
            const does = { good: 0, harm: 0 };
            const ways = [];
            Object.entries(claim.effects).forEach(([toKey, push]) => {
                const stat = kinds.get(toKey) === 'stat' ? stats.find(entry => entry?.id === toKey) : null;
                if (!stat && kinds.get(toKey) !== 'iggy') {
                    error('model', `${where}: effects names "${toKey}", which is not a stat or an iggy`);
                } else if (!isNumber(push)) {
                    error('model', `${where}: effects.${toKey} must be a number, its push`);
                } else if (push === 0) {
                    warn('model', `${where}: effects.${toKey} is 0, so it does nothing`);
                } else {
                    if (Math.abs(push) > 1) warn('model', `${where}: effects.${toKey} pushes by more than the whole 0 to 1 range`);
                    if (stat && stat.trend !== 'neutral') {
                        const kind = (push > 0) === (stat.trend !== 'negative') ? 'good' : 'harm';
                        does[kind] += 1;
                        claimed[kind].add(toKey);
                    }
                    ways.push(`${toKey}${push > 0 ? '+' : '-'}`);
                    pushedKeys.add(toKey);
                    readKeys.add(claim.id);
                }
            });
            Object.entries(does).filter(([, count]) => !count).forEach(([kind]) => {
                warn('model', `${where}: does no stat any ${kind}, so ${kind === 'good' ? 'nobody but its iggy has a reason to want it' : 'nothing speaks against it but a vote'}`);
            });
            const way = ways.sort().join(' ');
            if (claimsAlike.has(way)) warn('model', `${where}: does the same as "${claimsAlike.get(way)}" (${way}), so the two only differ by who holds them`);
            else if (way) claimsAlike.set(way, claim.id);
        });
    });
    // Every iggy claims as many statutes as the next, so none has more to win or to lose.
    if (statutes.length && new Set(claimCounts.values()).size > 1) {
        warn('model', `${dir}/statutes.json: the iggys do not claim as many statutes each (${[...claimCounts].map(([id, count]) => `${id} ${count}`).join(', ')}), so some have more at stake than others`);
    }
    // And every stat that can go well or badly has a claim that does it good and one that does it
    // harm, so none is out of the statutes' reach.
    stats.filter(stat => statutes.length && kinds.get(stat?.id) === 'stat' && stat.trend !== 'neutral').forEach(({ id }) => {
        const missing = Object.keys(claimed).filter(kind => !claimed[kind].has(id));
        if (missing.length) warn('model', `${dir}/statutes.json: no claim does "${id}" any ${missing.join(' or ')}, so ${missing.length > 1 ? 'no hand-over moves it' : 'every hand-over that moves it goes the same way'}`);
    });

    // Situations (src/engine/model.js): each watches one key and begins once it reaches
    // its line, going above it or below it, then ends once the key is back past its ends,
    // which lies on the near side of the line, so it does not flicker on and off. Its own
    // key reads 1 while it lasts, for the effects that give it its weight. One with a
    // revolution can overthrow the government while it lasts, at that chance a turn.
    situations.forEach((situation, index) => {
        if (!isObject(situation)) return;
        const at = label('situations', index, situation);
        if (!isRead(situation.key)) error('model', `${at}: key "${situation.key}" is not ${keyKinds}`);
        else if (situation.key === situation.id) error('model', `${at}: its key cannot be itself`);
        const rises = situation.above !== undefined;
        const line = rises ? situation.above : situation.below;
        if (rises === (situation.below !== undefined)) {
            error('model', `${at}: needs one of above and below, where it begins`);
        } else if (!isUnit(line)) {
            error('model', `${at}: ${rises ? 'above' : 'below'} must be a number from 0 to 1`);
        } else if (situation.ends === undefined || situation.ends === line) {
            warn('model', `${at}: ends where it begins, so near its line it can begin and end turn after turn; give it an ends on the near side`);
        } else if (!isUnit(situation.ends) || (rises ? situation.ends > line : situation.ends < line)) {
            error('model', `${at}: ends must be a number from 0 to 1 no further than its ${rises ? 'above' : 'below'}`);
        }
        if (typeof situation.desc !== 'string' || !situation.desc.trim()) warn('model', `${at}: has no desc, so its details say nothing of what it is`);
        if (situation.good !== undefined && typeof situation.good !== 'boolean') error('model', `${at}: good must be true or false`);
        if (kinds.get(situation.id) === 'situation' && !readKeys.has(situation.id)) {
            warn('model', `${at}: no effect reads it, so it changes nothing while it lasts`);
        }
        if (situation.revolution !== undefined) {
            checkRule(situation.revolution, `${at} revolution`);
            if (typeof situation.revolution === 'number' && !isUnit(situation.revolution)) error('model', `${at}: revolution must be a chance from 0 to 1, or a fromKey and a formula`);
            if (situation.good === true) warn('model', `${at}: is good news, yet can overthrow the government (revolution)`);
        }
    });

    // Every stat, iggy and affy that can go too far the wrong way has a situation for
    // it, as Democracy 4 has one for each extreme: a stat where more is better below a
    // line, one where more is worse above one, an affy (neither) above one, its zealots
    // once its support grows too far, and an iggy's approval below one, no lower than where
    // the iggy can revolt (rules.json revolt below), so its revolt never comes unannounced.
    const wrongSide = (key, side) => situations.find(situation => isObject(situation) && situation.key === key && situation.good !== true
        && (side === 'above' ? situation.above !== undefined : situation.below !== undefined));
    stats.forEach(stat => {
        if (kinds.get(stat?.id) !== 'stat') return;
        const side = stat.trend === 'negative' || stat.trend === 'neutral' ? 'above' : 'below';
        if (!wrongSide(stat.id, side)) {
            const how = stat.trend === 'neutral' ? 'its support grows too far' : side === 'above' ? 'it rises too far' : 'it falls too far';
            warn('model', `stat "${stat.id}" has no situation for when ${how} (a situation with its key and ${side}), so the bloc slides there unannounced`);
        }
        // And one that is good news for when it goes far the right way, but for the affys,
        // which have none: more of one is neither good nor bad.
        if (stat.trend === 'neutral') return;
        const better = side === 'above' ? 'below' : 'above';
        if (!situations.some(item => isObject(item) && item.key === stat.id && item.good === true && item[better] !== undefined)) {
            warn('model', `stat "${stat.id}" has no good situation for when it goes far the right way (one with its key, ${better} and good), so there is only a crisis to stay out of, and nothing to reach`);
        }
    });
    const revoltLine = isNumber(rules?.revolt?.below) ? rules.revolt.below : null;
    iggys.forEach(iggy => {
        if (kinds.get(iggy?.id) !== 'iggy') return;
        const situation = wrongSide(iggy.id, 'below');
        if (!situation) {
            warn('model', `iggy "${iggy.id}" has no situation for when its approval falls too far (a situation with its key and below), so its revolt comes unannounced`);
        } else if (revoltLine !== null && isNumber(situation.below) && situation.below < revoltLine) {
            warn('model', `situation "${situation.id}" begins below ${situation.below}, under the approval where its iggy can revolt (rules.json revolt below), so a revolt can come before it`);
        }
        // And one that is good news for when it grows loyal, what its loyalty is worth.
        if (!situations.some(item => isObject(item) && item.key === iggy.id && item.good === true && item.above !== undefined)) {
            warn('model', `iggy "${iggy.id}" has no good situation for when its approval rises far (one with its key, above and good), so its loyalty is worth no more than its share of popularity and legitimacy`);
        }
    });
    // An affy's support is worth something to a bloc, and costs it something, before its
    // zealots go too far; and so are the undecided.
    const affyStats = stats.filter(stat => isAffy(stat?.id));
    affyStats.forEach(stat => {
        if (readKeys.has(stat.id)) return;
        warn('model', `affy "${stat.id}" pushes nothing (effects.json), so its support brings a bloc its zealots and nothing else`);
    });
    if (affyStats.length && !readKeys.has('neutrality')) {
        warn('model', 'the undecided push nothing (effects.json has no effect from "neutrality"), so it makes no difference to a bloc how many of its people no affy has won over');
    }
    // The affys share out one people (world.js targetsOf), so they all move at one speed.
    const affySpeeds = [...new Set(affyStats.map(stat => stat.speed))];
    if (affySpeeds.length > 1) {
        error('model', `${dir}/stats.json: the affys move at different speeds (${affySpeeds.join(', ')}), so their shares of a bloc's people can come to more than all of them`);
    }

    // Events (src/engine/model.js): each happens at its chance a turn, a number or a rule,
    // while each of its conditions (when) holds and its regime is among its regimes, if it
    // names any; then its key reads 1 and fades over its lasts, pushing as its effects say,
    // and its money and capital come at once. A dilemma's options do the same once chosen,
    // and an undecided government takes its default option, which can take no capital. An
    // option with a claim to a statute is its holder's own way out, there only while that
    // claim is in force (world.js optionsFor), and one that proposes a claim puts it to the
    // vote, there only while that can be done, so neither can be the default. One that follows
    // a statute comes as it is handed over, by no chance. An event's effects, and an option's,
    // are pushes like effects.json's, so they count as what reads its key and what pushes a
    // stat or iggy; one can be on a part to play too (model.js ROLES).
    const checkOutcome = (entry, at, quiet) => {
        if (entry.lasts !== undefined && !(Number.isInteger(entry.lasts) && entry.lasts >= 1)) {
            error('model', `${at}: lasts must be a whole number of turns, 1 or more`);
        }
        ['money', 'capital'].forEach(field => {
            if (entry[field] !== undefined && !isNumber(entry[field])) error('model', `${at}: ${field} must be a number`);
        });
        let pushes = 0;
        if (entry.effects !== undefined && !isObject(entry.effects)) {
            error('model', `${at}: effects must be an object of stats and iggys, each with its push`);
        } else {
            Object.entries(entry.effects ?? {}).forEach(([toKey, push]) => {
                const toKind = kinds.get(toKey);
                if (toKind !== 'stat' && toKind !== 'iggy' && !ROLES.includes(toKey)) {
                    error('model', `${at}: effects names "${toKey}", which is not a stat, an iggy or a part to play (${ROLES.join(', ')})`);
                } else if (!isNumber(push)) {
                    error('model', `${at}: effects.${toKey} must be a number, its push`);
                } else if (push === 0) {
                    warn('model', `${at}: effects.${toKey} is 0, so it does nothing`);
                } else {
                    if (Math.abs(push) > 1) warn('model', `${at}: effects.${toKey} pushes by more than the whole 0 to 1 range`);
                    pushes += 1;
                    if (!ROLES.includes(toKey)) pushedKeys.add(toKey);
                    if (typeof entry.id === 'string') readKeys.add(entry.id);
                }
            });
        }
        if (!quiet && !pushes && !entry.money && !entry.capital) warn('model', `${at}: has no effects, money or capital, so it changes nothing`);
        if (typeof entry.desc !== 'string' || !entry.desc.trim()) warn('model', `${at}: has no desc, so the event window says nothing of what it is`);
    };
    const holderOf = new Map(statutes.flatMap(claimsOf).filter(isObject).map(claim => [claim.id, claim.iggy]));
    events.forEach((event, index) => {
        if (!isObject(event)) return;
        const at = label('events', index, event);
        if (event.follows !== undefined) {
            if (kinds.get(event.follows) !== 'statute') error('model', `${at}: follows "${event.follows}", which is not a statute`);
            else if (events.findIndex(entry => entry?.follows === event.follows) < index) warn('model', `${at}: follows "${event.follows}", as an event before it does, which alone comes as it is handed over`);
            ['chance', 'when', 'regimes', 'cooldown'].filter(field => event[field] !== undefined).forEach(field => {
                warn('model', `${at}: has a ${field}, but it follows a statute, so it comes whenever that is handed over`);
            });
        } else if (event.chance === undefined) {
            warn('model', `${at}: has no chance, so it never happens`);
        } else {
            checkRule(event.chance, `${at} chance`);
            if (typeof event.chance === 'number' && !isUnit(event.chance)) error('model', `${at}: chance must be a number from 0 to 1, or a fromKey and a formula`);
        }
        if (event.when !== undefined && !Array.isArray(event.when)) {
            error('model', `${at}: when must be a list of conditions`);
        } else {
            (event.when ?? []).forEach((condition, conditionIndex) => {
                const where = `${at} when[${conditionIndex}]`;
                if (!isObject(condition)) {
                    error('model', `${where}: expected a key with an above or a below`);
                    return;
                }
                if (!isRead(condition.key)) error('model', `${where}: key "${condition.key}" is not ${keyKinds}`);
                const rises = condition.above !== undefined;
                const line = rises ? condition.above : condition.below;
                if (rises === (condition.below !== undefined)) error('model', `${where}: needs one of above and below, the line its key must reach`);
                else if (!isNumber(line)) error('model', `${where}: ${rises ? 'above' : 'below'} must be a number`);
            });
        }
        // An event that tells of a policy needs it in force, so its chance or its when reads it.
        const asked = new Set([event.chance?.fromKey, ...(Array.isArray(event.when) ? event.when : []).map(condition => condition?.key)]);
        const told = [...String(event.desc ?? '').matchAll(/\{(\w+)\}/g)].map(match => match[1]);
        told.filter(key => kinds.get(key) === 'policy' && !asked.has(key)).forEach(key => {
            warn('model', `${at}: its desc tells of the policy "${key}", but neither its chance nor its when reads it, so it can happen with that policy not in force`);
        });
        if (event.regimes !== undefined && !Array.isArray(event.regimes)) {
            error('model', `${at}: regimes must be a list of regime ids`);
        } else {
            (event.regimes ?? []).forEach(id => {
                if (!regimeIds.has(id)) error('model', `${at}: regimes names "${id}", which is not a regime in rules.json`);
            });
        }
        if (event.cooldown !== undefined && !(Number.isInteger(event.cooldown) && event.cooldown >= 0)) error('model', `${at}: cooldown must be a whole number of turns, 0 or more`);
        if (event.good !== undefined && typeof event.good !== 'boolean') error('model', `${at}: good must be true or false`);
        if (event.options !== undefined && !Array.isArray(event.options)) error('model', `${at}: options must be a list`);
        const options = optionsOf(event);
        // The options that are there whoever holds what, and whatever can come to a vote.
        const always = options.filter(option => isObject(option) && option.claim === undefined && option.proposes === undefined);
        // A dilemma's own effects are optional: what it does may lie in its options alone.
        checkOutcome(event, at, options.length > 0);
        if (options.length && !always.length) error('model', `${at}: each of its options is a claim's, or proposes one, so an undecided government has none to take; it needs one that is always there`);
        else if (options.length === 1) warn('model', `${at}: a dilemma with a single option leaves nothing to choose; give it another, or make it an event with no options`);
        options.forEach((option, optionIndex) => {
            if (!isObject(option)) return;
            const where = optionLabel(at, optionIndex, option);
            if (option.default !== undefined && typeof option.default !== 'boolean') error('model', `${where}: default must be true or false`);
            checkOutcome(option, where, false);
            if (option.proposes !== undefined) {
                if (kinds.get(option.proposes) !== 'claim') error('model', `${where}: proposes "${option.proposes}", which is not a claim to a statute`);
                if (option.default === true) error('model', `${where}: it puts "${option.proposes}" to the vote, so it cannot be the default, which an undecided government takes`);
            }
            if (option.claim === undefined) return;
            const holder = holderOf.get(option.claim);
            if (kinds.get(option.claim) !== 'claim') error('model', `${where}: "${option.claim}" is not a claim to a statute`);
            else if (holder && !(option.effects?.[holder] > 0)) warn('model', `${where}: it is the own way out of whoever holds "${option.claim}", but does not please the iggy "${holder}"`);
            if (option.default === true) error('model', `${where}: it is there only while "${option.claim}" is in force, so it cannot be the default, which has to be there whoever holds what`);
        });
        // A dilemma that asks whoever holds a statute has an answer from each who can.
        statutes.forEach(statute => {
            const claims = claimsOf(statute).filter(isObject).map(claim => claim.id);
            const silent = claims.filter(id => !options.some(option => isObject(option) && option.claim === id));
            if (silent.length && silent.length < claims.length) warn('model', `${at}: it has an option for some of the claims to "${statute.id}", but none for ${silent.map(id => `"${id}"`).join(', ')}, so it asks nothing of whoever holds it that way`);
        });
        const defaults = always.filter(option => option.default === true);
        if (defaults.length > 1) warn('model', `${at}: more than one option is the default; an undecided government takes the first of them`);
        else if (always.length > 1 && !defaults.length) info('model', `${at}: no option is the default, so an undecided government takes the first`);
        const fallback = defaults[0] ?? always[0] ?? null;
        if (fallback && isNumber(fallback.capital) && fallback.capital < 0) {
            error('model', `${at}: its default option "${fallback.id}" takes capital, which an undecided government may not have`);
        }
    });
    // Every policy has an event of its own, whose chance or when reads its level, so pushing
    // one far comes back to the government.
    const eventKeys = new Set(events.filter(isObject).flatMap(event => [
        event.chance?.fromKey,
        ...(Array.isArray(event.when) ? event.when : []).map(condition => condition?.key)
    ]));
    policies.forEach(policy => {
        if (kinds.get(policy?.id) !== 'policy' || eventKeys.has(policy.id)) return;
        warn('model', `policy "${policy.id}" has no event of its own (one whose chance or when reads it), so pushing it far never comes back to the government`);
    });
    // So does every iggy, one that its approval brings, so that it has its say, and the
    // government an answer, before it revolts.
    iggys.forEach(iggy => {
        if (kinds.get(iggy?.id) !== 'iggy' || eventKeys.has(iggy.id)) return;
        warn('model', `iggy "${iggy.id}" has no event of its own (one whose chance or when reads its approval), so it says nothing before it revolts`);
    });
    // And every stat, so that what the government does to it is felt in what happens to the
    // bloc, and the affys among them, so that each is heard before its zealots come out.
    stats.forEach(stat => {
        if (kinds.get(stat?.id) !== 'stat' || eventKeys.has(stat.id)) return;
        warn('model', `stat "${stat.id}" has no event of its own (one whose chance or when reads it), so nothing happens to the bloc for it`);
    });
    // Every statute has a dilemma with an option for whoever holds it, so that who does
    // matters to what happens to the bloc.
    const askedOf = new Set(events.flatMap(optionsOf).filter(isObject).map(option => option.claim));
    statutes.forEach(statute => {
        if (kinds.get(statute?.id) !== 'statute' || claimsOf(statute).some(claim => askedOf.has(claim?.id))) return;
        warn('model', `statute "${statute.id}" has no dilemma of its own (one with an option for each of its claims), so nothing that happens to the bloc asks who holds it`);
    });
    // Every regime has a dilemma in which its iggy asks for it, once it can be put to the vote.
    const proposed = new Set(events.flatMap(optionsOf).filter(isObject).map(option => option.proposes));
    regimeIds.forEach(id => {
        if (!proposed.has(id)) warn('model', `regime "${id}" has no dilemma that proposes it, so its iggy never asks for the palace`);
    });
    // And every affy's zealots, who can overthrow the government while they are out, bring
    // a dilemma that reads their situation, so it has an answer to them.
    situations.forEach(situation => {
        if (!isObject(situation) || !isAffy(situation.key) || situation.revolution === undefined) return;
        if (events.some(event => isObject(event) && optionsOf(event).length && [event.chance, ...(Array.isArray(event.when) ? event.when : [])].some(rule => (rule?.fromKey ?? rule?.key) === situation.id))) return;
        warn('model', `situation "${situation.id}" has no dilemma of its own (one whose chance or when reads it), so a government has no answer to the zealots of "${situation.key}"`);
    });
    // A stat that a single policy improves leaves a government no choice in how to mend it, and
    // an iggy no policy pleases, or none angers, has nothing to fight for, or against. A policy
    // counts for an iggy once its own effects, at its full level, push the iggy's approval this
    // far.
    const FOUGHT_OVER = 0.2;
    const policyPushes = key => effects
        .filter(effect => isObject(effect) && effect.toKey === key && kinds.get(effect.fromKey) === 'policy')
        .map(effect => {
            try {
                const formula = compileFormula(effect.formula);
                return formula(1) - formula(0);
            } catch {
                return 0;
            }
        });
    stats.forEach(stat => {
        if (kinds.get(stat?.id) !== 'stat' || isAffy(stat.id) || stat.trend === 'neutral') return;
        const better = stat.trend === 'negative' ? -1 : 1;
        const ways = policyPushes(stat.id).filter(push => push * better > 0).length;
        if (ways < 2) warn('model', `stat "${stat.id}" has ${ways ? 'a single policy' : 'no policy'} that improves it, so a government has no choice in how to mend it`);
    });
    iggys.forEach(iggy => {
        if (kinds.get(iggy?.id) !== 'iggy') return;
        const pushes = policyPushes(iggy.id);
        if (!pushes.some(push => push >= FOUGHT_OVER)) warn('model', `iggy "${iggy.id}" has no policy to fight for: none pushes its approval up by ${FOUGHT_OVER} at its full level`);
        if (!pushes.some(push => push <= -FOUGHT_OVER)) warn('model', `iggy "${iggy.id}" has no policy to fight against: none pushes its approval down by ${FOUGHT_OVER} at its full level`);
    });

    // The texts the game shows name keys as {key} (src/js/game-news.js markKeys), each read
    // as the key's icon, then its name in the bloc: a stat, policy, statute, claim, iggy,
    // situation, event or option; or as the icon that stands for a word, political capital
    // as {capital}, an iggy's approval as {approval} and its clout as {clout}, an affy's support
    // as {support}, the government's legitimacy and popularity, which is the vote, as
    // {legitimacy} and {popularity}, and a turn as {turn}. A mark that names nothing shows as it is.
    const WORD_MARKS = ['capital', 'approval', 'clout', 'support', 'legitimacy', 'popularity', 'turn'];
    const checkMarks = (text, at) => {
        if (typeof text !== 'string') return;
        for (const match of text.matchAll(/\{([^}]*)\}/g)) {
            const key = match[1];
            if (WORD_MARKS.includes(key) || ROLES.includes(key) || kinds.has(key)) continue;
            warn('model', `${at}: its desc names {${key}}, which is no key, so the mark shows as it is`);
        }
    };
    [['stats', stats], ['policies', policies], ['statutes', statutes], ['iggys', iggys], ['situations', situations], ['events', events]].forEach(([name, items]) => {
        items.forEach((entry, index) => {
            if (!isObject(entry)) return;
            const at = label(name, index, entry);
            checkMarks(entry.desc, at);
            optionsOf(entry).forEach((option, optionIndex) => checkMarks(option?.desc, optionLabel(at, optionIndex, option)));
            claimsOf(entry).forEach((claim, claimIndex) => checkMarks(claim?.desc, claimLabel(at, claimIndex, claim)));
        });
    });
    checkMarks(palace?.desc, `${rulesAt} palace`);
    (Array.isArray(regimes) ? regimes : []).forEach((regime, index) => {
        checkMarks(regime?.desc, `${rulesAt} regimes[${index}]`);
        checkMarks(regime?.leaves, `${rulesAt} regimes[${index}] leaves`);
        checkMarks(regime?.rule?.desc, `${rulesAt} regimes[${index}] rule`);
    });

    // The shared rules.
    if (rules) {
        const start = isObject(rules.start) ? rules.start : {};
        if (!Number.isInteger(start.year) || !Number.isInteger(start.month) || start.month < 1 || start.month > 12) {
            error('model', `${rulesAt}: start needs a whole year and a month from 1 to 12`);
        }
        if (!Number.isInteger(rules.turnMonths) || rules.turnMonths < 1) error('model', `${rulesAt}: turnMonths must be a whole number, 1 or more`);
        if (!profiles.some(profile => profile?.blocKey === rules.playerBloc)) {
            error('model', `${rulesAt}: playerBloc "${rules.playerBloc}" has no profile in blocs.json`);
        }
        const section = name => {
            if (isObject(rules[name])) return rules[name];
            error('model', `${rulesAt}: needs a "${name}" section`);
            return null;
        };
        const capital = section('capital');
        if (capital) {
            if (!(isNumber(capital.start) && capital.start >= 0)) {
                error('model', `${rulesAt}: capital needs a start of 0 or more`);
            }
            // The share of the capital held that fades each turn (world.js capitalChangeOf),
            // so it settles where its income and the waning meet; there is no fixed limit.
            if (capital.wane === undefined) {
                warn('model', `${rulesAt}: capital has no wane, so the political capital piles up without end`);
            } else if (!(isNumber(capital.wane) && capital.wane > 0 && capital.wane < 1)) {
                error('model', `${rulesAt}: capital.wane must be a share above 0 and below 1, what of the capital held fades each turn; the engine reads it as none`);
            }
            if (capital.max !== undefined) {
                warn('model', `${rulesAt}: capital.max is left over; the capital settles where its income meets capital.wane now, and the engine reads no max`);
            }
            checkRule(capital.income, `${rulesAt} capital.income`);
            // What every capital cost is multiplied by (world.js costFactorOf), from a stat
            // such as authority.
            if (capital.cost !== undefined) checkRule(capital.cost, `${rulesAt} capital.cost`);
        }
        const budget = section('budget');
        if (budget) {
            if (!isNumber(budget.reserves)) error('model', `${rulesAt}: budget.reserves must be a number, the money each bloc starts with, as a share of its yearly output`);
            if (budget.treasury !== undefined) warn('model', `${rulesAt}: budget.treasury is now budget.reserves; the engine reads only budget.reserves`);
            if (!(isNumber(budget.debtLimit) && budget.debtLimit > 0)) {
                error('model', `${rulesAt}: budget.debtLimit must be a number above 0, a share of a bloc's yearly output`);
            } else if (budget.debtLimit > 5) {
                // A share of the yearly output (world.js debtLimitOf): one this big is likely
                // left over from when the limit was a sum of money.
                warn('model', `${rulesAt}: budget.debtLimit of ${budget.debtLimit} is ${budget.debtLimit} years of output; it is a share of the yearly output, not a sum of money`);
            }
            checkRule(budget.income, `${rulesAt} budget.income`);
            // Income moves the reserves, and so debt, within the same turn.
            if (isObject(budget.income) && kinds.has(budget.income.fromKey)) link(budget.income.fromKey, 'debt');
            // Every bloc's revenue is scaled so its budget starts at this balance (world.js).
            if (budget.balance !== undefined && !isNumber(budget.balance)) {
                error('model', `${rulesAt}: budget.balance must be a number, the balance per turn every bloc starts at`);
            } else if (isNumber(budget.balance) && budget.balance < 0) {
                warn('model', `${rulesAt}: budget.balance is below 0, so every bloc starts in deficit, on its way to a default`);
            }
            // The share of the revenue and the taxes collected (world.js collectionOf).
            if (budget.collection !== undefined) checkRule(budget.collection, `${rulesAt} budget.collection`);
            if (budget.interest !== undefined) {
                checkRule(budget.interest, `${rulesAt} budget.interest`);
            } else {
                info('model', `${rulesAt}: budget has no interest, so a debt costs nothing until it reaches debtLimit`);
            }
            // What every bloc's budget is measured against: its output a turn at the start,
            // in the budget's units (world.js), so every cost is a share of the output.
            if (!(isNumber(budget.output) && budget.output > 0)) {
                error('model', `${rulesAt}: budget.output must be a number above 0, a bloc's output a turn in the budget's units`);
            }
            if (budget.outputShare !== undefined) {
                warn('model', `${rulesAt}: budget.outputShare is left over; the budget is measured against budget.output now, and the engine reads no outputShare`);
            }
        }
        // Where a bloc's output heads (world.js outputTargetOf): a rule, read from a stat
        // (the economy), and the share of the way its trend goes a turn (speed).
        if (rules.output !== undefined && !isObject(rules.output)) {
            error('model', `${rulesAt}: output must be an object with a level rule and a speed`);
        } else if (rules.output?.level === undefined) {
            info('model', `${rulesAt}: no output.level, so nothing the player does moves a bloc's output; only the market moves it`);
        } else {
            checkRule(rules.output.level, `${rulesAt} output.level`);
            const from = isObject(rules.output.level) ? kinds.get(rules.output.level.fromKey) : null;
            if (from && from !== 'stat') warn('model', `${rulesAt}: output.level reads a ${from}, but where a bloc's output heads should follow a stat, its economy`);
            if (!(isNumber(rules.output.speed) && rules.output.speed > 0 && rules.output.speed <= 1)) {
                error('model', `${rulesAt}: output.speed must be above 0 and at most 1, the share of the way to its level the output's trend goes a turn`);
            }
        }
        if (rules.output?.growth !== undefined) {
            warn('model', `${rulesAt}: output.growth is left over; the engine reads output.level and output.speed`);
        }
        // The stances a government can take toward an iggy (world.js setStance): each a
        // clout multiplier, an approval push and an upkeep in political capital a turn.
        if (rules.stances !== undefined && !isObject(rules.stances)) {
            error('model', `${rulesAt}: stances must be an object of bolster and suppress`);
        } else {
            Object.entries(rules.stances || {}).forEach(([name, stance]) => {
                const at = `${rulesAt} stances.${name}`;
                if (!['bolster', 'suppress'].includes(name)) error('model', `${at}: is not bolster or suppress`);
                if (!(isNumber(stance?.clout) && stance.clout >= 0)) error('model', `${at}: clout must be a multiplier, 0 or more`);
                if (!isNumber(stance?.approval)) error('model', `${at}: approval must be a number, the push on the iggy's approval`);
                if (!(isNumber(stance?.upkeep) && stance.upkeep >= 0)) error('model', `${at}: upkeep must be a number, 0 or more, the capital it takes a turn`);
                if (isObject(stance) && isNumber(stance.upkeep) && stance.upkeep === 0) warn('model', `${at}: costs nothing a turn, so a government would keep it up for free`);
            });
            if (isObject(rules.stances?.bolster) && isNumber(rules.stances.bolster.clout) && rules.stances.bolster.clout < 1) {
                warn('model', `${rulesAt}: stances.bolster.clout is below 1, so bolstering an iggy shrinks its clout`);
            }
            if (isObject(rules.stances?.suppress) && isNumber(rules.stances.suppress.clout) && rules.stances.suppress.clout > 1) {
                warn('model', `${rulesAt}: stances.suppress.clout is above 1, so suppressing an iggy grows its clout`);
            }
        }
        // When events happen (world.js): gap turns at least between two, the same one again
        // no sooner than its cooldown, and what one does fading over lasts turns, unless it
        // says otherwise.
        if (rules.events === undefined) {
            if (events.length) warn('model', `${rulesAt}: has no "events" section, so events come with no gap between them and what they do fades within a turn`);
        } else if (!isObject(rules.events)) {
            error('model', `${rulesAt}: events must be an object of gap, cooldown and lasts`);
        } else {
            [['gap', 0], ['cooldown', 0], ['lasts', 1]].forEach(([field, least]) => {
                const value = rules.events[field];
                if (value === undefined) warn('model', `${rulesAt}: events.${field} is missing; the engine takes ${least}`);
                else if (!(Number.isInteger(value) && value >= least)) error('model', `${rulesAt}: events.${field} must be a whole number of turns, ${least} or more; the engine takes ${least}`);
            });
        }
        const drift = section('drift');
        if (drift) {
            if (!(isNumber(drift.volatility) && drift.volatility >= 0)) error('model', `${rulesAt}: drift.volatility must be a number, 0 or more`);
            if (!(isNumber(drift.decay) && drift.decay >= 0 && drift.decay < 1)) {
                error('model', `${rulesAt}: drift.decay must be at least 0 and below 1, or the drift never fades`);
            }
        }
        const government = section('government');
        if (government) {
            ['inside', 'outside'].forEach(field => {
                if (!isNumber(government[field])) error('model', `${rulesAt}: government.${field} must be a number`);
            });
            ['weight', 'capital'].forEach(field => {
                if (!(isNumber(government[field]) && government[field] >= 0)) error('model', `${rulesAt}: government.${field} must be a number, 0 or more`);
            });
            if (!(isNumber(government.majority) && government.majority > 0 && government.majority <= 1)) {
                error('model', `${rulesAt}: government.majority must be a share above 0 and at most 1`);
            }
        }
        // Goals (world.js countGoals): how many turns in a row all that one takes has to hold.
        const goalRules = section('goals');
        if (goalRules && !(Number.isInteger(goalRules.hold) && goalRules.hold >= 1)) error('model', `${rulesAt}: goals.hold must be a whole number of turns, 1 or more`);
        // Elections (world.js electionIn, voteNeeded and mandateOf): their policy, the turns of a
        // term, the share of the vote a win takes at each step of the policy, and what it brings.
        const elections = section('elections');
        if (elections) {
            if (kinds.get(ELECTIONS) !== 'policy') error('model', `${dir}/policies.json: needs the policy "${ELECTIONS}", whose level is how honest the elections are`);
            if (!(Number.isInteger(elections.term) && elections.term >= 1)) error('model', `${rulesAt}: elections.term must be a whole number of turns, 1 or more`);
            const { needs } = elections;
            const count = Array.isArray(rules.laws?.steps) ? rules.laws.steps.length : 1;
            if (!Array.isArray(needs) || needs.length !== count || !needs.every(isUnit)) {
                error('model', `${rulesAt}: elections.needs must be a share of the vote from 0 to 1 for each of the ${count} steps a policy has`);
            } else if (needs.some((need, index) => need < needs[index - 1])) {
                warn('model', `${rulesAt}: elections.needs goes down from one step to the next, so a more honest vote is easier to win`);
            }
            const brings = checkFormula(elections.mandate, `${rulesAt} elections.mandate`);
            if (brings && brings.at(-1) <= brings[0]) warn('model', `${rulesAt}: elections.mandate brings no more political capital for a bigger win`);
        }
        const legitimacy = section('legitimacy');
        if (legitimacy) {
            ['clout', 'approval', 'crowding'].forEach(field => {
                if (!(isNumber(legitimacy[field]) && legitimacy[field] >= 0)) error('model', `${rulesAt}: legitimacy.${field} must be a number, 0 or more`);
            });
            if (!(Number.isInteger(legitimacy.size) && legitimacy.size >= 0)) error('model', `${rulesAt}: legitimacy.size must be a whole number of iggys, 0 or more`);
        }
        const clout = section('clout');
        if (clout && !(isUnit(clout.marginal) && isUnit(clout.powerful) && clout.marginal < clout.powerful)) {
            error('model', `${rulesAt}: clout needs a marginal and a powerful share from 0 to 1, marginal the lower`);
        }
        if (!Array.isArray(rules.moods) || !rules.moods.length) {
            error('model', `${rulesAt}: needs a "moods" list`);
        } else {
            let bound = -Infinity;
            rules.moods.forEach((mood, index) => {
                const at = `${rulesAt} moods[${index}]`;
                if (typeof mood?.name !== 'string' || !mood.name.trim()) error('model', `${at}: needs a name`);
                const last = index === rules.moods.length - 1;
                if (last ? mood?.below !== undefined : !(isUnit(mood?.below) && mood.below > bound)) {
                    error('model', last ? `${at}: the last mood takes every approval left, so it has no "below"` : `${at}: below must be an approval from 0 to 1, above the mood before it`);
                }
                if (isNumber(mood?.below)) bound = mood.below;
            });
        }
        const laws = section('laws');
        if (laws) {
            ['sensitivity', 'debate'].forEach(field => {
                if (!(isNumber(laws[field]) && laws[field] >= 0)) error('model', `${rulesAt}: laws.${field} must be a number, 0 or more`);
            });
            // The levels a policy's steps end at (world.js stepOf).
            if (laws.steps === undefined) {
                warn('model', `${rulesAt}: laws has no steps, so every policy is a single one, and only bringing it in or ending it takes a vote`);
            } else if (!Array.isArray(laws.steps) || laws.steps.at(-1) !== 1 || !laws.steps.every((top, index) => isNumber(top) && top > (laws.steps[index - 1] ?? 0))) {
                error('model', `${rulesAt}: laws.steps must be levels above 0, each higher than the one before it, the last one 1`);
            }
            // The vote: the more of the weight is for a law, the likelier it passes, from next to
            // never with none of it to next to always with all.
            const chances = checkFormula(laws.pass, `${rulesAt} laws.pass`);
            if (chances?.some((chance, index) => index > 0 && chance < chances[index - 1])) {
                warn('model', `${rulesAt}: laws.pass "${laws.pass}" falls as a law's support grows, so some laws pass less often with more iggys for them`);
            } else if (chances && (chances[0] > 0.1 || chances.at(-1) < 0.9)) {
                warn('model', `${rulesAt}: laws.pass "${laws.pass}" gives a law with no support a chance of ${chances[0]} and one with all of it ${chances.at(-1)}, so a vote is partly luck, whatever the iggys want`);
            }
            const legitimacies = checkFormula(laws.legitimacy, `${rulesAt} laws.legitimacy`);
            if (legitimacies && legitimacies.at(-1) < 0.9) {
                warn('model', `${rulesAt}: laws.legitimacy "${laws.legitimacy}" leaves even the most legitimate government ${legitimacies.at(-1)} of a law's chance, so a law every iggy backs can still fail`);
            }
        }
        // What handing a statute over takes, and what comes of it (world.js statuteSwing).
        if (rules.statutes === undefined) {
            if (statutes.length) warn('model', `${rulesAt}: has no "statutes" section, so handing one over takes no capital, and holding one pleases nobody`);
        } else if (!isObject(rules.statutes)) {
            error('model', `${rulesAt}: statutes must be an object of capital, turns, approval, inertia and lean`);
        } else {
            ['capital', 'approval', 'lean'].forEach(field => {
                if (!(isNumber(rules.statutes[field]) && rules.statutes[field] >= 0)) error('model', `${rulesAt}: statutes.${field} must be a number, 0 or more`);
            });
            [['turns', 1], ['inertia', 0]].forEach(([field, least]) => {
                if (!(Number.isInteger(rules.statutes[field]) && rules.statutes[field] >= least)) error('model', `${rulesAt}: statutes.${field} must be a whole number of turns, ${least} or more`);
            });
            if (rules.statutes.approval === 0) warn('model', `${rulesAt}: statutes.approval is 0, so an iggy neither wants a statute nor minds losing it`);
        }
        const revolt = section('revolt');
        if (revolt) {
            if (!isUnit(revolt.below)) error('model', `${rulesAt}: revolt.below must be an approval from 0 to 1`);
            checkFormula(revolt.chance, `${rulesAt} revolt.chance`);
        }
        const ideology = section('ideology');
        if (ideology) {
            ['weight', 'blend'].forEach(field => {
                if (!(isNumber(ideology[field]) && ideology[field] >= 0)) error('model', `${rulesAt}: ideology.${field} must be a number, 0 or more`);
            });
            if (!isUnit(ideology.opposite)) error('model', `${rulesAt}: ideology.opposite must be a share from 0 to 1`);
            // How an affy's policy pleases the iggys that lean toward it and angers those
            // against it, along its level (world.js ideologyPush): from none of it to all of it,
            // which weight gives.
            ['pleases', 'angers'].forEach(field => {
                if (ideology[field] === undefined) {
                    warn('model', `${rulesAt}: ideology has no ${field}, so an affy's policy ${field} the iggys in a straight line along its level`);
                    return;
                }
                const curve = checkFormula(ideology[field], `${rulesAt} ideology.${field}`);
                if (curve && (curve[0] !== 0 || Math.abs(curve.at(-1) - 1) > 1e-9)) {
                    warn('model', `${rulesAt}: ideology.${field} "${ideology[field]}" goes from ${curve[0]} to ${curve.at(-1)}; it should go from 0 to 1, as ideology.weight says how far it pushes at the policy's full level`);
                }
            });
            const paired = new Set();
            (Array.isArray(ideology.pairs) ? ideology.pairs : []).forEach((pair, index) => {
                if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(isAffy) || pair[0] === pair[1]) {
                    error('model', `${rulesAt} ideology.pairs[${index}]: needs two different affy stats`);
                    return;
                }
                pair.forEach(affy => {
                    if (paired.has(affy)) error('model', `${rulesAt} ideology.pairs[${index}]: "${affy}" is in another pair already`);
                    paired.add(affy);
                });
            });
            if (!Array.isArray(ideology.pairs)) error('model', `${rulesAt}: ideology.pairs must be a list of affy pairs`);
            // The fact sheets draw each affy across from its opposite, pair by pair (factsheet.js splitOrder).
            stats.filter(stat => isAffy(stat?.id) && !paired.has(stat.id)).forEach(stat => {
                warn('model', `${rulesAt} ideology.pairs: "${stat.id}" has no opposite, so the affys' strip leaves it out`);
            });
        }
        // The affys' zealots are situations now (situations.json revolution).
        if (rules.movements !== undefined) warn('model', `${rulesAt}: the "movements" section is left over; an affy's zealots are a situation of its own, which can overthrow the government (situations.json revolution)`);
        if (rules.ai !== undefined) warn('model', `${rulesAt}: the "ai" section is left over; no bloc but the one played is governed any more`);
        ['leanings', 'leaningPolicies'].forEach(field => {
            const list = rules[field];
            if (list !== undefined && !(Array.isArray(list) && list.every(isNumber))) error('model', `${rulesAt}: ${field} must be a list of numbers`);
        });
        if (Array.isArray(rules.leaningPolicies) && !rules.leaningPolicies.every(isUnit)) {
            error('model', `${rulesAt}: leaningPolicies are policy levels, each from 0 to 1`);
        }
        if (rules.derive !== undefined && !isObject(rules.derive)) {
            error('model', `${rulesAt}: derive must be an object of stats`);
        } else {
            Object.entries(rules.derive || {}).forEach(([key, entry]) => {
                const at = `${rulesAt} derive.${key}`;
                if (kinds.get(key) !== 'stat') error('model', `${at}: "${key}" is not a stat`);
                if (!MEASURES.includes(entry?.measure)) error('model', `${at}: measure must be one of ${MEASURES.join(', ')}`);
                checkFormula(entry?.formula, at);
            });
        }
    }

    // Bloc profiles: one per bloc of data/bloc-data.json that the game plays.
    const blocTags = new Set((readJson('data/bloc-data.json')?.children || []).map(child => child?.tag).filter(Boolean));
    const profiled = new Set();
    const goalIds = new Map();
    const leaningCount = Array.isArray(rules?.leanings) ? rules.leanings.length : 0;
    profiles.forEach((profile, index) => {
        const at = `${dir}/blocs.json blocs[${index}]${typeof profile?.blocKey === 'string' ? ` "${profile.blocKey}"` : ''}`;
        if (!isObject(profile)) {
            error('model', `${at}: expected an object`);
            return;
        }
        if (!blocTags.has(profile.blocKey)) error('model', `${at}: blocKey is not the tag of a bloc in data/bloc-data.json`);
        else if (profiled.has(profile.blocKey)) error('model', `${at}: repeats the bloc "${profile.blocKey}"`);
        else profiled.add(profile.blocKey);
        if (!regimeIds.has(profile.regime)) error('model', `${at}: regime "${profile.regime}" is not a regime in rules.json`);
        // The money the bloc starts with (world.js), in place of the rules' budget.reserves;
        // below zero, its debt.
        if (profile.reserves !== undefined) {
            const debtLimit = rules?.budget?.debtLimit;
            if (!isNumber(profile.reserves)) {
                error('model', `${at}: reserves must be a number, the money it starts with as a share of its yearly output (below zero, its debt)`);
            } else if (isNumber(debtLimit) && -profile.reserves >= debtLimit) {
                error('model', `${at}: reserves of ${profile.reserves} are a debt at or past budget.debtLimit (${debtLimit}), so the government would default on its first turn`);
            }
        }
        // The political capital the bloc starts with (world.js), in place of the rules'
        // capital.start.
        if (profile.capital !== undefined && !(isNumber(profile.capital) && profile.capital >= 0)) {
            error('model', `${at}: capital must be a number, 0 or more, the political capital it starts with`);
        }
        // The turns to its first election (world.js), which is a whole term away without it, for a
        // bloc that starts with a vote: by its own policies, its regime's, or the policy itself.
        const { firstElection } = profile;
        if (firstElection !== undefined) {
            if (!(Number.isInteger(firstElection) && firstElection >= 1 && !(firstElection > rules?.elections?.term))) {
                error('model', `${at}: firstElection must be a whole number of turns, from 1 to a term (rules.json elections.term)`);
            }
            const regime = Array.isArray(regimes) ? regimes.find(entry => entry?.id === profile.regime) : null;
            const level = profile.policies?.[ELECTIONS] ?? regime?.policies?.[ELECTIONS] ?? policies.find(policy => policy?.id === ELECTIONS)?.level;
            if (!(level > 0)) warn('model', `${at}: firstElection changes nothing, as it starts with no elections (policies.${ELECTIONS}, its own or its regime's)`);
        }
        if (profile.government !== undefined) {
            if (!Array.isArray(profile.government) || !profile.government.length) {
                error('model', `${at}: government must be a list of iggy ids`);
            } else {
                profile.government.forEach(id => {
                    if (kinds.get(id) !== 'iggy') error('model', `${at}: government names "${id}", which is not an iggy`);
                });
            }
        }
        if (profile.leanings !== undefined) {
            if (!Array.isArray(profile.leanings)) {
                error('model', `${at}: leanings must be a list of affy stats`);
            } else {
                profile.leanings.forEach(id => {
                    if (stats.find(stat => stat?.id === id)?.category !== 'affy') error('model', `${at}: leaning "${id}" is not an affy stat`);
                });
                if (new Set(profile.leanings).size !== profile.leanings.length) warn('model', `${at}: names a leaning twice`);
                if (profile.leanings.length > leaningCount) {
                    warn('model', `${at}: has more leanings than rules.json gives support for (${leaningCount}), so the rest change nothing`);
                }
            }
        }
        [['start', ['stat', 'iggy'], isUnit, 'must be a number from 0 to 1'],
            ['policies', ['policy'], isUnit, 'must be a level from 0 to 1'],
            ['names', ['iggy', 'affy'], value => typeof value === 'string' && value.trim() !== '', 'must be a name to show']].forEach(([field, allowed, ok, rule]) => {
            if (profile[field] === undefined) return;
            if (!isObject(profile[field])) {
                error('model', `${at}: ${field} must be an object`);
                return;
            }
            Object.entries(profile[field]).forEach(([key, value]) => {
                // A name can go to an iggy, or to an affy, as what its followers there are
                // called.
                const kind = isAffy(key) && field === 'names' ? 'affy' : kinds.get(key);
                if (!allowed.includes(kind)) error('model', `${at}: ${field} names "${key}", which is no ${allowed.join(' or ')}`);
                else if (!ok(value)) error('model', `${at}: ${field}.${key} ${rule}`);
            });
        });
        // The claims its statutes start with, where its lore says who holds one.
        if (profile.statutes !== undefined && !isObject(profile.statutes)) {
            error('model', `${at}: statutes must be an object of statutes, each with the claim it starts with`);
        } else {
            Object.entries(profile.statutes ?? {}).forEach(([id, claim]) => {
                const statute = statutes.find(entry => entry?.id === id);
                if (!statute) error('model', `${at}: statutes names "${id}", which is not a statute`);
                else if (!claimsOf(statute).some(entry => entry?.id === claim)) error('model', `${at}: statutes.${id} "${claim}" is not one of its claims`);
            });
        }
        // The texts put an article before most of its names themselves, and a name says one
        // thing alone.
        const named = isObject(profile.names) ? Object.entries(profile.names) : [];
        named.forEach(([key, name], place) => {
            if (/^(the|an?)\s/i.test(name)) warn('model', `${at}: names.${key} "${name}" starts with an article, which the texts have already`);
            const first = named.findIndex(([, other]) => other === name);
            if (first < place) warn('model', `${at}: names.${key} and names.${named[first][0]} are both "${name}", so the texts do not tell them apart`);
        });
        // Its goals (world.js goalsOf, goals.js), one for each difficulty, the easiest first.
        const goals = profile.goals ?? [];
        if (!Array.isArray(goals)) {
            error('model', `${at}: goals must be a list`);
        } else {
            if (goals.length > DIFFICULTIES.length) error('model', `${at}: has ${goals.length} goals, more than there are difficulties (${DIFFICULTIES.join(', ')})`);
            else if (goals.length < DIFFICULTIES.length) warn('model', `${at}: has ${goals.length} goal(s), so none of these difficulties: ${DIFFICULTIES.slice(goals.length).join(', ')}`);
            goals.forEach((goal, place) => {
                const on = `${at} goals[${place}]${typeof goal?.id === 'string' ? ` "${goal.id}"` : ''}`;
                if (!isObject(goal) || typeof goal.id !== 'string' || !goal.id) {
                    error('model', `${on}: needs an id`);
                    return;
                }
                if (kinds.has(goal.id)) error('model', `${on}: its id is a key already, a ${kinds.get(goal.id)}`);
                else if (goalIds.has(goal.id)) error('model', `${on}: its id is that of a goal of "${goalIds.get(goal.id)}" too`);
                else goalIds.set(goal.id, profile.blocKey);
                ['name', 'desc'].forEach(field => {
                    if (typeof goal[field] !== 'string' || !goal[field].trim()) error('model', `${on}: ${field} must be a text`);
                });
                if (goal.name?.length > GOAL_NAME_LENGTH) warn('model', `${on}: its name "${goal.name}" has ${goal.name.length} letters, and the turn panel cuts off one of more than ${GOAL_NAME_LENGTH} beside the turns left to it`);
                const namesake = Object.values(profile.names ?? {}).find(name => bareName(name) === bareName(goal.name));
                if (namesake) warn('model', `${on}: its name "${goal.name}" is that of an iggy or an affy there too, "${namesake}" (names), so the texts do not tell them apart`);
                if (!Array.isArray(goal.when) || !goal.when.length) {
                    error('model', `${on}: when must be a list of conditions, or it would be won by itself`);
                    return;
                }
                goal.when.forEach((condition, index) => {
                    const where = `${on} when[${index}]`;
                    const line = condition?.above ?? condition?.below;
                    if (!isObject(condition) || (condition.above !== undefined) === (condition.below !== undefined) || !isNumber(line)) {
                        error('model', `${where}: needs a key and one of above and below, a number`);
                        return;
                    }
                    const kind = kinds.get(condition.key);
                    if (!kind || kind === 'statute') error('model', `${where}: "${condition.key}" is no key with a value`);
                    // A situation or a claim is in force or not, and nothing between.
                    else if (['situation', 'claim'].includes(kind) && line !== (condition.above !== undefined ? 1 : 0)) {
                        error('model', `${where}: the ${kind} "${condition.key}" reads 1 in force and 0 otherwise, so it needs above 1 or below 0`);
                    }
                    if (goal.when.findIndex(other => other?.key === condition.key) < index) warn('model', `${where}: names "${condition.key}" twice`);
                });
            });
        }
        // Its affys' shares of its people as a game starts (world.js createBloc): the
        // shared start, and more for its leanings, or what the profile itself sets.
        const leanings = Array.isArray(profile.leanings) ? profile.leanings : [];
        const shares = new Map(affyStats
            .map(stat => [stat.id, profile.start?.[stat.id] ?? stat.start + (rules?.leanings?.[leanings.indexOf(stat.id)] ?? 0)])
            .filter(([, share]) => isNumber(share)));
        const won = [...shares.values()].reduce((sum, share) => sum + share, 0);
        // Its leanings put policies in force, the first one's furthest, so they are the
        // affys the most of its people start out for, in that order.
        leanings.forEach((id, place) => {
            const [ahead, share] = [...shares].filter(([other]) => !leanings.slice(0, place).includes(other)).sort((a, b) => b[1] - a[1])[0] ?? [];
            if (share > shares.get(id) + 1e-9) {
                warn('model', `${at}: leans toward "${id}" before "${ahead}", which more of its people start out for (${Math.round(share * 100)}% against ${Math.round(shares.get(id) * 100)}%), so the policies it starts with are not those of its leading affys (leanings, rules.json leaningPolicies)`);
            }
        });
        if (won > 1 + 1e-9) {
            error('model', `${at}: its affys start with ${Math.round(won * 100)}% of its people between them, more than there are, so none are undecided and all of them fall from the first turn (stats.json start, rules.json leanings)`);
        }
    });
    blocTags.forEach(tag => {
        if (!profiled.has(tag)) info('model', `bloc "${tag}" has no profile in ${dir}/blocs.json, so it cannot be played`);
    });
    // Any bloc with a profile can be played, chosen from its POI's popup with the key on
    // its data side (factsheet.js), and the top bar shows it by that POI's icon.
    let pois = null;
    try {
        pois = JSON.parse(read(abs('data/pois.json')));
    } catch {
        // checkPois reports a missing or broken file.
    }
    if (Array.isArray(pois)) {
        profiled.forEach(tag => {
            const poi = pois.find(entry => entry?.dataKey === tag);
            if (!poi) warn('model', `bloc "${tag}" has no POI with that dataKey in data/pois.json, so it can never be chosen to play, and would show no icon in the top bar`);
            else if (!poi.icon) warn('model', `bloc "${tag}": its POI "${poi.id}" has no icon, so the top bar shows none when it is played`);
        });
    }
    // Every iggy, every regime and every affy goes by an icon named after its
    // id (game-news.js iggyIcon, regimeIcon and affyIcon).
    iggys.forEach(iggy => {
        if (kinds.get(iggy?.id) !== 'iggy' || exists(abs(`assets/iggys/${iggy.id}.svg`))) return;
        warn('model', `iggy "${iggy.id}" has no icon, assets/iggys/${iggy.id}.svg, so its rows and chart show a broken image`);
    });
    // And every goal by one named after how hard it is (goalIcon), which the rings that come round the
    // globe as it is won are made of (goalRing, win.js), each in a file of its own.
    DIFFICULTIES.forEach(id => {
        const [icon, ring] = [`assets/goals/${id}.svg`, `assets/goals/${id}-ring.svg`];
        if (!exists(abs(icon))) warn('model', `the difficulty "${id}" has no icon, ${icon}, so the goals of it show a broken image`);
        if (!exists(abs(ring))) warn('model', `the difficulty "${id}" has no ring, ${ring}, so none comes round the globe as a goal of it is won`);
        if (!exists(abs(icon)) || !exists(abs(ring))) return;
        const banner = /\sd="([^"]+)"/.exec(read(abs(icon)))?.[1];
        if (banner && !read(abs(ring)).includes(`d="${banner}"`)) warn('assets', `${ring}: its banner is not the one in ${icon}, so the rings of a goal won do not match its icon`);
    });
    regimeIds.forEach(id => {
        if (!exists(abs(`assets/regimes/${id}.svg`))) warn('model', `regime "${id}" has no icon, assets/regimes/${id}.svg, so the top bar and the titles of the blocs under it show a broken image`);
    });
    stats.forEach(stat => {
        if (stat?.category !== 'affy' || exists(abs(`assets/affys/${stat.id}.svg`))) return;
        warn('model', `affy "${stat.id}" has no icon, assets/affys/${stat.id}.svg, so its part of the affys' strip and the texts that name it show a broken image`);
    });
    // And the undecided by theirs (game-news.js DERIVED_ICONS).
    if (!exists(abs('assets/affys/neutrality.svg'))) warn('model', 'the undecided have no icon, assets/affys/neutrality.svg, so their part of the affys\' strip shows a broken image');
    // The bloc's numbers with an icon (game-news.js numberIcon, as the scripts call it):
    // political capital, the reserves, legitimacy and popularity, in the top bar and the
    // fact sheets, and in the middle of a text (iconText), political capital's, an iggy's
    // approval's and clout's, and an affy's support's.
    const numberKeys = new Set();
    for (const file of fs.readdirSync(abs('src/js')).filter(name => name.endsWith('.js'))) {
        for (const match of read(abs(`src/js/${file}`)).matchAll(/\bnumberIcon\('([^']+)'\)/g)) numberKeys.add(match[1]);
    }
    numberKeys.forEach(key => {
        if (!exists(abs(`assets/numbers/${key}.svg`))) warn('assets', `the number "${key}" has no icon, assets/numbers/${key}.svg, so the top bar, its rows and any text that names it show a broken image`);
    });
    // The kinds of keys with an icon (game-news.js kindIcon, as the scripts call it): every
    // stat but the affys, and every policy, in the fact sheets.
    const kindKeys = new Set();
    for (const file of fs.readdirSync(abs('src/js')).filter(name => name.endsWith('.js'))) {
        for (const match of read(abs(`src/js/${file}`)).matchAll(/\bkindIcon\('([^']+)'\)/g)) kindKeys.add(match[1]);
    }
    kindKeys.forEach(kind => {
        if (!exists(abs(`assets/kinds/${kind}.svg`))) warn('assets', `the kind "${kind}" has no icon, assets/kinds/${kind}.svg, so its rows in the fact sheets show a broken image`);
    });

    // What loads but does nothing.
    policies.forEach(policy => {
        if (kinds.get(policy?.id) !== 'policy' || readKeys.has(policy.id) || policy.cost !== undefined) return;
        warn('model', `policy "${policy.id}" has no effects and no cost, so changing it does nothing`);
    });
    [...stats, ...iggys].forEach(entry => {
        const kind = kinds.get(entry?.id);
        if ((kind === 'stat' || kind === 'iggy') && !pushedKeys.has(entry.id)) {
            info('model', `${kind} "${entry.id}" is pushed by no effect, so it only moves with its drift and the government`);
        }
    });

    // A loop of effects with no inertia anywhere along it acts in full every turn, so it
    // can swing back and forth or run away. Legitimacy and popularity follow every
    // iggy's approval and clout within the same turn, so those links count as well.
    iggys.forEach(iggy => {
        if (kinds.get(iggy?.id) !== 'iggy') return;
        ['legitimacy', 'popularity'].forEach(derived => {
            link(iggy.id, derived);
            if (isObject(iggy.clout) && kinds.has(iggy.clout.fromKey)) link(iggy.clout.fromKey, derived);
        });
    });
    const marks = new Map();
    const trail = [];
    const reported = new Set();
    const visit = key => {
        marks.set(key, 'open');
        trail.push(key);
        (instant.get(key) || new Set()).forEach(next => {
            if (marks.get(next) === 'open') {
                const loop = [...trail.slice(trail.indexOf(next)), next];
                const loopId = [...new Set(loop)].sort().join(',');
                if (!reported.has(loopId)) {
                    reported.add(loopId);
                    warn('model', `effects loop with no inertia: ${loop.join(' -> ')}; give one of its effects some inertia`);
                }
            } else if (!marks.has(next)) {
                visit(next);
            }
        });
        trail.pop();
        marks.set(key, 'done');
    };
    [...instant.keys()].forEach(key => {
        if (!marks.has(key)) visit(key);
    });

    // With nothing else wrong, the engine itself must accept the files, and no bloc should start
    // with a partner in its coalition that has too little clout to stay there, or with a goal that
    // holds already, which would be won by doing nothing (world.js).
    if (errors.length === errorsBefore) {
        try {
            const model = createModel(files);
            startingBlocs(model, readJson('data/bloc-data.json')).forEach((bloc, blocKey) => {
                const shares = cloutShares(bloc, model);
                bloc.government.filter(id => cloutTier(shares.get(id), model) === 'marginal').forEach(id => {
                    warn('model', `${dir}/blocs.json "${blocKey}": its coalition starts with "${id}", which has too little clout to stay in it (rules.json clout marginal), so it leaves on the first turn`);
                });
                goalsOf(bloc, model).filter(({ met }) => met.every(Boolean)).forEach(({ goal }) => {
                    warn('model', `${dir}/blocs.json "${blocKey}": all that its goal "${goal.id}" takes is so as a game starts, so it is won by doing nothing`);
                });
            });
        } catch (e) {
            error('model', `src/engine does not accept ${dir}: ${e.message}`);
        }
    }
}

// ------------------------------------------------------------- check data files
// Walk a feed's JSON tree and report duplicate tag/name values.
function checkDataFileDuplicates(filePath) {
    const data = readJson(filePath);
    if (!data) return;

    const seenTags = new Map();   // tag -> file
    const seenNames = new Map();  // name -> file

    function walk(node) {
        if (!node || typeof node !== 'object') return;

        // Check tag
        if (typeof node.tag === 'string' && node.tag.trim()) {
            if (seenTags.has(node.tag)) {
                error('data', `duplicate tag "${node.tag}" in ${filePath}`);
            } else {
                seenTags.set(node.tag, filePath);
            }
        }

        // Check name
        if (typeof node.name === 'string' && node.name.trim()) {
            if (seenNames.has(node.name)) {
                error('data', `duplicate name "${node.name}" in ${filePath}`);
            } else {
                seenNames.set(node.name, filePath);
            }
        }

        // Recurse into children
        const children = Array.isArray(node.children) ? node.children : [];
        for (const child of children) {
            walk(child);
        }
    }

    walk(data);
}

// ---------------------------------------------------------------------- syntax

function listJs(dir) {
    if (!exists(abs(dir))) return [];
    return fs.readdirSync(abs(dir)).filter(f => f.endsWith('.js')).map(f => `${dir}/${f}`);
}

function listCss(dir) {
    if (!exists(abs(dir))) return [];
    return fs.readdirSync(abs(dir)).filter(f => f.endsWith('.css')).map(f => `${dir}/${f}`);
}

function checkSyntax() {
    const files = [...listJs('data/loc'), ...listJs('src/js'), ...listJs('src/engine')];
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-'));
    try {
        files.forEach((rel, index) => {
            const code = read(abs(rel));
            // Copy to a temp file with an explicit extension so a future package.json
            // "type" setting cannot change how the file is parsed.
            const isModule = /\bimport\.meta\b|^\s*(?:import|export)\s/m.test(code);
            const target = path.join(temp, `${index}${isModule ? '.mjs' : '.cjs'}`);
            fs.writeFileSync(target, code);
            const result = spawnSync(process.execPath, ['--check', target], { encoding: 'utf8' });
            if (result.status !== 0) {
                const detail = result.stderr.split('\n').filter(Boolean).slice(0, 4).join(' | ').replaceAll(target, rel);
                error('syntax', `${rel}: ${detail}`);
            }
        });
    } finally {
        fs.rmSync(temp, { recursive: true, force: true });
    }
}

// ----------------------------------------------------------------- stylesheets

// index.html links every stylesheet itself so they all download at once. A file in
// src/css that is neither linked nor @imported is never applied, and the cascade
// relies on reduced-motion.css coming last. A var(--x) without a fallback drops its
// whole declaration when --x is never set, which shows no error in the browser.
function checkStylesheets(html) {
    if (!html) return;
    const linked = [...html.matchAll(/<link\b[^>]*>/g)]
        .map(match => match[0])
        .filter(tag => /\brel="stylesheet"/.test(tag))
        .map(tag => /\bhref="([^"]+)"/.exec(tag)?.[1])
        .filter(href => href && !isExternal(href))
        .map(stripQuery);

    // Stylesheets reached from the links, following @import.
    const loaded = new Set();
    const queue = linked.map(href => abs(href));
    while (queue.length) {
        const file = queue.shift();
        if (loaded.has(file) || !exists(file)) continue;
        loaded.add(file);
        for (const match of read(file).matchAll(/@import\s+(?:url\(\s*)?["']([^"')]+)["']/g)) {
            if (!isExternal(match[1])) queue.push(path.resolve(path.dirname(file), stripQuery(match[1])));
        }
    }
    const cssFiles = listCss('src/css');
    cssFiles.forEach(rel => {
        if (!loaded.has(abs(rel))) warn('css', `${rel} is not linked from index.html (or imported by a linked stylesheet), so it is never applied`);
    });
    if (linked.length && !linked.at(-1).endsWith('reduced-motion.css')) {
        warn('css', `reduced-motion.css should be the last stylesheet linked from index.html (the last one is ${linked.at(-1)}), or later rules can undo the reduced-motion overrides`);
    }

    // Custom properties are set in the stylesheets, registered with @property, or set
    // from the scripts (style.setProperty('--x', ...) or "--x:" in an inline style).
    const cssTexts = cssFiles.map(rel => [rel, read(abs(rel))]);
    const defined = new Set();
    cssTexts.forEach(([, text]) => {
        for (const match of text.matchAll(/(--[\w-]+)\s*:/g)) defined.add(match[1]);
        for (const match of text.matchAll(/@property\s+(--[\w-]+)/g)) defined.add(match[1]);
    });
    const scripts = ['src/default.js', ...listJs('src/js')]
        .filter(rel => exists(abs(rel)))
        .map(rel => read(abs(rel)))
        .join('\n') + html;
    for (const match of scripts.matchAll(/setProperty\(\s*['"`](--[\w-]+)/g)) defined.add(match[1]);
    for (const match of scripts.matchAll(/(--[\w-]+)\s*:/g)) defined.add(match[1]);

    cssTexts.forEach(([rel, text]) => {
        const reported = new Set();
        for (const match of text.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
            const name = match[1];
            if (defined.has(name) || reported.has(name)) continue;
            reported.add(name);
            warn('css', `${rel} uses var(${name}) without a fallback, but ${name} is never set, so those declarations are ignored`);
        }
    });

    // A url(#id), such as an SVG filter, that names no element in index.html applies
    // nothing, which shows no error in the browser either.
    cssTexts.forEach(([rel, text]) => {
        for (const match of text.matchAll(/url\(\s*["']?#([\w-]+)["']?\s*\)/g)) {
            if (!new RegExp(`\\sid=["']${match[1]}["']`).test(html)) {
                warn('css', `${rel} uses url(#${match[1]}), but index.html has no element with that id, so it applies nothing`);
            }
        }
    });
}

// --------------------------------------------------------------- font coverage

// The page is set in Source Code Pro from Google Fonts, which serves the font in subsets
// by script; the browser loads a subset once a character in it shows. FONT_RANGES lists
// what those subsets cover (the unicode-range lines of the font's Google Fonts
// stylesheet). Any other character, unless index.html requests it on its own in the
// text= of a Google Fonts link, is drawn in a fallback font that differs between devices
// and can be wider or taller, so the text around it shifts (scrambled text on phones, most
// of all). text= only helps for a character the font has; for one it lacks, use another.
// Checked: the page, the data and text files, the scripts and the stylesheets, their
// comments aside.
const FONT_RANGES = [
    // latin
    '0000-00FF', '0131', '0152-0153', '02BB-02BC', '02C6', '02DA', '02DC', '0304', '0308', '0329',
    '2000-206F', '20AC', '2122', '2191', '2193', '2212', '2215', 'FEFF', 'FFFD',
    // latin-ext
    '0100-02BA', '02BD-02C5', '02C7-02CC', '02CE-02D7', '02DD-02FF', '1D00-1DBF', '1E00-1E9F',
    '1EF2-1EFF', '2020', '20A0-20AB', '20AD-20C4', '2113', '2C60-2C7F', 'A720-A7FF',
    // vietnamese
    '0102-0103', '0110-0111', '0128-0129', '0168-0169', '01A0-01A1', '01AF-01B0', '0300-0301',
    '0303-0304', '0308-0309', '0323', '1EA0-1EF9',
    // greek, greek-ext
    '0370-0377', '037A-037F', '0384-038A', '038C', '038E-03A1', '03A3-03FF', '1F00-1FFF',
    // cyrillic, cyrillic-ext
    '0400-045F', '0490-0491', '04B0-04B1', '2116', '0460-052F', '1C80-1C8A', '20B4', '2DE0-2DFF',
    'A640-A69F', 'FE2E-FE2F'
].map(range => range.split('-').map(hex => parseInt(hex, 16))).map(([low, high = low]) => [low, high]);

const inFontRanges = code => FONT_RANGES.some(([low, high]) => code >= low && code <= high);
const withoutCodeComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function listJsonDeep(dir) {
    if (!exists(abs(dir))) return [];
    return fs.readdirSync(abs(dir), { withFileTypes: true }).flatMap(entry => {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) return listJsonDeep(rel);
        return entry.name.endsWith('.json') ? [rel] : [];
    });
}

function checkFontCoverage(html) {
    if (!html) return;
    // The characters requested on their own must come in every face the page loads, or in a
    // face without them (the italics, say) they are drawn in the fallback font all the same.
    const faces = [...html.matchAll(/fonts\.googleapis\.com\/css2\?family=Source\+Code\+Pro:([^&"']+)/g)].map(match => match[1]);
    if (new Set(faces).size > 1) {
        warn('font', `index.html: the Google Fonts links ask for different faces of Source Code Pro (${[...new Set(faces)].join(' and ')}), so a character requested in text= is missing from some of them`);
    }
    const requested = new Set();
    for (const match of html.replace(/&amp;/g, '&').matchAll(/fonts\.googleapis\.com\/[^"']*?[?&]text=([^"'&]+)/g)) {
        try {
            [...decodeURIComponent(match[1])].forEach(char => requested.add(char));
        } catch {
            warn('font', `index.html: a Google Fonts link has a text= that is not valid URL text (${match[1]})`);
        }
    }

    const sources = [
        ['index.html', html.replace(/<!--[\s\S]*?-->/g, '')],
        ...listJsonDeep('data').map(rel => [rel, read(abs(rel))]),
        ...['src/default.js', ...listJs('src/js'), ...listCss('src/css')]
            .filter(rel => exists(abs(rel)))
            .map(rel => [rel, withoutCodeComments(read(abs(rel)))])
    ];
    const missing = new Map(); // character -> files it is in
    sources.forEach(([rel, text]) => {
        for (const char of text) {
            const code = char.codePointAt(0);
            if (code <= 0x7F || inFontRanges(code) || requested.has(char)) continue;
            if (!missing.has(char)) missing.set(char, new Set());
            missing.get(char).add(rel);
        }
    });
    missing.forEach((files, char) => {
        const code = char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
        warn('font', `"${char}" (U+${code}) in ${[...files].join(', ')} is outside the font's subsets and not in the text= of a Google Fonts link in index.html, so it is drawn in a fallback font that can shift the text around it`);
    });
}

// --------------------------------------------------------------------- modules

// Names a module exports: `export function/const/let/class name` and `export { a, b as c }`.
function exportedNames(code) {
    const names = new Set();
    for (const match of code.matchAll(/^\s*export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
        names.add(match[1]);
    }
    for (const match of code.matchAll(/^\s*export\s*\{([^}]*)\}/gm)) {
        match[1].split(',').forEach(part => {
            const name = part.trim().split(/\s+as\s+/).pop().trim();
            if (name) names.add(name);
        });
    }
    return names;
}

// The page is one module graph starting at src/default.js: a missing file or a
// missing named export stops every script on the page, so both are errors. A module
// in src/js that nothing imports never runs, which is only a warning.
function checkModules() {
    const entry = 'src/default.js';
    if (!exists(abs(entry))) {
        error('modules', `${entry} is missing`);
        return;
    }
    const exportsCache = new Map();
    const exportsOf = file => {
        if (!exportsCache.has(file)) exportsCache.set(file, exportedNames(read(file)));
        return exportsCache.get(file);
    };
    const reached = new Set();
    const queue = [abs(entry)];

    while (queue.length) {
        const file = queue.shift();
        if (reached.has(file)) continue;
        reached.add(file);
        const rel = path.relative(ROOT, file).replaceAll('\\', '/');
        const code = read(file);
        const dir = path.dirname(file);

        // Static imports: import './x.js', import { a, b as c } from './x.js'
        for (const match of code.matchAll(/^\s*import\s+(?:([^'";]+?)\s+from\s+)?['"]([^'"]+)['"]/gm)) {
            const [, clause, spec] = match;
            if (!spec.startsWith('.')) continue;
            const target = path.resolve(dir, spec);
            if (!exists(target)) {
                error('modules', `${rel} imports "${spec}" which does not exist`);
                continue;
            }
            if (!target.endsWith('.js')) continue;
            queue.push(target);

            const named = clause && /\{([^}]*)\}/.exec(clause);
            if (!named) continue;
            const available = exportsOf(target);
            named[1].split(',')
                .map(part => part.trim().split(/\s+as\s+/)[0].trim())
                .filter(Boolean)
                .forEach(name => {
                    if (!available.has(name)) error('modules', `${rel} imports { ${name} } from "${spec}", which does not export it; no script on the page would run`);
                });
        }

        // Dynamic imports of local files (the POI JSON, for example).
        for (const match of code.matchAll(/\bimport\(\s*['"](\.[^'"]+)['"]/g)) {
            if (!exists(path.resolve(dir, match[1]))) error('modules', `${rel} dynamically imports "${match[1]}" which does not exist`);
        }
    }

    listJs('src/js').forEach(rel => {
        if (!reached.has(abs(rel))) warn('modules', `${rel} is not imported from ${entry} (directly or through another module), so it never runs`);
    });
}

// ------------------------------------------------------------------------ main

const loc = checkLocalization();
checkQuotes(loc);
checkPois(loc);
const html = checkHtmlAndAssets(loc);
checkStylesheets(html);
checkFontCoverage(html);
checkFeedFiles(html);
checkFeeds(html);
checkViewWindows(html);
checkTopBar(html);
checkTicker(html);
checkNews();
checkGlobeRing(html);
checkTreemapPanels(html);
checkTitleBars(html);
checkMeters(html);
checkTreemapRatio();
checkFactsheetMakers();
checkEnactParts();
checkStanceKeys();
checkSounds();
checkSavedParts();
checkCapitalMarks();
checkTurnPanel(html);
checkGlitchSliders(html);
checkAberrationSplits(html);
checkDataFileDuplicates('data/good-data.json');
checkDataFileDuplicates('data/corp-data.json');
checkDataFileDuplicates('data/bloc-data.json');
checkRelations();
checkScenario();
await checkModel();
checkModules();
checkSyntax();

function print(title, list) {
    if (!list.length) return;
    console.log(`\n${title} (${list.length})`);
    list.forEach(line => console.log(`  - ${line}`));
}

print('Errors', errors);
print('Warnings', warnings);
if (SHOW_INFO) print('Info', infos);
else if (infos.length) console.log(`\n(${infos.length} info note(s) hidden, run with --info to see them)`);

console.log(errors.length
    ? `\nFAILED: ${errors.length} error(s), ${warnings.length} warning(s)`
    : `\nOK: no errors, ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);

