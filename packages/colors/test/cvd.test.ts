import { describe, expect, it } from 'vitest';
import { correctCvd, cvdMatrix, simulateCvd, type CvdKind } from '../src/cvd.js';
import { ColorError } from '../src/error.js';
import { IDENTITY } from '../src/mat3.js';
import { expectClose, load } from './support/vectors.js';

const KINDS: CvdKind[] = ['protan', 'deutan', 'tritan'];

describe('colour vision deficiency', () => {
	it('matches the published matrices', () => {
		const vectors = load<{ vectors: { name: string; expected: number[]; tol: number }[] }>('independent_matrices.json').vectors;
		let checked = 0;
		for (const v of vectors) {
			const match = /^(machado2009|vienot1999)_(protan|deutan|tritan)_(?:severity_([\d.]+)|linear)/.exec(v.name);
			if (!match) continue;
			const model = match[1] === 'machado2009' ? 'machado' : 'vienot';
			const m = cvdMatrix(match[2] as CvdKind, Number(match[3] ?? 1), model);
			expectClose([...m[0], ...m[1], ...m[2]], v.expected, v.tol, v.name);
			checked++;
		}
		expect(checked).toBe(12);
	});

	it('is the identity at severity 0 and clamps severity', () => {
		for (const kind of KINDS) {
			for (const model of ['machado', 'vienot'] as const) {
				expect(cvdMatrix(kind, 0, model)).toEqual(IDENTITY);
				expect(cvdMatrix(kind, -1, model)).toEqual(IDENTITY);
				expect(cvdMatrix(kind, 2, model)).toEqual(cvdMatrix(kind, 1, model));
				expect(cvdMatrix(kind, NaN, model)[0][0]).toBeNaN();
			}
		}
	});

	it('interpolates between tabulated severities', () => {
		const half = cvdMatrix('protan', 0.05);
		expect(half[0][0]).toBeCloseTo((1 + 0.856167) / 2, 12);
	});

	it('simulates without clamping and corrects with clamping', () => {
		expect(simulateCvd([1, 0, 0], 'protan', 1)[2]).toBeLessThan(0);
		for (const x of correctCvd([1, 0, 0], 'protan', 1)) {
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThanOrEqual(1);
		}
	});

	it('rejects unknown names', () => {
		expect(() => cvdMatrix('nope' as never, 1)).toThrow(ColorError);
		expect(() => cvdMatrix('nope' as never, 1, 'vienot')).toThrow(ColorError);
		expect(() => cvdMatrix('protan', 1, 'brettel' as never)).toThrow(ColorError);
	});
});
