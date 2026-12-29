import type { Mat3, Vec3 } from './types.js';

export const IDENTITY: Mat3 = matrix([1, 0, 0], [0, 1, 0], [0, 0, 1]);

/** A frozen matrix from its rows. */
export function matrix(a: Vec3, b: Vec3, c: Vec3): Mat3 {
	return Object.freeze<Mat3>([Object.freeze(a), Object.freeze(b), Object.freeze(c)]);
}

export const diagonal = (d: Vec3): Mat3 => matrix([d[0], 0, 0], [0, d[1], 0], [0, 0, d[2]]);

export function mulVec(m: Mat3, v: Vec3): Vec3 {
	return [
		m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
		m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
		m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
	];
}

export function mul(a: Mat3, b: Mat3): Mat3 {
	const row = (r: Vec3): Vec3 => [
		r[0] * b[0][0] + r[1] * b[1][0] + r[2] * b[2][0],
		r[0] * b[0][1] + r[1] * b[1][1] + r[2] * b[2][1],
		r[0] * b[0][2] + r[1] * b[1][2] + r[2] * b[2][2],
	];
	return matrix(row(a[0]), row(a[1]), row(a[2]));
}

/** The inverse of a constant, non-singular matrix. */
export function inverse(m: Mat3): Mat3 {
	const [[a, b, c], [d, e, f], [g, h, i]] = m;
	const A = e * i - f * h;
	const B = f * g - d * i;
	const C = d * h - e * g;
	const det = a * A + b * B + c * C;
	if (det === 0) throw new RangeError('singular matrix');
	return matrix(
		[A / det, (c * h - b * i) / det, (b * f - c * e) / det],
		[B / det, (a * i - c * g) / det, (c * d - a * f) / det],
		[C / det, (b * g - a * h) / det, (a * e - b * d) / det],
	);
}
