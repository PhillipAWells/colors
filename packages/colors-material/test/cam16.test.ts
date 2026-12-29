import { describe, expect, it } from 'vitest';
import {
	cam16FromJch,
	cam16FromRgb8,
	cam16FromSrgb,
	cam16FromUcs,
	cam16FromXyz,
	cam16ToRgb8,
	cam16ToUcs,
	cam16ToXyz,
	cam16UcsDistance,
	createViewingConditions,
	DEFAULT_VIEWING_CONDITIONS,
	lstarFromRgb8,
	ucsToCam16,
	viewingXyzFromHub,
	viewingXyzToHub,
	xyzFromRgb8,
	type Cam16,
} from '../src/index.js';
import { group, load, near, rgb, toHex, viewingConditions } from './support/vectors.js';

const data = load('cam16');
const KEYS = ['hue', 'chroma', 'j', 'q', 'm', 's', 'jstar', 'astar', 'bstar'] as const;

function nearCam(cam: Cam16, expected: number[], label: string): void {
	KEYS.forEach((key, i) => near(cam[key], expected[i] as number, `${label} ${key}`, key === 'hue'));
}

describe('CAM16', () => {
	it('matches the forward vectors', () => {
		for (const [name, hex, rgb8, xyz, ...correlates] of group(data, 'from_int').rows) {
			nearCam(cam16FromRgb8(rgb8), correlates, name);
			xyzFromRgb8(rgb8).forEach((v, i) => near(v, xyz[i], name));
			expect(toHex(cam16ToRgb8(cam16FromRgb8(rgb(hex))))).toBe(hex);
		}
	});

	it('matches the inverse vectors', () => {
		for (const [j, c, h, hex, , ...correlates] of group(data, 'from_jch').rows) {
			const cam = cam16FromJch(j, c, h);
			expect(toHex(cam16ToRgb8(cam))).toBe(hex);
			nearCam(cam, correlates, hex);
		}
		for (const [j, a, b, hex, , ...correlates] of group(data, 'from_ucs').rows) {
			const cam = cam16FromUcs(j, a, b);
			expect(toHex(cam16ToRgb8(cam))).toBe(hex);
			nearCam(cam, correlates, hex);
		}
	});

	it('matches the distances', () => {
		for (const [a, b, distance] of group(data, 'distance').rows) {
			near(cam16UcsDistance(cam16ToUcs(cam16FromRgb8(rgb(a))), cam16ToUcs(cam16FromRgb8(rgb(b)))), distance, `${a} ${b}`);
		}
	});

	it('derives the viewing conditions', () => {
		for (const row of group(data, 'viewing_conditions').rows) {
			// Only the default row lists its parameters; the others are encoded in the name.
			const vc = row.name === 'default' ? DEFAULT_VIEWING_CONDITIONS : viewingConditions(row.name);
			for (const [key, expected] of Object.entries(row.derived as Record<string, number | number[]>)) {
				const actual = vc[(key === 'fLRoot' ? 'flRoot' : key) as 'n'];
				if (Array.isArray(expected)) (actual as unknown as number[]).forEach((v, i) => near(v, expected[i] as number, row.name));
				else near(actual, expected, `${row.name} ${key}`);
			}
		}
		expect(createViewingConditions()).toEqual(DEFAULT_VIEWING_CONDITIONS);
	});

	it('works in other viewing conditions', () => {
		for (const [name, hex, ...rest] of group(data, 'from_int_non_default_vc').rows) {
			const vc = viewingConditions(name);
			const cam = cam16FromRgb8(rgb(hex), vc);
			nearCam(cam, rest.slice(0, 9), `${name} ${hex}`);
			expect(toHex(cam16ToRgb8(cam, vc))).toBe(rest[9]);
		}
	});

	it('matches the colour utilities', () => {
		for (const [hex, lstar] of group(data, 'color_utils').rows) near(lstarFromRgb8(rgb(hex)), lstar, hex);
	});

	it('round trips XYZ, UCS and the hub', () => {
		const xyz = cam16ToXyz(cam16FromXyz([30, 40, 50]));
		[30, 40, 50].forEach((v, i) => near(xyz[i] as number, v));
		const cam = cam16FromSrgb([0.2, 0.4, 0.6]);
		near(ucsToCam16(cam16ToUcs(cam)).chroma, cam.chroma);
		viewingXyzToHub(viewingXyzFromHub([0.2, 0.3, 0.4])).forEach((v, i) => expect(v).toBeCloseTo([0.2, 0.3, 0.4][i] as number, 14));
		expect(cam16FromRgb8([0, 0, 0]).chroma).toBe(0);
		expect(Object.isFrozen(cam)).toBe(true);
	});

	it('rejects invalid viewing conditions', () => {
		for (const options of [
			{ whitePoint: [0, 100, 108] as const },
			{ adaptingLuminance: 0 },
			{ adaptingLuminance: Infinity },
			{ backgroundLstar: 0 },
			{ backgroundLstar: 101 },
			{ surround: NaN },
		]) {
			expect(() => createViewingConditions(options)).toThrow(expect.objectContaining({ code: 'invalid-viewing-conditions' }));
		}
	});
});
