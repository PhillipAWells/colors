import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import {
	createViewingConditions,
	hct,
	hctFromRgb8,
	parseHex,
	solveHct,
	toHex,
	type Hct,
	type Rgb8,
	type TonalPalette,
	type ViewingConditions,
} from '../../src/index.js';

const ROOT = new URL('../../../../testdata/vectors/material/', import.meta.url);

export interface Group {
	name: string;
	// Rows are heterogeneous tuples or objects, described by each group.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	rows: any[];
	roles?: string[];
	tones?: number[];
	seed_indices?: number[];
	contrast_level?: number;
}

export interface File {
	vectors: Group[];
	seeds_hex: string[];
	roles: string[];
	m3_tone_stops: number[];
}

export const load = (file: string): File => JSON.parse(readFileSync(new URL(`${file}.json`, ROOT), 'utf8')) as File;

/** Conditions named like `d65_lum11.72_bg50_surround1_nodisc` in the vectors. */
export function viewingConditions(name: string): ViewingConditions {
	const match = /^(d50|d65)_lum([\d.]+)_bg([\d.]+)_surround([\d.]+)_(disc|nodisc)$/.exec(name);
	if (!match) throw new Error(`no viewing conditions ${name}`);
	const [, white, luminance, background, surround, discount] = match;
	return createViewingConditions({
		whitePoint: white === 'd65' ? [95.047, 100, 108.883] : [96.422, 100, 82.521],
		adaptingLuminance: Number(luminance),
		backgroundLstar: Number(background),
		surround: Number(surround),
		discountingIlluminant: discount === 'disc',
	});
}

export function group(data: File, name: string): Group {
	const found = data.vectors.find((g) => g.name === name);
	if (!found) throw new Error(`no group ${name}`);
	return found;
}

/** Numbers of the vectors are compared within `1e-6`, hues on the shortest arc. */
export function near(actual: number, expected: number, label = '', isHue = false): void {
	let difference = Math.abs(actual - expected);
	if (isHue) difference = Math.min(difference, 360 - difference);
	expect(difference, `${label}: ${actual} against ${expected}`).toBeLessThanOrEqual(1e-6);
}

export function nearHct(actual: Hct, [hue, chroma, tone]: number[], label = ''): void {
	near(actual.hue, hue as number, `${label} hue`, true);
	near(actual.chroma, chroma as number, `${label} chroma`);
	near(actual.tone, tone as number, `${label} tone`);
}

/** A list of colours as one string of `rrggbb` values. */
export const concat = (colors: readonly Rgb8[]): string => colors.map((c) => toHex(c).slice(1)).join('');

export const tones = (palette: TonalPalette, stops: readonly number[]): string => concat(stops.map((t) => palette.rgb8(t)));

export const rgb = (text: string): Rgb8 => parseHex(text);
export const hctOf = (text: string): Hct => hctFromRgb8(parseHex(text));
export { hct, solveHct, toHex };
