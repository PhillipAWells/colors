import type { Vec3 } from '@pawells/colors';
import { nonNegative, signum, wrapDegrees } from './num.js';
import { linearFromRgb8, linearFromSrgb, rgb8FromXyz, xyzFromLinear, type Rgb8 } from './tone.js';
import { DEFAULT_VIEWING_CONDITIONS, type ViewingConditions } from './viewing.js';

/** The CAM16 correlates of a colour. */
export interface Cam16 {
	readonly hue: number;
	readonly chroma: number;
	/** Lightness. */
	readonly j: number;
	/** Brightness. */
	readonly q: number;
	/** Colourfulness. */
	readonly m: number;
	/** Saturation. */
	readonly s: number;
	/** CAM16-UCS coordinates. */
	readonly jstar: number;
	readonly astar: number;
	readonly bstar: number;
}

function adapt(response: number, fl: number): number {
	const af = ((fl * Math.abs(response)) / 100) ** 0.42;
	return (signum(response) * 400 * af) / (af + 27.13);
}

function unadapt(adapted: number, fl: number): number {
	const abs = Math.abs(adapted);
	const base = nonNegative((27.13 * abs) / (400 - abs));
	return signum(adapted) * (100 / fl) * base ** (1 / 0.42);
}

const alphaOf = (chroma: number, j: number): number => (chroma === 0 || j === 0 ? 0 : chroma / Math.sqrt(j / 100));

/** The part of the forward transform that HCT needs. */
export function forward([x, y, z]: Vec3, vc: ViewingConditions): { hue: number; chroma: number; j: number; alpha: number } {
	const rA = adapt(vc.rgbD[0] * (0.401288 * x + 0.650173 * y - 0.051461 * z), vc.fl);
	const gA = adapt(vc.rgbD[1] * (-0.250268 * x + 1.204414 * y + 0.045854 * z), vc.fl);
	const bA = adapt(vc.rgbD[2] * (-0.002079 * x + 0.048952 * y + 0.953127 * z), vc.fl);
	const a = (11 * rA - 12 * gA + bA) / 11;
	const b = (rA + gA - 2 * bA) / 9;
	const u = (20 * rA + 20 * gA + 21 * bA) / 20;
	const p2 = (40 * rA + 20 * gA + bA) / 20;
	const hue = wrapDegrees((Math.atan2(b, a) * 180) / Math.PI);
	const j = 100 * ((p2 * vc.nbb) / vc.aw) ** (vc.c * vc.z);
	const huePrime = hue < 20.14 ? hue + 360 : hue;
	const eHue = 0.25 * (Math.cos((huePrime * Math.PI) / 180 + 2) + 3.8);
	const p1 = (50000 / 13) * eHue * vc.nc * vc.ncb;
	const t = (p1 * Math.sqrt(a * a + b * b)) / (u + 0.305);
	const alpha = t ** 0.9 * vc.alphaFactor;
	return { hue, chroma: alpha * Math.sqrt(j / 100), j, alpha };
}

/** The values of the inverse transform that depend on the hue alone. */
export interface HueTerms {
	readonly p1: number;
	readonly hSin: number;
	readonly hCos: number;
}

export function hueTerms(hue: number, vc: ViewingConditions): HueTerms {
	const radians = (hue * Math.PI) / 180;
	const eHue = 0.25 * (Math.cos(radians + 2) + 3.8);
	return { p1: eHue * (50000 / 13) * vc.nc * vc.ncb, hSin: Math.sin(radians), hCos: Math.cos(radians) };
}

