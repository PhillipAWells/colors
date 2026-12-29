import { describe, expect, it } from 'vitest';
import { toXyz } from '../src/convert.js';
import { parseColor } from '../src/css/parse.js';
import { ColorError } from '../src/error.js';
import { gamutMap, inGamut } from '../src/gamut.js';
import type { RgbSpaceName, Vec3 } from '../src/types.js';
import { expectClose, load } from './support/vectors.js';

interface Example {
	name: string;
	input: string;
	target_gamut: RgbSpaceName;
	expected: number[];
	tol: number;
	expected_published?: number[];
	tol_published?: number;
}

/** The examples write Oklch components as plain numbers, which the parser accepts. */
const xyzOf = (text: string): Vec3 => parseColor(text).xyz as Vec3;

describe('gamut', () => {
	it('matches the CSS Color 4 mapping examples', () => {
		const { gamut_mapping_vectors: examples } = load<{ gamut_mapping_vectors: Example[] }>('css_color4_examples.json');
		expect(examples.length).toBe(6);
		for (const v of examples) {
			const got = gamutMap(xyzOf(v.input), v.target_gamut);
			expectClose(got, v.expected, v.tol, v.name);
			if (v.expected_published) expectClose(got, v.expected_published, v.tol_published as number, v.name);
		}
	});

	it('tells nested gamuts apart and never contains NaN', () => {
		const green = toXyz([0, 1, 0], 'display-p3');
		expect(inGamut(green, 'display-p3')).toBe(true);
		expect(inGamut(green, 'srgb')).toBe(false);
		expect(inGamut([NaN, 0, 0], 'srgb')).toBe(false);
		expect(inGamut(green, 'srgb', 1)).toBe(true);
	});

	it('maps every point of a grid into the gamut', () => {
		for (const l of [-0.1, 0, 0.3, 0.7, 1, 1.2]) {
			for (const h of [0, 90, 200, 300]) {
				for (const strategy of ['clip', 'oklch-chroma'] as const) {
					const mapped = gamutMap(toXyz([l, 0.5, h], 'oklch'), 'srgb', strategy);
					expect(
						mapped.every((x) => x >= 0 && x <= 1),
						`${l} ${h} ${strategy}`,
					).toBe(true);
				}
			}
		}
	});

	it('leaves in-gamut colours unchanged and does not map non-finite ones', () => {
		expectClose(gamutMap(toXyz([0.2, 0.4, 0.7], 'srgb'), 'srgb'), [0.2, 0.4, 0.7], 1e-12);
		expect(gamutMap([NaN, 0, 0], 'srgb')[0]).toBeNaN();
		expect(() => gamutMap([0, 0, 0], 'nope' as never)).toThrow(ColorError);
		expect(() => gamutMap([0, 0, 0], 'srgb', 'nope' as never)).toThrow(ColorError);
	});
});
