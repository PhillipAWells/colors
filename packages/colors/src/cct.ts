import type { Vec3 } from './types.js';

const MCCAMY_MIN_K = 2000;
const MCCAMY_MAX_K = 12500;
const ROBERTSON_MAX_DUV = 0.05;
const KIM_MIN_K = 1667;
const KIM_MAX_K = 25000;

/** Robertson's isotherms: mired, u, v, slope. */
const ISOTHERMS: readonly (readonly [number, number, number, number])[] = [
	[0.0, 0.18006, 0.26352, -0.24341],
	[10.0, 0.18066, 0.26589, -0.25479],
	[20.0, 0.18133, 0.26846, -0.26876],
	[30.0, 0.18208, 0.27119, -0.28539],
	[40.0, 0.18293, 0.27407, -0.3047],
	[50.0, 0.18388, 0.27709, -0.32675],
	[60.0, 0.18494, 0.28021, -0.35156],
	[70.0, 0.18611, 0.28342, -0.37915],
	[80.0, 0.1874, 0.28668, -0.40955],
	[90.0, 0.1888, 0.28997, -0.44278],
	[100.0, 0.19032, 0.29326, -0.47888],
	[125.0, 0.19462, 0.30141, -0.58204],
	[150.0, 0.19962, 0.30921, -0.70471],
	[175.0, 0.20525, 0.31647, -0.84901],
	[200.0, 0.21142, 0.32312, -1.0182],
	[225.0, 0.21807, 0.32909, -1.2168],
	[250.0, 0.22511, 0.33439, -1.4512],
	[275.0, 0.23247, 0.33904, -1.7298],
	[300.0, 0.2401, 0.34308, -2.0637],
	[325.0, 0.24792, 0.34655, -2.4681],
	[350.0, 0.25591, 0.34951, -2.9641],
	[375.0, 0.264, 0.352, -3.5814],
	[400.0, 0.27218, 0.35407, -4.3633],
	[425.0, 0.28039, 0.35577, -5.3762],
	[450.0, 0.28863, 0.35714, -6.7262],
	[475.0, 0.29685, 0.35823, -8.5955],
	[500.0, 0.30505, 0.35907, -11.324],
	[525.0, 0.3132, 0.35968, -15.628],
	[550.0, 0.32129, 0.36011, -23.325],
	[575.0, 0.32931, 0.36038, -40.77],
	[600.0, 0.33724, 0.36051, -116.45],
];

const signedDistance = (i: number, u: number, v: number): number => {
	const [, iu, iv, slope] = ISOTHERMS[i] as (typeof ISOTHERMS)[number];
	return (v - iv - slope * (u - iu)) / Math.sqrt(1 + slope * slope);
};

interface Located {
	readonly mired: number;
	readonly duv: number;
}

function locate(u: number, v: number): Located | undefined {
	for (let i = 0; i + 1 < ISOTHERMS.length; i++) {
		const lo = signedDistance(i, u, v);
		const hi = signedDistance(i + 1, u, v);
		if (lo * hi <= 0) {
			const [loMired, loU, loV] = ISOTHERMS[i] as (typeof ISOTHERMS)[number];
			const [hiMired, hiU, hiV] = ISOTHERMS[i + 1] as (typeof ISOTHERMS)[number];
			const p = lo - hi === 0 ? 0 : lo / (lo - hi);
			const mired = loMired + p * (hiMired - loMired);
			if (!Number.isFinite(mired) || mired <= 0) return undefined;
			const locusU = loU + p * (hiU - loU);
			const locusV = loV + p * (hiV - loV);
			const distance = Math.hypot(u - locusU, v - locusV);
			if (!(distance <= ROBERTSON_MAX_DUV)) return undefined;
			return { mired, duv: v >= locusV ? distance : -distance };
		}
	}
	return undefined;
}

const chromaticity = ([x, y, z]: Vec3): [number, number] => [x / (x + y + z), y / (x + y + z)];

function locateXyz(xyz: Vec3): Located | undefined {
	const [x, y] = chromaticity(xyz);
	const denominator = 12 * y - 2 * x + 3;
	return locate((4 * x) / denominator, (6 * y) / denominator);
}

/** McCamy's approximation of the correlated colour temperature, in kelvin. */
export function mccamy(xyz: Vec3): number | undefined {
	const [x, y] = chromaticity(xyz);
	const n = (x - 0.332) / (0.1858 - y);
	const cct = ((449 * n + 3525) * n + 6823.3) * n + 5520.33;
	return cct >= MCCAMY_MIN_K && cct <= MCCAMY_MAX_K ? cct : undefined;
}

/** Robertson's correlated colour temperature, in kelvin. */
export function robertson(xyz: Vec3): number | undefined {
	const located = locateXyz(xyz);
	return located && 1e6 / located.mired;
}

/** Signed distance from the Planckian locus in the CIE 1960 diagram, positive above it. */
export const duv = (xyz: Vec3): number | undefined => locateXyz(xyz)?.duv;

/** The CIE 1931 `[x, y]` of a Planckian temperature (Kim et al. 2002). */
export function xyFromCct(cct: number): [number, number] | undefined {
	if (!(cct >= KIM_MIN_K && cct <= KIM_MAX_K)) return undefined;
	const t = cct;
	const x =
		t <= 4000
			? -0.2661239e9 / (t * t * t) - 0.2343589e6 / (t * t) + 0.8776956e3 / t + 0.17991
			: -3.0258469e9 / (t * t * t) + 2.1070379e6 / (t * t) + 0.2226347e3 / t + 0.24039;
	const y =
		t <= 2222
			? -1.1063814 * x * x * x - 1.3481102 * x * x + 2.18555832 * x - 0.20219683
			: t <= 4000
				? -0.9549476 * x * x * x - 1.37418593 * x * x + 2.09137015 * x - 0.16748867
				: 3.081758 * x * x * x - 5.8733867 * x * x + 3.75112997 * x - 0.37001483;
	return [x, y];
}
