import type { Vec3 } from './types.js';

/** A chroma or saturation below this is achromatic. */
export const ACHROMATIC_EPSILON = 1e-9;

const DEGREES_PER_RADIAN = 180 / Math.PI;
const RADIANS_PER_DEGREE = Math.PI / 180;

export const toDegrees = (radians: number): number => radians * DEGREES_PER_RADIAN;
export const toRadians = (degrees: number): number => degrees * RADIANS_PER_DEGREE;

/** A hue in `[0, 360)`; never `-0` or `360`. A non-finite hue gives `NaN`. */
export function wrapDegrees(degrees: number): number {
	let wrapped = degrees % 360;
	if (wrapped < 0) wrapped += 360;
	// Adding 0 turns -0 into 0.
	return wrapped >= 360 ? 0 : wrapped + 0;
}

export const hueDegrees = (a: number, b: number): number => wrapDegrees(toDegrees(Math.atan2(b, a)));

export const lerp = (a: number, b: number, t: number): number => a * (1 - t) + b * t;

/** Applies `f` as an odd function. */
export const odd = (x: number, f: (v: number) => number): number => (x < 0 ? -f(-x) : f(x));

/** The larger value, ignoring `NaN` (unlike `Math.max`). */
export function fmax(a: number, b: number): number {
	if (Number.isNaN(a)) return b;
	return b > a ? b : a;
}

/** The smaller value, ignoring `NaN` (unlike `Math.min`). */
export function fmin(a: number, b: number): number {
	if (Number.isNaN(a)) return b;
	return b < a ? b : a;
}

/** Keeps `NaN`. */
export const clamp = (x: number, min: number, max: number): number => (x < min ? min : x > max ? max : x);

export const nonNegative = (x: number): number => (x < 0 ? 0 : x);

/** Rounds half away from zero (unlike `Math.round` for negative values). */
export const roundHalfAway = (x: number): number => Math.sign(x) * Math.round(Math.abs(x));

export const map3 = (v: Vec3, f: (x: number) => number): Vec3 => [f(v[0]), f(v[1]), f(v[2])];

export const anyNaN = (v: Vec3): boolean => Number.isNaN(v[0]) || Number.isNaN(v[1]) || Number.isNaN(v[2]);

export const NAN3: Vec3 = Object.freeze<Vec3>([NaN, NaN, NaN]);

export interface Polar {
	readonly chroma: number;
	readonly hue: number;
}

/** Chroma and hue of a pair of opponent axes; both are exactly 0 when achromatic. */
export function toPolar(a: number, b: number): Polar {
	const chroma = Math.hypot(a, b);
	return chroma < ACHROMATIC_EPSILON ? { chroma: 0, hue: 0 } : { chroma, hue: hueDegrees(a, b) };
}

export function fromPolar(chroma: number, hue: number): [number, number] {
	const radians = toRadians(hue);
	return [chroma * Math.cos(radians), chroma * Math.sin(radians)];
}

/** The conversion of one space to and from the XYZ hub (D65, `Y = 1` for white). */
export interface Codec<T = Vec3> {
	toXyz(components: T): Vec3;
	fromXyz(xyz: Vec3): T;
}
