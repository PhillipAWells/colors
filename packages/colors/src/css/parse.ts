import { ColorError, type ParseErrorKind } from '../error.js';
import { clamp, wrapDegrees } from '../num.js';
import type { Vec3 } from '../types.js';
import { namedColor } from './named.js';
import { cssToXyz } from './spaces.js';
import type { CssSpaceName, MissingComponents, ParsedColor } from './types.js';

const fail = (kind: ParseErrorKind, offset: number): never => {
	throw new ColorError('parse', `${kind} at ${offset}`, { kind, offset });
};

type FunctionName = 'rgb' | 'hsl' | 'hwb' | 'lab' | 'lch' | 'oklab' | 'oklch' | 'color';

const FUNCTIONS: ReadonlyMap<string, FunctionName> = new Map<string, FunctionName>([
	['rgb', 'rgb'],
	['rgba', 'rgb'],
	['hsl', 'hsl'],
	['hsla', 'hsl'],
	['hwb', 'hwb'],
	['lab', 'lab'],
	['lch', 'lch'],
	['oklab', 'oklab'],
	['oklch', 'oklch'],
	['color', 'color'],
]);

const UNSUPPORTED_FUNCTIONS: ReadonlySet<string> = new Set([
	'color-mix',
	'light-dark',
	'contrast-color',
	'device-cmyk',
	'calc',
	'var',
	'env',
	'attr',
	'if',
]);

const PREDEFINED: ReadonlyMap<string, CssSpaceName> = new Map<string, CssSpaceName>([
	['srgb', 'srgb'],
	['srgb-linear', 'srgb-linear'],
	['display-p3', 'display-p3'],
	['display-p3-linear', 'display-p3-linear'],
	['a98-rgb', 'a98-rgb'],
	['prophoto-rgb', 'prophoto-rgb'],
	['rec2020', 'rec2020'],
	['xyz', 'xyz-d65'],
	['xyz-d50', 'xyz-d50'],
	['xyz-d65', 'xyz-d65'],
]);

/** How a written component scales: a number is divided by `divisor`, 100% is `percentOf`. */
type Axis = { readonly divisor: number; readonly percentOf: number } | 'hue';

const axis = (divisor: number, percentOf: number): Axis => ({ divisor, percentOf });
const UNIT = axis(1, 1);

const AXES: Readonly<Record<FunctionName, readonly [Axis, Axis, Axis]>> = {
	rgb: [axis(255, 1), axis(255, 1), axis(255, 1)],
	hsl: ['hue', axis(100, 1), axis(100, 1)],
	hwb: ['hue', axis(100, 1), axis(100, 1)],
	lab: [axis(1, 100), axis(1, 125), axis(1, 125)],
	lch: [axis(1, 100), axis(1, 150), 'hue'],
	oklab: [UNIT, axis(1, 0.4), axis(1, 0.4)],
	oklch: [UNIT, axis(1, 0.4), 'hue'],
	color: [UNIT, UNIT, UNIT],
};

type ValueType = 'none' | 'number' | 'percent' | 'angle';

interface Value {
	readonly offset: number;
	readonly type: ValueType;
	/** Degrees for an angle. */
	readonly number: number;
}

const DEGREES_PER_UNIT: ReadonlyMap<string, number> = new Map([
	['deg', 1],
	['grad', 0.9],
	['rad', 180 / Math.PI],
	['turn', 360],
]);

const isDigit = (c: string): boolean => c >= '0' && c <= '9';
const isAlpha = (c: string): boolean => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
const isNameStart = (c: string): boolean => isAlpha(c) || c === '-' || c === '_';
const isName = (c: string): boolean => isNameStart(c) || isDigit(c);
const lower = (s: string): string => s.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

/** A cursor over the input. It never recurses or backtracks, so parsing is linear. */
class Cursor {
	pos = 0;

	constructor(private readonly src: string) {}

	/** The character `ahead` of the cursor, or `''` past the end. */
	peek(ahead = 0): string {
		return this.src.charAt(this.pos + ahead);
	}

	atEnd(): boolean {
		return this.pos >= this.src.length;
	}

	slice(start: number): string {
		return this.src.slice(start, this.pos);
	}

	unexpected(): never {
		return fail(this.atEnd() ? 'unexpected-end' : 'unexpected-character', this.pos);
	}

	expect(c: string): void {
		if (this.peek() !== c) this.unexpected();
		this.pos++;
	}

