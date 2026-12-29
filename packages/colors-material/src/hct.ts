import type { Vec3 } from '@pawells/colors';
import { cam16FromRgb8, cam16FromXyz, cam16ToXyz, forward, hueTerms, xyzOfJch, yOfJch } from './cam16.js';
import { requireFinite } from './error.js';
import { nonNegative, signum, wrapDegrees } from './num.js';
import {
	delinearizeUnrounded,
	linearFromSrgb,
	linearize,
	lstarFromY,
	matMul,
	rgb8FromLinear,
	rgb8FromLstar,
	xyzFromLinear,
	xyzFromRgb8,
	yFromLstar,
	type Rgb8,
} from './tone.js';
import { DEFAULT_VIEWING_CONDITIONS as DEFAULT, viewingXyzFromHub, viewingXyzToHub, type ViewingConditions } from './viewing.js';

/** Hue (degrees), chroma and tone (CIE L*). */
export interface Hct {
	readonly hue: number;
	readonly chroma: number;
	readonly tone: number;
}

/** How the 8-bit solver reached its result. */
export type SolveMethod = 'grey' | 'exact' | 'limit';

export interface SolveStats {
	readonly iterations: number;
	readonly method: SolveMethod;
}

export const MAX_SOLVER_ITERATIONS = 5 + 3 * 8;

type Rows = readonly [Vec3, Vec3, Vec3];

const SCALED_DISCOUNT_FROM_LINRGB: Rows = [
	[0.001200833568784504, 0.002389694492170889, 0.0002795742885861124],
	[0.0005891086651375999, 0.0029785502573438758, 0.0003270666104008398],
	[0.00010146692491640572, 0.0005364214359186694, 0.0032979401770712076],
];
const LINRGB_FROM_SCALED_DISCOUNT: Rows = [
	[1373.2198709594231, -1100.4251190754821, -7.278681089101213],
	[-271.815969077903, 559.6580465940733, -32.46047482791194],
	[1.9622899599665666, -57.173814538844006, 308.7233197812385],
];
const Y_FROM_LINRGB: Vec3 = [0.2126, 0.7152, 0.0722];
const EXACT_MAX_ROUNDS = 64 + 100;

export const hct = (hue: number, chroma: number, tone: number): Hct => Object.freeze({ hue, chroma, tone });

function sanitizeRadians(angle: number): number {
	return (angle + Math.PI * 8) % (Math.PI * 2);
}

function chromaticAdaptation(component: number): number {
	const af = Math.abs(component) ** 0.42;
	return (signum(component) * 400 * af) / (af + 27.13);
}

function inverseChromaticAdaptation(adapted: number): number {
	const abs = Math.abs(adapted);
	return signum(adapted) * nonNegative((27.13 * abs) / (400 - abs)) ** (1 / 0.42);
}

function hueOf(linrgb: Vec3): number {
	const scaled = matMul(SCALED_DISCOUNT_FROM_LINRGB, linrgb);
	const rA = chromaticAdaptation(scaled[0]);
	const gA = chromaticAdaptation(scaled[1]);
	const bA = chromaticAdaptation(scaled[2]);
	return Math.atan2((rA + gA - 2 * bA) / 9, (11 * rA - 12 * gA + bA) / 11);
}

const inCyclicOrder = (a: number, b: number, c: number): boolean => sanitizeRadians(b - a) < sanitizeRadians(c - a);

const isBounded = (x: number): boolean => x >= 0 && x <= 100;

/** Vertex `n` of the polygon where the plane of luminance `y` cuts the linear RGB cube. */
function nthVertex(y: number, n: number): Vec3 | undefined {
	const [kR, kG, kB] = Y_FROM_LINRGB;
	const coordA = n % 4 <= 1 ? 0 : 100;
	const coordB = n % 2 === 0 ? 0 : 100;
	if (n < 4) {
		const r = (y - coordA * kG - coordB * kB) / kR;
		return isBounded(r) ? [r, coordA, coordB] : undefined;
	}
	if (n < 8) {
		const g = (y - coordB * kR - coordA * kB) / kG;
		return isBounded(g) ? [coordB, g, coordA] : undefined;
	}
	const b = (y - coordA * kR - coordB * kG) / kB;
	return isBounded(b) ? [coordA, coordB, b] : undefined;
}

