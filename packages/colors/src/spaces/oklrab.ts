import type { Codec } from '../num.js';
import type { Vec3 } from '../types.js';
import { toe, toeInverse } from './ok-common.js';
import { OKLAB } from './oklab.js';

export const oklabToOklrab = ([l, a, b]: Vec3): Vec3 => [toe(l), a, b];

export const oklrabToOklab = ([lr, a, b]: Vec3): Vec3 => [toeInverse(lr), a, b];

export const OKLRAB: Codec = {
	toXyz: (c) => OKLAB.toXyz(oklrabToOklab(c)),
	fromXyz: (xyz) => oklabToOklrab(OKLAB.fromXyz(xyz)),
};
