// treemap.js - Shared treemap layout, labels, colors, and optional hierarchical navigation.
// Tiles are persistent (keyed by tag/name) and tweened between feed ticks, so
// geometry and change numbers animate instead of being rebuilt each tick.
// A tile with more in it shows what that is: its own items, laid out inside it as its parts,
// each in its own color. Opening the tile zooms in on it until it is the whole board, and
// going back zooms out of it again (showLevel). The ledger beside a board and its tiles point
// each other out (linkPointing).
// The market window's treemaps (index.html, each a [data-treemap] that also declares its
// feed) mount once their feed loads, here; a fact sheet (factsheet.js) mounts its own
// with mountTreemap, from a node of a feed's tree.
import { motionPreference } from './motion.js';
import { simulation } from './simulation.js';
import { observeVisibility } from './viewport-visibility.js';
import { CHAR_WIDTH, appendSvg as add } from './svg.js';

export const mountTreemap = (function () {
    const numberFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    const tooltipNumberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
    const percentFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });

    // Tween settings.
    const DURATION = 700;
    const TWEEN_PROPS = ['x', 'y', 'w', 'h', 'pct'];
    const ease = t => 1 - Math.pow(1 - t, 3);
    const lerp = (a, b, t) => a + (b - a) * t;
    // The zoom between levels (showLevel). It sets off gently, as the new level is still being
    // drawn then, and what a late frame would skip shows less.
    const ZOOM = { duration: 600, easing: 'cubic-bezier(.4, 0, .2, 1)' };

    // Tile layout, in pixels. Each tile's surface is inset by TILE_INSET on every side,
    // which makes the gaps between tiles, and its parts, inside it, by PART_INSET. Labels
    // keep LABEL_PADDING, a fraction of the tile's size, from each edge: of its width on the
    // left and right, of its height on the top and bottom.
    const TILE_INSET = 2;
    const PART_INSET = 0.5;
    const LABEL_PADDING = 0.08;

    // Label sizing (see fitLabel). The font size starts at LABEL_SIZE times the square
    // root of the tile's label area, so text grows with the tile's value whatever its
    // shape, and is tried from there downwards in LABEL_SIZE_STEP pixel steps until the
    // label fits, but never below MIN_LABEL_SIZE pixels, the smallest that can be read. A
    // tile with no room for its name at that size goes by its tag, if it has one, and with
    // none for that either, by nothing: its row and its tooltip still name it.
    // Treemaps labelled with tags (data-use-tags="true") start at TAG_LABEL_SIZE instead,
    // as tags are shorter than names and would otherwise leave wide margins.
    const LABEL_SIZE = 0.14;
    const TAG_LABEL_SIZE = 0.2;
    const LABEL_SIZE_STEP = 0.25;
    const MIN_LABEL_SIZE = 8;
    // Spacing between wrapped label lines, and the height of the capitals and digits they
    // are written in, as fractions of the font size.
    const LABEL_LINE_HEIGHT = 1;
    const CAP_HEIGHT = 0.66;

    // A tile's fill grows with the size of its change, reaching full strength (see
    // src/css/treemap.css) at the biggest change of any tile on the board, so the biggest
    // mover stands out; but at least at QUIET_CHANGE percent either way, so none does while
    // nothing much moves.
    const QUIET_CHANGE = 1;

    const splitWords = name => String(name).trim().split(/\s+/);
    // Tiles show and color by the trend change (trendPercent in simulation.js).
    const trendOf = item => Number(item.trendPercent ?? item.changePercent) || 0;
    // A node's name, for the title bar, the back key and the treemap's accessible name.
    const getName = node => node.name || node.label || '';

    // Wrap at spaces only; fitLabel accounts for long unbroken words by reducing the font size.
    function wrapWords(words, maxChars) {
        const lines = [];
        let line = '';
        words.forEach(word => {
            if (line && line.length + 1 + word.length > maxChars) { lines.push(line); line = word; }
            else line = line ? `${line} ${word}` : word;
        });
        if (line) lines.push(line);
        return lines;
    }

    // Squarified layout: tiles are laid in rows along the shorter side, and a tile
    // joins the current row while that does not worsen the row's worst aspect ratio.
    // Items without a positive value get no tile.
    function squarify(items, x, y, w, h, getValue) {
        const weighted = items.filter(item => getValue(item) > 0);
        const total = weighted.reduce((sum, item) => sum + getValue(item), 0);
        if (!total || w <= 0 || h <= 0) return [];
        const remaining = weighted
            .map(item => ({ item, area: getValue(item) * w * h / total }))
            .sort((a, b) => b.area - a.area);
        const rectangles = [];
        let rx = x, ry = y, rw = w, rh = h;

        // Worst aspect ratio in a row with this total, smallest and largest area along `side`.
        const worst = (sum, smallest, largest, side) =>
            Math.max(side * side * largest / (sum * sum), sum * sum / (side * side * smallest));

        function placeRow(entries, area) {
            if (rw >= rh) {
                const strip = area / rh;
                let cy = ry;
                entries.forEach(entry => { const ch = entry.area / strip; rectangles.push({ item: entry.item, x: rx, y: cy, w: strip, h: ch }); cy += ch; });
                rx += strip; rw -= strip;
            } else {
                const strip = area / rw;
                let cx = rx;
                entries.forEach(entry => { const cw = entry.area / strip; rectangles.push({ item: entry.item, x: cx, y: ry, w: cw, h: strip }); cx += cw; });
                ry += strip; rh -= strip;
            }
        }

        // Running totals for the current row, so testing a tile costs O(1).
        let row = [], sum = 0, smallest = Infinity, largest = 0;
        let index = 0;
        while (index < remaining.length) {
            const next = remaining[index];
            const side = Math.min(rw, rh);
            const nextSum = sum + next.area;
            const nextSmallest = Math.min(smallest, next.area);
            const nextLargest = Math.max(largest, next.area);
            if (!row.length || worst(nextSum, nextSmallest, nextLargest, side) <= worst(sum, smallest, largest, side)) {
                row.push(next);
                sum = nextSum; smallest = nextSmallest; largest = nextLargest;
                index++;
            } else {
                placeRow(row, sum);
                row = []; sum = 0; smallest = Infinity; largest = 0;
            }
        }
        if (row.length) placeRow(row, sum);
        return rectangles;
    }

    // Largest font size at which the label (the wrapped name, then the change on its own
    // line) fits the tile, with its words and the line width they wrap at, or null when it
    // only fits below MIN_LABEL_SIZE. labelSize is LABEL_SIZE or TAG_LABEL_SIZE.
    function fitLabel(words, changeText, w, h, labelSize) {
        const availableWidth = w * (1 - 2 * LABEL_PADDING);
        const availableHeight = h * (1 - 2 * LABEL_PADDING);
        // No line can be narrower than the longest word, as wrapping only breaks at spaces.
        const longestWordLength = words.reduce((longest, word) => Math.max(longest, word.length), changeText.length);
        const maxSizeByLabelWidth = availableWidth / (longestWordLength * CHAR_WIDTH);
        const largestSize = Math.min(Math.max(MIN_LABEL_SIZE, Math.sqrt(availableWidth * availableHeight) * labelSize), maxSizeByLabelWidth);
        for (let size = largestSize; size >= MIN_LABEL_SIZE; size -= LABEL_SIZE_STEP) {
            const maxChars = Math.max(1, Math.floor(availableWidth / (size * CHAR_WIDTH)));
            // The name's lines plus the change's.
            const lineCount = wrapWords(words, maxChars).length + 1;
            const lineHeight = size * LABEL_LINE_HEIGHT;
            const requiredHeight = (lineCount - 1) * lineHeight + size * CAP_HEIGHT;
            if (requiredHeight <= availableHeight) return { words, maxChars, size, lineHeight, requiredHeight };
        }
        return null;
    }

    // A board's height over its width: --treemap-ratio on its host (treemap.css). A board
    // is square when that is not a positive number (tools/validate.mjs warns about it).
    function boardRatio(host) {
        const value = getComputedStyle(host).getPropertyValue('--treemap-ratio').trim();
        const ratio = Number(value);
        if (value && ratio > 0) return ratio;
        const name = host.dataset.treemap || host.getAttribute('aria-label') || 'treemap';
        console.warn(`Treemap "${name}": --treemap-ratio "${value}" is not a positive number, so the board is square.`);
        return 1;
    }

    // options: root, the node whose children the board starts with, and title, what it is
    // called; backButton and nameElement, its title bar's back key and level name;
    // onLevel(node), told after each draw the node whose children are on the board;
    // useTags, accessible. Returns { update, destroy }.
    function mount(host, options) {
        // The nodes opened, from the first down to the one whose children are on the board.
        const path = [];
        const getChildren = node => Array.isArray(node.children) ? node.children : [];
        const getValue = node => Number(node.value) || 0;
        const getLabel = node => node.label || getName(node);
        const keyOf = node => node.tag || node.name;
        const levelName = node => (node === options.root ? options.title : getName(node));
        const backButton = options.backButton || null;
        const nameElement = options.nameElement || null;
        const labelSize = options.useTags ? TAG_LABEL_SIZE : LABEL_SIZE;
        backButton?.addEventListener('click', goBack);

        // Persistent render state: the level on the board, its box and the svg in it, and its
        // tiles, by key, which survive between ticks and only get new targets.
        const tiles = new Map();
        let level = null;
        let svg = null;
        let raf = 0;

        // The board is as wide as the host and as tall as its ratio (boardRatio) makes it,
        // with one SVG unit per CSS pixel, so sizes, insets and font sizes are real pixels
        // instead of being scaled by CSS. mountTree only mounts a visible host, so its
        // width is known here.
        const ratio = boardRatio(host);
        let width = host.clientWidth;
        let height = Math.round(width * ratio);

        function setBoardSize() {
            svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
            svg.setAttribute('width', width);
            svg.setAttribute('height', height);
        }

        // Lays the tiles out again when the host's width changes. Its height follows its
        // width, so only width changes count; a hidden host reports no width and is skipped.
        const resizer = new ResizeObserver(([entry]) => {
            const nextWidth = Math.round(entry.contentRect.width);
            if (!nextWidth || nextWidth === width) return;
            width = nextWidth;
            height = Math.round(width * ratio);
            setBoardSize();
            render();
        });

        // A tile's tooltip: its name (with its label when that differs), value and change.
        function tooltipText(item) {
            const name = getName(item);
            const label = getLabel(item);
            const change = trendOf(item);
            return `${label === name ? name : `${name} (${label})`}\n${tooltipNumberFormat.format(getValue(item))}\n${change >= 0 ? '+' : ''}${tooltipNumberFormat.format(change)}%`;
        }

        function createTile(item) {
            const canDrill = getChildren(item).length > 0;
            // The parts go under the tile, not in it, so its colors, which its own content
            // inherits as they fade, do not reach them on every frame.
            const partsEl = canDrill ? add(svg, 'g') : null;
            const group = add(svg, 'g', {
                class: `treemap-tile${canDrill ? ' has-children' : ''}`,
                'data-item-key': keyOf(item),
                tabindex: canDrill ? '0' : null,
                role: canDrill ? 'button' : null
            });
            const tile = {
                item,
                group,
                words: splitWords(getLabel(item)),
                partsEl,
                parts: new Map(),
                rect: add(group, 'rect', { class: 'treemap-surface' }),
                labelEl: add(group, 'text', { class: 'treemap-label', 'text-anchor': 'middle' }),
                titleEl: add(group, 'title'),
                lastLineHeight: null,
                lastSize: null,
                lastVisibility: null
            };
            // The browser closes a tooltip whose text changes, so the title is a snapshot
            // taken on entering the tile instead of being rewritten every tick.
            group.addEventListener('pointerenter', () => { tile.titleEl.textContent = tooltipText(tile.item); });
            if (canDrill) {
                group.addEventListener('click', () => open(tile));
                // A tile is no button, so a key press on it is made a click here.
                group.addEventListener('keydown', event => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    group.dispatchEvent(new MouseEvent('click', { bubbles: true }));
                });
            }
            return tile;
        }

        function place(rect, x, y, w, h, inset) {
            rect.setAttribute('x', x + inset);
            rect.setAttribute('y', y + inset);
            rect.setAttribute('width', Math.max(0, w - 2 * inset));
            rect.setAttribute('height', Math.max(0, h - 2 * inset));
        }

        function paint(tile) {
            const { x, y, w, h, pct } = tile.cur;
            place(tile.rect, x, y, w, h, TILE_INSET);
            // The parts are laid out for the size the tile is heading for (placeParts), so
            // they stretch with it until it has it.
            tile.partsEl?.setAttribute('transform', `translate(${x} ${y}) scale(${w / tile.to.w} ${h / tile.to.h})`);

            // The fit is fixed for the whole tween, so the label size and visibility
            // only need writing when a new tick changes them. No fit hides the label.
            const fit = tile.fit;
            const visibility = fit ? 'visible' : 'hidden';
            if (visibility !== tile.lastVisibility) {
                tile.lastVisibility = visibility;
                tile.labelEl.setAttribute('visibility', visibility);
            }
            if (visibility === 'hidden') return;
            if (fit.size !== tile.lastSize) {
                tile.lastSize = fit.size;
                tile.labelEl.style.fontSize = `${fit.size}px`;
            }

            const centerX = x + w / 2;
            tile.labelEl.setAttribute('x', centerX);
            tile.labelEl.setAttribute('y', y + (h - fit.requiredHeight) / 2 + fit.size * CAP_HEIGHT);

            // One label: the name wrapped at the fit's line width, then the tweened change
            // as the last line (colored by src/css/treemap.css). The tspans are only
            // rebuilt when the line count changes; otherwise each line's text is written
            // only when it changes.
            const lines = [...wrapWords(fit.words, fit.maxChars), percentFormat.format(pct)];
            const spans = tile.labelEl.childNodes;
            if (spans.length !== lines.length) {
                tile.labelEl.replaceChildren();
                lines.forEach((line, index) => add(tile.labelEl, 'tspan', { x: centerX, dy: index === 0 ? 0 : fit.lineHeight }, line));
            } else {
                spans.forEach((span, index) => {
                    span.setAttribute('x', centerX);
                    if (fit.lineHeight !== tile.lastLineHeight) span.setAttribute('dy', index === 0 ? 0 : fit.lineHeight);
                    if (span.textContent !== lines[index]) span.textContent = lines[index];
                });
            }
            tile.lastLineHeight = fit.lineHeight;
        }

        // Colors a tile, or a part of one, by the way its change goes and by how far, against
        // the change drawn at full strength.
        function color(node, change, full) {
            const direction = change > 0 ? 'positive' : (change < 0 ? 'negative' : 'neutrale');
            if (node.dataset.direction !== direction) node.dataset.direction = direction;
            const strength = Math.min(1, Math.abs(change) / full).toFixed(2);
            if (node.style.getPropertyValue('--treemap-strength') !== strength) node.style.setProperty('--treemap-strength', strength);
        }

        function step(now) {
            const reduced = motionPreference.matches;
            let active = false;
            tiles.forEach(tile => {
                const progress = reduced ? 1 : Math.min(1, (now - tile.t0) / DURATION);
                const eased = ease(progress);
                TWEEN_PROPS.forEach(prop => { tile.cur[prop] = lerp(tile.from[prop], tile.to[prop], eased); });
                paint(tile);
                if (progress < 1) active = true;
            });
            raf = active && !document.hidden ? requestAnimationFrame(step) : 0;
        }

        function startLoop() {
            if (!raf) raf = requestAnimationFrame(step);
        }

        const resume = () => {
            if (!document.hidden && tiles.size) startLoop();
        };
        document.addEventListener('visibilitychange', resume);

        // Lays a tile's parts out in it, for the size it is heading for. They take their new
        // places at once: only their colors fade, and the tile takes them along as it moves.
        function placeParts({ item, partsEl, parts, to }, full) {
            const inset = 2 * TILE_INSET;
            squarify(getChildren(item), TILE_INSET, TILE_INSET, to.w - inset, to.h - inset, getValue).forEach(({ item: child, x, y, w, h }) => {
                const key = keyOf(child);
                if (!parts.has(key)) parts.set(key, add(partsEl, 'rect', { class: 'treemap-part' }));
                place(parts.get(key), x, y, w, h, PART_INSET);
                color(parts.get(key), trendOf(child), full);
            });
        }

        // Lays out the level on the board with the numbers as they are now.
        function render() {
            const node = path.at(-1) ?? options.root;
            const children = getChildren(node);
            const items = children.length ? children : [node];
            options.onLevel?.(node);

            const full = Math.max(QUIET_CHANGE, ...items.map(item => Math.abs(trendOf(item))));
            const now = performance.now();
            let moves = false;
            squarify(items, 0, 0, width, height, getValue).forEach(({ item, x, y, w, h }) => {
                const key = keyOf(item);
                const change = trendOf(item);
                const target = { x, y, w, h, pct: change };
                let tile = tiles.get(key);
                const isNew = !tile;
                if (isNew) {
                    tile = createTile(item);
                    tile.cur = { ...target };
                    tiles.set(key, tile);
                }
                tile.item = item;
                tile.from = { ...tile.cur };
                tile.to = target;
                tile.t0 = now;
                const changeText = percentFormat.format(change);
                tile.fit = fitLabel(tile.words, changeText, w, h, labelSize)
                    ?? (item.tag ? fitLabel([item.tag], changeText, w, h, labelSize) : null);
                if (tile.partsEl) placeParts(tile, full);

                tile.group.setAttribute('aria-label', `${getName(item)}: ${numberFormat.format(getValue(item))}${tile.partsEl ? ', open details' : ''}`);
                color(tile.group, change, full);
                // A new tile is where it belongs already.
                if (isNew) paint(tile);
                else moves = true;
            });
            if (moves) startLoop();
        }

        // Puts the level at the end of the path on the board, and its name and back key in the
        // title bar: the back key, below the root level, says the level it goes up to. Coming
        // from another level, the board zooms in on the tile opened, or out of the one closed,
        // whose key it is: that tile, on the level above, and all of the level under it cover
        // the same part of the board all the way, while one fades into the other. Each level
        // has a box of its own, so the browser draws both once, and then only moves and fades
        // the two pictures; it would draw an svg moved by itself anew on every frame.
        function showLevel({ opened = null, closed = null } = {}) {
            const node = path.at(-1) ?? options.root;
            const left = level;
            level = document.createElement('div');
            level.className = 'treemap-level';
            host.append(level);
            svg = add(level, 'svg', {
                role: options.accessible ? 'img' : 'presentation',
                'aria-hidden': options.accessible ? 'false' : 'true',
                'aria-label': options.accessible ? `${levelName(node)} treemap` : null
            });
            setBoardSize();
            tiles.clear();
            render();

            if (nameElement) nameElement.textContent = levelName(node);
            if (backButton) {
                backButton.hidden = path.length === 0;
                backButton.title = `Back to ${levelName(path.at(-2) ?? options.root)}`;
                backButton.setAttribute('aria-label', backButton.title);
            }

            if (!left) return;
            if (motionPreference.matches) {
                left.remove();
                return;
            }
            const { x, y, w, h } = (opened ?? tiles.get(closed)).cur;
            const inTile = `translate(${x}px, ${y}px) scale(${w / width}, ${h / height})`;
            const pastBoard = `translate(${-x * width / w}px, ${-y * height / h}px) scale(${width / w}, ${height / h})`;
            left.classList.add('is-leaving');
            left.setAttribute('aria-hidden', 'true');
            left.animate({ transform: ['none', opened ? pastBoard : inTile], opacity: [1, 0] }, { ...ZOOM, fill: 'forwards' }).onfinish = () => left.remove();
            level.animate({ transform: [opened ? inTile : pastBoard, 'none'], opacity: [0, 1] }, ZOOM);
        }

        // Opens a tile of the level on the board. One on a level on its way out still has the
        // focus, so a key held down, or pressed again, keeps pressing it.
        function open(tile) {
            if (tiles.get(keyOf(tile.item)) !== tile) return;
            path.push(tile.item);
            showLevel({ opened: tile });
        }

        function goBack() {
            showLevel({ closed: keyOf(path.pop()) });
        }

        host.replaceChildren();
        showLevel();
        resizer.observe(host);
        return {
            update: () => render(),
            destroy() {
                resizer.disconnect();
                document.removeEventListener('visibilitychange', resume);
                backButton?.removeEventListener('click', goBack);
                cancelAnimationFrame(raf);
                raf = 0;
            }
        };
    }

    // Has the tiles of a board and the rows of the ledger beside it, in the same panel, point
    // each other out: what is pointed at lights both (is-pointed, treemap.css and
    // ledger.css), found by the item they share (data-item-key). A ledger that scrolls brings
    // the row of the tile pointed at into sight.
    function linkPointing(panel) {
        let pointed = null;
        const point = target => {
            const key = target?.dataset.itemKey ?? null;
            if (key === pointed) return;
            pointed = key;
            let row = null;
            panel.querySelectorAll('[data-item-key]').forEach(node => {
                const isPointed = node.dataset.itemKey === key;
                node.classList.toggle('is-pointed', isPointed);
                if (isPointed && node.matches('.ledger-row')) row = node;
            });
            if (!row || !target.matches('.treemap-tile')) return;
            const list = row.parentElement;
            const [at, sight] = [row, list].map(node => node.getBoundingClientRect());
            if (list.scrollHeight <= list.clientHeight || (at.top >= sight.top && at.bottom <= sight.bottom)) return;
            list.scrollBy({ top: (at.top + at.bottom - sight.top - sight.bottom) / 2, behavior: motionPreference.matches ? 'auto' : 'smooth' });
        };
        panel.addEventListener('pointerover', event => point(event.target.closest('.treemap-tile, .ledger:not(.is-total) > .ledger-row')));
        panel.addEventListener('pointerleave', () => point(null));
    }

    function findHost(id) {
        return id ? document.querySelector(`.treemap[data-treemap="${CSS.escape(id)}"]`) : null;
    }

    // Whether a feed's labels are its tags: the element that declares the feed says so
    // (data-use-tags), as feed-files.js reads its labels from it.
    function usesTags(feedId) {
        const id = CSS.escape(feedId);
        return document.querySelector(`[data-url][data-treemap="${id}"], [data-url][data-feed="${id}"]`)?.dataset.useTags === 'true';
    }

    // Draws the treemap of root, a node of the feedId feed's tree (its root, in the market
    // window), in host the first time it is on screen, then follows the feed. The board's
    // first render replaces whatever the host holds, such as a loading message. options:
    // backButton and nameElement, the back key and level name of the title bar (layout.css)
    // above the host, outside what each render replaces: the root goes by what the name
    // already says, or by its own name if it says nothing yet; onLevel(node), told after
    // each draw the node whose children are on the board. Returns { destroy }, which stops
    // it.
    function mountTree(host, root, { feedId, backButton = null, nameElement = null, onLevel = null }) {
        const title = nameElement?.textContent.trim() || getName(root);
        if (nameElement) nameElement.textContent = title;
        linkPointing(host.parentElement);
        let chart = null;
        let inViewport = false;

        function updateChart() {
            if (!inViewport || document.hidden) return;
            if (chart) {
                chart.update();
                return;
            }
            chart = mount(host, { root, title, backButton, nameElement, onLevel, useTags: usesTags(feedId), accessible: true });
        }

        const stops = [
            observeVisibility(host, isVisible => {
                const changed = inViewport !== isVisible;
                inViewport = isVisible;
                if (inViewport && changed) updateChart();
            }),
            simulation.getFeed(feedId).subscribe(updateChart, { immediate: false })
        ];
        return {
            destroy() {
                stops.forEach(stop => stop());
                chart?.destroy();
            }
        };
    }

    // The market window's treemaps, each in its panel over the ledger of its feed, under the
    // title bar they share. Each tells that ledger (ledger.js) the level on its board with a
    // treemap:level event.
    window.addEventListener('feeds:loaded', event => {
        const { id, root } = event.detail || {};
        const host = findHost(id);
        if (!host || !root) return;
        const panel = host.closest('[data-treemap-panel]');
        mountTree(host, root, {
            feedId: id,
            backButton: panel?.querySelector('[data-treemap-back]') || null,
            nameElement: panel?.querySelector('[data-treemap-name]') || null,
            onLevel: node => host.dispatchEvent(new CustomEvent('treemap:level', { bubbles: true, detail: { feedId: id, node } }))
        });
    });
    window.addEventListener('feeds:error', event => {
        const { id, url } = event.detail || {};
        const message = findHost(id)?.querySelector('.treemap-message');
        if (message) message.textContent = `${id || 'Treemap'} data could not be loaded. Check ${url || 'the data url'}.`;
    });

    return mountTree;
})();

