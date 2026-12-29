import { deltaEOk } from './difference.js';
import { ColorError } from './error.js';
import { clamp, map3 } from './num.js';
import { RGB_SPACES, type RgbSpace } from './rgb/spaces.js';
import { labToLch, lchToLab } from './spaces/lab.js';
import { OKLAB } from './spaces/oklab.js';
import type { RgbSpaceName, Vec3 } from './types.js';

export type GamutStrategy = 'clip' | 'oklch-chroma';

const DEFAULT_EPSILON = 1e-6;
const JND = 0.02;
const SEARCH_EPSILON = 1e-4;

function lookup(name: RgbSpaceName): RgbSpace {
	const space = RGB_SPACES.get(name);
	if (!space) throw new ColorError('unknown-space', 'unknown RGB space');
	return space;
}

const within = (linear: Vec3, eps: number): boolean => linear.every((x) => x >= -eps && x <= 1 + eps);
const clip = (linear: Vec3): Vec3 => map3(linear, (x) => clamp(x, 0, 1));

/** Whether an XYZ colour is within `eps` of the gamut, in linear light. `NaN` is never inside. */
export const inGamut = (xyz: Vec3, rgbSpace: RgbSpaceName, eps: number = DEFAULT_EPSILON): boolean =>
	within(lookup(rgbSpace).linear.fromXyz(xyz), eps);

/** The CSS Color 4 chroma reduction, on linear RGB. */
function reduceChroma(space: RgbSpace, origin: Vec3): Vec3 {
	const oklabOf = (linear: Vec3): Vec3 => OKLAB.fromXyz(space.linear.toXyz(linear));
	const [l, c, h] = labToLch(oklabOf(origin));
	if (l >= 1) return [1, 1, 1];
	if (l <= 0) return [0, 0, 0];
	let clipped = clip(origin);
	if (deltaEOk(oklabOf(clipped), lchToLab([l, c, h])) < JND) return clipped;
	let min = 0;
	let max = c;
	let minInGamut = true;
	while (max - min > SEARCH_EPSILON) {
		const chroma = (min + max) / 2;
		const current = lchToLab([l, chroma, h]);
		const candidate = space.linear.fromXyz(OKLAB.toXyz(current));
		if (minInGamut && within(candidate, DEFAULT_EPSILON)) {
			min = chroma;
			continue;
		}
		clipped = clip(candidate);
		const distance = deltaEOk(oklabOf(clipped), current);
		if (distance < JND) {
			if (JND - distance < SEARCH_EPSILON) return clipped;
			minInGamut = false;
			min = chroma;
		} else {
			max = chroma;
		}
	}
	return clipped;
}

/** Maps an XYZ colour into a gamut and returns it encoded in that RGB space. */
export function gamutMap(xyz: Vec3, rgbSpace: RgbSpaceName, strategy: GamutStrategy = 'oklch-chroma'): Vec3 {
	if (strategy !== 'clip' && strategy !== 'oklch-chroma') throw new ColorError('unknown-option', 'unknown gamut strategy');
	const space = lookup(rgbSpace);
	const linear = space.linear.fromXyz(xyz);
	let mapped: Vec3;
	if (!linear.every(Number.isFinite)) mapped = linear;
	else if (within(linear, DEFAULT_EPSILON) || strategy === 'clip') mapped = clip(linear);
	else mapped = reduceChroma(space, linear);
	return map3(mapped, space.encode);
}
