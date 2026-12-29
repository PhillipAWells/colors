import { fmax, map3, type Codec } from '../num.js';
import { SRGB } from '../rgb/spaces.js';
import type { Vec3, Vec4 } from '../types.js';
import { ofSrgb } from './hsl.js';

export const complement = (c: Vec3): Vec3 => map3(c, (x) => 1 - x);

export const CMY = ofSrgb(complement, complement);

export function rgbToCmyk([r, g, b]: Vec3): Vec4 {
	if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [NaN, NaN, NaN, NaN];
	const k = 1 - fmax(fmax(r, g), b);
	const divisor = 1 - k;
	if (divisor === 0) return [0, 0, 0, k];
	return [(1 - r - k) / divisor, (1 - g - k) / divisor, (1 - b - k) / divisor, k];
}

export const cmykToRgb = ([c, m, y, k]: Vec4): Vec3 => [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];

export const CMYK: Codec<Vec4> = {
	toXyz: (c) => SRGB.encoded.toXyz(cmykToRgb(c)),
	fromXyz: (xyz) => rgbToCmyk(SRGB.encoded.fromXyz(xyz)),
};
