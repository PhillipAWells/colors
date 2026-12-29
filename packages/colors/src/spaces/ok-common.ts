import { matrix, mul, mulVec } from '../mat3.js';
import { fmin, map3, toRadians } from '../num.js';
import { SRGB } from '../rgb/spaces.js';
import type { Vec3 } from '../types.js';

export const XYZ_TO_LMS = matrix(
	[0.819022437996703, 0.3619062600528904, -0.1288737815209879],
	[0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
	[0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
);
export const LMS_TO_XYZ = matrix(
	[1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
	[-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
	[-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
);
export const LMS_TO_OKLAB = matrix(
	[0.210454268309314, 0.7936177747023054, -0.0040720430116193],
	[1.9779985324311684, -2.42859224204858, 0.450593709617411],
	[0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
);
export const OKLAB_TO_LMS = matrix(
	[1, 0.3963377773761749, 0.2158037573099136],
	[1, -0.1055613458156586, -0.0638541728258133],
	[1, -0.0894841775298119, -1.2914855480194092],
);

const SRGB_TO_LMS = mul(XYZ_TO_LMS, SRGB.toXyzMatrix);
const LMS_TO_SRGB = mul(SRGB.fromXyzMatrix, LMS_TO_XYZ);

const cube = (x: number): number => x * x * x;

export const linearSrgbToOklab = (rgb: Vec3): Vec3 => mulVec(LMS_TO_OKLAB, map3(mulVec(SRGB_TO_LMS, rgb), Math.cbrt));

export const oklabToLinearSrgb = (lab: Vec3): Vec3 => mulVec(LMS_TO_SRGB, map3(mulVec(OKLAB_TO_LMS, lab), cube));

export function hueDirection(h: number): [number, number] {
	const radians = toRadians(h);
	return [Math.cos(radians), Math.sin(radians)];
}

const K1 = 0.206;
const K2 = 0.03;
const K3 = (1 + K1) / (1 + K2);

/** Ottosson's lightness estimate. */
export function toe(x: number): number {
	const t = K3 * x - K1;
	return 0.5 * (t + Math.sqrt(t * t + 4 * K2 * K3 * x));
}

export const toeInverse = (x: number): number => (x * x + K1 * x) / (K3 * (x + K2));

// The rows and fitted constants of Ottosson's gamut approximation.
type Row = readonly [number, number, number];
const L_ROW: Row = [4.0767416621, -3.3077115913, 0.2309699292];
const M_ROW: Row = [-1.2684380046, 2.6097574011, -0.3413193965];
const S_ROW: Row = [-0.0041960863, -0.7034186147, 1.707614701];

const lmsOffsets = (a: number, b: number): Vec3 => [
	0.3963377774 * a + 0.2158037573 * b,
	-0.1055613458 * a - 0.0638541728 * b,
	-0.0894841775 * a - 1.291485548 * b,
];

const dot = (row: Row, v: Vec3): number => row[0] * v[0] + row[1] * v[1] + row[2] * v[2];

export function gamutOklabToLinearSrgb(l: number, a: number, b: number): Vec3 {
	const lms = map3(lmsOffsets(a, b), (k) => cube(l + k));
	return [dot(L_ROW, lms), dot(M_ROW, lms), dot(S_ROW, lms)];
}

function maxSaturation(a: number, b: number): number {
	const [k0, k1, k2, k3, k4, w] =
		-1.88170328 * a - 0.80936493 * b > 1
			? ([1.19086277, 1.76576728, 0.59662641, 0.75515197, 0.56771245, L_ROW] as const)
			: 1.81444104 * a - 1.19445276 * b > 1
				? ([0.73956515, -0.45954404, 0.08285427, 0.12541073, -0.14503204, M_ROW] as const)
				: ([1.35733652, -0.00915799, -1.1513021, -0.50559606, 0.00692167, S_ROW] as const);
	const sat = k0 + k1 * a + k2 * b + k3 * a * a + k4 * a * b;
	const k = lmsOffsets(a, b);
	const roots = map3(k, (v) => 1 + sat * v);
	const f = dot(w, map3(roots, cube));
	const f1 = dot(w, [3 * k[0] * roots[0] * roots[0], 3 * k[1] * roots[1] * roots[1], 3 * k[2] * roots[2] * roots[2]]);
	const f2 = dot(w, [6 * k[0] * k[0] * roots[0], 6 * k[1] * k[1] * roots[1], 6 * k[2] * k[2] * roots[2]]);
	return sat - (f * f1) / (f1 * f1 - 0.5 * f * f2);
}

export interface Cusp {
	readonly l: number;
	readonly c: number;
}

export function findCusp(a: number, b: number): Cusp {
	const sat = maxSaturation(a, b);
	const rgb = gamutOklabToLinearSrgb(1, sat * a, sat * b);
	const l = Math.cbrt(1 / Math.max(...rgb));
	return { l, c: l * sat };
}

export const toSt = ({ l, c }: Cusp): { readonly s: number; readonly t: number } => ({ s: c / l, t: c / (1 - l) });

function stMid(a: number, b: number): { readonly s: number; readonly t: number } {
	const s =
		0.11516993 +
		1 /
			(7.4477897 +
				4.1590124 * b +
				a * (-2.19557347 + 1.75198401 * b + a * (-2.13704948 - 10.02301043 * b + a * (-4.24894561 + 5.38770819 * b + 4.69891013 * a))));
	const t =
		0.11239642 +
		1 /
			(1.6132032 -
				0.68124379 * b +
				a * (0.40370612 + 0.90148123 * b + a * (-0.27087943 + 0.6122399 * b + a * (0.00299215 - 0.45399568 * b - 0.14661872 * a))));
	return { s, t };
}

/** The chroma where the line from `(l0, 0)` to `(l1, c1)` leaves the sRGB gamut, by one Halley step. */
function findGamutIntersection(a: number, b: number, l1: number, c1: number, l0: number, cusp: Cusp): number {
	if ((l1 - l0) * cusp.c - (cusp.l - l0) * c1 <= 0) return (cusp.c * l0) / (c1 * cusp.l + cusp.c * (l0 - l1));

	let t = (cusp.c * (l0 - 1)) / (c1 * (cusp.l - 1) + cusp.c * (l0 - l1));
	const dL = l1 - l0;
	const k = lmsOffsets(a, b);
	const dt = map3(k, (v) => dL + c1 * v);
	const bigL = l0 * (1 - t) + t * l1;
	const bigC = t * c1;
	const roots = map3(k, (v) => bigL + bigC * v);
	const lms = map3(roots, cube);
	const d1: Vec3 = [3 * dt[0] * roots[0] * roots[0], 3 * dt[1] * roots[1] * roots[1], 3 * dt[2] * roots[2] * roots[2]];
	const d2: Vec3 = [6 * dt[0] * dt[0] * roots[0], 6 * dt[1] * dt[1] * roots[1], 6 * dt[2] * dt[2] * roots[2]];

	const step = (w: Row): number => {
		const v = dot(w, lms) - 1;
		const v1 = dot(w, d1);
		const v2 = dot(w, d2);
		const u = v1 / (v1 * v1 - 0.5 * v * v2);
		return u >= 0 ? -v * u : Number.MAX_VALUE;
	};

	t += fmin(fmin(step(L_ROW), step(M_ROW)), step(S_ROW));
	return t;
}

/** The chroma values that shape Okhsl saturation at lightness `l` and hue `(a, b)`. */
export function getCs(l: number, a: number, b: number): { readonly c0: number; readonly cMid: number; readonly cMax: number } {
	const cusp = findCusp(a, b);
	const cMax = findGamutIntersection(a, b, l, 1, l, cusp);
	const stMax = toSt(cusp);
	const k = cMax / fmin(l * stMax.s, (1 - l) * stMax.t);

	const mid = stMid(a, b);
	const ca = l * mid.s;
	const cb = (1 - l) * mid.t;
	const ca4 = ca * ca * (ca * ca);
	const cb4 = cb * cb * (cb * cb);
	const cMid = 0.9 * k * Math.sqrt(Math.sqrt(1 / (1 / ca4 + 1 / cb4)));

	const c0a = l * 0.4;
	const c0b = (1 - l) * 0.8;
	const c0 = Math.sqrt(1 / (1 / (c0a * c0a) + 1 / (c0b * c0b)));

	return { c0, cMid, cMax };
}