function coneResponses(j: number, chroma: number, { p1, hSin, hCos }: HueTerms, vc: ViewingConditions): Vec3 {
	const t = (alphaOf(chroma, j) / vc.alphaFactor) ** (1 / 0.9);
	const ac = vc.aw * (j / 100) ** (1 / vc.c / vc.z);
	const p2 = ac / vc.nbb;
	const gamma = (23 * (p2 + 0.305) * t) / (23 * p1 + 11 * t * hCos + 108 * t * hSin);
	const a = gamma * hCos;
	const b = gamma * hSin;
	return [
		unadapt((460 * p2 + 451 * a + 288 * b) / 1403, vc.fl) / vc.rgbD[0],
		unadapt((460 * p2 - 891 * a - 261 * b) / 1403, vc.fl) / vc.rgbD[1],
		unadapt((460 * p2 - 220 * a - 6300 * b) / 1403, vc.fl) / vc.rgbD[2],
	];
}

const yOfCones = ([r, g, b]: Vec3): number => 0.38752654 * r + 0.62144744 * g - 0.00897398 * b;

export function xyzOfJch(j: number, chroma: number, terms: HueTerms, vc: ViewingConditions): Vec3 {
	const cones = coneResponses(j, chroma, terms, vc);
	const [r, g, b] = cones;
	return [1.86206786 * r - 1.01125463 * g + 0.14918677 * b, yOfCones(cones), -0.0158415 * r - 0.03412294 * g + 1.04996444 * b];
}

export const yOfJch = (j: number, chroma: number, terms: HueTerms, vc: ViewingConditions): number =>
	yOfCones(coneResponses(j, chroma, terms, vc));

function assemble(hue: number, chroma: number, j: number, alpha: number, vc: ViewingConditions): Cam16 {
	const m = chroma * vc.flRoot;
	const mstar = Math.log(1 + 0.0228 * m) / 0.0228;
	const radians = (hue * Math.PI) / 180;
	return Object.freeze({
		hue,
		chroma,
		j,
		q: (4 / vc.c) * Math.sqrt(j / 100) * (vc.aw + 4) * vc.flRoot,
		m,
		s: 50 * Math.sqrt((alpha * vc.c) / (vc.aw + 4)),
		jstar: ((1 + 100 * 0.007) * j) / (1 + 0.007 * j),
		astar: mstar * Math.cos(radians),
		bstar: mstar * Math.sin(radians),
	});
}

/** From XYZ with `Y = 100`; see `viewingXyzFromHub` for hub colours. */
export function cam16FromXyz(xyz: Vec3, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Cam16 {
	const { hue, chroma, j, alpha } = forward(xyz, vc);
	return assemble(hue, chroma, j, alpha, vc);
}

export const cam16FromRgb8 = (rgb: Rgb8, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Cam16 =>
	cam16FromXyz(xyzFromLinear(linearFromRgb8(rgb)), vc);

/** From encoded sRGB in `[0, 1]`. */
export const cam16FromSrgb = (rgb: Vec3, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Cam16 =>
	cam16FromXyz(xyzFromLinear(linearFromSrgb(rgb)), vc);

export function cam16FromJch(j: number, chroma: number, hue: number, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Cam16 {
	return assemble(wrapDegrees(hue), chroma, j, alphaOf(chroma, j), vc);
}

export function cam16FromUcs(jstar: number, astar: number, bstar: number, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Cam16 {
	const mstar = Math.sqrt(astar * astar + bstar * bstar);
	const m = (Math.exp(mstar * 0.0228) - 1) / 0.0228;
	const hue = (Math.atan2(bstar, astar) * 180) / Math.PI;
	const j = jstar / (1 - (jstar - 100) * 0.007);
	return cam16FromJch(j, m / vc.flRoot, hue, vc);
}

/** To XYZ with `Y = 100`. */
export const cam16ToXyz = (cam: Pick<Cam16, 'hue' | 'chroma' | 'j'>, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Vec3 =>
	xyzOfJch(cam.j, cam.chroma, hueTerms(cam.hue, vc), vc);

export const cam16ToRgb8 = (cam: Pick<Cam16, 'hue' | 'chroma' | 'j'>, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Rgb8 =>
	rgb8FromXyz(cam16ToXyz(cam, vc));