function bisectToSegment(y: number, targetHue: number): [Vec3, Vec3] {
	let left: Vec3 = [-1, -1, -1];
	let right = left;
	let leftHue = 0;
	let rightHue = 0;
	let initialized = false;
	let uncut = true;
	for (let n = 0; n < 12; n++) {
		const mid = nthVertex(y, n);
		if (!mid) continue;
		const midHue = hueOf(mid);
		if (!initialized) {
			left = right = mid;
			leftHue = rightHue = midHue;
			initialized = true;
			continue;
		}
		if (uncut || inCyclicOrder(leftHue, midHue, rightHue)) {
			uncut = false;
			if (inCyclicOrder(leftHue, targetHue, midHue)) {
				right = mid;
				rightHue = midHue;
			} else {
				left = mid;
				leftHue = midHue;
			}
		}
	}
	return [left, right];
}

/** The linear value of the boundary between two 8-bit codes. */
const criticalPlane = (index: number): number => linearize((index + 0.5) / 255);

const planeBelow = (x: number): number => Math.floor(x - 0.5);
const planeAbove = (x: number): number => Math.ceil(x - 0.5);

const lerpPoint = (a: Vec3, t: number, b: Vec3): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function bisectToLimit(y: number, targetHue: number): { linrgb: Vec3; steps: number } {
	let [left, right] = bisectToSegment(y, targetHue);
	let leftHue = hueOf(left);
	let steps = 0;
	for (const axis of [0, 1, 2] as const) {
		if (left[axis] === right[axis]) continue;
		const ascending = left[axis] < right[axis];
		let lPlane = (ascending ? planeBelow : planeAbove)(delinearizeUnrounded(left[axis]));
		let rPlane = (ascending ? planeAbove : planeBelow)(delinearizeUnrounded(right[axis]));
		for (let i = 0; i < 8 && Math.abs(rPlane - lPlane) > 1; i++) {
			steps++;
			const mPlane = Math.floor((lPlane + rPlane) / 2);
			const t = (criticalPlane(mPlane) - left[axis]) / (right[axis] - left[axis]);
			const mid = lerpPoint(left, t, right);
			const midHue = hueOf(mid);
			if (inCyclicOrder(leftHue, targetHue, midHue)) {
				right = mid;
				rPlane = mPlane;
			} else {
				left = mid;
				leftHue = midHue;
				lPlane = mPlane;
			}
		}
	}
	return { linrgb: [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2], steps };
}

/** Newton iteration on J; `rgb` is `undefined` when the request is outside the gamut. */
function findByJ(hueRadians: number, chroma: number, y: number): { rgb: Rgb8 | undefined; rounds: number } {
	let j = Math.sqrt(y) * 11;
	const eHue = 0.25 * (Math.cos(hueRadians + 2) + 3.8);
	const p1 = eHue * (50000 / 13) * DEFAULT.nc * DEFAULT.ncb;
	const hSin = Math.sin(hueRadians);
	const hCos = Math.cos(hueRadians);
	for (let round = 0; round < 5; round++) {
		const jNormalized = j / 100;
		const alpha = chroma === 0 || j === 0 ? 0 : chroma / Math.sqrt(jNormalized);
		const t = (alpha * (1 / DEFAULT.alphaFactor)) ** (1 / 0.9);
		const ac = DEFAULT.aw * jNormalized ** (1 / DEFAULT.c / DEFAULT.z);
		const p2 = ac / DEFAULT.nbb;
		const gamma = (23 * (p2 + 0.305) * t) / (23 * p1 + 11 * t * hCos + 108 * t * hSin);
		const a = gamma * hCos;
		const b = gamma * hSin;
		const linrgb = matMul(LINRGB_FROM_SCALED_DISCOUNT, [
			inverseChromaticAdaptation((460 * p2 + 451 * a + 288 * b) / 1403),
			inverseChromaticAdaptation((460 * p2 - 891 * a - 261 * b) / 1403),
			inverseChromaticAdaptation((460 * p2 - 220 * a - 6300 * b) / 1403),
		]);
		const failed = { rgb: undefined, rounds: round + 1 };
		if (linrgb.some((v) => v < 0)) return failed;
		const fnj = Y_FROM_LINRGB[0] * linrgb[0] + Y_FROM_LINRGB[1] * linrgb[1] + Y_FROM_LINRGB[2] * linrgb[2];
		if (fnj <= 0) return failed;
		if (round === 4 || Math.abs(fnj - y) < 0.002) {
			return linrgb.some((v) => v > 100.01) ? failed : { rgb: rgb8FromLinear(linrgb), rounds: round + 1 };
		}
		j -= ((fnj - y) * j) / (2 * fnj);
	}
	return { rgb: undefined, rounds: 5 };
}

