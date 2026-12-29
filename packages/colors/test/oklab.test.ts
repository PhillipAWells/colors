import { describe, expect, it } from 'vitest';
import { fromXyz, toXyz } from '../src/convert.js';
import { oklabToOklrab, oklrabToOklab } from '../src/spaces/oklrab.js';
import { checkSpaceFile, expectClose } from './support/vectors.js';

describe('Ok family', () => {
	it('matches the shared vectors', () => {
		expect(checkSpaceFile('spaces_oklab.json', (space) => (space === 'okhwb' ? 1e-7 : 0))).toBeGreaterThan(150);
	});

	it('gives the reference white [1, 0, 0]', () => {
		expectClose(fromXyz(toXyz([1, 1, 1], 'srgb'), 'oklab'), [1, 0, 0], 1e-12);
	});

	it('gives all NaN for a NaN hue or saturation, also where they are powerless', () => {
		for (const space of ['okhsl', 'okhsv'] as const) {
			for (const light of [0, 0.5, 1]) {
				expect(toXyz([NaN, 0.5, light], space).every(Number.isNaN)).toBe(true);
				expect(toXyz([0, NaN, light], space).every(Number.isNaN)).toBe(true);
			}
		}
		expect(toXyz([NaN, 0, 1], 'okhwb').every(Number.isNaN)).toBe(true);
	});

	it('round trips a grid, including achromatic colours', () => {
		for (const r of [0, 0.3, 1]) {
			for (const g of [0, 0.6, 1]) {
				for (const b of [0, 0.9, 1]) {
					for (const space of ['oklab', 'oklch', 'oklrab', 'okhsl', 'okhsv', 'okhwb'] as const) {
						const back = fromXyz(toXyz(fromXyz(toXyz([r, g, b], 'srgb'), space), space), 'srgb');
						expectClose(back, [r, g, b], 1e-6, `${space} ${r} ${g} ${b}`);
					}
				}
			}
		}
		expectClose(oklrabToOklab(oklabToOklrab([0.4, 0.1, -0.1])), [0.4, 0.1, -0.1], 1e-12);
		expect(fromXyz(toXyz([0.5, 0.5, 0.5], 'srgb'), 'okhsv').slice(0, 2)).toEqual([0, 0]);
	});
});
