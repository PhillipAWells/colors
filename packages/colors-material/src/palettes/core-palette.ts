import { hctFromRgb8 } from '../hct.js';
import { wrapDegrees } from '../num.js';
import type { Rgb8 } from '../tone.js';
import { TonalPalette } from './tonal.js';

export const ERROR_HUE = 25;
export const ERROR_CHROMA = 84;

/** `content` keeps the chroma of the source; `standard` uses fixed chromas. */
export type PaletteVariant = 'standard' | 'content';

/** The colours that define a custom core palette. */
export interface CoreColors {
	readonly primary: Rgb8;
	readonly secondary?: Rgb8;
	readonly tertiary?: Rgb8;
	readonly error?: Rgb8;
	readonly neutral?: Rgb8;
	readonly neutralVariant?: Rgb8;
}

export interface CorePalette {
	readonly a1: TonalPalette;
	readonly a2: TonalPalette;
	readonly a3: TonalPalette;
	readonly n1: TonalPalette;
	readonly n2: TonalPalette;
	readonly error: TonalPalette;
}

type Key = Exclude<keyof CorePalette, 'error'>;

const RULES: Readonly<Record<Key, (hue: number, chroma: number, content: boolean) => TonalPalette>> = {
	a1: (hue, chroma, content) => TonalPalette.of(hue, content ? chroma : Math.max(chroma, 48)),
	a2: (hue, chroma, content) => TonalPalette.of(hue, content ? chroma / 3 : 16),
	a3: (hue, chroma, content) => TonalPalette.of(wrapDegrees(hue + 60), content ? chroma / 2 : 24),
	n1: (hue, chroma, content) => TonalPalette.of(hue, content ? Math.min(chroma / 12, 4) : 4),
	n2: (hue, chroma, content) => TonalPalette.of(hue, content ? Math.min(chroma / 6, 8) : 8),
};

/** The palettes of a source colour, or of a set of custom colours. */
export function corePalette(source: Rgb8 | CoreColors, variant: PaletteVariant = 'standard'): CorePalette {
	const colors: CoreColors = Array.isArray(source) ? { primary: source as Rgb8 } : (source as CoreColors);
	const content = variant === 'content';
	const build = (key: Key, color: Rgb8): TonalPalette => {
		const { hue, chroma } = hctFromRgb8(color);
		return RULES[key](hue, chroma, content);
	};
	// A custom accent follows the primary rule; a custom neutral follows its own rule.
	const accent = (key: Key, color: Rgb8 | undefined): TonalPalette => (color ? build('a1', color) : build(key, colors.primary));
	return Object.freeze({
		a1: build('a1', colors.primary),
		a2: accent('a2', colors.secondary),
		a3: accent('a3', colors.tertiary),
		n1: build('n1', colors.neutral ?? colors.primary),
		n2: build('n2', colors.neutralVariant ?? colors.primary),
		error: colors.error ? build('a1', colors.error) : TonalPalette.of(ERROR_HUE, ERROR_CHROMA),
	});
}
