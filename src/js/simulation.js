// simulation.js - the data simulation engine, stepped by turns.
//
// OVERVIEW
// feed-loader.js loads and registers the datasets (the blocs and corps treemaps, and the
// goods behind the ticker and the goods ledgers).
// This file then simulates movement on top of those trees: on every tick (one per
// turn, played with the turn key, turn.js) each leaf value moves randomly and is
// pulled gently back toward its resting value (its starting value, shifted by how far
// its linked items are from theirs), linked entities push each other around, and
// parent values are re-summed. Afterwards every subscriber (treemaps, ledgers,
// the ticker) is notified so it can animate to the new numbers.
// A growing tree (the blocs, declared with data-growth in index.html) moves otherwise:
// its top-level items never swing at random. Each grows by the rate the game gives it
// (setGrowth: the bloc played, by its economy; game.js), and where it rests grows with
// it; its links push it as any item's do; and its leaves share out random moves among
// themselves, so its members still shift while its total moves by its growth and its
// links alone. The game reads that total back: the money a bloc's output brings in.
//
// The numbers are saved with the game (save.js), so they go on where they were left.
//
// DATA SHAPE (after feed-files.js normalizes it)
//   node = { name, tag?, value, volatility?, children: [...] }
// Leaves carry a value and may carry their own volatility; parents are always the
// sum of their children.
// prepareValues() adds these simulation fields to every node:
//   change, changePercent : movement during the last tick
//   baseValue             : the starting value; leaves are pulled back toward it
//                           (shifted by their relations, see restingShifts()),
//                           and runaway moves are clamped around it
//   volatility            : max random shock per tick, as a fraction of the value
//                           (leaves only): the leaf's own volatility from its data
//                           file, otherwise the size rule in leafVolatility()
//   momentum              : smoothed recent % change (leaves only)
//   history               : the last HISTORY_LENGTH values, oldest first (read-only
//                           for subscribers; snapshots share the array)
//   trend                 : the log of what the growth has added to it so far (the
//                           top-level items of a growing tree), which moves where its
//                           leaves rest
//   trendPercent          : % change over the last TREND_TICKS ticks; the views
//                           color by this, since a single tick is mostly noise
//
// PUBLIC API: import { simulation } from './simulation.js'
//   getFeed(id)    -> feed object with getSnapshot/subscribe/publish
//   registerTree(id, root, options)   register a tree to simulate; options.growth makes
//                                     it a growing tree, and options.icon is its items'
//                                     icon
//   iconOf(node)          -> the icon of the feed a node's tree belongs to ('' for none)
//   feedOf(node)          -> that feed's id
//   setGrowth(id, rates)              the growth per tick of a growing feed's top-level
//                                     items, by key
//   setRelations(data)                load data/relations.json
//   getRelationsTo(node) -> the relations that push a registered node, and
//   getRelationsFrom(node)  those that it pushes others by, each as [{ from, to, weight }],
//                           with the live nodes
//   distanceFromStart(node) -> log distance of a node (or a snapshot copy) from its
//                           starting value, as the relations measure it
//   trendTicks                        how many ticks trendPercent spans (TREND_TICKS)
//   start()                           warm up the history, or take up the saved numbers,
//                                     and publish them (feed-loader.js, once the trees
//                                     are in)
//   tick()                            one step, published to the subscribers; each
//                                     turn plays one (turn.js)
import { keepSaved, savedPart, shortened } from './save.js';

