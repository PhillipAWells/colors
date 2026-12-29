import { ColorError } from './error.js';
import { IDENTITY, diagonal, inverse, matrix, mul, mulVec } from './mat3.js';
import type { Mat3, Vec3 } from './types.js';

export type AdaptationMethod = 'bradford' | 'cat02' | 'cat16' | 'von-kries' | 'xyz-scaling';

export const BRADFORD = matrix([0.8951, 0.2664, -0.1614], [-0.7502, 1.7135, 0.0367], [0.0389, -0.0685, 1.0296]);
export const CAT02 = matrix([0.7328, 0.4296, -0.1624], [-0.7036, 1.6975, 0.0061], [0.003, 0.0136, 0.9834]);
export const CAT16 = matrix([0.401288, 0.650173, -0.051461], [-0.250268, 1.204414, 0.045854], [-0.002079, 0.048952, 0.953127]);
const VON_KRIES = matrix([0.38971, 0.68898, -0.07868], [-0.22981, 1.1834, 0.04641], [0, 0, 1]);

const METHODS: ReadonlyMap<AdaptationMethod, readonly [Mat3, Mat3]> = new Map(
	(
		[
			['bradford', BRADFORD],
			['cat02', CAT02],
			['cat16', CAT16],
			['von-kries', VON_KRIES],
			['xyz-scaling', IDENTITY],
		] as const
	).map(([name, m]) => [name, [m, inverse(m)] as const]),
);

/** The matrix that adapts XYZ values from one white to another. */
export function adaptationMatrix(fromWhite: Vec3, toWhite: Vec3, method: AdaptationMethod = 'bradford'): Mat3 {
	const entry = METHODS.get(method);
	if (!entry) throw new ColorError('unknown-option', 'unknown adaptation method');
	const [m, mInverse] = entry;
	const src = mulVec(m, fromWhite);
	const dst = mulVec(m, toWhite);
	return mul(mInverse, mul(diagonal([dst[0] / src[0], dst[1] / src[1], dst[2] / src[2]]), m));
}

/** Chromatic adaptation of an XYZ colour from one reference white to another. */
export function adapt(xyz: Vec3, fromWhite: Vec3, toWhite: Vec3, method: AdaptationMethod = 'bradford'): Vec3 {
	return mulVec(adaptationMatrix(fromWhite, toWhite, method), xyz);
}
