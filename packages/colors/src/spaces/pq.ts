export const M1 = 2610 / 16384;
export const M2 = 2523 / 32;
const C1 = 3424 / 4096;
const C2 = 2413 / 128;
const C3 = 2392 / 128;
export const PEAK_LUMINANCE = 10000;
/** The luminance, in cd/m2, of the hub white. */
export const REFERENCE_WHITE_LUMINANCE = 100;

/** The ST 2084 curve with exponents `n` and `p`, extended as an odd function. */
export function curve(normalised: number, n: number, p: number): number {
	const yn = Math.abs(normalised) ** n;
	const value = ((C1 + C2 * yn) / (1 + C3 * yn)) ** p;
	return normalised < 0 ? -value : value;
}

export function curveInverse(signal: number, n: number, p: number): number {
	const v = Math.abs(signal) ** (1 / p);
	const numerator = v < C1 ? 0 : v - C1;
	const value = (numerator / (C2 - C3 * v)) ** (1 / n);
	return signal < 0 ? -value : value;
}

export const pqEncode = (luminance: number): number => curve(luminance / PEAK_LUMINANCE, M1, M2);

export const pqDecode = (signal: number): number => curveInverse(signal, M1, M2) * PEAK_LUMINANCE;
