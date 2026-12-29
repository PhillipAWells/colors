import type { Codec } from '../num.js';

export const XYY: Codec = {
	toXyz: ([x, y, luminance]) => (y === 0 ? [0, 0, 0] : [(x / y) * luminance, luminance, ((1 - x - y) / y) * luminance]),
	fromXyz: ([x, y, z]) => {
		const sum = x + y + z;
		return sum === 0 ? [0, 0, y] : [x / sum, y / sum, y];
	},
};