	/** Skips white space and comments; true if it moved. */
	skipTrivia(): boolean {
		const start = this.pos;
		for (;;) {
			const c = this.peek();
			if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f') {
				this.pos++;
			} else if (c === '/' && this.peek(1) === '*') {
				const end = this.src.indexOf('*/', this.pos + 2);
				if (end < 0) fail('unterminated-comment', this.pos);
				this.pos = end + 2;
			} else {
				return this.pos > start;
			}
		}
	}

	ident(): string {
		const start = this.pos;
		if (!isNameStart(this.peek())) return '';
		while (isName(this.peek())) this.pos++;
		return this.slice(start);
	}

	private digits(): number {
		const start = this.pos;
		while (isDigit(this.peek())) this.pos++;
		return this.pos - start;
	}

	private number(): number {
		const start = this.pos;
		if (this.peek() === '+' || this.peek() === '-') this.pos++;
		let count = this.digits();
		if (this.peek() === '.' && isDigit(this.peek(1))) {
			this.pos++;
			count += this.digits();
		}
		if (count === 0) fail('invalid-number', start);
		if (this.peek() === 'e' || this.peek() === 'E') {
			const sign = this.peek(1) === '+' || this.peek(1) === '-' ? 1 : 0;
			if (isDigit(this.peek(1 + sign))) {
				this.pos += 1 + sign;
				this.digits();
			}
		}
		const number = Number(this.slice(start));
		return Number.isFinite(number) ? number : fail('invalid-number', start);
	}

	value(): Value {
		const offset = this.pos;
		const first = this.peek();
		if (first === '') this.unexpected();
		const signed = (first === '+' || first === '-') && (isDigit(this.peek(1)) || this.peek(1) === '.');
		if (isDigit(first) || first === '.' || signed) {
			const number = this.number();
			if (this.peek() === '%') {
				this.pos++;
				return { offset, type: 'percent', number };
			}
			if (!isAlpha(this.peek())) return { offset, type: 'number', number };
			const unitStart = this.pos;
			const perUnit = DEGREES_PER_UNIT.get(lower(this.ident()));
			if (perUnit === undefined) fail('invalid-unit', unitStart);
			return { offset, type: 'angle', number: number * (perUnit as number) };
		}
		if (isAlpha(first)) {
			const name = lower(this.ident());
			const isCall = this.peek() === '(';
			if (name === 'none' && !isCall) return { offset, type: 'none', number: 0 };
			return fail(isCall || name === 'from' ? 'unsupported' : 'invalid-component', offset);
		}
		return this.unexpected();
	}
}

function resolve(axisOf: Axis, { offset, type, number }: Value): number {
	let resolved: number;
	if (type === 'none') return 0;
	if (axisOf === 'hue') {
		if (type === 'percent') fail('invalid-component', offset);
		resolved = wrapDegrees(number);
	} else {
		if (type === 'angle') fail('invalid-unit', offset);
		resolved = type === 'number' ? number / axisOf.divisor : (number / 100) * axisOf.percentOf;
	}
	return Number.isFinite(resolved) ? resolved : fail('invalid-number', offset);
}

function resolveAlpha({ offset, type, number }: Value): number {
	if (type === 'none') return 0;
	if (type === 'angle') fail('invalid-unit', offset);
	return clamp(type === 'percent' ? number / 100 : number, 0, 1);
}

const NONE_MISSING: MissingComponents = Object.freeze<MissingComponents>([false, false, false, false]);

const parsed = (space: CssSpaceName, components: Vec3, alpha: number, missing: MissingComponents = NONE_MISSING): ParsedColor => ({
	space,
	components,
	alpha,
	missing,
	xyz: cssToXyz(space, components),
});

const fromRgba8 = (r: number, g: number, b: number, a: number): ParsedColor => parsed('srgb', [r / 255, g / 255, b / 255], a / 255);

function parseHex(c: Cursor): ParsedColor {
	const hash = c.pos;
	c.pos++;
	const start = c.pos;
	while (isAlpha(c.peek()) || isDigit(c.peek())) c.pos++;
	const length = c.pos - start;
	if (length !== 3 && length !== 4 && length !== 6 && length !== 8) fail('invalid-hex', hash);
	const text = c.slice(start);
	const bad = text.search(/[^0-9a-fA-F]/);
	if (bad >= 0) fail('invalid-hex', start + bad);
	const short = length <= 4;
	const channel = (i: number): number => {
		const digits = short ? text.charAt(i).repeat(2) : text.slice(2 * i, 2 * i + 2);
		return digits === '' ? 255 : Number.parseInt(digits, 16);
	};
	return fromRgba8(channel(0), channel(1), channel(2), channel(3));
}

