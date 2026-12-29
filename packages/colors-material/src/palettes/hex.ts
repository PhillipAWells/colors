import { ColorError, toRgb8 as quantise, fromRgb8 } from '@pawells/colors';
import type { Rgb8 } from '../tone.js';

/** Parses six hexadecimal digits with an optional `#`. The error does not contain the input. */
export function parseHex(text: string): Rgb8 {
	const digits = text.startsWith('#') ? text.slice(1) : text;
	if (digits.length !== 6) throw new ColorError('invalid-hex', 'a hex colour needs exactly six digits');
	if (!/^[0-9a-fA-F]{6}$/.test(digits)) throw new ColorError('invalid-hex', 'invalid hexadecimal digit');
	const value = Number.parseInt(digits, 16);
	return [value >> 16, (value >> 8) & 0xff, value & 0xff];
}

/** Lower-case `#rrggbb`; channels are rounded and clamped to `0..=255`. */
export function toHex(rgb: Rgb8): string {
	return `#${quantise(fromRgb8(rgb))
		.map((channel) => channel.toString(16).padStart(2, '0'))
		.join('')}`;
}
