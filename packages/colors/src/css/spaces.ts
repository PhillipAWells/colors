import { adapt } from '../adapt.js';
import { D50, D65 } from '../illuminant.js';
import type { Codec } from '../num.js';
import { A98_RGB, DISPLAY_P3, PROPHOTO_RGB, REC2020_GAMMA24, SRGB } from '../rgb/spaces.js';
import { HSL } from '../spaces/hsl.js';
import { HWB } from '../spaces/hwb.js';
import { LAB_D50, LCH_D50 } from '../spaces/lab.js';
import { OKLAB } from '../spaces/oklab.js';
import { OKLCH } from '../spaces/oklch.js';
import type { Vec3 } from '../types.js';
import type { CssSpaceName } from './types.js';

const TO_XYZ: ReadonlyMap<CssSpaceName, Codec['toXyz']> = new Map<CssSpaceName, Codec['toXyz']>([
	['srgb', SRGB.encoded.toXyz],
	['srgb-linear', SRGB.linear.toXyz],
	['hsl', HSL.toXyz],
	['hwb', HWB.toXyz],
	['lab', LAB_D50.toXyz],
	['lch', LCH_D50.toXyz],
	['oklab', OKLAB.toXyz],
	['oklch', OKLCH.toXyz],
	['display-p3', DISPLAY_P3.encoded.toXyz],
	['display-p3-linear', DISPLAY_P3.linear.toXyz],
	['a98-rgb', A98_RGB.encoded.toXyz],
	['prophoto-rgb', PROPHOTO_RGB.encoded.toXyz],
	['rec2020', REC2020_GAMMA24.encoded.toXyz],
	['xyz-d50', (c) => adapt(c, D50, D65)],
	['xyz-d65', (c) => c],
]);

export const cssToXyz = (space: CssSpaceName, components: Vec3): Vec3 | undefined => TO_XYZ.get(space)?.(components);