function parseKeyword(name: string, offset: number): ParsedColor {
	if (lower(name) === 'currentcolor') {
		return { space: 'currentcolor', components: undefined, alpha: 1, missing: NONE_MISSING, xyz: undefined };
	}
	const rgba = namedColor(name);
	return rgba ? fromRgba8(...rgba) : fail('unknown-name', offset);
}

function validateLegacy(name: FunctionName, values: readonly Value[], alpha: Value | undefined): void {
	const reject = (value: Value): never => fail('invalid-component', value.offset);
	for (const value of values) if (value.type === 'none') reject(value);
	if (alpha?.type === 'none') reject(alpha);
	const [first, ...rest] = values as readonly [Value, Value, Value];
	if (name === 'rgb') {
		const type = first.type === 'percent' ? 'percent' : 'number';
		for (const value of values) if (value.type !== type) reject(value);
	} else {
		if (first.type !== 'number' && first.type !== 'angle') reject(first);
		for (const value of rest) if (value.type !== 'percent') reject(value);
	}
}

function parseFunction(c: Cursor, name: FunctionName): ParsedColor {
	c.skipTrivia();
	let space: CssSpaceName = name === 'rgb' || name === 'color' ? 'srgb' : name;
	if (name === 'color') {
		const start = c.pos;
		const written = lower(c.ident());
		if (written === '') c.unexpected();
		if (written === 'from') fail('unsupported', start);
		space = PREDEFINED.get(written) ?? fail('unknown-color-space', start);
		if (!c.skipTrivia()) fail('expected-separator', c.pos);
	}
	const separator = (): void => {
		if (!c.skipTrivia()) fail('expected-separator', c.pos);
	};
	/** A value after the delimiter under the cursor, with the trivia around it skipped. */
	const delimited = (): Value => {
		c.pos++;
		c.skipTrivia();
		const value = c.value();
		c.skipTrivia();
		return value;
	};

	const first = c.value();
	const separated = c.skipTrivia();
	const legacy = (name === 'rgb' || name === 'hsl') && c.peek() === ',';
	let values: [Value, Value, Value];
	let alpha: Value | undefined;
	if (legacy) {
		const second = delimited();
		if (c.peek() !== ',') c.unexpected();
		values = [first, second, delimited()];
		if (c.peek() === ',') alpha = delimited();
		validateLegacy(name, values, alpha);
	} else {
		if (!separated) fail('expected-separator', c.pos);
		const second = c.value();
		separator();
		values = [first, second, c.value()];
		c.skipTrivia();
		if (c.peek() === '/') alpha = delimited();
	}
	c.expect(')');

	const axes = AXES[name];
	const components: Vec3 = [resolve(axes[0], values[0]), resolve(axes[1], values[1]), resolve(axes[2], values[2])];
	const resolvedAlpha = alpha ? resolveAlpha(alpha) : 1;
	const missing: MissingComponents = [
		values[0].type === 'none',
		values[1].type === 'none',
		values[2].type === 'none',
		alpha?.type === 'none',
	];
	return parsed(space, components, resolvedAlpha, missing);
}

function parseStart(c: Cursor): ParsedColor {
	const start = c.pos;
	if (c.atEnd()) fail('empty', start);
	if (c.peek() === '#') return parseHex(c);
	if (!isAlpha(c.peek())) c.unexpected();
	const name = c.ident();
	if (c.peek() !== '(') return parseKeyword(name, start);
	const key = lower(name);
	const known = FUNCTIONS.get(key) ?? fail(UNSUPPORTED_FUNCTIONS.has(key) ? 'unsupported' : 'unknown-function', start);
	c.pos++;
	return parseFunction(c, known);
}

/**
 * Parses a CSS Color 4 colour. Components are not clamped; alpha is. Throws a
 * `ColorError` with code `'parse'`, a `kind` and an `offset`, never the input.
 */
export function parseColor(input: string): ParsedColor {
	const c = new Cursor(input);
	c.skipTrivia();
	const result = parseStart(c);
	c.skipTrivia();
	if (!c.atEnd()) fail('trailing-input', c.pos);
	return result;
}
