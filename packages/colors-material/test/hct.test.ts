import { describe, expect, it } from 'vitest';
import {
	hctFromRgb8,
	hctFromSrgb,
	hctFromXyz,
	hctInViewingConditions,
	hctToRgb8,
	hctToXyz,
	isBlueHue,
	isCyanHue,
	isYellowHue,
	MAX_SOLVER_ITERATIONS,
	rgb8FromLstar,
	solveRgb8,
	solveWithStats,
} from '../src/index.js';
import { group, hct, hctOf, load, nearHct, rgb, solveHct, toHex, viewingConditions } from './support/vectors.js';

const data = load('hct');

describe('HCT', () => {
	it('matches the solver vectors', () => {
		for (const name of ['solve_grid', 'solve_odd_hues', 'solve_out_of_gamut_and_edges']) {
			const { rows } = group(data, name);
			expect(rows.length).toBeGreaterThan(0);
			for (const [h, c, t, hex, ...out] of rows) {
				const label = `${h} ${c} ${t}`;
				expect(toHex(solveRgb8(h, c, t)), label).toBe(hex);
				nearHct(solveHct(h, c, t), out, label);
				expect(solveWithStats(h, c, t).stats.iterations).toBeLessThanOrEqual(MAX_SOLVER_ITERATIONS);
			}
		}
	});

	it('matches the forward vectors', () => {
		for (const [name, , rgb8, ...expected] of group(data, 'from_int').rows) nearHct(hctFromRgb8(rgb8), expected, name);
		for (const [hex, back] of group(data, 'from_int_roundtrip').rows) expect(toHex(hctToRgb8(hctOf(hex)))).toBe(back);
	});

	it('matches the changes of one component', () => {
		for (const [hex, prop, value, out, ...expected] of group(data, 'setters').rows) {
			const next = { ...hctOf(hex), [prop]: value };
			const result = solveHct(next.hue, next.chroma, next.tone);
			expect(toHex(hctToRgb8(result)), `${hex} ${prop}`).toBe(out);
			nearHct(result, expected, `${hex} ${prop}`);
		}
	});

	it('matches the views in other conditions', () => {
		for (const [name, hex, ...expected] of group(data, 'in_viewing_conditions').rows) {
			nearHct(hctInViewingConditions(hctOf(hex), viewingConditions(name)), expected, `${name} ${hex}`);
		}
	});

	it('matches the hue predicates', () => {
		for (const [hue, blue, yellow, cyan] of group(data, 'predicates').rows) {
			expect([isBlueHue(hue), isYellowHue(hue), isCyanHue(hue)], String(hue)).toEqual([blue, yellow, cyan]);
		}
	});

	it('converts to the XYZ hub exactly, without a gamut limit', () => {
		for (const color of [hct(30, 40, 50), hct(200, 150, 70), hct(330, 0, 99), hct(100, 20, 0.5), hct(270, 10, 150)]) {
			const back = hctFromXyz(hctToXyz(color));
			expect(back.tone).toBeCloseTo(color.tone, 9);
			expect(back.chroma).toBeCloseTo(color.chroma, 5);
			if (color.chroma > 0) expect(back.hue).toBeCloseTo(color.hue, 5);
		}
		expect(hctToXyz(hct(0, 10, 0))).toEqual([0, 0, 0]);
		for (const bad of [hct(NaN, 1, 1), hct(1, -1, 1), hct(1, 1, Infinity)]) expect(hctToXyz(bad).every(Number.isNaN)).toBe(true);
		nearHct(hctFromSrgb([1, 0, 0]), Object.values(hctFromRgb8([255, 0, 0])));
	});

	it('gives a grey below the chroma and tone thresholds', () => {
		expect(solveWithStats(120, 0, 50)).toEqual({ rgb: rgb8FromLstar(50), stats: { iterations: 0, method: 'grey' } });
		expect(solveRgb8(120, 50, 100)).toEqual([255, 255, 255]);
		expect(solveRgb8(120, 50, -5)).toEqual([0, 0, 0]);
		expect(toHex(solveRgb8(480, 40, 50))).toBe(toHex(solveRgb8(120, 40, 50)));
		expect(hctFromRgb8(rgb('#000000')).tone).toBeCloseTo(0, 12);
	});

	it('rejects non-finite requests', () => {
		for (const [h, c, t] of [
			[NaN, 1, 1],
			[1, Infinity, 1],
			[1, 1, NaN],
		] as const) {
			expect(() => solveRgb8(h, c, t)).toThrow(expect.objectContaining({ code: 'solve' }));
		}
	});
});
