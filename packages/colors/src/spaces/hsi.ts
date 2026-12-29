import { NAN3, anyNaN, clamp, fmax, fmin, toDegrees, toRadians, wrapDegrees } from '../num.js';
import type { Vec3 } from '../types.js';
import { ofSrgb } from './hsl.js';

export function rgbToHsi(rgb: Vec3): Vec3 {
	if (anyNaN(rgb)) return NAN3;
	const [r, g, b] = rgb;
	const i = (r + g + b) / 3;
	const min = fmin(fmin(r, g), b);
	const max = fmax(fmax(r, g), b);
	if (max === min) return [0, 0, i];
	const s = i === 0 ? 0 : 1 - min / i;
	const denominator = Math.sqrt(fmax((r - g) * (r - g) + (r - b) * (g - b), 0));
	let h = 0;
	if (denominator !== 0) {
		const theta = toDegrees(Math.acos(clamp((0.5 * (r - g + (r - b))) / denominator, -1, 1)));
		h = b > g ? 360 - theta : theta;
	}
	return [wrapDegrees(h), s, i];
}

export function hsiToRgb([hue, s, i]: Vec3): Vec3 {
	const h = wrapDegrees(hue);
	if (anyNaN([h, s, i])) return NAN3;
	const sector = h < 120 ? 0 : h < 240 ? 1 : 2;
	const offset = h - 120 * sector;
	const ratio = Math.cos(toRadians(offset)) / Math.cos(toRadians(60 - offset));
	const low = i * (1 - s);
	const high = i * (1 + s * ratio);
	const mid = 3 * i - (low + high);
	return sector === 0 ? [high, mid, low] : sector === 1 ? [low, high, mid] : [mid, low, high];
}

export const HSI = ofSrgb(rgbToHsi, hsiToRgb);
