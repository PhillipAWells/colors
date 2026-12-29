import { requireFinite } from '../error.js';
import { hct, hctFromRgb8, isYellowHue, solveHct, solveRgb8, type Hct } from '../hct.js';
import type { Rgb8 } from '../tone.js';
import { parseHex } from './hex.js';

/** The tones of a Material 3 palette. */
export const M3_TONE_STOPS: readonly number[] = Object.freeze([0, 10, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 95, 98, 99, 100]);

/** The tone at which the hue reaches the wanted chroma, preferring tones near 50. */
function keyColorOf(hue: number, chroma: number): Hct {
	const maxChroma = (tone: number): number => solveHct(hue, 200, tone).chroma;
	let lower = 0;
	let upper = 100;
	while (lower < upper) {
		const mid = Math.floor((lower + upper) / 2);
		const atMid = maxChroma(mid);
		if (atMid >= chroma - 0.01) {
			if (Math.abs(lower - 50) < Math.abs(upper - 50)) upper = mid;
			else if (mid === lower) break;
			else lower = mid;
		} else if (atMid < maxChroma(mid + 1)) lower = mid + 1;
		else upper = mid;
	}
	return solveHct(hue, chroma, lower);
}

function average(a: Rgb8, b: Rgb8): Rgb8 {
	return [Math.ceil((a[0] + b[0]) / 2), Math.ceil((a[1] + b[1]) / 2), Math.ceil((a[2] + b[2]) / 2)];
}

/** One hue and chroma across every tone. Immutable. */
export class TonalPalette {
	readonly hue: number;
	readonly chroma: number;
	#key: Hct | undefined;

	/** `key`, when omitted, is searched for on first use. */
	private constructor(hue: number, chroma: number, key?: Hct) {
		this.hue = hue;
		this.chroma = chroma;
		this.#key = key;
		Object.freeze(this);
	}

	static of(hue: number, chroma: number): TonalPalette {
		requireFinite(hue, 'hue');
		requireFinite(chroma, 'chroma');
		return new TonalPalette(hue, chroma);
	}

	/** A palette whose key colour is `color`. */
	static fromHct(color: Hct): TonalPalette {
		requireFinite(color.hue, 'hue');
		requireFinite(color.chroma, 'chroma');
		requireFinite(color.tone, 'tone');
		return new TonalPalette(color.hue, color.chroma, hct(color.hue, color.chroma, color.tone));
	}

	static fromRgb8(rgb: Rgb8): TonalPalette {
		return TonalPalette.fromHct(hctFromRgb8(rgb));
	}

	static fromHex(text: string): TonalPalette {
		return TonalPalette.fromRgb8(parseHex(text));
	}

	keyColor(): Hct {
		return (this.#key ??= keyColorOf(this.hue, this.chroma));
	}

	/** The colour of a tone, clamped to `[0, 100]`; `NaN` gives tone 0. */
	rgb8(tone: number): Rgb8 {
		const clamped = Number.isNaN(tone) ? 0 : Math.min(Math.max(tone, 0), 100);
		// Tone 99 of a yellow is not reliable: it is the average of its neighbours.
		if (clamped === 99 && isYellowHue(this.hue)) return average(this.rgb8(98), this.rgb8(100));
		return solveRgb8(this.hue, this.chroma, clamped);
	}

	tone(tone: number): Hct {
		return hctFromRgb8(this.rgb8(tone));
	}

	/** The 16 colours of `M3_TONE_STOPS`. */
	m3Rgb8(): Rgb8[] {
		return M3_TONE_STOPS.map((tone) => this.rgb8(tone));
	}
}
