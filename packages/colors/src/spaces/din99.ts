import { toRadians, type Codec } from '../num.js';
import type { Vec3 } from '../types.js';
import { LAB_D65 } from './lab.js';

const ROTATION = toRadians(26);
const SIN = Math.sin(ROTATION);
const COS = Math.cos(ROTATION);
const L_SCALE = 303.67;
const L_COEFFICIENT = 0.0039;
const F_SCALE = 0.83;
const CHROMA_COEFFICIENT = 0.075;
const CHROMA_DIVISOR = 0.0435;

export function labToDin99o([l, a, b]: Vec3): Vec3 {
	const e = a * COS + b * SIN;
	const f = F_SCALE * (b * COS - a * SIN);
	const chroma = Math.log(1 + CHROMA_COEFFICIENT * Math.hypot(e, f)) / CHROMA_DIVISOR;
	const hue = Math.atan2(f, e) + ROTATION;
	return [L_SCALE * Math.log(1 + L_COEFFICIENT * l), chroma * Math.cos(hue), chroma * Math.sin(hue)];
}

export function din99oToLab([l, a, b]: Vec3): Vec3 {
	const g = (Math.exp(CHROMA_DIVISOR * Math.hypot(a, b)) - 1) / CHROMA_COEFFICIENT;
	const hue = Math.atan2(b, a) - ROTATION;
	const e = g * Math.cos(hue);
	const f = (g * Math.sin(hue)) / F_SCALE;
	return [(Math.exp(l / L_SCALE) - 1) / L_COEFFICIENT, e * COS - f * SIN, e * SIN + f * COS];
}

export const DIN99O_D65: Codec = {
	toXyz: (c) => LAB_D65.toXyz(din99oToLab(c)),
	fromXyz: (xyz) => labToDin99o(LAB_D65.fromXyz(xyz)),
};
