import { describe, expect, it } from 'vitest';
import { convert, fromXyz } from '../src/convert.js';
import { namedColor, NAMED_COLORS } from '../src/css/named.js';
import { parseColor } from '../src/css/parse.js';
import { serializeColor } from '../src/css/serialize.js';
import { ColorError, type ParseErrorKind } from '../src/error.js';
import { toRgb8 } from '../src/rgb/rgb8.js';
import type { Vec3 } from '../src/types.js';
import { expectClose, load } from './support/vectors.js';

const srgb = (text: string): Vec3 => fromXyz(parseColor(text).xyz as Vec3, 'srgb');

function failure(input: string): ColorError {
	try {
		parseColor(input);
	} catch (error) {
		expect(error).toBeInstanceOf(ColorError);
		return error as ColorError;
	}
	throw new Error(`${JSON.stringify(input)} parsed`);
}

describe('CSS parsing', () => {
	it('accepts and rejects the web-platform-tests cases', () => {
		const { vectors } = load<{ vectors: { input: string; valid: boolean; computed?: string }[] }>('wpt_css_color_parsing.json');
		expect(vectors.length).toBe(363);
		let accepted = 0;
		for (const v of vectors) {
			// No prefix of any case may throw anything but a ColorError.
			for (let end = 0; end <= v.input.length; end++) {
				try {
					parseColor(v.input.slice(0, end));
				} catch (error) {
					expect(error).toBeInstanceOf(ColorError);
				}
			}
			if (!v.valid) {
				failure(v.input);
				continue;
			}
			const parsed = parseColor(v.input);
			accepted++;
			if (!v.computed?.startsWith('rgb') || !parsed.components) continue;
			const wanted = (v.computed.match(/-?[\d.]+/g) ?? []).map(Number);
			const got = toRgb8(srgb(v.input));
			got.forEach((channel, i) => expect(Math.abs(channel - (wanted[i] as number)), v.input).toBeLessThanOrEqual(1));
			expect(parsed.alpha, v.input).toBeCloseTo(wanted[3] ?? 1, 9);
		}
		expect(accepted).toBe(279);
	});

	it('matches the named colours', () => {
		const { vectors } = load<{ vectors: { input: string; expected_rgb8: number[] }[] }>('named_colors.json');
		expect(NAMED_COLORS.size).toBe(149);
		for (const v of vectors) {
			expect([...(namedColor(v.input.toUpperCase()) ?? [])].slice(0, v.expected_rgb8.length), v.input).toEqual(v.expected_rgb8);
			expect(toRgb8(parseColor(v.input).components as Vec3)).toEqual(v.expected_rgb8.slice(0, 3));
		}
		for (const name of ['constructor', '__proto__', 'toString', 'pin\u212A', 'x'.repeat(25)]) expect(namedColor(name)).toBeUndefined();
	});

	it('matches the CSS Color 4 equivalent notations', () => {
		const { vectors } = load<{
			vectors: { input: string; equivalent_inputs?: string[]; expected_srgb?: number[]; tol_equivalents: number }[];
		}>('css_color4_examples.json');
		let checked = 0;
		for (const v of vectors) {
			if (!v.expected_srgb) continue;
			for (const text of [v.input, ...(v.equivalent_inputs ?? [])]) {
				// Some specification examples write color(oklch ...), which is not CSS.
				if (text.startsWith('color(oklch')) continue;
				expectClose(srgb(text), v.expected_srgb, text === v.input ? 1e-6 : Math.max(v.tol_equivalents, 1e-6), text);
				checked++;
			}
		}
		expect(checked).toBeGreaterThan(50);
	});

	it('reads every notation', () => {
		expect(parseColor('#f00a').alpha).toBeCloseTo(0xaa / 255, 15);
		expect(parseColor('#12345678').components).toEqual([0x12 / 255, 0x34 / 255, 0x56 / 255]);
		expect(parseColor(' /* a */ RGB(255, 0, 0, 50%) ')).toMatchObject({ space: 'srgb', components: [1, 0, 0], alpha: 0.5 });
		expect(parseColor('hsl(-30 100% 50%)').components).toEqual([330, 1, 0.5]);
		expect(parseColor('lch(50 20 0.5turn)').components).toEqual([50, 20, 180]);
		expect(parseColor('oklab(50% 100% -100% / none)')).toMatchObject({
			components: [0.5, 0.4, -0.4],
			alpha: 0,
			missing: [false, false, false, true],
		});
		expect(parseColor('color(xyz 0.1 none 0.3)')).toMatchObject({ space: 'xyz-d65', missing: [false, true, false, false] });
		expect(parseColor('CurrentColor')).toMatchObject({ space: 'currentcolor', components: undefined, xyz: undefined });
		expectClose(parseColor('color(xyz-d50 0.96429567 1 0.8251046)').xyz as Vec3, convert([1, 1, 1], 'srgb', 'xyz'), 1e-7);
		expect(parseColor('lch(-10 -5 30)').components).toEqual([-10, -5, 30]);
	});

	it('reports a kind and an offset without the input', () => {
		const cases: [string, ParseErrorKind, number][] = [
			['', 'empty', 0],
			['   ', 'empty', 3],
			['rgb(1 2 3) x', 'trailing-input', 11],
			['rgb(Infinity 0 0)', 'invalid-component', 4],
			['rgb(NaN 0 0)', 'invalid-component', 4],
			['rgb(1e999 0 0)', 'invalid-number', 4],
			['hsl(1e999deg 0% 0%)', 'invalid-number', 4],
			['constructor', 'unknown-name', 0],
			['__proto__', 'unexpected-character', 0],
			['constructor(1 2 3)', 'unknown-function', 0],
			['color(__proto__ 1 2 3)', 'unknown-color-space', 6],
			['color(constructor 1 2 3)', 'unknown-color-space', 6],
			['color(from red r g b)', 'unsupported', 6],
			['color()', 'unexpected-character', 6],
			['color(srgb', 'expected-separator', 10],
			['calc(1)', 'unsupported', 0],
			['#12', 'invalid-hex', 0],
			['#12g', 'invalid-hex', 3],
			['rgb(1px 2 3)', 'invalid-unit', 5],
			['rgb(1deg 2 3)', 'invalid-unit', 4],
			['rgb(1 2 3 / 1deg)', 'invalid-unit', 12],
			['lch(1 2 50%)', 'invalid-component', 8],
			['rgb(1, 2%, 3)', 'invalid-component', 7],
			['rgb(1, 2, none)', 'invalid-component', 10],
			['rgb(1, 2, 3, none)', 'invalid-component', 13],
			['hsl(1%, 2%, 3%)', 'invalid-component', 4],
			['hsl(1, 2, 3%)', 'invalid-component', 7],
			['rgb(1-2 3)', 'expected-separator', 5],
			['rgb(1 2', 'expected-separator', 7],
			['rgb(1, 2', 'unexpected-end', 8],
			['rgb(. 1 2)', 'invalid-number', 4],
			['rgb(', 'unexpected-end', 4],
			['/* x', 'unterminated-comment', 0],
			['!', 'unexpected-character', 0],
		];
		for (const [input, kind, offset] of cases) {
			const error = failure(input);
			expect([error.code, error.kind, error.offset], input).toEqual(['parse', kind, offset]);
		}
		expect(failure('secret-input').message).not.toContain('secret');
	});

	it('handles a 1 MB input in linear time', () => {
		const size = 1 << 20;
		const started = performance.now();
		failure(`rgb(${'1'.repeat(size)} 0 0)`);
		failure('a'.repeat(size));
		failure(`#${'f'.repeat(size)}`);
		failure('/*'.repeat(size / 2));
		expect(parseColor(`${'/**/'.repeat(size / 4)}red`).components).toEqual([1, 0, 0]);
		expect(performance.now() - started).toBeLessThan(5000);
	});
});

