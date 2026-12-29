import { describe, expect, it } from 'vitest';
import { contrastRatio, meetsWcag, passes, relativeLuminance, requiredRatio } from '../src/contrast.js';
import { parseColor } from '../src/css/parse.js';
import { ColorError } from '../src/error.js';
import type { Vec3 } from '../src/types.js';
import { load } from './support/vectors.js';

interface Wcag {
	luminance_vectors: { name: string; color: string; expected: number; tol: number }[];
	contrast_vectors: { name: string; foreground: string; background: string; expected_exact: number; tol_exact: number }[];
	threshold_edge_cases: { name: string; ratio: number; level: string; size: string; expected_pass: boolean }[];
}

const rgb = (text: string): Vec3 => parseColor(text).components as Vec3;

describe('WCAG contrast', () => {
	const data = load<Wcag>('wcag_examples.json');

	it('matches the published examples', () => {
		for (const v of data.luminance_vectors) {
			expect(Math.abs(relativeLuminance(rgb(v.color)) - v.expected), v.name).toBeLessThanOrEqual(v.tol);
		}
		for (const v of data.contrast_vectors) {
			const ratio = contrastRatio(rgb(v.foreground), rgb(v.background));
			expect(Math.abs(ratio - v.expected_exact), v.name).toBeLessThanOrEqual(v.tol_exact);
		}
		for (const v of data.threshold_edge_cases) {
			const level = v.level.toLowerCase() as 'aa';
			const size = v.size.toLowerCase() as 'large';
			expect(passes(v.ratio, level, size), v.name).toBe(v.expected_pass);
		}
	});

	it('requires the WCAG ratios', () => {
		expect([requiredRatio(), requiredRatio('aa', 'large'), requiredRatio('aaa'), requiredRatio('aaa', 'large')]).toEqual([4.5, 3, 7, 4.5]);
		expect(meetsWcag([0, 0, 0], [1, 1, 1], 'aaa')).toBe(true);
		expect(passes(NaN)).toBe(false);
		expect(() => requiredRatio('a' as never)).toThrow(ColorError);
	});

	it('extrapolates negative channels linearly', () => {
		expect(relativeLuminance([-1, -1, -1])).toBeCloseTo(-1 / 12.92, 12);
	});
});
