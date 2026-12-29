import { describe, expect, it } from 'vitest';
import { adapt, adaptationMatrix, BRADFORD, CAT02, CAT16 } from '../src/adapt.js';
import { ColorError } from '../src/error.js';
import { WHITE_POINTS } from '../src/illuminant.js';
import { diagonal, inverse, mul, mulVec } from '../src/mat3.js';
import { fmax, fmin, roundHalfAway, wrapDegrees } from '../src/num.js';
import { fromRgb8, toRgb8 } from '../src/rgb/rgb8.js';
import { ACES2065_1, ACESCG, A98_RGB, DISPLAY_P3, PROPHOTO_RGB, REC2020, REC709, rgbToXyzMatrix, SRGB } from '../src/rgb/spaces.js';
import { srgbDecode, srgbEncode } from '../src/rgb/transfer.js';
import { EPSILON, KAPPA, KAPPA_EPSILON } from '../src/spaces/lab.js';
import type { Mat3, Vec3 } from '../src/types.js';
import { expectClose, load } from './support/vectors.js';

const flat = (m: Mat3): number[] => [...m[0], ...m[1], ...m[2]];

interface MatrixVector {
	name: string;
	expected: number[];
	tol: number;
	input?: { src_white_xy?: [number, number]; dst_white_xy?: [number, number] };
}

const matrices = new Map(load<{ vectors: MatrixVector[] }>('independent_matrices.json').vectors.map((v) => [v.name, v]));

function check(name: string, actual: number[]): void {
	const v = matrices.get(name);
	expect(v, name).toBeDefined();
	if (v) expectClose(actual, v.expected, Math.max(v.tol, 1e-12), name);
}

const xyz = ([x, y]: [number, number]): Vec3 => [x / y, 1, (1 - x - y) / y];

describe('constant matrices', () => {
	it('derives the RGB matrices of the standards', () => {
		const d65 = WHITE_POINTS[2].D65;
		check('srgb_rgb_to_xyz_own_white', flat(SRGB.toXyzMatrix));
		check('srgb_xyz_to_rgb_own_white', flat(SRGB.fromXyzMatrix));
		check('display_p3_rgb_to_xyz_own_white', flat(DISPLAY_P3.toXyzMatrix));
		check('adobe_rgb_rgb_to_xyz_own_white', flat(A98_RGB.toXyzMatrix));
		check('rec709_rgb_to_xyz_own_white', flat(REC709.toXyzMatrix));
		check('rec2020_rgb_to_xyz_own_white', flat(REC2020.toXyzMatrix));
		check('rec2020_xyz_to_rgb_own_white', flat(REC2020.fromXyzMatrix));
		// ProPhoto uses the CSS Color 4 literal matrix, which differs from the derived one in the sixth decimal.
		expectClose(flat(PROPHOTO_RGB.toXyzMatrix), matrices.get('prophoto_rgb_to_xyz_d65_bradford')?.expected ?? [], 1e-5);
		check('acescg_rgb_to_xyz_d65_bradford', flat(ACESCG.toXyzMatrix));
		check('aces2065_1_rgb_to_xyz_d65_bradford', flat(ACES2065_1.toXyzMatrix));
		check('linear_srgb_to_linear_display_p3', flat(mul(DISPLAY_P3.fromXyzMatrix, SRGB.toXyzMatrix)));
		const srgb = rgbToXyzMatrix(
			[
				[0.64, 0.33],
				[0.3, 0.6],
				[0.15, 0.06],
			],
			d65,
		);
		check('srgb_rgb_to_xyz_iec_rounded', flat(srgb));
	});

	it('has the published adaptation matrices', () => {
		check('cat_bradford_ma', flat(BRADFORD));
		check('cat_cat02_ma', flat(CAT02));
		check('cat_cat16_ma', flat(CAT16));
		check('cat_bradford_ma_inverse', flat(inverse(BRADFORD)));
		const cases = [
			['bradford_D65_to_D50', 'bradford'],
			['bradford_D50_to_D65', 'bradford'],
			['cat02_D65_to_D50', 'cat02'],
			['cat16_D65_to_D50', 'cat16'],
		] as const;
		for (const [key, method] of cases) {
			const input = matrices.get(`adapt_${key}_xywhites`)?.input;
			if (!input?.src_white_xy || !input.dst_white_xy) throw new Error(key);
			check(`adapt_${key}_xywhites`, flat(adaptationMatrix(xyz(input.src_white_xy), xyz(input.dst_white_xy), method)));
		}
	});

	it('uses the equal-energy Hunt-Pointer-Estevez matrix for von Kries', () => {
		const { D65, D50 } = WHITE_POINTS[2];
		const m = matrices.get('lms_hpe_equal_energy')?.expected as number[];
		const hpe: Mat3 = [m.slice(0, 3), m.slice(3, 6), m.slice(6, 9)] as unknown as Mat3;
		const [src, dst] = [mulVec(hpe, D65), mulVec(hpe, D50)];
		const scale = diagonal([dst[0] / src[0], dst[1] / src[1], dst[2] / src[2]]);
		expectClose(flat(adaptationMatrix(D65, D50, 'von-kries')), flat(mul(inverse(hpe), mul(scale, hpe))), 1e-14);
	});

	it('adapts a white to the other white', () => {
		const { D65, D50 } = WHITE_POINTS[2];
		for (const method of ['bradford', 'cat02', 'cat16', 'von-kries', 'xyz-scaling'] as const) {
			expectClose(adapt(D65, D65, D50, method), D50, 1e-12);
		}
		expect(() => adapt(D65, D65, D50, 'nope' as never)).toThrow(ColorError);
	});

	it('refuses a singular matrix', () => {
		expect(() =>
			inverse([
				[1, 0, 0],
				[1, 0, 0],
				[0, 0, 1],
			]),
		).toThrow(RangeError);
	});
});

