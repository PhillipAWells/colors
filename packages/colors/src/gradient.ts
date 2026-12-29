import { ColorError } from './error.js';
import { assertMixSpace, mix, type HueInterpolation, type MixSpaceName } from './mix.js';
import type { Vec3 } from './types.js';

export interface ColorStop {
	readonly position: number;
	readonly color: Vec3;
}

export interface Gradient {
	/** In ascending position; never empty. */
	readonly stops: readonly ColorStop[];
	/** The colour at `t`. Before the first stop and after the last, the end colours; `NaN` gives the first. */
	sample(t: number, hue?: HueInterpolation): Vec3;
}

const isStop = (value: Vec3 | ColorStop): value is ColorStop => !Array.isArray(value);

/**
 * A gradient in `space`, from stops or from colours spread evenly over `[0, 1]`.
 * Equal positions keep their input order, which makes a hard edge.
 */
export function createGradient(input: readonly ColorStop[] | readonly Vec3[], space: MixSpaceName): Gradient {
	assertMixSpace(space);
	if (input.length === 0) throw new ColorError('empty-gradient', 'a gradient needs at least one stop');
	const last = input.length - 1;
	const stops = Object.freeze(
		input
			.map((value: Vec3 | ColorStop, i): ColorStop => {
				const stop = isStop(value) ? value : { position: last === 0 ? 0 : i / last, color: value };
				if (!Number.isFinite(stop.position)) {
					throw new ColorError('invalid-position', 'gradient stop positions must be finite');
				}
				const [a, b, c] = stop.color;
				return Object.freeze({ position: stop.position, color: Object.freeze<Vec3>([a, b, c]) });
			})
			.sort((a, b) => a.position - b.position),
	);
	const first = stops[0] as ColorStop;
	const end = stops[last] as ColorStop;
	return Object.freeze({
		stops,
		sample(t: number, hue: HueInterpolation = 'shorter'): Vec3 {
			if (Number.isNaN(t) || t <= first.position) return first.color;
			if (t >= end.position) return end.color;
			const upper = stops.findIndex((stop) => stop.position > t);
			const lo = stops[upper - 1] as ColorStop;
			const hi = stops[upper] as ColorStop;
			return mix(lo.color, hi.color, (t - lo.position) / (hi.position - lo.position), space, hue);
		},
	});
}
