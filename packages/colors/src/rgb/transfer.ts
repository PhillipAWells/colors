import { odd } from '../num.js';

/** sRGB signal to linear light (IEC 61966-2-1), extended as an odd function. */
export const srgbDecode = (x: number): number => odd(x, (v) => (v <= 0.04045 ? v / 12.92 : (1 + (v - 1) / 1.055) ** 2.4));

/** Linear light to sRGB signal, extended as an odd function. */
export const srgbEncode = (x: number): number =>
	odd(x, (v) => {
		if (v <= 0.0031308) return v * 12.92;
		const p = v ** (1 / 2.4);
		return p + 0.055 * (p - 1);
	});

export const gammaDecode = (x: number, gamma: number): number => odd(x, (v) => v ** gamma);

export const gammaEncode = (x: number, gamma: number): number => odd(x, (v) => v ** (1 / gamma));

export const rec709Encode = (x: number): number =>
	odd(x, (v) => {
		if (v < 0.018) return 4.5 * v;
		const p = v ** 0.45;
		return p + 0.099 * (p - 1);
	});

export const rec709Decode = (x: number): number => odd(x, (v) => (v < 0.081 ? v / 4.5 : (1 + (v - 1) / 1.099) ** (1 / 0.45)));

const REC2020_ALPHA = 1.09929682680944;
const REC2020_BETA = 0.018053968510807;

export const rec2020Encode = (x: number): number =>
	odd(x, (v) => (v < REC2020_BETA ? 4.5 * v : REC2020_ALPHA * v ** 0.45 - (REC2020_ALPHA - 1)));

export const rec2020Decode = (x: number): number =>
	odd(x, (v) => (v < 4.5 * REC2020_BETA ? v / 4.5 : ((v + (REC2020_ALPHA - 1)) / REC2020_ALPHA) ** (1 / 0.45)));

export const prophotoEncode = (x: number): number => odd(x, (v) => (v < 1 / 512 ? 16 * v : v ** (1 / 1.8)));

export const prophotoDecode = (x: number): number => odd(x, (v) => (v < 16 / 512 ? v / 16 : v ** 1.8));
