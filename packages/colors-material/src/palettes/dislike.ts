import { solveHct, type Hct } from '../hct.js';

/** Rounds halves upwards. */
export const roundHalfUp = (x: number): number => Math.floor(x + 0.5);

/** Whether a colour is a dark yellow-green, which people tend to dislike. */
export function isDisliked({ hue, chroma, tone }: Hct): boolean {
	const h = roundHalfUp(hue);
	return h >= 90 && h <= 111 && roundHalfUp(chroma) > 16 && roundHalfUp(tone) < 65;
}

/** A disliked colour lightened to tone 70; any other colour unchanged. */
export function fixIfDisliked(color: Hct): Hct {
	return isDisliked(color) ? solveHct(color.hue, color.chroma, 70) : color;
}
