import { NAN3, anyNaN, clamp, fmin, wrapDegrees } from '../num.js';
import type { Vec3 } from '../types.js';
import { hexagon, ofSrgb } from './hsl.js';

export function rgbToHsv(rgb: Vec3): Vec3 {
	if (anyNaN(rgb)) return NAN3;
	const { h, max, min } = hexagon(rgb);
	return [h, max === min || max === 0 ? 0 : (max - min) / max, max];
}

export function hsvToRgb([hue, s, v]: Vec3): Vec3 {
	const h = wrapDegrees(hue);
	if (anyNaN([h, s, v])) return NAN3;
	const channel = (n: number): number => {
		const k = (n + h / 60) % 6;
		return v - v * s * clamp(fmin(k, 4 - k), 0, 1);
	};
	return [channel(5), channel(3), channel(1)];
}

export const HSV = ofSrgb(rgbToHsv, hsvToRgb);
