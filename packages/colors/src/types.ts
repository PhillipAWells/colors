/** Three components. */
export type Vec3 = readonly [number, number, number];
/** Four components. */
export type Vec4 = readonly [number, number, number, number];
/** A 3x3 matrix, stored by row. */
export type Mat3 = readonly [Vec3, Vec3, Vec3];

/** The encoded RGB spaces. */
export type RgbSpaceName =
	'srgb' | 'display-p3' | 'a98-rgb' | 'prophoto-rgb' | 'rec709' | 'rec2020' | 'rec2020-gamma24' | 'acescg' | 'aces2065-1';

/** The linear-light forms of the RGB spaces. */
export type LinearRgbSpaceName = `${RgbSpaceName}-linear`;

/** Every colour space that `convert` accepts. */
export type SpaceName =
	| 'xyz'
	| 'xyy'
	| 'lab-d50'
	| 'lab-d65'
	| 'lch-d50'
	| 'lch-d65'
	| 'luv-d65'
	| 'lchuv-d65'
	| 'hunterlab-d65'
	| 'din99o-d65'
	| 'ucs-1960'
	| 'ucs-1976'
	| 'lms-hpe'
	| 'lms-cat02'
	| 'lms-bradford'
	| 'lms-cat16'
	| RgbSpaceName
	| LinearRgbSpaceName
	| 'oklab'
	| 'oklch'
	| 'oklrab'
	| 'okhsl'
	| 'okhsv'
	| 'okhwb'
	| 'hsluv'
	| 'hpluv'
	| 'jzazbz'
	| 'jzczhz'
	| 'ictcp'
	| 'ipt'
	| 'hsl'
	| 'hsv'
	| 'hwb'
	| 'hsi'
	| 'ycbcr-bt601-full'
	| 'ycbcr-bt601-limited'
	| 'ycbcr-bt709-full'
	| 'ycbcr-bt709-limited'
	| 'ypbpr-bt601'
	| 'ypbpr-bt709'
	| 'yiq'
	| 'yuv'
	| 'ydbdr'
	| 'cmy'
	| 'cmyk';

/** The component tuple of a space: four components for CMYK, three for every other space. */
export type ComponentsOf<S extends SpaceName> = S extends 'cmyk' ? Vec4 : Vec3;

/** A colour with straight (not premultiplied) alpha. */
export interface Alpha<C = Vec3> {
	readonly color: C;
	readonly alpha: number;
}
