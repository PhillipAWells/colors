import { ColorError } from '@pawells/colors';
import { hctFromRgb8, solveHct, type Hct } from '../hct.js';
import { lerp, wrapDegrees } from '../num.js';
import { lstarFromY, yFromLstar, type Rgb8 } from '../tone.js';
import { corePalette, ERROR_CHROMA, ERROR_HUE, type CorePalette } from './core-palette.js';
import { fixIfDisliked, roundHalfUp } from './dislike.js';
import { TemperatureCache } from './temperature.js';
import { TonalPalette } from './tonal.js';

export type SchemeVariant =
	'MONOCHROME' | 'NEUTRAL' | 'TONAL_SPOT' | 'VIBRANT' | 'EXPRESSIVE' | 'FIDELITY' | 'CONTENT' | 'RAINBOW' | 'FRUIT_SALAD';

export const SCHEME_VARIANTS: readonly SchemeVariant[] = Object.freeze<SchemeVariant[]>([
	'MONOCHROME',
	'NEUTRAL',
	'TONAL_SPOT',
	'VIBRANT',
	'EXPRESSIVE',
	'FIDELITY',
	'CONTENT',
	'RAINBOW',
	'FRUIT_SALAD',
]);

const ROLE_NAMES = [
	'primaryPaletteKeyColor',
	'secondaryPaletteKeyColor',
	'tertiaryPaletteKeyColor',
	'neutralPaletteKeyColor',
	'neutralVariantPaletteKeyColor',
	'errorPaletteKeyColor',
	'background',
	'onBackground',
	'surface',
	'surfaceDim',
	'surfaceBright',
	'surfaceContainerLowest',
	'surfaceContainerLow',
	'surfaceContainer',
	'surfaceContainerHigh',
	'surfaceContainerHighest',
	'onSurface',
	'surfaceVariant',
	'onSurfaceVariant',
	'inverseSurface',
	'inverseOnSurface',
	'outline',
	'outlineVariant',
	'shadow',
	'scrim',
	'surfaceTint',
	'primary',
	'primaryDim',
	'onPrimary',
	'primaryContainer',
	'onPrimaryContainer',
	'primaryFixed',
	'primaryFixedDim',
	'onPrimaryFixed',
	'onPrimaryFixedVariant',
	'inversePrimary',
	'secondary',
	'secondaryDim',
	'onSecondary',
	'secondaryContainer',
	'onSecondaryContainer',
	'secondaryFixed',
	'secondaryFixedDim',
	'onSecondaryFixed',
	'onSecondaryFixedVariant',
	'tertiary',
	'tertiaryDim',
	'onTertiary',
	'tertiaryContainer',
	'onTertiaryContainer',
	'tertiaryFixed',
	'tertiaryFixedDim',
	'onTertiaryFixed',
	'onTertiaryFixedVariant',
	'error',
	'errorDim',
	'onError',
	'errorContainer',
	'onErrorContainer',
] as const;

export type SchemeRole = (typeof ROLE_NAMES)[number];

/** The 59 dynamic colour roles. */
export const SCHEME_ROLES: readonly SchemeRole[] = Object.freeze([...ROLE_NAMES]);

/** Classic roles with their palette and their light and dark tones. */
const CLASSIC = [
	['primary', 'a1', 40, 80],
	['onPrimary', 'a1', 100, 20],
	['primaryContainer', 'a1', 90, 30],
	['onPrimaryContainer', 'a1', 10, 90],
	['secondary', 'a2', 40, 80],
	['onSecondary', 'a2', 100, 20],
	['secondaryContainer', 'a2', 90, 30],
	['onSecondaryContainer', 'a2', 10, 90],
	['tertiary', 'a3', 40, 80],
	['onTertiary', 'a3', 100, 20],
	['tertiaryContainer', 'a3', 90, 30],
	['onTertiaryContainer', 'a3', 10, 90],
	['error', 'error', 40, 80],
	['onError', 'error', 100, 20],
	['errorContainer', 'error', 90, 30],
	['onErrorContainer', 'error', 10, 80],
	['background', 'n1', 99, 10],
	['onBackground', 'n1', 10, 90],
	['surface', 'n1', 99, 10],
	['onSurface', 'n1', 10, 90],
	['surfaceVariant', 'n2', 90, 30],
	['onSurfaceVariant', 'n2', 30, 80],
	['outline', 'n2', 50, 60],
	['outlineVariant', 'n2', 80, 30],
	['shadow', 'n1', 0, 0],
	['scrim', 'n1', 0, 0],
	['inverseSurface', 'n1', 20, 90],
	['inverseOnSurface', 'n1', 95, 20],
	['inversePrimary', 'a1', 80, 40],
] as const;

