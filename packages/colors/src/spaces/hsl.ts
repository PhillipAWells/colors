import { NAN3, anyNaN, clamp, fmax, fmin, wrapDegrees, type Codec } from '../num.js';
import { SRGB } from '../rgb/spaces.js';
import type { Vec3 } from '../types.js';

/** The hexagon hue, maximum and minimum of an RGB colour. */
export function hexagon([r, g, b]: Vec3): { readonly h: number; readonly max: number; readonly min: number } {
	const max = fmax(fmax(r, g), b);
	const min = fmin(fmin(r, g), b);
	const d = max - min;
	if (d === 0) return { h: 0, max, min };
	const sector = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: wrapDegrees(sector * 60), max, min };
}

export function rgbToHsl(rgb: Vec3): Vec3 {
	if (anyNaN(rgb)) return NAN3;
	const { h, max, min } = hexagon(rgb);
	const l = (min + max) / 2;
	const divisor = fmin(l, 1 - l);
	return [h, max === min || divisor === 0 ? 0 : (max - l) / divisor, l];
}

export function hslToRgb([hue, s, l]: Vec3): Vec3 {
	const h = wrapDegrees(hue);
	if (anyNaN([h, s, l])) return NAN3;
	const a = s * fmin(l, 1 - l);
	const channel = (n: number): number => {
		const k = (n + h / 30) % 12;
		return l - a * clamp(fmin(k - 3, 9 - k), -1, 1);
	};
	return [channel(0), channel(8), channel(4)];
}

/** A space defined by a transform of encoded sRGB. */
export const ofSrgb = (fromRgb: (rgb: Vec3) => Vec3, toRgb: (c: Vec3) => Vec3): Codec => ({
	toXyz: (c) => SRGB.encoded.toXyz(toRgb(c)),
	fromXyz: (xyz) => fromRgb(SRGB.encoded.fromXyz(xyz)),
});

export const HSL = ofSrgb(rgbToHsl, hslToRgb);
