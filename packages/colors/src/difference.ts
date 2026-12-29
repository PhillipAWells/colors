import { ColorError } from './error.js';
import { hueDegrees, nonNegative, toRadians } from './num.js';
import type { Vec3 } from './types.js';

export type Application = 'graphic-arts' | 'textiles';

const POW25_7 = 6103515625;

const distance = (a: Vec3, b: Vec3): number => {
	const dl = a[0] - b[0];
	const da = a[1] - b[1];
	const db = a[2] - b[2];
	return Math.sqrt(dl * dl + da * da + db * db);
};

const hueOrZero = (a: number, b: number): number => (a === 0 && b === 0 ? 0 : hueDegrees(a, b));
const cosDegrees = (x: number): number => Math.cos(toRadians(x));

/** CIE76: the Euclidean distance of two Lab colours. */
export const deltaE76 = (reference: Vec3, sample: Vec3): number => distance(reference, sample);

/** Euclidean distance of two Oklab colours (CSS `deltaEOK`). */
export const deltaEOk = (a: Vec3, b: Vec3): number => distance(a, b);

/** CIE94 of two Lab colours. Not symmetric. */
export function deltaE94(x: Vec3, y: Vec3, application: Application = 'graphic-arts'): number {
	if (application !== 'graphic-arts' && application !== 'textiles') {
		throw new ColorError('unknown-option', 'unknown CIE94 application');
	}
	const [kl, k1, k2] = application === 'textiles' ? [2, 0.048, 0.014] : [1, 0.045, 0.015];
	const c1 = Math.hypot(x[1], x[2]);
	const c2 = Math.hypot(y[1], y[2]);
	const dc = c1 - c2;
	const da = x[1] - y[1];
	const db = x[2] - y[2];
	const dh2 = nonNegative(da * da + db * db - dc * dc);
	const sc = 1 + k1 * c1;
	const sh = 1 + k2 * c1;
	const tl = (x[0] - y[0]) / kl;
	const tc = dc / sc;
	return Math.sqrt(tl * tl + tc * tc + dh2 / (sh * sh));
}

/** CIEDE2000 of two Lab colours, with the parametric factors `kl`, `kc` and `kh`. */
export function deltaE2000(x: Vec3, y: Vec3, factors: { readonly kl?: number; readonly kc?: number; readonly kh?: number } = {}): number {
	const { kl = 1, kc = 1, kh = 1 } = factors;
	const [l1, a1, b1] = x;
	const [l2, a2, b2] = y;
	const cMean7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7;
	const g = 0.5 * (1 - Math.sqrt(cMean7 / (cMean7 + POW25_7)));
	const a1p = (1 + g) * a1;
	const a2p = (1 + g) * a2;
	const c1p = Math.hypot(a1p, b1);
	const c2p = Math.hypot(a2p, b2);
	const h1p = hueOrZero(a1p, b1);
	const h2p = hueOrZero(a2p, b2);
	const chromaProduct = c1p * c2p;
	let dhp = 0;
	if (chromaProduct !== 0) {
		const d = h2p - h1p;
		dhp = d > 180 ? d - 360 : d < -180 ? d + 360 : d;
	}
	const dHp = 2 * Math.sqrt(chromaProduct) * Math.sin(toRadians(dhp / 2));
	const lbp = (l1 + l2) / 2;
	const cbp = (c1p + c2p) / 2;
	const sum = h1p + h2p;
	const hbp = chromaProduct === 0 ? sum : Math.abs(h1p - h2p) <= 180 ? sum / 2 : sum < 360 ? (sum + 360) / 2 : (sum - 360) / 2;
	const t = 1 - 0.17 * cosDegrees(hbp - 30) + 0.24 * cosDegrees(2 * hbp) + 0.32 * cosDegrees(3 * hbp + 6) - 0.2 * cosDegrees(4 * hbp - 63);
	const deltaTheta = 30 * Math.exp(-(((hbp - 275) / 25) * ((hbp - 275) / 25)));
	const cbp7 = cbp ** 7;
	const rc = 2 * Math.sqrt(cbp7 / (cbp7 + POW25_7));
	const lm = (lbp - 50) * (lbp - 50);
	const sl = 1 + (0.015 * lm) / Math.sqrt(20 + lm);
	const sc = 1 + 0.045 * cbp;
	const sh = 1 + 0.015 * cbp * t;
	const rt = -Math.sin(toRadians(2 * deltaTheta)) * rc;
	const tl = (l2 - l1) / (kl * sl);
	const tc = (c2p - c1p) / (kc * sc);
	const th = dHp / (kh * sh);
	return Math.sqrt(nonNegative(tl * tl + tc * tc + th * th + rt * tc * th));
}

/** CMC l:c of two Lab colours, 2:1 by default. Not symmetric. */
export function deltaECmc(x: Vec3, y: Vec3, ratio: { readonly l?: number; readonly c?: number } = {}): number {
	const { l = 2, c = 1 } = ratio;
	const c1 = Math.hypot(x[1], x[2]);
	const c2 = Math.hypot(y[1], y[2]);
	const h1 = hueOrZero(x[1], x[2]);
	const dc = c1 - c2;
	const da = x[1] - y[1];
	const db = x[2] - y[2];
	const dh2 = nonNegative(da * da + db * db - dc * dc);
	const c14 = c1 ** 4;
	const f = Math.sqrt(c14 / (c14 + 1900));
	const t = h1 >= 164 && h1 <= 345 ? 0.56 + Math.abs(0.2 * cosDegrees(h1 + 168)) : 0.36 + Math.abs(0.4 * cosDegrees(h1 + 35));
	const sl = x[0] < 16 ? 0.511 : (0.040975 * x[0]) / (1 + 0.01765 * x[0]);
	const sc = (0.0638 * c1) / (1 + 0.0131 * c1) + 0.638;
	const sh = sc * (f * t + 1 - f);
	const tl = (x[0] - y[0]) / (l * sl);
	const tc = dc / (c * sc);
	return Math.sqrt(tl * tl + tc * tc + dh2 / (sh * sh));
}
