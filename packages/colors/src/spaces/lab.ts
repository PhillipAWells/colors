import { adaptationMatrix } from '../adapt.js';
import { D50, D65 } from '../illuminant.js';
import { mulVec } from '../mat3.js';
import { fromPolar, toPolar, type Codec } from '../num.js';
import type { Vec3 } from '../types.js';

/** The CIE rationals 216/24389 and 24389/27. */
export const EPSILON = 216 / 24389;
export const KAPPA = 24389 / 27;
/** `KAPPA * EPSILON`. */
export const KAPPA_EPSILON = 8;

const labF = (t: number): number => (t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116);

function labFInverse(f: number): number {
	const cube = f * f * f;
	return cube > EPSILON ? cube : (116 * f - 16) / KAPPA;
}

/** A codec for a space defined relative to `white`: it adapts to and from the D65 hub with Bradford. */
export function relativeTo(white: Vec3, local: Codec): Codec {
	if (white === D65) return local;
	const toHub = adaptationMatrix(white, D65);
	const fromHub = adaptationMatrix(D65, white);
	return {
		toXyz: (c) => mulVec(toHub, local.toXyz(c)),
		fromXyz: (xyz) => local.fromXyz(mulVec(fromHub, xyz)),
	};
}

/** Lab relative to `white`, with no adaptation. */
export function labLocal(white: Vec3): Codec {
	return {
		toXyz: ([l, a, b]) => {
			const fy = (l + 16) / 116;
			const fx = a / 500 + fy;
			const fz = fy - b / 200;
			const y = l > KAPPA_EPSILON ? fy * fy * fy : l / KAPPA;
			return [labFInverse(fx) * white[0], y * white[1], labFInverse(fz) * white[2]];
		},
		fromXyz: ([x, y, z]) => {
			const fx = labF(x / white[0]);
			const fy = labF(y / white[1]);
			const fz = labF(z / white[2]);
			return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
		},
	};
}

export const labToLch = ([l, a, b]: Vec3): Vec3 => {
	const { chroma, hue } = toPolar(a, b);
	return [l, chroma, hue];
};

export const lchToLab = ([l, c, h]: Vec3): Vec3 => [l, ...fromPolar(c, h)];

/** The cylindrical form of an opponent space. */
export const polar = (base: Codec): Codec => ({
	toXyz: (c) => base.toXyz(lchToLab(c)),
	fromXyz: (xyz) => labToLch(base.fromXyz(xyz)),
});

export const LAB_D50 = relativeTo(D50, labLocal(D50));
export const LAB_D65 = labLocal(D65);
export const LCH_D50 = polar(LAB_D50);
export const LCH_D65 = polar(LAB_D65);