export const simulation = (function () {
    // All registered trees used by the simulation and derived views.
    const trees = [];
    // Global sentiment that drifts slowly and nudges every leaf in the same direction.
    let sentiment = 0;
    // Relations from relations.json: the "from" item's movement pushes the "to" item
    // (e.g. oil price -> an energy company).
    let relations = [];
    // Relations resolved against the registered trees: the nodes they link, grouped by the
    // one they push, and by the one they start from. Trees never change shape after
    // registration (only their values move), so this is rebuilt only when a tree or the
    // relations change.
    let resolved = null;
    // How far each relation target was pushed by its relations during the last tick
    // (a fraction of its value). Relations that start from it pass that push on
    // during the next tick, so effects travel one link per tick.
    let lastPushes = new Map();
    // The growth per tick of the top-level items of growing trees, by feed, then by the
    // item's key (setGrowth).
    const growthRates = new Map();

    // Safety rails so a value can never collapse to zero or explode: values stay
    // between MIN_VALUE_RATIO and MAX_VALUE_RATIO times their starting value. The
    // pull toward the resting value (REVERSION_RATE) normally keeps them far from both.
    const MIN_VALUE_RATIO = 0.05;
    const MAX_VALUE_RATIO = 100;
    // Share of a leaf's distance from its resting value that is pulled back every
    // tick. It keeps long runs close to the data files without changing how far a
    // single tick moves.
    const REVERSION_RATE = 0.003;
    // Values kept per node for the history charts, and the ticks the trend change
    // spans; each turn plays one tick, so both count turns. start() runs a silent
    // warm-up long enough to fill the history, so the charts open with a past instead
    // of a flat line.
    const HISTORY_LENGTH = 60;
    const TREND_TICKS = 30;
    let warmedUp = false;
    // Momentum is a smoothed % change, capped at +/-MAX_MOMENTUM (in percent).
    const MAX_MOMENTUM = 5;
    // Cap on the momentum boost applied to a value per tick (a fraction, not a percent).
    const MAX_MOMENTUM_BOOST = 0.005;

    // Depth-first visit of a node and all its descendants.
    function walk(node, callback) {
        callback(node);
        node.children.forEach(child => walk(child, callback));
    }

    // Re-sums a node's value from its leaves, and every parent's on the way, and returns it.
    function sumUp(node) {
        if (node.children.length) node.value = node.children.reduce((sum, child) => sum + sumUp(child), 0);
        return node.value;
    }

    // Keep a value within the MIN_VALUE_RATIO..MAX_VALUE_RATIO range of the node's starting value.
    function clampValue(node, value) {
        return Math.max(
            node.baseValue * MIN_VALUE_RATIO,
            Math.min(node.baseValue * MAX_VALUE_RATIO, value)
        );
    }

    // How far a node is from its starting value, in log terms: 0 at the start,
    // positive above it and negative below it, with doubling and halving the same size.
    function distanceFromStart(node) {
        return node.baseValue > 0 && node.value > 0 ? Math.log(node.value / node.baseValue) : 0;
    }

    // Where each relation target rests, as a log distance from its starting value:
    // the sum of weight x each FROM item's distance from its own start. While cobalt
    // stays high, an item that earns from it rests higher too, so the pull back keeps
    // the effect instead of undoing it. Measured on the values at the start of a tick.
    function restingShifts() {
        const shifts = new Map();
        getResolvedRelations().byTarget.forEach((incoming, target) => {
            shifts.set(target, incoming.reduce((sum, { from, weight }) => sum + weight * distanceFromStart(from), 0));
        });
        return shifts;
    }

    // One-time setup of a freshly loaded tree. Children are prepared first so a
    // parent's starting value can be the sum of its children.
    function prepareValues(node) {
        node.children.forEach(prepareValues);
        if (node.children.length) {
            node.value = node.children.reduce((sum, child) => sum + child.value, 0);
        }
        node.change = 0;
        node.changePercent = 0;
        node.baseValue = node.value;
        // Volatility only applies to leaves.
        node.volatility = node.children.length ? 0 : leafVolatility(node);
        node.momentum = 0;  // Initialize momentum tracking
        node.history = [node.value];
        node.trendPercent = 0;
        node.trend = 0;
    }

    // Append the node's new value to its history and update its trend change.
    function recordHistory(node) {
        node.history.push(node.value);
        if (node.history.length > HISTORY_LENGTH) node.history.shift();
        readTrend(node);
    }

    // A node's trend change, from its history.
    function readTrend(node) {
        const start = node.history[Math.max(0, node.history.length - 1 - TREND_TICKS)];
        node.trendPercent = start ? (node.value - start) / start * 100 : 0;
    }

    // A leaf's own "volatility" from its data file wins (tools/validate.mjs checks it).
    // Otherwise the size rule applies: bigger items move less (it scales with
    // 1 / sqrt(value)), kept between a fixed minimum and maximum. That suits blocs
    // and corps; goods set their own, because their values are prices in different units.
    function leafVolatility(node) {
        if (typeof node.volatility === 'number' && Number.isFinite(node.volatility) && node.volatility >= 0) {
            return node.volatility;
        }
        return Math.max(0.0035, Math.min(0.016, 0.014 / Math.sqrt(Math.max(node.value, 1) / 100)));
    }

    // A "feed" is a named view onto one registered tree (for example
    // "blocs", "corps" or "goods"). Other scripts subscribe to it to get
    // a snapshot of the top-level items after every tick.
    function createFeed(key) {
        const feed = {
            key,
            root: null,
            listeners: new Set(),
            // Shallow copies of the root's direct children. Each already carries its unit
            // (feed-files.js passes a parent's unit down to children without their own).
            getSnapshot() {
                return feed.root ? feed.root.children.map(item => ({ ...item })) : [];
            },
            // Register a listener. By default it is called once immediately with
            // the current snapshot. Returns an unsubscribe function.
            subscribe(listener, options = {}) {
                if (typeof listener !== 'function') throw new TypeError('Feed subscriber must be a function');
                feed.listeners.add(listener);
                if (options.immediate !== false) listener(feed.getSnapshot());
                return () => feed.listeners.delete(listener);
            },
            // Send the current snapshot to every listener.
            publish() {
                if (!feed.root) return;
                const current = feed.getSnapshot();
                feed.listeners.forEach(listener => listener(current));
            }
        };
        return feed;
    }

    // All feeds by id, created lazily on first request.
    const feeds = new Map();

    function getFeed(key) {
        if (typeof key !== 'string' || !key.trim()) {
            throw new TypeError('Feed ID must be a non-empty string');
        }
        const id = key.trim();
        if (!feeds.has(id)) feeds.set(id, createFeed(id));
        return feeds.get(id);
    }

    // Every registered node's tree, so a node leads to its feed's icon (iconOf).
    const treeOfNode = new WeakMap();

    // Called by feed-loader.js once per normalized tree. options.growth: a growing tree;
    // options.icon: the icon its items' names start with.
    function registerTree(key, root, options = {}) {
        prepareValues(root);
        const tree = { root, key, grows: options.growth === true, icon: options.icon || '' };
        trees.push(tree);
        walk(root, node => treeOfNode.set(node, tree));
        resolved = null;

        if (key) {
            const feed = getFeed(key);
            feed.root = root;
            feed.publish();
        }
    }

    // Store the relations loaded from data/relations.json.
    function setRelations(data) {
        relations = data.relations || [];
        resolved = null;
    }

    function createNodeIndex() {
        const byTag = new Map();
        const byName = new Map();
        trees.forEach(tree => walk(tree.root, node => {
            if (node.tag && !byTag.has(node.tag)) byTag.set(node.tag, node);
            if (node.name && !byName.has(node.name)) byName.set(node.name, node);
        }));
        return { byTag, byName };
    }

    // The node a relation key names: its tag first, then its name.
    function findNodeByKey(key, nodeIndex) {
        return nodeIndex.byTag.get(key) || nodeIndex.byName.get(key) || null;
    }

    function getResolvedRelations() {
        if (resolved) return resolved;
        const nodeIndex = createNodeIndex();
        // Each node -> its incoming relations, and its outgoing ones, as { from, to, weight }
        // with the nodes. A relation whose key matches no node is skipped (tools/validate.mjs
        // reports those).
        const byTarget = new Map();
        const byStart = new Map();
        const add = (map, node, relation) => {
            if (!map.has(node)) map.set(node, []);
            map.get(node).push(relation);
        };
        relations.forEach(({ fromKey, toKey, weight }) => {
            const from = findNodeByKey(fromKey, nodeIndex);
            const to = findNodeByKey(toKey, nodeIndex);
            if (!from || !to) return;
            const relation = { from, to, weight: Number(weight) || 0 };
            add(byTarget, to, relation);
            add(byStart, from, relation);
        });
        resolved = { byTarget, byStart };
        return resolved;
    }

    // The relations that push a node, and those that it pushes others by (an empty list when
    // there are none). The views use them to show what moves an item, and what it moves; the
    // lists are shared, so they must not be changed.
    function getRelationsTo(node) {
        return getResolvedRelations().byTarget.get(node) || [];
    }
    function getRelationsFrom(node) {
        return getResolvedRelations().byStart.get(node) || [];
    }

    // One simulation step. Runs in four passes over all registered trees:
    //   1. random movement of every leaf, and a pull back toward its resting value (in a
    //      growing tree: each item's growth, and its members' moves shared out)
    //   2. incoming relations push their targets
    //   3. momentum: recent movement slightly extends itself (not in a growing tree)
    //   4. roll parent values up from their children and record change/changePercent
    // A relation carries how much its FROM item moved during pass 1, plus how far the
    // FROM item was itself pushed by relations during the previous tick. So a push
    // travels one link per tick (a good, then the bloc it moves, then that bloc's
    // rivals) and shrinks at every link, instead of feeding back within one tick.
    function computeValues() {
        // Snapshot of every value before this tick. Used to measure change and to
        // compute each relation's "from" movement.
        const previous = new Map();
        trees.forEach(tree => walk(tree.root, node => previous.set(node, node.value)));

        // Sentiment: decays toward 0 every tick and gets a small random kick, within
        // a fixed limit. A fraction of it is applied to every leaf below.
        sentiment = Math.max(-0.02, Math.min(0.02, sentiment * 0.86 + (Math.random() - 0.5) * 0.006));

        // Pass 1: apply normal stochastic movement to every leaf.
        // Each leaf changes by sentiment + a tiny random drift + a random shock whose
        // size is limited by the leaf's volatility, and is pulled back by
        // REVERSION_RATE of its distance from its resting value. A shift on a parent
        // applies to every leaf below it. Parents are re-summed as the recursion unwinds.
        // A growing tree's leaves move otherwise (growTree).
        const shifts = restingShifts();
        function updateLeaf(node, inheritedShift) {
            const shift = inheritedShift + (shifts.get(node) || 0);
            if (node.children.length) {
                node.children.forEach(child => updateLeaf(child, shift));
                node.value = node.children.reduce((sum, child) => sum + child.value, 0);
            } else {
                const drift = (Math.random() - 0.5) * 0.0012;
                const shock = (Math.random() * 2 - 1) * node.volatility;
                const pull = -REVERSION_RATE * (distanceFromStart(node) - shift);
                node.value = clampValue(node, node.value * (1 + sentiment * 0.2 + drift + shock + pull));
            }
        }
        // A growing tree's top-level items each grow by their rate, which moves where they
        // rest too (trend). Their leaves' random moves are weighed by value and then less
        // their mean, so they add up to none: an item's total moves by its growth, its
        // links and the pull back to rest, while its members shift among themselves.
        function growTree(tree) {
            const rates = growthRates.get(tree.key);
            const rootShift = shifts.get(tree.root) || 0;
            tree.root.children.forEach(item => {
                const rate = rates?.get(item.tag) ?? rates?.get(item.name) ?? 0;
                item.trend += Math.log1p(rate);
                const leaves = [];
                const collect = (node, inheritedShift) => {
                    const shift = inheritedShift + (shifts.get(node) || 0);
                    if (node.children.length) node.children.forEach(child => collect(child, shift));
                    else leaves.push({ node, shift, shock: (Math.random() * 2 - 1) * node.volatility });
                };
                collect(item, rootShift + item.trend);
                const total = leaves.reduce((sum, leaf) => sum + leaf.node.value, 0);
                const mean = total > 0 ? leaves.reduce((sum, leaf) => sum + leaf.node.value * leaf.shock, 0) / total : 0;
                leaves.forEach(({ node, shift, shock }) => {
                    const pull = -REVERSION_RATE * (distanceFromStart(node) - shift);
                    node.value = clampValue(node, node.value * (1 + rate + shock - mean + pull));
                });
            });
            sumUp(tree.root);
        }
        trees.forEach(tree => (tree.grows ? growTree(tree) : updateLeaf(tree.root, 0)));

        // Pass 2: work out every target's push from the values pass 1 left, then apply
        // them all, so no push is measured on top of another push from this tick.
        // A push on a parent cascades down to every leaf descendant.
        const pushes = new Map();
        getResolvedRelations().byTarget.forEach((incoming, target) => {
            pushes.set(target, incoming.reduce((sum, { from, weight }) => {
                const start = previous.get(from);
                if (!start) return sum;
                const fromChange = (from.value - start) / start + (lastPushes.get(from) || 0);
                return sum + fromChange * weight;
            }, 0));
        });
        const applyPush = (node, push) => {
            if (node.children.length) node.children.forEach(child => applyPush(child, push));
            else node.value = clampValue(node, node.value * (1 + push));
        };
        pushes.forEach((push, target) => applyPush(target, push));
        lastPushes = pushes;

        // Pass 3: speculative momentum (leaves only; parents are re-aggregated in finalize)
        // Momentum is an exponential moving average of the leaf's % change so far
        // this tick, weighted mostly toward the old momentum. The leaf then gets a small
        // extra push in the same direction, so trends tend to continue briefly. A growing
        // tree has none: its items' trend is their growth.
        trees.filter(tree => !tree.grows).forEach(tree => walk(tree.root, node => {
            if (node.children.length) return;
            const oldValue = previous.get(node) || 0;
            const rawChange = node.value - oldValue;
            const rawChangePercent = oldValue ? rawChange / oldValue * 100 : 0;
            const prevMomentum = node.momentum || 0;
            node.momentum = Math.max(
                -MAX_MOMENTUM,
                Math.min(MAX_MOMENTUM, 0.9 * prevMomentum + 0.1 * rawChangePercent)
            );
            const momentumBoost = Math.max(
                -MAX_MOMENTUM_BOOST,
                Math.min(MAX_MOMENTUM_BOOST, node.momentum / 1000)
            );
            node.value = clampValue(node, node.value * (1 + momentumBoost));
        }));

        // Pass 4: roll parent values upward and record changes for every node.
        // change / changePercent compare the final value with the value at the
        // START of the tick, so they include all four passes above. These are the
        // numbers the UI shows (and uses to colour things green/red).
        function finalize(node) {
            if (node.children.length) {
                node.children.forEach(finalize);
                node.value = node.children.reduce((sum, child) => sum + child.value, 0);
            }
            const oldValue = previous.get(node) || 0;
            node.change = node.value - oldValue;
            node.changePercent = oldValue ? node.change / oldValue * 100 : 0;
            recordHistory(node);
        }
        trees.forEach(tree => finalize(tree.root));
    }

    // The growth of a growing feed's top-level items for every tick from now on, each a
    // share of its value: rates maps an item's key (its tag, or its name) to its rate, and
    // an item left out grows by none. A feed whose tree does not grow takes none.
    function setGrowth(feedId, rates) {
        growthRates.set(feedId, new Map(rates instanceof Map ? rates : Object.entries(rates || {})));
        const tree = trees.find(entry => entry.key === feedId);
        if (tree && !tree.grows) console.warn(`[Simulation] The "${feedId}" feed does not grow (data-growth in index.html), so setGrowth() changes nothing.`);
    }

    // Publish the latest numbers to feed subscribers.
    function publishFeeds() {
        feeds.forEach(feed => feed.publish());
    }

    // Depth-first visit of a node and all its descendants, each with the path of keys that
    // leads to it, which names it in the save.
    function walkPaths(node, callback, path = '') {
        callback(node, path);
        node.children.forEach(child => walkPaths(child, callback, `${path}/${child.tag || child.name}`));
    }

    // The numbers as they are saved (save.js), by feed, or null before start(): each leaf's
    // history, as shares of its starting value, so a leaf whose value is changed in the
    // data files keeps its ups and downs, and what growth has added to each item (trend).
    // Every parent is their sum, and the rest fades within a few ticks, so it starts afresh.
    keepSaved('market', () => {
        if (!warmedUp) return null;
        return Object.fromEntries(trees.map(({ key, root }) => {
            const leaves = {};
            const trends = {};
            walkPaths(root, (node, path) => {
                if (node.trend) trends[path] = node.trend;
                if (!node.children.length) leaves[path] = node.history.map(value => shortened(value / node.baseValue));
            });
            return [key, { leaves, trends }];
        }));
    });

    // Takes up the saved numbers of a tree. A leaf the save does not know, as the data files
    // have gained it since, stays as the warm-up left it.
    function takeUp(root, { leaves = {}, trends = {} }) {
        walkPaths(root, (node, path) => {
            node.trend = Number(trends[path]) || 0;
            const shares = leaves[path];
            if (node.children.length || !Array.isArray(shares) || !shares.length || !shares.every(share => share > 0)) return;
            node.history = shares.map(share => share * node.baseValue);
            node.value = clampValue(node, node.history.at(-1));
        });
        const settle = node => {
            node.children.forEach(settle);
            if (node.children.length) {
                const length = Math.min(...node.children.map(child => child.history.length));
                node.history = Array.from({ length }, (_, i) => node.children.reduce((sum, child) => sum + child.history.at(i - length), 0));
                node.value = node.history.at(-1);
            }
            readTrend(node);
        };
        settle(root);
    }

    // Called by feed-loader.js once the trees are registered: the silent warm-up that
    // fills the history, then the saved numbers over it, if a game was left, and the
    // numbers go out to the subscribers.
    function start() {
        if (!warmedUp) {
            warmedUp = true;
            for (let i = 0; i < HISTORY_LENGTH; i++) computeValues();
            const saved = savedPart('market');
            trees.forEach(({ key, root }) => {
                if (saved?.[key]) takeUp(root, saved[key]);
            });
        }
        publishFeeds();
    }

    // One step, published to the subscribers: what a turn plays (turn.js). A turn
    // played before start() does nothing, as there is nothing to move yet.
    function tick() {
        if (!warmedUp) return;
        computeValues();
        publishFeeds();
    }

    // Catch up when the browser tab becomes visible again: the views skip what is
    // published while it is hidden (the starting numbers, when the page loads in the
    // background).
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) publishFeeds();
    });

    // Public API used by feed-loader.js, turn.js and the views.
    return {
        getFeed,
        registerTree,
        iconOf: node => treeOfNode.get(node)?.icon || '',
        feedOf: node => treeOfNode.get(node)?.key ?? null,
        setGrowth,
        setRelations,
        getRelationsTo,
        getRelationsFrom,
        distanceFromStart,
        trendTicks: TREND_TICKS,
        start,
        tick
    };
})();

