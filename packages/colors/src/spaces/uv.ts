import type { Codec } from '../num.js';
import type { Vec3 } from '../types.js';

const denominator = ([x, y, z]: Vec3): number => x + 15 * y + 3 * z;

export const UCS_1960: Codec = {
	toXyz: ([u, v, y]) => (v === 0 ? [0, 0, 0] : [(3 * u * y) / (2 * v), y, (y * (4 - u - 10 * v)) / (2 * v)]),
	fromXyz: (xyz) => {
		const d = denominator(xyz);
		return d === 0 ? [0, 0, xyz[1]] : [(4 * xyz[0]) / d, (6 * xyz[1]) / d, xyz[1]];
	},
};

export const UCS_1976: Codec = {
	toXyz: ([u, v, y]) => (v === 0 ? [0, 0, 0] : [(9 * u * y) / (4 * v), y, (y * (12 - 3 * u - 20 * v)) / (4 * v)]),
	fromXyz: (xyz) => {
		const d = denominator(xyz);
		return d === 0 ? [0, 0, xyz[1]] : [(4 * xyz[0]) / d, (9 * xyz[1]) / d, xyz[1]];
	},
};
