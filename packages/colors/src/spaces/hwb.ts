import { NAN3, anyNaN } from '../num.js';
import type { Vec3 } from '../types.js';
import { hexagon, ofSrgb } from './hsl.js';
import { hsvToRgb } from './hsv.js';

export function rgbToHwb(rgb: Vec3): Vec3 {
	if (anyNaN(rgb)) return NAN3;
	const { h, max, min } = hexagon(rgb);
	return [h, min, 1 - max];
}

export function hwbToRgb([h, w, b]: Vec3): Vec3 {
	if (!Number.isFinite(h) || Number.isNaN(w) || Number.isNaN(b)) return NAN3;
	const sum = w + b;
	if (sum >= 1) return [w / sum, w / sum, w / sum];
	const pure = hsvToRgb([h, 1, 1]);
	const scale = 1 - sum;
	return [pure[0] * scale + w, pure[1] * scale + w, pure[2] * scale + w];
}

export const HWB = ofSrgb(rgbToHwb, hwbToRgb);
