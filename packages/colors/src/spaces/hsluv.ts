import { D65 } from '../illuminant.js';
import { ACHROMATIC_EPSILON, fromPolar, hueDegrees, toRadians, type Codec } from '../num.js';
import { SRGB } from '../rgb/spaces.js';
import type { Vec3 } from '../types.js';
import { EPSILON, KAPPA } from './lab.js';

const REF_U = (4 * D65[0]) / (D65[0] + 15 * D65[1] + 3 * D65[2]);
const REF_V = (9 * D65[1]) / (D65[0] + 15 * D65[1] + 3 * D65[2]);
const WHITE_LIGHTNESS = 99.9999999;
const BLACK_LIGHTNESS = 1e-8;

function lightnessToY(l: number): number {
	if (l <= 8) return l / KAPPA;
	const f = (l + 16) / 116;
	return f * f * f;
}

function xyzToLuv([x, y, z]: Vec3): Vec3 {
	const l = y <= EPSILON ? y * KAPPA : 116 * Math.cbrt(y) - 16;
	if (l === 0) return [0, 0, 0];
	const divider = x + 15 * y + 3 * z;
	if (divider === 0) return [l, 0, 0];
	return [l, 13 * l * ((4 * x) / divider - REF_U), 13 * l * ((9 * y) / divider - REF_V)];
}

function luvToXyz(l: number, u: number, v: number): Vec3 {
	if (l === 0) return [0, 0, 0];
	const varU = u / (13 * l) + REF_U;
	const varV = v / (13 * l) + REF_V;
	const y = lightnessToY(l);
	return [(9 * y * varU) / (4 * varV), y, (y * (12 - 3 * varU - 20 * varV)) / (4 * varV)];
}

interface Line {
	readonly slope: number;
	readonly intercept: number;
}

/** The six lines in the Luv chroma plane where an sRGB channel is 0 or 1. */
function bounds(l: number): Line[] {
	const y = lightnessToY(l);
	return SRGB.fromXyzMatrix.flatMap(([m1, m2, m3]) =>
		[0, 1].map((t) => {
			const a = y * (9 * m1 - 3 * m3);
			const c = 12 * m3 * y;
			const b = y * (4 * m2 - 20 * m3) - 4 * t;
			return { slope: -a / b, intercept: (-13 * l * (a * REF_U + b * REF_V + c)) / b };
		}),
	);
}

function maxChroma(l: number, h: number): number {
	const radians = toRadians(h);
	const sin = Math.sin(radians);
	const cos = Math.cos(radians);
	let nearest = Infinity;
	for (const line of bounds(l)) {
		const length = line.intercept / (sin - line.slope * cos);
		if (length >= 0 && length < nearest) nearest = length;
	}
	return nearest;
}

function maxSafeChroma(l: number): number {
	let nearest = Infinity;
	for (const line of bounds(l)) {
		const length = Math.abs(line.intercept) / Math.sqrt(line.slope * line.slope + 1);
		if (length < nearest) nearest = length;
	}
	return nearest;
}

type Limit = (l: number, h: number) => number;

function hsluvCodec(limit: Limit): Codec {
	return {
		toXyz: ([h, s, lightness]) => {
			const l = lightness * 100;
			const c = l > WHITE_LIGHTNESS || l < BLACK_LIGHTNESS || s === 0 ? 0 : s * limit(l, h);
			return luvToXyz(l, ...fromPolar(c, h));
		},
		fromXyz: (xyz) => {
			const [l, u, v] = xyzToLuv(xyz);
			const c = Math.hypot(u, v);
			const h = c < ACHROMATIC_EPSILON ? 0 : hueDegrees(u, v);
			const s = c < ACHROMATIC_EPSILON || l > WHITE_LIGHTNESS || l < BLACK_LIGHTNESS ? 0 : c / limit(l, h);
			return [h, s, l / 100];
		},
	};
}

export const HSLUV = hsluvCodec(maxChroma);
export const HPLUV = hsluvCodec((l) => maxSafeChroma(l));
