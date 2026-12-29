import { cam16FromRgb8, cam16FromUcs, cam16ToRgb8, type Cam16 } from '../cam16.js';
import { requireFinite } from '../error.js';
import { hctFromRgb8, solveHct, solveRgb8, type Hct } from '../hct.js';
import { wrapDegrees } from '../num.js';
import { lstarFromRgb8, type Rgb8 } from '../tone.js';

function harmonizedHue(design: Hct, source: Hct): number {
	const difference = 180 - Math.abs(Math.abs(design.hue - source.hue) - 180);
	const rotation = Math.min(difference * 0.5, 15);
	return wrapDegrees(design.hue + rotation * (wrapDegrees(source.hue - design.hue) <= 180 ? 1 : -1));
}

/** Rotates the hue of `design` towards `source` by half their difference, at most 15 degrees. */
export function harmonize(design: Hct, source: Hct): Hct {
	requireFinite(source.hue, 'hue');
	requireFinite(design.hue, 'hue');
	return solveHct(harmonizedHue(design, source), design.chroma, design.tone);
}

export function harmonizeRgb8(design: Rgb8, source: Rgb8): Rgb8 {
	const from = hctFromRgb8(design);
	return solveRgb8(harmonizedHue(from, hctFromRgb8(source)), from.chroma, from.tone);
}

function ucsBlend(a: Cam16, to: Rgb8, amount: number): Rgb8 {
	const b = cam16FromRgb8(to);
	const at = (x: number, y: number): number => x + (y - x) * amount;
	return cam16ToRgb8(cam16FromUcs(at(a.jstar, b.jstar), at(a.astar, b.astar), at(a.bstar, b.bstar)));
}

/** Interpolates in CAM16-UCS. */
export const cam16UcsBlend = (from: Rgb8, to: Rgb8, amount: number): Rgb8 => ucsBlend(cam16FromRgb8(from), to, amount);

/** Blends the hue only: chroma and tone stay those of `from`. */
export function hctHueBlend(from: Rgb8, to: Rgb8, amount: number): Rgb8 {
	const cam = cam16FromRgb8(from);
	const blended = cam16FromRgb8(ucsBlend(cam, to, amount));
	return solveRgb8(blended.hue, cam.chroma, lstarFromRgb8(from));
}
