import type { Codec } from '../num.js';
import { OKHSV, okhsvToOkhwb, okhwbToOkhsv } from './okhsv.js';

export const OKHWB: Codec = {
	toXyz: (c) => OKHSV.toXyz(okhwbToOkhsv(c)),
	fromXyz: (xyz) => okhsvToOkhwb(OKHSV.fromXyz(xyz)),
};