export type ClassicRole = (typeof CLASSIC)[number][0];

/** The 29 classic roles. */
export const CLASSIC_ROLES: readonly ClassicRole[] = Object.freeze(CLASSIC.map(([role]) => role));

export type Scheme = Readonly<Record<ClassicRole, Rgb8>>;

function fromCore(core: CorePalette, dark: boolean): Scheme {
	const entries = CLASSIC.map(([role, palette, light, darkTone]) => [role, Object.freeze(core[palette].rgb8(dark ? darkTone : light))]);
	return Object.freeze(Object.fromEntries(entries) as Record<ClassicRole, Rgb8>);
}

export interface SchemeOptions {
	readonly dark?: boolean;
	/** Keeps the chroma of the source colour. */
	readonly content?: boolean;
}

/** The classic Material 3 scheme of a source colour or of a core palette. */
export function createScheme(source: Rgb8 | CorePalette, { dark = false, content = false }: SchemeOptions = {}): Scheme {
	const core = Array.isArray(source) ? corePalette(source as Rgb8, content ? 'content' : 'standard') : (source as CorePalette);
	return fromCore(core, dark);
}

export interface DynamicSchemeOptions {
	readonly variant?: SchemeVariant;
	readonly dark?: boolean;
	/** From -1 (low) over 0 (normal) to 1 (high). `NaN` counts as 0. */
	readonly contrastLevel?: number;
}

export interface DynamicScheme {
	readonly source: Rgb8;
	readonly variant: SchemeVariant;
	readonly dark: boolean;
	readonly contrastLevel: number;
	readonly palettes: Readonly<Record<PaletteKind, TonalPalette>>;
	readonly colors: Readonly<Record<SchemeRole, Rgb8>>;
}

export type PaletteKind = 'primary' | 'secondary' | 'tertiary' | 'neutral' | 'neutralVariant' | 'error';

type Hues = readonly number[];
const EXPRESSIVE_HUES: Hues = [0, 21, 51, 121, 151, 191, 271, 321, 360];
const EXPRESSIVE_SECONDARY: Hues = [45, 95, 45, 20, 45, 90, 45, 45, 45];
const EXPRESSIVE_TERTIARY: Hues = [120, 120, 20, 45, 20, 15, 20, 120, 120];
const VIBRANT_HUES: Hues = [0, 41, 61, 101, 131, 181, 251, 301, 360];
const VIBRANT_SECONDARY: Hues = [18, 15, 10, 12, 15, 18, 15, 12, 20];
const VIBRANT_TERTIARY: Hues = [35, 30, 20, 25, 30, 35, 30, 25, 35];

function rotatedHue(hue: number, hues: Hues, rotations: Hues): number {
	for (let i = 0; i + 1 < hues.length; i++) {
		if ((hues[i] as number) < hue && hue < (hues[i + 1] as number)) return wrapDegrees(hue + (rotations[i] as number));
	}
	return hue;
}

function temperatureAccent(variant: SchemeVariant, source: Hct): TonalPalette {
	const cache = new TemperatureCache(source);
	const proposed = variant === 'FIDELITY' ? cache.complement() : (cache.analogous(3, 6)[2] ?? source);
	return TonalPalette.fromHct(fixIfDisliked(proposed));
}

type Accents = readonly [TonalPalette, TonalPalette, TonalPalette, TonalPalette, TonalPalette];

