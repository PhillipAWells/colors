import type { Vec3 } from '@pawells/colors';
import { cam16FromUcs, type Cam16 } from './cam16.js';
import { DEFAULT_VIEWING_CONDITIONS, type ViewingConditions } from './viewing.js';

/** A CAM16-UCS colour as `[J*, a*, b*]`. */
export type Cam16Ucs = Vec3;

export const cam16ToUcs = ({ jstar, astar, bstar }: Cam16): Cam16Ucs => [jstar, astar, bstar];

export const ucsToCam16 = ([j, a, b]: Cam16Ucs, vc: ViewingConditions = DEFAULT_VIEWING_CONDITIONS): Cam16 => cam16FromUcs(j, a, b, vc);

/** The CAM16-UCS colour difference, `1.41 * d'^0.63`. */
export function cam16UcsDistance(x: Cam16Ucs, y: Cam16Ucs): number {
	return 1.41 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) ** 0.63;
}
