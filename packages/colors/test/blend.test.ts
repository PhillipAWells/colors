import { describe, expect, it } from 'vitest';
import { blend, composite, sourceOver, type BlendMode } from '../src/blend.js';
import { ColorError } from '../src/error.js';
import { expectClose } from './support/vectors.js';

const MODES: BlendMode[] = [
	'multiply',
	'screen',
	'overlay',
	'darken',
	'lighten',
	'color-dodge',
	'color-burn',
	'hard-light',
	'soft-light',
	'difference',
	'exclusion',
];

const one = (mode: BlendMode, cb: number, cs: number): number => blend([cb, cb, cb], [cs, cs, cs], mode)[0];

describe('blending', () => {
	it('computes the W3C formulas', () => {
		expect(MODES.map((mode) => one(mode, 0.25, 0.75))).toEqual([0.1875, 0.8125, 0.375, 0.25, 0.75, 1, 0, 0.625, 0.375, 0.5, 0.625]);
		expect(one('soft-light', 0.5, 0.75)).toBeCloseTo(0.5 + 0.5 * (Math.sqrt(0.5) - 0.5), 15);
		expect(one('soft-light', 0.5, 0.25)).toBe(0.375);
	});

	it('does not clamp, except the dodge and burn quotient', () => {
		expect(one('multiply', 2, 0.5)).toBe(1);
		expect(one('difference', 2, -1)).toBe(3);
		expect(one('color-dodge', 0.5, 1.5)).toBe(-1);
		expect(one('color-dodge', 0, 1)).toBe(0);
		expect(one('color-burn', 1, 0)).toBe(1);
		expect(one('color-burn', 0.5, 0)).toBe(0);
	});

	it('gives NaN for a NaN operand in every mode', () => {
		for (const mode of MODES) {
			expect(one(mode, NaN, 0.5)).toBeNaN();
			expect(one(mode, 0.5, NaN)).toBeNaN();
		}
		expect(() => blend([0, 0, 0], [0, 0, 0], 'nope' as never)).toThrow(ColorError);
	});

	it('composites with straight alpha', () => {
		const out = sourceOver({ color: [1, 0, 0], alpha: 1 }, { color: [0, 0, 1], alpha: 0.5 });
		expectClose(out.color, [0.5, 0, 0.5], 1e-15);
		expect(out.alpha).toBe(1);
		expectClose(
			composite({ color: [0.5, 0.5, 0.5], alpha: 1 }, { color: [0.5, 0.5, 0.5], alpha: 1 }, 'multiply').color,
			[0.25, 0.25, 0.25],
			0,
		);
	});

	it('gives transparent black for a result alpha of zero', () => {
		const clear = { color: [1, 1, 1] as const, alpha: 0 };
		expect(sourceOver(clear, clear)).toEqual({ color: [0, 0, 0], alpha: 0 });
		expect(sourceOver({ color: [1, 1, 1], alpha: 0.5 }, { color: [1, 1, 1], alpha: -1 })).toEqual({ color: [0, 0, 0], alpha: 0 });
		expect(sourceOver(clear, { color: [NaN, 0, 0], alpha: 1 }).color[0]).toBeNaN();
	});

	it('keeps a negative result alpha', () => {
		expect(sourceOver({ color: [0, 0, 0], alpha: 0 }, { color: [1, 0.5, 0.25], alpha: -0.5 })).toEqual({
			color: [1, 0.5, 0.25],
			alpha: -0.5,
		});
	});
});
