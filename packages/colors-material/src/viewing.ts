import { WHITE_POINTS, type Vec3 } from '@pawells/colors';
import { viewingError } from './error.js';
import { lerp } from './num.js';
import { yFromLstar } from './tone.js';

/** The D65 white of the CAM16 and HCT computations, with `Y = 100`. */
export const WHITE_POINT_D65: Vec3 = Object.freeze<Vec3>([95.047, 100, 108.883]);

export interface ViewingConditionsOptions {
	/** XYZ with `Y = 100`. */
	readonly whitePoint?: Vec3;
	/** cd/m2. */
	readonly adaptingLuminance?: number;
	/** L* of the background, in `(0, 100]`. */
	readonly backgroundLstar?: number;
	/** 0 is dark, 1 dim, 2 average. */
	readonly surround?: number;
	readonly discountingIlluminant?: boolean;
}

/** The inputs of a viewing environment and the CAM16 constants derived from them. */
export interface ViewingConditions extends Required<ViewingConditionsOptions> {
	readonly n: number;
	readonly aw: number;
	readonly nbb: number;
	readonly ncb: number;
	readonly c: number;
	readonly nc: number;
	readonly rgbD: Vec3;
	readonly fl: number;
	readonly flRoot: number;
	readonly z: number;
	readonly alphaFactor: number;
}

function derive(options: Required<ViewingConditionsOptions>): ViewingConditions {
	const { whitePoint, adaptingLuminance, backgroundLstar, surround, discountingIlluminant } = options;
	const [x, y, zW] = whitePoint;
	const rW = x * 0.401288 + y * 0.650173 + zW * -0.051461;
	const gW = x * -0.250268 + y * 1.204414 + zW * 0.045854;
	const bW = x * -0.002079 + y * 0.048952 + zW * 0.953127;
	const f = 0.8 + surround / 10;
	const c = f >= 0.9 ? lerp(0.59, 0.69, (f - 0.9) * 10) : lerp(0.525, 0.59, (f - 0.8) * 10);
	const degree = discountingIlluminant ? 1 : f * (1 - (1 / 3.6) * Math.exp((-adaptingLuminance - 42) / 92));
	const d = degree < 0 ? 0 : degree > 1 ? 1 : degree;
	const rgbD = Object.freeze<Vec3>([d * (100 / rW) + 1 - d, d * (100 / gW) + 1 - d, d * (100 / bW) + 1 - d]);
	const k = 1 / (5 * adaptingLuminance + 1);
	const k4 = k * k * k * k;
	const k4F = 1 - k4;
	const fl = k4 * adaptingLuminance + 0.1 * k4F * k4F * Math.cbrt(5 * adaptingLuminance);
	const n = yFromLstar(backgroundLstar) / y;
	const z = 1.48 + Math.sqrt(n);
	const nbb = 0.725 / n ** 0.2;
	const adapted = (scale: number, white: number): number => {
		const factor = ((fl * scale * white) / 100) ** 0.42;
		return (400 * factor) / (factor + 27.13);
	};
	const aw = (2 * adapted(rgbD[0], rW) + adapted(rgbD[1], gW) + 0.05 * adapted(rgbD[2], bW)) * nbb;
	return Object.freeze({
		whitePoint: Object.freeze<Vec3>([x, y, zW]),
		adaptingLuminance,
		backgroundLstar,
		surround,
		discountingIlluminant,
		n,
		aw,
		nbb,
		ncb: nbb,
		c,
		nc: f,
		rgbD,
		fl,
		flRoot: fl ** 0.25,
		z,
		alphaFactor: (1.64 - 0.29 ** n) ** 0.73,
	});
}

/** The sRGB-like default environment used by HCT. */
export const DEFAULT_VIEWING_CONDITIONS: ViewingConditions = derive({
	whitePoint: WHITE_POINT_D65,
	adaptingLuminance: ((200 / Math.PI) * yFromLstar(50)) / 100,
	backgroundLstar: 50,
	surround: 2,
	discountingIlluminant: false,
});

/** Custom viewing conditions; omitted options take the default values. */
export function createViewingConditions(options: ViewingConditionsOptions = {}): ViewingConditions {
	const merged = {
		whitePoint: options.whitePoint ?? DEFAULT_VIEWING_CONDITIONS.whitePoint,
		adaptingLuminance: options.adaptingLuminance ?? DEFAULT_VIEWING_CONDITIONS.adaptingLuminance,
		backgroundLstar: options.backgroundLstar ?? DEFAULT_VIEWING_CONDITIONS.backgroundLstar,
		surround: options.surround ?? DEFAULT_VIEWING_CONDITIONS.surround,
		discountingIlluminant: options.discountingIlluminant ?? DEFAULT_VIEWING_CONDITIONS.discountingIlluminant,
	};
	const { whitePoint, adaptingLuminance, backgroundLstar, surround } = merged;
	if (whitePoint.length !== 3 || !whitePoint.every((v) => Number.isFinite(v) && v > 0)) {
		throw viewingError('white point must be finite with positive components');
	}
	if (!(Number.isFinite(adaptingLuminance) && adaptingLuminance > 0)) {
		throw viewingError('adapting luminance must be finite and positive');
	}
	if (!(backgroundLstar > 0 && backgroundLstar <= 100)) throw viewingError('background lightness must be in (0, 100]');
	if (!Number.isFinite(surround)) throw viewingError('surround must be finite');
	return derive(merged);
}

const HUB_WHITE = WHITE_POINTS[2].D65;

/** Scales an XYZ hub colour (D65, `Y = 1`) to the `Y = 100` white of the CAM16 computations. */
export const viewingXyzFromHub = ([x, y, z]: Vec3): Vec3 => [
	x * (WHITE_POINT_D65[0] / HUB_WHITE[0]),
	y * 100,
	z * (WHITE_POINT_D65[2] / HUB_WHITE[2]),
];

/** The inverse of `viewingXyzFromHub`. */
export const viewingXyzToHub = ([x, y, z]: Vec3): Vec3 => [
	x * (HUB_WHITE[0] / WHITE_POINT_D65[0]),
	y / 100,
	z * (HUB_WHITE[2] / WHITE_POINT_D65[2]),
];
