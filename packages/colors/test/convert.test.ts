import { describe, expect, it } from 'vitest';
import { convert, fromXyz, SPACES, toXyz } from '../src/convert.js';
import { ColorError } from '../src/error.js';
import type { SpaceName, Vec3 } from '../src/types.js';
import { expectClose } from './support/vectors.js';

describe('convert', () => {
	it('converts every space and back', () => {
		expect(SPACES.size).toBe(61);
		const start: Vec3 = [0.2, 0.4, 0.7];
		for (const [name, info] of SPACES) {
			const there = convert(start, 'srgb', name);
			expect(there.length, name).toBe(info.components.length);
			expectClose(convert(there as Vec3, name as 'xyz', 'srgb'), start, 1e-4, name);
		}
	});

	it('keeps greys exactly achromatic among the sRGB spaces', () => {
		for (const to of ['hsl', 'hsv', 'hwb', 'hsi'] as const) {
			expect(convert([1, 1, 1], 'srgb', to)[0], to).toBe(0);
		}
		expect(convert([0, 0, 1], 'hsl', 'hsv')).toEqual([0, 0, 1]);
		expectClose(
			convert([0.5, 0.5, 0.5], 'srgb-linear', 'srgb'),
			convert(convert([0.5, 0.5, 0.5], 'srgb-linear', 'xyz'), 'xyz', 'srgb'),
			1e-12,
		);
	});

	it('returns the same components for the same space', () => {
		const value: Vec3 = [400, 2, 3];
		const same = convert(value, 'okhsl', 'okhsl');
		expect(same).toEqual(value);
		expect(same).not.toBe(value);
	});

	it('rejects unknown names', () => {
		for (const name of ['constructor', '__proto__', 'toString', 'nope', 'SRGB'] as unknown as SpaceName[]) {
			expect(() => convert([0, 0, 0], name as 'srgb', 'xyz')).toThrow(ColorError);
			expect(() => convert([0, 0, 0], 'xyz', name)).toThrow(ColorError);
			expect(() => toXyz([0, 0, 0], name as 'srgb')).toThrow(ColorError);
			expect(() => fromXyz([0, 0, 0], name)).toThrow(ColorError);
		}
	});

	it('rejects a wrong component count', () => {
		expect(() => convert([0, 0] as unknown as Vec3, 'srgb', 'xyz')).toThrow(/expected 3/);
		expect(() => toXyz([0, 0, 0], 'cmyk' as 'srgb')).toThrow(/expected 4/);
	});

	it('cannot be changed through the exported metadata', () => {
		expect(Object.isFrozen(SPACES.get('srgb'))).toBe(true);
		expect(Object.isFrozen(SPACES.get('srgb')?.components)).toBe(true);
	});
});
