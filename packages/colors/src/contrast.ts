import { ColorError } from './error.js';
import type { Vec3 } from './types.js';

export type WcagLevel = 'aa' | 'aaa';
export type TextSize = 'normal' | 'large';

const RATIOS: ReadonlyMap<string, number> = new Map([
	['aa/normal', 4.5],
	['aa/large', 3],
	['aaa/normal', 7],
	['aaa/large', 4.5],
]);

const linearize = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** WCAG 2.2 relative luminance of an encoded sRGB colour. */
export const relativeLuminance = ([r, g, b]: Vec3): number => 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);

export function contrastRatioFromLuminance(l1: number, l2: number): number {
	const [lighter, darker] = l1 >= l2 ? [l1, l2] : [l2, l1];
	return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG contrast ratio of two encoded sRGB colours; symmetric. */
export const contrastRatio = (a: Vec3, b: Vec3): number => contrastRatioFromLuminance(relativeLuminance(a), relativeLuminance(b));

export function requiredRatio(level: WcagLevel = 'aa', size: TextSize = 'normal'): number {
	const ratio = RATIOS.get(`${level}/${size}`);
	if (ratio === undefined) throw new ColorError('unknown-option', 'unknown WCAG level or text size');
	return ratio;
}

/** Inclusive threshold, no rounding; `NaN` never passes. */
export const passes = (ratio: number, level: WcagLevel = 'aa', size: TextSize = 'normal'): boolean => ratio >= requiredRatio(level, size);

export const meetsWcag = (a: Vec3, b: Vec3, level: WcagLevel = 'aa', size: TextSize = 'normal'): boolean =>
	passes(contrastRatio(a, b), level, size);