describe('numerics', () => {
	it('rounds half away from zero', () => {
		expect([roundHalfAway(2.5), roundHalfAway(-2.5), roundHalfAway(0.49999999999999994)]).toEqual([3, -3, 0]);
	});

	it('wraps hues into [0, 360) without -0', () => {
		expect([wrapDegrees(-30), wrapDegrees(360), wrapDegrees(720), wrapDegrees(-1e-20)]).toEqual([330, 0, 0, 0]);
		expect(Object.is(wrapDegrees(-0), 0)).toBe(true);
		expect(Object.is(wrapDegrees(-360), 0)).toBe(true);
		expect(wrapDegrees(Infinity)).toBeNaN();
	});

	it('drops NaN in fmin and fmax', () => {
		expect([fmax(NaN, 1), fmax(1, NaN), fmin(NaN, 1), fmin(1, NaN)]).toEqual([1, 1, 1, 1]);
	});

	it('uses the exact CIE constants', () => {
		expect(EPSILON).toBe(216 / 24389);
		expect(KAPPA).toBe(24389 / 27);
		expect(KAPPA * EPSILON).toBeCloseTo(KAPPA_EPSILON, 12);
	});

	it('quantises to 8 bits', () => {
		expect(toRgb8([-1, 0.5, 2])).toEqual([0, 128, 255]);
		expect(toRgb8([NaN, 0, 1])).toEqual([0, 0, 255]);
		expect(toRgb8(fromRgb8([1, 2, 3]))).toEqual([1, 2, 3]);
	});

	it('extends the sRGB curve as an odd function', () => {
		for (const x of [0, 0.002, 0.2, 1, 1.5]) {
			expect(srgbDecode(srgbEncode(x))).toBeCloseTo(x, 12);
			expect(srgbEncode(-x)).toBeCloseTo(-srgbEncode(x), 15);
		}
	});
});
