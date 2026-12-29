import { describe, expect, it } from 'vitest';
import { fromXyz, toXyz } from '../src/convert.js';
import { pqDecode, pqEncode } from '../src/spaces/pq.js';
import { checkSpaceFile, expectClose } from './support/vectors.js';

describe('perceptual spaces', () => {
	it('matches the shared vectors', () => {
		expect(checkSpaceFile('spaces_perceptual.json')).toBeGreaterThan(150);
	});

	it('does not clamp HPLuv saturation', () => {
		expect(fromXyz(toXyz([1, 0, 0], 'srgb'), 'hpluv')[1]).toBeGreaterThan(1);
	});

	it('round trips HDR and negative lightness as achromatic', () => {
		for (const y of [4, -0.2]) {
			const xyz = toXyz([0, 0, fromXyz([0.950456 * y, y, 1.089058 * y], 'hsluv')[2]], 'hsluv');
			expectClose(xyz, [0.950456 * y, y, 1.089058 * y], 1e-5);
		}
	});

	it('follows ST 2084 at the edges', () => {
		const zero = pqEncode(0);
		expect(zero).toBeCloseTo(7.3e-7, 8);
		expect(pqDecode(zero)).toBe(0);
		expect(pqDecode(0)).toBe(0);
		expect(pqDecode(2.5)).toBeNaN();
		expect(pqEncode(-100)).toBe(-pqEncode(100));
		expect(pqDecode(pqEncode(203))).toBeCloseTo(203, 9);
	});

	it('does not force neutrals to zero where the space is not neutral', () => {
		expect(fromXyz(toXyz([1, 1, 1], 'srgb'), 'jzazbz')[0]).toBeCloseTo(0.167173, 5);
		expect(fromXyz(toXyz([1, 1, 1], 'srgb'), 'ipt')[0]).toBeCloseTo(1.0000047, 6);
	});
});
