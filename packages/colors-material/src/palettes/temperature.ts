import { ColorError } from '@pawells/colors';
import { hct, hctFromRgb8, hctToRgb8, solveRgb8, type Hct } from '../hct.js';
import { labF, wrapDegrees } from '../num.js';
import { xyzFromRgb8, type Rgb8 } from '../tone.js';
import { WHITE_POINT_D65 } from '../viewing.js';
import { roundHalfUp } from './dislike.js';

const HUE_COUNT = 361;
/** The largest `count` and `divisions` of `analogous`. */
export const MAX_ANALOGOUS = 360;

function rawTemperatureRgb8(rgb: Rgb8): number {
	const [x, y, z] = xyzFromRgb8(rgb);
	const fy = labF(y / WHITE_POINT_D65[1]);
	const a = 500 * (labF(x / WHITE_POINT_D65[0]) - fy);
	const b = 200 * (fy - labF(z / WHITE_POINT_D65[2]));
	const hue = wrapDegrees((Math.atan2(b, a) * 180) / Math.PI);
	const chroma = Math.sqrt(a * a + b * b);
	return -0.5 + 0.02 * chroma ** 1.07 * Math.cos((wrapDegrees(hue - 50) * Math.PI) / 180);
}

const sameColor = (a: Hct, b: Hct): boolean => a.hue === b.hue && a.chroma === b.chroma && a.tone === b.tone;

function requireCount(value: number): void {
	if (!(Number.isInteger(value) && value >= 0 && value <= MAX_ANALOGOUS)) {
		throw new ColorError('out-of-range', `count and divisions are integers from 0 to ${MAX_ANALOGOUS}`);
	}
}

/**
 * How warm or cold the hues are at the chroma and tone of one input colour. The work is
 * done once, in the constructor: 361 solver calls.
 */
export class TemperatureCache {
	readonly input: Hct;
	/** One colour per degree from 0 to 360. */
	readonly hctsByHue: readonly Hct[];
	readonly #temperatures: readonly number[];
	readonly #inputTemperature: number;
	readonly #warmest: number;
	readonly #coldest: number;

	constructor(input: Hct) {
		this.input = hct(input.hue, input.chroma, input.tone);
		const colors: Rgb8[] = [];
		for (let degrees = 0; degrees < HUE_COUNT; degrees++) colors.push(solveRgb8(degrees, input.chroma, input.tone));
		this.hctsByHue = Object.freeze(colors.map(hctFromRgb8));
		this.#temperatures = colors.map(rawTemperatureRgb8);
		this.#inputTemperature = rawTemperatureRgb8(hctToRgb8(input));
		// The input takes part too, at the index after the last hue.
		let coldest = 0;
		let warmest = 0;
		for (let i = 1; i <= HUE_COUNT; i++) {
			if (this.#temperatureAt(i) < this.#temperatureAt(coldest)) coldest = i;
			if (this.#temperatureAt(i) >= this.#temperatureAt(warmest)) warmest = i;
		}
		this.#coldest = coldest;
		this.#warmest = warmest;
		Object.freeze(this);
	}

	static rawTemperature(color: Hct): number {
		return rawTemperatureRgb8(hctToRgb8(color));
	}

	/** Whether `angle` lies on the arc that runs from `a` to `b`. */
	static isBetween(angle: number, a: number, b: number): boolean {
		return a < b ? a <= angle && angle <= b : a <= angle || angle <= b;
	}

	static #hueIndex(hue: number): number {
		return Math.min(roundHalfUp(wrapDegrees(hue)) || 0, HUE_COUNT - 1);
	}

	#at(index: number): Hct {
		return this.hctsByHue[index] ?? this.input;
	}

	#temperatureAt(index: number): number {
		return this.#temperatures[index] ?? this.#inputTemperature;
	}

	#relative(temperature: number): number {
		const coldest = this.#temperatureAt(this.#coldest);
		const range = this.#temperatureAt(this.#warmest) - coldest;
		return range === 0 ? 0.5 : (temperature - coldest) / range;
	}

	#relativeAt(index: number): number {
		return this.#relative(this.#temperatureAt(index));
	}

	warmest(): Hct {
		return this.#at(this.#warmest);
	}

	coldest(): Hct {
		return this.#at(this.#coldest);
	}

	/** 0 for the coldest hue, 1 for the warmest. */
	inputRelativeTemperature(): number {
		return this.#relative(this.#inputTemperature);
	}

	relativeTemperature(color: Hct): number {
		if (sameColor(color, this.input)) return this.inputRelativeTemperature();
		const index = this.hctsByHue.findIndex((candidate) => sameColor(candidate, color));
		return this.#relative(index >= 0 ? this.#temperatureAt(index) : TemperatureCache.rawTemperature(color));
	}

	/** The hue on the other side of the temperature range. */
	complement(): Hct {
		const coldest = this.coldest().hue;
		const warmest = this.warmest().hue;
		const coldToWarm = TemperatureCache.isBetween(this.input.hue, coldest, warmest);
		const [start, end] = coldToWarm ? [warmest, coldest] : [coldest, warmest];
		const wanted = 1 - this.inputRelativeTemperature();
		let smallest = 1000;
		let answer = this.#at(TemperatureCache.#hueIndex(this.input.hue));
		for (let addend = 0; addend <= 360; addend++) {
			const hue = wrapDegrees(start + addend);
			if (!TemperatureCache.isBetween(hue, start, end)) continue;
			const index = TemperatureCache.#hueIndex(hue);
			const error = Math.abs(wanted - this.#relativeAt(index));
			if (error < smallest) {
				smallest = error;
				answer = this.#at(index);
			}
		}
		return answer;
	}

	/** `count` colours around the input, from a wheel of `divisions` equal temperature steps. */
	analogous(count = 5, divisions = 12): Hct[] {
		requireCount(count);
		requireCount(divisions);
		const startHue = TemperatureCache.#hueIndex(this.input.hue);
		const startRelative = this.#relativeAt(startHue);
		let last = startRelative;
		let absoluteTotal = 0;
		for (let i = 0; i < 360; i++) {
			const temperature = this.#relativeAt((startHue + i) % 360);
			absoluteTotal += Math.abs(temperature - last);
			last = temperature;
		}
		const step = absoluteTotal / divisions;
		const all: Hct[] = [this.#at(startHue)];
		let total = 0;
		last = startRelative;
		let addend = 1;
		while (all.length < divisions) {
			const index = (startHue + addend) % 360;
			const color = this.#at(index);
			const temperature = this.#relativeAt(index);
			total += Math.abs(temperature - last);
			let satisfied = total >= all.length * step;
			let extra = 1;
			while (satisfied && all.length < divisions) {
				all.push(color);
				satisfied = total >= (all.length + extra) * step;
				extra++;
			}
			last = temperature;
			addend++;
			if (addend > 360) {
				while (all.length < divisions) all.push(color);
				break;
			}
		}
		const length = all.length;
		const before = Math.max(count - 1, 0) >> 1;
		const after = Math.max(count - before - 1, 0);
		const answers: Hct[] = [];
		for (let i = before; i >= 1; i--) answers.push(all[(length - (i % length)) % length] as Hct);
		answers.push(this.input);
		for (let i = 1; i <= after; i++) answers.push(all[i % length] as Hct);
		return answers;
	}
}
