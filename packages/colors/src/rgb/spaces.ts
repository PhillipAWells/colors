import { adaptationMatrix } from '../adapt.js';
import { D50, D65, WHITE_POINTS } from '../illuminant.js';
import { inverse, matrix, mul, mulVec } from '../mat3.js';
import { map3, type Codec } from '../num.js';
import type { Mat3, RgbSpaceName, Vec3 } from '../types.js';
import {
	gammaDecode,
	gammaEncode,
	prophotoDecode,
	prophotoEncode,
	rec2020Decode,
	rec2020Encode,
	rec709Decode,
	rec709Encode,
	srgbDecode,
	srgbEncode,
} from './transfer.js';

type Xy = readonly [number, number];
type Primaries = readonly [Xy, Xy, Xy];

export interface RgbSpace {
	/** Linear RGB to the D65 XYZ hub. */
	readonly toXyzMatrix: Mat3;
	readonly fromXyzMatrix: Mat3;
	/** Linear light to signal. */
	readonly encode: (x: number) => number;
	/** Signal to linear light. */
	readonly decode: (x: number) => number;
	readonly encoded: Codec;
	readonly linear: Codec;
}

const xyToXyz = ([x, y]: Xy): Vec3 => [x / y, 1, (1 - x - y) / y];

/** The linear RGB to XYZ matrix of a set of primaries and a white. */
export function rgbToXyzMatrix([red, green, blue]: Primaries, white: Vec3): Mat3 {
	const r = xyToXyz(red);
	const g = xyToXyz(green);
	const b = xyToXyz(blue);
	const s = mulVec(inverse(matrix([r[0], g[0], b[0]], [r[1], g[1], b[1]], [r[2], g[2], b[2]])), white);
	const row = (i: 0 | 1 | 2): Vec3 => [r[i] * s[0], g[i] * s[1], b[i] * s[2]];
	return matrix(row(0), row(1), row(2));
}

function space(native: Mat3, white: Vec3, encode: (x: number) => number, decode: (x: number) => number): RgbSpace {
	const toXyzMatrix = white === D65 ? native : mul(adaptationMatrix(white, D65), native);
	const fromXyzMatrix = inverse(toXyzMatrix);
	const linear: Codec = {
		toXyz: (c) => mulVec(toXyzMatrix, c),
		fromXyz: (xyz) => mulVec(fromXyzMatrix, xyz),
	};
	const encoded: Codec = {
		toXyz: (c) => linear.toXyz(map3(c, decode)),
		fromXyz: (xyz) => map3(linear.fromXyz(xyz), encode),
	};
	return Object.freeze({ toXyzMatrix, fromXyzMatrix, encode, decode, encoded, linear });
}

const derived = (primaries: Primaries, white: Vec3, encode: (x: number) => number, decode: (x: number) => number): RgbSpace =>
	space(rgbToXyzMatrix(primaries, white), white, encode, decode);

const SRGB_PRIMARIES: Primaries = [
	[0.64, 0.33],
	[0.3, 0.6],
	[0.15, 0.06],
];
const REC2020_PRIMARIES: Primaries = [
	[0.708, 0.292],
	[0.17, 0.797],
	[0.131, 0.046],
];
const ADOBE_GAMMA = 563 / 256;
const ACES_WHITE = WHITE_POINTS[2].ACES;
const identity = (x: number): number => x;

export const SRGB = derived(SRGB_PRIMARIES, D65, srgbEncode, srgbDecode);
export const DISPLAY_P3 = derived(
	[
		[0.68, 0.32],
		[0.265, 0.69],
		[0.15, 0.06],
	],
	D65,
	srgbEncode,
	srgbDecode,
);
export const A98_RGB = derived(
	[
		[0.64, 0.33],
		[0.21, 0.71],
		[0.15, 0.06],
	],
	D65,
	(x) => gammaEncode(x, ADOBE_GAMMA),
	(x) => gammaDecode(x, ADOBE_GAMMA),
);
// The CSS Color 4 literal matrix rather than one derived from the primaries.
export const PROPHOTO_RGB = space(
	matrix(
		[0.79776664490064, 0.13518129740053, 0.03134773412839],
		[0.2880748288194, 0.71183523424187, 0.00008993693873],
		[0, 0, 0.82510460251046],
	),
	D50,
	prophotoEncode,
	prophotoDecode,
);
export const REC709 = derived(SRGB_PRIMARIES, D65, rec709Encode, rec709Decode);
export const REC2020 = derived(REC2020_PRIMARIES, D65, rec2020Encode, rec2020Decode);
export const REC2020_GAMMA24 = derived(
	REC2020_PRIMARIES,
	D65,
	(x) => gammaEncode(x, 2.4),
	(x) => gammaDecode(x, 2.4),
);
export const ACESCG = derived(
	[
		[0.713, 0.293],
		[0.165, 0.83],
		[0.128, 0.044],
	],
	ACES_WHITE,
	identity,
	identity,
);
export const ACES2065_1 = derived(
	[
		[0.7347, 0.2653],
		[0, 1],
		[0.0001, -0.077],
	],
	ACES_WHITE,
	identity,
	identity,
);

export const RGB_SPACES: ReadonlyMap<RgbSpaceName, RgbSpace> = new Map<RgbSpaceName, RgbSpace>([
	['srgb', SRGB],
	['display-p3', DISPLAY_P3],
	['a98-rgb', A98_RGB],
	['prophoto-rgb', PROPHOTO_RGB],
	['rec709', REC709],
	['rec2020', REC2020],
	['rec2020-gamma24', REC2020_GAMMA24],
	['acescg', ACESCG],
	['aces2065-1', ACES2065_1],
]);