describe('CSS serialising', () => {
	it('writes the modern syntax', () => {
		expect(serializeColor(parseColor('red'))).toBe('rgb(255 0 0)');
		expect(serializeColor(parseColor('hsl(120 50% 25% / 0.5)'))).toBe('hsl(120 50% 25% / 0.5)');
		expect(serializeColor(parseColor('hwb(none 10% 20% / none)'))).toBe('hwb(none 10% 20% / none)');
		expect(serializeColor(parseColor('color(xyz 1 2 3)'))).toBe('color(xyz-d65 1 2 3)');
		expect(serializeColor(parseColor('currentcolor'))).toBe('currentcolor');
		expect(serializeColor({ space: 'oklch', components: [0.5, 1e-7, 1e21] })).toBe('oklch(0.5 0.0000001 1000000000000000000000)');
		expect(serializeColor({ space: 'lab', components: [-0, -1.5e-8, 1] })).toBe('lab(-0 -0.000000015 1)');
	});

	it('never writes inf or NaN', () => {
		const out = serializeColor({ space: 'srgb', components: [NaN, Infinity, Number.MAX_VALUE], alpha: NaN });
		expect(out).toBe('rgb(none none none / none)');
	});

	it('reads its own output back', () => {
		for (const text of ['rgb(12 34 56 / 0.25)', 'lab(52.2% -40 59.9)', 'color(rec2020 0.5 -0.1 1.2)', 'oklch(0.7 0.1 200)']) {
			const first = parseColor(text);
			const second = parseColor(serializeColor(first));
			expectClose(second.components as Vec3, first.components as Vec3, 1e-12, text);
			expect(second.alpha).toBe(first.alpha);
		}
	});
});