function variantPalettes(variant: SchemeVariant, source: Hct): Accents {
	const { hue, chroma } = source;
	const tonal = (h: number, c: number): TonalPalette => TonalPalette.of(h, c);
	switch (variant) {
		case 'MONOCHROME':
			return [tonal(hue, 0), tonal(hue, 0), tonal(hue, 0), tonal(hue, 0), tonal(hue, 0)];
		case 'NEUTRAL':
			return [tonal(hue, 12), tonal(hue, 8), tonal(hue, 16), tonal(hue, 2), tonal(hue, 2)];
		case 'TONAL_SPOT':
			return [tonal(hue, 36), tonal(hue, 16), tonal(wrapDegrees(hue + 60), 24), tonal(hue, 6), tonal(hue, 8)];
		case 'VIBRANT':
			return [
				tonal(hue, 200),
				tonal(rotatedHue(hue, VIBRANT_HUES, VIBRANT_SECONDARY), 24),
				tonal(rotatedHue(hue, VIBRANT_HUES, VIBRANT_TERTIARY), 32),
				tonal(hue, 10),
				tonal(hue, 12),
			];
		case 'EXPRESSIVE':
			return [
				tonal(wrapDegrees(hue + 240), 40),
				tonal(rotatedHue(hue, EXPRESSIVE_HUES, EXPRESSIVE_SECONDARY), 24),
				tonal(rotatedHue(hue, EXPRESSIVE_HUES, EXPRESSIVE_TERTIARY), 32),
				tonal(wrapDegrees(hue + 15), 8),
				tonal(wrapDegrees(hue + 15), 12),
			];
		case 'FIDELITY':
		case 'CONTENT':
			return [
				tonal(hue, chroma),
				tonal(hue, Math.max(chroma - 32, chroma * 0.5)),
				temperatureAccent(variant, source),
				tonal(hue, chroma / 8),
				tonal(hue, chroma / 8 + 4),
			];
		case 'RAINBOW':
			return [tonal(hue, 48), tonal(hue, 16), tonal(wrapDegrees(hue + 60), 24), tonal(hue, 0), tonal(hue, 0)];
		case 'FRUIT_SALAD':
			return [tonal(wrapDegrees(hue - 50), 48), tonal(wrapDegrees(hue - 50), 36), tonal(hue, 36), tonal(hue, 10), tonal(hue, 16)];
		default:
			throw new ColorError('unknown-option', 'unknown scheme variant');
	}
}

/** The values at contrast levels -1, 0, 0.5 and 1. */
type Curve = readonly [number, number, number, number];

const curve = (low: number, normal: number, medium: number, high: number): Curve => [low, normal, medium, high];

function at([low, normal, medium, high]: Curve, level: number): number {
	if (level <= -1) return low;
	if (level < 0) return lerp(low, normal, level + 1);
	if (level < 0.5) return lerp(normal, medium, level / 0.5);
	if (level < 1) return lerp(medium, high, (level - 0.5) / 0.5);
	return high;
}

function ratioOfYs(y1: number, y2: number): number {
	const light = y1 > y2 ? y1 : y2;
	const dark = light === y2 ? y1 : y2;
	return (light + 5) / (dark + 5);
}

const ratioOfTones = (a: number, b: number): number => ratioOfYs(yFromLstar(a), yFromLstar(b));

const isTone = (x: number): boolean => x >= 0 && x <= 100;

/** The tone lighter than `tone` that reaches the ratio. */
function lighter(tone: number, ratio: number): number | undefined {
	if (!isTone(tone)) return undefined;
	const darkY = yFromLstar(tone);
	const lightY = ratio * (darkY + 5) - 5;
	const real = ratioOfYs(lightY, darkY);
	if (real < ratio && Math.abs(real - ratio) > 0.04) return undefined;
	const value = lstarFromY(lightY) + 0.4;
	return isTone(value) ? value : undefined;
}

/** The tone darker than `tone` that reaches the ratio. */
function darker(tone: number, ratio: number): number | undefined {
	if (!isTone(tone)) return undefined;
	const lightY = yFromLstar(tone);
	const darkY = (lightY + 5) / ratio - 5;
	const real = ratioOfYs(lightY, darkY);
	if (real < ratio && Math.abs(real - ratio) > 0.04) return undefined;
	const value = lstarFromY(darkY) - 0.4;
	return isTone(value) ? value : undefined;
}

const prefersLightForeground = (tone: number): boolean => roundHalfUp(tone) < 60;

function foregroundTone(background: number, ratio: number): number {
	const lightTone = lighter(background, ratio) ?? 100;
	const darkTone = darker(background, ratio) ?? 0;
	const lightRatio = ratioOfTones(lightTone, background);
	const darkRatio = ratioOfTones(darkTone, background);
	if (prefersLightForeground(background)) {
		const negligible = Math.abs(lightRatio - darkRatio) < 0.1 && lightRatio < ratio && darkRatio < ratio;
		return lightRatio >= ratio || lightRatio >= darkRatio || negligible ? lightTone : darkTone;
	}
	return darkRatio >= ratio || darkRatio >= lightRatio ? darkTone : lightTone;
}

