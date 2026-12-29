import { inverse, matrix, mulVec } from '../mat3.js';
import { map3, odd, type Codec } from '../num.js';

const EXPONENT = 0.43;
const XYZ_TO_LMS = matrix([0.4002, 0.7075, -0.0807], [-0.228, 1.15, 0.0612], [0, 0, 0.9184]);
const LMS_TO_IPT = matrix([0.4, 0.4, 0.2], [4.455, -4.851, 0.396], [0.8056, 0.3572, -1.1628]);
const LMS_TO_XYZ = inverse(XYZ_TO_LMS);
const IPT_TO_LMS = inverse(LMS_TO_IPT);

const signedPow = (x: number, exponent: number): number => odd(x, (v) => v ** exponent);

export const IPT: Codec = {
	toXyz: (ipt) =>
		mulVec(
			LMS_TO_XYZ,
			map3(mulVec(IPT_TO_LMS, ipt), (v) => signedPow(v, 1 / EXPONENT)),
		),
	fromXyz: (xyz) =>
		mulVec(
			LMS_TO_IPT,
			map3(mulVec(XYZ_TO_LMS, xyz), (v) => signedPow(v, EXPONENT)),
		),
};
