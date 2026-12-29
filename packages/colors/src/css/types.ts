import type { Vec3 } from '../types.js';

/** The space a CSS colour was written in. `lab` and `lch` are relative to D50; `rec2020` has a pure 2.4 gamma. */
export type CssSpaceName =
	| 'srgb'
	| 'srgb-linear'
	| 'hsl'
	| 'hwb'
	| 'lab'
	| 'lch'
	| 'oklab'
	| 'oklch'
	| 'display-p3'
	| 'display-p3-linear'
	| 'a98-rgb'
	| 'prophoto-rgb'
	| 'rec2020'
	| 'xyz-d50'
	| 'xyz-d65'
	| 'currentcolor';

/** Which of the three components (in written order) and alpha were written as `none`. */
export type MissingComponents = readonly [boolean, boolean, boolean, boolean];

export interface ParsedColor {
	readonly space: CssSpaceName;
	/** In the units of the library: RGB, saturation and lightness in `[0, 1]`. `undefined` for `currentcolor`. */
	readonly components: Vec3 | undefined;
	/** In `[0, 1]`. */
	readonly alpha: number;
	readonly missing: MissingComponents;
	/** The colour in the XYZ hub (D65). `undefined` for `currentcolor`. */
	readonly xyz: Vec3 | undefined;
}