const chromaAt = (hue: number, chroma: number, tone: number): number => solveHct(hue, chroma, tone).chroma;

function maxChromaTone(hue: number, chroma: number): number {
	let tone = 100;
	let answer = tone;
	let best = chromaAt(hue, chroma, answer);
	while (best < chroma && tone > 0) {
		tone--;
		const candidate = chromaAt(hue, chroma, tone);
		if (best < candidate) {
			best = candidate;
			answer = tone;
		}
	}
	return answer;
}

function desiredChromaTone(hue: number, chroma: number, tone: number, decreasing: boolean): number {
	let answer = tone;
	let closest = chromaAt(hue, chroma, tone);
	let peak = closest;
	while (closest < chroma) {
		answer += decreasing ? -1 : 1;
		if (!isTone(answer)) break;
		const potential = chromaAt(hue, chroma, answer);
		if (peak > potential || Math.abs(potential - chroma) < 0.4) break;
		if (Math.abs(potential - chroma) < Math.abs(closest - chroma)) closest = potential;
		peak = Math.max(peak, potential);
	}
	return answer;
}

type DimKind = 'primary' | 'secondary' | 'tertiary' | 'error';

function dimStartTone(variant: SchemeVariant, kind: DimKind, palette: TonalPalette): number {
	if (variant === 'NEUTRAL' && (kind === 'primary' || kind === 'secondary')) return 85;
	const upper = kind === 'secondary' || kind === 'error' || variant === 'TONAL_SPOT' ? 90 : 100;
	return Math.min(maxChromaTone(palette.hue, palette.chroma), upper);
}

type Polarity = 'nearer' | 'lighter' | 'darker';

interface Pair {
	readonly first: SchemeRole;
	readonly second: SchemeRole;
	readonly delta: number;
	readonly polarity: Polarity;
	readonly stayTogether: boolean;
}

/** How the tone of a role is found. */
interface Spec {
	readonly palette: PaletteKind;
	readonly tone: number;
	readonly isBackground?: boolean;
	readonly background?: SchemeRole;
	readonly secondBackground?: SchemeRole;
	readonly curve?: Curve;
	readonly pair?: Pair;
}

const ON = curve(4.5, 7, 11, 21);
const ON_CONTAINER = curve(3, 4.5, 7, 11);
const ACCENT = curve(3, 4.5, 7, 7);
const CONTAINER = curve(1, 1, 3, 4.5);

interface Context {
	readonly variant: SchemeVariant;
	readonly dark: boolean;
	readonly contrast: number;
	readonly source: Hct;
	readonly palettes: Readonly<Record<PaletteKind, TonalPalette>>;
}

