import { ColorError } from './error.js';
import type { Codec } from './num.js';
import { RGB_SPACES } from './rgb/spaces.js';
import { DIN99O_D65 } from './spaces/din99.js';
import { HSI } from './spaces/hsi.js';
import { HSL } from './spaces/hsl.js';
import { HPLUV, HSLUV } from './spaces/hsluv.js';
import { HSV } from './spaces/hsv.js';
import { HUNTERLAB_D65 } from './spaces/hunter.js';
import { HWB } from './spaces/hwb.js';
import { ICTCP } from './spaces/ictcp.js';
import { IPT } from './spaces/ipt.js';
import { JZAZBZ, JZCZHZ } from './spaces/jzazbz.js';
import { LAB_D50, LAB_D65, LCH_D50, LCH_D65 } from './spaces/lab.js';
import { LMS_BRADFORD, LMS_CAT02, LMS_CAT16, LMS_HPE } from './spaces/lms.js';
import { LCHUV_D65, LUV_D65 } from './spaces/luv.js';
import { OKHSL } from './spaces/okhsl.js';
import { OKHSV } from './spaces/okhsv.js';
import { OKHWB } from './spaces/okhwb.js';
import { OKLAB } from './spaces/oklab.js';
import { OKLCH } from './spaces/oklch.js';
import { OKLRAB } from './spaces/oklrab.js';
import { CMY, CMYK } from './spaces/print.js';
import { UCS_1960, UCS_1976 } from './spaces/uv.js';
import { SRGB_FAMILY } from './spaces/srgb-family.js';
import { VIDEO_CODECS } from './spaces/video.js';
import { XYY } from './spaces/xyy.js';
import type { ComponentsOf, RgbSpaceName, SpaceName, Vec3 } from './types.js';

export type ComponentKind = 'linear' | 'hue';

export interface ComponentInfo {
	readonly name: string;
	/** The nominal range: documentation, never enforced. */
	readonly min: number;
	readonly max: number;
	readonly kind: ComponentKind;
}

export interface SpaceInfo {
	readonly components: readonly ComponentInfo[];
}

type AnyCodec = Codec<readonly number[]>;
type Row = readonly [SpaceName, Codec<never> | AnyCodec, readonly ComponentInfo[]];

const linear = (name: string, min: number, max: number): ComponentInfo => Object.freeze({ name, min, max, kind: 'linear' });
const hue = (name: string): ComponentInfo => Object.freeze({ name, min: 0, max: 360, kind: 'hue' });
const unit = (...names: string[]): ComponentInfo[] => names.map((name) => linear(name, 0, 1));
const opponent = (l: ComponentInfo, names: readonly [string, string], min: number, max: number): ComponentInfo[] => [
	l,
	linear(names[0], min, max),
	linear(names[1], min, max),
];

const XYZ_CODEC: Codec = { toXyz: (c) => [c[0], c[1], c[2]], fromXyz: (c) => [c[0], c[1], c[2]] };
const L100 = linear('l', 0, 100);
const LAB = opponent(L100, ['a', 'b'], -128, 128);
const LCH = [L100, linear('c', 0, 150), hue('h')];
const LMS = ['l', 'm', 's'].map((name) => linear(name, 0, 1.1));
const HSL_LIKE = (names: readonly [string, string]): ComponentInfo[] => [hue('h'), ...unit(...names)];
const FULL = ['y', 'cb', 'cr'].map((name) => linear(name, 0, 255));
const LIMITED = [linear('y', 16, 235), linear('cb', 16, 240), linear('cr', 16, 240)];
const YPBPR = opponent(linear('y', 0, 1), ['pb', 'pr'], -0.5, 0.5);
const VIDEO_COMPONENTS: Readonly<Record<(typeof VIDEO_CODECS)[number][0], readonly ComponentInfo[]>> = {
	'ycbcr-bt601-full': FULL,
	'ycbcr-bt601-limited': LIMITED,
	'ycbcr-bt709-full': FULL,
	'ycbcr-bt709-limited': LIMITED,
	'ypbpr-bt601': YPBPR,
	'ypbpr-bt709': YPBPR,
	yiq: [linear('y', 0, 1), linear('i', -0.5957, 0.5957), linear('q', -0.5226, 0.5226)],
	yuv: [linear('y', 0, 1), linear('u', -0.436, 0.436), linear('v', -0.615, 0.615)],
	ydbdr: [linear('y', 0, 1), linear('db', -1.333, 1.333), linear('dr', -1.333, 1.333)],
};

const RGB_ROWS: Row[] = [...RGB_SPACES].flatMap(([name, space]: [RgbSpaceName, { encoded: Codec; linear: Codec }]): Row[] => [
	[name, space.encoded, unit('r', 'g', 'b')],
	[`${name}-linear`, space.linear, unit('r', 'g', 'b')],
]);

