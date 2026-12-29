import type { Vec3 } from '../types.js';
import type { CssSpaceName, ParsedColor } from './types.js';

export type SerializableColor = Pick<ParsedColor, 'space' | 'components'> & Partial<Pick<ParsedColor, 'alpha' | 'missing'>>;

/** The shortest decimal form that reads back as the same number, without an exponent. */
function format(value: number): string {
	if (Object.is(value, -0)) return '-0';
	const text = String(value);
	const match = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(text);
	if (!match) return text;
	const [, sign = '', lead = '', fraction = '', exponent = '0'] = match;
	const digits = lead + fraction;
	const point = 1 + Number(exponent);
	if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${digits}`;
	return `${sign}${digits}${'0'.repeat(Math.max(0, point - digits.length))}`;
}

type Unit = 'plain' | 'byte' | 'percent';

const PLAIN: readonly Unit[] = ['plain', 'plain', 'plain'];
const PERCENT: readonly Unit[] = ['plain', 'percent', 'percent'];

const LAYOUTS: ReadonlyMap<CssSpaceName, readonly Unit[]> = new Map<CssSpaceName, readonly Unit[]>([
	['srgb', ['byte', 'byte', 'byte']],
	['hsl', PERCENT],
	['hwb', PERCENT],
	['lab', PLAIN],
	['lch', PLAIN],
	['oklab', PLAIN],
	['oklch', PLAIN],
]);

const SCALES: Readonly<Record<Unit, number>> = { plain: 1, byte: 255, percent: 100 };

function component(value: number, unit: Unit, missing: boolean): string {
	const scaled = value * SCALES[unit];
	if (missing || !Number.isFinite(scaled)) return 'none';
	return unit === 'percent' ? `${format(scaled)}%` : format(scaled);
}

/**
 * The modern CSS form of a colour. Missing and non-finite values are written `none`,
 * so the output never contains `inf` or `NaN`.
 */
export function serializeColor({ space, components, alpha = 1, missing }: SerializableColor): string {
	if (space === 'currentcolor' || !components) return 'currentcolor';
	const layout = LAYOUTS.get(space);
	const units = layout ?? PLAIN;
	const parts = ([0, 1, 2] as const).map((i) => component((components as Vec3)[i], units[i] as Unit, missing?.[i] ?? false));
	let tail = '';
	if (missing?.[3] || !Number.isFinite(alpha)) tail = ' / none';
	else if (alpha !== 1) tail = ` / ${format(alpha)}`;
	const head = layout ? `${space === 'srgb' ? 'rgb' : space}(` : `color(${space} `;
	return `${head}${parts.join(' ')}${tail})`;
}
