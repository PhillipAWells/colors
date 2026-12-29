import { describe, expect, it } from 'vitest';
import { fromXyz, toXyz } from '../src/convert.js';
import { checkSpaceFile, expectClose } from './support/vectors.js';

describe('CIE and cone response spaces', () => {
	it('matches the shared vectors in both directions', () => {
		// Every vector except the 95 `-table-white` ones, so none is skipped unnoticed.
		expect(checkSpaceFile('spaces_cie.json')).toBe(351);
		expect(checkSpaceFile('spaces_lms.json')).toBeGreaterThan(90);
	});

	it('defines the degenerate inputs', () => {
		expect(fromXyz([0, 0, 0], 'xyy')).toEqual([0, 0, 0]);
		expect(toXyz([0.3, 0, 0.5], 'xyy')).toEqual([0, 0, 0]);
		expect(toXyz([0.2, 0, 0.5], 'ucs-1960')).toEqual([0, 0, 0]);
		expect(toXyz([0.2, 0, 0.5], 'ucs-1976')).toEqual([0, 0, 0]);
		expect(fromXyz([0, 0, 0], 'ucs-1976')).toEqual([0, 0, 0]);
		expect(fromXyz([0, 0, 0], 'ucs-1960')).toEqual([0, 0, 0]);
		expect(toXyz([0, 10, 10], 'luv-d65')).toEqual([0, 0, 0]);
		expect(fromXyz([0, 0, 0], 'luv-d65')).toEqual([0, 0, 0]);
		expect(fromXyz([0, 0, 0], 'hunterlab-d65')).toEqual([0, 0, 0]);
	});

	it('gives neutrals zero chroma and hue', () => {
		const grey = toXyz([0.5, 0.5, 0.5], 'srgb');
		for (const space of ['lch-d65', 'lchuv-d65', 'lch-d50'] as const) {
			const [, chroma, hue] = fromXyz(grey, space);
			expect([chroma, hue]).toEqual([0, 0]);
		}
	});

	it('keeps out-of-range values and propagates NaN', () => {
		expectClose(fromXyz(toXyz([150, -200, 180], 'lab-d65'), 'lab-d65'), [150, -200, 180], 1e-9);
		expect(toXyz([NaN, 0, 0], 'lab-d65')[1]).toBeNaN();
	});
});
