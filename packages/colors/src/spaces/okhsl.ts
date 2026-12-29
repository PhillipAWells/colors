import { ACHROMATIC_EPSILON, NAN3, hueDegrees, type Codec } from '../num.js';
import { SRGB } from '../rgb/spaces.js';
import type { Vec3 } from '../types.js';
import { getCs, hueDirection, linearSrgbToOklab, oklabToLinearSrgb, toe, toeInverse } from './ok-common.js';

const MID = 0.8;
const MID_INVERSE = 1.25;

function fromLinearSrgb(rgb: Vec3): Vec3 {
	const [labL, a, b] = linearSrgbToOklab(rgb);
	const c = Math.hypot(a, b);
	const l = toe(labL);
	if (c < ACHROMATIC_EPSILON) return [0, 0, l];
	const h = hueDegrees(a, b);
	const { c0, cMid, cMax } = getCs(labL, a / c, b / c);
	let s: number;
	if (c < cMid) {
		const k1 = MID * c0;
		const k2 = 1 - k1 / cMid;
		s = (c / (k1 + k2 * c)) * MID;
	} else {
		const k0 = cMid;
		const k1 = ((1 - MID) * cMid * cMid * MID_INVERSE * MID_INVERSE) / c0;
		const k2 = 1 - k1 / (cMax - cMid);
		s = MID + (1 - MID) * ((c - k0) / (k1 + k2 * (c - k0)));
	}
	return [h, s, l];
}

function toLinearSrgb([h, s, l]: Vec3): Vec3 {
	if (Number.isNaN(h) || Number.isNaN(s)) return NAN3;
	if (l === 1) return [1, 1, 1];
	if (l === 0) return [0, 0, 0];
	const labL = toeInverse(l);
	if (s === 0) return oklabToLinearSrgb([labL, 0, 0]);
	const [a, b] = hueDirection(h);
	const { c0, cMid, cMax } = getCs(labL, a, b);
	let c: number;
	if (s < MID) {
		const t = MID_INVERSE * s;
		const k1 = MID * c0;
		const k2 = 1 - k1 / cMid;
		c = (t * k1) / (1 - k2 * t);
	} else {
		const t = (s - MID) / (1 - MID);
		const k1 = ((1 - MID) * cMid * cMid * MID_INVERSE * MID_INVERSE) / c0;
		const k2 = 1 - k1 / (cMax - cMid);
		c = cMid + (t * k1) / (1 - k2 * t);
	}
	return oklabToLinearSrgb([labL, c * a, c * b]);
}

export const OKHSL: Codec = {
	toXyz: (c) => SRGB.linear.toXyz(toLinearSrgb(c)),
	fromXyz: (xyz) => fromLinearSrgb(SRGB.linear.fromXyz(xyz)),
};
