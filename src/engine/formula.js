// formula.js - The formulas of the model files (data/model): small arithmetic
// expressions in x, the value an effect or a rule reads from its fromKey. Allowed:
// numbers, x, + - * / and ^ (power), parentheses, a leading minus or plus, and the
// functions min(a, b, ...), max(a, b, ...) and abs(a). A weight times (x minus a
// midpoint), for example, pushes up while x is above the midpoint and down below it.
//
// compileFormula() parses the text once into a plain function, so a turn never parses
// text and nothing in a data file ever runs as code. Malformed text throws a
// FormulaError that says what is wrong; tools/validate.mjs reports those.

const FUNCTIONS = {
    min: { run: Math.min, minArgs: 2 },
    max: { run: Math.max, minArgs: 2 },
    abs: { run: Math.abs, minArgs: 1, maxArgs: 1 }
};

export class FormulaError extends Error {
    constructor(message) {
        super(message);
        this.name = 'FormulaError';
    }
}

// Split the text into numbers, names and one-character symbols.
function tokenize(text) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
        const rest = text.slice(i);
        const space = /^\s+/.exec(rest);
        const number = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(rest);
        const name = /^[A-Za-z_]\w*/.exec(rest);
        if (space) {
            i += space[0].length;
        } else if (number) {
            tokens.push({ type: 'number', text: number[0], value: Number(number[0]) });
            i += number[0].length;
        } else if (name) {
            tokens.push({ type: 'name', text: name[0] });
            i += name[0].length;
        } else if ('+-*/^(),'.includes(rest[0])) {
            tokens.push({ type: 'symbol', text: rest[0] });
            i += 1;
        } else {
            throw new FormulaError(`unexpected character "${rest[0]}"`);
        }
    }
    return tokens;
}

// The text as a function of x. Precedence, from loosest to tightest: + and -, then
// * and /, then a leading sign, then ^ (which groups from the right, so a leading
// minus applies to the whole power).
export function compileFormula(text) {
    if (typeof text !== 'string' || !text.trim()) throw new FormulaError('a formula must be a non-empty string');
    const tokens = tokenize(text);
    let position = 0;
    const peek = () => tokens[position];
    const isSymbol = (token, symbols) => token?.type === 'symbol' && symbols.includes(token.text);

    function expect(symbol) {
        const token = tokens[position++];
        if (!isSymbol(token, symbol)) {
            throw new FormulaError(token ? `expected "${symbol}" before "${token.text}"` : `expected "${symbol}" at the end`);
        }
    }

    // sum: product (("+" | "-") product)*
    function sum() {
        let node = product();
        while (isSymbol(peek(), '+-')) {
            const operator = tokens[position++].text;
            const left = node;
            const right = product();
            node = operator === '+' ? x => left(x) + right(x) : x => left(x) - right(x);
        }
        return node;
    }

    // product: signed (("*" | "/") signed)*
    function product() {
        let node = signed();
        while (isSymbol(peek(), '*/')) {
            const operator = tokens[position++].text;
            const left = node;
            const right = signed();
            node = operator === '*' ? x => left(x) * right(x) : x => left(x) / right(x);
        }
        return node;
    }

    // signed: ("-" | "+") signed | power
    function signed() {
        if (isSymbol(peek(), '-')) {
            position++;
            const inner = signed();
            return x => -inner(x);
        }
        if (isSymbol(peek(), '+')) {
            position++;
            return signed();
        }
        return power();
    }

    // power: atom ("^" signed)?
    function power() {
        const base = atom();
        if (!isSymbol(peek(), '^')) return base;
        position++;
        const exponent = signed();
        return x => base(x) ** exponent(x);
    }

    // atom: number | "x" | name "(" sum ("," sum)* ")" | "(" sum ")"
    function atom() {
        const token = tokens[position++];
        if (!token) throw new FormulaError('the formula ends too early');
        if (token.type === 'number') {
            const { value } = token;
            return () => value;
        }
        if (token.type === 'name') {
            if (token.text === 'x') return x => x;
            const fn = FUNCTIONS[token.text];
            if (!fn) throw new FormulaError(`unknown name "${token.text}"`);
            expect('(');
            const args = [sum()];
            while (isSymbol(peek(), ',')) {
                position++;
                args.push(sum());
            }
            expect(')');
            if (args.length < fn.minArgs || (fn.maxArgs && args.length > fn.maxArgs)) {
                const count = fn.maxArgs === fn.minArgs ? `exactly ${fn.minArgs}` : `at least ${fn.minArgs}`;
                throw new FormulaError(`${token.text}() takes ${count} value${fn.minArgs === 1 ? '' : 's'}`);
            }
            return x => fn.run(...args.map(arg => arg(x)));
        }
        if (isSymbol(token, '(')) {
            const inner = sum();
            expect(')');
            return inner;
        }
        throw new FormulaError(`unexpected "${token.text}"`);
    }

    const formula = sum();
    if (position < tokens.length) throw new FormulaError(`unexpected "${tokens[position].text}"`);
    return formula;
}

