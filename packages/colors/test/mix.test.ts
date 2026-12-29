import { describe, expect, it } from 'vitest';
import { ColorError } from '../src/error.js';
import { mix, type HueInterpolation } from '../src/mix.js';
import { expectClose } from './support/vectors.js';

const hue = (a: number, b: number, method: HueInterpolation): number => mix([0.5, 0.1, a], [0.5, 0.1, b], 0.5, 'oklch', method)[2];

describe('mix', () => {
	it('offers four hue interpolations', () => {
		const methods = ['shorter', 'longer', 'increasing', 'decreasing'] as const;
		expect(methods.map((m) => hue(350, 30, m))).toEqual([10, 190, 10, 190]);
		expect(methods.map((m) => hue(30, 350, m))).toEqual([10, 190, 190, 10]);
		expect(hue(40, 40, 'longer')).toBe(220);
	});

	it('gives an achromatic colour the other hue', () => {
		expect(mix([1, 0, 0], [0.5, 0.2, 200], 0.5, 'oklch')[2]).toBe(200);
		expect(mix([200, 0.5, 0.5], [0, 0, 1], 0.5, 'hsl')[0]).toBe(200);
		expect(mix([10, 0.6, 0.6], [200, 0, 0], 0.5, 'hwb')[0]).toBe(200);
		// Both powerless: the stored hues are interpolated.
		expect(mix([10, 0, 0.2], [30, 0, 0.4], 0.5, 'hsl')[0]).toBe(20);
	});

	it('extrapolates, keeps the endpoints and propagates NaN', () => {
		expectClose(mix([0, 0, 0], [1, 1, 1], 2, 'srgb'), [2, 2, 2], 0);
		expectClose(mix([0.2, 0.4, 0.6], [1, 0, 0], 0, 'oklab'), [0.2, 0.4, 0.6], 0);
		expect(mix([NaN, 0, 0], [1, 1, 1], 0.5, 'lab-d65')[0]).toBeNaN();
	});

	it('rejects spaces and options it does not have', () => {
		expect(() => mix([0, 0, 0], [0, 0, 0], 0, 'xyz' as never)).toThrow(ColorError);
		expect(() => mix([0, 0, 0], [0, 0, 0], 0, 'constructor' as never)).toThrow(ColorError);
		expect(() => mix([0, 0, 0], [0, 0, 0], 0, 'oklch', 'nope' as never)).toThrow(ColorError);
		expect(() => mix([0, 0] as never, [0, 0, 0], 0, 'srgb')).toThrow(ColorError);
	});
});
