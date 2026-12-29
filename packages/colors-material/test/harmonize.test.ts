import { describe, expect, it } from 'vitest';
import {
	cam16UcsBlend,
	fixIfDisliked,
	harmonize,
	harmonizeRgb8,
	hctHueBlend,
	isDisliked,
	MAX_ANALOGOUS,
	solveHct,
	TemperatureCache,
} from '../src/index.js';
import { group, hct, hctOf, load, near, nearHct, rgb, toHex } from './support/vectors.js';
import { hctToRgb8, type Hct } from '../src/index.js';

const data = load('harmonize');
const hexOf = (color: Hct): string => toHex(hctToRgb8(color));

describe('harmonize and blend', () => {
	it('matches the vectors', () => {
		for (const [design, source, out, , , outHct] of group(data, 'harmonize').rows) {
			expect(toHex(harmonizeRgb8(rgb(design), rgb(source)))).toBe(out);
			const result = harmonize(hctOf(design), hctOf(source));
			expect(hexOf(result)).toBe(out);
			nearHct(result, outHct, `${design} ${source}`);
		}
		for (const [from, to, amount, out] of group(data, 'hct_hue').rows) {
			expect(toHex(hctHueBlend(rgb(from), rgb(to), amount)), `${from} ${to} ${amount}`).toBe(out);
		}
		for (const [from, to, amount, out] of group(data, 'cam16_ucs_blend').rows) {
			expect(toHex(cam16UcsBlend(rgb(from), rgb(to), amount)), `${from} ${to} ${amount}`).toBe(out);
		}
		expect(() => harmonize(hct(NaN, 1, 1), hct(1, 1, 1))).toThrow(/hue/);
		expect(() => harmonize(hct(1, 1, 1), hct(NaN, 1, 1))).toThrow(/hue/);
	});
});

describe('temperature', () => {
	it('matches the vectors', () => {
		for (const row of group(data, 'temperature_cache').rows) {
			const input = hctOf(row.hex);
			const cache = new TemperatureCache(input);
			const label = row.name as string;
			for (const [key, color] of [
				['complement', cache.complement()],
				['warmest', cache.warmest()],
				['coldest', cache.coldest()],
			] as const) {
				const [hex, ...expected] = row[key];
				expect(hexOf(color), `${label} ${key}`).toBe(hex);
				nearHct(color, expected, `${label} ${key}`);
			}
			expect(cache.analogous().map(hexOf), label).toEqual(row.analogous_default);
			expect(cache.analogous(3, 6).map(hexOf), label).toEqual(row.analogous_3_6);
			expect(cache.analogous(7, 30).map(hexOf), label).toEqual(row.analogous_7_30);
			near(cache.inputRelativeTemperature(), row.input_relative_temperature, label);
			near(cache.relativeTemperature(input), row.input_relative_temperature, label);
			near(cache.relativeTemperature(cache.complement()), row.complement_relative_temperature, label);
			near(cache.relativeTemperature(cache.warmest()), row.warmest_relative_temperature, label);
			near(cache.relativeTemperature(cache.coldest()), row.coldest_relative_temperature, label);
			near(TemperatureCache.rawTemperature(input), row.raw_temperature, label);
		}
	});

	it('limits count and divisions', () => {
		const cache = new TemperatureCache(hct(30, 40, 50));
		expect(cache.hctsByHue).toHaveLength(361);
		expect(cache.analogous(MAX_ANALOGOUS, MAX_ANALOGOUS)).toHaveLength(MAX_ANALOGOUS);
		expect(cache.analogous(0, 0)).toHaveLength(1);
		for (const bad of [361, -1, 1.5, NaN, Infinity]) {
			expect(() => cache.analogous(bad)).toThrow(expect.objectContaining({ code: 'out-of-range' }));
			expect(() => cache.analogous(5, bad)).toThrow(expect.objectContaining({ code: 'out-of-range' }));
		}
		expect(cache.relativeTemperature(hct(200, 30, 60))).toBeGreaterThanOrEqual(0);
		expect(() => new TemperatureCache(hct(1, 1, NaN))).toThrow(/tone/);
	});

	it('gives 0.5 to every hue of a grey', () => {
		expect(new TemperatureCache(hct(0, 0, 50)).inputRelativeTemperature()).toBe(0.5);
	});
});

describe('dislike', () => {
	it('matches the vectors', () => {
		for (const [h, c, t, , , , , disliked, fixed, ...expected] of group(data, 'dislike_analyzer').rows) {
			const color = solveHct(h, c, t);
			expect(isDisliked(color), `${h} ${c} ${t}`).toBe(disliked);
			const result = fixIfDisliked(color);
			expect(hexOf(result)).toBe(fixed);
			nearHct(result, expected, `${h} ${c} ${t}`);
		}
		for (const [hex, disliked, fixed, expected] of group(data, 'dislike_analyzer_seeds').rows) {
			expect(isDisliked(hctOf(hex))).toBe(disliked);
			const result = fixIfDisliked(hctOf(hex));
			expect(hexOf(result)).toBe(fixed);
			nearHct(result, expected, hex);
		}
	});
});
