import { ColorError } from './error.js';
import { ACHROMATIC_EPSILON, lerp, wrapDegrees } from './num.js';
import { RGB_SPACES } from './rgb/spaces.js';
import type { LinearRgbSpaceName, RgbSpaceName, Vec3 } from './types.js';

export type HueInterpolation = 'shorter' | 'longer' | 'increasing' | 'decreasing';

/** The spaces that can be mixed in. */
export type MixSpaceName =
	| RgbSpaceName
	| LinearRgbSpaceName
	| 'lab-d50'
	| 'lab-d65'
	| 'lch-d50'
	| 'lch-d65'
	| 'oklab'
	| 'oklch'
	| 'hsl'
	| 'hsv'
	| 'hwb'
	| 'okhsl'
	| 'okhsv'
	| 'okhwb';

interface Shape {
	readonly hueIndex?: 0 | 2;
	/** Whether the hue of this colour carries no information. */
	readonly powerless: (c: Vec3) => boolean;
}

const flat: Shape = { powerless: () => false };
const lch: Shape = { hueIndex: 2, powerless: (c) => Math.abs(c[1]) < ACHROMATIC_EPSILON };
const hsl: Shape = { hueIndex: 0, powerless: (c) => Math.abs(c[1]) < ACHROMATIC_EPSILON };
const hwb: Shape = { hueIndex: 0, powerless: (c) => c[1] + c[2] >= 1 };

const SHAPES: ReadonlyMap<string, Shape> = new Map<MixSpaceName, Shape>([
	...[...RGB_SPACES.keys()].flatMap((name): [MixSpaceName, Shape][] => [
		[name, flat],
		[`${name}-linear`, flat],
	]),
	['lab-d50', flat],
	['lab-d65', flat],
	['oklab', flat],
	['lch-d50', lch],
	['lch-d65', lch],
	['oklch', lch],
	['hsl', hsl],
	['hsv', hsl],
	['hwb', hwb],
	['okhsl', hsl],
	['okhsv', hsl],
	['okhwb', hwb],
]);

const METHODS: ReadonlySet<string> = new Set<HueInterpolation>(['shorter', 'longer', 'increasing', 'decreasing']);

function mixHue(a: number, b: number, t: number, method: HueInterpolation): number {
	const h1 = wrapDegrees(a);
	let h2 = wrapDegrees(b);
	const d = h2 - h1;
	if (method === 'shorter') {
		if (d > 180) h2 -= 360;
		else if (d < -180) h2 += 360;
	} else if (method === 'longer') {
		if (d > 0 && d < 180) h2 -= 360;
		else if (d <= 0 && d > -180) h2 += 360;
	} else if (method === 'increasing') {
		if (d < 0) h2 += 360;
	} else if (d > 0) {
		h2 -= 360;
	}
	return wrapDegrees(lerp(h1, h2, t));
}

function shapeOf(space: MixSpaceName): Shape {
	const shape = SHAPES.get(space);
	if (!shape) throw new ColorError('unsupported-space', 'this space cannot be mixed in');
	return shape;
}

/**
 * Interpolates two colours of `space`. `t` is not clamped. The hue of an achromatic
 * colour is powerless and takes the other colour's hue.
 */
export function mix(a: Vec3, b: Vec3, t: number, space: MixSpaceName, hue: HueInterpolation = 'shorter'): Vec3 {
	const { hueIndex, powerless } = shapeOf(space);
	if (!METHODS.has(hue)) throw new ColorError('unknown-option', 'unknown hue interpolation');
	if (a.length !== 3 || b.length !== 3) throw new ColorError('component-count', 'expected 3 components');
	const x: [number, number, number] = [a[0], a[1], a[2]];
	const y: [number, number, number] = [b[0], b[1], b[2]];
	if (hueIndex !== undefined) {
		const xPowerless = powerless(a);
		const yPowerless = powerless(b);
		if (xPowerless && !yPowerless) x[hueIndex] = y[hueIndex];
		else if (yPowerless && !xPowerless) y[hueIndex] = x[hueIndex];
	}
	const channel = (i: 0 | 1 | 2): number => (i === hueIndex ? mixHue(x[i], y[i], t, hue) : lerp(x[i], y[i], t));
	return [channel(0), channel(1), channel(2)];
}

/** Throws unless `space` can be mixed in. */
export const assertMixSpace = (space: MixSpaceName): void => void shapeOf(space);
