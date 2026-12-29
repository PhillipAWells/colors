import { inverse, matrix, mulVec } from '../mat3.js';
import { map3, type Codec } from '../num.js';
import type { Vec3 } from '../types.js';
import { polar } from './lab.js';
import { M1, M2, PEAK_LUMINANCE, REFERENCE_WHITE_LUMINANCE, curve, curveInverse } from './pq.js';

const B = 1.15;
const G = 0.66;
const D = -0.56;
const D0 = 1.6295499532821565e-11;
const N = M1;
const P = 1.7 * M2;
const XYZ_TO_LMS = matrix([0.41478972, 0.579999, 0.014648], [-0.20151, 1.120649, 0.0531008], [-0.0166008, 0.2648, 0.6684799]);
const LMS_TO_IZAZBZ = matrix([0.5, 0.5, 0], [3.524, -4.066708, 0.542708], [0.199076, 1.096799, -1.295875]);
const LMS_TO_XYZ = inverse(XYZ_TO_LMS);
const IZAZBZ_TO_LMS = inverse(LMS_TO_IZAZBZ);

export function fromAbsoluteXyz([x, y, z]: Vec3): Vec3 {
	const adapted: Vec3 = [B * x - (B - 1) * z, G * y - (G - 1) * x, z];
	const lms = map3(mulVec(XYZ_TO_LMS, adapted), (v) => curve(v / PEAK_LUMINANCE, N, P));
	const [iz, az, bz] = mulVec(LMS_TO_IZAZBZ, lms);
	return [((1 + D) * iz) / (1 + D * iz) - D0, az, bz];
}

export function toAbsoluteXyz([jz, az, bz]: Vec3): Vec3 {
	const shifted = jz + D0;
	const iz = shifted / (1 + D - D * shifted);
	const lms = map3(mulVec(IZAZBZ_TO_LMS, [iz, az, bz]), (v) => curveInverse(v, N, P) * PEAK_LUMINANCE);
	const [xp, yp, z] = mulVec(LMS_TO_XYZ, lms);
	const x = (xp + (B - 1) * z) / B;
	return [x, (yp + (G - 1) * x) / G, z];
}

export const JZAZBZ: Codec = {
	toXyz: (c) => map3(toAbsoluteXyz(c), (v) => v / REFERENCE_WHITE_LUMINANCE),
	fromXyz: (xyz) => fromAbsoluteXyz(map3(xyz, (v) => v * REFERENCE_WHITE_LUMINANCE)),
};

export const JZCZHZ = polar(JZAZBZ);