/** The 8-bit sRGB colour nearest to the request: the chroma is reduced to fit the gamut. */
export function solveWithStats(hue: number, chroma: number, tone: number): { rgb: Rgb8; stats: SolveStats } {
	requireFinite(hue, 'hue');
	requireFinite(chroma, 'chroma');
	requireFinite(tone, 'tone');
	if (chroma < 0.0001 || !(tone >= 0.0001 && tone <= 99.9999)) {
		return { rgb: rgb8FromLstar(tone), stats: { iterations: 0, method: 'grey' } };
	}
	const hueRadians = (wrapDegrees(hue) / 180) * Math.PI;
	const y = yFromLstar(tone);
	const found = findByJ(hueRadians, chroma, y);
	if (found.rgb) return { rgb: found.rgb, stats: { iterations: found.rounds, method: 'exact' } };
	const { linrgb, steps } = bisectToLimit(y, hueRadians);
	return { rgb: rgb8FromLinear(linrgb), stats: { iterations: found.rounds + steps, method: 'limit' } };
}

export const solveRgb8 = (hue: number, chroma: number, tone: number): Rgb8 => solveWithStats(hue, chroma, tone).rgb;

/** The exact inverse of the forward transform: no gamut limit, no 8-bit rounding. */
function exactXyz({ hue, chroma, tone }: Hct): Vec3 {
	if (!(Number.isFinite(hue) && Number.isFinite(chroma) && Number.isFinite(tone)) || chroma < 0) return [NaN, NaN, NaN];
	const y = yFromLstar(tone);
	if (y <= 0) return [(DEFAULT.whitePoint[0] * y) / 100, y, (DEFAULT.whitePoint[2] * y) / 100];
	const terms = hueTerms(wrapDegrees(hue), DEFAULT);
	const yAt = (j: number): number => yOfJch(j, chroma, terms, DEFAULT);
	let lo = 0;
	let hi = Math.max(Math.sqrt(y) * 11, 1);
	let rounds = 0;
	while (yAt(hi) < y && rounds < 64) {
		lo = hi;
		hi *= 2;
		rounds++;
	}
	let j = Math.min(Math.max(Math.sqrt(y) * 11, lo), hi);
	while (rounds < EXACT_MAX_ROUNDS) {
		rounds++;
		const f = yAt(j);
		if (Math.abs(f - y) <= 4 * Number.EPSILON * y) break;
		if (f < y) lo = j;
		else hi = j;
		if (hi - lo <= 4 * Number.EPSILON * hi) break;
		const next = j - ((f - y) * j) / (2 * f);
		j = next > lo && next < hi ? next : (lo + hi) / 2;
	}
	return xyzOfJch(j, chroma, terms, DEFAULT);
}

function fromAlgorithmXyz(xyz: Vec3): Hct {
	const { hue, chroma } = forward(xyz, DEFAULT);
	return hct(hue, chroma, lstarFromY(xyz[1]));
}

export const hctFromRgb8 = (rgb: Rgb8): Hct => fromAlgorithmXyz(xyzFromRgb8(rgb));

/** From encoded sRGB in `[0, 1]`. */
export const hctFromSrgb = (rgb: Vec3): Hct => fromAlgorithmXyz(xyzFromLinear(linearFromSrgb(rgb)));

/** From the XYZ hub of `@pawells/colors` (D65, `Y = 1`). */
export const hctFromXyz = (xyz: Vec3): Hct => fromAlgorithmXyz(viewingXyzFromHub(xyz));

/** To the XYZ hub, exactly: the inverse of `hctFromXyz`. */
export const hctToXyz = (color: Hct): Vec3 => viewingXyzToHub(exactXyz(color));

/** The colour of the request after 8-bit solving, with its actual hue, chroma and tone. */
export const solveHct = (hue: number, chroma: number, tone: number): Hct => hctFromRgb8(solveRgb8(hue, chroma, tone));

export const hctToRgb8 = ({ hue, chroma, tone }: Hct): Rgb8 => solveRgb8(hue, chroma, tone);

/** The colour as it looks in other viewing conditions, expressed in the default ones. */
export function hctInViewingConditions(color: Hct, vc: ViewingConditions): Hct {
	const viewed = cam16ToXyz(cam16FromRgb8(hctToRgb8(color)), vc);
	const recast = cam16FromXyz(viewed);
	return solveHct(recast.hue, recast.chroma, lstarFromY(viewed[1]));
}

export const isBlueHue = (hue: number): boolean => hue >= 250 && hue < 270;
export const isYellowHue = (hue: number): boolean => hue >= 105 && hue < 125;
export const isCyanHue = (hue: number): boolean => hue >= 170 && hue < 207;
