import { clamp, map3, roundHalfAway } from '../num.js';
import type { Vec3 } from '../types.js';

/** Encoded RGB in `[0, 1]` to 8 bits: clamps, rounds half away from zero; `NaN` gives 0. */
export const toRgb8 = (rgb: Vec3): Vec3 => map3(rgb, (x) => (Number.isNaN(x) ? 0 : roundHalfAway(clamp(x, 0, 1) * 255)));

export const fromRgb8 = (rgb8: Vec3): Vec3 => map3(rgb8, (x) => x / 255);
