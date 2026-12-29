const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;

export const lerp = (a: number, b: number, t: number): number => a * (1 - t) + b * t;

/** `x` or 0 when negative; `NaN` stays `NaN`. */
export const nonNegative = (x: number): number => (x < 0 ? 0 : x);

/** -1, 0 or 1; 1 for `NaN`. */
export const signum = (x: number): number => (x < 0 ? -1 : x === 0 ? 0 : 1);

/** Wraps into `[0, 360)`; never `-0` or 360. A non-finite input gives `NaN`. */
export function wrapDegrees(degrees: number): number {
	const wrapped = degrees % 360;
	const positive = wrapped < 0 ? wrapped + 360 : wrapped;
	return positive >= 360 || positive === 0 ? 0 : positive;
}

/** The CIE L* companding function. */
export const labF = (t: number): number => (t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116);

export function labFInverse(f: number): number {
	const cube = f * f * f;
	return cube > EPSILON ? cube : (116 * f - 16) / KAPPA;
}
