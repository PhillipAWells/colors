import { describe, expect, it } from 'vitest';
import { corePalette, M3_TONE_STOPS, parseHex, toHex, TonalPalette, type CoreColors, type CorePalette } from '../src/index.js';
import { concat, group, hct, load, nearHct, rgb, solveHct, tones } from './support/vectors.js';

const data = load('tonal_palette');
const core = load('core_palette');

describe('tonal palette', () => {
	it('has the Material 3 tone stops', () => {
		expect(M3_TONE_STOPS).toEqual(data.m3_tone_stops);
	});

	it('matches the palettes of seeds', () => {
		for (const [name, hex, hue, chroma, keyHex, h, c, t, expected] of group(data, 'from_int').rows) {
			const palette = TonalPalette.fromHex(hex);
			expect([palette.hue, palette.chroma].map((v) => v.toFixed(6))).toEqual([hue, chroma].map((v) => v.toFixed(6)));
			nearHct(palette.keyColor(), [h, c, t], name);
			expect(tones(palette, M3_TONE_STOPS), name).toBe(expected);
			expect(concat(palette.m3Rgb8())).toBe(expected);
			expect(toHex(palette.rgb8(palette.keyColor().tone))).toHaveLength(keyHex.length);
		}
	});

	it('matches the palettes of hue and chroma, with the key colour search', () => {
		const seeds = group(data, 'from_hue_chroma_of_seed').rows.map((row) => row.slice(1));
		const grid = group(data, 'from_hue_chroma_grid').rows;
		for (const [inHue, inChroma, , , , h, c, t, expected] of [...seeds, ...grid]) {
			const palette = TonalPalette.of(inHue, inChroma);
			const label = `${inHue} ${inChroma}`;
			nearHct(palette.keyColor(), [h, c, t], label);
			expect(tones(palette, M3_TONE_STOPS), label).toBe(expected);
		}
	});

	it('matches the palettes of HCT colours', () => {
		for (const [h, c, t, , , , kh, kc, kt, expected] of group(data, 'from_hct').rows) {
			const palette = TonalPalette.fromHct(solveHct(h, c, t));
			const label = `${h} ${c} ${t}`;
			expect(tones(palette, M3_TONE_STOPS), label).toBe(expected);
			nearHct(palette.keyColor(), [kh, kc, kt], label);
		}
	});

	it('matches every integer tone', () => {
		const all = group(data, 'every_tone_from_int');
		for (const [name, hex, expected] of all.rows) expect(tones(TonalPalette.fromHex(hex), all.tones ?? []), name).toBe(expected);
		const pairs = group(data, 'every_tone_from_hue_chroma');
		for (const [name, h, c, expected] of pairs.rows) expect(tones(TonalPalette.of(h, c), pairs.tones ?? []), name).toBe(expected);
		for (const [h, c, tone, hex] of group(data, 'fractional_tones').rows) expect(toHex(TonalPalette.of(h, c).rgb8(tone))).toBe(hex);
	});

	it('clamps tones and rejects non-finite input', () => {
		const palette = TonalPalette.of(30, 40);
		expect(palette.rgb8(-5)).toEqual(palette.rgb8(0));
		expect(palette.rgb8(NaN)).toEqual(palette.rgb8(0));
		expect(palette.rgb8(200)).toEqual(palette.rgb8(100));
		expect(palette.tone(50).tone).toBeCloseTo(50, 0);
		expect(() => TonalPalette.of(NaN, 1)).toThrow(/hue/);
		expect(() => TonalPalette.of(1, Infinity)).toThrow(/chroma/);
		expect(() => TonalPalette.fromHct(hct(1, 1, NaN))).toThrow(/tone/);
		expect(Object.isFrozen(palette)).toBe(true);
	});
});

describe('hex', () => {
	it('parses six digits and formats lower case', () => {
		expect(parseHex('#AbCdEf')).toEqual([171, 205, 239]);
		expect(toHex(parseHex('00ff10'))).toBe('#00ff10');
		for (const bad of ['', '#fff', '#12345g', '##123456', '1234567']) {
			expect(() => parseHex(bad)).toThrow(expect.objectContaining({ code: 'invalid-hex' }));
		}
		expect(() => parseHex('secret')).toThrow(/^((?!secret).)*$/);
	});
});

const KEYS = ['a1', 'a2', 'a3', 'n1', 'n2'] as const;

function expectPalette(palette: CorePalette, expected: string[], label: string): void {
	KEYS.forEach((key, i) => expect(tones(palette[key], core.m3_tone_stops), `${label} ${key}`).toBe(expected[i]));
}

const custom = (colors: Record<string, string>): CoreColors =>
	Object.fromEntries(Object.entries(colors).map(([key, hex]) => [key, rgb(hex)])) as unknown as CoreColors;

describe('core palette', () => {
	it('matches the standard and content palettes of every seed', () => {
		for (const [name, variant] of [
			['of', 'standard'],
			['content_of', 'content'],
		] as const) {
			for (const [seed, ...expected] of group(core, name).rows) {
				expectPalette(corePalette(rgb(core.seeds_hex[seed] as string), variant), expected, `${name} ${seed}`);
			}
		}
		const [expected] = group(core, 'error_palette').rows[0];
		expect(tones(corePalette([1, 2, 3]).error, core.m3_tone_stops)).toBe(expected);
	});

	it('matches palettes from custom colours', () => {
		for (const [colors, content, error, ...expected] of group(core, 'from_colors').rows) {
			const palette = corePalette(custom(colors), content ? 'content' : 'standard');
			expectPalette(palette, expected, JSON.stringify(colors));
			expect(tones(palette.error, core.m3_tone_stops)).toBe(error);
		}
	});
});
