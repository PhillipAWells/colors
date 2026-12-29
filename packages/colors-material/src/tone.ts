import type { Vec3 } from '@pawells/colors';
import { labF, labFInverse } from './num.js';

/** 8-bit sRGB channels, integers in `0..=255`. */
export type Rgb8 = Vec3;

type Rows = readonly [Vec3, Vec3, Vec3];

const SRGB_TO_XYZ: Rows = [
	[0.41233895, 0.35762064, 0.18051042],
	[0.2126, 0.7152, 0.0722],
	[0.01932141, 0.11916382, 0.95034478],
];
const XYZ_TO_SRGB: Rows = [
	[3.2413774792388685, -1.5376652402851851, -0.49885366846268053],
	[-0.9691452513005321, 1.8758853451067872, 0.04156585616912061],
	[0.05562093689691305, -0.20395524564742123, 1.0571799111220335],
];

export const matMul = (m: Rows, [x, y, z]: Vec3): Vec3 => [
	m[0][0] * x + m[0][1] * y + m[0][2] * z,
	m[1][0] * x + m[1][1] * y + m[1][2] * z,
	m[2][0] * x + m[2][1] * y + m[2][2] * z,
];

/** Relative luminance (`Y`, white 100) of a CIE L* tone. */
export const yFromLstar = (lstar: number): number => 100 * labFInverse((lstar + 16) / 116);

/** CIE L* of a relative luminance (white 100). */
export const lstarFromY = (y: number): number => labF(y / 100) * 116 - 16;

/** An encoded sRGB channel to linear light on the 0 to 100 scale. */
export const linearize = (v: number): number => (v <= 0.040449936 ? (v / 12.92) * 100 : ((v + 0.055) / 1.055) ** 2.4 * 100);

/** A linear channel (0 to 100) to the unrounded 0 to 255 code. */
export function delinearizeUnrounded(linear: number): number {
	const v = linear / 100;
	return (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
}

function delinearize8(linear: number): number {
	const code = Math.round(delinearizeUnrounded(linear));
	return code > 0 ? Math.min(code, 255) : 0;
}

export const linearFromRgb8 = ([r, g, b]: Rgb8): Vec3 => [linearize(r / 255), linearize(g / 255), linearize(b / 255)];

export const linearFromSrgb = ([r, g, b]: Vec3): Vec3 => [linearize(r), linearize(g), linearize(b)];

export const xyzFromLinear = (linear: Vec3): Vec3 => matMul(SRGB_TO_XYZ, linear);

/** XYZ with `Y = 100`, in the sRGB matrix of the Material algorithms. */
export const xyzFromRgb8 = (rgb: Rgb8): Vec3 => xyzFromLinear(linearFromRgb8(rgb));

export const rgb8FromLinear = ([r, g, b]: Vec3): Rgb8 => [delinearize8(r), delinearize8(g), delinearize8(b)];

export const rgb8FromXyz = (xyz: Vec3): Rgb8 => rgb8FromLinear(matMul(XYZ_TO_SRGB, xyz));

export const lstarFromRgb8 = (rgb: Rgb8): number => lstarFromY(xyzFromRgb8(rgb)[1]);

/** The grey of a tone. */
export function rgb8FromLstar(lstar: number): Rgb8 {
	const channel = delinearize8(yFromLstar(lstar));
	return [channel, channel, channel];
}