function roleSpecs({ variant, dark, contrast, source, palettes }: Context): Readonly<Record<SchemeRole, Spec>> {
	const pick = (onDark: number, onLight: number): number => (dark ? onDark : onLight);
	const level = (low: number, normal: number, medium: number, high: number): number => at(curve(low, normal, medium, high), contrast);
	const monochrome = variant === 'MONOCHROME';
	const fidelity = variant === 'FIDELITY' || variant === 'CONTENT';
	const surface: SchemeRole = dark ? 'surfaceBright' : 'surfaceDim';
	const sourceTone = source.tone;

	let secondaryContainerTone = 0;
	let tertiaryContainerTone = 0;
	if (fidelity) {
		const { secondary, tertiary } = palettes;
		secondaryContainerTone = desiredChromaTone(secondary.hue, secondary.chroma, pick(30, 90), !dark);
		tertiaryContainerTone = fixIfDisliked(hctFromRgb8(tertiary.rgb8(sourceTone))).tone;
	}

	const key = (palette: PaletteKind): Spec => ({ palette, tone: palettes[palette].keyColor().tone });
	const neutral = (tone: number): Spec => ({ palette: 'neutral', tone, isBackground: true });
	const over = (palette: PaletteKind, tone: number, background: SchemeRole, contrastCurve: Curve): Spec => ({
		palette,
		tone,
		background,
		curve: contrastCurve,
	});
	const container = (palette: PaletteKind, tone: number, pair: Pair, contrastCurve: Curve): Spec => ({
		...over(palette, tone, surface, contrastCurve),
		isBackground: true,
		pair,
	});
	const nearer = (first: SchemeRole, second: SchemeRole): Pair => ({
		first,
		second,
		delta: 10,
		polarity: 'nearer',
		stayTogether: false,
	});
	const fixed = (first: SchemeRole, second: SchemeRole): Pair => ({
		first,
		second,
		delta: 10,
		polarity: 'lighter',
		stayTogether: true,
	});
	const dim = (palette: DimKind, first: SchemeRole): Spec => ({
		...over(palette, dimStartTone(variant, palette, palettes[palette]), 'surfaceContainerHigh', curve(4.5, 4.5, 7, 11)),
		isBackground: true,
		pair: { first, second: palette, delta: 5, polarity: 'darker', stayTogether: true },
	});
	const onFixed = (palette: PaletteKind, tone: number, first: SchemeRole, second: SchemeRole, contrastCurve: Curve): Spec => ({
		...over(palette, tone, second, contrastCurve),
		secondBackground: first,
	});

	const primaryPair = nearer('primaryContainer', 'primary');
	const secondaryPair = nearer('secondaryContainer', 'secondary');
	const tertiaryPair = nearer('tertiaryContainer', 'tertiary');
	const errorPair = nearer('errorContainer', 'error');
	const primaryFixed = fixed('primaryFixed', 'primaryFixedDim');
	const secondaryFixed = fixed('secondaryFixed', 'secondaryFixedDim');
	const tertiaryFixed = fixed('tertiaryFixed', 'tertiaryFixedDim');

	return {
		primaryPaletteKeyColor: key('primary'),
		secondaryPaletteKeyColor: key('secondary'),
		tertiaryPaletteKeyColor: key('tertiary'),
		neutralPaletteKeyColor: key('neutral'),
		neutralVariantPaletteKeyColor: key('neutralVariant'),
		errorPaletteKeyColor: key('error'),
		background: neutral(pick(6, 98)),
		onBackground: over('neutral', pick(90, 10), 'background', curve(3, 3, 4.5, 7)),
		surface: neutral(pick(6, 98)),
		surfaceDim: neutral(pick(6, level(87, 87, 80, 75))),
		surfaceBright: neutral(pick(level(24, 24, 29, 34), 98)),
		surfaceContainerLowest: neutral(pick(level(4, 4, 2, 0), 100)),
		surfaceContainerLow: neutral(pick(level(10, 10, 11, 12), level(96, 96, 96, 95))),
		surfaceContainer: neutral(pick(level(12, 12, 16, 20), level(94, 94, 92, 90))),
		surfaceContainerHigh: neutral(pick(level(17, 17, 21, 25), level(92, 92, 88, 85))),
		surfaceContainerHighest: neutral(pick(level(22, 22, 26, 30), level(90, 90, 84, 80))),
		onSurface: over('neutral', pick(90, 10), surface, ON),
		surfaceVariant: { palette: 'neutralVariant', tone: pick(30, 90), isBackground: true },
		onSurfaceVariant: over('neutralVariant', pick(80, 30), surface, ON_CONTAINER),
		inverseSurface: { palette: 'neutral', tone: pick(90, 20) },
		inverseOnSurface: over('neutral', pick(20, 95), 'inverseSurface', ON),
		outline: over('neutralVariant', pick(60, 50), surface, curve(1.5, 3, 4.5, 7)),
		outlineVariant: over('neutralVariant', pick(30, 80), surface, CONTAINER),
		shadow: { palette: 'neutral', tone: 0 },
		scrim: { palette: 'neutral', tone: 0 },
		surfaceTint: { palette: 'primary', tone: pick(80, 40), isBackground: true },
		primary: container('primary', monochrome ? pick(100, 0) : pick(80, 40), primaryPair, ACCENT),
		primaryDim: dim('primary', 'primaryDim'),
		onPrimary: over('primary', monochrome ? pick(10, 90) : pick(20, 100), 'primary', ON),
		primaryContainer: container('primary', fidelity ? sourceTone : monochrome ? pick(85, 25) : pick(30, 90), primaryPair, CONTAINER),
		onPrimaryContainer: over(
			'primary',
			fidelity ? foregroundTone(sourceTone, 4.5) : monochrome ? pick(0, 100) : pick(90, 30),
			'primaryContainer',
			ON_CONTAINER,
		),
		primaryFixed: container('primary', monochrome ? 40 : 90, primaryFixed, CONTAINER),
		primaryFixedDim: container('primary', monochrome ? 30 : 80, primaryFixed, CONTAINER),
		onPrimaryFixed: onFixed('primary', monochrome ? 100 : 10, 'primaryFixed', 'primaryFixedDim', ON),
		onPrimaryFixedVariant: onFixed('primary', monochrome ? 90 : 30, 'primaryFixed', 'primaryFixedDim', ON_CONTAINER),
		inversePrimary: over('primary', pick(40, 80), 'inverseSurface', ACCENT),
		secondary: container('secondary', pick(80, 40), secondaryPair, ACCENT),
		secondaryDim: dim('secondary', 'secondaryDim'),
		onSecondary: over('secondary', monochrome ? pick(10, 100) : pick(20, 100), 'secondary', ON),
		secondaryContainer: container(
			'secondary',
			monochrome ? pick(30, 85) : fidelity ? secondaryContainerTone : pick(30, 90),
			secondaryPair,
			CONTAINER,
		),
		onSecondaryContainer: over(
			'secondary',
			monochrome ? pick(90, 10) : fidelity ? foregroundTone(secondaryContainerTone, 4.5) : pick(90, 30),
			'secondaryContainer',
			ON_CONTAINER,
		),
		secondaryFixed: container('secondary', monochrome ? 80 : 90, secondaryFixed, CONTAINER),
		secondaryFixedDim: container('secondary', monochrome ? 70 : 80, secondaryFixed, CONTAINER),
		onSecondaryFixed: onFixed('secondary', 10, 'secondaryFixed', 'secondaryFixedDim', ON),
		onSecondaryFixedVariant: onFixed('secondary', monochrome ? 25 : 30, 'secondaryFixed', 'secondaryFixedDim', ON_CONTAINER),
		tertiary: container('tertiary', monochrome ? pick(90, 25) : pick(80, 40), tertiaryPair, ACCENT),
		tertiaryDim: dim('tertiary', 'tertiaryDim'),
		onTertiary: over('tertiary', monochrome ? pick(10, 90) : pick(20, 100), 'tertiary', ON),
		tertiaryContainer: container(
			'tertiary',
			monochrome ? pick(60, 49) : fidelity ? tertiaryContainerTone : pick(30, 90),
			tertiaryPair,
			CONTAINER,
		),
		onTertiaryContainer: over(
			'tertiary',
			monochrome ? pick(0, 100) : fidelity ? foregroundTone(tertiaryContainerTone, 4.5) : pick(90, 30),
			'tertiaryContainer',
			ON_CONTAINER,
		),
		tertiaryFixed: container('tertiary', monochrome ? 40 : 90, tertiaryFixed, CONTAINER),
		tertiaryFixedDim: container('tertiary', monochrome ? 30 : 80, tertiaryFixed, CONTAINER),
		onTertiaryFixed: onFixed('tertiary', monochrome ? 100 : 10, 'tertiaryFixed', 'tertiaryFixedDim', ON),
		onTertiaryFixedVariant: onFixed('tertiary', monochrome ? 90 : 30, 'tertiaryFixed', 'tertiaryFixedDim', ON_CONTAINER),
		error: container('error', pick(80, 40), errorPair, ACCENT),
		errorDim: dim('error', 'errorDim'),
		onError: over('error', pick(20, 100), 'error', ON),
		errorContainer: container('error', pick(30, 90), errorPair, CONTAINER),
		onErrorContainer: over('error', monochrome ? pick(90, 10) : pick(90, 30), 'errorContainer', ON_CONTAINER),
	};
}

