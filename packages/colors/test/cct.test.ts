import { describe, expect, it } from 'vitest';
import { duv, mccamy, robertson, xyFromCct } from '../src/cct.js';
import { WHITE_POINTS } from '../src/illuminant.js';
import type { Vec3 } from '../src/types.js';

const fromXy = ([x, y]: [number, number]): Vec3 => [x / y, 1, (1 - x - y) / y];

describe('correlated colour temperature', () => {
	it('estimates the illuminants', () => {
		expect(mccamy(WHITE_POINTS[2].D65)).toBeCloseTo(6505, -1);
		expect(robertson(WHITE_POINTS[2].A)).toBeCloseTo(2856, -1);
		expect(duv(WHITE_POINTS[2].D65)).toBeCloseTo(0.0032, 3);
	});

	it('inverts the Planckian locus', () => {
		for (const cct of [1800, 2222, 3000, 4000, 6500, 20000]) {
			const xy = xyFromCct(cct) as [number, number];
			expect(Math.abs((robertson(fromXy(xy)) as number) / cct - 1)).toBeLessThan(0.02);
			expect(Math.abs(duv(fromXy(xy)) as number)).toBeLessThan(0.002);
		}
	});

	it('returns undefined out of range', () => {
		for (const cct of [1666, 25001, NaN]) expect(xyFromCct(cct)).toBeUndefined();
		expect(mccamy(fromXy([0.6, 0.35]))).toBeUndefined();
		expect(mccamy([0, 0, 0])).toBeUndefined();
		expect(robertson([0, 0, 0])).toBeUndefined();
		expect(duv(fromXy([0.3, 0.6]))).toBeUndefined();
		expect(robertson(fromXy([0.2, 0.15]))).toBeUndefined();
	});
});
