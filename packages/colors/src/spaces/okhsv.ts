import { ACHROMATIC_EPSILON, NAN3, fmax, hueDegrees, type Codec } from '../num.js';
import { SRGB } from '../rgb/spaces.js';
import type { Vec3 } from '../types.js';
import {
	findCusp,
	gamutOklabToLinearSrgb,
	hueDirection,
	linearSrgbToOklab,
	oklabToLinearSrgb,
	toSt,
	toe,
	toeInverse,
} from './ok-common.js';

const S0 = 0.5;

/** The factor that scales the gamut triangle so that its top touches the sRGB boundary. */
function topScale(lvt: number, a: number, b: number): number {
	const [r, g, bl] = gamutOklabToLinearSrgb(lvt, a, b);
	return Math.cbrt(1 / fmax(fmax(r, g), fmax(bl, 0)));
}

function fromLinearSrgb(rgb: Vec3): Vec3 {
	const [labL, a, b] = linearSrgbToOklab(rgb);
	const c = Math.hypot(a, b);
	if (c < ACHROMATIC_EPSILON) return [0, 0, toe(labL)];
	const a1 = a / c;
	const b1 = b / c;
	const st = toSt(findCusp(a1, b1));
	const k = 1 - S0 / st.s;
	const t = st.t / (c + labL * st.t);
	const lv = t * labL;
	const cv = t * c;
	const lvt = toeInverse(lv);
	const cvt = (cv * lvt) / lv;
	const scale = topScale(lvt, a1 * cvt, b1 * cvt);
	const v = toe(labL / scale) / lv;
	const s = ((S0 + st.t) * cv) / (st.t * S0 + st.t * k * cv);
	return [hueDegrees(a, b), s, v];
}

function toLinearSrgb([h, s, v]: Vec3): Vec3 {
	if (Number.isNaN(h) || Number.isNaN(s)) return NAN3;
	if (v === 0) return [0, 0, 0];
	const [a, b] = hueDirection(h);
	const st = toSt(findCusp(a, b));
	const k = 1 - S0 / st.s;
	const lv = 1 - (s * S0) / (S0 + st.t - st.t * k * s);
	const cv = (s * st.t * S0) / (S0 + st.t - st.t * k * s);
	const lightness = v * lv;
	const lvt = toeInverse(lv);
	const cvt = (cv * lvt) / lv;
	const labL = toeInverse(lightness);
	const c = (v * cv * labL) / lightness;
	const scale = topScale(lvt, a * cvt, b * cvt);
	return oklabToLinearSrgb([labL * scale, c * scale * a, c * scale * b]);
}

export const okhsvToOkhwb = ([h, s, v]: Vec3): Vec3 => [h, (1 - s) * v, 1 - v];

export const okhwbToOkhsv = ([h, w, b]: Vec3): Vec3 => {
	const v = 1 - b;
	return [h, v === 0 ? 0 : 1 - w / v, v];
};

export const OKHSV: Codec = {
	toXyz: (c) => SRGB.linear.toXyz(toLinearSrgb(c)),
	fromXyz: (xyz) => fromLinearSrgb(SRGB.linear.fromXyz(xyz)),
};
