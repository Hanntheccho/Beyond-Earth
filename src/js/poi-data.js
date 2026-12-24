// poi-data.js - Loads data/pois.json, the one list of POIs: their order, what each is about,
// icons, nested POIs and globe positions. Names and descriptions stay in the localization
// files, under the POI's id ("poiFRA" and "poiFRA-desc"), so they can be translated.
// globe.js builds the globe markers from it, pois.js the popup a marker opens, and
// tooltips.js the tooltips of the nested ones, whose titles are made here (poiTitle).
//
// Each entry: { id, kind, icon?, background?, children?, globe?, dataKey? }
//   id          the localization key of the POI's name; "<id>-desc" is its description
//   kind        what its text is about, one of KIND_NAMES, whose icon its title has
//   icon        image path from the project root
//   background  { size } to show the icon behind the popup's text, size in % of the
//               popup's width; needs an icon
//   children    the nested POIs, { id: kind }, reached through {{id|text}} links in the text
//               (see loc.js); tools/validate.mjs checks that each one is linked
//   globe       { lat, lon, altitudeKm, size } of its globe marker; needs an icon
//   dataKey     the tag of the bloc (data/bloc-data.json) or corp (data/corp-data.json)
//               the POI is about; its popup then has a fact sheet of its numbers
//               (factsheet.js) beside the description
//
// A bad field is logged and dropped (a bad id drops the whole entry), so one typo does
// not take down the other POIs. tools/validate.mjs checks the same rules.

import { titleBar } from './elements.js';
import { kindIcon } from './game-news.js';
import { localizationData } from './loc.js';

const ROOT_URL = new URL('../../', import.meta.url);
const ENTRY_FIELDS = new Set(['id', 'kind', 'icon', 'background', 'children', 'globe', 'dataKey']);
// The kinds of things a POI can be about, each with its name; its icon is in assets/kinds
// (kindIcon, game-news.js). The blocs, corps, goods, events, situations, policies and
// affinities go by theirs in the rest of the game too, as the interest groups together do
// by the group's, which here is any body of people: a party, a council, an army.
const KIND_NAMES = {
    bloc: 'Bloc',
    country: 'Country',
    corp: 'Corporation',
    group: 'Group',
    character: 'Character',
    place: 'Place',
    event: 'Event',
    situation: 'Situation',
    policy: 'Policy',
    good: 'Good',
    affinity: 'Affinity'
};

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const GLOBE_FIELDS = {
    lat: value => inRange(value, -90, 90),
    lon: value => inRange(value, -180, 180),
    altitudeKm: value => inRange(value, 0, 100000),
    size: value => inRange(value, 0, 256) && value > 0
};

const isName = value => typeof value === 'string' && value.length > 0;

// Each POI's kind by its id, the nested ones' too, once they are read.
const kinds = new Map();

function readKind(id, kind) {
    if (Object.hasOwn(KIND_NAMES, kind)) kinds.set(id, kind);
    else console.error(`POI "${id}": its kind must be one of ${Object.keys(KIND_NAMES).join(', ')}; its title has no icon.`);
}

function readIcon(id, icon) {
    if (icon === undefined) return null;
    if (!isName(icon)) {
        console.error(`POI "${id}": "icon" must be a non-empty path; it has no icon.`);
        return null;
    }
    return new URL(icon, ROOT_URL).href;
}

function readBackground(id, background, icon) {
    if (background === undefined) return null;
    if (!background || typeof background !== 'object' || Array.isArray(background)) {
        console.error(`POI "${id}": "background" must be an object; its popup has no background.`);
        return null;
    }
    if (!inRange(background.size, 0, 100) || background.size <= 0) {
        console.error(`POI "${id}": background size must be a percentage above 0 and at most 100; its popup has no background.`);
        return null;
    }
    if (!icon) {
        console.error(`POI "${id}": a background needs an icon; its popup has no background.`);
        return null;
    }
    return { size: background.size };
}

function readChildren(id, children) {
    if (children === undefined) return;
    if (!children || typeof children !== 'object' || Array.isArray(children)) {
        console.error(`POI "${id}": "children" must be an object, { id: kind }; the titles of its nested POIs have no icons.`);
        return;
    }
    Object.entries(children).forEach(([child, kind]) => readKind(child, kind));
}

function readGlobe(id, globe, icon) {
    if (globe === undefined) return null;
    if (!globe || typeof globe !== 'object' || Array.isArray(globe)) {
        console.error(`POI "${id}": "globe" must be an object; it has no globe marker.`);
        return null;
    }
    const invalid = Object.keys(GLOBE_FIELDS).filter(field => !GLOBE_FIELDS[field](globe[field]));
    if (invalid.length) {
        console.error(`POI "${id}": invalid globe ${invalid.join(', ')}; it has no globe marker.`);
        return null;
    }
    if (!icon) {
        console.error(`POI "${id}": a globe marker needs an icon; it has no globe marker.`);
        return null;
    }
    const { lat, lon, altitudeKm, size } = globe;
    return { lat, lon, altitudeKm, size };
}

function readDataKey(id, dataKey) {
    if (dataKey === undefined) return null;
    if (!isName(dataKey)) {
        console.error(`POI "${id}": "dataKey" must be a non-empty tag; its popup has no fact sheet.`);
        return null;
    }
    return dataKey;
}

function readPois(list) {
    if (!Array.isArray(list)) throw new TypeError('data/pois.json must contain an array.');
    const ids = new Set();
    const pois = [];
    list.forEach((entry, index) => {
        if (!entry || typeof entry !== 'object' || !isName(entry.id)) {
            console.error(`POI at index ${index} of data/pois.json has no id and is skipped.`);
            return;
        }
        const { id } = entry;
        if (ids.has(id)) {
            console.error(`POI "${id}" appears more than once in data/pois.json; only the first is used.`);
            return;
        }
        ids.add(id);
        const unknown = Object.keys(entry).filter(field => !ENTRY_FIELDS.has(field));
        if (unknown.length) console.warn(`POI "${id}": unknown field(s) ${unknown.join(', ')} are ignored.`);

        readKind(id, entry.kind);
        readChildren(id, entry.children);
        const icon = readIcon(id, entry.icon);
        pois.push(Object.freeze({
            id,
            icon,
            background: readBackground(id, entry.background, icon),
            globe: readGlobe(id, entry.globe, icon),
            dataKey: readDataKey(id, entry.dataKey)
        }));
    });
    return Object.freeze(pois);
}

let poisPromise = null;

// The POIs in file order, read once and shared by every caller.
export function getPois() {
    poisPromise ??= import('../../data/pois.json', { with: { type: 'json' } })
        .then(({ default: list }) => readPois(list));
    return poisPromise;
}

// The title over a POI's text, in its popup (pois.js) or its tooltip (tooltips.js): its name,
// after the icon of what it is about, a title bar like the windows' (elements.js). What it
// says can be given instead: name, kind, and what is at the bar's end (info), such as a
// bloc's regime.
export function poiTitle(id, { name = localizationData?.[id] ?? id, kind = kinds.get(id), info = null } = {}) {
    return titleBar(name, { icon: kind ? kindIcon(kind) : '', title: KIND_NAMES[kind] ?? '', info, isTitle: true });
}

// Shows a POI's icon, faint, behind a floating box (.has-icon, panels.css), as big as its
// background says; none for a POI without one.
export function showPoiArt(box, poi) {
    box.classList.toggle('has-icon', Boolean(poi?.background));
    if (!poi?.background) return;
    box.style.setProperty('--poi-icon', `url("${poi.icon}")`);
    box.style.setProperty('--poi-icon-size', `${poi.background.size}%`);
}

