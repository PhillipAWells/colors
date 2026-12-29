import { inverse, matrix, mulVec } from '../mat3.js';
import { clamp, map3, roundHalfAway } from '../num.js';
import type { Mat3, Vec3 } from '../types.js';
import { ofSrgb } from './hsl.js';

function ypbpr(kr: number, kb: number): { forward: (rgb: Vec3) => Vec3; backward: (c: Vec3) => Vec3 } {
	const kg = 1 - kr - kb;
	return {
		forward: ([r, g, b]) => {
			const y = kr * r + kg * g + kb * b;
			return [y, (0.5 * (b - y)) / (1 - kb), (0.5 * (r - y)) / (1 - kr)];
		},
		backward: ([y, pb, pr]) => {
			const r = y + 2 * (1 - kr) * pr;
			const b = y + 2 * (1 - kb) * pb;
			return [r, (y - kr * r - kb * b) / kg, b];
		},
	};
}

type Transform = (c: Vec3) => Vec3;
type Pair = { readonly forward: Transform; readonly backward: Transform };

const BT601 = ypbpr(0.299, 0.114);
const BT709 = ypbpr(0.2126, 0.0722);

/** Unrounded Y'CbCr code values on the 0 to 255 scale. */
function ycbcr(base: Pair, yOffset: number, yScale: number, cScale: number): Pair {
	return {
		forward: (rgb) => {
			const [y, pb, pr] = base.forward(rgb);
			return [yOffset + yScale * y, 128 + cScale * pb, 128 + cScale * pr];
		},
		backward: ([y, cb, cr]) => base.backward([(y - yOffset) / yScale, (cb - 128) / cScale, (cr - 128) / cScale]),
	};
}

function matrixSpace(m: Mat3): Pair {
	const back = inverse(m);
	return { forward: (rgb) => mulVec(m, rgb), backward: (c) => mulVec(back, c) };
}

const YIQ = matrixSpace(matrix([0.299, 0.587, 0.114], [0.595716, -0.274453, -0.321263], [0.211456, -0.522591, 0.311135]));
const YUV = matrixSpace(matrix([0.299, 0.587, 0.114], [-0.14713, -0.28886, 0.436], [0.615, -0.51499, -0.10001]));
const YDBDR = matrixSpace(matrix([0.299, 0.587, 0.114], [-0.45, -0.883, 1.333], [-1.333, 1.116, 0.217]));

const row = <N extends string>(name: N, { forward, backward }: Pair): readonly [N, Transform, Transform] => [name, forward, backward];

/** The video spaces as transforms of encoded sRGB. */
export const VIDEO = [
	row('ycbcr-bt601-full', ycbcr(BT601, 0, 255, 255)),
	row('ycbcr-bt601-limited', ycbcr(BT601, 16, 219, 224)),
	row('ycbcr-bt709-full', ycbcr(BT709, 0, 255, 255)),
	row('ycbcr-bt709-limited', ycbcr(BT709, 16, 219, 224)),
	row('ypbpr-bt601', BT601),
	row('ypbpr-bt709', BT709),
	row('yiq', YIQ),
	row('yuv', YUV),
	row('ydbdr', YDBDR),
] as const;

/** Each video space with its conversion through the XYZ hub. */
export const VIDEO_CODECS = VIDEO.map(([name, forward, backward]) => [name, ofSrgb(forward, backward)] as const);

/** Y'CbCr values as 8-bit codes: round half away from zero, clamp; `NaN` gives 0. */
export const ycbcrToCodes = (c: Vec3): Vec3 => map3(c, (v) => (Number.isNaN(v) ? 0 : clamp(roundHalfAway(v), 0, 255) + 0));