const ROWS: readonly Row[] = [
	['xyz', XYZ_CODEC, [linear('x', 0, 0.950456), linear('y', 0, 1), linear('z', 0, 1.089058)]],
	['xyy', XYY, unit('x', 'y', 'luminance')],
	['lab-d50', LAB_D50, LAB],
	['lab-d65', LAB_D65, LAB],
	['lch-d50', LCH_D50, LCH],
	['lch-d65', LCH_D65, LCH],
	['luv-d65', LUV_D65, [L100, linear('u', -134, 220), linear('v', -140, 122)]],
	['lchuv-d65', LCHUV_D65, [L100, linear('c', 0, 180), hue('h')]],
	['hunterlab-d65', HUNTERLAB_D65, opponent(L100, ['a', 'b'], -210, 210)],
	['din99o-d65', DIN99O_D65, opponent(L100, ['a', 'b'], -60, 60)],
	['ucs-1960', UCS_1960, [linear('u', 0, 0.63), linear('v', 0, 0.4), linear('luminance', 0, 1)]],
	['ucs-1976', UCS_1976, [linear('u', 0, 0.63), linear('v', 0, 0.6), linear('luminance', 0, 1)]],
	['lms-hpe', LMS_HPE, LMS],
	['lms-cat02', LMS_CAT02, LMS],
	['lms-bradford', LMS_BRADFORD, LMS],
	['lms-cat16', LMS_CAT16, LMS],
	...RGB_ROWS,
	['oklab', OKLAB, opponent(linear('l', 0, 1), ['a', 'b'], -0.4, 0.4)],
	['oklch', OKLCH, [linear('l', 0, 1), linear('c', 0, 0.4), hue('h')]],
	['oklrab', OKLRAB, opponent(linear('lr', 0, 1), ['a', 'b'], -0.4, 0.4)],
	['okhsl', OKHSL, HSL_LIKE(['s', 'l'])],
	['okhsv', OKHSV, HSL_LIKE(['s', 'v'])],
	['okhwb', OKHWB, HSL_LIKE(['w', 'b'])],
	['hsluv', HSLUV, HSL_LIKE(['s', 'l'])],
	['hpluv', HPLUV, HSL_LIKE(['s', 'l'])],
	['jzazbz', JZAZBZ, opponent(linear('jz', 0, 1), ['az', 'bz'], -0.5, 0.5)],
	['jzczhz', JZCZHZ, [linear('jz', 0, 1), linear('cz', 0, 0.5), hue('hz')]],
	['ictcp', ICTCP, opponent(linear('i', 0, 1), ['ct', 'cp'], -0.5, 0.5)],
	['ipt', IPT, opponent(linear('i', 0, 1), ['p', 't'], -1, 1)],
	['hsl', HSL, HSL_LIKE(['s', 'l'])],
	['hsv', HSV, HSL_LIKE(['s', 'v'])],
	['hwb', HWB, HSL_LIKE(['w', 'b'])],
	['hsi', HSI, HSL_LIKE(['s', 'i'])],
	...VIDEO_CODECS.map(([name, codec]): Row => [name, codec, VIDEO_COMPONENTS[name]]),
	['cmy', CMY, unit('c', 'm', 'y')],
	['cmyk', CMYK, unit('c', 'm', 'y', 'k')],
];

// Private: conversions cannot be replaced through the exported metadata.
const CODECS = new Map<SpaceName, { readonly codec: AnyCodec; readonly size: number }>(
	ROWS.map(([name, codec, components]) => [name, { codec: codec as AnyCodec, size: components.length }]),
);

/** The component names and nominal ranges of every space. */
export const SPACES: ReadonlyMap<SpaceName, SpaceInfo> = new Map(
	ROWS.map(([name, , components]) => [name, Object.freeze({ components: Object.freeze([...components]) })]),
);

function lookup(space: SpaceName): { readonly codec: AnyCodec; readonly size: number } {
	const entry = CODECS.get(space);
	if (!entry) throw new ColorError('unknown-space', 'unknown colour space');
	return entry;
}

function checked(value: readonly number[], size: number): void {
	if (value.length !== size) throw new ColorError('component-count', `expected ${size} components`);
}

/** The XYZ (D65, `Y = 1` for white) of a colour. Never clamps. */
export function toXyz<S extends SpaceName>(value: ComponentsOf<S>, from: S): Vec3 {
	const { codec, size } = lookup(from);
	checked(value, size);
	return codec.toXyz(value);
}

/** The colour of an XYZ value (D65, `Y = 1` for white). Never clamps. */
export function fromXyz<S extends SpaceName>(xyz: Vec3, to: S): ComponentsOf<S> {
	const { codec } = lookup(to);
	checked(xyz, 3);
	return codec.fromXyz(xyz) as ComponentsOf<S>;
}

/**
 * Converts through the XYZ hub. Conversions among the spaces defined by sRGB (`srgb`,
 * `srgb-linear`, `hsl`, `hsv`, `hwb`, `hsi`, the video and print spaces) go directly.
 * Converting to the same space returns the components unchanged.
 */
export function convert<From extends SpaceName, To extends SpaceName>(value: ComponentsOf<From>, from: From, to: To): ComponentsOf<To> {
	const source = lookup(from);
	const target = lookup(to);
	checked(value, source.size);
	let out: readonly number[];
	const fromSrgb = SRGB_FAMILY.get(from);
	const toSrgb = SRGB_FAMILY.get(to);
	if ((from as SpaceName) === to) out = [...value];
	else if (fromSrgb && toSrgb) out = toSrgb.fromRgb(fromSrgb.toRgb(value));
	else out = target.codec.fromXyz(source.codec.toXyz(value));
	return out as unknown as ComponentsOf<To>;
}
