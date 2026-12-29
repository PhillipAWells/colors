import { describe, expect, it } from 'vitest';
import * as api from '../src/index.js';

describe('public API', () => {
	it('exports exactly these values', () => {
		expect(Object.keys(api).sort()).toEqual(
			[
				'ColorError',
				'NAMED_COLORS',
				'SPACES',
				'WHITE_POINTS',
				'adapt',
				'blend',
				'composite',
				'contrastRatio',
				'convert',
				'correctCvd',
				'createGradient',
				'cvdMatrix',
				'deltaE2000',
				'deltaE76',
				'deltaE94',
				'deltaECmc',
				'deltaEOk',
				'duv',
				'fromRgb8',
				'fromXyz',
				'gamutMap',
				'inGamut',
				'mccamy',
				'meetsWcag',
				'mix',
				'namedColor',
				'parseColor',
				'passes',
				'relativeLuminance',
				'requiredRatio',
				'robertson',
				'serializeColor',
				'simulateCvd',
				'sourceOver',
				'srgbDecode',
				'srgbEncode',
				'toRgb8',
				'toXyz',
				'xyFromCct',
			].sort(),
		);
	});
});
