import { map3 } from '../num.js';
import { srgbDecode, srgbEncode } from '../rgb/transfer.js';
import type { SpaceName, Vec3, Vec4 } from '../types.js';
import { hsiToRgb, rgbToHsi } from './hsi.js';
import { hslToRgb, rgbToHsl } from './hsl.js';
import { hsvToRgb, rgbToHsv } from './hsv.js';
import { hwbToRgb, rgbToHwb } from './hwb.js';
import { cmykToRgb, complement, rgbToCmyk } from './print.js';
import { VIDEO } from './video.js';

export interface Edge {
	/** From encoded sRGB. */
	readonly fromRgb: (rgb: Vec3) => readonly number[];
	/** To encoded sRGB. */
	readonly toRgb: (components: readonly number[]) => Vec3;
}

const edge = (fromRgb: (rgb: Vec3) => Vec3, toRgb: (c: Vec3) => Vec3): Edge => ({
	fromRgb,
	toRgb: (c) => toRgb(c as Vec3),
});

const copy = ([r, g, b]: Vec3): Vec3 => [r, g, b];

/**
 * The spaces defined by a transform of sRGB. Conversions among them go directly, not
 * through the XYZ hub, so that greys keep an exact zero hue and saturation.
 */
export const SRGB_FAMILY: ReadonlyMap<SpaceName, Edge> = new Map<SpaceName, Edge>([
	['srgb', edge(copy, copy)],
	[
		'srgb-linear',
		edge(
			(rgb) => map3(rgb, srgbDecode),
			(c) => map3(c, srgbEncode),
		),
	],
	['hsl', edge(rgbToHsl, hslToRgb)],
	['hsv', edge(rgbToHsv, hsvToRgb)],
	['hwb', edge(rgbToHwb, hwbToRgb)],
	['hsi', edge(rgbToHsi, hsiToRgb)],
	...VIDEO.map(([name, forward, backward]): [SpaceName, Edge] => [name, edge(forward, backward)]),
	['cmy', edge(complement, complement)],
	['cmyk', { fromRgb: rgbToCmyk, toRgb: (c) => cmykToRgb(c as Vec4) }],
]);
