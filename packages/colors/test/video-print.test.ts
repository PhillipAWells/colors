import { describe, expect, it } from 'vitest';
import { convert } from '../src/convert.js';
import { rgbToCmyk } from '../src/spaces/print.js';
import { ycbcrToCodes } from '../src/spaces/video.js';
import { checkSpaceFile } from './support/vectors.js';

describe('video and print spaces', () => {
	it('matches the shared vectors', () => {
		expect(checkSpaceFile('spaces_video_print.json')).toBeGreaterThan(280);
	});

	it('writes CMYK black as [0, 0, 0, 1]', () => {
		expect(rgbToCmyk([0, 0, 0])).toEqual([0, 0, 0, 1]);
		expect(rgbToCmyk([NaN, 0, 0]).every(Number.isNaN)).toBe(true);
		expect(convert([0, 0, 0], 'srgb', 'cmyk')).toEqual([0, 0, 0, 1]);
	});

	it('rounds and clamps 8-bit codes', () => {
		expect(ycbcrToCodes([-3, 255.5, NaN])).toEqual([0, 255, 0]);
		expect(ycbcrToCodes(convert([1, 1, 1], 'srgb', 'ycbcr-bt709-limited'))).toEqual([235, 128, 128]);
	});
});
