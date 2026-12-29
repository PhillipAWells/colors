import { describe, expect, it } from 'vitest';
import { adapt } from '../src/adapt.js';
import { convert, fromXyz, toXyz } from '../src/convert.js';
import { D50, D65 } from '../src/illuminant.js';
import { fromLinearRec2020 } from '../src/spaces/ictcp.js';
import { fromAbsoluteXyz } from '../src/spaces/jzazbz.js';
import { ycbcrToCodes } from '../src/spaces/video.js';
import type { SpaceName, Vec3 } from '../src/types.js';
import { expectClose, hueIndex, load, type Vector } from './support/vectors.js';

// The stored values use the exact-derived analogue matrices; the library keeps the
// published rounded ones.
const ROUNDED: ReadonlyMap<string, number> = new Map([
	['yuv', 1e-5],
	['yiq', 5e-7],
	['ydbdr', 5e-4],
]);
// Ottosson's 2020 blog constants, which differ from the CSS Color 4 matrices.
const BLOG_SOURCES = new Set(['S14', 'S15', 'S16', 'S19']);

const NAMES: ReadonlyMap<string, SpaceName> = new Map<string, SpaceName>([
	['xyz-d65', 'xyz'],
	['din99o', 'din99o-d65'],
	['uv1960', 'ucs-1960'],
	['srgb-encoded-rgb-prime', 'srgb'],
]);
const name = (space: string): SpaceName => NAMES.get(space) ?? (space as SpaceName);

function compute(v: Vector): { got: readonly number[]; expected: number[] } | undefined {
	const input = v.input as unknown as Vec3;
	if (v.from === 'xyz-d65-abs-cd-m2') return { got: fromAbsoluteXyz(input), expected: v.expected };
	if (v.from === 'rec2020-linear-abs-cd-m2') return { got: fromLinearRec2020(input), expected: v.expected };
	const xyz = v.from === 'xyz-d50' ? adapt(input, D50, D65) : toXyz(input, name(v.from) as 'xyz');
	const ycbcr = /^ycbcr-(bt\d+)-8bit-limited$/.exec(v.to);
	if (ycbcr) return { got: ycbcrToCodes(fromXyz(xyz, `ycbcr-${ycbcr[1]}-limited` as 'yuv')), expected: v.expected };
	// BT.2020 Y'PbPr is not a space of the library.
	if (v.to === 'ypbpr-bt2020') return undefined;
	const direct = v.from === 'xyz-d50' ? fromXyz(xyz, name(v.to)) : convert(input, name(v.from) as 'xyz', name(v.to));
	const got = [...(direct as readonly number[])];
	if (v.to === 'hsluv' || v.to === 'hpluv') {
		// The HSLuv project snapshot uses the 0 to 100 scale for s and l.
		got[1] = (got[1] as number) * 100;
		got[2] = (got[2] as number) * 100;
	}
	if (name(v.to) === 'din99o-d65') {
		// The reference library writes the chroma scale 1 / 0.0435 as 23.0.
		got[1] = (got[1] as number) * 23 * 0.0435;
		got[2] = (got[2] as number) * 23 * 0.0435;
	}
	return { got, expected: v.expected };
}

describe('independent conversion vectors', () => {
	it('matches them within their tolerances', () => {
		let checked = 0;
		for (const v of load('independent_conversions.json').vectors) {
			const variant = v.srgb_variant ?? (v.params?.srgb_variant as string | undefined);
			// The library uses the arccos form of the HSI hue.
			if (v.hue_variant === 'hexagon') continue;
			if ((variant !== undefined && variant !== 'css_color4') || (v.to.startsWith('okl') && BLOG_SOURCES.has(v.source))) continue;
			const result = compute(v);
			if (!result) continue;
			// ProPhoto uses the CSS Color 4 literal matrix; the vectors derive theirs from the primaries.
			const prophoto = v.from.startsWith('prophoto') || v.to.startsWith('prophoto') ? 5e-5 : 0;
			const tol = Math.max(v.tol, ROUNDED.get(v.to) ?? 0, prophoto);
			const skipHue = v.hue_unconstrained === true;
			const hue = result.got.length === 3 && !v.to.includes('8bit') ? hueIndex(name(v.to)) : -1;
			const got = result.got.map((x, i) => {
				const wanted = result.expected[i] as number;
				if (skipHue && i === hue) return wanted;
				// A pure power curve turns rounding noise near zero (1e-17) into 1e-8.
				return Math.abs(wanted) < 1e-12 && Math.abs(x) < 1e-6 ? wanted : x;
			});
			// The vector lists only the leading components for some targets.
			expectClose(got.slice(0, result.expected.length), result.expected, tol, v.name, hue);
			checked++;
		}
		expect(checked).toBeGreaterThan(340);
	});

	it('round trips through XYZ under D50', () => {
		const xyz = convert([0.2, 0.4, 0.7], 'srgb', 'xyz');
		expectClose(adapt(adapt(xyz, D65, D50), D50, D65), xyz, 1e-12);
	});
});
