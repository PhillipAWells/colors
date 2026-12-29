import { describe, expect, it } from 'vitest';
import { fromXyz, toXyz } from '../src/convert.js';
import { hsiToRgb, rgbToHsi } from '../src/spaces/hsi.js';
import { hslToRgb, rgbToHsl } from '../src/spaces/hsl.js';
import { hsvToRgb, rgbToHsv } from '../src/spaces/hsv.js';
import { hwbToRgb, rgbToHwb } from '../src/spaces/hwb.js';
import type { Vec3 } from '../src/types.js';
import { checkSpaceFile, expectClose } from './support/vectors.js';

const MODELS = [
	[rgbToHsl, hslToRgb],
	[rgbToHsv, hsvToRgb],
	[rgbToHwb, hwbToRgb],
	[rgbToHsi, hsiToRgb],
] as const;

describe('cylindrical models', () => {
	it('matches the shared vectors', () => {
		expect(checkSpaceFile('spaces_cylindrical.json')).toBeGreaterThan(100);
	});

	it('round trips a grid without -0', () => {
		for (const r of [0, 0.25, 1]) {
			for (const g of [0, 0.5, 1]) {
				for (const b of [0, 0.75, 1]) {
					for (const [forward, back] of MODELS) {
						const out = forward([r, g, b]);
						expect(out.some((x) => Object.is(x, -0))).toBe(false);
						expectClose(back(out), [r, g, b], 1e-12);
					}
				}
			}
		}
	});

	it('propagates NaN and handles the edges', () => {
		const nan: Vec3 = [NaN, 0, 0];
		for (const [forward, back] of MODELS) {
			expect(forward(nan).every(Number.isNaN)).toBe(true);
			expect(back(nan).every(Number.isNaN)).toBe(true);
		}
		expect(rgbToHsl([1, 1, 1])).toEqual([0, 0, 1]);
		expect(rgbToHsl([1.5, 0.5, 1])[1]).toBe(0);
		expect(hwbToRgb([0, 0.75, 0.75])).toEqual([0.5, 0.5, 0.5]);
		expect(hwbToRgb([Infinity, 1, 1]).every(Number.isNaN)).toBe(true);
		expect(toXyz([0, 0, 0], 'hsv')).toEqual([0, 0, 0]);
		expect(fromXyz([0, 0, 0], 'hsi')).toEqual([0, 0, 0]);
	});
});