/** Resolves the tones of the roles, which depend on one another. */
function toneResolver(specs: Readonly<Record<SchemeRole, Spec>>, dark: boolean, contrast: number): (role: SchemeRole) => number {
	const memo = new Map<SchemeRole, number>();
	const decreasing = contrast < 0;
	const desiredOf = (spec: Spec): number => (spec.curve ? at(spec.curve, contrast) : 1);

	function paired(role: SchemeRole, background: number, pair: Pair): number {
		const firstIsNearer = pair.polarity === 'nearer' || (pair.polarity === 'lighter' ? !dark : dark);
		const [nearerRole, fartherRole] = firstIsNearer ? [pair.first, pair.second] : [pair.second, pair.first];
		const expansion = dark ? 1 : -1;
		const { delta } = pair;
		const initial = (spec: Spec): number => {
			const wanted = desiredOf(spec);
			return !decreasing && ratioOfTones(background, spec.tone) >= wanted ? spec.tone : foregroundTone(background, wanted);
		};
		let near = initial(specs[nearerRole]);
		let far = initial(specs[fartherRole]);
		if ((far - near) * expansion < delta) {
			far = Math.min(Math.max(near + delta * expansion, 0), 100);
			if ((far - near) * expansion < delta) near = Math.min(Math.max(far - delta * expansion, 0), 100);
		}
		const awkward = (tone: number): boolean => tone >= 50 && tone < 60;
		if (awkward(near) || (awkward(far) && pair.stayTogether)) {
			if (expansion > 0) {
				near = 60;
				far = Math.max(far, near + delta * expansion);
			} else {
				near = 49;
				far = Math.min(far, near + delta * expansion);
			}
		} else if (awkward(far)) far = expansion > 0 ? 60 : 49;
		return role === nearerRole ? near : far;
	}

	function compute(role: SchemeRole): number {
		const spec = specs[role];
		if (!spec.background) return spec.tone;
		const background = tone(spec.background);
		if (spec.pair) return paired(role, background, spec.pair);
		const desired = desiredOf(spec);
		let answer = spec.tone;
		if (decreasing || ratioOfTones(background, answer) < desired) answer = foregroundTone(background, desired);
		if (spec.isBackground && answer >= 50 && answer < 60) answer = ratioOfTones(49, background) >= desired ? 49 : 60;
		if (!spec.secondBackground) return answer;
		const second = tone(spec.secondBackground);
		const upper = Math.max(background, second);
		const lower = Math.min(background, second);
		if (ratioOfTones(upper, answer) >= desired && ratioOfTones(lower, answer) >= desired) return answer;
		const lightOption = lighter(upper, desired);
		if (prefersLightForeground(background) || prefersLightForeground(second)) return lightOption ?? 100;
		return darker(lower, desired) ?? lightOption ?? 0;
	}

	function tone(role: SchemeRole): number {
		let value = memo.get(role);
		if (value === undefined) {
			value = compute(role);
			memo.set(role, value);
		}
		return value;
	}

	return tone;
}

