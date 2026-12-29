import { D65 } from '../illuminant.js';
import type { Codec } from '../num.js';

const [XN, YN, ZN] = D65;
const KA = (175 / 198.04) * (100 * (XN + YN));
const KB = (70 / 218.11) * (100 * (YN + ZN));

export const HUNTERLAB_D65: Codec = {
	toXyz: ([l, a, b]) => {
		const root = l / 100;
		const yr = root * root;
		const xr = (a / KA) * root + yr;
		const zr = yr - (b / KB) * root;
		return [xr * XN, yr * YN, zr * ZN];
	},
	fromXyz: ([x, y, z]) => {
		const xr = x / XN;
		const yr = y / YN;
		const zr = z / ZN;
		const root = Math.sqrt(yr);
		if (root === 0) return [0, 0, 0];
		return [100 * root, KA * ((xr - yr) / root), KB * ((yr - zr) / root)];
	},
};
