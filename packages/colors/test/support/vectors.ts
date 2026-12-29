import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { adapt } from '../../src/adapt.js';
import { convert, fromXyz, SPACES, toXyz } from '../../src/convert.js';
import { D50, D65 } from '../../src/illuminant.js';
import type { SpaceName, Vec3 } from '../../src/types.js';

const ROOT = new URL('../../../../testdata/vectors/', import.meta.url);

export interface Vector {
	name: string;
	from: string;
	to: string;
	input: number[];
	expected: number[];
	tol: number;
	source: string;
	params?: Record<string, unknown>;
	srgb_variant?: string;
	hue_variant?: string;
	hue_unconstrained?: boolean;
}

/** A vector file; the strings `NaN`, `Infinity` and `-Infinity` inside number lists are decoded. */
export function load<T = { vectors: Vector[] }>(file: string): T {
	const text = readFileSync(new URL(file, ROOT), 'utf8');
	return JSON.parse(text, (_key, value: unknown) =>
		value === 'NaN' ? NaN : value === 'Infinity' ? Infinity : value === '-Infinity' ? -Infinity : value,
	) as T;
}

/** Compares numbers within `tol`; the component at `hue` on the shortest arc. */
export function expectClose(actual: readonly number[], expected: readonly number[], tol: number, label = '', hue = -1): void {
	expect(actual.length, label).toBe(expected.length);
	actual.forEach((value, i) => {
		const wanted = expected[i] as number;
		if (Object.is(value, wanted) || value === wanted) return;
		if (Number.isNaN(wanted)) {
			expect(value, label).toBeNaN();
			return;
		}
		let difference = Math.abs(value - wanted);
		if (i === hue) difference = Math.min(difference % 360, 360 - (difference % 360));
		expect(difference, `${label} component ${i}: ${value} against ${wanted}`).toBeLessThanOrEqual(tol);
	});
}

export const hueIndex = (space: SpaceName): number => SPACES.get(space)?.components.findIndex((c) => c.kind === 'hue') ?? -1;

/**
 * Runs every vector of a `spaces_*.json` file through the XYZ hub and returns the number compared.
 * `xyz-d50` is not a space of the library and is reached by Bradford adaptation. The `-table-white`
 * variants use another D65 white and are not reproduced.
 */
export function checkSpaceFile(file: string, floor = (_space: string): number => 0): number {
	const vectors = load(file).vectors.filter((v) => !v.to.endsWith('-table-white'));
	let compared = 0;
	for (const v of vectors) {
		const to = (v.to === 'xyz-d65' ? 'xyz' : v.to) as SpaceName;
		const from = (v.from === 'xyz-d65' ? 'xyz' : v.from) as SpaceName;
		const input = v.input as unknown as Vec3;
		let got: Vec3;
		if (v.to === 'xyz-d50') got = adapt(toXyz(input, from as 'xyz'), D65, D50);
		else if (v.from === 'xyz-d50') got = fromXyz(adapt(input, D50, D65), to as 'xyz');
		else got = convert(input, from as 'xyz', to as 'xyz');
		const tol = Math.max(v.tol, floor(v.from), floor(v.to));
		expectClose(got, v.expected, tol, v.name, hueIndex(to));
		expect(got.some((x) => Object.is(x, -0) && hueIndex(to) >= 0 && x === got[hueIndex(to)])).toBe(false);
		compared++;
	}
	return compared;
}
