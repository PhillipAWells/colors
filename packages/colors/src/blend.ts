import { ColorError } from './error.js';
import { fmin } from './num.js';
import type { Alpha, Vec3 } from './types.js';

export type BlendMode =
	| 'multiply'
	| 'screen'
	| 'overlay'
	| 'darken'
	| 'lighten'
	| 'color-dodge'
	| 'color-burn'
	| 'hard-light'
	| 'soft-light'
	| 'difference'
	| 'exclusion';

type Channel = (backdrop: number, source: number) => number;

const screen: Channel = (cb, cs) => cb + cs - cb * cs;
const hardLight: Channel = (cb, cs) => (cs <= 0.5 ? cb * (2 * cs) : screen(cb, 2 * cs - 1));

const CHANNELS: ReadonlyMap<BlendMode, Channel> = new Map<BlendMode, Channel>([
	['multiply', (cb, cs) => cb * cs],
	['screen', screen],
	['overlay', (cb, cs) => hardLight(cs, cb)],
	['darken', (cb, cs) => Math.min(cb, cs)],
	['lighten', (cb, cs) => Math.max(cb, cs)],
	['color-dodge', (cb, cs) => (cb === 0 ? 0 : cs === 1 ? 1 : fmin(cb / (1 - cs), 1))],
	['color-burn', (cb, cs) => (cb === 1 ? 1 : cs === 0 ? 0 : 1 - fmin((1 - cb) / cs, 1))],
	['hard-light', hardLight],
	[
		'soft-light',
		(cb, cs) => {
			if (cs <= 0.5) return cb - (1 - 2 * cs) * cb * (1 - cb);
			const d = cb <= 0.25 ? ((16 * cb - 12) * cb + 4) * cb : Math.sqrt(cb);
			return cb + (2 * cs - 1) * (d - cb);
		},
	],
	['difference', (cb, cs) => Math.abs(cb - cs)],
	['exclusion', (cb, cs) => cb + cs - 2 * cb * cs],
]);

/** The W3C blend function, per channel on encoded sRGB. A `NaN` operand gives `NaN`. */
export function blend(backdrop: Vec3, source: Vec3, mode: BlendMode): Vec3 {
	const f = CHANNELS.get(mode);
	if (!f) throw new ColorError('unknown-option', 'unknown blend mode');
	const channel = (cb: number, cs: number): number => (Number.isNaN(cb) || Number.isNaN(cs) ? NaN : f(cb, cs));
	return [channel(backdrop[0], source[0]), channel(backdrop[1], source[1]), channel(backdrop[2], source[2])];
}

function compositeWith(backdrop: Alpha, source: Alpha, mixed: Vec3): Alpha {
	const ab = backdrop.alpha;
	const as = source.alpha;
	const ar = as + ab * (1 - as);
	if (ar === 0) return { color: [0, 0, 0], alpha: 0 };
	const w = as / ar;
	const channel = (i: 0 | 1 | 2): number => (1 - w) * backdrop.color[i] + w * ((1 - ab) * source.color[i] + ab * mixed[i]);
	return { color: [channel(0), channel(1), channel(2)], alpha: ar };
}

/** Blends and composites `source` over `backdrop`, with straight alpha. */
export const composite = (backdrop: Alpha, source: Alpha, mode: BlendMode): Alpha =>
	compositeWith(backdrop, source, blend(backdrop.color, source.color, mode));

/** Porter-Duff source-over, with straight alpha. */
export const sourceOver = (backdrop: Alpha, source: Alpha): Alpha => compositeWith(backdrop, source, source.color);