/** A Material 3 dynamic scheme (2021 specification), computed once and frozen. */
export function createDynamicScheme(
	source: Rgb8,
	{ variant = 'TONAL_SPOT', dark = false, contrastLevel = 0 }: DynamicSchemeOptions = {},
): DynamicScheme {
	if (!SCHEME_VARIANTS.includes(variant)) throw new ColorError('unknown-option', 'unknown scheme variant');
	const contrast = Number.isNaN(contrastLevel) ? 0 : contrastLevel;
	const sourceHct = hctFromRgb8(source);
	const [primary, secondary, tertiary, neutral, neutralVariant] = variantPalettes(variant, sourceHct);
	const palettes = Object.freeze({
		primary,
		secondary,
		tertiary,
		neutral,
		neutralVariant,
		error: TonalPalette.of(ERROR_HUE, ERROR_CHROMA),
	});
	const specs = roleSpecs({ variant, dark, contrast, source: sourceHct, palettes });
	const tone = toneResolver(specs, dark, contrast);
	const solved = new Map<string, Rgb8>();
	const entries = SCHEME_ROLES.map((role) => {
		const { palette } = specs[role];
		const value = tone(role);
		const cacheKey = `${palette} ${value}`;
		let rgb = solved.get(cacheKey);
		if (!rgb) {
			rgb = Object.freeze(palettes[palette].rgb8(value));
			solved.set(cacheKey, rgb);
		}
		return [role, rgb];
	});
	const [r, g, b] = source;
	return Object.freeze({
		source: Object.freeze<Rgb8>([r, g, b]),
		variant,
		dark,
		contrastLevel: contrast,
		palettes,
		colors: Object.freeze(Object.fromEntries(entries) as Record<SchemeRole, Rgb8>),
	});
}
