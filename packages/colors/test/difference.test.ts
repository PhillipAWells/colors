import { describe, expect, it } from 'vitest';
import { deltaE2000, deltaE76, deltaE94, deltaECmc, deltaEOk } from '../src/difference.js';
import { ColorError } from '../src/error.js';
import type { Vec3 } from '../src/types.js';
import { load } from './support/vectors.js';

interface Pair {
	name: string;
	lab1: Vec3;
	lab2: Vec3;
	expected?: number;
	de2000?: number;
	tol: number;
	de76: number;
	de94_graphic_arts: number;
	de94_textiles: number;
	cmc_2_1: number;
	cmc_1_1?: number;
}

const near = (actual: number, expected: number, tol: number, label: string): void =>
	expect(Math.abs(actual - expected), label).toBeLessThanOrEqual(tol);

describe('colour difference', () => {
	const data = load<{ vectors: Pair[]; argument_order_vectors: Pair[] }>('deltae_sharma.json');

	it('matches the Sharma pairs, also with swapped arguments', () => {
		expect(data.vectors.length).toBe(34);
		for (const v of [...data.vectors, ...data.argument_order_vectors]) {
			const published = (v.expected ?? v.de2000) as number;
			near(deltaE2000(v.lab1, v.lab2), published, v.tol, v.name);
			near(deltaE2000(v.lab2, v.lab1), published, v.tol, v.name);
			near(deltaE76(v.lab1, v.lab2), v.de76, 1e-9, v.name);
			near(deltaE94(v.lab1, v.lab2), v.de94_graphic_arts, 1e-9, v.name);
			near(deltaE94(v.lab1, v.lab2, 'textiles'), v.de94_textiles, 1e-9, v.name);
			near(deltaECmc(v.lab1, v.lab2), v.cmc_2_1, 1e-9, v.name);
			if (v.cmc_1_1 !== undefined) near(deltaECmc(v.lab1, v.lab2, { l: 1 }), v.cmc_1_1, 1e-9, v.name);
		}
	});

	it('is zero for identical colours and NaN for NaN', () => {
		const lab: Vec3 = [50, 10, -10];
		const bad: Vec3 = [NaN, 0, 0];
		for (const f of [deltaE76, deltaE94, deltaE2000, deltaECmc, deltaEOk]) {
			expect(f(lab, lab)).toBe(0);
			expect(f(bad, lab)).toBeNaN();
		}
		expect(() => deltaE94(lab, lab, 'nope' as never)).toThrow(ColorError);
	});
});
