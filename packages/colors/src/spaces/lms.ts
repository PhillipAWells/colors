import { BRADFORD, CAT02, CAT16 } from '../adapt.js';
import { inverse, matrix, mulVec } from '../mat3.js';
import type { Codec } from '../num.js';
import type { Mat3 } from '../types.js';

/** Hunt-Pointer-Estevez, normalised to D65. */
const HPE = matrix([0.4002, 0.7076, -0.0808], [-0.2263, 1.1653, 0.0457], [0, 0, 0.9182]);

/** Cone responses of the hub XYZ, with no white-point adaptation. */
function lms(m: Mat3): Codec {
	const back = inverse(m);
	return { toXyz: (c) => mulVec(back, c), fromXyz: (xyz) => mulVec(m, xyz) };
}

export const LMS_HPE = lms(HPE);
export const LMS_CAT02 = lms(CAT02);
export const LMS_BRADFORD = lms(BRADFORD);
export const LMS_CAT16 = lms(CAT16);
