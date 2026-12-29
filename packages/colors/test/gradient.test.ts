import { describe, expect, it } from 'vitest';
import { ColorError } from '../src/error.js';
import { createGradient } from '../src/gradient.js';
import type { Vec3 } from '../src/types.js';

const black: Vec3 = [0, 0, 0];
const white: Vec3 = [1, 1, 1];
const red: Vec3 = [1, 0, 0];

describe('gradient', () => {
	it('spreads colours evenly and clamps the position', () => {
		const g = createGradient([black, red, white], 'srgb');
		expect(g.stops.map((s) => s.position)).toEqual([0, 0.5, 1]);
		expect(g.sample(0.25)).toEqual([0.5, 0, 0]);
		expect(g.sample(-1)).toEqual(black);
		expect(g.sample(2)).toEqual(white);
		expect(g.sample(NaN)).toEqual(black);
		expect(createGradient([red], 'srgb').sample(0.7)).toEqual(red);
	});

	it('sorts stops and keeps equal positions as a hard edge', () => {
		const g = createGradient(
			[
				{ position: 2, color: white },
				{ position: 1, color: black },
				{ position: 1, color: red },
			],
			'srgb',
		);
		expect(g.sample(1)).toEqual(black);
		expect(g.sample(1.5)).toEqual([1, 0.5, 0.5]);
		expect(createGradient([{ position: 0, color: white }, ...g.stops], 'srgb').sample(1)).toEqual(red);
	});

	it('passes the hue interpolation on', () => {
		const g = createGradient(
			[
				[0.5, 0.1, 350],
				[0.5, 0.1, 30],
			],
			'oklch',
		);
		expect(g.sample(0.5)[2]).toBe(10);
		expect(g.sample(0.5, 'longer')[2]).toBe(190);
	});

	it('throws for no stops, a non-finite position or an unmixable space', () => {
		expect(() => createGradient([], 'srgb')).toThrow(ColorError);
		expect(() => createGradient([{ position: NaN, color: red }], 'srgb')).toThrow(/finite/);
		expect(() => createGradient([red], 'xyz' as never)).toThrow(ColorError);
	});

	it('does not share state with the caller', () => {
		const color: [number, number, number] = [1, 0, 0];
		const g = createGradient([color], 'srgb');
		color[0] = 0;
		expect(g.sample(0)).toEqual(red);
		expect(Object.isFrozen(g.stops)).toBe(true);
	});
});
