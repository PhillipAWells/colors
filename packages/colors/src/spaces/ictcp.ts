import { inverse, matrix, mulVec } from '../mat3.js';
import { map3, type Codec } from '../num.js';
import { REC2020 } from '../rgb/spaces.js';
import type { Vec3 } from '../types.js';
import { REFERENCE_WHITE_LUMINANCE, pqDecode, pqEncode } from './pq.js';

const RGB_TO_LMS = matrix(
	[1688 / 4096, 2146 / 4096, 262 / 4096],
	[683 / 4096, 2951 / 4096, 462 / 4096],
	[99 / 4096, 309 / 4096, 3688 / 4096],
);
const LMS_TO_ICTCP = matrix(
	[2048 / 4096, 2048 / 4096, 0],
	[6610 / 4096, -13613 / 4096, 7003 / 4096],
	[17933 / 4096, -17390 / 4096, -543 / 4096],
);
const LMS_TO_RGB = inverse(RGB_TO_LMS);
const ICTCP_TO_LMS = inverse(LMS_TO_ICTCP);

/** From linear Rec.2020 RGB in cd/m2. */
export const fromLinearRec2020 = (rgb: Vec3): Vec3 => mulVec(LMS_TO_ICTCP, map3(mulVec(RGB_TO_LMS, rgb), pqEncode));

export const toLinearRec2020 = (ictcp: Vec3): Vec3 => mulVec(LMS_TO_RGB, map3(mulVec(ICTCP_TO_LMS, ictcp), pqDecode));

export const ICTCP: Codec = {
	toXyz: (c) => map3(mulVec(REC2020.toXyzMatrix, toLinearRec2020(c)), (v) => v / REFERENCE_WHITE_LUMINANCE),
	fromXyz: (xyz) =>
		fromLinearRec2020(
			mulVec(
				REC2020.fromXyzMatrix,
				map3(xyz, (v) => v * REFERENCE_WHITE_LUMINANCE),
			),
		),
};
