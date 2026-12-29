import { D65 } from '../illuminant.js';
import type { Codec } from '../num.js';
import type { Vec3 } from '../types.js';
import { EPSILON, KAPPA, KAPPA_EPSILON, polar } from './lab.js';

function chromaticity([x, y, z]: Vec3): [number, number] | undefined {
	const denominator = x + 15 * y + 3 * z;
	return denominator === 0 ? undefined : [(4 * x) / denominator, (9 * y) / denominator];
}

const [U_WHITE, V_WHITE] = chromaticity(D65) ?? [0, 0];

export const LUV_D65: Codec = {
	toXyz: ([l, u, v]) => {
		if (l === 0) return [0, 0, 0];
		let ratio: number;
		if (l > KAPPA_EPSILON) {
			const f = (l + 16) / 116;
			ratio = f * f * f;
		} else {
			ratio = l / KAPPA;
		}
		const y = ratio * D65[1];
		const uPrime = u / (13 * l) + U_WHITE;
		const vPrime = v / (13 * l) + V_WHITE;
		if (vPrime === 0) return [0, y, 0];
		return [(y * 9 * uPrime) / (4 * vPrime), y, (y * (12 - 3 * uPrime - 20 * vPrime)) / (4 * vPrime)];
	},
	fromXyz: (xyz) => {
		const ratio = xyz[1] / D65[1];
		const l = ratio > EPSILON ? 116 * Math.cbrt(ratio) - 16 : KAPPA * ratio;
		const uv = chromaticity(xyz);
		return uv ? [l, 13 * l * (uv[0] - U_WHITE), 13 * l * (uv[1] - V_WHITE)] : [l, 0, 0];
	},
};

export const LCHUV_D65 = polar(LUV_D65);
