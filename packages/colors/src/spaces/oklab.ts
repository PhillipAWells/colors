import { mulVec } from '../mat3.js';
import { map3, type Codec } from '../num.js';
import { LMS_TO_OKLAB, LMS_TO_XYZ, OKLAB_TO_LMS, XYZ_TO_LMS } from './ok-common.js';

export const OKLAB: Codec = {
	toXyz: (lab) =>
		mulVec(
			LMS_TO_XYZ,
			map3(mulVec(OKLAB_TO_LMS, lab), (x) => x * x * x),
		),
	fromXyz: (xyz) => mulVec(LMS_TO_OKLAB, map3(mulVec(XYZ_TO_LMS, xyz), Math.cbrt)),
};
