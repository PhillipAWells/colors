import { describe, expect, it } from 'vitest';
import {
	CLASSIC_ROLES,
	corePalette,
	createDynamicScheme,
	createScheme,
	SCHEME_ROLES,
	SCHEME_VARIANTS,
	type CoreColors,
	type DynamicScheme,
	type SchemeRole,
} from '../src/index.js';
import { concat, group, load, near, rgb, tones } from './support/vectors.js';

const data = load('scheme');
const core = load('core_palette');
const ORDER = data.roles as SchemeRole[];

const colorsOf = (scheme: DynamicScheme): string => concat(ORDER.map((role) => scheme.colors[role]));

describe('dynamic scheme', () => {
	it('has the roles and variants of the vectors', () => {
		expect([...SCHEME_ROLES].sort()).toEqual([...ORDER].sort());
		expect(SCHEME_ROLES).toHaveLength(59);
		expect(SCHEME_VARIANTS).toHaveLength(9);
	});

	it.each([
		'dynamic_2021_phone_contrast0_tonal_spot_all_seeds',
		'dynamic_2021_phone_contrast0_other_variants',
		'dynamic_2021_phone_contrast_0.5',
		'dynamic_2021_phone_contrast_-1',
	])('matches %s', (name) => {
		const { rows, contrast_level: contrastLevel = 0 } = group(data, name);
		expect(rows.length).toBeGreaterThan(0);
		for (const [variant, mode, seed, expected] of rows) {
			const scheme = createDynamicScheme(rgb(data.seeds_hex[seed] as string), { variant, dark: mode === 'dark', contrastLevel });
			expect(colorsOf(scheme), `${variant} ${mode} ${seed}`).toBe(expected);
		}
	});

	it('matches the palettes of the variants', () => {
		for (const [variant, seed, expected] of group(core, 'dynamic_scheme_palettes_hue_chroma').rows) {
			const { palettes } = createDynamicScheme(rgb(core.seeds_hex[seed] as string), { variant });
			const actual = [palettes.primary, palettes.secondary, palettes.tertiary, palettes.neutral, palettes.neutralVariant];
			actual.forEach((palette, i) => {
				near(palette.hue, expected[i][0], `${variant} ${seed}`, true);
				near(palette.chroma, expected[i][1], `${variant} ${seed}`);
			});
		}
		for (const [variant, seed, ...expected] of group(core, 'dynamic_scheme_palettes_tones').rows) {
			const { palettes } = createDynamicScheme(rgb(core.seeds_hex[seed] as string), { variant });
			const actual = [palettes.primary, palettes.secondary, palettes.tertiary, palettes.neutral, palettes.neutralVariant];
			expect(
				actual.map((p) => tones(p, core.m3_tone_stops)),
				`${variant} ${seed}`,
			).toEqual(expected);
		}
	});

	it('is frozen, defaults to light tonal spot and checks its options', () => {
		const source = rgb('#4285f4');
		const scheme = createDynamicScheme(source, { contrastLevel: NaN });
		expect([scheme.variant, scheme.dark, scheme.contrastLevel]).toEqual(['TONAL_SPOT', false, 0]);
		expect(colorsOf(scheme)).toBe(colorsOf(createDynamicScheme(source)));
		expect([scheme, scheme.colors, scheme.colors.primary, scheme.palettes, scheme.source].every(Object.isFrozen)).toBe(true);
		expect(() => createDynamicScheme(source, { variant: 'constructor' as never })).toThrow(
			expect.objectContaining({ code: 'unknown-option' }),
		);
	});
});

const custom = (colors: Record<string, string>): CoreColors =>
	Object.fromEntries(Object.entries(colors).map(([key, hex]) => [key, rgb(hex)])) as unknown as CoreColors;

const OPTIONS: Readonly<Record<string, { dark: boolean; content: boolean }>> = {
	light: { dark: false, content: false },
	dark: { dark: true, content: false },
	lightContent: { dark: false, content: true },
	darkContent: { dark: true, content: true },
};

describe('classic scheme', () => {
	it('matches the schemes of the seeds', () => {
		const { rows, roles = [] } = group(data, 'classic_scheme');
		expect([...CLASSIC_ROLES].sort()).toEqual([...roles].sort());
		for (const [kind, seed, expected] of rows) {
			const scheme = createScheme(rgb(data.seeds_hex[seed] as string), OPTIONS[kind]);
			expect(concat(roles.map((role) => scheme[role as 'primary'])), `${kind} ${seed}`).toBe(expected);
		}
	});

	it('matches the schemes of core palettes', () => {
		const { rows, roles = [] } = group(data, 'classic_scheme_from_core_palette');
		for (const [colors, constructor, expected] of rows) {
			const dark = (constructor as string).startsWith('dark');
			const content = (constructor as string).includes('Content');
			const scheme = createScheme(corePalette(custom(colors), content ? 'content' : 'standard'), { dark });
			expect(concat(roles.map((role) => scheme[role as 'primary'])), constructor).toBe(expected);
			expect(Object.isFrozen(scheme)).toBe(true);
		}
	});
});
